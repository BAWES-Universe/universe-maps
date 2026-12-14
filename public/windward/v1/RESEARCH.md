# Reference checks for Windward

The December 14 review used public metadata and map files. It did not enter an occupied Headquarters or change an existing room. Repository source, the Pages tree and Orbit rooms have different contents.

| Source | Observation | Decision |
| --- | --- | --- |
| [Production Headquarters](https://universe.bawes.net/@/bawes/bawes/headquarters) and its [base map](https://rveiio.github.io/BAWES-virtual/office.tmj) | The production resolver pointed to a room WAM referencing a 128 × 128 office with 32 px tiles, three silent arrival tiles, a staffed desk position, 25 animation definitions and five 512 px textures. The overlay added six exits and a website action. | Put the guide on the first sightline from a quiet group arrival. Keep working spaces in reach past the counter. Leave live routes and placements alone. |
| [BAWES Work](https://bawes.net/use-cases/work) and [Events](https://bawes.net/use-cases/events) | The first visit needs a support point and people working in view. Quiet work, team conversations, presentations and networking have different audio needs. | Separate the silent library, proximity studio, three meeting rooms, listener seating and presenter area. Give the café and reading terrace independent routes. |
| [N01 to N50](https://github.com/BAWES-Universe/universe-maps/tree/0590e45f3a4a8a0141fa703bdd9abfbe55e3f975/recovered/2026-10-13-collection-v1) | All 50 mark a silent arrival. 47 place arrival in the southern third. The work maps couple practice and demonstration space. N43, N44, N45 and N48 have stage and listener definitions. | A southern lift leads to a double-sided reception path. A single stage faces a split audience, set apart from unrelated traffic. |
| [Lantern Souk, path repair r8b](https://github.com/BAWES-Universe/universe-maps/tree/0590e45f3a4a8a0141fa703bdd9abfbe55e3f975/templates/2026-10-11-path-repairs/souk-floor-r8b/map32) | The recovered r6, approved r7 and r8b use the same art. The water plays 8 × 140 ms frames across 26 tiles. The rim stays dry and still. Warm lantern pools on paving contrast with the cooler sky. R8b opens 74 additional cells. The first Night Market release lacks this fountain. | Use a fixed compass and basin with 24 synchronized moving cells, 12 × 110 ms. Keep a broad loop open around it. Warm light is baked into the deck. Animated lights, arrowheads and turbine bearings share definitions. |
| [Campus11](https://github.com/BAWES-Universe/universe-maps/pull/13), [templates](https://github.com/BAWES-Universe/universe-maps/pull/18) and [Sky Campus](https://github.com/BAWES-Universe/universe-maps/pull/23) | Older deployments used versioned paths and Sky Campus recorded client evidence. Its published review build has 105 textures and a 512 × 448 grid at 16 px. | Retain the 192 px main gate and 96 px meeting thresholds. Test the new plan with scale-1 Wokas and 32 px tiles. Separate plain TMJ evidence from the WAM path. Publish only new files with an expected-head check. |

The Headquarters TMJ digest at inspection was `92b5d01003eba334bf6d594430b7409237b5213d41620ad5dea92ccbefac735b`. The Market findings apply to the served Lantern Souk. I could not verify a specific Orbit market room.

## Texture cost

Sum image width × height × 4 per declared texture. This estimates one decoded RGBA copy. It excludes audio, upload buffers, mipmaps, browser heap, avatars, media calls and GPU overhead.

| Map | MiB |
| --- | ---: |
| Live Headquarters | 5.00 |
| N01–50 range | 3.63–6.63 |
| Lantern Souk r8b | 10.19 |
| Windward | 24.875 |
| Campus11 | 47.50 |
| Sky Campus review | 360.44 |

Windward is heavier than the small templates. The seven PNGs are each at most 1024 px per edge. The source sprites, walkthrough and review images are outside the runtime dependency graph. Physical iOS and Android memory, thermal behaviour, calls and reconnect under load are still open checks. This comparison does not diagnose a previous mobile crash.
