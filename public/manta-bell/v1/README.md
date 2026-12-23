# The Manta Bell · v1

[Enter the shared WorkAdventure preview](https://play.workadventu.re/_/manta-bell-v1/bawes-universe.github.io/universe-maps/manta-bell/v1/bell.tmj) · [Universe playthrough](review/walk.mp4) · [Two guests](review/22-duet.jpg) · [Portrait](review/21-phone-duet.jpg)

![The Manta Bell seen from above, with the diving bell south of the glass, the tea salon to the west and the nursery to the east](review/overhead.jpg)

## Take the dive

Walk north from the little bell. The pressure door opens and the water clears as you reach the glass. Follow the brass rim around the ray or cross directly over its back. The four blue seats are around a dallah and two cups. Stop on a cushion to turn towards the tray, then walk to leave. Seats use the Woka’s existing idle pose and a foreground chair edge.

Take the two pearl discs with a friend, one per diver. Hold still together for a beat to trace a golden constellation over the ray and sound a chord. Step off to reset it. For a quieter conversation, walk west to the two red chairs behind the salon door. This is ordinary proximity chat. The salon provides distance without private access or muting.

Follow the bent walkway east to the shell. The little rays lead back to a pearl on the tea tray. This discovery lasts for your visit. Walk south to return. Both doors open automatically from either side. The solid rails and furniture keep the same footprint throughout.

## Edit and rebuild

The room loads exactly the seven files in [runtime.sha256](runtime.sha256). Use [bell.tmj](bell.tmj) as the finite orthogonal Tiled entry. The source of truth for a rebuild is [src/build.mjs](src/build.mjs) with [src/fittings.mjs](src/fittings.mjs), the unscaled [station plate](src/station.png) and the hand-edited [room script](bell.js). Port any direct Tiled edits back into the builder before regenerating.

- The 48 × 32 plan uses 32 px cells. Edit the three deck spans and the matching walk function together. [Hull overlay](review/hull.jpg) shows blocked cells in dark violet.
- Seat, pearl and discovery anchors live on floorLayer as Tiled point objects in floor pixels. The script uses the character origin plus 16 px to compare feet. The trim layer above it covers the edges of the trays and chair fronts. The upper 32 × 21 px at each seated position must stay clear.
- Change the pair effect in the call canvas, the shell trail in find and the bell partials in chime. The room script controls visual layers and local sound. It reads nearby player positions through the iframe API. It writes no room state and uses no remote services, player data storage or WAM.
- The layers are local to each client. A solo player sees the disc light. Both participants see the golden tide. A spectator need not be subscribed to both players. Door leaves are visual and default open if scripting is unavailable.

Run from this directory on Linux x64 with Node 22 and npm. This uses a temporary build tree so dependencies stay out of the served directory. To update an edited candidate, run the same build commands in a working copy and commit the new outputs together.

```sh
set -eu
root="$PWD"
out="$(mktemp -d)"
cp -R src bell.js "$out/"
(
  cd "$out"
  mkdir review
  npm ci --prefix src --no-audit --no-fund
  node src/build.mjs
  node src/verify.mjs
  sha256sum -c "$root/runtime.sha256"
  cmp review/overhead.jpg "$root/review/overhead.jpg"
)
```

## Reproduce in the BAWES Universe client

Use a disposable Linux checkout on a trusted development machine with Git, Bash, curl, Python 3, Node 22 and npm. Starting in the **universe-maps root** on this branch, use a sibling checkout pinned to the tested universe-develop commit.

```sh
git clone --no-checkout https://github.com/BAWES-Universe/workadventure-universe.git ../game
git -C ../game checkout --detach 1a8895e257a6e8997e5028f3d4f24884dc3d3540
bash public/manta-bell/v1/src/review-client.sh ../game --prepare
```

[Join the local Universe room](http://localhost:8000/_/global/localhost:8787/manta-bell/v1/bell.tmj) as a guest. A separate browser profile can join as the second guest. Stop with Ctrl+C. Omit `--prepare` after the initial install. The helper starts the actual Game back and Pusher services, Vite and a local CORS server. Keep ports 8000, 8001, 8080, 8082, 8787 and 50051 off public networks. It generates protocol, translation and iframe artifacts in the disposable checkout. No changes to tracked client files are required.

To replay the checks, stop that session and run the following from the same repository root. Playwright writes new evidence in a temporary directory. Set CHROMIUM to use a specific installed Chromium executable.

```sh
python3 -m venv /tmp/manta-qa
/tmp/manta-qa/bin/python -m pip install playwright==1.62.0
/tmp/manta-qa/bin/python -m playwright install chromium
bash public/manta-bell/v1/src/review-client.sh ../game /tmp/manta-qa/bin/python public/manta-bell/v1/src/journey.py
```

## Audit notes

- [Offline results](review/checks.json) cover every tile ID, atlas header, animation frame, cardinal route and seat head mask. All 337 open cells connect. The pinned Universe MapValidator also accepted the map at info level. A fresh Linux rebuild reproduced the seven file hashes and both review renders.
- [Journey log](review/journey.json) has 36 behavioral checks plus two idle samples. The harness uses right-clicks, keys, simulated touch and the real GameScene pathfinder. It waits for the final position after automatic route recalculations on visibility changes. The screen recording is a silent capture from the desktop session, scaled to 896 × 560. The return target is the hatch tile, with the click aligned to its center. A preliminary test used four tile-edge targets that the client shifted 16 px to fit the Woka. The recorded rerun uses tile centers throughout.
- [Motion observations](review/motion.json) include six game captures of one water tile. Reduced motion at join hid the animation layer. In that run, changing the preference while joined left it visible, because a sandboxed hidden script frame does not get the change event. bell.js now also checks the preference whenever you move, so the next step applies it.
- After those recordings, bell.js changed in two small ways: the preference check above, and a chair approach that was interrupted is tried again when you next stop on that cushion. Both were checked in Chromium with a stubbed scripting API, not in a new game session. The bell.js hash in review/served.json is the earlier one. No other runtime file changed.
- [Public asset checks](review/served.json) include hashes, status, MIME and CORS plus three preserved paths. The repo's Play link uses a WorkAdventure test instance. The equivalent BAWES public URL pattern resolved to a default office when checked. Local acceptance used the pinned BAWES client, real WebSocket rooms and two guest browser contexts. No physical phone, live microphone, conferencing, Orbit authorization or production persistence test was performed. The local services log missing admin and disabled server-side persistence for local maps.
- The 3 PNGs occupy 7.375 MiB at four bytes per pixel. This estimate excludes browser, engine, audio and GPU overhead. The preview has 18,432 tile-layer cells. For scale, the previous Pages snapshot had 146 TMJ paths and 134 distinct TMJ blobs, including the N01–N50 set. Those 50 use native 32 px tiles, four tile layers and 3.63–6.63 MiB of declared texture data. Sky Campus has 5,505,024 tile-layer cells and about 360.44 MiB of declared textures. These numbers cannot predict a particular phone's memory limit.
- The preview was added to gh-pages under manta-bell/v1/ only. The 2,156 older files retain identical paths, modes and blob IDs. The previous list and the new list with this prefix excluded give the same SHA-256 of NUL-delimited recursive Git tree entries, `17b085fd59f57d0b72ecdac44e7b4c9bf1f38b5233bf0a707aebf5b895a50e72`. At that time a master build would have replaced the previews with a much smaller tree. Publishing is now additive (#26), so merging this package keeps every hosted file.

## Provenance

The coral seascape, brass station and blue manta in src/station.png were generated for this map with OpenAI image generation. The concept and registered 1536 × 1024 plate are original to this submission. The walking surface, gates, furniture, lettering, pearl discs, golden outline, ray pups, plankton animation, collision plan and interaction logic are authored here. Both WAV files are synthesized by the builder from sinusoidal partials. There are no copied map tiles, external font files, audio samples or bundled Woka sprites. Review captures show the respective clients' own avatars and interface. Existing repository licenses and upstream client rights remain unchanged. The build dependency @napi-rs/canvas 0.1.80 is MIT licensed and installed only for compilation and verification.

## Run the client schema check

After preparing the sibling game checkout, run this from the universe-maps root.

```sh
here="$PWD/public/manta-bell/v1"
(cd ../game && node --import tsx "$here/src/map-validator.cjs" "$here")
```

## Hosted guest test

The preview was also joined as an anonymous guest with telemetry, third-party integrations, microphone and camera access blocked. The hosted test network reported an unreachable TURN relay and timeouts for a separate host admin script. The sandbox also reported unavailable service worker access. Room movement worked. The map has no dependency on the admin script or any video service. [Guest session](review/guest.json) contains the public asset requests, WebSocket frame counts and position samples. No authentication tokens or socket payloads are included.
