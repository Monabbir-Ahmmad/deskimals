/* The pet follows the mouse and reacts to it: clicks, yarn, shaking, rest and music. Plus the Wallpaper Engine hooks. */
(() => {
'use strict';
const { TAU, clamp, lerp, smooth, angDiff, SP, STAND, POSES, mixPose, strideOf, dutyOf, liftOf, gaitOffsets, newLag, stepLag, drawPanda } = Rig;
// Two small canvases that move around, so only the patch around the pet is redrawn, never the whole screen.
const fg = document.getElementById('fg'), g = fg.getContext('2d'), toy = document.getElementById('toy'), tg = toy.getContext('2d');
const PET = { l: 5, r: 5.4, t: 5, b: 2.6 }, TOY = { l: 2.7, r: 2.7, t: 1.9, b: 1.6 };            // how far each patch reaches, in units
const inWE = typeof window.wallpaperRegisterAudioListener === 'function';
const cfg = { size: 1, speed: 1, music: true, bones: false, yarn: true, calm: true, theme: 'dark', custom: '#ebebeb', rate: 60 };                    // rate = pictures per second: 30, 60 or 90
const rand = (a, b) => a + Math.random() * (b - a), FRONT = Math.PI / 2;

let W = 1, H = 1, S = 60, dpr = 1, T = 0, paused = false, yarn = null, toyLook = null;
let floor = 0, cover = 0;                                                              // how much of the bottom the demo's buttons and open panel take up
const mouse = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, at: 0, t: -9, seen: false };   // seen = it is on this screen right now
const A = {
  x: 0, z: 0, h: FRONT, dir: FRONT, w: 0, sp: 0, slide: 0, down: false, phase: 0, run: 0, amp: 0, state: 'move', st: 0, from: null, bt: 1, bd: .4, hold: 0,
  pose: Object.assign({}, STAND), lag: newLag(FRONT), lookY: 0, lookP: 0, lookVY: 0, lookVP: 0, glance: 0, glanceT: 2, blink: 2,
  going: false, rest: 0, side: -1, bat: 0, purr: 0, purrK: 0, busy: null, beat: 0, energy: 0, heard: -9, zT: 0, head: { headX: 0, headY: 0, headR: 1, paws: [[0, 0], [0, 0]] }
};

/* ---------- planted feet ----------
   A paw on the ground stays exactly where it landed. It only moves by taking a step. */
const PAWS = [[.46, -.27], [.46, .27], [-.50, -.30], [-.50, .30]], home = i => (Rig.core.K.home || PAWS)[i], KEYS = ['fl', 'fr', 'hl', 'hr'];
const place = (x, z, h, f, r) => [x + f * Math.cos(h) - r * Math.sin(h), z + f * Math.sin(h) + r * Math.cos(h)];
A.feet = PAWS.map(() => ({ x: 0, z: 0, u: 0, sx: 0, sz: 0, k: 0, k0: 0, up: false, done: false }));
function plantFeet() { A.feet.forEach((q, i) => { const k = KEYS[Rig.core.K.bird ? i % 2 + 2 : i]; [q.x, q.z] = place(A.x, A.z, A.h, A.pose[k + 'f'], A.pose[k + 's']); q.u = 0; q.up = false; q.done = false; }); }
function walkFeet(dt) {
  const r = A.run, duty = dutyOf(r), off = gaitOffsets(r), vx = Math.cos(A.h) * A.sp, vz = Math.sin(A.h) * A.sp;
  let far = 0, up = false;
  A.feet.forEach((q, i) => { const n = place(A.x, A.z, A.h, ...home(i)); far = Math.max(far, Math.hypot(q.x - n[0], q.z - n[1])); up = up || q.up; });
  let rate = A.sp / strideOf(r) + Math.min(Math.abs(A.w), 5) * .36;
  if (up || far > .10) rate = Math.max(rate, 1.35);              // finish the step, then square up
  if (A.hold > 0 && !up) rate = 0;
  A.phase += rate * dt;
  A.feet.forEach((q, i) => {
    const ph = ((A.phase + off[i]) % 1 + 1) % 1, n = place(A.x, A.z, A.h, ...home(i));
    // Each step runs on its own progress from lift-off to landing, so changing speed mid-step can never make a paw jump.
    const air = ph >= duty && rate > 0; if (!air) q.done = false;
    if (air && !q.up && !q.done) {
      if (Math.hypot(q.x - n[0], q.z - n[1]) < .05 && A.sp < .15 && Math.abs(A.w) < .3) return;
      q.up = true; q.sx = q.x; q.sz = q.z; q.k = 0; q.k0 = (ph - duty) / (1 - duty);
    }
    if (q.up) {
      const late = air ? ((ph - duty) / (1 - duty) - q.k0) / Math.max(1 - q.k0, .05) : 0;
      q.k = Math.min(1, Math.min(Math.max(q.k + (air ? 0 : dt * 7), late), q.k + dt * 14));
      const k = q.k, ahead = Math.min(((1 - k) * (1 - duty) + duty / 2) / Math.max(rate, .5), .55);
      const [tx, tz] = place(A.x + vx * ahead, A.z + vz * ahead, A.h + clamp(A.w * ahead, -.7, .7), ...home(i)), e = smooth(k);
      q.x = lerp(q.sx, tx, e); q.z = lerp(q.sz, tz, e);
      q.u = Math.sin(Math.PI * k) * liftOf(r) * clamp(Math.hypot(tx - q.sx, tz - q.sz) / .3, .25, 1);
      if (k >= 1) { q.up = false; q.done = true; q.u = 0; }
    }
  });
  const c = Math.cos(A.h), n = Math.sin(A.h);
  A.local = A.feet.map((q, i) => {
    const [hx, hz] = place(A.x, A.z, A.h, ...home(i)), d = Math.hypot(q.x - hx, q.z - hz);
    if (d > .85) { q.x = hx + (q.x - hx) * .85 / d; q.z = hz + (q.z - hz) * .85 / d; }   // legs never overstretch
    const dx = q.x - A.x, dz = q.z - A.z; return [dx * c + dz * n, q.u, -dx * n + dz * c];
  });
}

/* ---------- layout ---------- */
function ground() { Scene.setGround(cfg.theme, cfg.custom); document.body.style.background = Scene.ground; toyLook = null; }
function resize() {
  const ox = W > 1 ? A.x * S / W : .5, oz = W > 1 ? A.z * S * SP / H : .6, yo = yarn ? [yarn.x * S / W, yarn.z * S * SP / H] : [.74, .72];
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.max(1, Math.round(innerWidth * dpr)); H = Math.max(1, Math.round(innerHeight * dpr));
  const dock = document.getElementById('dock'); floor = dock ? clamp(innerHeight - dock.getBoundingClientRect().top, 0, innerHeight * .6) * dpr : 0;
  S = clamp(Math.max(Math.min(H, W * .8) * .058, dock ? 30 * dpr : 0) * cfg.size, 18, 260);   // on a phone the demo keeps it big enough to touch
  for (const [c, m] of [[fg, PET], [toy, TOY]]) { c.width = Math.ceil((m.l + m.r) * S); c.height = Math.ceil((m.t + m.b) * S); c.style.width = c.width / dpr + 'px'; c.style.height = c.height / dpr + 'px'; }
  Scene.S = S; ground(); redraw();
  A.x = ox * W / S; A.z = oz * H / (S * SP); plantFeet(); yarn = Scene.newYarn(yo[0] * W / S, yo[1] * H / (S * SP));
}
const bounds = (low = floor) => ({ x0: 1.2, x1: W / S - 1.2, z0: 1.9 / SP, z1: ((H - low) / S - .5) / SP });
const inside = (x, z, low) => { const b = bounds(low); return [clamp(x, b.x0, Math.max(b.x0, b.x1)), clamp(z, b.z0, Math.max(b.z0, b.z1))]; };

/* ---------- states ---------- */
const LASTS = { paw: .60, armsUp: 1.9, spin: 1.15, flop: 1.9, stretch: 1.8, yawn: 1.65 }, THEN = { spin: 'flop', yawn: 'sleep' };
const EASE = { paw: .12, armsUp: .13, spin: .16, flop: .24, sleep: 1.15, stretch: .7, yawn: .3, dance: .5 };
const RISE = { sit: .08, yawn: .08, dance: .08, stretch: .10, sleep: .20 }, SWING = .45; // extra time to get up from these, and the least time a tail takes to swing over
function setState(n, again) {
  if (A.state === n && !again) return;
  A.from = Object.assign({}, A.pose); A.bt = 0; A.bd = EASE[n] || (n === 'move' && A.state !== 'sleep' ? .38 : .55);
  if (n === 'move') { A.hold = A.bd * .6; plantFeet(); A.amp = 0; }
  if (n === 'paw' || n === 'armsUp' || n === 'spin') A.bd += (RISE[A.state] || 0) + .14 * clamp(A.sp / 9, 0, 1);   // out of a run it brakes into the move, so the legs get longer to follow
  A.state = n; A.st = 0; A.landed = false;
}
const facing = d => FRONT + clamp(angDiff(A.h, FRONT), -d, d);      // the nearest direction that still shows its face
function strike(side) { if ((A.state === 'paw' && A.st < .24) || A.state === 'spin' || A.state === 'flop') return; A.rest = 0; A.side = side; setState('paw', true); }
function startle() { if (A.state === 'armsUp' && A.st < .5) return; A.rest = 0; setState('armsUp', true); A.spin = { from: A.h, by: angDiff(facing(.5), A.h), t: .38 }; }
function dizzy() { if (A.state === 'spin' || A.state === 'flop') return; A.purr = 0; setState('spin'); A.spin = { from: A.h, by: angDiff(facing(.6), A.h) + TAU * 2, t: 1.15 }; }
function busy(act, time) { A.busy = { act, time }; A.rest = 0; }      // used by the demo's buttons

const still = { still: true };
function think(dt) {
  if (LASTS[A.state]) { if (A.st < LASTS[A.state]) return still; setState(THEN[A.state] || 'move'); if (A.state !== 'move') return still; }
  if (A.purr > 0) { A.purr -= dt; A.rest = 0; A.going = false; setState('move'); return { head: A.h + .75, speed: 0 }; }   // purrs and turns under your hand

  // where to: the yarn while it is being played with, otherwise the mouse
  const toy = cfg.yarn && (yarn.held || yarn.play > 0), low = Math.max(floor, cover), goal = toy ? [yarn.x, yarn.z] : mouse.seen ? inside(mouse.x / S, mouse.y / (S * SP), low) : inside(A.x, A.z, low);
  const dx = goal[0] - A.x, dz = goal[1] - A.z, d = Math.hypot(dx, dz), stop = toy ? 1.15 : .14, start = toy ? 1.5 : A.state === 'sleep' ? 1.1 : A.state === 'move' ? .4 : .7;
  if (d > start) { A.going = true; A.busy = null; } else if (d < stop) A.going = false;
  if (A.going) { A.rest = 0; setState('move'); return { head: Math.atan2(dz, dx), speed: clamp((d - stop * .6) * 4.4, .6, 14 * cfg.speed) }; }

  A.rest += dt;
  if (toy) { // close enough: bat at it, left, right, left
    const at = Math.atan2(dz, dx); A.bat -= dt; A.rest = 0;
    if (Math.abs(angDiff(at, A.h)) < .35 && A.bat <= 0) { A.bat = rand(.35, .8); strike(-A.side || 1); return still; }
    setState('move'); return { head: at, speed: 0 };
  }
  if (pounce != null) { const side = pounce; pounce = null; strike(side); return still; }   // it has reached the spot that was tapped
  if (A.state === 'sleep') { if (A.busy && A.busy.act !== 'sleep') setState('stretch'); return still; }

  const want = A.busy ? A.busy.act : cfg.music && A.energy > (A.state === 'dance' ? .13 : .28) ? 'dance' : 'sit';
  if (A.busy && (A.busy.time -= dt) <= 0) A.busy = null;
  if (A.state === 'move') { // settle: turn so we can see its face, then sit
    if (A.rest < .30 && !A.busy) return { head: A.h, speed: 0 };
    const f = facing(.75); if (Math.abs(angDiff(f, A.h)) > .14 || A.feet.some(q => q.up)) return { head: f, speed: 0 };
    setState(want === 'dance' ? 'dance' : 'sit'); return still;
  }
  if (want === 'dance') setState('dance'); else if (A.state === 'dance') setState('sit');
  if (A.state === 'sit' && A.st > (want === 'sleep' ? .7 : 8)) setState('yawn');
  return still;
}

/* ---------- shaking the mouse ---------- */
const shake = { dir: [0, 0], run: [0, 0], turns: [], calm: 0 };
function feelShake(mx, my, dt) {
  const span = finger ? 1 : .75;                                       // a finger rubs more slowly than a hand shakes a mouse
  [mx, my].forEach((v, i) => {
    if (Math.abs(v) < .5) return; const s = Math.sign(v);
    if (s === shake.dir[i]) shake.run[i] += Math.abs(v); else { if (shake.run[i] > S * .45) shake.turns.push({ t: T, len: shake.run[i] }); shake.dir[i] = s; shake.run[i] = Math.abs(v); }
  });
  shake.calm -= dt; shake.turns = shake.turns.filter(q => T - q.t < span);
  if (yarn.held || shake.calm > 0 || shake.turns.length < 5) return;
  const speed = shake.turns.reduce((n, q) => n + q.len, 0) / span;
  if (speed > S * 34 && shake.turns.length > 5) { shake.turns = []; shake.calm = 3.4; dizzy(); }
  else if (A.state !== 'spin' && A.state !== 'flop') A.purr = .9;
}

/* ---------- update ---------- */
function update(dt) {
  T += dt; A.st += dt; A.hold = Math.max(0, A.hold - dt);
  const mx = mouse.x - mouse.px, my = mouse.y - mouse.py; mouse.px = mouse.x; mouse.py = mouse.y; feelShake(mx, my, dt);
  if (mouse.seen && slippedOut()) away();
  yarn.idle = mx || my ? 0 : (yarn.idle || 0) + dt; if (yarn.held && yarn.idle > 3) letGo();   // in case the release never reaches us
  if (yarn.held) { const [x, z] = inside(mouse.x / S, (mouse.y - (finger ? 26 * dpr : 0)) / (S * SP) + .5), k = 1 - Math.exp(-dt * 22), nx = lerp(yarn.x, x, k), nz = lerp(yarn.z, z, k); yarn.vx = lerp(yarn.vx, (nx - yarn.x) / dt, .3); yarn.vz = lerp(yarn.vz, (nz - yarn.z) / dt, .3); yarn.x = nx; yarn.z = nz; }
  yarn.play = Math.max(0, yarn.play - dt); Scene.stepYarn(yarn, dt, bounds());

  const go = think(dt), tgt = A.hold > 0 || go.still ? 0 : go.speed || 0, diff = go.head == null || A.hold > 0 ? 0 : angDiff(go.head, A.h);
  A.w += (diff * 46 - A.w * 12) * dt; A.w = clamp(A.w, -7, 7); if (go.still) A.w *= Math.exp(-dt * 12);
  if (!A.spin) A.h += A.w * dt;
  else { const q = A.spin; q.s = Math.min(1, (q.s || 0) + dt / q.t); A.w = 0; A.h = q.from + q.by * (q.t > 1 ? 1 - Math.pow(1 - q.s, 2) * (1 + .6 * q.s) : smooth(q.s)); if (q.s >= 1) A.spin = null; }
  A.sp += (tgt * clamp(1.25 * Math.cos(clamp(diff, -1.5, 1.5)), .08, 1) - A.sp) * (1 - Math.exp(-dt * (go.still ? 18 : 7))); if (go.still && A.sp < .02) A.sp = 0;
  if (A.state === 'move') A.dir = A.h;                                 // while braking it keeps sliding the way it ran, even if it spins
  if (A.sp > 0) { A.x += Math.cos(A.dir) * A.sp * dt; A.z += Math.sin(A.dir) * A.sp * dt; [A.x, A.z] = inside(A.x, A.z); }
  A.run += ((A.sp < 6 ? smooth((A.sp - 2.5) / 3) : 1 + smooth((A.sp - 6) / 7)) - A.run) * (1 - Math.exp(-dt * 9));
  A.amp += (clamp(A.sp / .8 + Math.abs(A.w) * .22, 0, 1) - A.amp) * (1 - Math.exp(-dt * 11));
  const dive = Rig.core.K.dive;                                        // some animals drop onto their belly when they hurry: once decided, it takes its time
  if (dive) { if (A.run > dive.above) A.down = true; else if (A.run < dive.below) A.down = false; A.slide = clamp(A.slide + (A.down ? dt : -dt) / dive.time, 0, 1); }
  if (A.state === 'move') walkFeet(dt);
  stepLag(A.lag, A.h, dt);

  // the paw lands: flick marks, and a push if the yarn is there
  if (A.state === 'paw' && !A.landed && A.st > .25) {
    A.landed = true; const [fx, fz] = place(A.x, A.z, A.h, Rig.core.K.reach || 1.08, A.side * .2); Scene.spawnHit(fx * S, fz * SP * S);
    if (!yarn.held && Math.hypot(yarn.x - fx, yarn.z - fz) < 1.0) { const a = A.h + rand(-.5, .5), v = rand(6, 9.5); yarn.vx += Math.cos(a) * v; yarn.vz += Math.sin(a) * v; if (yarn.play > 0) yarn.play = Math.max(yarn.play, 1.6); }
  }

  // pose, eased from whatever it was doing before
  let p = POSES[A.state](A.state === 'move' ? T : A.st, A);
  const swing = Math.max(A.bd, SWING);
  if (A.from && A.bt < swing) { A.bt += dt; p = mixPose(A.from, p, clamp(A.bt / A.bd, 0, 1), clamp(A.bt / swing, 0, 1)); } else A.from = null;
  A.pose = Object.assign({}, p);                                     // blends start from this clean pose, extras go on the copy

  // resting pets glance around; the head moves on a soft spring
  A.glanceT -= dt; if (A.glanceT < 0) { A.glanceT = rand(1.4, 3.8); A.glance = Math.random() < .4 ? 0 : rand(-.7, .7); }
  let ly = A.state === 'sit' ? A.glance : 0, lp = A.state === 'sit' ? Math.abs(A.glance) * .12 : 0;
  if (A.state === 'move') ly = clamp(diff * .45, -.6, .6);
  A.lookVY += ((ly - A.lookY) * 70 - A.lookVY * 16) * dt; A.lookY += A.lookVY * dt; A.lookVP += ((lp - A.lookP) * 70 - A.lookVP * 16) * dt; A.lookP += A.lookVP * dt;
  p.gx = clamp(A.lookY * 1.6, -1, 1); p.gy = clamp(A.lookP * 4, -1, 1);
  p.hy += A.lookY; p.hp += A.lookP; p.hr -= A.w * .018;
  A.purrK += ((A.purr > 0 ? 1 : 0) - A.purrK) * (1 - Math.exp(-dt * 7));
  if (A.purrK > .01) Rig.addPurr(p, T, A.purrK);
  if (A.purr > 0 && Math.random() < dt * 3.4) Scene.spawnHeart(A.head.headX, A.head.headY - S * .9);
  A.blink -= dt; if (A.blink < -.15) A.blink = rand(1.8, 5.5);
  if (A.blink < 0) p.eye *= Math.abs(A.blink + .075) / .075;
  A.view = p;

  if (A.state === 'sleep' && A.st > 1.2) { A.zT -= dt; if (A.zT <= 0) { A.zT = 1.5; Scene.spawnZ(A.head.headX + S * .8, A.head.headY - S * .8); } }
  if (T - A.heard > .6) A.energy *= Math.exp(-dt * 2.5);               // no sound arriving any more: calm down
  A.beat += dt * lerp(2.0, 2.5, clamp(A.energy, 0, 1));              // without music the dance keeps its own time
  Scene.step(dt);
}

// clear a patch, slide it to where it belongs, and let drawing code keep using screen positions
function patch(c, q, m, x, y) {
  const X = Math.round(x - m.l * S), Y = Math.round(y - m.t * S), at = `translate(${X / dpr}px, ${Y / dpr}px)`;
  q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); q.translate(-X, -Y); if (c.at !== at) { c.at = at; c.style.transform = at; }
}
// Would a new picture look any different? Adds up how far the parts moved since the last one, in pixels.
// A pet that only breathes needs a few pictures a second, and every one we skip also spares Wallpaper Engine and Windows the work of showing it.
const REACH = { hy: .65, hp: .65, hr: .65, tb: 2.2, tc: 1.4, tq: 1, ty: 2.2, tw: 1.4, eye: .12, happy: .12, mouth: .12, ear: .3, gx: .03, gy: .03, tuck: .4, tuckBack: .4 }, JOINTS = Object.keys(STAND).filter(k => !(k in REACH));
let shown = null; const redraw = () => { shown = null; };
function changed() {
  const v = A.view, q = shown; if (!q || !v || !cfg.calm || !Rig.is3d() || A.state === 'flop' || Scene.hearts.length || Scene.hits.length || Scene.zs.length || q.fx) return true;
  let far = 0, sum = Math.abs(A.x - q.x) + Math.abs(A.z - q.z) + Math.abs(A.h - q.h) * 1.2; for (const k of JOINTS) far = Math.max(far, Math.abs(v[k] - q.v[k])); for (const k in REACH) sum += Math.abs((v[k] || 0) - (q.v[k] || 0)) * REACH[k];
  let tail = 0; for (let i = 0; i < A.lag.length; i++) tail = Math.max(tail, Math.abs(A.lag[i] - q.lag[i])); return (far + sum + tail * 2.2) * S > .35;
}
function draw() { if (changed()) drawPet(); drawToy(); }
function drawPet() {
  shown = { x: A.x, z: A.z, h: A.h, v: Object.assign({}, A.view), lag: Array.from(A.lag), fx: Scene.hearts.length + Scene.hits.length + Scene.zs.length > 0 }; shots++;
  patch(fg, g, PET, A.x * S, A.z * SP * S);
  A.head = drawPanda(g, { pose: A.view || A.pose, heading: A.h, lag: A.lag, S, x: A.x * S, y: A.z * SP * S, bones: cfg.bones, t: T, shadow: Scene.shadow }) || A.head;
  const k = A.state === 'flop' ? smooth(A.st / .3) * (1 - smooth((A.st - 1.5) / .35)) : 0; if (k > .02) Scene.drawStars(g, A.head.headX, A.head.headY - S * .85, T, k);
  Scene.drawFx(g);
}
function drawToy() { // the yarn is only redrawn when it has moved
  const look = cfg.yarn ? yarn.tail.reduce((n, q, i) => n + (q[0] * 3.1 + q[1] * 7.7) * (i + 1), yarn.x * 11.3 + yarn.z * 17.9 + yarn.a * 5.3).toFixed(3) : 'off';
  if (look !== toyLook) { toyLook = look; toy.hidden = !cfg.yarn; if (cfg.yarn) { patch(toy, tg, TOY, yarn.x * S, yarn.z * SP * S); Scene.drawYarn(tg, yarn); } }
  const z = yarn.z < A.z ? 0 : 2; if (toy.z !== z) { toy.z = z; toy.style.zIndex = z; }
}

/* ---------- frame loop ---------- */
let last = 0, acc = 0, due = 0, shots = 0, since = 0, raf = 0, hz = 60, straight = false; const gaps = [];
const bar = document.getElementById('bar'); let meter = bar && document.getElementById('fps');
function showFps(on) { // small counter in the corner, as a check inside Wallpaper Engine
  if (bar) return; if (!on) { if (meter) meter.remove(); meter = null; return; } if (meter) return;
  meter = document.createElement('div'); meter.style.cssText = 'position:fixed;right:24px;top:24px;z-index:9;font:600 20px "Segoe UI",sans-serif;color:#fffaf0;background:#20242ecc;padding:6px 12px;border-radius:99px'; document.body.append(meter);
}
// Pictures are shown on every 1st, 2nd, 3rd... refresh of the screen, never in between, so they are always evenly spaced.
function every() {
  const want = Math.min(+cfg.rate || 60, 90), rest = calm(), n = Math.max(1, Math.round(hz / want));
  return rest ? Math.max(n, Math.round(hz / rest)) : n;
}
// Asleep, 20 pictures a second are plenty. 0 = as many as the frame rate allows.
function calm() {
  if (!cfg.calm || A.from || A.going || A.purrK > .01 || A.busy || yarn.held || yarn.play > 0 || Math.abs(yarn.vx) + Math.abs(yarn.vz) > .03 || Scene.hearts.length || Scene.hits.length || T - mouse.t < .4) return 0;
  return A.state === 'sleep' ? 20 : 0;
}
function tick(now) {
  raf = 0; const gap = now - last; last = now; if (gap > 0) acc = Math.min(acc + gap / 1000, .1);
  if (straight && gap > 2 && gap < 60) { gaps.push(gap); if (gaps.length > 40) gaps.shift(); if (gaps.length > 8) hz = 1000 / gaps.slice().sort((p, q) => p - q)[gaps.length >> 1]; }
  const beat = 1000 / hz, n = every();
  if (acc > 0 && now >= due - beat * .5) {
    due = now + n * beat; const steps = Math.max(1, Math.ceil(acc * 240 - .05)); for (let i = 0; i < steps; i++) update(acc / steps);
    acc = 0; draw();
    if (meter && now - since > 500) { meter.textContent = Math.round(shots * 1000 / (now - since)) + ' fps'; shots = 0; since = now; }
  }
  // Skipped refreshes cost next to nothing. (Timers would save a little more, but inside Wallpaper Engine they run late.)
  straight = true; raf = requestAnimationFrame(tick);
}
function wake() { if (calm()) due = 0; }                             // a resting pet reacts on the very next refresh; a moving one keeps its frame rate
function setPause(v) {
  paused = v; if (v) { cancelAnimationFrame(raf); raf = 0; }
  else if (!raf) { straight = false; due = 0; last = performance.now(); raf = requestAnimationFrame(tick); }
}

/* ---------- input ---------- */
const onBar = e => e.target && e.target.closest && e.target.closest('#bar');
const outside = (x, y) => x < 0 || y < 0 || x >= innerWidth || y >= innerHeight;
function away() { if (yarn.held || !mouse.seen) return; wake(); mouse.seen = false; }   // nothing to follow any more: stop where it is and settle down
function follow(e) {
  const x = e.clientX * dpr, y = e.clientY * dpr, ms = Math.max(1, e.timeStamp - mouse.at), k = Math.min(1, ms / 20); mouse.at = e.timeStamp;
  if (mouse.seen) { mouse.vx += ((x - mouse.x) / ms - mouse.vx) * k; mouse.vy += ((y - mouse.y) / ms - mouse.vy) * k; } else { mouse.vx = mouse.vy = 0; mouse.px = x; mouse.py = y; }
  mouse.x = x; mouse.y = y; wake(); mouse.t = T; mouse.seen = true;
}
// After a touch, browsers also send a made-up mouse move and click for the same spot. Those are skipped.
let finger = null, pounce = null, touched = -1e9, lastTap = -9; const echo = () => performance.now() - touched < 900;
addEventListener('mousemove', e => { if (echo()) return; if (outside(e.clientX, e.clientY) && !yarn.held) return away(); follow(e); });
document.documentElement.addEventListener('mouseleave', () => { if (!echo()) away(); });
// Wallpaper Engine may simply go quiet when the mouse moves to another screen: then see whether it was on its way out
const slippedOut = () => inWE && T - mouse.t > .15 && outside((mouse.x + mouse.vx * 60) / dpr, (mouse.y + mouse.vy * 60) / dpr);
let lastClick = -9;
const onYarn = (e, reach) => cfg.yarn && Math.hypot(e.clientX * dpr / S - yarn.x, e.clientY * dpr / S - (yarn.z * SP - yarn.r * .86)) < reach;
addEventListener('mousedown', e => {
  if (echo()) return; wake(); if (onBar(e)) return;
  if (e.button === 0 && onYarn(e, yarn.r * 1.5)) { yarn.held = true; return; }
  if (e.button === 1) e.preventDefault();
  // Wallpaper Engine only passes on the left button: there, paws alternate and a double click uses both
  const twice = T - lastClick < .32; lastClick = T;
  strike(e.button === 1 || (inWE && twice) ? 0 : inWE ? (A.side < 0 ? 1 : -1) : e.button === 2 ? 1 : -1);
});
const letGo = () => { if (yarn.held) { yarn.held = false; if (outside(mouse.x / dpr, mouse.y / dpr)) away(); const v = Math.hypot(yarn.vx, yarn.vz), k = v > 16 ? 16 / v : 1; yarn.vx *= k; yarn.vz *= k; yarn.play = 3.5; } };
addEventListener('mouseup', letGo);
// One finger does it all: it leads the pet, picks up the yarn, and rubs. A tap calls the pet over to swipe at that spot, two quick taps use both paws.
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return; touched = performance.now(); if (finger || onBar(e)) return;
  mouse.seen = false; follow(e); shake.dir = [0, 0]; shake.run = [0, 0]; pounce = null;       // a new finger is a fresh start, not a jump from the last one
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, tap: true };
  if (onYarn(e, Math.max(yarn.r * 1.5, 34 * dpr / S))) { yarn.held = true; yarn.idle = 0; finger.tap = false; } else yarn.play = 0;
});
addEventListener('pointermove', e => {
  if (!finger || e.pointerId !== finger.id) return; if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 12) finger.tap = false; follow(e);
});
const lift = e => {
  if (e.pointerType !== 'touch') return; touched = performance.now(); if (!finger || e.pointerId !== finger.id) return;
  const tap = finger.tap && e.type === 'pointerup' && e.timeStamp - finger.at < 350; finger = null; wake();
  if (yarn.held) { letGo(); away(); } else if (tap) { pounce = T - lastTap < .4 ? 0 : A.side < 0 ? 1 : -1; lastTap = T; }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);

/* ---------- Wallpaper Engine ---------- */
const toHex = v => '#' + v.split(' ').map(n => Math.round(clamp(+n, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
window.wallpaperPropertyListener = {
  applyUserProperties(p) {
    let again = false;
    if (p.animal) Rig.setKind(p.animal.value);
    if (p.petsize) { cfg.size = +p.petsize.value; again = true; }
    if (p.petspeed) cfg.speed = +p.petspeed.value;
    if (p.theme) { cfg.theme = p.theme.value; ground(); }
    if (p.schemecolor) { cfg.custom = toHex(p.schemecolor.value); ground(); }
    if (p.yarn) cfg.yarn = p.yarn.value;
    if (p.calmrest) cfg.calm = p.calmrest.value;
    if (p.framerate) cfg.rate = p.framerate.value;
    if (p.showfps) showFps(p.showfps.value);
    if (p.dancetomusic) cfg.music = p.dancetomusic.value;
    if (p.showbones) cfg.bones = p.showbones.value;
    redraw();
    if (again) resize();
  },
  setPaused: setPause
};
let avg = 0;
if (inWE) window.wallpaperRegisterAudioListener(a => {
  let bass = 0, all = 0; for (let i = 0; i < 64; i++) { const v = Math.min(1, (a[i] + a[i + 64]) / 2); all += v; if (i < 8) bass += v; }
  bass /= 8; all /= 64; A.heard = T;
  if (bass > avg * 1.35 && bass > .12) A.beat += .10;                // nudge the dance onto the beat
  avg += (bass - avg) * .08; A.energy += (clamp(all * 3 + bass * .6, 0, 1) - A.energy) * .035;
});

resize(); setPause(false);
window.Panda = { A, cfg, mouse, inWE, ground, resize, refresh() { wake(); redraw(); }, cover(px) { cover = clamp(px, 0, innerHeight * .7) * dpr; wake(); }, setState, strike, dizzy, startle, busy, update, draw, get yarn() { return yarn; }, get S() { return S; }, pause: setPause, get hz() { return hz; } };
})();
