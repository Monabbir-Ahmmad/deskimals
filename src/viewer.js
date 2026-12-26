/* Sprite sheet viewer: every animation, any direction, frame by frame. */
(() => {
'use strict';
const { TAU, POSES, STAND, addPurr, newLag, drawPanda, clamp } = Rig, $ = id => document.getElementById(id);
let PER_ROW, MAX_SHOWN; const fitRow = () => { [PER_ROW, MAX_SHOWN] = innerWidth < 640 ? [6, 48] : [16, 240]; }; fitRow();   // fewer, bigger pictures side by side on a phone
const gait = (run, dur) => ({ dur, pose: t => POSES.move(0, { phase: t / dur, run, amp: 1 }) });
const paw = side => ({ dur: .6, once: true, pose: t => POSES.paw(t, { side }) });
const CLIPS = {
  Idle: { dur: 4.83, pose: t => POSES.move(t, { phase: 0, run: 0, amp: 0 }) },
  Walk: gait(0, .55), Run: gait(1, .5), Sprint: gait(2, .31),
  Sit: { dur: 3.14, pose: t => POSES.sit(t) },
  Yawn: { dur: 1.65, once: true, pose: t => POSES.yawn(t) },
  Sleep: { dur: 5.46, pose: t => POSES.sleep(t) },
  Stretch: { dur: 1.8, once: true, pose: t => POSES.stretch(t) },
  'Left paw': paw(-1), 'Right paw': paw(1), 'Both paws': paw(0),
  Purr: { dur: 1.257, pose: t => addPurr(POSES.move(0, { phase: 0, run: 0, amp: 0 }), t, 1) },
  Dizzy: { dur: 1.15, once: true, pose: t => POSES.spin(t), turn: t => { const q = clamp(t / 1.15, 0, 1); return TAU * 2 * (1 - (1 - q) ** 2 * (1 + .6 * q)); } },
  Fall: { dur: 1.9, once: true, pose: t => POSES.flop(t) },
  'Arms up': { dur: 1.9, once: true, pose: t => POSES.armsUp(t) },
  Dance: { dur: .89, pose: t => POSES.dance(t, { beat: t / .89 * 2, energy: .5 }) }
};
const DIRS = [['↖', 225], ['↑', 270], ['↗', 315], ['←', 180], null, ['→', 0], ['↙', 135], ['↓', 90], ['↘', 45]];
const KEEP = 'pet-preview', saved = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; } })();
const V = { clip: 'Walk', t: 0, playing: true, deg: 45, speed: 1, bones: false, dark: (saved.theme || 'dark') === 'dark', fps: [30, 60, 120, 240].includes(saved.fps) ? saved.fps : 60, tune: saved.tune || {}, flags: saved.flags || [] };
const keep = o => { Object.assign(saved, o); try { localStorage.setItem(KEEP, JSON.stringify(saved)); } catch { /* private window */ } };
// The pet is drawn live, so a clip can be sliced as finely as we like. shown() thins long clips out for the strips.
const frames = c => Math.max(8, Math.round(CLIPS[c].dur * V.fps)), shown = c => Math.min(frames(c), MAX_SHOWN);
const frameOf = c => Math.min(frames(c) - 1, Math.floor(V.t / CLIPS[c].dur * frames(c))), timeOf = (c, f) => (f + .001) / frames(c) * CLIPS[c].dur;
const nth = (c, i) => Math.round(i * frames(c) / shown(c));

function draw(g, c, t, deg, x, y, S, bones) {
  const k = CLIPS[c], h = deg * Math.PI / 180 + (k.turn ? k.turn(t) : 0);
  drawPanda(g, { pose: Object.assign({}, STAND, k.pose(t)), heading: h, lag: newLag(h), S, x, y, bones, t, shadow: V.dark ? .55 : .22 });
}
function fit(cv) { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return d; }

/* the big one */
const stage = $('stage'), sg = stage.getContext('2d');
function drawStage() {
  const d = fit(stage), w = stage.width, h = stage.height, x = w / 2, y = h * .72, S = Math.min(w / 6.4, h / 4.9);
  sg.clearRect(0, 0, w, h); sg.fillStyle = V.dark ? '#2b303b' : '#dedede'; sg.beginPath(); sg.ellipse(x, y, S * 2.2, S * 2.2 * Rig.SP, 0, 0, TAU); sg.fill();
  const a = V.deg * Math.PI / 180; sg.fillStyle = '#e8736a'; sg.beginPath(); sg.ellipse(x + Math.cos(a) * S * 1.98, y + Math.sin(a) * S * 1.98 * Rig.SP, 5 * d, 3 * d, 0, 0, TAU); sg.fill();
  draw(sg, V.clip, V.t, V.deg, x, y, S, V.bones);
}

/* one strip per animation, drawn a few frames at a time so the page stays quick */
const strips = {}, queue = []; let seen = new Set();
const eye = new IntersectionObserver(es => es.forEach(e => { const c = e.target.dataset.clip; if (e.isIntersecting) { seen.add(c); if (strips[c].stale) refresh(c); } else seen.delete(c); }), { rootMargin: '200px' });
function refresh(c) {
  const s = strips[c], n = shown(c), all = frames(c); s.stale = false; s.cv.style.height = Math.ceil(n / PER_ROW) * 104 + 'px'; s.note.textContent = `${n < all ? `${n} of ${all}` : all} frames, ${CLIPS[c].dur.toFixed(2)} s`; fit(s.cv);
  s.g.clearRect(0, 0, s.cv.width, s.cv.height); for (let i = queue.length - 1; i >= 0; i--) if (queue[i][0] === c) queue.splice(i, 1); for (let i = 0; i < n; i++) queue.push([c, i]);
}
function allStale() { for (const c in strips) { strips[c].stale = true; if (seen.has(c)) refresh(c); } }
function drawCell(c, i) { const { cv, g } = strips[c], rows = Math.ceil(shown(c) / PER_ROW), w = cv.width / PER_ROW, h = cv.height / rows, S = Math.min(w / 3.7, h / 4.5); draw(g, c, timeOf(c, nth(c, i)), V.deg, (i % PER_ROW + .5) * w, (Math.floor(i / PER_ROW) + .78) * h, S, V.bones); }

/* controls */
const press = (box, on) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', on(b)));
function sync() {
  press($('clips'), b => b.textContent === V.clip); press($('dirs'), b => +b.dataset.deg === V.deg); press($('speeds'), b => +b.dataset.v === V.speed); press($('rates'), b => +b.dataset.v === V.fps);
  $('kind').value = Rig.kind;
  showTune(); $('bones').setAttribute('aria-pressed', V.bones); $('play').textContent = V.playing ? 'Pause' : 'Play'; $('deg').value = V.deg; $('angle').textContent = V.deg + '°'; frameLabel();
}
function frameLabel() { const f = frameOf(V.clip); $('count').textContent = `Frame ${f + 1} of ${frames(V.clip)}, ${CLIPS[V.clip].dur.toFixed(2)} s`; $('scrub').max = frames(V.clip) - 1; $('scrub').value = f; }
function pick(c, f) { V.clip = c; V.t = f == null ? 0 : timeOf(c, f); if (f != null) V.playing = false; sync(); }
function turn(deg) { deg = ((Math.round(deg) % 360) + 360) % 360; if (deg === V.deg) return; V.deg = deg; sync(); clearTimeout(turn.t); turn.t = setTimeout(allStale, 120); }
function step(n) { V.playing = false; const N = frames(V.clip), f = (frameOf(V.clip) + n + N) % N; V.t = timeOf(V.clip, f); sync(); }
const add = (box, text, set) => { const b = document.createElement('button'); b.textContent = text; set(b); box.append(b); return b; };
for (const c in CLIPS) {
  add($('clips'), c, b => { b.onclick = () => pick(c); });
  const s = document.createElement('section'); s.className = 'clip'; s.dataset.clip = c; s.innerHTML = `<h2>${c}<span></span></h2><canvas class="strip" aria-label="${c}, frame by frame"></canvas>`;
  $('strips').append(s); const cv = s.querySelector('canvas'); strips[c] = { cv, g: cv.getContext('2d'), note: s.querySelector('span'), stale: true };
  cv.onclick = e => { const r = cv.getBoundingClientRect(); const row = Math.floor((e.clientY - r.top) / r.height * Math.ceil(shown(c) / PER_ROW)), i = row * PER_ROW + Math.floor((e.clientX - r.left) / r.width * PER_ROW); if (i >= shown(c)) return; pick(c, nth(c, i)); scrollTo({ top: 0, behavior: 'smooth' }); }; eye.observe(s);
}
for (const d of DIRS) d ? add($('dirs'), d[0], b => { b.dataset.deg = d[1]; b.setAttribute('aria-label', `Face ${d[1]} degrees`); b.onclick = () => turn(d[1]); }) : $('dirs').append(document.createElement('span'));
for (const v of [.1, .25, .5, 1]) add($('speeds'), v + 'x', b => { b.dataset.v = v; b.onclick = () => { V.speed = v; sync(); }; });
for (const v of [30, 60, 120, 240]) add($('rates'), v + ' fps', b => { b.dataset.v = v; b.onclick = () => { V.fps = v; keep({ fps: v }); allStale(); sync(); }; });
Rig.fillMenu($('kind')); $('kind').onchange = () => { Rig.setKind($('kind').value); keep({ kind: Rig.kind }); allStale(); sync(); };
$('deg').oninput = e => turn(+e.target.value); $('scrub').oninput = e => { V.playing = false; V.t = timeOf(V.clip, +e.target.value); sync(); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('play').onclick = () => { V.playing = !V.playing; sync(); };
const theme = () => { document.documentElement.classList.toggle('dark', V.dark); $('dark').setAttribute('aria-pressed', V.dark); };
$('dark').onclick = () => { V.dark = !V.dark; keep({ theme: V.dark ? 'dark' : 'light' }); theme(); allStale(); }; theme();
$('bones').onclick = () => { V.bones = !V.bones; allStale(); sync(); };
let drag = null; stage.onpointerdown = e => { drag = [e.clientX, V.deg]; stage.setPointerCapture(e.pointerId); }; stage.onpointermove = e => { if (drag) turn(drag[1] - (e.clientX - drag[0]) * .6); }; stage.onpointerup = stage.onpointercancel = () => { drag = null; };

/* fine tuning, remembered and shared with the preview */
const NAMES = { head: 'Head size', eyes: 'Eye size', gap: 'Eye distance', ears: 'Ear height', legs: 'Leg length', body: 'Body width', tail: 'Tail length' }, sliders = {};
for (const k of Rig.TUNES) {
  const l = document.createElement('label'); l.innerHTML = `<span>${NAMES[k]}</span><input type="range" min="0.6" max="1.5" step="0.01"><output></output>`; $('tune').append(l); sliders[k] = l;
  l.querySelector('input').oninput = e => { const n = Rig.shape; V.tune[n] = { ...V.tune[n], [k]: +e.target.value }; Rig.tune(n, V.tune[n]); showTune(); clearTimeout(turn.t); turn.t = setTimeout(() => { keep({ tune: V.tune }); allStale(); }, 150); };
}
function showTune() { for (const k in sliders) { const v = (V.tune[Rig.shape] || {})[k] || 1; sliders[k].querySelector('input').value = v; sliders[k].querySelector('output').textContent = Math.round(v * 100) + '%'; } }
$('reset').onclick = () => { delete V.tune[Rig.shape]; Rig.tune(Rig.shape); keep({ tune: V.tune }); showTune(); allStale(); };
for (const n in V.tune) Rig.tune(n, V.tune[n]);

/* marking views that look wrong */
function listFlags() {
  $('flags').replaceChildren(...V.flags.map((q, i) => { const li = document.createElement('li'); add(li, `${Rig.NAMES[q.kind]}: ${q.clip}, ${q.deg}°, ${q.t.toFixed(2)} s`, b => { b.onclick = () => { Rig.setKind(q.kind); V.deg = q.deg; pick(q.clip, Math.min(frames(q.clip) - 1, Math.floor(q.t / CLIPS[q.clip].dur * frames(q.clip)))); allStale(); }; }); add(li, 'Remove', b => { b.onclick = () => { V.flags.splice(i, 1); keep({ flags: V.flags }); listFlags(); }; }); return li; }));
}
$('flag').onclick = () => { V.playing = false; V.flags.push({ kind: Rig.kind, clip: V.clip, deg: V.deg, t: +V.t.toFixed(3) }); keep({ flags: V.flags }); listFlags(); sync(); };

let last = 0;
function tick(now) {
  const dt = Math.min((now - last) / 1000, .1); last = now; const k = CLIPS[V.clip];
  if (V.playing) { V.t += dt * V.speed; const end = k.dur + (k.once ? .5 : 0); if (V.t >= end) V.t %= end; frameLabel(); }
  drawStage(); const until = performance.now() + 5; while (queue.length && performance.now() < until) drawCell(...queue.shift());
  requestAnimationFrame(tick);
}
V.flags.forEach(q => { if (q.t == null) q.t = (q.frame - 1) / 16 * CLIPS[q.clip].dur; });   // marks from the older 16-frame sheet
Rig.setKind(saved.kind || 'cat'); listFlags(); sync();
// a phone's address bar only changes the height, which needs no redrawing
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; fitRow(); allStale(); });
requestAnimationFrame(t => { last = t; tick(t); });
Rig.ready.then(allStale);
window.Viewer = { V, CLIPS, turn, pick, draw };
})();
