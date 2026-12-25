/* The penguin: its body, colours and moves. It waddles upright and drops onto its belly to slide when it is in a hurry.
   Same joints as the cats, used differently: front legs (fl, fr) are flippers, hind legs (hl, hr) are the feet.
   tuckBack turns the feet: 0 flat on the ground, 1 pointing backwards. */
(() => {
'use strict';
const { TAU, clamp, lerp, smooth, STAND } = Rig, { footCycle } = Rig.core;

const UP = { // standing
  hf: 0, hu: .53, hs: 0, cf: .03, cu: .94, cs: 0, arch: 0, nf: .07, nu: 1.47, ns: 0, hy: 0, hp: .05, hr: 0,
  flf: -.05, flu: .42, fls: -.66, frf: -.05, fru: .42, frs: .66, hlf: .10, hlu: 0, hls: -.21, hrf: .10, hru: 0, hrs: .21, tb: -.45, tc: .2, tq: 0
};
const DOWN = { // flat on the belly
  hf: -.34, hu: .53, cf: .24, cu: .49, nf: .62, nu: .82, hp: .04,
  flf: -.22, flu: .30, fls: -.78, frf: -.22, fru: .30, frs: .78, hlf: -.86, hlu: .20, hls: -.17, hrf: -.86, hru: .20, hrs: .17, tb: .25, tc: 0, tuckBack: 1
};
const mk = o => Object.assign({}, STAND, UP, o), flat = o => mk(Object.assign({}, DOWN, o));
const between = (a, b, k) => { const o = {}; for (const n in STAND) o[n] = lerp(a[n], b[n], k); return o; };
const stride = r => lerp(.62, 1.5, Math.min(r, 1)), duty = r => lerp(.62, .5, Math.min(r, 1)), lift = r => lerp(.13, .18, Math.min(r, 1));

const poses = {
  move(t, c) {
    const a = c.amp, r = Math.min(c.run, 1), ph = c.phase, w = TAU * ph, slide = smooth(c.slide == null ? (c.run - .85) / .55 : c.slide), travel = stride(r) * duty(r) * a, lean = -Math.sin(w) * a / (1 + .3 * Math.max(0, (c.sp || 0) - 2.5));   // the faster the steps, the less it rocks
    const breath = Math.sin(t * 2.2) * .012 * (1 - a), bob = .035 * a * Math.cos(2 * w), L = footCycle(ph, travel, duty(r), lift(r) * a), R = footCycle(ph + .5, travel, duty(r), lift(r) * a);
    // waddle: the whole body rocks over whichever foot is on the ground
    const walk = mk({
      hu: UP.hu + bob, cu: UP.cu + bob + breath, nu: UP.nu + bob + breath * 1.6, hs: .05 * lean, cs: .11 * lean, ns: .19 * lean, hr: .15 * lean, cf: UP.cf + .06 * a * r, nf: UP.nf + .13 * a * r,
      flu: .42 + .14 * a + .06 * lean, fls: -.66 - .13 * a + .06 * lean, fru: .42 + .14 * a - .06 * lean, frs: .66 + .13 * a + .06 * lean, flf: -.05 - .12 * a * r, frf: -.05 - .12 * a * r,
      hlf: UP.hlf + L[0], hlu: L[1], hrf: UP.hrf + R[0], hru: R[1], ty: .25 * lean + .06 * (1 - a) * Math.sin(t * 1.3)
    });
    if (c.local) [['hl', 2], ['hr', 3]].forEach(([k, i]) => { walk[k + 'f'] = c.local[i][0]; walk[k + 'u'] = c.local[i][1]; walk[k + 's'] = c.local[i][2]; });
    if (slide <= 0) return walk;
    const s = Math.sin(w), glide = flat({ hu: DOWN.hu + .02 * Math.sin(2 * w), nu: DOWN.nu + .03 * Math.sin(2 * w + 1), hr: .05 * s, hlu: .20 + .08 * s, hru: .20 - .08 * s, flf: -.22 + .16 * s, frf: -.22 + .16 * s, flu: .30 + .06 * Math.cos(w), fru: .30 + .06 * Math.cos(w), ty: .12 * s });
    return between(walk, glide, slide);
  },
  sit(t) {
    const b = Math.sin(t * 2) * .014;
    return mk({ hu: .51, cu: .87 + b, nu: 1.39 + b * 1.7, nf: .09, hp: .08, hlf: .26, hls: -.25, hrf: .26, hrs: .25, flu: .36 + b, fru: .36 + b, fls: -.66 - b, frs: .66 + b, ty: .10 * Math.sin(t * 1.1) });
  },
  sleep(t) {
    const b = Math.sin(t * 1.15) * .020;
    return flat({ hu: .53 + b, cu: .48 + b, nf: .60, nu: .60 + b * .6, ns: .06, hy: .30, hp: -.06, hr: .10, flf: .06, flu: .16, fls: -.84, frf: .06, fru: .16, frs: .84, hlu: .13, hru: .13, eye: 0, ty: .06 * Math.sin(t * .8) });
  },
  // c.side: -1 left flipper, 1 right flipper, 0 both. Lift it high, slap down in front, ease back.
  paw(t, c) {
    const wind = smooth(t / .16) * (1 - smooth((t - .15) / .12)), hit = smooth((t - .15) / .12) * (1 - smooth((t - .36) / .24)), both = c.side === 0, turn = both ? 0 : c.side;
    const o = mk({ hu: UP.hu - .02 * hit, cu: UP.cu + .05 * wind - .10 * hit, cf: UP.cf - .06 * wind + .12 * hit, nu: UP.nu + .06 * wind - .16 * hit, nf: UP.nf - .09 * wind + .22 * hit, hp: .05 + .10 * wind - .08 * hit, cs: -turn * .05 * wind, hr: turn * (-.12 * wind + .08 * hit) });
    for (const [k, sd] of [['fl', -1], ['fr', 1]]) if (both || c.side === sd) { o[k + 'f'] = UP.flf + .02 * wind + .92 * hit; o[k + 'u'] = UP.flu + 1.16 * wind + .16 * hit; o[k + 's'] = sd * (.66 + .26 * wind - .36 * hit); }
    return o;
  },
  spin(t) {
    const k = smooth(t / .2), w = Math.sin(t * 13);
    return mk({ hs: -.05 * w * k, cs: .03 * w * k, ns: .10 * w * k, hr: .20 * w * k, flu: lerp(.42, 1.06, k), fls: lerp(-.66, -1.02, k), fru: lerp(.42, 1.06, k), frs: lerp(.66, 1.02, k), dz: smooth((t - .3) / .2), mouth: .35 * k });
  },
  flop(t) {
    const s = Math.sin(t * 2.7);
    return flat({ nu: .72 + .015 * s, ns: .05 * s, hr: .12 * s, flf: .10, flu: .16, fls: -.88, frf: .10, fru: .16, frs: .88, hlu: .14, hru: .14, hls: -.26, hrs: .26, dz: 1, mouth: .5 });
  },
  yawn(t) {
    const k = smooth(t / .55) * (1 - smooth((t - 1.15) / .5)), s = poses.sit(t);
    return Object.assign(s, { hp: .08 + .30 * k, nu: s.nu + .06 * k, nf: s.nf - .06 * k, mouth: .95 * k, eye: 1 - k, fls: s.fls - .16 * k, frs: s.frs + .16 * k, flu: s.flu + .22 * k, fru: s.fru + .22 * k, hr: .05 * k });
  },
  armsUp(t) {
    const H = .40, hop = t < H ? Math.sin(Math.PI * t / H) * .42 : 0, land = t > H ? Math.exp(-(t - H) * 9) * Math.sin((t - H) * 20) * .10 : 0, w = Math.sin(t * 22) * .10 * Math.exp(-t * .8);
    return mk({ cu: UP.cu + .06 - land, nu: UP.nu + .10 - land * 1.4, hp: .14, flf: 0, flu: 1.52 + w, fls: -.92, frf: 0, fru: 1.52 + w, frs: .92, mouth: .75, lift: hop });
  },
  dance(t, c) {
    const w = Math.PI * c.beat, s = Math.sin(w), e = lerp(.7, 1.1, c.energy), bob = Math.abs(Math.cos(w)) * .10 * e, la = smooth(.5 + s * .7), ra = smooth(.5 - s * .7);
    return mk({
      hu: UP.hu + bob * .5, cu: UP.cu + bob, nu: UP.nu + bob * 1.15, hs: -.09 * s * e, cs: .08 * s * e, ns: .17 * s * e, hr: .20 * s * e, hp: .10,
      flf: .04, flu: lerp(.50, 1.48, la), fls: lerp(-.82, -.92, la), frf: .04, fru: lerp(.50, 1.48, ra), frs: lerp(.82, .92, ra), hlu: .13 * clamp(s, 0, 1), hru: .13 * clamp(-s, 0, 1), ty: .4 * s, happy: 1, mouth: .3
    });
  },
  stretch(t) {
    const k = smooth(t / .5) * (1 - smooth((t - 1.3) / .45)), w = Math.sin(t * 24) * .04 * k;
    return mk({ hu: UP.hu + .03 * k, cu: UP.cu + .12 * k, cf: UP.cf + .05 * k, nu: UP.nu + .19 * k, hp: .05 + .22 * k, flf: lerp(-.05, -.55, k), flu: lerp(.42, 1.0, k) + w, fls: lerp(-.66, -.80, k), frf: lerp(-.05, -.55, k), fru: lerp(.42, 1.0, k) + w, frs: lerp(.66, .80, k), eye: 1 - k, mouth: .6 * k });
  },
  petted(t) { const s = poses.sit(t); return Object.assign(s, { hr: .15 * Math.sin(t * 3.1), ns: .06 * Math.sin(t * 3.1), hp: .18, happy: 1 }); }
};

Rig.addKind('penguin', 'Penguin', {
  col: { outline: '#fffaf0', fur: '#39455e', furDeep: '#2b3449', mark: '#4d5b78', dark: '#f0a24a', darkFar: '#d98c38', belly: '#f7f8fb', cream: '#f7f8fb', tan: '#f5ab4f', eye: '#1d212c', mouth: '#a8484c', tongue: '#f59a98', pad: '#f0a24a', nose: '#d9822f' },
  bird: true, group: 'Birds', flat: false, peek: true, rise: 0, body: [.50, .43], neck: [.40, .46], head: [.57, .54, .60], hr: .57, tuckHead: [0, 0], ear: null, tummy: [.66, 1.24, .47],
  leg: [.13, .085], paw: [.24, .085, .13], sock: 1, sockR: 0, muzzle: [.55, -.10, .20, .075, .155], nose: [.52, -.150, .165, .050, .125], eyes: [.43, .07, .165, .200], pupil: .8, shade: 0, farTint: 0, belly: .7,
  tail: { r: t => lerp(.16, .05, t), len: .011, stand: [UP.tb, UP.tc, 0], walk: [0, 0, 0], bend: 0, tip: 20, sleep: [0, 0] },
  look: { marks: [[-.40, -.02, .42, .50], [.40, -.02, .42, .50], [0, -.34, .40, .30]] },   // a white face with a dark peak between the eyes
  poses, stride, duty, liftFoot: lift, offsets: [0, .5, 0, .5], home: [[UP.hlf, UP.hls], [UP.hrf, UP.hrs], [UP.hlf, UP.hls], [UP.hrf, UP.hrs]], reach: .92,
  dive: { above: 1.1, below: .5, time: .36 }                            // slides above this pace, gets up again below that one
});
})();
