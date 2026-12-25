# ديوانية الكوت · Diwaniyat Al-Kout

A Kuwaiti diwaniya at blue hour. Walk in from the sikkah and through the open gate. The central courtyard has dallah service and sadu benches, with a main card table and snug to the west, two smaller card tables to the east, and the TV lounge to the southeast. Architectural inspiration: [Kuwait's diwaniya tradition](https://ich.unesco.org/en/RL/the-diwaniya-a-unifying-cultural-practice-in-kuwait-02281).

## Woka-scale, editor-ready base

48 × 32 tiles at the standard 32 px tile size. The scene is at native scale, not enlarged 2×: Wokas are twice as large relative to the furniture as in the previous PR build. Doorways are visibly open and the seats do not block them. The detached entrance lamps are gone; the wall-mounted lights remain.

The bases of both planters are solid. Their fronds and upper trunks are foreground tiles; you can walk behind them and emerge on the other side. The three sofas' cushion surfaces are walkable from the front; their arms and backs are solid. The Kout chairs are walkable too: six player places at the west table (five chairs and an open place), four at each east table. The tabletops stay solid and the aisles remain open even with every spot occupied. This is collision geometry, not a Sit action.

Only the base art, collision and spawn ship. There are **no** gameplay scripts, prompts, URL actions, TV player, WAM, custom objects or areas. Add Kout links, TV, optional Sit actions, and other interactions in a new room using Universe Map Editor. Do not replace a live room's map or overlay.

## Verify

With Pillow installed, run `python3 src/build.py` then `sha256sum -c runtime.sha256`. The builder checks the connected floor and at least two continuous walking lanes across each side threshold. `src/layout.json` defines the floor and furniture collision separately from the atlas. Review the exact PR revision using the Maps workflow's Play link; that link uses WorkAdventure, separate from managed Universe rooms.
