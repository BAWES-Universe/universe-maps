"""Plan a Pages update in a disposable Git index. Never push or change a ref."""

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import quote


def git(*args, **kwargs):
    return subprocess.check_output(["git", *args], text=True, **kwargs).rstrip("\n")


def entries(tree):
    return {
        Path(path): meta
        for meta, path in (row.split("\t", 1) for row in git("ls-tree", "-rz", tree).split("\0") if row)
    }


# The push to gh-pages comes before Pages builds it, so a site that is too big to build would leave the branch
# unable to publish anything. GitHub says "1 GB"; the site already publishes above 10**9 bytes.
LIMIT = 1024**3


def sizes(commit):
    """Bytes of every published file. CI has none of the old blobs (blob:none), so there GitHub is asked."""
    repo = os.getenv("GITHUB_REPOSITORY")
    if repo:
        listing = json.loads(subprocess.check_output(["gh", "api", f"repos/{repo}/git/trees/{commit}?recursive=1"]))
        if listing.get("truncated"):
            raise ValueError("Cannot measure the published site")
        return {Path(i["path"]): i["size"] for i in listing["tree"] if i["type"] == "blob"}
    rows = (row.split("\t", 1) for row in git("ls-tree", "-rzl", commit).split("\0") if row)
    return {Path(path): int(meta.split()[3]) for meta, path in rows}


def check_size(pages, inputs):
    total = sizes(pages)
    total.update((dest, src.stat().st_size) for dest, src in inputs.items())
    size = sum(total.values())
    if size > LIMIT:
        raise ValueError(f"The site would be {size} bytes, over the Pages limit of {LIMIT}. Nothing was published.")
    print(f"Site size {size} of {LIMIT} bytes")


def runtime(public):
    """A package with runtime.sha256 ships only its verified release files."""
    files = set(public)
    roots = set()
    for manifest in public:
        if manifest.name != "runtime.sha256":
            continue
        root = manifest.parent
        if any(root in r.parents or r in root.parents for r in roots):
            raise ValueError(f"Nested runtime manifests at {root}")
        roots.add(root)
        files = {p for p in files if root not in p.parents}
        package = set()
        for line in manifest.read_text().splitlines():
            digest, name = line.split("  ", 1)
            path = root / name
            if (
                path not in public
                or ".." in path.parts
                or Path(name).is_absolute()
                or hashlib.sha256(path.read_bytes()).hexdigest() != digest
            ):
                raise ValueError(f"Invalid release entry {manifest} / {name}")
            package.add(path)
        if not any(p.suffix == ".tmj" for p in package):
            raise ValueError(f"No map in {manifest}")
        files.update(package)
    for p in files:
        if p.suffix == ".tmj":
            for dep in dependencies(p):
                if Path(os.path.normpath(p.parent / dep)) not in files:
                    raise ValueError(f"Missing runtime file {p} / {dep}")
    return files


def dependencies(path):
    data = json.loads(path.read_text())
    refs = [t[k] for t in data["tilesets"] for k in ("image", "source") if k in t]
    refs += [p["value"] for p in data.get("properties", []) if p["name"] in ("script", "mapImage")]
    return {Path(name) for name in refs if name and "://" not in name}


def legacy(changed):
    # The optimizer salts chunk names with Date.now(). Never ship an unrelated
    # rebuild. Root starter maps use compiled JS and optimized tiles; public/
    # already contains the actual runtime bytes at their intended URLs.
    roots = [p for p in Path().glob("*.tmj") if p in changed or dependencies(p) & changed]
    outputs = {Path("index.html")} & changed
    if not roots and not outputs:
        return {}
    subprocess.run(["npm", "install"], check=True)
    subprocess.run(["npm", "run", "build"], check=True)
    dist = Path("dist")
    for root in roots:
        outputs.add(root)
        outputs.update(dependencies(dist / root))
    if Path("index.html") in outputs:
        outputs.update(p.relative_to(dist) for p in (dist / "assets").glob("*") if p.is_file())
    return {path: dist / path for path in outputs}


def previews(files):
    # An immutable link for public static packages. No writes or PR token.
    if not os.getenv("PR_SHA"):
        return
    paths = git("diff", "--name-only", "-z", os.environ["PR_BASE"], "HEAD", "--", "public")
    touched = {d for name in paths.split("\0") for d in Path(name).parents}
    base = f"cdn.jsdelivr.net/gh/{os.environ['PR_REPO']}@{os.environ['PR_SHA']}"
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
        for p in sorted(files):
            if p.suffix == ".tmj" and p.parent in touched:
                url = f"https://play.workadventu.re/_/pr-{os.environ['PR_SHA'][:12]}/{base}/{quote(str(p))}"
                print(f"[Play {quote(str(p))}]({url})", file=out)
                print(file=out)


def plan(pages):
    # Continue from the last successful master publication, even after a skipped
    # or failed run. The previous deploy action already recorded this SHA.
    prefix = "Deploying to gh-pages from master @ "
    subject = git("log", "-1", "--first-parent", "--format=%s", "--grep=^" + prefix, pages)
    base = subject.removeprefix(prefix).split(" ")[0]
    if not re.fullmatch("[0-9a-f]{40}", base):
        raise ValueError("Missing Pages source revision")
    git("merge-base", "--is-ancestor", base, "HEAD")
    changed = {Path(p) for p in git("diff", "--no-renames", "--name-only", "-z", base, "HEAD").split("\0") if p}
    public = {p for p, m in entries("HEAD").items() if p.parts[0] == "public" and m.startswith("100")}
    files = runtime(public)
    inputs = {p.relative_to("public"): p for p in files & changed}
    # A manifest edit can promote a previously unlisted file.
    for manifest in changed:
        if manifest.name == "runtime.sha256" and manifest in public:
            inputs.update({p.relative_to("public"): p for p in files if manifest.parent in p.parents})
    previews(files)
    outputs = legacy(changed)
    if outputs.keys() & inputs.keys():
        raise ValueError("Duplicate static and generated destination")
    inputs.update(outputs)

    old = entries(pages)
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=f"{tmp}/index")
        git("read-tree", pages, env=env)
        for dest, src in sorted(inputs.items()):
            if (
                dest.is_absolute()
                or ".." in dest.parts
                or dest.name in ("CNAME", "_config.yml", ".nojekyll")
                or not src.is_file()
                or src.is_symlink()
            ):
                raise ValueError(f"Unsafe Pages file {src}")
            blob = git("hash-object", "-w", "--no-filters", "--", str(src))
            git("update-index", "--add", "--cacheinfo", "100644", blob, str(dest), env=env)
        tree = git("write-tree", "--missing-ok", env=env)
    new = entries(tree)
    if old.keys() - new.keys():
        raise ValueError("Pages deletion refused")
    delta = {p for p in new if old.get(p) != new[p]}
    if any(p.suffix == ".wam" for p in delta & old.keys()):
        raise ValueError("Refusing to overwrite a published WAM")
    if delta - inputs.keys():
        raise ValueError("Unexpected Pages changes")
    # Only a publish that adds something is measured: asking again for the build of what is already on the branch
    # must not depend on it.
    if delta:
        check_size(pages, inputs)
    for path in sorted(delta):
        print("update" if path in old else "add", path)
    print(f"{len(old) - len(delta & old.keys())} unchanged, {len(delta)} writes, 0 deletions")
    return tree


if __name__ == "__main__":
    pages = git("rev-parse", "origin/gh-pages")
    tree = plan(pages)
    print(f"Pages candidate {tree} on {pages}")
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print(
                f"parent={pages}",
                f"tree={tree}",
                f"changed={int(tree != git('rev-parse', pages+'^{tree}'))}",
                sep="\n",
                file=out,
            )
