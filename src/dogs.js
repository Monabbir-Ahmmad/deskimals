/* The fox and the dogs. They move like the cats, but have a snout, their own ears and tail, and markings.
   look: marks = ovals painted on the head, each [angle to the side, angle up, half width, half height, turned, colour: 0 cream, 1 back, 2 ear], at most 12,
         iris = coloured eyes, snout = how much of the snout's top has the coat colour (1 none, 0 half), earTip = where the dark ear tips begin (2 = none),
         floppy = hanging ears, saddle = [half its width around the back, where it starts, where it ends], spots = how many spots on the body, bib = size of the pale chest */
(() => {
'use strict';
const { lerp } = Rig;
const bushy = (a, b) => t => a + b * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * .86 + .06))), .8), thin = (a, b) => t => lerp(a, b, t);
const POINTED = { b: [-.02, .42, .37], t: [-.02, 1.02, .52], r: [.36, .30, .25, .16, .055], line: 1 }, FLOPPY = { b: [-.06, .44, .46], t: [.06, -.12, .80], r: [.30, .24, .19, .20, .155], line: 1 };
const both = (az, el, rx, ry, turn = 0, col = 0) => [[-az, el, rx, ry, -turn, col], [az, el, rx, ry, turn, col]];
const cheeks = k => [...both(.74, -.30, .40 * k, .36 * k, -.35), [0, -.50, .56 * k, .34 * k]], blaze = w => [[0, .30, w, .72]], brows = k => both(.34, .47, .125 * k, .085 * k, -.5);
const SPOTTY = [[.95, .55, .15, .13, 0, 1], [-.28, .92, .13, .15, 0, 1], [-1.05, -.20, .12, .13, 0, 1], [2.4, .35, .19, .16, 0, 1], [-2.2, .55, .17, .19, 0, 1], [3.0, -.2, .14, .14, 0, 1], [.62, -.42, .07, .06, 0, 1]];
const LOOK = { marks: [], iris: false, snout: 1, earTip: 2, floppy: false, saddle: null, spots: 0, bib: 0 };

const dog = o => ({
  dog: true, group: 'Dogs', flat: false, peek: false, rise: .10, body: [.50, .42], neck: [.38, .43], head: [.64, .60, .67], hr: .66, tuckHead: [-.08, -.10], leg: [.22, .155], paw: [.205, .135, .160], sock: 1.05, sockR: .30, tummy: [.42, .80, .40], shade: 0, farTint: 0, belly: .7,
  muzzle: [.60, -.22, .27, .175, .225], nose: [.835, -.135, .062, .055, .085], eyes: [.44, .10, .160, .190], pupil: .74, wag: .55,
  ...o,
  col: { outline: '#fffaf0', cream: '#fff6ea', belly: '#fff6ea', dark: '#fff6ea', darkFar: '#e8dccb', tip: '#fff6ea', tan: '#f2b3a6', eye: '#241a1a', nose: '#2b2022', mouth: '#8e2f2b', tongue: '#f2938a', pad: '#a8685c', iris: '#8fd0f5', ...o.col },
  ear: o.ear || POINTED, look: { ...LOOK, ...o.look },
  tail: { r: thin(.15, .09), len: .062, stand: [.55, 1.0, 0], walk: [.10, -.2, 0], bend: .35, tip: 20, sleep: [-1.14, -2.80], ...o.tail }
});

Rig.core.furry = Object.assign(dog, { both, cheeks, blaze, brows, bushy, thin });                 // the small animals build on this too

Rig.addKind('fox', 'Fox', dog({
  group: 'Wild animals',
  rise: .14, body: [.46, .385], head: [.63, .575, .69], leg: [.195, .135], sockR: .36, wag: .15, tummy: [.60, .70, .34],
  ear: { b: [-.02, .40, .38], t: [-.02, 1.16, .56], r: [.37, .31, .27, .17, .05], line: 1 }, muzzle: [.64, -.24, .32, .150, .190], nose: [.935, -.185, .055, .050, .075], eyes: [.46, .08, .150, .180],
  look: { marks: cheeks(1), snout: .10, earTip: .52, bib: .95 },
  col: { fur: '#e2763a', furDeep: '#b9562a', mark: '#c4602f', dark: '#40292a', darkFar: '#33201f', ear: '#40292a' },
  tail: { r: bushy(.10, .25), len: .076, stand: [-.35, -.10, .95], walk: [.30, -.1, -.3], bend: .25, tip: 6.4, sleep: [-1.0, -2.55] }
}));

Rig.addKind('shiba', 'Shiba', dog({
  look: { marks: [...cheeks(1.12), ...brows(1)], snout: .45, bib: .95 }, col: { fur: '#e6a35b', furDeep: '#bf7e3e', mark: '#cf8c49' },
  tail: { r: bushy(.09, .09), len: .067, fix: [1.05, .3, 3.5, .5, .15], tip: 6 }
}));

Rig.addKind('husky', 'Husky', dog({
  rise: .14, body: [.52, .44], look: { marks: [...cheeks(1.3), ...brows(1.15)], iris: true, bib: 1.15 }, tummy: [.45, 1.0, .62], sockR: .60,
  col: { fur: '#66738a', furDeep: '#4b566a', mark: '#56627a', cream: '#f5f7fb', belly: '#f5f7fb', dark: '#f5f7fb', darkFar: '#dfe4ee', tip: '#f5f7fb', tan: '#eab6b2' },
  tail: { r: bushy(.10, .12), len: .068, fix: [.95, .3, 2.7, .6, .15], tip: 6.2 }
}));

Rig.addKind('corgi', 'Corgi', dog({
  rise: -.12, body: [.53, .46], leg: [.23, .17], sockR: .34, tummy: [.62, .72, .46], ear: { b: [-.02, .40, .40], t: [-.02, 1.10, .60], r: [.38, .33, .28, .20, .09], line: 1 },
  look: { marks: [...cheeks(1.05), ...blaze(.13)], bib: 1.05 }, col: { fur: '#e39a52', furDeep: '#bd7636', mark: '#cd8541' },
  tail: { r: thin(.15, .12), len: .008, fix: [.5, 0, 0, 1, 0], tip: 20 }
}));

Rig.addKind('beagle', 'Beagle', dog({
  ear: FLOPPY, sockR: .60, tummy: [.50, .95, .60], look: { marks: [...blaze(.12), [0, -.42, .50, .30]], floppy: true, saddle: [1.45, -.55, 1.02], bib: .95 },
  col: { fur: '#cf8f52', furDeep: '#a56c37', mark: '#b67a41', ear: '#8f5a34', back: '#3d3637' }, tail: { r: thin(.13, .08), len: .048, stand: [.80, .9, 0], tip: 5.4 }
}));

Rig.addKind('dalmatian', 'Dalmatian', dog({
  rise: .16, body: [.48, .40], ear: FLOPPY, look: { marks: SPOTTY, floppy: true, spots: 16 },
  col: { outline: '#aeb5c4', fur: '#f7f6f3', furDeep: '#c8cbd5', mark: '#d5d8e0', cream: '#ffffff', belly: '#ffffff', dark: '#f7f6f3', darkFar: '#dfe2ea', tip: '#f7f6f3', ear: '#363a45', back: '#363a45' }, tail: { r: thin(.12, .05), len: .052, stand: [.30, 1.0, 0] }
}));
})();
