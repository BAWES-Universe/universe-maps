"""Run from universe-maps as a child command of review-client.sh. No avatar warps.
Screenshots and state snapshots go into a fresh temporary directory.
Set REEL to an absolute output directory for optional Chromium capture.
"""

from playwright.sync_api import sync_playwright
import json, os, tempfile
from pathlib import Path

URL = "http://localhost:8000/_/global/localhost:8787/windward/v1/windward.tmj"


def launch(pw):
    return pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        headless=True,
        args=[
            "--deny-permission-prompts",
            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost",
            "--mute-audio",
            "--disable-dev-shm-usage",
            "--enable-unsafe-swiftshader",
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            "--disable-backgrounding-occluded-windows",
        ],
    )


def client(b, name="Dana", mobile=False, url=URL, debug=False, skin="female1"):
    ctx = b.new_context(
        viewport=dict(width=390, height=844) if mobile else dict(width=1280, height=800),
        has_touch=mobile,
        is_mobile=mobile,
        device_scale_factor=1,
    )
    keys = dict(
        playerName=name,
        characterTextures=json.dumps([skin]),
        requestedCameraStateKey="false",
        requestedMicrophoneStateKey="false",
        helpCameraSettingsShown="1",
    )
    ctx.add_init_script(
        "if (window.top===window.self) Object.entries("
        + json.dumps(keys)
        + ").forEach(([k,v])=>localStorage.setItem(k,v))"
    )
    p = ctx.new_page()
    p.on("pageerror", lambda e: print("PAGEERR", str(e)[:250], str(e.stack)[:400], flush=True))
    if debug:
        p.on("console", lambda m: print(m.type, m.text[:300], flush=True) if m.type != "debug" else None)
        p.on(
            "response",
            lambda r: (
                print(r.status, r.url[:150], flush=True) if r.status >= 400 or ":8787/" in r.url else None
            ),
        )
        p.on("requestfailed", lambda r: print("fail", r.url[:120], r.failure, flush=True))
    p.goto(url, wait_until="domcontentloaded", timeout=120000)
    for i in range(105):
        p.wait_for_timeout(1000)
        if debug and i % 5 == 0:
            print("UI", i, p.locator("body").inner_text()[:220], flush=True)
            p.screenshot(path=folder / "debugclient.png")
        for label in ["Save", "Continue without webcam"]:
            btn = p.get_by_text(label, exact=True).first
            if btn.is_visible():
                btn.click(timeout=5000)
        if p.evaluate("""async () => {try {if(!document.querySelector('canvas'))return false;
            const {gameManager}=await import('http://localhost:8080/src/front/Phaser/Game/GameManager.ts');
            window.gs=gameManager.getCurrentGameScene();
            return !!(gs?.CurrentPlayer && gs.cameras.main.worldView.width>0 && gs.CurrentPlayer.scene)
        } catch(e) {return false}}"""):
            p.wait_for_timeout(2800)
            if p.get_by_text("Continue without webcam", exact=True).first.is_visible():
                p.get_by_text("Continue without webcam", exact=True).first.click()
            print(
                "GameScene ready",
                name,
                p.evaluate(
                    "()=>[gs.CurrentPlayer.x,gs.CurrentPlayer.y,gs.cameras.main.zoom,gs.game.loop.actualFps]"
                ),
                flush=True,
            )
            return p
    raise RuntimeError("Waiting for GameScene")


folder = Path(tempfile.mkdtemp(prefix="windward-"))
print("Evidence directory", folder)
events = []


def dismiss(p):
    btn = p.get_by_text("Continue without webcam", exact=True).first
    if btn.is_visible():
        btn.click(timeout=2500)
    p.wait_for_timeout(1100)


def state(page):
    return page.evaluate("""()=>{const w=gs.CurrentPlayer,c=gs.cameras.main;
    return {availability:w.availabilityStatus, x:w.x,y:w.y,heading:['up','right','down','left'][w._lastDirection],scale:w.scaleX,
      walking:!!w.pathToFollow,visible:gs.gameMapFrontWrapper.phaserLayers.filter(l=>l.visible).map(l=>l.layer.name),
      viewport:[innerWidth,innerHeight],camera:[c.worldView.x,c.worldView.y,c.worldView.width,c.worldView.height],
      remote:[...gs.MapPlayersByKey.values()].map(p=>[p.x,p.y])}}""")


def save(page, tag, passed=True, shot=True, **extra):
    snapshot = state(page)
    print("RESULT", tag, passed, snapshot["x"], snapshot["y"], snapshot["heading"], snapshot["visible"])
    events.append(dict(tag=tag, passed=passed, **snapshot, **extra))
    (folder / "journey.json").write_text(json.dumps(events, indent=2) + "\n")
    if shot:
        page.screenshot(path=folder / (tag + ".jpg"), quality=87)


def settled(page):
    page.wait_for_timeout(280)
    for _ in range(5):
        page.wait_for_function("!gs.CurrentPlayer.pathToFollow && !gs.pendingMoveTo", timeout=32000)
        page.wait_for_timeout(465)
        if not page.evaluate("!!gs.CurrentPlayer.pathToFollow || !!gs.pendingMoveTo"):
            return
    raise ValueError("unsettled")


def dest(page, x, y, tag, heading=None, kind="path", show=(), hide=(), shot=True):
    if kind == "path":
        page.evaluate('([x,y])=>{gs.moveTo({x,y},false).catch(e=>console.log("WALK",e.message))}', [x, y])
    else:
        sx, sy = page.evaluate(
            """([x,y])=>{const c=gs.cameras.main,r=gs.game.canvas.getBoundingClientRect();
          return [r.x+(x-c.worldView.x)*c.zoom*r.width/gs.game.canvas.width,
                  r.y+(y-c.worldView.y)*c.zoom*r.height/gs.game.canvas.height]}""",
            [x, y],
        )
        if kind == "tap":
            page.touchscreen.tap(sx, sy)
        else:
            page.mouse.click(sx, sy, button="right")
    settled(page)
    s = state(page)
    ok = (
        abs(s["x"] - x) <= 3
        and abs(s["y"] + 16 - y) <= 3
        and (not heading or heading == s["heading"])
        and all(k in s["visible"] for k in show)
        and all(k not in s["visible"] for k in hide)
    )
    save(
        page,
        tag,
        ok,
        shot,
        via=kind,
        targetFeet=[x, y],
        expectedFacing=heading,
        require=list(show),
        exclude=list(hide),
    )


def hold(page, key, ms):
    page.keyboard.down(key)
    page.wait_for_timeout(ms)
    page.keyboard.up(key)
    page.wait_for_timeout(340)


def perf(page, label):
    perf = page.evaluate(
        """async()=>{const a=[]; for(let i=0;i<120;i++){
    await new Promise(resolve=>requestAnimationFrame(resolve));a.push(gs.game.loop.actualFps)}
    a.sort((a,b)=>a-b); return {samples:a.length,medianFPS:a[60],minFPS:a[0],maxFPS:a[119],jsHeapBytes:performance.memory?.usedJSHeapSize}}"""
    )
    save(page, label, True, False, **perf)
    print(label, perf)


class Reel:
    def __init__(self, page, dir):
        self.dir = Path(dir)
        self.dir.mkdir(exist_ok=True)
        self.c = page.context.new_cdp_session(page)
        self.start = time.monotonic()
        self.last = 0
        self.n = 0
        self.c.on("Page.screencastFrame", self.frame)
        self.c.send(
            "Page.startScreencast",
            {"format": "jpeg", "quality": 83, "maxWidth": 960, "maxHeight": 600, "everyNthFrame": 2},
        )

    def frame(self, f):
        self.c.send("Page.screencastFrameAck", {"sessionId": f["sessionId"]})
        t = f["metadata"]["timestamp"]
        if t - self.last < 0.071:
            return
        self.last = t
        (self.dir / (str(round(t * 1000)) + ".jpg")).write_bytes(base64.b64decode(f["data"]))
        self.n += 1

    def stop(self):
        self.c.send("Page.stopScreencast")
        self.c.detach()
        print("frames", self.n, round(time.monotonic() - self.start, 1))


import base64, time


def go(p, x, y, t, *a, **kw):
    dest(p, 32 * x + 16, 32 * y + 16, t, *a, **kw)


def join(b, *a, **kw):
    p = client(b, *a, **kw)
    p.wait_for_timeout(1500)
    dismiss(p)
    return p


def water(p):
    frames = p.evaluate(
        """async()=>{let a=[];const water=gs.gameMapFrontWrapper.phaserLayers.find(l=>l.layer.name==='Water and flight').layer.data;
    for(let i=0;i<58;i++){a.push(water.slice(35,41).map(row=>row.slice(49,55).map(t=>t.index)).flat()); await new Promise(r=>setTimeout(r,43))}
    return a}"""
    )
    counts = [len(set(row[i] for row in frames)) for i in range(36)]
    save(
        p,
        "native-water",
        sum(n > 1 for n in counts) == 24,
        False,
        sampledGidsPerTile=counts,
        uniqueFrames=len({tuple(r) for r in frames}),
    )


with sync_playwright() as pw:
    b = launch(pw)
    p = join(b)
    perf(p, "desktop-idle")
    clip = Reel(p, os.environ["REEL"]) if os.getenv("REEL") else None
    s = state(p)
    save(p, "01-lift", s["y"] == 2096 and s["x"] in (1616, 1648, 1680, 1712) and "Arrival gate" in s["visible"])
    p.wait_for_timeout(500)
    go(p, 51, 61, "02-opening", kind="click", hide=["Arrival gate"])
    go(p, 51, 58, "lobby", kind="click", shot=False)
    go(p, 51, 55, "03-welcome", kind="click", show=["Arrival gate"])
    go(p, 51, 51, "04-guide", "down", show=["Front edges"])
    hold(p, "ArrowDown", 400)
    save(p, "05-counter", state(p)["y"] == 1648, via="ArrowDown against reception")
    go(p, 47, 46, "06-reveal")
    go(p, 51, 42, "07-water", kind="click")
    water(p)
    go(p, 40, 38, "08-tea", "right", kind="click")
    go(p, 25, 32, "09-studio", "up", hide=["Linked"])
    hold(p, "ArrowUp", 450)
    save(p, "10-desk", state(p)["y"] == 1024, via="ArrowUp against laptop")
    go(p, 27, 27, "11-focus-door", kind="click", hide=["FOCUS doors"])
    go(p, 29, 22, "12-focus", "up", kind="click", show=["FOCUS doors"])
    go(p, 45, 22, "13-audience", "up")
    go(p, 48, 12, "14-demo", show=["Demo"])
    go(p, 51, 12, "15-questions", kind="click", show=["Questions"], hide=["Demo"])
    go(p, 55, 12, "16-break", kind="click", show=["Break"], hide=["Questions"])
    go(p, 72, 36, "17-sun", hide=["SUN doors", "Break"])
    go(p, 71, 29, "18-meet", "down", show=["SUN doors"])
    go(p, 70, 46, "19-coffee", "up")
    go(p, 66, 56, "20-secret", show=["Skywatch"])
    go(p, 51, 65, "21-return", show=["Skywatch", "Arrival gate"])
    if clip:
        clip.stop()
    go(p, 51, 71, "south-edge", shot=False)
    hold(p, "ArrowDown", 700)
    save(p, "22-rail", abs(state(p)["y"] - 2320) < 1, via="ArrowDown into sky")
    for x, y, name in [
        (50, 52, "counter"),
        (25, 31, "laptop"),
        (80, 35, "glass"),
        (51, 37, "pool"),
        (3, 3, "sky"),
    ]:
        ok = p.evaluate(
            """async ([x,y])=>{try{await gs.moveTo({x,y},false);return false}catch(e){return e.message==='No path found'}}""",
            [32 * x + 16, 32 * y + 16],
        )
        save(p, "blocked-" + name, ok, False, blockedTile=[x, y])
    go(p, 25, 32, "single", "up", hide=["Linked"], shot=False)
    q = join(b, name="Badr", mobile=True, skin="male2")
    perf(q, "portrait-idle")
    save(q, "23-portrait", state(q)["viewport"] == [390, 844])
    go(q, 51, 61, "24-tap", kind="tap", hide=["Arrival gate"])
    go(q, 51, 55, "25-welcome", kind="tap")
    go(q, 48, 50, "26-around", kind="tap")
    go(q, 51, 43, "27-fountain", kind="tap")
    go(q, 26, 35, "28-near-studio")
    go(q, 26, 32, "29-pair", "up", kind="tap")
    q.wait_for_timeout(1200)
    for pg, tag in [(p, "30-paired"), (q, "31-portrait-pair")]:
        s = state(pg)
        save(pg, tag, "Linked" in s["visible"] and len(s["remote"]) == 1)
    go(q, 28, 34, "32-leave", kind="tap", hide=["Linked"])
    q.wait_for_timeout(500)
    save(p, "pair-reset", "Linked" not in state(p)["visible"], False)
    go(q, 49, 16, "33-show", "up")
    go(p, 51, 12, "34-host", show=["Questions"])
    q.wait_for_timeout(900)
    save(q, "35-shared-cue", "Questions" in state(q)["visible"])
    go(q, 66, 56, "36-regatta", show=["Skywatch"])
    go(q, 51, 65, "37-portrait-return", show=["Arrival gate"])
    q.context.close()
    p.bring_to_front()
    go(p, 51, 65, "final-return", hide=["Questions"], shot=False)
    print("AUDIT", len(events), [e["tag"] for e in events if not e["passed"]])
    b.close()
    if not all(e["passed"] for e in events):
        raise SystemExit(1)
