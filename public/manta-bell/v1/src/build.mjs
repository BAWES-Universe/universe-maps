// Run with v1 as cwd. All scale, including the background, is 1:1.
import { loadImage, Path2D } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import { readFileSync as read, writeFileSync as save } from 'node:fs';
import { sheet,disc,glint,pearl,glow,bridge,chair,tray,oyster,pad,gate,pup } from './fittings.mjs';
const W=48,H=32,N=W*H,T=32, mid=n=>n*T+16, cells=f=>Array.from({length:N},(_,i)=>f(i%W,Math.floor(i/W)));
const ground=sheet(), trim=sheet(), air=sheet(), tea=sheet(), call=sheet(), find=sheet(), port=sheet(), starboard=sheet();
const raw=await loadImage('src/station.png');
if(raw.width!==W*T||raw.height!==H*T)throw Error('Expected the registered 1536 x 1024 plate');
ground.drawImage(raw,0,0);

// Clear span of the three passages. Rails are outside the walkable grid.
const bend=x=>320+32*Math.max(0,Math.min(1,(x-1120)/96));
bridge(ground,277,498,()=>320,76);
bridge(ground,1031,1345,bend,82);
bridge(ground,570,804,()=>768,74,true);
gate(ground,air,768,672);
gate(ground,tea,368,320,true);
const property=(name,value,type='string')=>({name,type,value});
const objects=[];
function spot(type,name,x,y,properties=[]){
  objects.push({type,name,x,y,point:true,width:0,height:0,id:objects.length+1,rotation:0,visible:true,properties});
}
for(const [x,y,dir,name] of [
  [720,400,'down','deck-nw'],[816,400,'down','deck-ne'],[720,464,'up','deck-sw'],[816,464,'up','deck-se'],
  [176,304,'right','salon-west'],[240,304,'left','salon-east']
]){
  chair(ground,trim,x,y,dir,x<400);
  spot('seat',name,x,y,[property('facing',dir)]);
}
tray(ground,trim,768,432,62); tray(ground,trim,208,304,30);
for(const [x,layer,name] of [[720,port,'port'],[816,starboard,'starboard']]){
  pad(ground,x,304,false);pad(layer,x,304,true);
  spot('pad',name,x,304);
}
oyster(ground,1392,272,false);
oyster(find,1392,272,true);
spot('discovery','nursery',1392,336);
for(const args of [[1444,268,.72,.75],[1474,310,.46,1.04],[1459,218,.45,.32],[1360,215,.62,-.33],
  [1282,263,.52,-1.7],[1194,232,.73,-1.1],[1118,192,.5,-1.03],[1066,124,.45,-.25],[919,193,.5,-.6]]) pup(find,...args);
pearl(find,768,429,6);glint(find,766,426,5);

// Handmade 5x7 lettering avoids font/runtime dependencies and unreadable repeated prompts.
const font={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',
 F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',I:'0e04040404040e',J:'0702020212120c',
 K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11191513111111',O:'0e11111111110e',
 P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
 U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
 '<':'0004081f080400','>':'0004021f020400','^':'040e1504040400','*':'00040e1f0e0400',' ':'00000000000000'
};
function sign(c,x,y,text){
  const w=6*text.length+18;
  c.beginPath();c.roundRect(x-w/2,y-8,w,16,6);c.fillStyle='#0b2634';c.fill();
  c.strokeStyle='#321605';c.lineWidth=3;c.stroke();c.strokeStyle='#fabe68';c.lineWidth=1;c.stroke();
  for(const s of [-1,1])disc(c,x+s*(w/2-5),y,1.5,'#ffdb78');
  [...text].forEach((char,i)=>font[char].match(/../g).forEach((row,j)=>{
    c.fillStyle='#ffecac';
    for(let k=0;k<5;k++)if(parseInt(row,16)&(16>>k))c.fillRect(x-3*text.length+i*6+k,y-4+j,1,1);
  }));
}
sign(ground,768,765,'^  MANTA BELL  ^');
sign(ground,768,552,'< TEA    *    REEF >');
sign(ground,768,337,'ONE DIVER ON EACH PEARL');

sign(find,1392,390,'THE NURSERY');

// The duet lights a second, gilt outline in the glass and a radial star chart.
const wing=new Path2D('M 741 140 Q 710 163 726 199 C 694 233 608 205 566 268 Q 635 248 740 346 L 758 358 L 769 331 L 781 359 Q 868 263 969 270 C 922 200 846 233 811 198 Q 830 164 795 140 L 801 174 L 733 174 Z');
call.save();call.shadowBlur=22;call.shadowColor='#ffd64899';call.fillStyle='#ff9c2355';call.fill(wing);
for(const [w,col] of [[8,'#ffa00060'],[4,'#ffb42c'],[1.5,'#fffed4']]){
  call.lineWidth=w;call.strokeStyle=col;call.stroke(wing);
}
call.restore();
for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  const x=768+213*Math.cos(a), y=298+198*Math.sin(a);
  if(i%4===0)glint(call,x,y,11);
  else disc(call,x,y,2.1,'#fff7a4');
}
for(let d=0;d<2;d++){
  call.save();call.translate(768,0);if(d)call.scale(-1,1);
  const points=[[7,193],[31,218],[58,236],[106,247],[145,249],[172,260],[129,269],[93,275],[68,293],[26,269],[7,237]];
  call.beginPath();for(const [x,y] of points)call.lineTo(x,y);
  call.lineWidth=1;call.strokeStyle='#ffe477';call.stroke();
  for(const [x,y] of points){glow(call,x,y,20,'#ffbc16');glint(call,x,y,7)}
  call.restore();
}
for(const r of [221,225,236])disc(call,768,298,r,null,'#ffde76',1.5,r*.94);
for(const [x,y] of [[639,346],[881,326],[758,206],[745,262],[779,247],[711,193],[817,194]])glint(call,x,y,15);
glow(call,768,298,63,'#ffbf36');glint(call,768,298,21);
// Leave the pearl bearings and the response readable against the illuminated wings.
for (const x of [720,816]) { pad(call,x,304,false);pad(call,x,304,true); }
sign(call,768,337,'    THE GOLDEN TIDE    ');

// A discrete permanent hull. Both directions of travel always have the same grid.
function walk(x,y){
  const px=mid(x),py=mid(y);
  if((y===13 && (x===23||x===24)) || (x===6&&y===9) || (x===43&&y===8))return false;
  if(Math.hypot((px-768)/284,(py-298)/270)<1)return true;
  if(x>=23&&x<=24&&y>=17&&y<=25)return true;
  if(Math.hypot(px-768,py-873)<89)return true;
  if(x>=4&&x<=8&&y>=7&&y<=11)return true;
  if(x>=9&&x<=15&&(y===9||y===10))return true;
  if(x>=32&&x<=41 && Math.abs(py-bend(px))<=32)return true;
  if(x>=42&&x<=44&&y>=9&&y<=11)return true;
  return x===43&&y===12;
}

const files=['bell.js'], layers=[],tilesets=[];
const copyright='The Manta Bell • Original art and fittings for BAWES Universe • see README.md';
function tileset(c,name,tiles=[]){
  const image=name+'.png', imagewidth=c.canvas.width,imageheight=c.canvas.height;
  save(image,c.canvas.toBuffer('image/png'));files.push(image);
  const firstgid=1+tilesets.reduce((n,t)=>n+t.tilecount,0);
  tilesets.push({name,image,imagewidth,imageheight,firstgid,tiles,columns:imagewidth/T,tilewidth:T,tileheight:T,
    tilecount:imagewidth*imageheight/T/T,margin:0,spacing:0,properties:[property('tilesetCopyright',copyright)]});
  return firstgid;
}
function layer(name,data,visible=true){
  layers.push({name,id:layers.length+1,type:'tilelayer',x:0,y:0,width:W,height:H,visible,opacity:1,data});
}
const bases=['west','east'].map((n,i)=>{
  const c=sheet(768,1024);c.drawImage(ground.canvas,-i*768,0);return tileset(c,n);
});
layer('station',cells((x,y)=>bases[+(x>=24)]+y*24+x%24));
const FX=1+N, tiles=[{id:0,properties:[property('collides',true,'bool')]}], atlas=sheet(1024,1024), seen=new Map();
let next=2;
function pack(c,x=0,y=0,dedupe=true){
  if(dedupe){
    const rgba=c.getImageData(x,y,T,T).data;
    if(!rgba.some((v,i)=>i%4===3&&v))return 0;
    const key=createHash('sha256').update(rgba).digest('hex');
    if(seen.has(key))return seen.get(key);
    seen.set(key,FX+next);
  }
  if(next>=1024)throw Error('Overflow');
  atlas.drawImage(c.canvas,x,y,T,T,(next%32)*T,(next>>5)*T,T,T);
  return FX+next++;
}
function overlay(name,c,visible=false){layer(name,cells((x,y)=>pack(c,x*T,y*T)),visible)}
layer('hull',cells((x,y)=>walk(x,y)?0:FX));
layer('start',cells((x,y)=>x===23&&y===27?FX+1:0));
overlay('port',port);overlay('starboard',starboard);overlay('golden-tide',call);overlay('nursery',find);
overlay('salon-door',tea);overlay('bell-door',air);
const gleams=Array(4).fill(0).map((_,i)=>{
  const id=next;
  const animation=Array.from({length:8},(_,j)=>{
    const c=sheet(T,T),v=.5+.47*Math.sin((j+i*2)*Math.PI/4);
    c.globalAlpha=v;glint(c,16,16,2+v*7,i%2?'#e8ffff':'#ffffad');
    return {tileid:pack(c,0,0,false)-FX,duration:185+i*29};
  });
  tiles.push({id,animation});return FX+id;
});
const glowCells=cells(()=>0);
[[17,6],[20,8],[23,7],[25,7],[27,8],[29,7],[22,4],[25,4],[18,11],[29,12],[30,16],
 [5,16],[8,13],[15,19],[11,23],[19,26],[26,28],[32,22],[38,23],[41,18],[42,14],[35,7],
 [8,2],[11,6],[30,2],[43,5],[3,27],[6,23],[24,11],[21,2],[11,27],[32,28],[39,15],[44,28],[43,8],
 [12,11],[27,25],[13,21],[5,18],[27,4],[42,24],[13,4]].forEach(([x,y],i)=>glowCells[x+y*W]=gleams[i%4]);
// Tiny refracted bubbles over the lower outlets, outside the solid deck.
for(let i=0;i<2;i++){
  const id=next;
  const animation=Array.from({length:10},(_,j)=>{
    const c=sheet(T,T);
    for(const t of [j,(j+4)%10]){
      const y=28-t*2.6, x=16+Math.sin(t*.55+i*2)*4+(t===j?-4:4);
      c.globalAlpha=.85*Math.sin(t*Math.PI/10);
      disc(c,x,y,1.5+.14*t,'#beffff2c','#a9fdff',.8);
      disc(c,x-.8,y-.9,.72,'white');
    }
    return {tileid:pack(c,0,0,false)-FX,duration:125+i*41};
  });
  tiles.push({id,animation});
  for(const [x,y] of [[20,20],[18,25],[28,21],[37,13],[8,15],[34,6],[10,23]]) {
    glowCells[(y-i)*W+x+i]=FX+id;
  }
}
layer('plankton',glowCells);
const dusk=sheet(32,1024),shade=dusk.createLinearGradient(0,388,0,740);
shade.addColorStop(0,'#020e21eb');shade.addColorStop(.35,'#020f24e9');
shade.addColorStop(.68,'#02152b70');shade.addColorStop(1,'#02152b00');
dusk.fillStyle=shade;dusk.fillRect(0,0,32,800);
// A scattering of plankton on the dark side of the hatch.
const motes=Array.from({length:4},(_,i)=>{
  const c=sheet(32,32);c.drawImage(dusk.canvas,0,0,32,32,0,0,32,32);
  glow(c,5+i*6,16-i,5,'#124874',.7);
  disc(c,5+i*6,16-i,.9,'#447193');return pack(c);
});
const rows=Array.from({length:H},(_,y)=>pack(dusk,0,y*T));

layers.push({type:'objectgroup',id:layers.length+1,x:0,y:0,name:'floorLayer',opacity:1,visible:true,objects,draworder:'topdown'});
overlay('trim',trim,true);
layer('descent',cells((x,y)=>y<12&&(x*13+y*79+y*x)%7===1?motes[(x*17+y*7)%4]:rows[y]),false);
const fit=sheet(1024,32*Math.ceil(next/32));fit.drawImage(atlas.canvas,0,0);
tileset(fit,'light',tiles);
const map={type:'map',width:W,height:H,tilewidth:T,tileheight:T,orientation:'orthogonal',renderorder:'right-down',
  version:'1.10',tiledversion:'1.10.2',infinite:false,compressionlevel:-1,nextlayerid:layers.length+1,nextobjectid:objects.length+1,
  properties:[property('mapName','The Manta Bell'),property('mapDescription','Stand on a pearl each to light the ray. Follow the shoal east.'),
    property('mapCopyright',copyright),property('script','bell.js')],layers,tilesets};
save('bell.tmj',JSON.stringify(map)+'\n');files.push('bell.tmj');

// Original damped glass and brass partials. No sampled or continuously streaming audio.
function chime(file,notes){
  const rate=22050,n=Math.ceil((notes.at(-1)[0]+1.75)*rate),b=Buffer.alloc(44+n*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);
  b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){
    let s=0;
    for (const [start,hz] of notes){
      const t=i/rate-start;if(t<0)continue;
      const ph=2*Math.PI*hz*t;
      s+=Math.min(1,t*160)*Math.exp(-3.8*t)*(Math.sin(ph)+.31*Math.sin(2.012*ph)+.11*Math.sin(3.99*ph));
    }
    b.writeInt16LE(Math.round(11000*s),44+2*i);
  }
  save(file,b);files.push(file);
}
chime('pearl.wav',[[0,587.33],[.11,880]]);
chime('duet.wav',[[0,293.66],[.14,440],[.23,587.33],[.46,740],[.69,987.77],[.93,1174.66]]);
save('runtime.sha256',files.sort().map(f=>createHash('sha256').update(read(f)).digest('hex')+'  '+f+'\n').join(''));
const review=sheet();review.drawImage(ground.canvas,0,0);review.drawImage(trim.canvas,0,0);
save('review/overhead.jpg',review.canvas.toBuffer('image/jpeg',93));
const grid=sheet();grid.drawImage(review.canvas,0,0);
cells((x,y)=>{grid.fillStyle=walk(x,y)?'#2cfaff22':'#16042b9d';grid.fillRect(x*T,y*T,T,T);grid.strokeStyle='#ffffff44';grid.strokeRect(x*T,y*T,T,T)});
save(process.env.GRID||'review/hull.jpg',grid.canvas.toBuffer('image/jpeg',88));
