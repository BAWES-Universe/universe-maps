import {
  sheet,
  disc,
  line,
  box,
  brass,
  glow,
  glint,
  star,
  rect,
  ramp,
  tau,
  lamp,
  stripe,
  rug,
  sign,
  text,
  chair,
  tray,
} from './draw.mjs';
import { W, H, T, art, tile, mask, animate, object, prop, area, quiet } from './atlas.mjs';
import { c, trim, extras, mid, block, sprite, pot, wood, limestone, petrol, door, random } from './ship.mjs';
const oak = '#69344a',
  teal = '#134a5e',
  ink = '#1b2a45';
export function seat(name, x, y, dir = 'up', red = false) {
  chair(c, trim, mid(x), mid(y), dir, red);
  object('seat', name, mid(x), mid(y), [prop('facing', dir)]);
}
function wall(x, y, w, h = 1) {
  block(x, y, w, h);
  const wide = w > 1,
    n = Math.max(w, h);
  c.save();
  c.translate(mid(x), mid(y));
  if (!wide) c.rotate(Math.PI / 2);
  c.translate(-16, 0);
  rect(c, 0, -11, n * T, 30, 4, '#14133165');
  rect(c, 0, -14, n * T, 26, 5, '#23485c', '#3b2229', 2);
  for (let i = 0; i < n; i++) {
    const px = 32 * i;
    rect(
      c,
      px,
      -11,
      32,
      20,
      1,
      ramp(c.createLinearGradient(0, -11, 0, 9), ['#20435a', '#45748a', '#81ccd5', '#285c7b']),
      '#ffcd80'
    );
    line(
      c,
      [
        [px + 4, 8],
        [px + 16, -10],
      ],
      '#efffff87',
      3
    );
    line(
      c,
      [
        [px + 11, 8],
        [px + 23, -10],
      ],
      '#efffff70',
      1
    );
    if (i % 3 === 0) rect(c, px - 3, -15, 7, 29, 2, brass(c, -15, 30), '#462436');
  }
  for (const d of [-1, 1]) box(c, 0, d * 12 - 2, n * T, 4, brass(c, d * 12 - 2, 4));
  c.restore();
}
function room(name, x, y, w, h, side, dx, style) {
  const px = x * T,
    py = y * T;
  rect(c, px, py, w * T, h * T, 15, wood);
  block(x, y, w, h, 1);
  rect(
    c,
    px + 12,
    py + 10,
    w * T - 24,
    48,
    3,
    ramp(c.createLinearGradient(0, py + 12, 0, py + 58), ['#160b379a', '#33152e00'])
  );
  rect(
    c,
    px + 9,
    py + 9,
    32,
    h * T - 18,
    3,
    ramp(c.createLinearGradient(px + 10, 0, px + 41, 0), ['#160b376d', '#33152e00'])
  );
  wall(x, y, w);
  wall(x, y + h - 1, w);
  wall(x, y, 1, h);
  wall(x + w - 1, y, 1, h);
  const sy = side === 'top' ? y : y + h - 1;
  door(name + ' doors', dx, sy, 3);
  const cy = sy === y ? sy - 1 : sy + 1;
  sign(c, mid(dx + 1), mid(cy), name, style);
  for (const a of [x, x + w - 1]) for (const b of [y, y + h - 1]) lamp(c, mid(a), mid(b), 1.08);
}
function top(x, y, w, col = '#884733') {
  const px = x * T,
    py = y * T;
  block(x, y, w, 1);
  rect(c, px + 1, py + 3, w * T, 31, 7, '#30142680');
  rect(c, px + 1, py - 3, w * T - 2, 35, 6, brass(c, py, 32), '#361729', 2);
  rect(
    c,
    px + 2,
    py - 5,
    w * T - 4,
    31,
    5,
    ramp(c.createLinearGradient(0, py - 4, 0, py + 28), ['#f2c088', col, col, '#8c5347']),
    '#ffde9c',
    1
  );
  for (let j = 0; j < 5; j++)
    line(
      c,
      [
        [px + 4, py + j * 5],
        [px + w * T - 4, py + j * 5],
      ],
      '#361c361e'
    );
  trim.drawImage(c.canvas, px, py - 6, w * T, 10, px, py - 6, w * T, 10);
}
function laptop(x, y, screen) {
  const g = screen || c,
    px = mid(x),
    py = mid(y);
  rect(g, px - 12, py - 14, 24, 17, 2, ink, '#b0c4cb');
  rect(g, px - 10, py - 12, 20, 12, 1, screen ? '#05e1b3' : '#3266a7');
  if (!screen) {
    for (let k = 0; k < 4; k++)
      box(g, px - 8 + k, py - 10 + 2 * k, 10 - k, 1, ['#ffac71', '#edffe7', '#85d8d7', '#ffdf7c'][k]);
    rect(g, px - 11, py + 3, 22, 6, 1, '#b8b8ab', '#25293d');
    for (let i = -8; i < 10; i += 3) for (const j of [4, 6]) box(g, px + i, py + j, 2, 1, '#30355e');
  } else {
    glow(g, px, py - 6, 18, '#78ffbf', 0.68);
    glint(g, px, py - 6, 7);
  }
}
function pens(x, y) {
  const px = mid(x),
    py = mid(y);
  rect(c, px - 13, py - 12, 17, 17, 2, '#ffe2af', '#523844');
  for (let i = 0; i < 4; i++) box(c, px - 10, py - 8 + i * 3, i === 3 ? 6 : 10, 1, '#947065');
  line(
    c,
    [
      [px + 1, py + 3],
      [px + 5, py - 12],
    ],
    '#22253d',
    2
  );
  disc(c, px + 10, py, 5, '#fff7b9', '#643b32');
  disc(c, px + 10, py, 3, '#532f29');
}
function board(x, y, label) {
  const px = mid(x),
    py = mid(y);
  stripe(c, px - 54, py - 17, 108, 34);
  for (let i = 0; i < 3; i++) {
    rect(c, px - 48 + 33 * i, py - 13, 30, 26, 1, '#f8e1b5');
    for (let j = 0; j < 4 - i; j++)
      rect(
        c,
        px - 45 + 33 * i + 13 * (j % 2),
        py - 10 + 12 * Math.floor(j / 2),
        10,
        8,
        1,
        ['#55a597', '#eb7355', '#e9ac3a'][i]
      );
  }
  sign(c, px, py - 26, label);
  block(x - 1, y, 3, 1);
}
export function studios() {
  block(19, 18, 17, 1);
  room('FOCUS', 19, 19, 17, 8, 'bottom', 26, ink);
  quiet('Silent library', 20, 20, 15, 6);
  area('info', 'Focus library', 20, 20, 15, 6);
  for (const x of [21, 25, 29, 33]) {
    rug(c, x * T - 30, 21 * T - 8, 92, 97, '#3e4765');
    top(x - 1, 21, 3);
    laptop(x, 21);
    pens(x + 1, 21);
    seat('focus-' + x, x, 22);
    lamp(c, mid(x - 1), mid(21), 0.83);
  }
  for (const x of [21, 33]) {
    sprite(10, mid(x), mid(24), 87, 68);
    block(x - 1, 24, 3);
  }
  sign(c, mid(27), mid(24), 'SILENT DESKS');
  area('info', 'Studio and pair desks', 16, 30, 21, 17);
  for (const [a, b] of [
    [18, 31],
    [25, 31],
    [32, 31],
    [18, 37],
    [25, 37],
    [32, 37],
  ]) {
    rug(c, (a - 1) * 32 - 10, b * 32 - 14, 148, 92, '#165363');
    top(a - 1, b, 4);
    lamp(c, mid(a - 1), mid(b), 0.86);
    pens(a + 2, b);
    for (let i = 0; i < 2; i++) {
      laptop(a + i, b);
      seat('studio-' + a + '-' + b + '-' + i, a + i, b + 1);
    }
    if (a === 25 && b === 31) {
      const on = art();
      extras.set('Linked', on);
      for (const x of [25, 26]) laptop(x, 31, on);
      sign(on, 26 * 32, mid(30), 'PAIR READY', '#10624d');
      sign(c, 26 * 32, mid(30), 'PAIR DESK');
    }
  }
  for (const y of [30, 37, 43]) {
    pot(15, y, 3, 43);
    lamp(c, mid(14), mid(y));
  }
  for (const y of [30, 38, 45]) pot(36, y, 5);
  sign(c, mid(27), mid(34), 'STUDIO', '#533831', 2);
  sign(c, mid(18), mid(28), 'FOCUS  ^');
  for (const x of [21, 31]) {
    rug(c, (x - 3) * 32 + 8, 42 * 32, 208, 152, '#9c4350');
    top(x - 2, 44, 5);
    pens(x - 1, 44);
    pens(x + 1, 44);
    lamp(c, mid(x), mid(44), 0.58);
    for (const j of [-1, 1])
      for (const k of [-1, 1]) seat('project-' + x + '-' + j + '-' + k, x + j, 44 + k, k > 0 ? 'up' : 'down', true);
    board(x, 48, 'PROJECT');
  }
  for (const x of [17, 24, 29, 34]) pot(x, 41, 4);
  pot(26, 46, 3);
  pot(26, 43, 5);
}
export function huddles() {
  for (const [x, y, h, name, shade, id] of [
    [67, 24, 12, 'SUN', oak, 1],
    [79, 24, 12, 'MOON', teal, 2],
    [77, 41, 11, 'DAWN', '#694167', 3],
  ]) {
    const cx = x + 5,
      cy = y + Math.floor(h / 2);
    room(name, x, y, 11, h, id === 3 ? 'top' : 'bottom', cx - 1, shade);
    area('meet', name + ' meeting room', x + 1, y + 1, 9, h - 2);
    rug(c, mid(cx) - 93, mid(cy) - 76, 186, 152, shade);
    top(cx - 1, cy, 3);
    laptop(cx, cy);
    pens(cx - 1, cy);
    lamp(c, mid(cx + 1), mid(cy), 0.7);
    for (const k of [-1, 1])
      for (const i of [-1, 1])
        seat('meeting-' + id + '-' + k + '-' + i, cx + i, cy + k, k > 0 ? 'up' : 'down', id !== 2);
    const wallRow = id === 3 ? y + h - 2 : y + 1;
    board(cx, wallRow, name);
    for (const i of [-1, 1]) {
      pot(cx + 4 * i, wallRow, 3 + (id % 3), 43);
      pot(cx + 4 * i, cy + 2, 3, 39);
    }
  }
  sign(c, mid(78), mid(38), 'MEETINGS', teal, 2);
  for (const x of [68, 76, 81, 86]) sprite(15, mid(x), mid(35), 68, 38);
}
export function auditorium() {
  const X = 52 * T;
  rect(c, X - 331, 10 * T, 662, 456, 73, petrol);
  rug(c, X - 197, 10 * T - 18, 394, 150, '#8b324a');
  stripe(c, X - 152, 8 * T - 10, 304, 46);
  text(c, X, 8 * T + 12, 'WINDWARD LIVE', 2);
  // Let the host switch cues by walking between the three brass marks.
  // Duplicate each message at the foot of the aisle for back-row sightlines.
  for (const [name, col, tag, tx] of [
    ['Demo', '#79edff', 'DEMO', 48],
    ['Questions', '#ffde86', 'Q+A', 51],
    ['Break', '#bcffae', 'BREAK', 55],
  ]) {
    const cue = art();
    extras.set(name, cue);
    stripe(cue, X - 152, 8 * T - 10, 304, 46);
    text(cue, X, 8 * T + 12, name.toUpperCase(), 2, col);
    stripe(cue, X - 100, mid(24) - 16, 200, 32);
    text(cue, X, mid(24), name.toUpperCase(), 2, col);
    const px = mid(tx),
      py = mid(12);
    sign(c, px, py + 19, tag);
    disc(c, px, py - 6, 16, null, '#ffd178', 1);
    star(c, px, py - 6, 12, '#edce87', '#ca864e');
    disc(cue, px, py - 6, 17, null, col, 2);
    for (const side of [-1, 1])
      for (const n of [1, 2, 3, 4]) {
        const x = X + side * (n * 54 + 22);
        if (tx === 48) lamp(c, x, 10 * T - 24, 0.88);
        glint(cue, x, 10 * T - 23, 14, col);
        glow(cue, x, 10 * T - 20, 58, col, 0.55);
      }
  }
  for (const side of [-1, 1]) {
    const sx = side < 0 ? 44 : 59;
    for (const j of [10, 12]) {
      sprite(14, mid(sx), mid(j), 42, 62);
      block(sx, j - 1, 1, 2);
    }
    block(side < 0 ? 47 : 52, 8, 5, 2);
    for (const x of side < 0 ? [43, 45, 47, 49] : [54, 56, 58, 60]) {
      for (const y of [16, 18, 20, 22]) seat('audience-' + x + '-' + y, x, y, 'up', true);
    }
    for (const j of [16, 20, 23]) lamp(c, mid(side < 0 ? 41 : 62), mid(j), 0.82);
    const tx = side < 0 ? 40 : 63;
    sprite(0, mid(tx), mid(17), 138);
    block(tx - 1, 16, 3, 3);
    sprite(1, mid(tx), mid(23), 101);
    block(tx - 1, 22, 3, 3);
  }
  rug(c, X - 48, 15 * T - 8, 96, 9 * T + 16, '#8f324a');
  sign(c, X, mid(14), '^ HOST STAGE ^', oak);
  sign(c, X, mid(24), '^  EVENTS  ^', oak, 2);
  area('stage', 'Host stage', 47, 10, 10, 4);
  area('audience', 'Event seating', 42, 15, 20, 9);
  for (const x of [44, 59]) {
    sprite(13, mid(x), mid(25), 82, 55);
    block(x - 1, 25, 3);
    sign(c, mid(x), mid(26), 'MIX');
  }
}
function tea(x, y, name) {
  rug(c, mid(x) - 69, mid(y) - 37, 138, 74, '#952f40');
  tray(c, trim, mid(x), mid(y), 31);
  block(x, y);
  for (const d of [-1, 1]) seat(name + '-' + d, x + d, y, d === 1 ? 'left' : 'right', true);
}
export function coffee() {
  area('info', 'Cloud café', 64, 43, 11, 10);
  top(66, 45, 7);
  for (const x of [66, 68, 70, 72]) seat('bar-' + x, x, 46);
  for (const x of [67, 71]) pens(x, 45);
  sprite(9, mid(69), mid(43), 108, 84);
  block(68, 42, 3, 2);
  for (const x of [66, 72]) pot(x, 43, 5);
  sign(c, mid(69), mid(41), 'COFFEE', oak, 2);
  tea(66, 50, 'cafe-west');
  tea(72, 50, 'cafe-east');
  for (const x of [64, 74]) pot(x, 48);
  // A less obvious lower deck beyond the coffee bar.
  block(65, 58, 7, 2);
  for (const x of [63, 69]) pot(x, 54, 4);
  sprite(11, mid(66), mid(55) - 10, 66, 78);
  block(65, 55, 3);
  block(66, 54);
  object('discovery', 'Skywatch', mid(66), mid(56));
  const view = art();
  extras.set('Skywatch', view);
  for (const [x, y, w] of [
    [69, 58, 83],
    [71, 60, 48],
    [73, 57, 60],
    [76, 61, 112],
    [79, 58, 38],
  ]) {
    glow(view, mid(x), mid(y), w * 0.81, '#ffbb74', 0.47);
    sprite(17, mid(x), mid(y), w, w * 1.2, false, view);
    glint(view, mid(x) - w * 0.28, mid(y) - w * 0.34, w * 0.12);
  }
  sign(view, mid(66), mid(57), 'THE REGATTA');
  // West garden. Seats outside the busy circulation route.
  area('info', 'Palm reading terrace', 31, 51, 9, 6);
  tea(35, 54, 'garden');
  sprite(10, mid(35), mid(51), 96, 64);
  block(34, 51, 3);
  for (const x of [32, 38]) {
    block(x - 1, 51, 3, 3);
    sprite(2, mid(x), mid(52) - 10, 108);
    pot(x, 56, 4, 51);
  }
  sign(c, mid(35), mid(56), 'READING TERRACE');
}
export function commons() {
  const X = 52 * T,
    Y = 38 * T;
  area('info', 'Compass court', 42, 29, 20, 18);
  for (const [r, col, w] of [
    [283, '#b98961', 4],
    [276, '#fff3c5', 3],
    [267, '#2c5965', 11],
    [259, '#8a5c4e', 3],
    [237, '#a76950', 1],
    [198, '#976b62', 4],
    [189, '#ffebad', 2],
    [141, '#b5794e', 5],
    [133, '#255262', 9],
  ]) {
    disc(c, X, Y, r, null, col, w);
  }
  star(c, X, Y, 233, '#ffeed4', '#b78665');
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    star(c, X + Math.cos(a) * 247, Y + Math.sin(a) * 247, i % 3 === 0 ? 10 : 5, '#fef1bf', '#815449');
  }
  disc(c, X, Y, 110, petrol, '#896147', 3);
  disc(c, X + 5, Y + 7, 98, '#151c2d65');
  glow(c, X, Y, 146, '#74ffeb', 0.92);
  for (let a = -3; a < 3; a++)
    for (let b = -3; b < 3; b++) if (Math.hypot(a + 0.5, b + 0.5) <= 3) block(52 + a, 38 + b);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const xx = 52 + (s < 0 ? -9 : 8),
        yy = 38 + (t < 0 ? -8 : 7);
      block(xx - 1, yy - 1, 3, 3);
      sprite(s === t ? 0 : 1, mid(xx), mid(yy) - 13, 141);
      for (let i = 0; i < 30; i++) {
        const a = random() * tau,
          r = 52 + random() * 57;
        disc(
          c,
          mid(xx) + Math.cos(a) * r,
          mid(yy) + Math.sin(a) * r,
          1 + random() * 2,
          s === t ? '#ff6f89c7' : '#618a4faa',
          null,
          0,
          1.45
        );
      }
      lamp(c, mid(xx) - s * 50, mid(yy) - t * 36);
      pot(xx + s * 2, yy - t * 2, s === t ? 4 : 5, 43);
      lamp(c, X + s * 88, Y + t * 88);
      pot(52 + (s < 0 ? -5 : 4), 38 + (t < 0 ? -4 : 3), s === t ? 5 : 4, 44);
    }
  for (const d of [-1, 1]) {
    tea(d < 0 ? 41 : 62, 38, d < 0 ? 'sunset' : 'sunrise');
    const x = d < 0 ? 38 : 65;
    sign(c, mid(x), mid(35), d < 0 ? '< STUDIO' : 'MEETINGS >');
    sign(c, mid(x), mid(41), d < 0 ? '< PROJECTS' : 'COFFEE >');
  }
  sign(c, X, mid(31), '^ STAGE');
  sign(c, X, mid(44), '< DESKS    *    ROOMS >');
}
export function welcome() {
  const X = 52 * T;
  // The arrival lift is a sound-free threshold. Both sides of the counter stay open.
  quiet('Sky lift', 46, 61, 12, 10);
  area('info', 'Arrivals', 49, 64, 6, 4);
  area('info', 'Welcome desk', 47, 49, 10, 6);
  for (const x of [44, 59]) {
    pot(x, 61, 3, 42);
    pot(x, 65, 4, 52);
    lamp(c, mid(x), mid(63));
    lamp(c, mid(x), mid(67));
  }
  disc(c, X, 66 * T, 132, petrol, '#502538', 5);
  for (const r of [127, 122, 109, 94, 47]) disc(c, X, 66 * T, r, null, '#ffc678', r % 2 ? 3 : 1);
  star(c, X, 66 * T, 106, '#f7ce77', '#cc8346');
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    disc(c, X + 116 * Math.cos(a), 66 * T + 116 * Math.sin(a), 3, '#eeb57a');
  }
  rug(c, X - 81, 61 * T, 162, 68, '#8b3748');
  sign(c, X, mid(62), '^ RECEPTION ^');
  sign(c, X, mid(68), 'WINDWARD', teal, 2);
  wall(42, 60, 20);
  door('Arrival gate', 49, 60, 6);
  for (const x of [44, 59]) {
    sprite(0, mid(x), mid(59) - 17, 143);
    block(x - 1, 58, 3, 2);
    for (const y of [56, 48]) lamp(c, mid(x), mid(y));
    sprite(16, mid(x), mid(53) - 17, 41, 90);
    block(x, 52, 1, 2);
  }
  rug(c, X - 126, 49 * 32, 252, 182, teal);
  // A centred, accessible anchor for the owner to place their actual guide.
  seat('guide', 51, 51, 'down');
  object('guide', 'Reception', mid(51), mid(51));
  block(50, 52, 4);
  for (const x of [49, 54]) pot(x, 52, 3);
  sprite(12, X, mid(52) - 10, 136, 62);
  trim.drawImage(c.canvas, X - 66, 52 * 32 - 11, 132, 18, X - 66, 52 * 32 - 11, 132, 18);
  sign(c, X, mid(53), 'WELCOME');
  sign(c, X, mid(49), '^ FOUNTAIN + STAGE');
  // Woven BAWES mark and inlaid departure directory.
  rect(c, X - 171, mid(56) - 27, 342, 54, 24, '#204555', '#d6a156', 3);
  text(c, X - 102, mid(56), '< COWORK');
  text(c, X + 105, mid(56), 'MEET >');
  text(c, X + 9, mid(56), 'BAWES', 2);
  const logo = (points, color) => {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(X - 51 + x, mid(56) - 15 + y);
    c.fillStyle = color;
    c.fill();
  };
  logo(
    [
      [0, 0],
      [15, 0],
      [22, 7],
      [15, 14],
    ],
    '#a57a36'
  );
  logo(
    [
      [0, 30],
      [14, 16],
      [22, 23],
      [15, 30],
    ],
    '#ff913b'
  );
  logo(
    [
      [0, 15],
      [8, 7],
      [23, 22],
      [15, 30],
    ],
    '#f64732'
  );
  for (const [x, name] of [
    [41, 'arrival-west'],
    [60, 'arrival-east'],
  ])
    tea(x, 50, name);
  sign(c, mid(42), mid(54), '< GARDEN');
  sign(c, mid(60), mid(54), 'CAFE >');
}
