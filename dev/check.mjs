// Runs the checks in hidden Edge windows, several parts side by side.
//   node dev/check.mjs inspect   draws every animation from 24 angles and lists odd-looking spots (pictures in dev/out)
//   node dev/check.mjs stress    plays random mouse moves, clicks, shakes and rests, and looks for sudden jumps
// Start the preview server first: python -m http.server 5178 --bind 127.0.0.1
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'out'), what = process.argv[2] || 'stress', kind = process.argv[3] || 'cat', base = 'http://127.0.0.1:5178/'; fs.mkdirSync(out, { recursive: true });
const load = f => `await new Promise((r,j)=>{const s=document.createElement('script');s.src='dev/${f}?'+Date.now();s.onload=r;s.onerror=j;document.body.append(s);});`;
const PARTS = {
  inspect: ['"Idle","Sit","Yawn"', '"Sleep","Walk","Run","Sprint","Purr"', '"Stretch","Left paw","Right paw","Both paws","Dizzy"', '"Fall","Arms up","Dance"'].map(c => ['sheet.html', `${load('inspect.js')} const r=await inspect({clips:[${c}],angles:24,fps:20,sheet:15,kind:'${kind}'}); return {is3d:Rig.is3d(),drawn:r.drawn,flagged:r.problems,groups:r.groups};`]),
  stress: [['cat', '[11],34'], ['cat', '[37],34'], ['cat', '[5],34,[.1,.99,.4]'], ['panda', '[23],30'], ['penguin', '[29],30'], ['chicken', '[31],30'], ['fox', '[41],30'], ['beagle', '[43],30'], ['bunny', '[47],30'], ['duck', '[53],30'], ['squirrel', '[59],30']].map(([k, a]) => ['index.html', `${load('stresstest.js')} Rig.setKind('${k}'); const r=await stressTest(${a}); return {kind:'${k}',is3d:Rig.is3d(),frames:r.frames,jumps:r.popCount,worst:r.pops.slice(0,5),slidePerSec:r.slidePerSec,states:Object.keys(r.states).join(' ')};`])
};
if (!PARTS[what]) { console.error('Use: inspect or stress'); process.exit(1); }
const one = ([page, code], i) => new Promise(done => { const p = spawn(process.execPath, [path.join(here, 'run.mjs'), base + page, code, path.join(out, `${what}${i + 1}.png`)]); let t = ''; p.stdout.on('data', d => { t += d; }); p.stderr.on('data', d => { t += d; }); p.on('close', c => { console.log(`--- ${what} part ${i + 1}\n${t.trim()}`); done(c); }); });
const todo = PARTS[what].map((p, i) => [p, i]), codes = []; await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) codes.push(await one(...todo.shift())); }));   // four at a time
process.exit(codes.some(Boolean) ? 1 : 0);
