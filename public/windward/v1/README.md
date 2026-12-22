# Windward · version 1

[Enter the shared preview](https://play.workadventu.re/_/windward-v1/bawes-universe.github.io/universe-maps/windward/v1/windward.tmj) · [Watch the Universe client](review/walk.mp4) · [See the floor plan](review/overhead.jpg) · [Inspect collision](review/walkable.jpg)

Start on the brass compass at the tail of the airship. The lift is silent. Walk north through the wide glass gate, past the welcome desk to the fountain. Both sides of the counter stay open. A human host can sit at the guide point behind it, at feet (1648, 1648) in pixels, tile (51, 51) counting from zero. The point places no resident and creates no bot.

| Where to go | What to try |
| --- | --- |
| West | Take adjacent seats at the marked pair desk. Both laptops light when the two places fill. Walk away to clear. The studio has six pairs of laptops, two project tables and four quiet desks behind the library doors. |
| East | Meet in Sun, Moon or Dawn. All have four chairs around a shared table. Doors open on approach. Sit on a chair by stopping on it, then use movement to leave. |
| North | Face the stage from the two banks of 16 seats. A presenter stands on the brass marks for Demo, Questions or Break. Look for the change above the stage and at the back of the aisle. |
| South west | Move off the main path for tea with one other person among the palms. |
| South east | Meet at the coffee counter, then walk past the café tables to the telescope. Approach its south side and look into the clouds. The discovery lasts for this visit. |

## What each launch provides

The shared WorkAdventure test URL uses the repository's [map test route](../../../index.html) and the standalone TMJ. This gives you movement, the silent lift and library, proximity, chairs, doors, stage signs and the telescope. The desk light and cue signs use nearby positions available to each client. They store no identities or session data. If two marks are occupied, the nearer occupant wins, with a fixed order to break ties. Faraway guests may have different visibility. The signs are local scenery and never start streams.

The public URL does **not** import the companion WAM. Public stage access is open, and glass walls have no privacy or audio-isolation guarantee. For native meeting and event tests use the fresh-room launch below. The exact same TMJ, art and script run in both. No action on an existing overlay is part of this procedure.

## Optional fresh-room overlay

The standalone TMJ provides ordinary proximity and Tiled quiet areas. Only a new WAM room loads the additional event and meeting rules. The overlay does not modify an existing room or enable global broadcasts.

- On a media-enabled server, walking onto the stage starts streaming for authorized presenters. The area accepts admin and editor tags. Universe also handles its own map-edit permissions and bot exceptions. Guests in the audience may listen, chat and raise a hand. Nearby audience conversations and attendee camera sharing with the stage are off.
- Each meeting room has its own room-scoped conversation. Entry requests muted audio and video. Chat and raised hands are available. Meetings start unlocked. A signed-in occupant can lock a room from inside. A lock is not a guarantee of confidentiality.
- The audience, meetings and other named destinations are searchable. The stage is excluded from search.

### Reproduce locally

On an isolated Linux development host with Node 22, npm, Python 3, Git, curl and Bash, run the following from the directory containing `windward.wam`. Use a disposable checkout for the client. The first launch installs its locked dependencies and generates ignored build products.

```bash
repo="$(mktemp -d)/game"
git clone --no-checkout https://github.com/BAWES-Universe/workadventure-universe.git "$repo"
git -C "$repo" checkout --detach 1a8895e257a6e8997e5028f3d4f24884dc3d3540
bash src/wam-server.sh "$repo" --prepare
```

Open [Windward in the local Universe client](http://localhost:18180/~/windward/v1/windward.wam) as a guest. Use a second browser profile for a second guest. Ctrl+C stops the four services and deletes the temporary map store. Reuse the same checkout without `--prepare` for subsequent launches. Keep the developer ports on a trusted network. The local client uses 18180, 18181 and 18188, the back service uses 18182 and 50161, and map-storage requires 3000 and 50053.

For the automated guest journey, use an environment with Python Playwright and Chromium installed. Set `CHROMIUM` to your local executable if needed. The last command writes screenshots and JSON into a new temporary directory.

```bash
map="$PWD"
(cd "$repo" && node --import tsx "$map/src/wam-check.cjs" "$map/windward.wam")
bash src/wam-server.sh "$repo" python3 src/wam-journey.py
```

The launcher checks each runtime SHA-256 before copying the files to a temporary store. The browser test rechecks those hashes over local HTTP and records each guest's requests. Dana and Badr approach opposite chairs in SUN, and Dana checks that Badr's raised hand appears and clears. Dana then visits MOON and DAWN, raises a hand in the audience, tries to walk onto the stage, sits in the quiet library and returns to arrivals. Native movement may request a new path as the doors open. The JSON records the first request and the final position separately.

The schema check uses Universe's own migration, map, and server rights code. The browser test exercises the stock client, Pusher, back and map-storage services. The launcher uses a fresh local copy with an empty custom entity collection and disables editing. It does not connect to Orbit, Matrix, Redis or an external media server. Expected warnings include unavailable Matrix and disabled scripting variable persistence for a local map. Media transmission, real presenters, invitations, signed-in locking, and production roles require separate testing.

## Bare TMJ in the pinned Universe client

From the universe-maps checkout root, with the same disposable Game checkout as above, run the commands below. If you skipped the WAM launcher, append `--prepare` to the first launch command. Stop the interactive server before running the automated one. The latter uses the same Playwright and Chromium setup. In the recorded tests Chromium was 158.0.8127.0.

```bash
bash public/windward/v1/src/review-client.sh "$repo"
# After stopping the interactive instance
bash public/windward/v1/src/review-client.sh "$repo" python3 public/windward/v1/src/journey.py
```

[Open the local TMJ room](http://localhost:8000/_/global/localhost:8787/windward/v1/windward.tmj). The movement test uses browser clicks, native pointer taps, keys and the client's own pathfinder for longer distances. It samples native animation IDs and checks the actual Woka position and visible layers. It never sets player coordinates. Use `REEL` with a new absolute directory to also capture timestamped desktop JPEG frames. The review movie compresses the journey in time and has no audio.

## Edit and rebuild

[windward.tmj](windward.tmj) is a finite orthogonal map with embedded tilesets and a 32 px grid. Edit the following files in `src/` for changes that survive regeneration. Direct edits in Tiled need to be reflected in the generator.

- [ship.mjs](src/ship.mjs) defines the deck, exterior, art registration, lighting fixtures, door widths and collision primitives. [rooms.mjs](src/rooms.mjs) defines room layouts, meetings, furniture, seats and stage cues. [light.mjs](src/light.mjs) adds planting beds, trim and light.
- [fountain.mjs](src/fountain.mjs) renders the 12 water frames offline. [build.mjs](src/build.mjs) also draws animated engine centres, lamp glints and approach arrows. [atlas.mjs](src/atlas.mjs) packs unique squares, embeds the animation definitions and writes layers and the manifest. The game draws ordinary tiles. No video, runtime shader, remote asset or timer loop supplies the fountain.
- [windward.js](windward.js) is the editable room script. It reads floorLayer markers, opens local visual door leaves and lets the Woka approach and face a chair using cancellable pathfinding. No controls are locked. The existing idle frame and foreground trim sell the seated pose. The permanent solid grid stays fixed. Access control belongs to Universe. [wam.mjs](src/wam.mjs) generates stable area IDs and the fresh-room overlay.

On Linux x64 with Node 22 and npm, from this directory, run a clean build away from the served tree. Copy the generator edits and outputs together into a new revision when intentionally changing the design. Unchanged sources must produce byte-identical results.

```bash
set -eu
root="$PWD"
out="$(mktemp -d)"
cp -R src windward.js "$out/"
(
  cd "$out"
  mkdir review
  npm ci --prefix src --no-audit --no-fund
  node src/build.mjs
  node src/verify.mjs
  sha256sum -c "$root/runtime.sha256"
  cmp "$root/review/overhead.jpg" review/overhead.jpg
)
# Optional, with the prepared Game repo from above
(cd "$repo" && node --import tsx "$root/src/map-validator.cjs" "$root")
```

## Art and code provenance

- [sky.png](src/sky.png), [garden.png](src/garden.png) and [cabin.png](src/cabin.png) are original OpenAI image-generation outputs made for this map. They supply the cloud texture and isolated foliage, clock, turbine, fountain, balloon, fixtures and counter sprites. They are included at source resolution for repeatable builds. No further generation or external download is needed after dependency installation.
- The ship shape, architectural and furniture geometry, sky tiling, decks, masks, glass, signs, small BAWES mark, movement rules and effects are drawn or implemented in code for this draft. The mark refers to BAWES and remains its owner's branding. No artwork was lifted from other maps.
- Shared drawing primitives, chair, dallah, lettering, seat-facing approach and launch/test scaffolding adapt our own [Manta Bell v1 work](https://github.com/BAWES-Universe/universe-maps/tree/6603989895d45086789420f0f68ecd009c3e7bf6/public/manta-bell/v1). All code required here lives in this directory. The pinned build-only dependency is @napi-rs/canvas 0.1.80. [Repository licensing](../../../README.md#-licenses) applies. Review screenshots are captures of the clients identified in the audit.

## Scope of the audit

See [reference research](RESEARCH.md), [offline checks](review/checks.json), [TMJ test](review/journey.json), [fresh-room test](review/wam/wam-journey.json), [hosted HTTP checks](review/served.json) and [the runtime manifest](runtime.sha256). The manifest contains the ten deployable files. The public TMJ route loads nine. Runtime and evidence are separate. A fresh WAM store also supplies its own empty entity collection during local testing.

The owner would need a separate migration decision for current exits, resident assignment, area permissions, placements and production integrations. This candidate does not import, move or clear any of them. Keep the PR in draft. The current master workflow publishes a complete directory and could remove Pages-only maps if triggered.
