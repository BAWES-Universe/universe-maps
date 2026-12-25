"""Compile the walk mask, verify routes through the drawn openings, and pin runtime bytes."""
from collections import deque
from pathlib import Path
import hashlib
import json

root = Path(__file__).resolve().parents[1]
layout = json.loads((root / "src/layout.json").read_text())
W, H, S = 96, 64, 32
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
objects=[]
used=set()
for i,(name,mode,rect) in enumerate(layout["actions"],1):
    nearby={p for p in floor if inside(center(p),rect)}
    assert len(nearby)>=4 and not nearby & used,(name,nearby & used)
    used |= nearby
    web="watch.html" if not mode else f"table.html?mode={mode}&table={i}"
    x1,y1,x2,y2=rect
    objects.append(dict(id=i,name=name,type="area",x=x1*S/U,y=y1*S/V,
                        width=(x2-x1)*S/U,height=(y2-y1)*S/V,visible=True,rotation=0,
                        properties=properties(openWebsite=web,openWebsiteTrigger="onaction",
                          openWebsiteTriggerMessage="Watch TV · التلفزيون" if not mode else f"Play Kout Bo {mode} · الكوت",
                          openWebsiteAllowApi=False,openWebsiteClosable=True)))
    objects[-1]["class"]="area"  # Current Universe; type retained for older Tiled loaders.
    print(f"{name}: {len(nearby)} reachable action tiles")
layers.append(dict(id=4,name="floorLayer",type="objectgroup",draworder="topdown",x=0,y=0,
                   opacity=1,visible=True,objects=objects))
m=dict(type="map",width=W,height=H,tilewidth=S,tileheight=S,orientation="orthogonal",
       renderorder="right-down",version="1.10",tiledversion="1.11.2",infinite=False,
       compressionlevel=-1,nextlayerid=5,nextobjectid=len(objects)+1,layers=layers,
       properties=properties(mapName="Diwaniyat Al-Kout | ديوانية الكوت"),
       tilesets=[tileset(1,"Original Kuwait blue-hour diwaniya","diwaniya-open.jpg",W*S,H*S),
                 dict(tileset(solid,"Wall and furniture masks","collision.png",S,S),
                      tiles=[dict(id=0,properties=properties(collides=True))]),
                 tileset(solid+1,"Spawn marker","collision.png",S,S)])
(root/"diwaniya.tmj").write_text(json.dumps(m,ensure_ascii=False,separators=(",",":"))+"\n")
runtime=("diwaniya.tmj","diwaniya-open.jpg","collision.png","table.html","watch.html","panel.css")
(root/"runtime.sha256").write_text("".join(f"{hashlib.sha256((root/f).read_bytes()).hexdigest()}  {f}\n" for f in runtime))
print(f"{len(floor)} connected walk tiles; both sides of each doorway reachable")
