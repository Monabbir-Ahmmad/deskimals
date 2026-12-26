// Builds the folder Wallpaper Engine needs: only the pet, without the preview buttons, sprite sheet or checks.
//   node dev/package.mjs                      writes to dist/
//   node dev/package.mjs "<some folder>"      writes there instead (the folder must be new, or an earlier package of this pet)
//   node dev/package.mjs --cover              also redraws wallpaper/cover.jpg first (needs Microsoft Edge on Windows)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), redraw = args.includes('--cover'), out = path.resolve(args.find(a => a !== '--cover') || path.join(root, 'dist'));
const SCRIPTS = ['rig.js', 'dogs.js', 'small-animals.js', 'penguin.js', 'birds.js', 'pet3d.js', 'scene.js', 'main.js'], project = JSON.parse(fs.readFileSync(path.join(root, 'wallpaper', 'project.json'), 'utf8'));
const FILES = [['LICENSE', 'LICENSE'], ['wallpaper/project.json', 'project.json'], ...SCRIPTS.map(f => ['src/' + f, 'src/' + f])];

// never write into a folder that holds something else
if (fs.existsSync(out) && fs.readdirSync(out).length) {
  let same = false; try { same = JSON.parse(fs.readFileSync(path.join(out, 'project.json'), 'utf8')).title; same = same === project.title || same === 'Desk Pet'; } catch { /* not a package of ours */ }
  if (!same) { console.error(`Stopped: ${out} already holds something else.`); process.exit(1); }
}
fs.mkdirSync(path.join(out, 'src'), { recursive: true });
for (const [from, to] of FILES) fs.copyFileSync(path.join(root, from), path.join(out, to));
for (const f of SCRIPTS) fs.rmSync(path.join(out, f), { force: true });                    // early packages kept the scripts next to index.html

const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n'), cut = page.replace(/ *\/\* preview only \*\/[^]*?\/\* end preview only \*\/\n/, '').replace(/<!-- preview only -->[^]*?<!-- end preview only -->\n/g, '').replace(/<title>.*?<\/title>/, `<title>${project.title}</title>`);
if (cut.includes('id="bar"') || cut.includes('demo.js') || !cut.includes('main.js')) { console.error('Stopped: index.html does not look as expected.'); process.exit(1); }
fs.writeFileSync(path.join(out, 'index.html'), cut);

// cover picture, drawn by the pet itself and kept in the project, so packaging works on any computer
const cover = `const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#20242c'; g.fillRect(0, 0, 512, 512); Rig.tune('cat');
  for (const [kind, x, y, S, h] of [['penguin', 402, 285, 92, 1.95], ['fox', 122, 285, 84, 1.15], ['cat', 258, 470, 106, 1.5]]) { Rig.setKind(kind); Rig.drawPanda(g, { pose: Object.assign({}, Rig.STAND, Rig.POSES.sit(.5), { ty: 0, tw: -.3 }), heading: h, lag: Rig.newLag(h), S, x, y, t: 0, shadow: .55 }); } window.__shot = c; return Rig.is3d();`;
if (redraw) execFileSync(process.execPath, [path.join(root, 'dev', 'run.mjs'), new URL('file:///' + path.join(root, 'sheet.html').replace(/\\/g, '/')).href, cover, path.join(root, 'wallpaper', 'cover.jpg')], { stdio: 'inherit' });
fs.copyFileSync(path.join(root, 'wallpaper', 'cover.jpg'), path.join(out, 'preview.jpg'));

const list = [...FILES.map(f => f[1]), 'index.html', 'preview.jpg'].map(f => [f, fs.statSync(path.join(out, f)).size]);
console.log(out); for (const [f, n] of list) console.log(`  ${f.padEnd(14)} ${(n / 1024).toFixed(1)} KB`); console.log(`  total ${(list.reduce((n, q) => n + q[1], 0) / 1024).toFixed(0)} KB`);
