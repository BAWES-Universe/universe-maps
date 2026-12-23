// All dimensions are native pixels. Keep a common contact plane for the six seats.
import { createCanvas, Path2D } from '@napi-rs/canvas';
export const sheet = (w=1536,h=1024) => createCanvas(w,h).getContext('2d');
const tau=Math.PI*2;
export function disc(c,x,y,r,fill,stroke,w=1,ry=r){
  c.beginPath(); c.ellipse(x,y,r,ry,0,0,tau);
  if(fill){c.fillStyle=fill; c.fill()}
  if(stroke){c.lineWidth=w; c.strokeStyle=stroke; c.stroke()}
}
function line(c,points,color,w=1){
  c.beginPath(); c.moveTo(...points[0]); for(const point of points.slice(1)) c.lineTo(...point);
  c.lineWidth=w; c.strokeStyle=color; c.stroke();
}
function box(c,x,y,w,h,color){
  c.fillStyle=color; c.fillRect(x,y,w,h);
}
function ramp(g,stops){ stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s)); return g }
const bronze=['#4e1c0c','#b05c1a','#fff8b1','#d78a39','#632b12','#fbbe5d','#723214'];
const brass=(c,y,h)=>ramp(c.createLinearGradient(0,y,0,y+h),bronze);
export function glow(c,x,y,r,color,alpha=1){
  c.save(); c.globalAlpha*=alpha;
  disc(c,x,y,r,ramp(c.createRadialGradient(x,y,0,x,y,r),[color,color+'54',color+'00'])); c.restore();
}
export function pearl(c,x,y,r){
  disc(c,x,y,r,ramp(c.createRadialGradient(x-r*.28,y-r*.38,.1,x,y,r),
    ['#ffffff','#fffadd','#8afaff','#81a9ef','#5b4389','#ffd59e']),'#442022',1);
  disc(c,x-r*.28,y-r*.38,r*.21,'white');
}
export function glint(c,x,y,r,color='#fffcdb'){
  glow(c,x,y,r*1.7,color,.55);
  const p=new Path2D('M 0 -1 Q .05 -.1 .7 0 Q .05 .1 0 1 Q -.05 .1 -.7 0 Q -.05 -.1 0 -1');
  c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=color;c.fill(p);c.restore();
}
export function bridge(c,left,right,cy,width,vertical=false){
  // The deck follows the bend but adds enough clear timber for two Wokas.
  c.save();
  if(vertical) c.transform(0,1,1,0,0,0);
  const radius=width/2;
  for(let i=left;i<=right;i++){
    const y=cy(i);
    c.globalAlpha=Math.min(1,(i-left)/20,(right-i)/20);
    const wood=vertical?['#102329','#316570','#274852','#47777a','#23434a','#102329']:
      ['#652a15','#a25022','#ca7237','#b45e2c','#873d20','#612813'];
    box(c,i,y-radius,1,radius*2,ramp(c.createLinearGradient(0,y-radius,0,y+radius),wood));
    // Plank grain, brass pins and narrow grooves catch the edge light.
    const grain=Math.sin(i*27.737)*.035;
    const fade=c.globalAlpha;
    c.globalAlpha=fade*(.05+Math.abs(grain));
    box(c,i,y-radius,1,radius*2,grain>0?'#ffe5ac':'#160706');
    c.globalAlpha=fade;
    for(let j=2;j<radius*2-2;j++){
      const m=Math.sin(87.621*i+57.112*j)*617.221;
      if(m%1>.75 || m%1<-.75)box(c,i,y-radius+j,1,1,m>0?'#ffd47833':'#210e1144');
    }
    if(i%16===4)for(const sign of [-1,1]){
      disc(c,i,y+sign*(radius-14),1.5,'#562519');
      disc(c,i,y+sign*(radius-14)-.6,.75,'#e8b772');
    }
    if(i%16<2)box(c,i,y-radius,1,radius*2,i%16?'#ffdc9477':'#2f180fbd');
    for(const s of [-1,1]){
      box(c,i,y+s*(radius-6),1,1,'#ffc861');
      box(c,i,y+s*(radius-9),1,1,'#733814');
      box(c,i,y+s*radius-5,1,10,brass(c,y+s*radius-5,10));
      if(i%32===15){
        disc(c,i,y+s*radius,7,brass(c,y+s*radius-7,14),'#471b10');
        disc(c,i,y+s*radius,3,'#ffed84','#86481b');
        glow(c,i,y+s*radius,24,'#ffc848',.7);
      }
    }
  }
  c.restore();
}
export function gate(base,leaf,x,y,turn=false){
  for(const c of [base,leaf]){
    c.save();c.translate(x,y);if(turn)c.rotate(Math.PI/2);
    if(c===base){
      box(c,-39,-14,78,28,'#170d0a6e');
      for(const s of [-1,1]){
        box(c,-36,s*10-2,72,4,brass(c,s*10-2,4));
        box(c,38*s-6,-23,12,46,brass(c,-23,46));
        disc(c,s*38,0,9,brass(c,-9,18),'#392017');
        glow(c,38*s,0,17,'#7cfcd9'); disc(c,38*s,0,4,'#e9ffff','#176c62');
      }
    } else {
      box(c,-34,-11,68,22,brass(c,-11,22));
      box(c,-31,-7,62,14,'#142935');
      for(let i=-28;i<=28;i+=7) line(c,[[i,-6],[i,6]],'#c58036',2);
      disc(c,0,0,15,brass(c,-15,30),'#4e2811',2);
      disc(c,0,0,11,'#683b25','#ffdd8d');
      for(let i=0;i<8;i++){ c.rotate(tau/8); box(c,-1,2,2,11,'#efb963') }
      disc(c,0,0,5,'#ffbc48','#541c00'); glow(c,0,0,28,'#ff8a1e',.6);
      for(const s of [-1,1])disc(c,s*38,0,4,'#ff9030','#471800');
    }
    c.restore();
  }
}
export function chair(c,trim,x,y,dir,red=false){
  const angle={down:0,up:Math.PI,right:-Math.PI/2,left:Math.PI/2}[dir];
  const light=red?'#ff8672':'#6ee9d9', deep=red?'#912037':'#0d5773';
  disc(c,x+1,y-1,20,'#1c0c1985',null,0,11);
  c.save(); c.translate(x,y-6);c.rotate(angle);
  for(const a of [-1,1])for(const b of [-1,1]){
    disc(c,12*a,12*b,3,'#c67524','#3b180a');
  }
  const cushion=(x,y,w,h)=>{
    c.beginPath();c.roundRect(x,y,w,h,5);c.fillStyle=ramp(c.createLinearGradient(x,y,x,y+h),[light,deep,deep,'#2c2032']);
    c.fill();c.lineWidth=3;c.strokeStyle='#34130a';c.stroke();
    c.lineWidth=1.5;c.strokeStyle=brass(c,y,h);c.stroke();
    for(let i=1;i<4;i++)disc(c,x+i*w/4,y+h/2,1,'#ebc892');
  };
  cushion(-14,-12,28,24);cushion(-14,-17,28,11);
  for(const s of [-1,1]){
    box(c,s*13-2,-7,4,16,brass(c,-7,16));disc(c,s*13,9,2,'#ffd975','#562a15');
  }
  c.restore();
  // A short front lip is allowed over shoes only. Side arms remain on the floor.
  const w=dir==='up'?26:19;
  box(trim,x-w/2,y-5,w,6,brass(trim,y-5,6));
  box(trim,x-w/2+2,y-4,w-4,3,deep);
  line(trim,[[x-w/2+2,y-4],[x+w/2-2,y-4]],light);
}
export function tray(c,trim,x,y,w){
  disc(c,x,y+4,w/2+3,'#160f1f9c',null,0,15);
  disc(c,x,y+2,w/2,brass(c,y-12,28),'#381b0c',1.6,14);
  disc(c,x,y-2,w/2-1,'#3f2722','#ffcd77',1.5,12);
  disc(c,x,y-3,w/2-4,'#23505a','#ac762d',1,9);
  for(const s of [-1,1]){
    disc(c,x+s*(w*.27),y-2,w>32?5:3,'#fff3cf','#764c19');
    disc(c,x+s*(w*.27),y-2,w>32?3:1.7,'#a44019','#ffc063');
  }
  // Dallah with a curved spout and a little finial.
  disc(c,x+5,y-7,4,null,'#f4c56a',1.3);
  line(c,[[x,y-5],[x-5,y-7],[x-8,y-13]],'#ffe39b',2);
  disc(c,x,y-7,5,brass(c,y-14,14),'#3a1810',.7,7);
  disc(c,x,y-14,4,'#f6b34d','#633011',1,1.7);disc(c,x,y-17,1.5,'#fff898');
  // North half of the table overlaps a Woka's feet at the edge of the collision.
  trim.drawImage(c.canvas,x-w/2,y-20,w,10,x-w/2,y-20,w,10);
}
export function pad(c,x,y,active){
  if(active){
    glow(c,x,y,47,'#ffb333',.8);
    disc(c,x,y,20,null,'#fff6ad',2);disc(c,x,y,25,null,'#ffcf77',1);
    for(let i=0;i<8;i++) glint(c,x+23*Math.cos(tau*i/8),y+23*Math.sin(tau*i/8),i%2?3:5);
  }else{
    glow(c,x,y,32,'#5ef3ff',.75);
    disc(c,x,y,17,brass(c,y-17,34),'#371b15',1.8);disc(c,x,y,13,'#11334c','#ffdf95');
    for(let i=0;i<12;i++)disc(c,x+11*Math.cos(i*tau/12),y+11*Math.sin(i*tau/12),1,'#85f6ff');
    pearl(c,x,y,8);
  }
}
export function oyster(c,x,y,open){
  if(open){glow(c,x,y-13,58,'#f9a4f7');glow(c,x,y-12,36,'#fff59b')}
  else disc(c,x,y+3,21,'#2a0b177d',null,0,10);
  for(let i=-6;i<=6;i++){
    c.save(); c.translate(x,y+7); c.rotate(i*.22);
    const length=(open?32:23)-Math.abs(i)*1.3;
    disc(c,0,-length/2,5,ramp(c.createLinearGradient(0,-length,2,0),['#fffcc2','#f78d81','#b04e77','#482c63']),'#6d3156',.7,length/2);
    c.restore();
  }
  if(open){
    disc(c,x,y+4,19,'#91297c','#ffcd9a',2,6);
    pearl(c,x,y-7,11);glint(c,x-4,y-13,9);
  }else glint(c,x-3,y-9,6);
}
export function pup(c,x,y,size,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const shape=new Path2D('M -28 5 Q -25 -1 -10 -5 L -4 -11 L -4 -8 L 4 -8 L 4 -11 Q 9 -5 14 -4 Q 26 0 28 6 Q 14 1 0 14 Q -15 0 -28 5 Z');
  glow(c,0,0,40,'#fed975',.6);
  c.strokeStyle='#fffca4';c.fillStyle=brass(c,-12,28);c.fill(shape);c.stroke(shape);
  line(c,[[0,12],[1,16],[-1,23],[0,32]],'#fff2a9');
  for(const s of [-1,1])for(let i=0;i<4;i++)disc(c,s*(3+i*4),5-i*1.7,1,'#fffdc2');
  c.restore();
}
