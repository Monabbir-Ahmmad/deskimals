/* The bunny, hamster, squirrel and raccoon. Same body as the dogs (see dogs.js for what "look" means), with a few moves of their own:
   adjust changes a cat move after it is worked out, so only the difference has to be written down. */
(() => {
'use strict';
const { TAU, clamp, lerp, smooth } = Rig, furry = Rig.core.furry, { both, cheeks, bushy, thin } = furry;
const part = (ph, a, b) => .5 - .5 * Math.cos(TAU * clamp((ph - a) / (b - a), 0, 1));    // 0 to 1 and gently back between two moments of a step
// sits up with both paws at its mouth, nibbles for a while, then puts them down again
const nibble = (o, t) => { const k = smooth(Math.sin(t * .75) * 3 + .6); o.flf = lerp(o.flf, .60, k); o.frf = lerp(o.frf, .60, k); o.flu = .86 * k; o.fru = .86 * k; o.fls = lerp(o.fls, -.13, k); o.frs = lerp(o.frs, .13, k); o.hp -= .05 * k; o.mouth = Math.max(o.mouth, .22 * k * (.5 + .5 * Math.sin(t * 17))); };

Rig.addKind('bunny', 'Bunny', furry({
  group: 'Small animals', rise: .02, body: [.52, .40], head: [.58, .56, .60], hr: .58, leg: [.22, .145], sockR: .24, tummy: [.50, .80, .40], wag: 0,
  ear: { b: [-.06, .40, .24], t: [-.16, 1.52, .40], r: [.24, .20, .175, .19, .115], line: 1, fold: [.85, .62, .02] },
  muzzle: [.50, -.20, .20, .150, .215], nose: [.685, -.125, .040, .036, .058], eyes: [.56, .09, .170, .205], look: { marks: [[0, -.46, .46, .28]], bib: .85 },
  col: { fur: '#cda583', furDeep: '#a98261', mark: '#b88f6d', nose: '#e58d92', tan: '#f3b4b4', tip: '#fff6ea' }, tail: { r: t => lerp(.10, .185, smooth(t * 1.6)), len: .0125, fix: [.45, 0, 0, .4, 0], tip: -1 },
  // hopping: both hind feet push off together, then both front feet land
  offsets: [.40, .46, 0, .03], duty: () => .31, stride: r => lerp(1.25, 5.2, Math.min(r / 2, 1)), liftFoot: r => lerp(.16, .34, Math.min(r / 2, 1)),
  adjust: {
    move(o, t, c) {
      const ph = ((c.phase % 1) + 1) % 1, a = c.amp, r = Math.min(c.run / 2, 1), up = Math.cos(TAU * (ph - .30)) * a * lerp(.09, .13, r);
      o.lift = a * lerp(.13, .31, r) * part(ph, .22, .70); o.cu += up; o.nu += up * 1.15; o.hu -= up * .8; o.arch += .05 * a * Math.sin(TAU * ph); o.ear = a * lerp(.12, .95, r) + .10 * a * Math.cos(TAU * ph);
    },
    sleep(o) { o.ear = 1; }, yawn(o) { o.ear = Math.max(o.ear, .1); },
    sit(o, t) { o.ear = .10 * smooth(Math.sin(t * 1.3) * 4 - 2.6) * Math.abs(Math.sin(t * 19)); }                                 // an ear twitch now and then
  }
}));

Rig.addKind('hamster', 'Hamster', furry({
  group: 'Small animals', rise: -.24, body: [.55, .52], neck: [.48, .50], head: [.60, .545, .68], hr: .62, tuckHead: [-.16, -.10], leg: [.18, .115], paw: [.17, .11, .13], sockR: .20, tummy: [.50, .95, .62], wag: 0,
  ear: { b: [-.08, .40, .42], t: [-.11, .60, .53], r: [.21, .20, .185, .19, .165], line: 1, top: 1.12 }, muzzle: [.52, -.20, .155, .120, .180], nose: [.665, -.140, .036, .032, .050], eyes: [.52, .06, .165, .185],
  look: { marks: cheeks(1.02), bib: 1.25 }, col: { fur: '#e9b67a', furDeep: '#c98f52', mark: '#d49f63', dark: '#f4b9b0', darkFar: '#dd9f97', nose: '#e08a8a', tan: '#f3b4b4' },
  tail: { r: thin(.10, .06), len: .006, fix: [.2, 0, 0, .3, 0], tip: 20 }, stride: r => lerp(.75, 2.9, Math.min(r / 2, 1)), adjust: { sit: nibble }
}));

Rig.addKind('squirrel', 'Squirrel', furry({
  group: 'Small animals', rise: -.04, body: [.45, .38], head: [.575, .53, .61], hr: .58, leg: [.19, .125], paw: [.19, .12, .14], sockR: .22, tummy: [.52, .95, .44], wag: .10,
  ear: { b: [-.04, .40, .32], t: [-.06, .98, .44], r: [.24, .20, .165, .10, .035], line: 1 }, muzzle: [.52, -.20, .19, .125, .170], nose: [.695, -.130, .040, .036, .055], eyes: [.52, .09, .170, .200],
  look: { marks: [...both(.55, .13, .25, .27), [0, -.46, .50, .30]], bib: 1.30, earTip: .62 }, col: { fur: '#b8623a', furDeep: '#8f4827', mark: '#a35431', dark: '#b8623a', darkFar: '#8f4827', ear: '#7d3d20', tip: '#d98a55' },
  tail: { r: t => .10 + .27 * Math.pow(Math.sin(Math.PI * clamp(t * .80 + .10, 0, 1)), .7), len: .066, fix: [1.95, -.5, -1.25, .5, .2], tip: 6.6, sleep: [-1.0, -2.55] }, stride: r => lerp(.95, 3.6, Math.min(r / 2, 1)), adjust: { sit: nibble }
}));

Rig.addKind('raccoon', 'Raccoon', furry({
  group: 'Wild animals', rise: .02, body: [.54, .46], head: [.66, .59, .72], leg: [.21, .15], sockR: .30, tummy: [.48, .90, .46], wag: .10,
  ear: { b: [-.02, .42, .44], t: [-.04, .84, .58], r: [.27, .24, .20, .16, .095], line: 1, top: .88 }, muzzle: [.60, -.23, .27, .150, .195], nose: [.840, -.160, .058, .052, .078], eyes: [.46, .08, .165, .195],
  look: { marks: [...both(.54, .32, .44, .20, -.28), [0, -.42, .60, .34], ...both(.60, .00, .38, .25, -.38, 1), [0, .40, .075, .34, 0, 1]], iris: true, bib: 0 },
  col: { fur: '#9296a3', furDeep: '#6d717e', mark: '#7f8390', cream: '#f4f3f1', belly: '#c4c6ce', dark: '#474953', darkFar: '#3a3c45', back: '#474953', tip: '#474953', tan: '#e7c3bd', iris: '#e2b36c', eye: '#1e1d22' },
  tail: { r: bushy(.12, .15), len: .070, stand: [.05, .10, .55], walk: [.20, 0, -.2], bend: .25, tip: 0, sleep: [-1.0, -2.55], rings: true }
}));
})();
