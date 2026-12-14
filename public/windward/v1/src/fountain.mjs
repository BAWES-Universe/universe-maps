// Windward's compass. The generated plate supplies the masonry and goldwork.
// All motion is baked into the tile atlas. No timers or particles at runtime.
import { createCanvas } from '@napi-rs/canvas';

const tau = 2 * Math.PI;
const { cos, sin, abs, min, max, round, hypot } = Math;
const frac = (n) => n - Math.floor(n);
const lerp = (a, b, t) => a + t * (b - a);
const clamp = (v) => max(0, min(1, v));

export function fountain(sprite, frame) {
  const f = createCanvas(192, 192),
    c = f.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(sprite, 5, 5, 182, 182);
  const t = frame / 12,
    a = tau * t;
  const base = c.getImageData(0, 0, 192, 192),
    water = base.data.slice();
  // Remove nearly transparent bleed along the source sheet's outer edge.
  for (let i = 3; i < base.data.length; i += 4) {
    if (base.data[i] < 15) base.data[i] = 0;
  }
  // Refract only the turquoise pool pixels, so the stone, rim and compass stay fixed.
  const wet = (i) => clamp((min(water[i + 2], water[i + 1]) - water[i] - 9) / 55);
  for (let y = 30; y <= 158; y++) {
    for (let x = 31; x <= 161; x++) {
      const i = 4 * (y * 192 + x),
        mask = wet(i),
        r = hypot(x - 96, y - 94);
      if (r > 65 || !mask) continue;
      const wave = sin(y * 0.47 + cos(x * 0.22) + a * 2);
      const cross = sin(x * 0.56 - cos(y * 0.32) - a);
      const sample = i + 4 * (round(wave) + round(cross) * 192);
      const shimmer = sin(r * 1.2 - 3 * a + wave) * 13 + max(0, cross * wave) ** 4 * 64;
      for (let k = 0; k < 3; k++) {
        const color = lerp(water[i + k], water[sample + k], wet(sample) * 0.48) + shimmer;
        base.data[i + k] = lerp(water[i + k], color, mask);
      }
    }
  }
  c.putImageData(base, 0, 0);
  function px(x, y, color, alpha = 1, w = 1, h = 1) {
    c.globalAlpha = clamp(alpha);
    c.fillStyle = color;
    c.fillRect(round(x), round(y), w, h);
  }
  function light(x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function glint(x, y, s, warmth = false) {
    if (s < 0.08) return;
    light(x, y, 7, warmth ? '#ffb600' : '#53ffff', s * 0.9);
    for (let j = -5; j <= 5; j++) {
      const k = 1 - abs(j) / 6;
      px(x + j, y, '#ffffff', k * s);
      px(x, y + j, '#ffffff', k * s);
    }
  }
  // Each stream follows a quadratic path from lip through crest to impact.
  // Phase offsets keep the foam rolling without synchronous flashing.
  function cascade([x, y, u, v, endX, endY, width], i) {
    const at = (from, control, to, z) => (1 - z) ** 2 * from + 2 * z * (1 - z) * control + z * z * to;
    const phase = t + i * 0.37;
    const dx = endX - x,
      dy = endY - y;
    const nx = dy / hypot(dx, dy),
      ny = -dx / hypot(dx, dy);
    const steps = 40;
    for (let k = 0; k <= steps; k++) {
      const z = k / steps,
        sx = at(x, u, endX, z),
        sy = at(y, v, endY, z);
      const size = width * (1 - 0.32 * sin(Math.PI * z) + 0.07 * sin(4 * tau * z - a * 3));
      for (let j = -width; j <= width; j++) {
        const streak = sin(tau * (2 * z - 0.18 * j - phase * 2 + 0.095 * sin(z * 11 + j)));
        const color = streak > 0.1 ? '#faffff' : j < 0 ? '#11c0ff' : '#066bba';
        px(sx + nx * j, sy + ny * j, color, clamp(size - abs(j) + 1) * (0.27 + 0.37 * abs(streak)));
      }
    }
    light(endX, endY, 13, '#5effff', 0.67);
    // Curved ripples and beads of spray where the falling water lands.
    for (let n = 0; n < 2; n++) {
      const z = frac(phase * 2 + n / 2);
      for (let j = -13; j <= 13; j++) {
        const w = (tau * j) / 40;
        const rx = (width + z * 6) * sin(w),
          ry = (1.5 + z * 4.2) * cos(w);
        px(endX + rx, endY + ry, '#dcffff', (1 - z) * 0.71);
      }
    }
    for (let j = 0; j < 28; j++) {
      const z = frac(phase * 3 + 0.618 * j);
      const sx = endX + (2 + 7 * z) * sin(j * 4);
      const sy = endY + cos(j * 2) * z * 3 - z * (1 - z) * (11 + 18 * frac(j * 0.24));
      px(sx, sy, '#faffff', 1 - z * z, j % 4 ? 1 : 2, j % 3 ? 2 : 1);
    }
  }
  [
    [96, 28, 96, 38, 96, 55, 5],
    [49, 87, 32, 84, 31, 100, 5],
    [142, 87, 159, 84, 160, 100, 5],
    [73, 112, 60, 118, 62, 144, 4],
    [119, 112, 132, 118, 130, 144, 4],
    [96, 111, 96, 134, 96, 153, 6],
  ].forEach(cascade);
  // Two pairs of jets from the compass points. Varying pressure changes
  // the height and throw of each arc. Break them into spray on the way down.
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const phase = t + side * 0.2 + end * 0.17;
      const pressure = 0.5 + 0.5 * sin(tau * phase);
      const startX = 96 + side * 13,
        startY = 77 + end * 13;
      const toX = 96 + side * (43 + pressure * 4),
        toY = 93 + end * (36 - pressure * 2.5);
      const height = end < 0 ? 10 + 9 * pressure : 14 + 13 * pressure;
      for (let k = 0; k < 70; k++) {
        const z = k / 70;
        const x = lerp(startX, toX, z),
          y = lerp(startY, toY, z);
        px(x, y + 2, '#0f496b', 0.15 * sin(Math.PI * z), 1, 2);
      }
      for (let k = 0; k < 70; k++) {
        const z = k / 70;
        const x = lerp(startX, toX, z),
          y = lerp(startY, toY, z) - 4 * height * z * (1 - z);
        const strength = 0.5 + 0.5 * cos(tau * (4 * z - 2 * phase));
        if (z > 0.67 && strength < (z - 0.67) * 2) continue;
        px(x, y - 1, '#0a98cd', 0.25, 3, 4);
        px(x, y - 1, '#64edff', 0.6, 2, 3);
        px(x, y - 1, '#fff', 0.6 + 0.4 * strength, 1 + round(strength), 1 + round(strength));
      }
      light(toX, toY, 9, '#6cfaff', 0.75);
      for (let j = 0; j < 16; j++) {
        const z = frac(phase * 2 + 0.618 * j),
          dir = j * 2.4;
        const x = toX + (1 + z * 6) * cos(dir),
          y = toY + 4 * z * sin(dir) - z * (1 - z) * 22;
        px(x, y, '#fff', 1 - z * z, 1, j % 3 ? 2 : 1);
      }
      for (let j = 0; j < 10; j++) {
        const z = frac(phase * 2 + 0.618 * j);
        const x = lerp(startX, toX, z) + sin(j * 2.7) * z * 5;
        const y = lerp(startY, toY, z) - 4 * (height + 4 * cos(j * 2.7)) * z * (1 - z);
        px(x, y, '#fff', 0.95, 1, j % 3 ? 2 : 1);
      }
    }
  }
  for (let j = 0; j < 22; j++) {
    const b = j * 2.4,
      r = 59 + 3 * sin(j * 4);
    glint(96 + cos(b) * r, 94 + sin(b) * r, max(0, cos(a + 1.7 * j)) ** 14);
  }
  // A traveling reflection catches the eight brass points in sequence.
  for (let j = 0; j < 8; j++) {
    const b = (tau * j) / 8;
    const r = j % 2 ? 16 : 21;
    glint(96 + r * cos(b), 77 + r * sin(b), max(0, cos(a - b)) ** 12, true);
  }
  light(96, 77, 12, '#ffdc65', 0.45 + 0.15 * sin(a));
  glint(96, 77, 0.67 + 0.3 * sin(a), true);
  c.globalAlpha = 1;
  return f;
}
