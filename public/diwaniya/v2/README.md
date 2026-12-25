# ديوانية الكوت · Diwaniyat Al-Kout

A Kuwaiti blue-hour courtyard and Kout hangout. Enter from the sikkah, meet by the dallah counter and woven benches, play Bo 6 in the west room or Bo 4 at either east table, or head to the TV lounge. The skyline is scenery, not floor.

The map is 96 × 64 at a native 32px tile size, a third larger per axis than the first visual prototype. The five interior thresholds are **already open**; no delayed door animation. Obstructing sofa sections were cleared while keeping the courtyard benches and the lower TV sofa. Lounge furniture is scenery, not a claim to a live game seat, and does not require a script to pass.

- **Kout:** Use the table prompt, create a private Kout table in the existing game, and share its invite with your friends privately. The map never reveals invite codes or tracks occupancy.
- **TV:** Use the lounge prompt to open a personal viewer. No automatic playback, shared synchronization, or preselected stream. Use the direct link if the video refuses to embed.
- **Chill:** The courtyard, benches, and small west snug have no mandatory UI or game prompt.

## Review

Use the immutable **Play** link in the Maps PR's CI summary or import the exact PR TMJ URL into a fresh Universe test room. Do not replace an existing room's map. Test one continuous loop: street → gate → courtyard → Bo 6 → west snug → both Bo 4 tables → TV from the north passage → courtyard through the TV side door. Check Escape/Back and the private Kout invite with two clients. A WorkAdventure preview is not proof of Universe multiplayer, proximity, or phone behavior.

Run `python3 src/build.py` and `sha256sum -c runtime.sha256` here. The builder checks all six openings for connected, contiguous walk lanes and four reachable, non-overlapping action areas. The JPEG atlas is also the editable full map artwork in row-major order. Collision and action geometry are separately editable in `src/layout.json`. Map artwork is original and based on [Kuwait’s diwaniya tradition](https://ich.unesco.org/en/RL/the-diwaniya-a-unifying-cultural-practice-in-kuwait-02281).
