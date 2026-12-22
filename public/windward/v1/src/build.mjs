import { details, sunlight } from './light.mjs';
import { writeFileSync } from 'node:fs';
import { sheet, glow, glint, disc, tau, line, lamp } from './draw.mjs';
import { compile, animate, W, H, grid, mask, tile } from './atlas.mjs';
import { c, trim, extras, hull, images, mid } from './ship.mjs';
import { studios, huddles, auditorium, coffee, commons, welcome } from './rooms.mjs';
import { fountain } from './fountain.mjs';
hull();
studios();
huddles();
auditorium();
coffee();
commons();
welcome();
details();
sunlight();
const water = Array.from({ length: 12 }, (_, i) => fountain(images[7], i));
animate(water, 110)(49, 35);
const frames = (n, draw, size = 32) =>
  Array.from({ length: n }, (_, i) => {
    const s = sheet(size, size);
    draw(s, i / n);
    return s.canvas;
  });
// Reuse four animated tiles per nacelle. Blades are fixed behind the rotating core.
const bearing = animate(
  frames(
    8,
    (g, t) => {
      disc(g, 32, 32, 23, '#183947', '#ffd798', 3);
      for (let k = 0; k < 4; k++) {
        const a = (t * tau) / 4 + (k * tau) / 4;
        const x = 32 + 15 * Math.cos(a),
          y = 32 + 15 * Math.sin(a);
        glow(g, x, y, 12, '#53efff');
        disc(g, x, y, 3, '#faffff');
      }
      disc(g, 32, 32, 8, '#f4ab4f', '#ffe39b', 2);
    },
    64
  ),
  138
);
for (const d of [-1, 1]) for (const y of [32, 46, 66]) bearing(51 + d * (y === 66 ? 14 : 43), y - 1);
const torch = animate(
  frames(8, (g, t) => {
    const v = (1 + Math.cos(t * tau)) / 2;
    glow(g, 16, 16, 12 + v * 4, '#ff9a1f', 0.44 + v * 0.35);
    glint(g, 16, 16, 3 + v * 5);
  }),
  170
);
for (const x of [44, 59]) for (const y of [48, 56, 63, 67]) torch(x, y);
for (const x of [41, 62]) for (const y of [16, 20, 23]) torch(x, y);
for (let i = 0; i < 3; i++) {
  const guides = animate(
    frames(9, (g, t) => {
      const v = Math.pow((1 + Math.sin(t * tau + (i * tau) / 3)) / 2, 2);
      g.globalAlpha = 0.27 + 0.73 * v;
      line(
        g,
        [
          [10, 20],
          [16, 14],
          [22, 20],
        ],
        '#ffc962',
        3
      );
      glow(g, 16, 16, 14, '#ffd28a', 0.65);
    }),
    105
  );
  for (const x of [48, 55]) guides(x, 61 + i);
}
compile(c, trim, extras);
c.drawImage(water[0], 49 * 32, 35 * 32);
for (const [name, g] of extras) if (/gate|doors/.test(name)) c.drawImage(g.canvas, 0, 0);
c.drawImage(trim.canvas, 0, 0);
writeFileSync('review/overhead.jpg', c.canvas.toBuffer('image/jpeg', 92));
grid((x, y) => {
  c.fillStyle = mask[tile(x, y)] ? '#00f0f327' : '#2400279f';
  c.fillRect(x * 32, y * 32, 32, 32);
});
writeFileSync('review/walkable.jpg', c.canvas.toBuffer('image/jpeg', 81));
