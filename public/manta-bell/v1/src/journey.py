"""Run as a child command of review-client.sh. No warps or input overrides.
Screenshots and state snapshots go into a fresh temporary directory.
The MP4 in the review was captured separately via Chromium screencasting.
"""

from playwright.sync_api import sync_playwright
import json, os, tempfile
from pathlib import Path

URL = "http://localhost:8000/_/global/localhost:8787/manta-bell/v1/bell.tmj"


def launch(pw):
    return pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        headless=True,
        args=[
            "--no-sandbox",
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
                print(r.status, r.url[:150], flush=True)
                if r.status >= 400 or ":8787/" in r.url
                else None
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
            p.wait_for_timeout(1200)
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


folder = Path(tempfile.mkdtemp(prefix="manta-review-"))
print("Evidence directory", folder)
events = []


def dismiss(p):
    btn = p.get_by_text("Continue without webcam", exact=True).first
    if btn.is_visible():
        btn.click()
    p.wait_for_timeout(1100)


def state(page):
    return page.evaluate("""()=>{const w=gs.CurrentPlayer,c=gs.cameras.main;
    return {x:w.x,y:w.y,heading:['up','right','down','left'][w._lastDirection],scale:w.scaleX,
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
        page.wait_for_function("!gs.CurrentPlayer.pathToFollow && !gs.pendingMoveTo", timeout=16000)
        page.wait_for_timeout(465)
        if not page.evaluate("!!gs.CurrentPlayer.pathToFollow || !!gs.pendingMoveTo"):
            return
    raise ValueError("unsettled")


def dest(page, x, y, tag, heading=None, kind="path", show=(), hide=(), shot=True):
    if kind == "path":
        page.evaluate(
            '([x,y])=>{gs.moveTo({x,y},false).catch(e=>console.log("WALK",e.message))}', [x, y]
        )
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


with sync_playwright() as pw:
    b = launch(pw)
    p = client(b, debug=False)
    p.wait_for_timeout(2300)
    dismiss(p)
    p.bring_to_front()
    perf(p, "desktop-idle")
    p.wait_for_timeout(500)
    save(p, "01-bell", state(p)["y"] == 880 and "bell-door" in state(p)["visible"])
    dest(p, 752, 720, "02-airlock", kind="click", hide=["bell-door"], show=["descent"])
    dest(p, 752, 528, "03-light", kind="click", hide=["descent"])
    dest(p, 720, 400, "04-deck", "down", "click", show=["bell-door", "trim"])
    dest(p, 720, 304, "05-pearl", kind="click", show=["port"], hide=["golden-tide"])
    dest(p, 1392, 336, "06-nursery", show=["nursery"])
    dest(p, 784, 400, "07-keepsake", show=["nursery"])
    hold(p, "ArrowDown", 440)
    save(p, "08-table", abs(state(p)["y"] - 400) <= 1, via="ArrowDown 440 ms")
    dest(p, 752, 880, "09-return", show=["bell-door"], hide=["descent"])
    p.wait_for_timeout(600)
    dest(p, 752, 752, "10-column", hide=["bell-door"])
    hold(p, "ArrowLeft", 600)
    save(p, "11-rail", abs(state(p)["x"] - 744) < 1, via="ArrowLeft 600 ms")
    for x, y, d, k in [
        (720, 400, "down", "nw"),
        (816, 400, "down", "ne"),
        (720, 464, "up", "sw"),
        (816, 464, "up", "se"),
    ]:
        dest(p, x, y, "seat-" + k, d, shot=False)
    dest(p, 432, 336, "12-salon-door", hide=["salon-door"])
    dest(p, 176, 304, "13-tea", "right", show=["salon-door"])
    dest(p, 240, 304, "14-east-seat", "left", shot=False)
    dest(p, 720, 304, "15-single", show=["port"], hide=["golden-tide"])
    for x, y, tag in [(208, 304, "tea"), (752, 432, "tray"), (1392, 272, "shell"), (16, 16, "ocean")]:
        ok = p.evaluate(
            """async ([x,y])=>{try{await gs.moveTo({x,y},false);return false}catch(e){return e.message==="No path found"}}""",
            [x, y],
        )
        save(p, "blocked-" + tag, ok, False, target=[x, y])
    q = client(b, name="Badr", mobile=True, skin="male2")
    q.wait_for_timeout(2000)
    dismiss(q)
    perf(q, "phone-idle")
    save(q, "16-phone", state(q)["viewport"] == [390, 844] and "descent" in state(q)["visible"])
    dest(q, 752, 720, "17-tap", kind="tap", hide=["bell-door"])
    dest(q, 752, 528, "18-reveal", kind="tap", hide=["descent"])
    dest(q, 816, 464, "19-chair", "up", kind="tap")
    dest(q, 816, 304, "20-east-pearl", kind="tap", show=["starboard"])
    q.wait_for_timeout(1100)
    for pg, tag in [(q, "21-phone-duet"), (p, "22-duet")]:
        s = state(pg)
        save(
            pg,
            tag,
            all(l in s["visible"] for l in ["port", "starboard", "golden-tide"])
            and len(s["remote"]) == 1,
        )
    dest(q, 944, 336, "23-off", kind="tap", hide=["golden-tide"])
    q.wait_for_timeout(400)
    save(p, "24-reset", "golden-tide" not in state(p)["visible"], False)
    dest(q, 1392, 336, "25-reef", show=["nursery"])
    dest(q, 752, 880, "26-return", show=["bell-door", "nursery"])
    p.bring_to_front()
    q.context.close()
    # Hit a foreground-facing seat from the opposite side. Interrupt the auto-approach with keys.
    dest(p, 720, 368, "north-approach", shot=False)
    p.evaluate("()=>{gs.moveTo({x:720,y:464},false)}")
    p.wait_for_function("gs.CurrentPlayer.y===448 && !gs.CurrentPlayer.pathToFollow", timeout=6000)
    p.wait_for_function("!!gs.CurrentPlayer.pathToFollow", timeout=2000)
    hold(p, "ArrowLeft", 500)
    p.wait_for_timeout(500)
    save(
        p,
        "cancel-seat",
        state(p)["x"] < 672 and not state(p)["walking"],
        False,
        via="ArrowLeft during chair alignment",
    )
    print("AUDIT", len(events), [e["tag"] for e in events if not e["passed"]])
    b.close()
    if not all(e["passed"] for e in events):
        raise SystemExit(1)
