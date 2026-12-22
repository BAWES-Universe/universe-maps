// Pixel drawing primitives, seats and dallah adapted from the Manta Bell fittings.
import { createCanvas, Path2D } from '@napi-rs/canvas';
export const sheet = (w = 1536, h = 1024) => createCanvas(w, h).getContext('2d');
const tau = Math.PI * 2;
export function disc(c, x, y, r, fill, stroke, w = 1, ry = r) {
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, tau);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function line(c, points, color, w = 1) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function ramp(g, stops) {
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
const bronze = ['#4e1c0c', '#b05c1a', '#fff8b1', '#d78a39', '#632b12', '#fbbe5d', '#723214'];
const brass = (c, y, h) => ramp(c.createLinearGradient(0, y, 0, y + h), bronze);
export function glow(c, x, y, r, color, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  disc(c, x, y, r, ramp(c.createRadialGradient(x, y, 0, x, y, r), [color, color + '54', color + '00']));
  c.restore();
}
export function pearl(c, x, y, r) {
  disc(
    c,
    x,
    y,
    r,
    ramp(c.createRadialGradient(x - r * 0.28, y - r * 0.38, 0.1, x, y, r), [
      '#ffffff',
      '#fffadd',
      '#8afaff',
      '#81a9ef',
      '#5b4389',
      '#ffd59e',
    ]),
    '#442022',
    1
  );
  disc(c, x - r * 0.28, y - r * 0.38, r * 0.21, 'white');
}
export function chair(c, trim, x, y, dir, red = false) {
  const angle = { down: 0, up: Math.PI, right: -Math.PI / 2, left: Math.PI / 2 }[dir];
  const light = red ? '#ff8672' : '#6ee9d9',
    deep = red ? '#912037' : '#0d5773';
  disc(c, x + 1, y - 1, 20, '#1c0c1985', null, 0, 11);
  c.save();
  c.translate(x, y - 6);
  c.rotate(angle);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      disc(c, 12 * a, 12 * b, 3, '#c67524', '#3b180a');
    }
  const cushion = (x, y, w, h) => {
    c.beginPath();
    c.roundRect(x, y, w, h, 5);
    c.fillStyle = ramp(c.createLinearGradient(x, y, x, y + h), [light, deep, deep, '#2c2032']);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#34130a';
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = brass(c, y, h);
    c.stroke();
    for (let i = 1; i < 4; i++) disc(c, x + (i * w) / 4, y + h / 2, 1, '#ebc892');
  };
  cushion(-14, -12, 28, 24);
  cushion(-14, -17, 28, 11);
  for (const s of [-1, 1]) {
    box(c, s * 13 - 2, -7, 4, 16, brass(c, -7, 16));
    disc(c, s * 13, 9, 2, '#ffd975', '#562a15');
  }
  c.restore();
  // A short front lip is allowed over shoes only. Side arms remain on the floor.
  const w = dir === 'up' ? 26 : 19;
  box(trim, x - w / 2, y - 5, w, 6, brass(trim, y - 5, 6));
  box(trim, x - w / 2 + 2, y - 4, w - 4, 3, deep);
  line(
    trim,
    [
      [x - w / 2 + 2, y - 4],
      [x + w / 2 - 2, y - 4],
    ],
    light
  );
}
export function tray(c, trim, x, y, w) {
  disc(c, x, y + 4, w / 2 + 3, '#160f1f9c', null, 0, 15);
  disc(c, x, y + 2, w / 2, brass(c, y - 12, 28), '#381b0c', 1.6, 14);
  disc(c, x, y - 2, w / 2 - 1, '#3f2722', '#ffcd77', 1.5, 12);
  disc(c, x, y - 3, w / 2 - 4, '#23505a', '#ac762d', 1, 9);
  for (const s of [-1, 1]) {
    disc(c, x + s * (w * 0.27), y - 2, w > 32 ? 5 : 3, '#fff3cf', '#764c19');
    disc(c, x + s * (w * 0.27), y - 2, w > 32 ? 3 : 1.7, '#a44019', '#ffc063');
  }
  // Dallah with a curved spout and a little finial.
  disc(c, x + 5, y - 7, 4, null, '#f4c56a', 1.3);
  line(
    c,
    [
      [x, y - 5],
      [x - 5, y - 7],
      [x - 8, y - 13],
    ],
    '#ffe39b',
    2
  );
  disc(c, x, y - 7, 5, brass(c, y - 14, 14), '#3a1810', 0.7, 7);
  disc(c, x, y - 14, 4, '#f6b34d', '#633011', 1, 1.7);
  disc(c, x, y - 17, 1.5, '#fff898');
  // North half of the table overlaps a Woka's feet at the edge of the collision.
  trim.drawImage(c.canvas, x - w / 2, y - 20, w, 10, x - w / 2, y - 20, w, 10);
}
const font = {
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0f10101010100f',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0f10101711110f',
  H: '1111111f111111',
  I: '0e04040404040e',
  J: '0702020212120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191513111111',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '11111111110a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '11110a04040404',
  Z: '1f01020408101f',
  '<': '0004081f080400',
  '>': '0004021f020400',
  '^': '040e1504040400',
  '*': '00040e1f0e0400',
  ' ': '00000000000000',
};
export function glint(c, x, y, r, color = '#fffcdb') {
  glow(c, x, y, r * 1.7, color, 0.55);
  const p = new Path2D('M 0 -1 Q .05 -.1 .7 0 Q .05 .1 0 1 Q -.05 .1 -.7 0 Q -.05 -.1 0 -1');
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.fillStyle = color;
  c.fill(p);
  c.restore();
}
export { line, box, brass, tau, ramp };
Object.assign(font, {
  1: '040c040404040e',
  2: '0e11010204081f',
  3: '1e01010e01011e',
  '+': '0004041f040400',
  '-': '0000001f000000',
  v: '0000040404150e',
});
export function text(c, x, y, t, size = 1, color = '#fff4ba') {
  [...t].forEach((ch, i) =>
    font[ch].match(/../g).forEach((b, j) => {
      for (let k = 0; k < 5; k++)
        if (parseInt(b, 16) & (16 >> k))
          box(
            c,
            Math.floor(x + (6 * i - 3 * t.length + k) * size),
            Math.floor(y + (j - 3) * size),
            size,
            size,
            color
          );
    })
  );
}
export function rect(c, x, y, w, h, r, fill, stroke, l = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = l;
    c.stroke();
  }
}
export function sign(c, x, y, t, color = '#153044', s = 1) {
  const w = t.length * 6 * s + 18,
    h = 10 + 7 * s;
  rect(c, x - w / 2, y - h / 2 + 2, w, h, 4, '#291e28b7', '#291d24', 2);
  rect(c, x - w / 2, y - h / 2, w, h, 4, color, brass(c, y - h / 2, h), 2);
  for (const d of [-1, 1]) disc(c, x + d * (w / 2 - 5), y, 1.25, '#ffd586');
  text(c, x, y, t, s);
}
export function lamp(c, x, y, r = 1) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  glow(c, 0, 2, 78, '#ff9b27', 0.56);
  disc(c, 1, 3, 11, '#27152075');
  disc(c, 0, 0, 10, brass(c, -9, 18), '#5c2515', 2);
  disc(c, 0, 0, 7, '#783111', '#ffe49b');
  disc(c, 0, 0, 5, '#fffcc3', '#ef900b', 1.8);
  glow(c, 0, 0, 29, '#ffae27', 0.85);
  disc(c, 0, 0, 3.8, '#ffffec');
  c.restore();
}
export function star(c, x, y, r, bright = '#ffe592', dark = '#a35633') {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 8; i++) {
    const a = i % 2 ? r * 0.63 : r;
    for (const d of [1, -1]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(r * d * 0.16, r * 0.13);
      c.lineTo(0, a);
      c.closePath();
      c.fillStyle = d > 0 ? bright : dark;
      c.fill();
    }
    c.rotate(Math.PI / 4);
  }
  c.restore();
}
export function rug(c, x, y, w, h, col = '#16515e') {
  const corner = Math.min(h / 2, 14);
  rect(c, x, y, w, h, corner, col, '#342637', 2);
  rect(c, x + 2, y + 2, w - 4, h - 4, corner - 1, null, '#e2af68', 2);
  rect(c, x + 7, y + 7, w - 14, h - 14, corner - 3, null, '#ffc572a8');
  c.save();
  c.beginPath();
  c.roundRect(x + 6, y + 6, w - 12, h - 12, 6);
  c.clip();
  for (let j = 0; j < h + 16; j += 16)
    for (let i = 0; i < w + 16; i += 16) {
      line(
        c,
        [
          [x + i - 8, y + j],
          [x + i, y + j + 8],
          [x + i + 8, y + j],
          [x + i, y + j - 8],
          [x + i - 8, y + j],
        ],
        '#fff1b420'
      );
      disc(c, x + i, y + j, 1.3, '#ffc18569');
    }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) star(c, x + (i ? w - 13 : 13), y + (j ? h - 13 : 13), 10);
  c.restore();
}
export function stripe(c, x, y, w, h) {
  rect(c, x, y + 3, w, h, 6, '#41313788');
  rect(c, x, y, w, h, 6, brass(c, y, h), '#522820', 2);
  rect(
    c,
    x + 3,
    y + 3,
    w - 6,
    h - 6,
    4,
    ramp(c.createLinearGradient(x, y, x, y + h), ['#648082', '#053745', '#173549']),
    '#ffe490'
  );
}
