/* The chicken and the duck: their bodies, colours and moves. They strut or waddle, peck instead of swiping, and flap when they are in a hurry.
   Like the penguin, front legs (fl, fr) are wings and hind legs (hl, hr) are the feet. */
(() => {
'use strict';
const { TAU, clamp, lerp, smooth, STAND } = Rig, { footCycle } = Rig.core;

const HEN = { // standing
  hf: -.20, hu: .73, hs: 0, cf: .15, cu: .79, cs: 0, arch: .02, nf: .33, nu: 1.40, ns: 0, hy: 0, hp: .04, hr: 0,
  flf: -.42, flu: .68, fls: -.55, frf: -.42, fru: .68, frs: .55, hlf: .02, hlu: 0, hls: -.18, hrf: .02, hru: 0, hrs: .18, tb: .95, tc: .35, tq: 0
};
const HEN_LOW = { hu: .47, cu: .50, nu: 1.06, hlf: .04, hls: -.16, hrf: .04, hrs: .16, flu: .44, fru: .44 };        // settled on the ground, feet tucked under
const feet = p => [[p.hlf, p.hls], [p.hrf, p.hrs], [p.hlf, p.hls], [p.hrf, p.hrs]];
const stride = r => lerp(.70, 3.0, Math.min(r / 2, 1)), duty = r => lerp(.60, .34, Math.min(r / 2, 1)), lift = r => lerp(.17, .26, Math.min(r / 2, 1));

// UP = standing, LOW = settled on the ground. is: nod = how much the head bobs, sway = how much it waddles, peck = how deep it pecks, quack = beak open while it does, tuck = where the head goes to sleep
const strutter = (UP, LOW, is) => {
const mk = o => Object.assign({}, STAND, UP, o), low = o => mk(Object.assign({}, LOW, o));
const poses = {
  move(t, c) {
    const a = c.amp, r = Math.min(c.run, 2), ph = c.phase, w = TAU * ph, hurry = smooth((r - .75) / .7) * a, travel = stride(r) * duty(r) * a * lerp(1, .62, hurry), breath = Math.sin(t * 2.2) * .012 * (1 - a);
    const L = footCycle(ph, travel, duty(r), lift(r) * a), R = footCycle(ph + .5, travel, duty(r), lift(r) * a), sway = -Math.sin(w) * a, step = Math.sin(2 * w), bob = .03 * a * Math.cos(2 * w), nod = a * (1 - hurry * .7) * is.nod, flap = Math.sin(t * 34) * hurry;
    const o = mk({
      hu: UP.hu + bob + .05 * hurry, cu: UP.cu + bob + breath - .03 * hurry, hs: .03 * sway * is.sway, cs: .04 * sway * is.sway, ns: .045 * sway * (is.sway - 1), hr: .05 * sway * is.sway,
      nf: UP.nf + .13 * nod * step + .20 * hurry, nu: UP.nu + bob - .03 * nod * step + breath * 1.5 - .16 * hurry, hp: .04 - .05 * nod * step,       // the head darts forward with every step
      flf: UP.flf + .16 * hurry, flu: UP.flu + (.34 + .30 * flap) * hurry, fls: UP.fls - .42 * hurry, frf: UP.frf + .16 * hurry, fru: UP.fru + (.34 + .30 * flap) * hurry, frs: UP.frs + .42 * hurry,
      hlf: UP.hlf + L[0], hlu: L[1], hrf: UP.hrf + R[0], hru: R[1], tb: UP.tb + .06 * a * step, ty: .10 * sway * is.sway + .04 * (1 - a) * Math.sin(t * 1.3), mouth: .35 * hurry, lift: .07 * hurry * (.5 + .5 * Math.sin(2 * w + .4))
    });
    if (c.local) [['hl', 2], ['hr', 3]].forEach(([k, i]) => { o[k + 'f'] = c.local[i][0]; o[k + 'u'] = c.local[i][1]; o[k + 's'] = c.local[i][2]; });
    return o;
  },
  sit(t) { const b = Math.sin(t * 2) * .013; return low({ hu: LOW.hu + b * .5, cu: LOW.cu + b, nu: LOW.nu + b * 1.6, hp: .06, tb: .95 + .05 * Math.sin(t * 1.1) }); },
  sleep(t) { const b = Math.sin(t * 1.15) * .018; return low({ hu: .46 + b, cu: .48 + b, nf: is.tuck[0], nu: is.tuck[1] + b * .7, ns: is.tuck[2], hy: is.tuck[3], hp: -.16, hr: .14, eye: 0, tb: .75 }); },
  // c.side: -1 pecks to the left, 1 to the right, 0 pecks straight with both wings up
  paw(t, c) {
    const wind = smooth(t / .16) * (1 - smooth((t - .15) / .12)), hit = smooth((t - .15) / .12) * (1 - smooth((t - .36) / .24)), side = c.side || 0, wings = side ? .25 : 1, up = wings * (wind + hit * .6);
    return mk({
      hu: UP.hu + .10 * hit, cu: UP.cu + .05 * wind - .16 * hit, cf: UP.cf - .05 * wind + .07 * hit, nf: UP.nf - .13 * wind + .46 * hit, nu: UP.nu + .10 * wind - .86 * hit * is.peck, ns: side * .20 * hit, hp: .04 + .14 * wind - .62 * hit * is.peck, mouth: is.quack * Math.max(wind, hit), hy: side * .16 * hit,
      flu: UP.flu + .46 * up, fls: UP.fls - .40 * up, fru: UP.fru + .46 * up, frs: UP.frs + .40 * up, tb: UP.tb + .30 * hit
    });
  },
  spin(t) {
    const k = smooth(t / .2), w = Math.sin(t * 13), f = Math.sin(t * 30) * .16 * k;
    return mk({ hs: -.05 * w * k, ns: .12 * w * k, hr: .24 * w * k, flu: lerp(UP.flu, .98, k) + f, fls: lerp(UP.fls, -.90, k), fru: lerp(UP.fru, .98, k) + f, frs: lerp(UP.frs, .90, k), dz: smooth((t - .3) / .2), mouth: .4 * k });
  },
  flop(t) { const s = Math.sin(t * 2.7); return low({ hu: .43, cu: .44, nf: .52, nu: .74 + .015 * s, ns: .06 * s, hr: .15 * s, flf: -.08, flu: .16, fls: -.86, frf: -.08, fru: .16, frs: .86, hlf: -.30, hls: -.30, hrf: -.30, hrs: .30, tb: .5, dz: 1, mouth: .5 }); },
  yawn(t) { const k = smooth(t / .55) * (1 - smooth((t - 1.15) / .5)), s = poses.sit(t); return Object.assign(s, { nu: s.nu + .16 * k, nf: s.nf - .03 * k, hp: .06 + .42 * k, mouth: .95 * k, eye: 1 - k }); },
  armsUp(t) {
    const H = .45, hop = t < H ? Math.sin(Math.PI * t / H) * .55 : 0, land = t > H ? Math.exp(-(t - H) * 9) * Math.sin((t - H) * 20) * .10 : 0, f = Math.sin(t * 34) * .26 * Math.exp(-t * 1.1);
    return mk({ hu: UP.hu - land, cu: UP.cu - land, nu: UP.nu + .08 - land * 1.4, hp: .14, flf: -.18, flu: 1.12 + f, fls: -.90, frf: -.18, fru: 1.12 + f, frs: .90, tb: 1.15, mouth: .8, lift: hop });
  },
  dance(t, c) {
    const w = Math.PI * c.beat, s = Math.sin(w), e = lerp(.7, 1.1, c.energy), bob = Math.abs(Math.cos(w)) * .10 * e, la = smooth(.5 + s * .7), ra = smooth(.5 - s * .7);
    return mk({
      hu: UP.hu + bob * .6, cu: UP.cu + bob, nu: UP.nu + bob * 1.2, nf: UP.nf + .12 * Math.cos(2 * w) * e, hs: -.07 * s * e, cs: .05 * s * e, ns: .12 * s * e, hr: .18 * s * e,
      flf: -.24, flu: lerp(.68, 1.28, la), fls: lerp(-.55, -.88, la), frf: -.24, fru: lerp(.68, 1.28, ra), frs: lerp(.55, .88, ra), hlu: .13 * clamp(s, 0, 1), hru: .13 * clamp(-s, 0, 1), tb: UP.tb + .15 * bob * 10 * .3, ty: .35 * s, happy: 1, mouth: .3
    });
  },
  stretch(t) { const k = smooth(t / .5) * (1 - smooth((t - 1.3) / .45)), w = Math.sin(t * 24) * .04 * k; return mk({ cu: UP.cu + .08 * k, nu: UP.nu + .20 * k, hp: .04 + .24 * k, flf: lerp(-.42, -.70, k), flu: lerp(.68, 1.06, k) + w, fls: lerp(-.55, -.82, k), frf: lerp(-.42, -.70, k), fru: lerp(.68, 1.06, k) + w, frs: lerp(.55, .82, k), eye: 1 - k, mouth: .6 * k }); },
  petted(t) { const s = poses.sit(t); return Object.assign(s, { hr: .15 * Math.sin(t * 3.1), ns: .06 * Math.sin(t * 3.1), hp: .16, happy: 1 }); }
};
return poses; };

Rig.addKind('chicken', 'Chicken', {
  col: { outline: '#b8ab98', fur: '#fbf6ec', furDeep: '#d9ccb6', mark: '#ecdfc9', dark: '#f0a640', darkFar: '#d98f30', belly: '#fbf6ec', cream: '#fbf6ec', tan: '#f3ab42', eye: '#2a2220', mouth: '#a8484c', tongue: '#e2564d', pad: '#f0a640', nose: '#d98a2b' },
  bird: true, group: 'Birds', flat: false, peek: true, rise: 0, body: [.47, .43], neck: [.33, .34], head: [.41, .40, .41], hr: .41, tuckHead: [0, 0], ear: null, tummy: [.5, 0, 0],
  leg: [.075, .050], paw: [.24, .055, .10], sock: 1, sockR: 0, muzzle: [.40, -.07, .165, .070, .100], nose: [.38, -.120, .130, .045, .080], eyes: [.60, .10, .195, .230], pupil: .8, shade: 0, farTint: 0, belly: .7,
  wing: [.16, .20, .10], comb: [[.15, .37, .085], [.01, .43, .105], [-.13, .38, .090], [.33, -.32, .080]],              // three bumps on top, one lobe under the beak: forward, up, size
  tail: { r: t => lerp(.27, .15, t), len: .017, stand: [HEN.tb, HEN.tc, 0], walk: [0, 0, 0], bend: 0, tip: 20, sleep: [0, 0] },
  poses: strutter(HEN, HEN_LOW, { nod: 1, sway: 1, peck: 1, quack: 0, tuck: [.24, .84, .07, .55] }), stride, duty, liftFoot: lift, offsets: [0, .5, 0, .5], home: feet(HEN), reach: 1.05
});

const DUCK = { ...HEN, hf: -.26, hu: .62, cf: .16, cu: .62, nf: .36, nu: 1.24, flf: -.50, flu: .60, fls: -.52, frf: -.50, fru: .60, frs: .52, hlf: .02, hls: -.19, hrf: .02, hrs: .19, tb: .62, tc: .75 }, DUCK_LOW = { ...HEN_LOW, hu: .45, cu: .46, nu: 1.02 };
Rig.addKind('duck', 'Duck', {
  col: { outline: '#fffaf0', fur: '#b5ab9d', furDeep: '#8f8577', mark: '#8d8377', dark: '#f2953c', darkFar: '#d57f2c', belly: '#8a5a3d', cream: '#fbf8f1', tan: '#f4b53f', eye: '#1c211f', mouth: '#a8484c', tongue: '#f2938a', pad: '#f2953c', nose: '#dc992c', ear: '#2f7f5f' },
  bird: true, group: 'Birds', flat: false, peek: true, rise: 0, body: [.46, .43], neck: [.27, .27], head: [.41, .39, .41], hr: .41, tuckHead: [0, 0], ear: null, tummy: [.5, 0, 0],
  leg: [.085, .055], paw: [.24, .062, .11], sock: 1, sockR: 0, muzzle: [.44, -.075, .215, .052, .150], nose: [.42, -.122, .185, .036, .125], eyes: [.62, .13, .165, .195], pupil: .8, shade: 0, farTint: 0, belly: .7, wing: [.17, .20, .09],
  look: { marks: [[0, 0, 4, 4, 0, 2]], bib: 1.15, saddle: [.10, 1, 0] },                                        // a green head, a white collar and a brown chest
  tail: { r: t => lerp(.24, .07, t), len: .017, stand: [DUCK.tb, DUCK.tc, 0], walk: [0, 0, 0], bend: 0, tip: 20, sleep: [0, 0] },
  poses: strutter(DUCK, DUCK_LOW, { nod: .45, sway: 2.6, peck: .62, quack: .8, tuck: [.02, .82, .10, 2.5] }), stride, duty, liftFoot: lift, offsets: [0, .5, 0, .5], home: feet(DUCK), reach: 1.05
});
})();
