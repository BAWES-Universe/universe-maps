"""Playwright smoke test for the fresh-room WAM. Run through wam-server.sh."""

import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import urllib.request
from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp(prefix="windward-wam-"))
print("Evidence", OUT, flush=True)
OUT.mkdir(exist_ok=True, parents=True)
URL = "http://localhost:18180/~/windward/v1/windward.wam"
STORE = "http://localhost:3000/windward/v1/"
report = {"sha256": {}, "joined": [], "steps": [], "errors": []}
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
for line in Path("runtime.sha256").read_text().splitlines():
    digest, filename = line.split()
    assert digest == hashlib.sha256(Path(filename).read_bytes()).hexdigest()
    with opener.open(STORE + filename) as response:
        assert digest == hashlib.sha256(response.read()).hexdigest(), filename
    report["sha256"][filename] = digest
overlay = json.loads(Path("windward.wam").read_text())


def save():
    (OUT / "wam-journey.json").write_text(json.dumps(report, indent=2) + "\n")


def enter(browser, name, skin):
    context = browser.new_context(viewport={"width": 1280, "height": 800}, locale="en-US")
    settings = dict(
        playerName=name,
        characterTextures=json.dumps([skin]),
        requestedCameraStateKey="false",
        requestedMicrophoneStateKey="false",
        helpCameraSettingsShown="1",
    )
    context.add_init_script(
        "if(window.top===window.self) Object.entries("
        + json.dumps(settings)
        + ").forEach(([k,v])=>localStorage.setItem(k,v))"
    )
    page = context.new_page()
    assets = {}
    page.on("pageerror", lambda e: report["errors"].append(str(e)[:250]))
    page.on(
        "response",
        lambda r: assets.update({r.url[len(STORE) :]: r.status}) if r.url.startswith(STORE) else None,
    )
    page.goto(URL, wait_until="domcontentloaded", timeout=120000)
    for _ in range(160):
        page.wait_for_timeout(750)
        for label in ["Save", "Continue without webcam"]:
            button = page.get_by_text(label, exact=True).first
            if button.is_visible():
                button.click(timeout=5000)
        if page.evaluate("""async () => {
          try {
            if (!document.querySelector("canvas")) return false;
            const source = "http://localhost:18188/src/front/";
            const {gameManager} = await import(source+"Phaser/Game/GameManager.ts");
            const scene = gameManager.getCurrentGameScene();
            if (!scene?.CurrentPlayer || !scene._proximityChatRoom || !scene.cameras.main.worldView.width) return false;
            window.gs = scene;
            const media = await import(source+"Stores/MediaStore.ts");
            const hands = await import(source+"Space/RaiseHand/RaiseHandStore.ts");
            const read = store => {let v; const off=store.subscribe(n=>v=n); off(); return v;};
            window.observe = () => ({
              feet:[Math.round(gs.CurrentPlayer.x), Math.round(gs.CurrentPlayer.y+16)],
              inside: gs.getGameMap().getGameMapAreas().getAreasOnPlayerPosition(gs.CurrentPlayer).map(a=>a.name),
              heading:['up','right','down','left'][gs.CurrentPlayer._lastDirection],
              canRaise:read(hands.canRaiseHandStore), raised:read(hands.raisedHandsStore).map(v=>v.name),
              meeting:read(media.inLivekitStore), audience:read(media.isListenerStore), speaker:read(media.isSpeakerStore),
              listenOnly:read(media.listensOnlyStore), talking:read(media.audienceCanTalkStore),
              mic:read(media.requestedMicrophoneState),
              camera: read(media.requestedCameraState), silent:read(media.silentStore),
              doorsClosed:gs.gameMapFrontWrapper.phaserLayers.filter(l=>l.visible && l.layer.name.endsWith(' doors')).map(l=>l.layer.name),
              spaces:[...gs.spaceRegistry.spaces].filter(([id])=>id.startsWith("area__")).map(([id,s])=>({
                id, users:[...s._users.values()].map(u=>u.name).sort()
              }))
            });
            return true;
          } catch(e) {return false;}
        }"""):
            break
    else:
        page.screenshot(path=str(OUT / "join-failure.png"))
        raise RuntimeError("GameScene did not join")
    page.wait_for_timeout(1100)
    dismiss_media_prompt(page)
    client = {"name": name, "requests": assets, "spawn": page.evaluate("observe()")}
    report["joined"].append(client)
    print("Joined", name, client["spawn"], flush=True)
    save()
    assert set(report["sha256"]).issubset(assets), assets
    assert not client["spawn"]["mic"] and not client["spawn"]["camera"]
    assert all(v == 200 for v in assets.values()), assets
    return page


def dismiss_media_prompt(page):
    # A slow guest join can finish before the optional camera dialog opens.
    button = page.get_by_text("Continue without webcam", exact=True).first
    if button.is_visible():
        button.click(timeout=5000)
        page.wait_for_timeout(500)


def inspect(page, label, delay=1000):
    page.wait_for_timeout(delay)
    dismiss_media_prompt(page)
    state = page.evaluate("observe()")
    report["steps"].append({"step": label, **state})
    page.screenshot(path=str(OUT / (label + ".jpg")), quality=90)
    save()
    print(label, state, flush=True)
    assert not state["mic"] and not state["camera"]
    return state


def sites(page, area):
    return page.evaluate(
        """a => {
      const grid = gs.gameMapFrontWrapper.collisionGrid;
      const {width:w,height:h} = gs.gameMapFrontWrapper.getTileDimensions();
      const sites=[];
      for (let j=0; j<grid.length; j++) for (let i=0; i<grid[j].length; i++) {
        const x=(i+.5)*w, y=(j+.5)*h;
        if (x<=a.x || y<=a.y || x>=a.x+a.width || y>=a.y+a.height || grid[j][i]!==0) continue;
        sites.push([x,y]);
      }
      return sites;
    }""",
        area,
    )


def walk(page, target):
    print("Path target", target, flush=True)
    # GameScene.click-to-walk uses the default WOKA_SPEED of 9 times 2.5.
    result = page.evaluate(
        """([x,y]) => Promise.race([
        gs.moveTo({x,y}, false, 22.5),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error("walking timeout")),30000))
    ])""",
        target,
    )
    # A door changing the path grid may make GameScene resume the pending
    # destination itself. Verify where the Woka actually came to rest.
    page.wait_for_timeout(380)
    for _ in range(4):
        idle = "!gs.CurrentPlayer.pathToFollow && !gs.pendingMoveTo"
        page.wait_for_function(idle, timeout=30000)
        page.wait_for_timeout(360)
        if page.evaluate(idle):
            break
    end = page.evaluate("observe().feet")
    report.setdefault("walks", []).append({"target": target, "initialRequest": result, "settled": end})
    save()
    assert max(abs(end[i] - target[i]) for i in range(2)) <= 5, (target, result, end)


def zones(kind):
    return [z for z in overlay["areas"] if any(p["type"] == kind for p in z["properties"])]


def run(browser):
    a = enter(browser, "Dana", "female1")
    start = a.evaluate("[gs.CurrentPlayer.x,gs.CurrentPlayer.y]")
    (stage,) = zones("speakerMegaphone")
    (seating,) = zones("listenerMegaphone")
    keys = set()
    for n, room in enumerate(zones("livekitRoomProperty"), 1):
        # The upper left cushion in SUN, MOON and DAWN.
        seat = [[2288, 944], [2672, 944], [2608, 1456]][n - 1]
        assert seat in sites(a, room), room["name"]
        walk(a, seat)
        meeting = inspect(a, "meeting-" + str(n))
        assert room["name"] in meeting["inside"] and meeting["meeting"] and not meeting["speaker"]
        assert meeting["heading"] == "down" and meeting["canRaise"]
        assert len(meeting["spaces"]) == 1
        keys.add(meeting["spaces"][0]["id"])
        if n == 1 and "--solo" not in sys.argv:
            b = enter(browser, "Badr", "male2")
            walk(b, [2352, 1008])
            button = b.get_by_test_id("raise-hand-button").first
            button.click(timeout=6000)
            a.wait_for_function("observe().raised.includes('Badr')", timeout=6000)
            peers = inspect(b, "second-guest")
            dana = inspect(a, "first-guest")
            assert dana["spaces"] == peers["spaces"]
            assert dana["heading"] == "down" and peers["heading"] == "up"
            assert dana["spaces"][0]["users"] == ["Badr", "Dana"]
            button.click(timeout=6000)
            a.wait_for_function("!observe().raised.includes('Badr')", timeout=6000)
            walk(b, start)
            left = inspect(b, "second-left")
            assert not left["meeting"] and not left["spaces"]
            b.context.close()
    assert len(keys) == 3
    walk(a, [1584, 528])
    audience = inspect(a, "audience")
    assert audience["canRaise"] and audience["listenOnly"] and audience["heading"] == "up"
    assert seating["name"] in audience["inside"]
    button = a.get_by_test_id("raise-hand-button").first
    button.click(timeout=6000)
    a.wait_for_function("observe().raised.includes('Dana')", timeout=6000)
    inspect(a, "audience-hand")
    button.click(timeout=6000)
    assert audience["audience"] and not audience["speaker"] and not audience["talking"]
    assert not audience["meeting"] and len(audience["spaces"]) == 1
    stage_tiles = sites(a, stage)
    report["walkable_guest_stage_tiles"] = stage_tiles
    report["guest_stage_block_reason"] = a.evaluate(
        "id => gs.gameMapFrontWrapper.areasManager.getBlockReason(id)", stage["id"]
    )
    print("Stage access", report["guest_stage_block_reason"], stage_tiles)
    assert report["guest_stage_block_reason"] == "noAccess"
    save()
    assert not stage_tiles, stage_tiles
    assert not a.evaluate(
        """async z => {
      const result = await gs.getPathfindingManager().findPathFromGameCoordinates(
        gs.CurrentPlayer, {x:z.x + z.width/2, y:z.y + z.height/2}, false);
      return result.length;
    }""",
        stage,
    )
    report["guest_stage_path_denied"] = True
    a.keyboard.down("ArrowUp")
    a.wait_for_timeout(1150)
    a.keyboard.up("ArrowUp")
    blocked = inspect(a, "stage-blocked", 250)
    assert not blocked["speaker"]
    assert stage["y"] + stage["height"] <= blocked["feet"][1] < audience["feet"][1]
    walk(a, [944, 720])
    focus = inspect(a, "focus-library")
    assert (
        focus["heading"] == "up"
        and focus["silent"]
        and not any(focus[k] for k in ["meeting", "speaker", "audience", "spaces"])
    )
    walk(a, start)
    returned = inspect(a, "returned")
    assert not any(returned[k] for k in ["meeting", "speaker", "audience", "spaces"])
    assert not report["errors"], report["errors"]
    report["two_guests"] = len(report["joined"]) == 2


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM"),
            headless=True,
            args=[
                "--deny-permission-prompts",
                "--mute-audio",
                "--no-proxy-server",
                "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost",
                "--enable-unsafe-swiftshader",
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--disable-background-timer-throttling",
                "--disable-backgrounding-occluded-windows",
                "--disable-renderer-backgrounding",
            ],
        )
        report["chromium"] = browser.version
        try:
            run(browser)
            report["passed"] = True
        finally:
            save()
            browser.close()
