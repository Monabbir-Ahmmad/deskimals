/* A plain backdrop, the yarn ball, and small effects around the pet. */
(() => {
'use strict';
const { TAU, lerp, clamp, SP } = Rig;

const Scene = { W: 0, H: 0, S: 60, ground: '#ebebeb', dark: false, hearts: [], zs: [], hits: [] };

const GROUNDS = { light: '#ebebeb', dark: '#20242c' };
// theme: light, dark, or custom with its own colour. Shadows and marks follow how dark the ground is.
Scene.setGround = (theme, custom) => { Scene.ground = GROUNDS[theme] || custom; const [r, g, b] = [1, 3, 5].map(i => parseInt(Scene.ground.slice(i, i + 2), 16)); Scene.dark = r * .3 + g * .59 + b * .11 < 110; Scene.shadow = Scene.dark ? .55 : .22; };
Scene.step = function (dt) {
  const S = Scene.S;
  for (const h of Scene.hearts) { h.t += dt; h.y -= S * .75 * dt; }
  Scene.hearts = Scene.hearts.filter(h => h.t < 1.5);
  for (const h of Scene.hits) h.t += dt;
  Scene.hits = Scene.hits.filter(h => h.t < .28);
  for (const z of Scene.zs) z.t += dt;
  Scene.zs = Scene.zs.filter(z => z.t < 2.8);
};
Scene.spawnHeart = (x, y) => Scene.hearts.push({ x: x + (Math.random() - .5) * Scene.S * 1.5, y, t: 0, s: Math.random() * 6 });
Scene.spawnZ = (x, y) => Scene.zs.push({ x, y, t: 0 });

/* yarn: a ball that rolls, with a loose end that trails behind */
const YARN = { ball: '#e8736a', line: '#c4524d' };
Scene.newYarn = (x, z) => ({ x, z, vx: 0, vz: 0, r: .42, a: 0, dir: 0, held: false, play: 0, tail: Array.from({ length: 11 }, (_, i) => [x + .3 + i * .13, z + .1 + Math.sin(i * .9) * .12]) });
Scene.stepYarn = function (y, dt, b) {
  if (!y.held) {
    const f = Math.exp(-dt * 1.5); y.vx *= f; y.vz *= f; y.x += y.vx * dt; y.z += y.vz * dt;
    if (y.x < b.x0) { y.x = b.x0; y.vx = Math.abs(y.vx) * .6; } if (y.x > b.x1) { y.x = b.x1; y.vx = -Math.abs(y.vx) * .6; }
    if (y.z < b.z0) { y.z = b.z0; y.vz = Math.abs(y.vz) * .6; } if (y.z > b.z1) { y.z = b.z1; y.vz = -Math.abs(y.vz) * .6; }
  }
  const v = Math.hypot(y.vx, y.vz); y.a += y.vx / y.r * dt; if (v > .05) y.dir = Math.atan2(y.vz * SP, y.vx);
  let px = y.x, pz = y.z, gap = y.r * .95;
  for (const q of y.tail) { const dx = q[0] - px, dz = q[1] - pz, d = Math.hypot(dx, dz) || 1e-3; if (d > gap) { q[0] = px + dx / d * gap; q[1] = pz + dz / d * gap; } px = q[0]; pz = q[1]; gap = .15; }
};
Scene.drawYarn = function (g, y) {
  const S = Scene.S, X = y.x * S, Y = y.z * SP * S, R = y.r * S, cy = Y - R * .86;
  g.fillStyle = `rgba(0,0,0,${Scene.dark ? .42 : .16})`; g.beginPath(); g.ellipse(X + R * .35, Y, R * 1.05, R * .5, 0, 0, TAU); g.fill();
  const thread = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X, Y - R * .12); const t = y.tail; for (let i = 0; i < t.length - 1; i++) { const mx = (t[i][0] + t[i + 1][0]) / 2, mz = (t[i][1] + t[i + 1][1]) / 2; g.quadraticCurveTo(t[i][0] * S, t[i][1] * SP * S, mx * S, mz * SP * S); } g.stroke(); };
  thread(S * .19, '#fffaf0'); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(X, cy, R + S * .07, 0, TAU); g.fill(); thread(S * .065, YARN.ball);
  g.fillStyle = YARN.ball; g.beginPath(); g.arc(X, cy, R, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(X, cy, R, 0, TAU); g.clip(); g.translate(X, cy); g.rotate(y.a); g.strokeStyle = YARN.line; g.lineWidth = S * .035;
  for (const [t, n] of [[.3, 4], [1.9, 3], [3.7, 3]]) { g.save(); g.rotate(t); for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(0, R * (.95 - i * .30), R * 1.05, R * .55, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); } g.restore(); }
  g.restore();
};
Scene.spawnHit = (x, y) => Scene.hits.push({ x, y, t: 0 });
Scene.drawStars = function (g, x, y, t, k) { // little stars circling a dizzy head
  const S = Scene.S;
  for (const back of [true, false]) for (let i = 0; i < 4; i++) {
    const a = t * 3.6 + i * TAU / 4; if ((Math.sin(a) < 0) !== back) continue;
    const px = x + Math.cos(a) * S * .95, py = y + Math.sin(a) * S * .30, r = S * .15 * k, star = (q, c) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = q; g.lineJoin = 'round'; g.beginPath(); for (let j = 0; j < 10; j++) { const b = j * TAU / 10 - Math.PI / 2 + t, m = j % 2 ? r * .48 : r; g[j ? 'lineTo' : 'moveTo'](px + Math.cos(b) * m, py + Math.sin(b) * m); } g.closePath(); g.fill(); if (q) g.stroke(); };
    star(S * .11, '#fffaf0'); star(0, '#f2bf4b');
  }
};
Scene.drawFx = function (g) {
  const S = Scene.S;
  for (const h of Scene.hits) { // quick flick marks where a paw lands
    const k = h.t / .28; g.strokeStyle = Scene.dark ? '#fffaf0' : '#20242e'; g.lineCap = 'round'; g.lineWidth = S * .05 * (1 - k); g.globalAlpha = 1 - k * .6;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, r0 = S * (.24 + .16 * k), r1 = S * (.32 + .26 * k); g.beginPath(); g.moveTo(h.x + Math.cos(a) * r0, h.y + Math.sin(a) * r0 * .6); g.lineTo(h.x + Math.cos(a) * r1, h.y + Math.sin(a) * r1 * .6); g.stroke(); }
  }
  g.globalAlpha = 1;
  for (const h of Scene.hearts) {
    const k = clamp(h.t * 6, 0, 1) * clamp((1.5 - h.t) * 2.5, 0, 1), r = S * .17 * (.6 + .4 * k), x = h.x + Math.sin(h.t * 4 + h.s) * S * .12;
    const heart = (q, c) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = q; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, h.y + r); g.bezierCurveTo(x - r * 2, h.y - r * .2, x - r * .9, h.y - r * 1.6, x, h.y - r * .5); g.bezierCurveTo(x + r * .9, h.y - r * 1.6, x + r * 2, h.y - r * .2, x, h.y + r); g.fill(); if (q) g.stroke(); };
    g.globalAlpha = k; heart(S * .13, '#fffaf0'); heart(0, '#e8736a');
  }
  for (const z of Scene.zs) {
    const k = z.t / 2.8, r = S * lerp(.11, .22, k), x = z.x + S * (.5 * k + .12 * Math.sin(z.t * 2.6)), y = z.y - S * 1.3 * k;
    g.globalAlpha = clamp(z.t * 4, 0, 1) * clamp((1 - k) * 3, 0, 1); g.lineCap = g.lineJoin = 'round';
    for (const [w, c] of [[S * .19, '#fffaf0'], [S * .075, '#20242e']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y - r); g.lineTo(x - r, y + r); g.lineTo(x + r, y + r); g.stroke(); }
  }
  g.globalAlpha = 1;
};
window.Scene = Scene;
})();
