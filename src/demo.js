/* The web demo's own controls: animal picker, moves and settings. Not part of the wallpaper.
   Every little picture on the buttons is drawn by the pet itself, so new animals join by themselves. */
(() => {
'use strict';
const { POSES, STAND, addPurr, newLag, drawPanda } = Rig, P = window.Panda, { A, cfg } = P, $ = id => document.getElementById(id), bar = $('bar'), hint = $('hint');
if (P.inWE) { bar.remove(); hint.remove(); P.resize(); return; }

const KEEP = 'pet-preview', saved = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; } })();   // shared with the sprite sheet
const keep = o => { Object.assign(saved, o); try { localStorage.setItem(KEEP, JSON.stringify(saved)); } catch { /* private window */ } };

/* ---------- pictures ---------- */
const SIT = { h: 1.12, pose: () => Object.assign(POSES.sit(.5), { ty: 0, tw: -.3 }) }, STILL = { phase: 0, run: 0, amp: 0 }, LOW = { tb: -.5, tc: 0, tq: 0, ty: .25, tw: 0 };   // a tail held high would leave little room for the pet
const MOVES = {
  left: { name: 'Left paw', act: () => P.strike(-1), h: 1.3, pose: () => Object.assign(POSES.paw(.27, { side: -1 }), LOW) },
  right: { name: 'Right paw', act: () => P.strike(1), h: 1.3, pose: () => Object.assign(POSES.paw(.27, { side: 1 }), LOW) },
  both: { name: 'Both paws', act: () => P.strike(0), h: 1.3, pose: () => Object.assign(POSES.paw(.27, { side: 0 }), LOW) },
  purr: { name: 'Purr', act: () => { A.purr = 2.6; }, h: 1.3, pose: () => Object.assign(addPurr(POSES.move(0, STILL), .2, 1), LOW), hearts: [[-1.15, -.75], [1.2, -.95]] },
  dizzy: { name: 'Dizzy', act: P.dizzy, h: 1.3, pose: () => Object.assign(POSES.flop(.9), LOW), stars: true },
  armsUp: { name: 'Arms up', act: P.startle, h: 1.4, pose: () => POSES.armsUp(.9) },
  dance: { name: 'Dance', act: () => P.busy('dance', 8), h: 1.3, pose: () => POSES.dance(.3, { beat: .5, energy: .8 }) },
  stretch: { name: 'Stretch', act: () => P.setState('stretch'), h: .5, pose: () => POSES.stretch(.9) },
  sleep: { name: 'Sleep', act: () => P.busy('sleep', 60), h: 1, pose: () => POSES.sleep(1), zs: [[.5, -.55], [.45, -.35]] }
};
const N = 340, S = 46, pad = document.createElement('canvas'), pg = pad.getContext('2d', { willReadFrequently: true }); pad.width = pad.height = N;
// Draws one pose on a scratch pad, then fits whatever is there into the button. The pet on the stage is left as it was.
function picture(cv, kind, look) {
  const was = [Rig.kind, Scene.S, Scene.hearts, Scene.zs, Scene.hits], d = Math.min(devicePixelRatio || 1, 3);
  pg.clearRect(0, 0, N, N);
  try {
    Rig.setKind(kind); Scene.S = S; const at = drawPanda(pg, { pose: Object.assign({}, STAND, look.pose()), heading: look.h, lag: newLag(look.h), S, x: N / 2, y: N * .68, t: 0, shadow: 0 });
    if (at) {
      Scene.hits = []; Scene.hearts = (look.hearts || []).map(([x, y]) => ({ x: at.headX + x * S, y: at.headY + y * S, t: .5, s: 0 })); Scene.zs = (look.zs || []).map(([x, y], i) => ({ x: at.headX + x * S, y: at.headY + y * S, t: .7 + i * .7 }));
      Scene.drawFx(pg); if (look.stars) Scene.drawStars(pg, at.headX, at.headY - S * .85, .4, 1.3);
    }
  } finally { Rig.setKind(was[0]); [, Scene.S, Scene.hearts, Scene.zs, Scene.hits] = was; }
  const px = pg.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = 0, y1 = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  if (x1 <= x0) return; const w = x1 - x0, h = y1 - y0, W = cv.width = Math.round(cv.clientWidth * d), H = cv.height = Math.round(cv.clientHeight * d), k = Math.min(W / w, H / h), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(pad, x0, y0, w, h, (W - w * k) / 2, H - h * k, w * k, h * k);
}
// A few at a time between frames, so the pet on the stage never stutters.
let jobs = [], busyDrawing = false;
function queue(list) { jobs = jobs.filter(q => !list.some(n => n[0] === q[0])).concat(list); if (!busyDrawing) { busyDrawing = true; Rig.ready.then(() => requestAnimationFrame(work)); } }
function work() { const until = performance.now() + 5; do { const q = jobs.shift(); if (q && q[0].clientWidth) picture(...q); } while (jobs.length && performance.now() < until); if (jobs.length) requestAnimationFrame(work); else busyDrawing = false; }

/* ---------- moves ---------- */
const tile = (box, name, act) => { const b = document.createElement('button'), cv = document.createElement('canvas'), s = document.createElement('span'); b.className = 'tile'; b.type = 'button'; cv.setAttribute('aria-hidden', 'true'); s.textContent = name; b.append(cv, s); b.addEventListener('click', act); box.append(b); return cv; };
for (const k in MOVES) MOVES[k].cv = tile($('moves'), MOVES[k].name, () => { MOVES[k].act(); P.refresh(); });
const drawMoves = () => queue([[$('animal').querySelector('canvas'), Rig.kind, SIT], ...Object.values(MOVES).map(m => [m.cv, Rig.kind, m])]);

/* ---------- animals and settings ---------- */
const PANELS = [['animal', 'animals'], ['gear', 'settings']], menu = document.createElement('select'), animals = {}; let drawn = false; Rig.fillMenu(menu);
function open(name) {
  for (const [button, panel] of PANELS) { $(panel).hidden = panel !== name; $(button).setAttribute('aria-expanded', panel === name); }
  if (name === 'animals' && !drawn) { drawn = true; queue(Object.keys(animals).map(k => [animals[k], k, SIT])); }
  hint.classList.toggle('aside', !!name);
  const r = name && $(name).getBoundingClientRect(); P.cover(r && r.width > innerWidth * .7 && r.top > 110 ? innerHeight - r.top : 0);   // on a phone the pet steps out from behind an open panel
}
const isOpen = () => PANELS.find(q => !$(q[1]).hidden);
for (const [button, panel] of PANELS) $(button).addEventListener('click', () => open($(panel).hidden ? panel : null));
addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('#bar')) { open(null); if (!hint.classList.contains('gone')) setTimeout(() => { hint.classList.add('gone'); }, 2500); } });
addEventListener('keydown', e => { const q = e.key === 'Escape' && isOpen(); if (q) { open(null); $(q[0]).focus(); } });
addEventListener('resize', () => { const q = isOpen(); if (q) open(q[1]); });

for (const k in saved.tune || {}) Rig.tune(k, saved.tune[k]);
function pick(k) {
  Rig.setKind(k); P.refresh(); keep({ kind: Rig.kind }); drawMoves();
  $('animal').querySelector('span').textContent = Rig.NAMES[Rig.kind]; $('animal').setAttribute('aria-label', `Animal: ${Rig.NAMES[Rig.kind]}`);
  for (const n in animals) animals[n].parentNode.setAttribute('aria-pressed', n === Rig.kind);
}
for (const o of menu.options) animals[o.value] = tile($('animals'), o.text, () => { pick(o.value); open(null); $('animal').focus({ preventScroll: true }); });
pick(saved.kind || 'cat');

// a row of buttons where one is chosen
function choice(id, value, set) {
  const all = [...$(id).children], show = v => { for (const b of all) b.setAttribute('aria-pressed', b.dataset.v === v); set(v); };
  for (const b of all) b.addEventListener('click', () => { show(b.dataset.v); keep({ [id]: b.dataset.v }); P.refresh(); });
  show(all.some(b => b.dataset.v === value) ? value : all[id === 'rate' ? 1 : 0].dataset.v);
}
choice('theme', saved.theme, v => { cfg.theme = v; P.ground(); P.refresh(); bar.dataset.theme = hint.dataset.theme = v; document.querySelector('meta[name=theme-color]').content = Scene.ground; });
choice('rate', saved.rate, v => { cfg.rate = v; });
for (const k of ['size', 'speed']) {
  const r = $(k), show = () => { cfg[k] = +r.value; r.nextElementSibling.textContent = Math.round(r.value * 100) + '%'; };
  if (saved[k]) r.value = saved[k]; show(); r.addEventListener('input', () => { show(); keep({ [k]: +r.value }); if (k === 'size') P.resize(); P.refresh(); });
}
if (saved.yarn === false) $('yarn').checked = false; cfg.yarn = $('yarn').checked;
$('yarn').addEventListener('change', e => { cfg.yarn = e.target.checked; keep({ yarn: cfg.yarn }); P.refresh(); });
$('bones').checked = false; $('bones').addEventListener('change', e => { cfg.bones = e.target.checked; P.refresh(); });
P.resize();
})();
