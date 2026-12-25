/* Red panda rig: a small 3D skeleton, drawn as flat sticker shapes on a 2D canvas.
   Units: 1 unit is roughly one head radius. Local axes: f = forward, u = up, r = right. */
(() => {
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// Camera looks down at the ground by this much.
const PITCH = 0.56, SP = Math.sin(PITCH), CP = Math.cos(PITCH);

const SHARED = { outline: '#fffaf0' };
const KINDS = {
  cat: {
    col: { ...SHARED, fur: '#8593a8', furDeep: '#64728a', mark: '#728097', dark: '#e8edf4', darkFar: '#c9d1dd', belly: '#e8edf4', cream: '#e8edf4', tan: '#f3b4b0', eye: '#20242e', iris: '#e6e79a', mouth: '#a8484c', tongue: '#f59a98', pad: '#f0a3a2', nose: '#e98b8e' },
    rise: .13, flat: true, body: [.51, .41], neck: [.37, .43], head: [.65, .63, .69], hr: .66, tuckHead: [-.10, -.12], leg: [.225, .16], paw: [.205, .135, .160], sock: 1.05, sockR: .275, tummy: [.42, .40, .26], peek: false, shade: 0, farTint: 0,
    ear: { b: [-.02, .42, .35], t: [-.02, 1.08, .47], r: [.37, .31, .255, .16, .05], line: 1 },
    muzzle: [.60, -.30, .175, .135, .235], nose: [.765, -.195, .045, .040, .068], eyes: [.42, .09, .240, .255], pupil: .72,
    tail: { r: t => lerp(.165, .120, t), len: .088, stand: [.30, 1.75, -.35], walk: [.10, -.55, 0], bend: 1.0, tip: 7, sleep: [-1.14, -2.80] }, belly: .70
  },
  panda: {
    col: { ...SHARED, fur: '#d2602f', furDeep: '#a9431d', dark: '#462820', darkFar: '#38201a', belly: '#331a16', cream: '#fff3df', tan: '#efb27a', eye: '#24120f', mouth: '#8e2f2b', tongue: '#f2938a', pad: '#a8685c', nose: '#24120f' },
    rise: 0, flat: false, hr: .88, tuckHead: [0, 0], body: [.57, .50], neck: [.46, .50], head: [.82, .79, 1.0], leg: [.27, .19], paw: [.27, .17, .21], sock: 4.1, sockR: .60, tummy: [.45, .62, .62], peek: true, shade: .10, farTint: .30,
    ear: { b: [-.04, .54, .57], t: [-.08, 1.00, .80], r: [.44, .375, .315, .225, .13], line: .75 },
    muzzle: [.66, -.27, .30, .235, .34], nose: [.925, -.135, .075, .068, .115], eyes: [.51, -.02, .178, .215], pupil: .8,
    tail: { r: t => .17 + .235 * Math.pow(Math.sin(Math.PI * clamp(t * .86 + .06, 0, 1)), .8), len: .088, stand: [-.10, -.35, .95], walk: [.30, -.1, -.3], bend: 0, tip: 8, sleep: [-1.0, -2.55] }, belly: .74
  }
};
// more cats: same shape and moves, different coat
const coat = col => ({ ...KINDS.cat, tail: { ...KINDS.cat.tail }, col: { ...KINDS.cat.col, ...col } });
KINDS.black = coat({ fur: '#2c2f39', furDeep: '#4b5060', mark: '#454a5a', dark: '#eef0f4', darkFar: '#c9d1dd', belly: '#eef0f4', cream: '#e3e6ee', tan: '#e59a9d', iris: '#a6f3c3', eye: '#111318', lid: '#c9cfdd' });
KINDS.white = coat({ fur: '#f6f4f1', furDeep: '#c4c8d3', mark: '#d3d6df', dark: '#dfe2ea', darkFar: '#d3d7e1', belly: '#ffffff', cream: '#ffffff', tan: '#f6b6b8', iris: '#86c5ee', eye: '#20242e', outline: '#aeb5c4', pad: '#f0a3a2' });
const NAMES = { cat: 'Grey cat', black: 'Black cat', white: 'White cat', panda: 'Red panda' };
let K = KINDS.cat, COL = K.col;
function setKind(n) { K = KINDS[n] || KINDS.cat; COL = K.col; }
const TUNES = ['head', 'eyes', 'gap', 'ears', 'legs', 'body', 'tail'], BASE = {};
const remember = n => { const k = KINDS[n]; BASE[n] = JSON.parse(JSON.stringify({ head: k.head, hr: k.hr, ear: k.ear, eyes: k.eyes, muzzle: k.muzzle, nose: k.nose, rise: k.rise, body: k.body, neck: k.neck, len: k.tail.len })); };
for (const n in KINDS) remember(n);
// Animals with their own file call this. They can bring their own moves (poses), steps (stride, duty, liftFoot, offsets) and resting places for the feet (home).
const ADDED = new Set();
// Fills a menu with every animal, grouped. Animals say which group they belong to.
const GROUPS = { cat: 'Cats', black: 'Cats', white: 'Cats', panda: 'Wild animals' };
function fillMenu(menu) {
  for (const g of ['Cats', 'Dogs', 'Small animals', 'Wild animals', 'Birds']) { const box = document.createElement('optgroup'); box.label = g; for (const n in NAMES) if ((KINDS[n].group || GROUPS[n]) === g) box.append(new Option(NAMES[n], n)); menu.append(box); }
}
function addKind(n, label, kind) { ADDED.add(n); KINDS[n] = kind; NAMES[n] = label; remember(n); }
function tune(n, t = {}) {
  if (n === 'cat') { tune('black', t); tune('white', t); }             // all cats share one shape
  const k = KINDS[n], b = BASE[n], v = x => t[x] || 1, by = (a, m) => a.map(q => q * m), h = v('head'); if (!k) return;
  k.head = by(b.head, h); k.hr = b.hr * h; k.muzzle = by(b.muzzle, h); k.nose = by(b.nose, h);
  k.eyes = [b.eyes[0] * v('gap'), b.eyes[1], b.eyes[2] * v('eyes'), b.eyes[3] * v('eyes')];
  if (b.ear) { const e0 = by(b.ear.b, h), e1 = by(b.ear.t, h); k.ear = { ...b.ear, b: e0, t: [e1[0], e0[1] + (e1[1] - e0[1]) * v('ears'), e1[2]], r: by(b.ear.r, h) }; }
  k.rise = b.rise + (v('legs') - 1) * .55; k.body = by(b.body, v('body')); k.neck = by(b.neck, Math.sqrt(v('body') * h)); k.tail.len = b.len * v('tail');
}

const hexes = {};
const rgb = c => hexes[c] || (hexes[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
// mixes two colours; h fades the result into the fur
const blend = (a, b, t, h = 0) => (!h && t <= 0 ? a : !h && t >= 1 ? b : 'rgb(' + rgb(a).map((v, i) => Math.round(lerp(lerp(v, rgb(b)[i], clamp(t, 0, 1)), rgb(COL.fur)[i], h))).join(',') + ')');

/* ---------- poses ---------- */
const STAND = {
  hf: -.48, hu: .84, hs: 0, cf: .40, cu: .82, cs: 0, arch: .03,
  nf: .78, nu: 1.42, ns: 0, hy: 0, hp: .10, hr: 0,
  flf: .46, flu: 0, fls: -.27, frf: .46, fru: 0, frs: .27,
  hlf: -.52, hlu: 0, hls: -.30, hrf: -.52, hru: 0, hrs: .30,
  tb: -.10, tc: -.35, tq: .95, ty: 0, tw: 0,
  eye: 1, happy: 0, mouth: 0, ear: 0, lift: 0, tuck: 0, tuckBack: 0, dz: 0
};
const TAIL = ['tb', 'tc', 'tq', 'ty', 'tw'];
const mk = o => Object.assign({}, STAND, { tb: K.tail.stand[0], tc: K.tail.stand[1], tq: K.tail.stand[2] }, o);

function footCycle(ph, travel, duty, lift) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < duty) return [travel * (.5 - ph / duty), 0];
  const k = (ph - duty) / (1 - duty);
  return [travel * (-.5 + smooth(k)), lift * Math.sin(Math.PI * k)];
}
// r: 0 walk, 1 run, 2 sprint (longer, flatter leaps rather than frantic little steps)
const gear = (a, b, c) => r => (r <= 1 ? lerp(a, b, r) : lerp(b, c, r - 1));
const pick = (own, cat) => r => (K[own] ? K[own](r) : cat(r));             // an animal's own way of stepping, or the cats'
const strideOf = pick('stride', gear(1.15, 2.5, 4.3)), dutyOf = pick('duty', gear(.62, .38, .22)), liftOf = pick('liftFoot', gear(.20, .34, .42));
const gaitOffsets = r => { if (K.offsets) return K.offsets; r = Math.min(r, 1); return [lerp(.25, .5, r), lerp(.75, 1, r), 0, .5]; }; // front left, front right, hind left, hind right

const POSES = {
  // c.phase = gait phase, c.run = 0 walk .. 1 run, c.amp = 0 still .. 1 moving
  move(t, c) {
    const r = Math.min(c.run, 1), dash = Math.max(c.run - 1, 0) * c.amp, a = c.amp, ph = c.phase, w = TAU * ph;
    const duty = dutyOf(r), travel = strideOf(r) * duty * a, lift = liftOf(r) * a;
    const hl = footCycle(ph, travel, duty, lift), fl = footCycle(ph + lerp(.25, .5, r), travel, duty, lift);
    const hr = footCycle(ph + .5, travel, duty, lift), fr = footCycle(ph + lerp(.75, 1, r), travel, duty, lift);
    const breath = Math.sin(t * 2.2) * .014 * (1 - a);
    const rock = a * lerp(.022, .075, r);
    const o = mk({
      hu: .84 + K.rise + rock * Math.sin(2 * w), cu: .82 + K.rise + rock * Math.sin(2 * w + 2.1) + breath,
      hs: .035 * a * Math.sin(w), cs: -.03 * a * Math.sin(w),
      arch: .03 + .05 * a * r * Math.sin(2 * w + 1),
      nu: 1.42 + K.rise + rock * .9 * Math.sin(2 * w + 1.5) + breath * 1.6, nf: .78 + .05 * a * r,
      hr: .045 * a * Math.sin(w), hp: .10 + .03 * a * Math.sin(2 * w + .6),
      lift: .13 * dash * (.5 + .5 * Math.sin(2 * w + .4)), hf: -.48 - .06 * dash, cf: .40 + .07 * dash,
      flf: .46 + fl[0], flu: fl[1], frf: .46 + fr[0], fru: fr[1],
      hlf: -.50 + hl[0], hlu: hl[1], hrf: -.50 + hr[0], hru: hr[1],
      tb: K.tail.stand[0] + K.tail.walk[0] * r * a, tc: K.tail.stand[1] + K.tail.walk[1] * r * a, tq: K.tail.stand[2] + K.tail.walk[2] * r * a,
      ty: .16 * a * Math.sin(w) + .07 * (1 - a) * Math.sin(t * 1.3), tw: K.tail.bend * (1 - .5 * r * a) + .35 * a * Math.sin(w - 1.1) + .18 * (1 - a) * Math.sin(t * 1.3 - 1)
    });
    if (c.local) FEET.forEach((k, i) => { o[k + 'f'] = c.local[i][0]; o[k + 'u'] = c.local[i][1]; o[k + 's'] = c.local[i][2]; });
    return o;
  },
  sit(t) {
    const b = Math.sin(t * 2) * .016;
    return mk({
      hf: -.22, hu: .52, cf: .08, cu: 1.00 + b, arch: -.02, nf: .24, nu: 1.70 + b * 1.7, hp: .12,
      flf: .46, fls: -.17, frf: .46, frs: .17, hlf: .10, hls: -.44, hrf: .10, hrs: .44,
      tb: -.35, tc: .30, tq: 0, ty: -.55, tw: -1.55 + .16 * Math.sin(t * 1.1), tuckBack: 1
    });
  },
  sleep(t) {
    const b = Math.sin(t * 1.15) * .022;
    return mk({
      hf: -.38, hu: .46 + b, hs: 0, cf: .34, cu: .42 + b, cs: .10, arch: .10,
      nf: .66, nu: .64 + b * .6, ns: .42, hy: .55, hp: -.10, hr: .16,
      flf: .62, fls: .10, frf: .50, frs: .52, hlf: -.10, hls: .42, hrf: -.10, hrs: .52,
      tb: -.35, tc: .35, tq: 0, ty: K.tail.sleep[0], tw: K.tail.sleep[1], eye: 0, ear: .35, tuck: 1
    });
  },
  // c.side: -1 left paw, 1 right paw, 0 both. Rear up, strike down fast, ease back.
  paw(t, c) {
    const wind = smooth(t / .16) * (1 - smooth((t - .15) / .12)), hit = smooth((t - .15) / .12) * (1 - smooth((t - .36) / .24)), both = c.side === 0;
    const o = mk({
      hu: .84 + K.rise - .08 * wind - .02 * hit, hf: -.48 + .04 * wind, cu: .82 + K.rise + (both ? .36 : .20) * wind - (.10 + K.rise * .6) * hit, cf: .40 - .07 * wind + .08 * hit,
      nu: 1.42 + K.rise + (both ? .34 : .18) * wind - (.12 + K.rise * .6) * hit, nf: .78 - .11 * wind + .09 * hit, hp: .10 + .15 * wind - .07 * hit, hr: -c.side * .09 * wind + c.side * .05 * hit, cs: -c.side * .05 * wind,
      ear: .12 * wind, tw: K.tail.bend + .25 * wind * (c.side || 1) - .12 * hit
    });
    for (const [k, sd] of [['fl', -1], ['fr', 1]]) if (both || c.side === sd) { o[k + 'f'] = .46 + .46 * wind + .60 * hit; o[k + 'u'] = .80 * wind; o[k + 's'] = sd * (.27 + .07 * wind - .06 * hit); }
    return o;
  },
  spin(t) {
    const k = smooth(t / .2), w = Math.sin(t * 13);
    return mk({ hu: .76, cu: .74 + .03 * w, nu: 1.36, hr: .22 * w * k, ns: .06 * w * k, hs: -.05 * w * k, fls: -.38, frs: .38, hls: -.42, hrs: .42, tb: .15, tc: 0, tq: 0, tw: -1.3 * k, dz: smooth((t - .3) / .2), mouth: .35 * k });
  },
  flop(t) {
    const s = Math.sin(t * 2.7);
    return mk({ hf: -.46, hu: .40, cf: .34, cu: .38, arch: 0, nf: .84, nu: .78 + .015 * s, ns: .06 * s, hr: .12 * s, hp: .04, flf: .80, fls: -.60, frf: .80, frs: .60, hlf: -.78, hls: -.52, hrf: -.78, hrs: .52, tb: -.4, tc: .1, tq: 0, tw: .5 * Math.sin(t * 2), dz: 1, mouth: K.flat ? .3 : .5, ear: .5 });
  },
  yawn(t) {
    const k = smooth(t / .55) * (1 - smooth((t - 1.15) / .5)), s = POSES.sit(t);
    return Object.assign(s, { hp: .12 + .26 * k, nu: s.nu + .05 * k, nf: s.nf - .05 * k, mouth: .95 * k, eye: 1 - k, ear: .55 * k, hr: .06 * k });
  },
  // Startled red pandas stand up with both arms in the air
  armsUp(t) {
    const H = .40, hop = t < H ? Math.sin(Math.PI * t / H) * .50 : 0, land = t > H ? Math.exp(-(t - H) * 9) * Math.sin((t - H) * 20) * .12 : 0, w = Math.sin(t * 9) * .05 * Math.exp(-t * .5);
    return mk({
      hf: -.10, hu: .66 - land, cf: -.04, cu: 1.42 - land * 1.5, arch: 0, nf: .06, nu: 2.12 - land * 1.8, hs: w * .5, cs: w, ns: w * 1.4, hp: .14, hr: w * 1.2,
      flf: -.02, flu: 2.06 + w - land * 2.4, fls: -1.30, frf: -.02, fru: 2.06 - w - land * 2.4, frs: 1.30,
      hlf: .06, hls: -.34, hrf: .06, hrs: .34,
      tb: -.45, tc: .75, tq: 0, ty: -.30, tw: -.5 + .3 * Math.sin(t * 4), mouth: .75, lift: hop
    });
  },
  // c.beat = dance phase, c.energy = 0..1
  dance(t, c) {
    const w = Math.PI * c.beat, s = Math.sin(w), e = lerp(.65, 1.1, c.energy), bob = Math.abs(Math.cos(w)) * .13 * e;
    const la = smooth(.5 + s * .7), ra = smooth(.5 - s * .7);
    return mk({
      hf: -.10, hu: .62 + bob * .6, cf: -.04, cu: 1.36 + bob, arch: 0, nf: .06, nu: 2.06 + bob * 1.15,
      hs: -.16 * s * e, cs: .07 * s * e, ns: .17 * s * e, hr: .20 * s * e, hp: .12,
      flf: lerp(.30, .0, la), flu: lerp(.92, 2.0, la), fls: lerp(-.80, -1.28, la), frf: lerp(.30, .0, ra), fru: lerp(.92, 2.0, ra), frs: lerp(.80, 1.28, ra),
      hlf: .06, hlu: .16 * clamp(s, 0, 1), hls: -.36, hrf: .06, hru: .16 * clamp(-s, 0, 1), hrs: .36,
      tb: -.30, tc: .70, tq: 0, ty: .55 * s, tw: .7 * s, happy: 1, mouth: .35
    });
  },
  stretch(t) {
    const k = smooth(t / .5) * (1 - smooth((t - 1.3) / .45));
    return mk({
      hu: lerp(.84, .98, k) + K.rise, hf: lerp(-.48, -.60, k), cu: lerp(.82 + K.rise, .46, k), cf: lerp(.40, .34, k), arch: lerp(.03, -.10, k),
      nf: lerp(.78, .82, k), nu: lerp(1.42 + K.rise, .98, k), hp: lerp(.10, .34, k),
      flf: lerp(.46, 1.02, k), frf: lerp(.46, 1.02, k), tb: lerp(K.tail.stand[0], .95, k), tc: lerp(K.tail.stand[1], .3, k), tq: lerp(K.tail.stand[2], 0, k), eye: 1 - k, mouth: .85 * k, ear: .5 * k,
      tw: .25 * Math.sin(t * 6) * k
    });
  },
  petted(t) {
    const s = POSES.sit(t);
    return Object.assign(s, { hr: .17 * Math.sin(t * 3.1), ns: .07 * Math.sin(t * 3.1), hp: .22, happy: 1, ear: .3, tw: -1.55 + .45 * Math.sin(t * 3.4), nu: s.nu - .03 });
  }
};

// Animals with their own moves use those. The others move like the cats, but may carry their tail differently (tail.fix) or wag it.
const WAG = { sit: t => smooth(Math.sin(t * .9) * 2), dance: () => 1, armsUp: () => 1, petted: () => 1, paw: () => .5, move: (t, c) => .25 + .3 * (c.purrK || 0) };
for (const n in POSES) {
  const cat = POSES[n]; POSES[n] = (t, c) => {
    if (K.poses) return K.poses[n](t, c); const o = cat(t, c), x = n !== 'sleep' && K.tail.fix;
    if (x) { [o.tb, o.tc, o.tq] = x; o.ty *= x[3]; o.tw *= x[4]; } if (K.wag && WAG[n]) o.ty += K.wag * Math.sin(t * 13) * WAG[n](t, c); if (K.adjust && K.adjust[n]) K.adjust[n](o, t, c); return o;
  };
}

const FEET = ['fl', 'fr', 'hl', 'hr'], STEP = [.0, .16, .30, .42];
// k runs 0..1 in time. Paws that stay on the ground step across one by one; everything else eases together.
function addPurr(p, t, k) { p.happy = Math.max(p.happy, k); p.hr += .13 * Math.sin(t * 5) * k; p.hp += .08 * k; p.tw += .16 * Math.sin(t * 9) * k; return p; }
// k = how far the body has got, kt = how far the tail has got (it is slower, so it swings instead of whipping round)
function mixPose(a, b, k, kt = k) {
  const o = {}, e = smooth(k), et = smooth(kt);
  for (const n in STAND) o[n] = lerp(a[n], b[n], TAIL.includes(n) ? et : e);
  FEET.forEach((n, i) => {
    const f = n + 'f', u = n + 'u', s = n + 's'; if (a[u] > .12 || b[u] > .12) return;
    const q = clamp((k - STEP[i]) / .56, 0, 1), m = smooth(q), d = Math.hypot(b[f] - a[f], b[s] - a[s]);
    o[f] = lerp(a[f], b[f], m); o[s] = lerp(a[s], b[s], m); o[u] = lerp(a[u], b[u], m) + Math.sin(Math.PI * q) * Math.min(.20, d * .45);
  });
  return o;
}

/* ---------- 3D helpers ---------- */
function frame(y, p, r) {
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  const u0 = [-cy * sp, cp, -sy * sp], s0 = [-sy, 0, cy];
  return {
    f: [cy * cp, sp, sy * cp],
    u: [u0[0] * cr + s0[0] * sr, u0[1] * cr, u0[2] * cr + s0[2] * sr],
    s: [s0[0] * cr - u0[0] * sr, -u0[1] * sr, s0[2] * cr - u0[2] * sr]
  };
}
const toCam = v => v[1] * SP + v[2] * CP;                         // + means nearer the viewer
const at = (c, F, a, b, d) => [c[0] + F.f[0] * a + F.u[0] * b + F.s[0] * d, c[1] + F.f[1] * a + F.u[1] * b + F.s[1] * d, c[2] + F.f[2] * a + F.u[2] * b + F.s[2] * d];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const curve = (a, m, b, t) => { const i = 1 - t; return [0, 1, 2].map(k => i * i * a[k] + 2 * i * t * m[k] + t * t * b[k]); };

/* ---------- 2D shapes ---------- */
function capsule(g, a, b, grow) {
  let ar = a.r + grow, br = b.r + grow; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  g.beginPath();
  if (d <= Math.abs(ar - br) + .01) { const m = ar > br ? a : b; g.arc(m.x, m.y, Math.max(ar, br), 0, TAU); g.fill(); return; }
  const an = Math.atan2(dy, dx), q = Math.acos(clamp((ar - br) / d, -1, 1));
  g.arc(a.x, a.y, ar, an + q, an - q + TAU); g.arc(b.x, b.y, br, an - q, an + q); g.closePath(); g.fill();
}

let LAYERS = {};
function layer(name, w, h) {
  const key = name + w; let c = LAYERS[key];
  if (!c) { if (Object.keys(LAYERS).length > 40) LAYERS = {}; c = LAYERS[key] = document.createElement('canvas'); c.width = w; c.height = h; c.g = c.getContext('2d'); }
  else { c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.clearRect(0, 0, w, h); }
  return c;
}

// Blur, then sharpen the edge again: separate shapes melt together and every inner corner becomes a curve.
const gooMade = {};
function goo(px) {
  const id = 'goo' + String(px).replace('.', '_');
  if (!gooMade[id]) {
    const d = document.createElement('div'), k = Math.max(4, px * 2.6); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = `<svg width="0" height="0"><filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${px}"/><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${k} ${(1 - k) / 2}"/></filter></svg>`;
    document.body.append(d); gooMade[id] = true;
  }
  return `url(#${id})`;
}
// a clean solid colour in the shape of a layer (the blur would leave tinted edges)
function tint(c, col) { const g = c.g; g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }

const TAIL_N = 27;
const newLag = h => new Float32Array(TAIL_N + 1).fill(h);
function stepLag(lag, heading, dt) {
  // Every tail joint chases the one before it, so turns ripple down the tail.
  const k = 1 - Math.exp(-dt * 70);
  lag[0] = heading;
  for (let i = 1; i <= TAIL_N; i++) lag[i] += angDiff(lag[i - 1], lag[i]) * k;
}

/* ---------- draw ---------- */
// How far a ball at depth d pokes out in front of another ball: 0 hidden, 1 fully in front.
// Shapes grow through this value instead of switching layers, so nothing pops while turning.
function exposure(p, q, R, bias) {
  const l = Math.hypot(p.x - q.x, p.y - q.y) / p.S, zq = q.z + (l < R ? Math.sqrt(R * R - l * l) : -(l - R) * 2.2);
  return smooth((p.z + p.wr + bias - zq) / .34 + .5);
}

function drawPanda(out, o) {
  if (!K.ear) { const own = K; setKind('cat'); try { return drawPanda(out, { ...o, pose: Object.assign({}, STAND, { eye: o.pose.eye }) }); } finally { K = own; COL = K.col; } }   // this simple drawing only knows animals with ears
  const p = o.pose, S = o.S, H = o.heading, lag = o.lag;
  const size = Math.ceil(S * 10), X = Math.floor(o.x - size / 2), Y = Math.floor(o.y - size * .60), ox = o.x - X, oy = o.y - Y;
  const off = layer('fill', size, size), g = off.g;
  const ch = Math.cos(H), sh = Math.sin(H);
  const L = (f, u, r) => [f * ch - r * sh, u + p.lift, f * sh + r * ch];
  const P = (w, r) => ({ x: ox + w[0] * S, y: oy + (-w[1] * CP + w[2] * SP) * S, r: (r || 0) * S, w, wr: r || 0, z: toCam(w), S });
  const thin = (q, e) => ({ x: q.x, y: q.y, r: q.r * e });
  const caps = [], ells = [], movers = [], bones = [], furCaps = [];
  const fur = pts => { for (let i = 1; i < pts.length; i++) furCaps.push([pts[i - 1], pts[i]]); };

  const mkEll = (c, F, rf, ru, rs) => {
    const c2 = P(c); let xx = 0, xy = 0, yy = 0;
    for (const [v, r] of [[F.f, rf], [F.u, ru], [F.s, rs]]) { const x = v[0] * r * S, y = (-v[1] * CP + v[2] * SP) * r * S; xx += x * x; xy += x * y; yy += y * y; }
    const a = Math.sqrt(xx), b = xy / a, d = Math.sqrt(Math.max(yy - b * b, 1e-6));
    let v = [toCam(F.f) / rf, toCam(F.u) / ru, toCam(F.s) / rs]; const n = Math.hypot(...v); v = v.map(q => q / n);
    return { c, F, R: [rf, ru, rs], x: c2.x, y: c2.y, a, b, d, v };
  };
  const fillEll = (g2, e, k) => { if (k === 0) return; k = k || 1; g2.save(); g2.transform(e.a * k, e.b * k, 0, e.d * k, e.x, e.y); g2.beginPath(); g2.arc(0, 0, 1, 0, TAU); g2.restore(); g2.fill(); };
  const chain = pts => { for (let i = 1; i < pts.length; i++) caps.push([pts[i - 1], pts[i]]); return pts; };
  const run = (pts, col, e) => {
    g.fillStyle = col;
    for (let i = 1; i < pts.length; i++) { const a = e ? e[i - 1] : 1, b = e ? e[i] : 1; if (a + b > .04) capsule(g, thin(pts[i - 1], a), thin(pts[i], b), 0); }
  };

  // Paint on the curved surface of an ellipsoid. Points are angles around a centre direction.
  const surf = (e, az, el, rot, pts) => {
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), cr = Math.cos(rot), sr = Math.sin(rot);
    let best = -1;
    const res = pts.map(([u0, v0]) => {
      const u = u0 * cr - v0 * sr, v = u0 * sr + v0 * cr, m = Math.hypot(u, v) || 1e-6, k = Math.sin(m) / m, c = Math.cos(m);
      let q = [ce * ca * c + (-sa * u - se * ca * v) * k, se * c + ce * v * k, ce * sa * c + (ca * u - se * sa * v) * k];
      const dot = q[0] * e.v[0] + q[1] * e.v[1] + q[2] * e.v[2]; if (dot > best) best = dot;
      if (dot < 0) { q = q.map((x, i) => x - dot * e.v[i]); const n = Math.hypot(...q) || 1; q = q.map(x => x / n); }
      return P(at(e.c, e.F, q[0] * e.R[0], q[1] * e.R[1], q[2] * e.R[2]));
    });
    res.vis = best; return res;
  };
  const oval = (a, b) => { const r = []; for (let i = 0; i < 26; i++) { const t = i / 26 * TAU; r.push([Math.cos(t) * a, Math.sin(t) * b]); } return r; };
  const trace = q => { g.beginPath(); q.forEach((k, i) => (i ? g.lineTo(k.x, k.y) : g.moveTo(k.x, k.y))); };
  const patch = (e, az, el, rot, pts, col) => { const q = surf(e, az, el, rot, pts); if (q.vis <= 0) return; g.fillStyle = col; trace(q); g.closePath(); g.fill(); };
  const line = (e, az, el, rot, pts, col, w, edge = .02) => {
    const k = smooth((surf(e, az, el, 0, [[0, 0]]).vis - edge) / .3); if (k <= 0) return;
    g.save(); g.globalAlpha *= k; g.strokeStyle = col; g.lineWidth = w * S; g.lineCap = g.lineJoin = 'round'; trace(surf(e, az, el, rot, pts)); g.stroke(); g.restore();
  };

  /* body */
  const hip = L(p.hf, p.hu, p.hs), chest = L(p.cf, p.cu, p.cs);
  const ctrl = L((p.hf + p.cf) / 2, (p.hu + p.cu) / 2 + p.arch * 2, (p.hs + p.cs) / 2);
  const headC = L(p.nf + K.tuckHead[0], Math.max(p.nu + K.tuckHead[1], K.head[1] + .03), p.ns), headP = P(headC), HR = K.hr;
  const df = p.cf - p.hf, du = p.cu - p.hu, dl = Math.hypot(df, du) || 1, vf = du / dl, vu = -df / dl; // belly direction
  const belly = [vf * ch, vu, vf * sh], bellyVis = toCam(belly);
  const body = [], under = [], neck = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, c = curve(hip, ctrl, chest, t), r = lerp(K.body[0], K.body[1], t) + .03 * Math.sin(Math.PI * t);
    body.push(P(c, r)); under.push(P([c[0] + belly[0] * .15, c[1] + belly[1] * .15, c[2] + belly[2] * .15], r * lerp(.82, K.belly, smooth(bellyVis * 1.5))));
  }
  for (let i = 0; i <= 5; i++) neck.push(P(mix3(chest, headC, i / 5), lerp(K.neck[0], K.neck[1], i / 5)));
  chain(body); if (K.peek) chain(under); chain(neck); fur(body); fur(neck);
  bones.push(['#ffc93c', [hip, curve(hip, ctrl, chest, .5), chest, headC]]);
  const bellyK = smooth(bellyVis / .4 + .1) * (K.peek ? 1 : smooth((Math.max(p.flu, p.fru) - 1.0) / .5));
  const drawBody = over => {
    const e = over && body.map(q => exposure(q, headP, HR, 0)), eu = over && under.map((q, i) => Math.min(e[i], exposure(q, headP, HR, 0)));
    if (over && Math.max(...e) < .02) return;
    if (K.peek && bellyK < 1 && !over) run(under, COL.belly);
    run(body, COL.fur, e); if (!over) run(neck, COL.fur);
    if (COL.mark) for (const [t, span] of [[.12, .80], [.36, .92], [.60, .80]]) {
      const vis = over ? e[Math.round(t * 10)] : 1; if (vis < .05) continue;
      const c = curve(hip, ctrl, chest, t), r = lerp(K.body[0], K.body[1], t) + .03 * Math.sin(Math.PI * t), q = [];
      for (let i = -8; i <= 8; i++) { const a = i / 8 * span, u = Math.cos(a), v = Math.sin(a), n = [-belly[0] * u - sh * v, -belly[1] * u, -belly[2] * u + ch * v]; q.push([P([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r]), smooth(toCam(n) / .35), 1 - Math.abs(i / 8)]); }
      g.strokeStyle = COL.mark; g.lineCap = 'round';
      for (let i = 1; i < q.length; i++) { const w = Math.min(q[i - 1][1], q[i][1]) * (.35 + .65 * smooth((q[i - 1][2] + q[i][2]) * 1.2)) * vis; if (w < .05) continue; g.lineWidth = S * .085 * w; g.beginPath(); g.moveTo(q[i - 1][0].x, q[i - 1][0].y); g.lineTo(q[i][0].x, q[i][0].y); g.stroke(); }
    }
    if (bellyK > 0) { const n = K.peek ? 11 : 8; g.globalAlpha = bellyK; run(under.slice(0, n), COL.belly, eu && eu.slice(0, n)); g.globalAlpha = 1; }
  };
  // exposure of one ball against the whole trunk, and against the head
  const overBody = (q, bias) => { let e = 1; for (let i = 0; i < 11; i += 2) e = Math.min(e, exposure(q, body[i], body[i].wr, bias)); return e; };
  const overHead = (q, bias) => exposure(q, headP, HR, bias);

  /* legs */
  const HF = frame(H, 0, 0);
  const hide = K.peek ? 0 : smooth(p.tuck * 1.6 - .3);
  if (hide > .05) { const f = [P(L(-.62, .26, .30), .36 * hide), P(L(-.38, .26, .52), .36 * hide), P(L(-.10, .28, .50), .40 * hide), P(L(.28, .28, .60), .40 * hide), P(L(.52, .24, .78), .30 * hide)]; chain(f); fur(f); } // closes the curl of a sleeping cat
  // A paw that slips behind the body, the head or another leg fades into the fur, so no odd scraps of it peek out.
  const legBalls = [];
  const covered = (q, own) => {
    let m = 0; const test = b => { const d = Math.hypot(q.x - b.x, q.y - b.y) / S; m = Math.max(m, smooth((b.wr - d + .14) / .16) * smooth((b.z - q.z) / .12)); };
    body.forEach(test); legBalls.forEach(l => { if (l !== own) l.forEach(test); }); test({ x: headP.x, y: headP.y, z: headP.z, wr: HR }); return m;
  };
  const leg = (front, side, ff, fu, fs) => {
    const j0 = front ? L(p.cf + vf * .10 + .02, p.cu + vu * .14, p.cs + side * .27) : L(p.hf + vf * .10, p.hu + vu * .14, p.hs + side * .29);
    const lift = smooth((fu - .30) / .45), foot = L(ff, fu + .17, fs); foot[1] = Math.max(foot[1], .17);
    const m = mix3(j0, foot, .5), dist = Math.hypot(foot[0] - j0[0], foot[1] - j0[1], foot[2] - j0[2]);
    const bend = Math.sqrt(Math.max(.0004, .1444 - dist * dist / 4)) * 1.3 * (front ? -1 : 1);
    const c = [m[0] + ch * bend + (-sh) * side * lift * .10, m[1] - lift * .10, m[2] + sh * bend + ch * side * lift * .10];
    const pts = []; for (let i = 0; i <= 8; i++) pts.push(P(curve(j0, c, foot, i / 8), lerp(K.leg[0], K.leg[1], i / 8)));
    legBalls.push(pts); chain(pts); fur(pts.slice(0, Math.max(2, Math.round(9 - K.sock))));
    const fe = mkEll([foot[0] + ch * .05 * (1 - lift), foot[1], foot[2] + sh * .05 * (1 - lift)], HF, lerp(K.paw[0], K.paw[2], lift), lerp(K.paw[1], K.paw[2] * 1.04, lift), K.paw[2]); ells.push(fe);
    const fp = P(fe.c, .20), tone = h => blend(COL.dark, COL.darkFar, smooth(-side * CP * ch * 1.2 + .1) * (1 - lift), h), gone = front || K.peek ? hide : Math.max(hide, smooth(p.tuckBack)), furCol = blend(COL.fur, COL.furDeep, K.farTint * smooth(-side * CP * ch * 1.2 + .1) * (1 - lift)); // far side a touch darker
    bones.push([side < 0 ? '#ff6b81' : '#4db5ff', [j0, curve(j0, c, foot, .5), foot]]);
    movers.push({
      leg: true, d: toCam(j0) * .3 + toCam(foot) * .7, draw(ex, only) {
        let k = 1, len = 8;
        if (ex) {
          k = smooth((ex(fp, .10) - .42) / .20); if (k < .05) return;
          // total uncovered length, measured from the paw, so the top edge always slides and never jumps
          const v = pts.map(q => smooth((ex(q, .14) - .25) / .5)); len = 0; for (let i = 8; i > 0; i--) len += (v[i] + v[i - 1]) / 2;
        }
        const cut = n => { const r = [pts[8]]; for (let i = 7; i >= 0 && n > 0; i--, n--) r.push(n >= 1 ? pts[i] : P(mix3(pts[i + 1].w, pts[i].w, n), lerp(pts[i + 1].wr, pts[i].wr, n))); return r; };
        const part = q => run(q, g.fillStyle, k < 1 ? q.map(() => k) : null);
        if (only !== 'paw') { g.fillStyle = furCol; part(cut(len)); } if (only === 'fur') return;
        g.fillStyle = tone(K.peek ? gone : Math.max(gone, covered(fp, pts))); part(cut(Math.min(len, K.sock))); fillEll(g, fe, k);
        const pad = smooth((lift - .6) / .4) * smooth(toCam(HF.f) / .5) * (k > .9 ? 1 : 0);
        if (pad > 0) {
          g.globalAlpha = pad; patch(fe, 0, -.10, 0, oval(.46, .36), COL.pad);
          for (const a of [-.62, 0, .62]) patch(fe, a, .72 - Math.abs(a) * .22, 0, oval(.19, .20), COL.pad);
          g.globalAlpha = 1;
        }
      }
    });
  };
  leg(true, -1, p.flf, p.flu, p.fls); leg(true, 1, p.frf, p.fru, p.frs);
  leg(false, -1, p.hlf, p.hlu, p.hls); leg(false, 1, p.hrf, p.hru, p.hrs);

  /* tail */
  let tp = L(p.hf - .30 - .1 * vf, p.hu + .10 - .16 * vf, p.hs);
  const tail = [];
  for (let i = 0; i <= TAIL_N; i++) {
    const t = i / TAIL_N, r = K.tail.r(t), TAIL_L = K.tail.len;
    const floor = r * .9; if (tp[1] < floor) tp = [tp[0], floor, tp[2]];
    tail.push(P(tp, r));
    const y = lag[i] + Math.PI + p.ty + p.tw * t, q = p.tb + p.tc * t + p.tq * t * t;
    tp = [tp[0] + Math.cos(y) * Math.cos(q) * TAIL_L, tp[1] + Math.sin(q) * TAIL_L, tp[2] + Math.sin(y) * Math.cos(q) * TAIL_L];
  }
  chain(tail); fur(K.tail.tip < 8 ? tail.slice(0, K.tail.tip * 3 + 1) : tail.slice(0, 4));
  bones.push(['#b48cff', tail.filter((_, i) => i % 3 === 0).map(q => q.w)]);
  // A ring seen in 3D is an ellipse; its visible half makes the stripes wrap round the tail.
  const tilt0 = tail.map((_, i) => { const m = tail[Math.max(0, i - 2)], n = tail[Math.min(TAIL_N, i + 2)], v = [0, 1, 2].map(z => n.w[z] - m.w[z]); return clamp(toCam(v) / (Math.hypot(...v) || 1), -.62, .62); });
  const tilt = tilt0.map((_, i) => { let t = 0, c = 0; for (let k = -5; k <= 5; k++) if (tilt0[i + k] != null) { t += tilt0[i + k]; c++; } return t / c; });
  const ring = (i, part) => {
    const r = tail[i].r;
    const m = tail[Math.max(0, i - 2)], n = tail[Math.min(TAIL_N, i + 2)], span = Math.hypot(n.x - m.x, n.y - m.y) * 1.1, kz = clamp(tilt[i], -span / r, span / r);
    const dx = n.x - m.x, dy = n.y - m.y, d2 = Math.hypot(dx, dy) || 1, ax = dx / d2, ay = dy / d2, q = [];
    for (let z = 0; z <= 10; z++) { const u = Math.cos(Math.PI * z / 10) * part, c = u * r, e = -kz * Math.sqrt(Math.max(0, 1 - u * u)) * r; q.push({ x: tail[i].x - ay * c + ax * e, y: tail[i].y + ax * c + ay * e }); }
    return q;
  };
  const bandOrder = [0];
  for (let b = 1; b < 9; b++) { const i = b * 3; bandOrder.splice(bandOrder.indexOf(b - 1) + (tail[i + 1].z > tail[i - 1].z ? 1 : 0), 0, b); }
  movers.push({
    d: tail[6].z - .1, draw(ex) {
      const e = tail.map(q => (ex ? ex(q) : 1));
      for (const b of bandOrder) {
        const i = b * 3; if (e[i] + e[i + 1] + e[i + 2] + e[i + 3] < .08) continue;
        const R = [0, 1, 2, 3].map(k => ring(i + k, e[i + k]));
        g.fillStyle = b >= K.tail.tip ? blend(COL.dark, COL.dark, .5, hide) : K.tail.tip < 8 || b === 0 ? COL.fur : b % 2 ? COL.tan : COL.furDeep;
        trace([...R[0].slice().reverse(), R[1][0], R[2][0], ...R[3], R[2][10], R[1][10]]); g.closePath(); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.stroke();
        if (b === 8) { // round tip; when it points away only the outer half shows
          const t1 = tail[27], t0 = tail[25], an = Math.atan2(t1.y - t0.y, t1.x - t0.x), away = tilt[26] < 0;
          g.beginPath(); g.arc(t1.x, t1.y, t1.r * e[27], away ? an - Math.PI / 2 : 0, away ? an + Math.PI / 2 : TAU); g.fill();
        }
      }
      if (ex && K.tail.tip < 8) {
        const on = tail.map((q, i) => {
          let n = smooth((HR - .12 - Math.hypot(q.x - headP.x, q.y - headP.y) / S) / .2);
          for (const b of body) n = Math.max(n, smooth((b.wr - .06 - Math.hypot(q.x - b.x, q.y - b.y) / S) / .2));
          return n * smooth((e[i] - .5) / .4) * smooth((i - 4) / 7);
        });
        const nrm = tail.map((_, i) => { const a = tail[Math.max(0, i - 1)], b = tail[Math.min(TAIL_N, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [-(b.y - a.y) / l, (b.x - a.x) / l]; });
        g.save(); g.strokeStyle = COL.furDeep; g.lineWidth = S * .035; g.lineCap = 'butt';
        for (const sd of [-1, 1]) for (let i = 5; i <= TAIL_N; i++) {
          const k = (on[i - 1] + on[i]) / 2; if (k < .04) continue; const a = tail[i - 1], b = tail[i], u = nrm[i - 1], v = nrm[i];
          g.globalAlpha = k * .7; g.beginPath(); g.moveTo(a.x + u[0] * a.r * sd, a.y + u[1] * a.r * sd); g.lineTo(b.x + v[0] * b.r * sd, b.y + v[1] * b.r * sd); g.stroke();
        }
        g.restore();
      }
    }
  });

  /* head */
  const N = frame(H + p.hy, p.hp, p.hr), front = toCam(N.f);
  const mz = K.muzzle, ns = K.nose, head = mkEll(headC, N, K.head[0], K.head[1], K.head[2]), muzzle = mkEll(at(headC, N, mz[0], mz[1], 0), N, mz[2], mz[3], mz[4]), nose = mkEll(at(headC, N, ns[0], ns[1], 0), N, ns[2], ns[3], ns[4]);
  ells.push(head); if (!K.flat) ells.push(muzzle);
  const ears = [-1, 1].map(sd => {
    const e = p.ear, E = K.ear, b = at(headC, N, E.b[0], E.b[1] - .06 * e, sd * E.b[2]), tip = at(headC, N, E.t[0] - .12 * e, E.t[1] - .34 * e, sd * (E.t[2] + .20 * e));
    const root = mix3(b, headC, .42), pts = [P(root, E.r[0]), P(mix3(root, b, .6), E.r[1]), P(b, E.r[2]), P(mix3(b, tip, .5), E.r[3]), P(tip, E.r[4])]; chain(pts); fur(pts);
    bones.push(['#3ecf8e', [headC, b, tip]]);
    return { sd, b, tip, pts, open: smooth((front - .12) / .35), rel: smooth((toCam(b) - headP.z - .10) / .50) };
  });
  const norm3 = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  // t0..t1: how far up the ear, wide: half its width as an angle round the ear, room: 0..1 when the body is in the way
  const lining = (e, t0, t1, wide, col, room) => {
    const up = norm3([0, 1, 2].map(i => e.tip[i] - e.b[i])), f0 = [0, 1, 2].map(i => N.f[i] * .94 + N.s[i] * e.sd * .30), d = dot3(f0, up), n = norm3(f0.map((q, i) => q - up[i] * d)), w = cross3(up, n);
    const see = Math.atan2(toCam(w), toCam(n)), R = K.ear.r, rad = t => (t < .5 ? lerp(R[2], R[3], t * 2) : lerp(R[3], R[4], t * 2 - 1));
    const ROWS = 14, at0 = i => lerp(t0, t1, i / ROWS); let open = 0;
    for (let i = 0; i <= ROWS; i++) open += exposure(P(mix3(e.b, e.tip, at0(i)), rad(at0(i))), headP, HR, .30) / (ROWS + 1);
    const lo = lerp(t1, t0, clamp(open * 1.15, 0, 1) * room), L1 = [], L2 = []; if (t1 - lo < .04) return;
    for (let i = 0; i <= ROWS; i++) {
      const u = i / ROWS, t = lerp(lo, t1, u), c = mix3(e.b, e.tip, t), r = rad(t), h = wide * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u < .22 ? (.22 - u) / .22 : (u - .22) / .78), u < .22 ? 2 : 1.35)));
      const p1 = Math.max(-h, see - Math.PI / 2), p2 = Math.min(h, see + Math.PI / 2); if (p1 >= p2) continue;
      const on = q => P([0, 1, 2].map(j => c[j] + r * (n[j] * Math.cos(q) + w[j] * Math.sin(q)))); L1.push(on(p1)); L2.push(on(p2));
    }
    if (L1.length < 3) return; g.fillStyle = col; trace([...L1, ...L2.reverse()]); g.closePath(); g.fill();
  };
  const drawEar = (e, over, k = 1) => {
    if (!over) { run(e.pts, COL.fur); return; }
    if (e.rel * k > .02) { // a soft crease shows where the near ear sits on the head
      const lo = e.pts[2], mid = e.pts[3], hi = e.pts[4], an = Math.atan2(hi.y - lo.y, hi.x - lo.x), nx = -Math.sin(an), ny = Math.cos(an), side = (q, k, m) => [q.x + nx * q.r * k * m, q.y + ny * q.r * k * m];
      const at2 = (p0, p1, t) => [lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t)], top = [hi.x, hi.y];
      g.save(); g.save(); g.transform(head.a, head.b, 0, head.d, head.x, head.y); g.beginPath(); g.arc(0, 0, .95, 0, TAU); g.restore(); g.clip();
      g.globalAlpha = K.ear.line * e.rel * k * (1 - e.open); g.strokeStyle = COL.mark || COL.furDeep; g.lineWidth = S * .05; g.lineCap = 'round';
      for (const sd of [-1, 1]) { const q0 = side(lo, sd, .78), q1 = side(mid, sd, .92), q2 = at2(q1, top, .72); g.beginPath(); g.moveTo(...q0); g.quadraticCurveTo(...q1, ...q2); g.stroke(); }
      g.restore();
    }
    lining(e, .16, .88, 1.00, COL.cream, k); lining(e, .22, .70, .62, COL.tan, k);
  };
  const drawMuzzle = k => {
    if (k < .02) return;
    g.fillStyle = COL.cream; fillEll(g, muzzle, k); if (k < .5) return;
    g.save(); g.globalAlpha = smooth((k - .5) * 2);
    const m = p.mouth, open = smooth((m - .02) / .10);
    if (open < 1) { const w = []; for (let i = 0; i <= 16; i++) { const x = -1 + i / 8; w.push([x * .46, -.15 * Math.abs(Math.sin(x * Math.PI)) + .02]); } line(muzzle, 0, -.16, 0, w, COL.eye, .036 * (1 - open)); }
    if (open > 0) { patch(muzzle, 0, -.20 - .10 * m, 0, oval((.24 + .10 * m) * open, (.08 + .30 * m) * open), COL.mouth); if (m > .2) patch(muzzle, 0, -.27 - .26 * m, 0, oval(.19 * smooth((m - .2) * 5), .14 * m), COL.tongue); }
    g.restore();
  };
  const drawHead = () => {
    // soft shade where the head sits over the body
    const sa = K.shade * smooth((headP.z - body[5].z) / .5 + .3);
    if (sa > 0) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(70,16,0,${sa})`; g.translate(0, S * .11); fillEll(g, head); g.restore(); }
    const km = smooth((front + .30) / .5);
    ears.forEach(e => drawEar(e, false));
    if (!K.flat) { g.fillStyle = COL.nose; fillEll(g, nose); g.fillStyle = COL.cream; fillEll(g, muzzle); }
    g.fillStyle = COL.fur; fillEll(g, head);
    ears.forEach(e => drawEar(e, true));
    if (K === KINDS.panda) {
      for (const s of [-1, 1]) { patch(head, s * .98, -.22, s * -.25, oval(.36, .33), COL.cream); patch(head, s * .40, .44, s * -.35, oval(.19, .115), COL.cream); }
      patch(head, 0, -.52, 0, oval(.44, .26), COL.cream);
    } else { // a plain face: eyes and soft marks on the brow
      // No nose or mouth at rest. A small mouth opens only for a yawn, a stretch or a fright.
      const m = p.mouth, open = smooth((m - .40) / .25);
      if (open > 0) { patch(head, 0, -.36 - .03 * m, 0, oval((.07 + .045 * m) * open, (.03 + .10 * m) * open), COL.mouth); patch(head, 0, -.40 - .07 * m, 0, oval(.066 * open, .046 * m * open), COL.tongue); }
      for (const x of [-.17, 0, .17]) line(head, x, .62 - Math.abs(x) * .5, 0, [[0, -.10], [0, .10 - Math.abs(x) * .25]], COL.mark, .060, .40);
    }
    if (!K.flat) { drawMuzzle(km); g.fillStyle = COL.nose; const kn = smooth((front + .12) / .3); if (kn > .02) fillEll(g, nose, kn); }
    for (const s of [-1, 1]) {
      if (p.dz > .5) { // swirls
        const q = []; for (let i = 0; i <= 26; i++) { const t = i / 26 * TAU * 2.1 + (o.t || 0) * 5 * s, r = .02 + .175 * i / 26; q.push([Math.cos(t) * r * s, Math.sin(t) * r]); }
        patch(head, s * K.eyes[0], K.eyes[1], 0, oval(.205, .215), COL.cream); line(head, s * K.eyes[0], K.eyes[1], 0, q, COL.eye, .038); continue;
      }
      const az = s * K.eyes[0], el = K.eyes[1], open = p.eye * (1 - smooth(p.happy * 2 - .5));
      if (open > .18) {
        if (COL.iris) { // thin pale ring round a big dark pupil: round from the front, narrower as the head turns
          patch(head, az, el, 0, oval(K.eyes[2], K.eyes[3] * open), COL.iris);
          patch(head, az + (p.gx || 0) * .028, el + (p.gy || 0) * .028 * open, 0, oval(K.eyes[2] * K.pupil, K.eyes[3] * K.pupil * open), COL.eye);
          continue;
        }
        patch(head, az, el, 0, oval(K.eyes[2], K.eyes[3] * open), COL.eye);
        const gl = smooth((open - .35) / .4);
        if (gl > 0) { patch(head, az - .05, el + .085 * open, 0, oval(.060 * gl, .066 * gl), '#fff'); patch(head, az + .06, el - .085 * open, 0, oval(.028 * gl, .030 * gl), '#ffffffcc'); }
      } else {
        const dir = lerp(-1, 1, smooth(p.happy)), a = [];
        for (let i = 0; i <= 10; i++) { const x = -1 + i / 5; a.push([x * .165, dir * (.085 * (1 - x * x) - .03)]); }
        line(head, az, el - .02, 0, a, COL.lid || COL.eye, .055);
      }
    }
  };

  /* shadow: every shape dropped onto the ground, then blurred */
  const q = .25, sw = Math.ceil(size * q), sA = layer('shA', sw, sw), sB = layer('shB', sw, sw), a = sA.g;
  a.fillStyle = '#000';
  const drop = (w, r) => { a.beginPath(); a.ellipse((ox + (w[0] + w[1] * .42) * S) * q, (oy + (w[2] - w[1] * .10) * SP * S) * q, r * S * q, r * SP * S * q * 1.05, 0, 0, TAU); a.fill(); };
  for (const [m, n] of caps) { drop(m.w, m.wr * .95); drop(n.w, n.wr * .95); }
  for (const e of ells) drop(e.c, (e.R[0] + e.R[2]) / 2 * .92);
  sB.g.filter = `blur(${Math.max(1, S * .10 * q)}px)`; sB.g.drawImage(sA, 0, 0); sB.g.filter = 'none';
  out.save(); out.globalAlpha = o.shadow == null ? .22 : o.shadow; out.drawImage(sB, X, Y, size, size); out.restore();

  /* sticker outline, with the same soft joins */
  const soft = Math.round(S * .085 * 2) / 2, G = S * .085, ln = layer('line', size, size), l2 = layer('line2', size, size);
  ln.g.fillStyle = '#000';
  for (const [m, n] of caps) capsule(ln.g, m, n, G);
  for (const e of ells) fillEll(ln.g, mkEll(e.c, e.F, e.R[0] + .085, e.R[1] + .085, e.R[2] + .085));
  l2.g.filter = goo(soft); l2.g.drawImage(ln, 0, 0); l2.g.filter = 'none'; tint(l2, COL.outline); out.drawImage(l2, X, Y);
  /* all fur fused into one shape */
  const fz = layer('fuse', size, size); fz.g.fillStyle = '#000';
  for (const [m, n] of furCaps) capsule(fz.g, m, n, 0);
  fillEll(fz.g, head);
  g.filter = goo(soft); g.drawImage(fz, 0, 0); g.filter = 'none'; tint(off, COL.fur);

  /* Everything that can pass in front is drawn behind first, then again on top by as much as it pokes out. */
  movers.sort((m, n) => m.d - n.d);
  const all = ex => { if (K.peek) return movers.forEach(m => m.draw(ex)); movers.forEach(m => m.draw(ex, 'fur')); movers.forEach(m => m.leg && m.draw(ex, 'paw')); };
  all(null);
  drawBody(false);
  all((k, b) => overBody(k, b || 0));
  drawHead();
  drawBody(true);
  for (const e of ears) { const q = e.pts[3], k = overBody(P(q.w, .25), .22); if (k < 1 || Math.hypot(q.x - body[5].x, q.y - body[5].y) < S * 1.4) drawEar(e, true, k); }
  all((k, b) => Math.min(overBody(k, b || 0), overHead(k, b > .2 ? b : -.10)));
  out.drawImage(off, X, Y);

  if (o.bones) {
    out.save(); out.translate(X, Y); out.lineCap = 'round';
    for (const [col, js] of bones) {
      const s2 = js.map(w => P(w)); out.strokeStyle = col; out.lineWidth = S * .045;
      out.beginPath(); s2.forEach((k, i) => (i ? out.lineTo(k.x, k.y) : out.moveTo(k.x, k.y))); out.stroke();
      out.fillStyle = '#fff'; s2.forEach(k => { out.beginPath(); out.arc(k.x, k.y, S * .045, 0, TAU); out.fill(); out.lineWidth = S * .02; out.stroke(); });
    }
    out.restore();
  }
  const tip = q => [X + q.x, Y + q.y], fz2 = [-1, 1].map(k => tip(P(L(k < 0 ? p.flf : p.frf, .08, k < 0 ? p.fls : p.frs))));
  return { headX: X + headP.x, headY: Y + headP.y, headR: S, paws: fz2 };
}

window.Rig = { core: { frame, at, mix3, curve, layer, footCycle, TAIL_N, get K() { return K; } }, setKind, addKind, fillMenu, tune, TUNES, NAMES, get kind() { return Object.keys(KINDS).find(n => KINDS[n] === K); }, get shape() { const n = Rig.kind; return n === 'panda' || ADDED.has(n) ? n : 'cat'; }, get COL() { return COL; }, TAU, clamp, lerp, smooth, angDiff, SP, CP, STAND, POSES, addPurr, mixPose, strideOf, dutyOf, liftOf, gaitOffsets, newLag, stepLag, drawPanda };
})();
