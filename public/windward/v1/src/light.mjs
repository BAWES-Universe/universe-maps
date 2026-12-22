// Offline only. Bake cast shadows, pools of light and brass pinpoints into the
// deck. The engine draws regular tiles, with no shader or extra lighting pass.
import { sheet, disc, line, box, glow, glint, star, rect, ramp, tau, lamp, sign } from './draw.mjs';
import { c, trim, mid, block, sprite, pot, random } from './ship.mjs';
import { mask, tile, W, H } from './atlas.mjs';
export function details() {
  // Low flower boxes visually close dead ends behind the glass.
  for (const x of [21, 24, 27, 30, 33]) {
    sprite(15, mid(x), mid(18), 100, 47);
  }
  for (const x of [68, 71, 74, 77, 80, 83, 86]) {
    sprite(15, mid(x), mid(23), 98, 52);
    block(x - 1, 22, 3, 2);
  }
  block(65, 21, 26, 3);
  block(90, 24, 1, 12);
  block(89, 24, 1, 12);
  for (const x of [41, 62]) {
    for (const y of [34, 42]) {
      sprite(15, mid(x), mid(y), 74, 37);
      block(x - 1, y, 3);
    }
  }
  for (const d of [1, -1]) {
    const x = 52 * 32 + d * 186;
    for (const y of [32, 44]) {
      lamp(c, x, mid(y), 1.25);
      block(Math.floor(x / 32), y);
    }
    for (const y of [29, 47]) lamp(c, 52 * 32 + d * 71, mid(y), 0.77);
    for (const y of [62, 65, 68]) {
      const x = 52 * 32 + d * (y === 68 ? 266 : 299);
      lamp(c, x, mid(y), 0.93);
    }
    for (const y of [33, 35, 37, 39, 41]) {
      const x = d < 0 ? 13 : 90;
      if (y !== 41 || d < 0) {
        pot(x, y, y % 4 === 1 ? 3 : 4, 48);
        lamp(c, mid(x), mid(y + 1), 0.63);
      }
    }
    // Pin lights and aerial on the nose
    for (let i = 1; i < 8; i++) {
      const a = i * 0.126;
      const px = 1664 + d * 400 * Math.sin(a),
        py = 595 - 401 * Math.cos(a);
      lamp(c, px, py, 0.68);
    }
    const sx = d < 0 ? 44 : 59;
    sprite(15, mid(sx), mid(14), 82, 40);
    block(sx - 1, 14, 3);
    for (const y of [16, 18, 20, 22])
      for (const ix of [41, 62])
        line(
          c,
          [
            [mid(ix) - 21, mid(y) + 24],
            [mid(ix) + 21, mid(y) + 24],
          ],
          '#f7c58a',
          1
        );
    const t = d < 0 ? 39 : 64;
    pot(t, 27, 3, 49);
    pot(t, 28, 4, 43);
    for (const y of [53, 57]) lamp(c, mid(d < 0 ? 46 : 57), mid(y), 0.8);
  }
  // A wood airlock, paired window lamps and waiting benches.
  for (const y of [28, 46])
    for (const x of [39, 64]) {
      if (y === 46) {
        pot(x, y, 4);
        lamp(c, mid(x), mid(y) - 18, 0.65);
      }
    }
  for (const x of [18, 34])
    for (const y of [27, 47]) {
      if (x === 18 && y === 27) continue;
      lamp(c, mid(x), mid(y), 0.88);
    }
  for (const x of [14, 89])
    for (const y of [30, 45]) {
      sprite(3, mid(x), mid(y), 56);
      block(x, y);
    }

  // Set the old-fashioned lift into a mahogany and brass landing.
  for (const y of [62, 63, 64, 65, 66, 67, 68, 69, 70]) {
    const shift = Math.round(Math.pow(y - 65, 2) * 2.4);
    for (const d of [-1, 1]) {
      const x = 1664 + d * (188 - shift);
      for (const [k, col, w] of [
        [0, '#563335', 9],
        [0, '#db9852', 5],
        [2, '#ffe289', 1],
      ]) {
        line(
          c,
          [
            [x + k, 32 * y],
            [x + k - d * 2.4 * (2 * (y - 65) + 1), 32 * (y + 1)],
          ],
          col,
          w
        );
      }
    }
  }
  for (const d of [-1, 1])
    for (const y of [61, 64, 68]) {
      const x = d < 0 ? 43 : 60;
      lamp(c, mid(x), mid(y), 0.82);
    }
  for (const x of [47, 56]) {
    pot(x, 70, 3, 39);
    lamp(c, mid(x), mid(69));
  }
  for (const x of [49, 54]) pot(x, 71, 4, 44);
  for (const x of [68, 73]) pot(x, 53, 5);
  // Low side rails on the arrival threshold. No alternative path around the gate.
  block(42, 60, 7);
  block(55, 60, 7);
  // Keep the starboard gallery continuous in front of the meeting rooms.
  block(78, 24, 1, 12);
  for (let j = 24; j <= 35; j += 2) {
    sprite(15, mid(78), mid(j) + 10, 34, 42);
    lamp(c, mid(78), mid(j + 1) + 8, 0.63);
  }
}
export function sunlight() {
  const g = sheet(3328, 2688);
  g.fillStyle = '#41326365';
  // Trace the flight deck silhouette. Window light comes from the NW.
  g.beginPath();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (mask[tile(x, y)]) g.rect(x * 32 - 27, y * 32 - 27, 86, 86);
    }
  g.fill();
  // Feather the interior shade. Local lighting is modulated by room.
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.filter = 'blur(24px)';
  c.drawImage(g.canvas, 0, 0);
  c.restore();
  c.save();
  c.globalCompositeOperation = 'overlay';
  for (const [x, y, r] of [
    [52, 38, 287],
    [52, 56, 211],
    [52, 64, 235],
    [52, 12, 240],
    [52, 22, 118],
    [44, 26, 101],
    [59, 26, 101],
    [33, 54, 141],
    [69, 45, 164],
    [66, 55, 122],
    [72, 30, 126],
    [84, 30, 134],
    [82, 46, 141],
    [20, 44, 144],
    [31, 44, 135],
    [25, 35, 155],
    [15, 37, 118],
    [87, 38, 124],
    [52, 50, 108],
    [35, 36, 113],
  ]) {
    glow(c, x * 32, y * 32, r, '#ff9a42', 0.49);
  }
  for (const x of [21, 25, 29, 33]) glow(c, mid(x - 1), mid(21), 74, '#ffad4e', 0.62);
  for (const x of [18, 25, 32]) for (const y of [31, 37]) glow(c, mid(x - 1), mid(y), 83, '#ffa43e', 0.72);
  for (const x of [43, 60]) for (const y of [30, 45]) glow(c, mid(x), mid(y), 155, '#ff9e2b', 0.56);
  for (const [x, y] of [
    [72, 35],
    [84, 35],
    [82, 41],
    [27, 26],
    [52, 60],
  ]) {
    const span = x === 52 ? 112 : 64;
    for (const d of [-1, 1]) glow(c, mid(x) + span * d, mid(y), 104, '#ff9329', 0.65);
  }
  for (const x of [42, 61]) for (const y of [50, 38]) glow(c, mid(x), mid(y), 91, '#ff9830', 0.44);
  for (const x of [48, 55]) for (const y of [35, 40]) glow(c, mid(x), mid(y), 91, '#ff9e39', 0.61);
  // The open proscenium casts broad pools along each side of the stage.
  for (const x of [46, 49, 54, 57]) {
    c.save();
    c.beginPath();
    c.moveTo(mid(x), 304);
    c.lineTo(mid(x) - 74, 452);
    c.lineTo(mid(x) + 74, 452);
    c.closePath();
    c.fillStyle = ramp(c.createLinearGradient(0, 304, 0, 452), ['#ffe9a448', '#fffffa18', '#ffc59400']);
    c.fill();
    c.restore();
    glow(c, mid(x), 358, 96, x % 2 ? '#ff5382' : '#61c9ff', 0.34);
  }
  glow(c, 1664, 1216, 174, '#59dfed', 0.65);
  for (const x of [44, 59]) {
    for (const y of [59, 65]) glow(c, mid(x), mid(y), 110, '#ff8a2e', 0.63);
  }
  c.restore();
  for (const x of [44, 59]) for (const y of [48, 56, 63, 67]) lamp(c, mid(x), mid(y), 1.08);
  for (const x of [47, 56]) for (const y of [34, 41]) glow(c, mid(x), mid(y), 38, '#ffcc56', 0.24);
  for (const d of [1, -1])
    for (const e of [1, -1]) {
      lamp(c, 1664 + 88 * d, 1216 + 88 * e);
      lamp(c, 1664 + 222 * d, 1216 + 204 * e);
    }
  for (const x of [49, 54]) lamp(c, mid(x), mid(52) - 14, 0.64);

  for (const [x, y] of [
    [45, 35],
    [58, 35],
    [45, 40],
    [58, 40],
    [49, 57],
    [54, 57],
    [68, 38],
    [88, 38],
    [38, 38],
    [39, 33],
    [64, 33],
    [43, 56],
    [60, 56],
    [48, 69],
    [55, 69],
  ]) {
    star(c, mid(x), mid(y), 9, '#fbd686', '#a66d49');
  }
}
