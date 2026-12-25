"""Build a transparent foreground tileset sampled from the baked 32px map art.

The base JPEG stays intact. Only pixels selected as palm foreground are copied
into a second atlas. This keeps color, pixel registration and lighting identical
when the map is empty while letting the renderer draw fronds over avatars.
"""
from collections import deque
from PIL import Image, ImageDraw

def palm_tiles(root, layout, w, h, s, first_gid):
    art = Image.open(root / "diwaniya-woka-scale.jpg").convert("RGB")
    assert art.size == (w*s, h*s)
    rgb = art.load()
    foliage = set()
    for palm in layout["palms"]:
        x1, y1, x2, y2 = palm["foreground"]
        # The paving is blue/purple; the leaves and trunk have a green/yellow
        # bias. Keep the material connected to the tree, not isolated pavement.
        candidates = set()
        for y in range(y1, y2):
            for x in range(x1, x2):
                r,g,b = rgb[x,y]
                if g-b >= 8 and max(r,g)-b >= 13 and r-g <= 34 and g > 15:
                    candidates.add((x,y))
        # Retain substantial chromatic components: dark separations split
        # some neighboring fronds into distinct components in the baked art.
        connected = set()
        while candidates:
            seed = candidates.pop()
            component = {seed}
            queue = deque([seed])
            while queue:
                x,y = queue.popleft()
                for dy in (-1,0,1):
                    for dx in (-1,0,1):
                        p=x+dx,y+dy
                        if p in candidates:
                            candidates.remove(p)
                            component.add(p)
                            queue.append(p)
            if len(component)>=24:
                connected |= component
        # Recover the 1px dark outline immediately touching a frond. Do not
        # extend onto surrounding paving or copy rectangular blocks of floor.
        outline = set()
        for x,y in connected:
            for p in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if x1 <= p[0] < x2 and y1 <= p[1] < y2:
                    r,g,b = rgb[p]
                    if max(r,g,b) <= 94 and b <= max(r,g)+5:
                        outline.add(p)
        trunk = Image.new("1", (x2-x1,y2-y1))
        ImageDraw.Draw(trunk).polygon([(x-x1,y-y1) for x,y in palm["trunk_outline"]], fill=1)
        trunk_pixels = {(x+x1,y+y1) for y in range(y2-y1) for x in range(x2-x1) if trunk.getpixel((x,y))}
        mask = connected | outline | trunk_pixels
        assert len(mask) > 3000, (palm["name"],len(mask))
        assert len(mask) < (x2-x1)*(y2-y1)*0.72, "copied pavement instead of a cutout"
        foliage |= mask
        print(f'{palm["name"]}: {len(mask)} visible foreground pixels')
    cells = sorted({(x//s,y//s) for x,y in foliage}, key=lambda p:(p[1],p[0]))
    indices = {p:i for i,p in enumerate(cells)}
    cols = 8
    atlas = Image.new("RGBA", (cols*s,((len(cells)+cols-1)//cols)*s))
    ap = atlas.load()
    for x,y in foliage:
        i = indices[x//s,y//s]
        ap[(i%cols)*s+x%s,(i//cols)*s+y%s] = (*rgb[x,y],255)
    atlas.save(root / "diwaniya-palms-foreground.png", optimize=True)
    # Independent reconstruction check: each non-zero foreground pixel is
    # precisely the original at the same in-world coordinates.
    for (cx,cy),i in indices.items():
        for y in range(s):
            for x in range(s):
                ox,oy = cx*s+x,cy*s+y
                sample = ap[(i%cols)*s+x,(i//cols)*s+y]
                assert sample == ((*rgb[ox,oy],255) if (ox,oy) in foliage else (0,0,0,0))
    return [first_gid+indices[x,y] if (x,y) in indices else 0 for y in range(h) for x in range(w)], atlas.size, len(cells)
