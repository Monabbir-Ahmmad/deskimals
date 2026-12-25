// Builds the folder Wallpaper Engine needs: only the pet, without the preview buttons, sprite sheet or checks.
//   node dev/package.mjs                      writes to dist/
//   node dev/package.mjs "<some folder>"      writes there instead (the folder must be new, or an earlier package of this pet)
//   node dev/package.mjs --cover              also redraws cover.jpg first (needs Microsoft Edge on Windows)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), redraw = args.includes('--cover'), out = path.resolve(args.find(a => a !== '--cover') || path.join(root, 'dist'));
const FILES = ['LICENSE', 'project.json', 'rig.js', 'pet3d.js', 'scene.js', 'main.js'], project = JSON.parse(fs.readFileSync(path.join(root, 'project.json'), 'utf8'));

// never write into a folder that holds something else
if (fs.existsSync(out) && fs.readdirSync(out).length) {
  let same = false; try { same = JSON.parse(fs.readFileSync(path.join(out, 'project.json'), 'utf8')).title; same = same === project.title || same === 'Desk Pet'; } catch { /* not a package of ours */ }
  if (!same) { console.error(`Stopped: ${out} already holds something else.`); process.exit(1); }
}
fs.mkdirSync(out, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(root, f), path.join(out, f));

const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n'), cut = page.replace(/ *\/\* preview only \*\/[^]*?\/\* end preview only \*\/\n/, '').replace(/<!-- preview only -->[^]*?<!-- end preview only -->\n/, '').replace(/<title>.*?<\/title>/, `<title>${project.title}</title>`);
if (cut.includes('id="bar"') || !cut.includes('main.js')) { console.error('Stopped: index.html does not look as expected.'); process.exit(1); }
fs.writeFileSync(path.join(out, 'index.html'), cut);

// cover picture, drawn by the pet itself and kept in the project, so packaging works on any computer
const cover = `const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#20242c'; g.fillRect(0, 0, 512, 512); Rig.tune('cat');
  for (const [kind, x, y, S, h] of [['black', 402, 285, 88, 1.95], ['white', 118, 285, 88, 1.15], ['cat', 258, 470, 106, 1.5]]) { Rig.setKind(kind); Rig.drawPanda(g, { pose: Object.assign({}, Rig.STAND, Rig.POSES.sit(.5), { ty: 0, tw: -.3 }), heading: h, lag: Rig.newLag(h), S, x, y, t: 0, shadow: .55 }); } window.__shot = c; return Rig.is3d();`;
if (redraw) execFileSync(process.execPath, [path.join(root, 'dev', 'run.mjs'), new URL('file:///' + path.join(root, 'sheet.html').replace(/\\/g, '/')).href, cover, path.join(root, 'cover.jpg')], { stdio: 'inherit' });
fs.copyFileSync(path.join(root, 'cover.jpg'), path.join(out, 'preview.jpg'));

const list = fs.readdirSync(out).map(f => [f, fs.statSync(path.join(out, f)).size]);
console.log(out); for (const [f, n] of list) console.log(`  ${f.padEnd(14)} ${(n / 1024).toFixed(1)} KB`); console.log(`  total ${(list.reduce((n, q) => n + q[1], 0) / 1024).toFixed(0)} KB`);
