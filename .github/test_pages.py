"""Run with python3 .github/test_pages.py. All writes stay in a temporary repository."""

import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

from unittest import TestCase

import pages
from pages import entries, git, plan


def save():
    git("add", "public")
    git("commit", "-qm", "map change")
    return git("rev-parse", "HEAD")


def release(parent, tree, source):
    return git("commit-tree", tree, "-p", parent, "-m", f"Deploying to gh-pages from master @ {source}")


def package(name, image, data):
    folder = Path("public") / name
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "map.tmj").write_text(json.dumps({"tilesets": [{"image": image}]}))
    (folder / image).write_bytes(data)
    (folder / "notes.txt").write_text("not served")
    (folder / "runtime.sha256").write_text(
        "".join(f"{hashlib.sha256((folder / p).read_bytes()).hexdigest()}  {p}\n" for p in ("map.tmj", image))
    )
    return save()


def test():
    # The temporary repository is not on GitHub: sizes are read from it, also when this runs in CI.
    os.environ.pop("GITHUB_REPOSITORY", None)
    git("init", "-q")
    git("config", "user.name", "Pages rehearsal")
    git("config", "user.email", "test@example.invalid")
    Path("public").mkdir()
    git("commit", "--allow-empty", "-qm", "base")
    source = git("rev-parse", "HEAD")
    Path("only-on-pages").write_bytes(b"keep this")
    git("add", "only-on-pages")
    start = release(source, git("write-tree"), source)
    git("reset", "-q", "HEAD")
    assert plan(start) == git("rev-parse", start + "^{tree}")

    first = package("a", "v1.png", b"first")
    a = plan(start)
    assert set(entries(a)) == set(map(Path, ["only-on-pages", "a/map.tmj", "a/v1.png"]))
    published = release(start, a, first)
    assert plan(published) == a
    second = package("a", "v2.png", b"second")
    b = plan(published)
    image = json.loads(git("show", b + ":a/map.tmj"))["tilesets"][0]["image"]
    assert git("show", f"{b}:a/{image}") == "second"
    assert all(entries(b)[p] == oid for p, oid in entries(a).items() if str(p) != "a/map.tmj")

    # Race a stale plan against a newer one using only a temporary local ref.
    ref = "refs/heads/site"
    git("update-ref", ref, published)
    third = package("b", "art.png", b"new")
    combined = plan(published)
    winner = release(published, b, second)
    git("update-ref", ref, winner, published)
    stale = release(published, combined, third)
    result = subprocess.run(["git", "push", ".", f"{stale}:{ref}"], capture_output=True)
    assert result.returncode and b"non-fast-forward" in result.stderr and git("rev-parse", ref) == winner
    assert plan(winner) == combined
    assert entries(combined)[Path("a/map.tmj")] == entries(b)[Path("a/map.tmj")]
    assert git("show", combined + ":b/art.png") == "new"

    checks = TestCase()
    # A publish that would take the site over the limit is refused before anything is pushed.
    limit, pages.LIMIT = pages.LIMIT, sum(pages.sizes(winner).values()) + 1
    with checks.assertRaisesRegex(ValueError, "over the Pages limit"):
        plan(winner)
    pages.LIMIT = limit

    # Nothing new to publish: nothing is measured, so a retry of the Pages build never waits on it.
    current = release(winner, plan(winner), third)
    measure, pages.sizes = pages.sizes, lambda commit: checks.fail("measured although nothing changes")
    assert plan(current) == combined
    pages.sizes = measure
    # Keep a published overlay even when a new revision tries to replace it.
    overlay = Path("public/room.wam")
    overlay.write_text("original")
    revision = save()
    site = release(winner, plan(winner), revision)
    overlay.write_text("replacement")
    save()
    with checks.assertRaisesRegex(ValueError, "published WAM"):
        plan(site)
    overlay.unlink()
    save()
    assert plan(site) == git("rev-parse", site + "^{tree}")

    Path("public/b/art.png").write_bytes(b"wrong")
    save()
    with checks.assertRaisesRegex(ValueError, "Invalid release entry"):
        plan(site)
    manifest = Path("public/b/runtime.sha256")
    manifest.write_text(manifest.read_text().splitlines()[0] + "\n")
    save()
    with checks.assertRaisesRegex(ValueError, "Missing runtime file"):
        plan(site)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        test()
    print("Pages rehearsal passed")
