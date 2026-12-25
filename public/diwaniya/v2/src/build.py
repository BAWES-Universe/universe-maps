"""Compile the walk mask, verify routes through the drawn openings, and pin runtime bytes."""
from collections import deque
from pathlib import Path
import hashlib
import json

from palm_tiles import palm_tiles

root = Path(__file__).resolve().parents[1]
layout = json.loads((root / "src/layout.json").read_text())
W, H, S = 48, 32, 32
image_w, image_h = layout["coordinate_space"]
U, V = image_w / W, image_h / H

def center(p):
    return ((p[0]+0.5)*U, (p[1]+0.5)*V)

def tile(p):
    return (int(p[0]/U), int(p[1]/V))

def inside(p, rect):
    return rect[0] <= p[0] <= rect[2] and rect[1] <= p[1] <= rect[3]

grid = [(x, y) for y in range(H) for x in range(W)]
floor = {p for p in grid if any(inside(center(p), r) for r in layout["floor"])
         and not any(inside(center(p), r) for r in layout["obstacles"])}
# The carpet and cushions can be stood on. Backs/arms remain outside the walk mask.
# The planters/trunk bases collide; the canopy is in the foreground layer, not the walk mask.
palm_cells = {p for p in grid if any(inside(center(p), palm["base"]) for palm in layout["palms"])}
seats = {p for p in grid if any(inside(center(p), surface["walk"]) for surface in layout["seat_surfaces"])}
assert not palm_cells & seats
# A player's feet can reach each card-table chair. Only tabletops collide.
kout_tops = {tuple(p) for table in layout["kout_tables"] for p in table["top"]}
kout_places = {tuple(place["tile"]) for table in layout["kout_tables"] for place in table["places"]}
assert len(kout_places) == sum(len(table["places"]) for table in layout["kout_tables"])
assert kout_places <= floor, sorted(kout_places-floor)
assert not kout_tops & (seats | kout_places | palm_cells)
floor = (floor | seats) - palm_cells - kout_tops
spawn = tile(layout["start"])
assert spawn in floor
connected = {spawn}
queue = deque([spawn])
while queue:
    x, y = queue.popleft()
    for step in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
        if step in floor - connected:
            connected.add(step)
            queue.append(step)
assert floor == connected, sorted(floor-connected)
for surface in layout["seat_surfaces"]:
    cells = {p for p in grid if inside(center(p), surface["walk"])}
    assert len(cells) >= 3 and cells <= connected, surface["name"]
    assert all(tile(p) in connected for p in surface["approach"]), surface["name"]
    assert all(tile(p) not in floor for p in surface["blocked"]), surface["name"]
    print(f'{surface["name"]}: {len(cells)} reachable cushion tiles, solid backs and arms')
# Even when every chair is occupied, the aisle to each place stays open.
aisle_floor = floor - kout_places
reachable_aisles = {spawn}
q = deque([spawn])
while q:
    x, y = q.popleft()
    for step in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
        if step in aisle_floor - reachable_aisles:
            reachable_aisles.add(step)
            q.append(step)
for table, count in zip(layout["kout_tables"], (6, 4, 4), strict=True):
    assert len(table["places"]) == count
    for place in table["places"]:
        spot, aisle = tuple(place["tile"]), tuple(place["aisle"])
        assert spot in connected and aisle in reachable_aisles, (table["name"], place)
        assert sum(abs(a-b) for a,b in zip(spot, aisle)) == 1
    assert all(tuple(p) not in floor for p in table["top"])
    print(f'{table["name"]}: {count} reachable player places, clear approaches, solid tabletop')

properties = lambda **kw: [dict(name=k,type="bool" if type(v) is bool else "string",value=v) for k,v in kw.items()]
def layer(i, name, data):
    return dict(id=i,name=name,type="tilelayer",width=W,height=H,opacity=1,visible=True,x=0,y=0,data=data)

def tileset(first, name, src, width, height):
    return dict(firstgid=first,name=name,image=src,imagewidth=width,imageheight=height,
                tilewidth=S,tileheight=S,columns=width//S,tilecount=(width//S)*(height//S),margin=0,spacing=0)

for name, start, end, width in layout["doorways"]:
    a,b = tile(start),tile(end)
    assert a[0]==b[0] or a[1]==b[1]
    if a[0]==b[0]:
        cross_sets=[{x-a[0] for x in range(a[0]-2,a[0]+3) if (x,y) in floor} for y in range(min(a[1],b[1]),max(a[1],b[1])+1)]
    else:
        cross_sets=[{y-a[1] for y in range(a[1]-2,a[1]+3) if (x,y) in floor} for x in range(min(a[0],b[0]),max(a[0],b[0])+1)]
    lanes=set.intersection(*cross_sets)
    assert any(set(range(i,i+width))<=lanes and i<=0<i+width for i in lanes), (name,lanes,width)
    print(f"{name}: {width}+ walkable tiles through opening")

solid=W*H+1
layers=[layer(1,"Textured diwaniya",list(range(1,solid))),
        layer(2,"Walk boundaries",[0 if p in floor else solid for p in grid]),
        layer(3,"start",[solid+1 if p==spawn else 0 for p in grid])]
# No baked interactions: new rooms add them in the Universe Map Editor.
layers.append(dict(id=4,name="floorLayer",type="objectgroup",draworder="topdown",x=0,y=0,
                   opacity=1,visible=True,objects=[]))
# Universe and WorkAdventure draw tile layers after the floorLayer above players.
foreground, (atlas_w,atlas_h), count = palm_tiles(root, layout, W,H,S,solid+2)
layers.append(layer(5,"Palm fronds above Wokas",foreground))
for palm in layout["palms"]:
    a,b=map(tile,palm["crossing"])
    assert a[1]==b[1]
    crossing=[(x,a[1]) for x in range(a[0],b[0]+1)]
    assert set(crossing)<=connected, (palm["name"], crossing)
    assert not foreground[a[1]*W+a[0]] and not foreground[b[1]*W+b[0]], palm["name"]
    assert sum(bool(foreground[y*W+x]) for x,y in crossing)>=3, palm["name"]
    assert all(p not in floor for p in palm_cells)
    print(f'{palm["name"]}: enters from clear paving, walks behind fronds, exits; base blocked')
m=dict(type="map",width=W,height=H,tilewidth=S,tileheight=S,orientation="orthogonal",
       renderorder="right-down",version="1.10",tiledversion="1.11.2",infinite=False,
       compressionlevel=-1,nextlayerid=6,nextobjectid=1,layers=layers,
       properties=properties(mapName="Diwaniyat Al-Kout | ديوانية الكوت"),
       tilesets=[tileset(1,"Original Kuwait blue-hour diwaniya","diwaniya-woka-scale.jpg",W*S,H*S),
                 dict(tileset(solid,"Wall and furniture masks","collision.png",S,S),
                      tiles=[dict(id=0,properties=properties(collides=True))]),
                 tileset(solid+1,"Spawn marker","collision.png",S,S),
                 dict(tileset(solid+2,"Palm canopy cutouts","diwaniya-palms-foreground.png",atlas_w,atlas_h),tilecount=count)])
(root/"diwaniya.tmj").write_text(json.dumps(m,ensure_ascii=False,separators=(",",":"))+"\n")
runtime=("diwaniya.tmj","diwaniya-woka-scale.jpg","collision.png","diwaniya-palms-foreground.png")
(root/"runtime.sha256").write_text("".join(f"{hashlib.sha256((root/f).read_bytes()).hexdigest()}  {f}\n" for f in runtime))
print(f"{len(floor)} connected walk tiles; both sides of each doorway reachable")
