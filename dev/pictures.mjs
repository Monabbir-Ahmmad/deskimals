// Films the moving pictures for the README. The pets act in the real wallpaper, one exact step at a time, so nothing stutters.
//   node dev/pictures.mjs                 redraws everything in media/ (needs Microsoft Edge on Windows)
//   node dev/pictures.mjs hero nap        redraws only these
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = f => new URL('file:///' + path.join(root, f).replace(/\\/g, '/')).href;

// Each scene: size, how big the pet is (S), length in seconds, and what happens at time t. It repeats, so it has to end the way it began.
const SCENES = {
  hero: { kind: 'cat', w: 1000, h: 360, S: 56, len: 10, act: `
    if (at(0) && clock < 1) go(190, 300, .01); if (at(.5)) go(500, 255, .5); if (at(1)) go(800, 300, .55); if (at(3.5)) click(-1); if (at(4.1)) click(1);
    if (at(5.3)) go(500, 255, .5); if (at(5.8)) go(190, 300, .55); if (at(8.6)) click(0);` },
  penguin: { kind: 'penguin', w: 1000, h: 320, S: 58, len: 9.4, act: `
    if (at(0) && clock < 1) go(150, 262, .01); if (at(.5)) go(300, 266, 1.1); if (at(2.6)) go(840, 262, .5); if (at(5.2)) click(0); if (at(6.1)) go(150, 262, .5);` },
  bunny: { kind: 'bunny', w: 1000, h: 320, S: 58, len: 8.4, act: `if (at(0) && clock < 1) go(150, 262, .01); if (at(.5)) go(840, 262, .6); if (at(4.4)) go(150, 262, .6);` },
  swipe: { kind: 'fox', len: 2.6, act: `if (at(0) && clock < 1) { A.h = .87; go(m.x + 12, m.y + 10, .01); } if (at(.2)) click(-1); if (at(.95)) click(1); if (at(1.7)) click(0);` },
  yarn: { kind: 'corgi', yarn: true, len: 7.4, seed: 16, act: `
    if (at(.3)) go(yarn().x * S, yarn().z * S * SP - 12, .4); if (at(.75)) { yarn().held = true; go(150, 190, .45); } if (at(1.22)) release(); if (at(1.5)) go(180, 252, .6);` },
  purr: { kind: 'cat', len: 2.2, act: `shake(180, 200, 14, 6 / 2.2); A.purr = .9;` },
  dizzy: { kind: 'panda', len: 5.2, act: `if (t > .3 && t < 1.1) shake(180, 215, 34, 7.5); else if (at(1.1)) go(180, 215, .2); if (at(.55)) P.dizzy(); A.purr = 0;` },
  nap: { kind: 'husky', S: 64, len: 5.46, fps: 20, act: `if (at(0) && A.state !== 'sleep') P.setState('sleep'); hide();` },
  dance: { kind: 'chicken', len: 2, act: `A.busy = { act: 'dance', time: 9 }; hide();` }
};

const film = (q, pick) => `
  const P = Panda, A = P.A, S = ${q.S || 50}, SP = Rig.SP, w = ${q.w || 360}, h = ${q.h || 290}, FPS = ${q.fps || 30}, LEN = ${q.len}, N = Math.round(LEN * FPS), STEPS = 240 / FPS, dt = 1 / 240, yarn = () => P.yarn;
  P.pause(true); window.innerWidth = w; window.innerHeight = h; window.devicePixelRatio = 1; document.getElementById('bar').remove();
  window.wallpaperPropertyListener.applyUserProperties({ animal: { value: '${q.kind}' }, theme: { value: 'dark' }, yarn: { value: ${!!q.yarn} }, petsize: { value: S / (Math.min(h, w * .8) * .058) } });
  let away = 0, t = 0, prev = -1, seen = true, path = null, ring = -9, clock = 0; const m = P.mouse; m.seen = true; m.x = m.px = w * .5; m.y = m.py = h * .78; A.x = m.x / S; A.z = m.y / (S * SP); let top = 1e9, wide = [1e9, 0];
  const at = s => prev < s && t >= s, go = (x, y, s) => { path = { x0: m.x, y0: m.y, x, y, a: clock, s }; }, click = side => { ring = clock; P.strike(side); }, release = () => window.dispatchEvent(new MouseEvent('mouseup')), hide = () => { seen = false; };
  const shake = (x, y, far, hz) => { path = null; m.x = x + Math.sin(t * hz * Rig.TAU) * far; m.y = y + Math.sin(t * hz * 2 * Rig.TAU) * far * .12; };
  const seed = a => { Math.random = () => { a = a + 0x6D2B79F5 | 0; let v = Math.imul(a ^ a >>> 15, 1 | a); v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v; return ((v ^ v >>> 14) >>> 0) / 4294967296; }; };
  const step = () => { ${q.act} prev = t; if (path) { const k = Rig.smooth(Math.min(1, (clock - path.a) / path.s)); m.x = path.x0 + (path.x - path.x0) * k; m.y = path.y0 + (path.y - path.y0) * k; } m.t = clock; P.update(dt); clock += dt; if (Math.sin(A.h) < -.3) away++; if (A.z * SP < 3.4) away += 2; };
  const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d', { willReadFrequently: true });
  const lay = id => { const c = document.getElementById(id), [x, y] = c.style.transform.match(/-?[\\d.]+/g).map(Number); if (!c.hidden) g.drawImage(c, x, y); return c; };
  const shoot = () => {
    P.draw(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 18); g.clip(); g.fillStyle = Scene.ground; g.fillRect(0, 0, w, h);
    const front = document.getElementById('toy').z === 2; if (!front) lay('toy'); lay('fg'); if (front) lay('toy');
    if (seen) { const a = (clock - ring) / .35; if (a < 1) { g.strokeStyle = 'rgba(255,250,240,' + (1 - a) * .8 + ')'; g.lineWidth = 3; g.beginPath(); g.arc(m.x, m.y, 6 + a * 20, 0, Rig.TAU); g.stroke(); }
      g.translate(m.x, m.y); g.beginPath(); [[0, 0], [0, 21], [5, 16.5], [8.6, 24.5], [12.2, 23], [8.7, 15.2], [15.2, 15]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#14171d'; g.lineWidth = 3.5; g.stroke(); g.fillStyle = '#fffaf0'; g.fill(); }
    g.restore();
  };
  // The scene is played many times in a row. A rehearsal finds the round that ends closest to where it began,
  // with the pet facing us and in the picture as much as possible. Only that one is filmed.
  const where = () => [A.x, A.z, Math.cos(A.h), Math.sin(A.h), yarn().x * .6, yarn().z * .6, A.state === "sit" ? 1 : 0], gaps = []; let was = where();
  const shots = []; let first, last, usual = 0; const pixels = () => g.getImageData(0, 0, w, h).data, diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return n / a.length; };
  for (let round = 0; round <= ${pick ?? 59}; round++) { seed(${q.seed || 7}); prev = -1; away = 0; A.side = -1; A.bat = 0; A.blink = 1.7; A.glanceT = 1; A.zT = 1.4; for (let f = 0; f < N; f++) { for (let i = 0; i < STEPS; i++) { t = (f * STEPS + i) * dt; step(); }
    if (round === ${pick ?? -1}) { top = Math.min(top, A.z * SP * S); wide = [Math.min(wide[0], A.x * S), Math.max(wide[1], A.x * S)]; shoot(); const now = pixels(); if (!f) first = now; else usual = Math.max(usual, diff(last, now)); last = now; shots.push(new Uint8Array(await (await new Promise(r => out.toBlob(r, 'image/webp', .76))).arrayBuffer())); } }
    const is = where(); gaps.push(Math.hypot(...is.map((v, i) => v - was[i])) + away / (N * STEPS)); was = is; }
  if (${pick == null}) return { gaps };
  // pack the single pictures into one moving WebP
  const u = (v, n) => Array.from({ length: n }, (_, i) => v >> 8 * i & 255), tag = s => [...s].map(c => c.charCodeAt(0)), parts = [new Uint8Array([...tag('VP8X'), ...u(10, 4), 0x12, 0, 0, 0, ...u(w - 1, 3), ...u(h - 1, 3), ...tag('ANIM'), ...u(6, 4), 0, 0, 0, 0, 0, 0])];
  shots.forEach((b, f) => { const keep = []; for (let p = 12; p + 8 <= b.length;) { const n = b[p + 4] | b[p + 5] << 8 | b[p + 6] << 16, end = p + 8 + n + (n & 1); if (['ALPH', 'VP8 ', 'VP8L'].includes(String.fromCharCode(...b.slice(p, p + 4)))) keep.push(b.slice(p, end)); p = end; }
    const size = keep.reduce((n, k) => n + k.length, 16); parts.push(new Uint8Array([...tag('ANMF'), ...u(size, 4), 0, 0, 0, 0, 0, 0, ...u(w - 1, 3), ...u(h - 1, 3), ...u(Math.round(1000 * (f + 1) / FPS) - Math.round(1000 * f / FPS), 3), 2]), ...keep); });
  const total = parts.reduce((n, p) => n + p.length, 4), blob = new Blob([new Uint8Array([...tag('RIFF'), ...u(total, 4), ...tag('WEBP')]), ...parts]);
  const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
  return { frames: shots.length, loop: +diff(last, first).toFixed(2), usual: +usual.toFixed(2), is3d: Rig.is3d(), data, top: Math.round(top), wide: wide.map(Math.round), end: A.state };`;

// One still picture with every animal, in the order of the menu. New animals join by themselves.
const GROUP = `const menu = document.createElement('select'); Rig.fillMenu(menu); const all = [...menu.options], n = 6, rows = Math.ceil(all.length / n), W = 250, H = 306, c = document.createElement('canvas'); c.width = n * W; c.height = rows * H + 20; const g = c.getContext('2d'); g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.clip(); g.fillStyle = '#20242c'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center';
  all.forEach((o, i) => { Rig.setKind(o.value); const left = i % n < n / 2, last = i >= n * (rows - 1) ? (n * rows - all.length) / 2 : 0, x = (i % n + last + .5) * W, y = Math.floor(i / n) * H, h = left ? 1.12 : 2.02; Rig.drawPanda(g, { pose: Object.assign({}, Rig.STAND, Rig.POSES.sit(1.2), { ty: 0, tw: -.3 }), heading: h, lag: Rig.newLag(h), S: 76, x, y: y + 242, t: 0, shadow: .5 }); g.fillStyle = '#c9d1dd'; g.font = "600 20px 'Segoe UI', sans-serif"; g.fillText(o.text, x, y + 298); }); window.__shot = c; return all.length;`;
const names = process.argv.slice(2).length ? process.argv.slice(2) : [...Object.keys(SCENES), 'animals']; fs.mkdirSync(path.join(root, 'media'), { recursive: true });
const play = (n, pick) => new Promise((done, fail) => execFile(process.execPath, [path.join(root, 'dev', 'run.mjs'), file('index.html'), film(SCENES[n], pick)], { maxBuffer: 1 << 28 }, (err, text, why) => err ? fail(new Error(n + ': ' + why)) : done(JSON.parse(text))));
const one = async n => {
  if (n === 'animals') return new Promise((done, fail) => execFile(process.execPath, [path.join(root, 'dev', 'run.mjs'), file('index.html'), GROUP, path.join(root, 'media', 'animals.png')], (err, text, why) => { if (err) return fail(new Error(why)); console.log(`animals ${text.trim()} together`); done(); }));
  const { gaps } = await play(n), pick = gaps.reduce((b, v, i) => i > 1 && v < gaps[b] ? i : b, 2), r = await play(n, pick), b = Buffer.from(r.data, 'base64'); fs.writeFileSync(path.join(root, 'media', n + '.webp'), b);
  console.log(`${n.padEnd(7)} ${String(r.frames).padStart(4)} frames  ${(b.length / 1024).toFixed(0).padStart(5)} KB  round ${pick}: jump when it repeats ${r.loop} (largest step inside: ${r.usual})${r.is3d ? '' : '  NOT 3D'}${process.env.WHERE ? `  y from ${r.top}, x ${r.wide}, ends ${r.end}, gap ${gaps[pick].toFixed(2)}` : ''}`);
};
const queue = [...names]; await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
