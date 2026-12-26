// Prepares the next release as a draft on GitHub: version number, what's new, and the Wallpaper Engine zip.
// GitHub runs this after every merge into main. Nobody sees a draft until the project owner publishes it.
//   node dev/release.mjs --dry            only shows what it would do
//   node dev/release.mjs --dry v0.2.0     the same, compared with an older version
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), dry = args.includes('--dry'), MARK = '<!-- prepared automatically -->', ZIP = 'deskimals-wallpaper-engine.zip';
const run = (cmd, a, cwd = root) => execFileSync(cmd, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 26 }).trim(), json = (...a) => JSON.parse(run('gh', a));
const all = json('api', 'repos/{owner}/{repo}/releases?per_page=100'), latest = json('api', 'repos/{owner}/{repo}/releases/latest').tag_name, since = args.find(a => a.startsWith('v')) || latest;

// Build the wallpaper as it was and as it is now. If both are the same, there is nothing new for anyone to download.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deskimals-')), was = path.join(tmp, 'was'), old = path.join(tmp, 'old'), now = path.join(tmp, 'deskimals');
run('git', ['worktree', 'add', '--detach', was, since]); try { run('node', ['dev/package.mjs', old], was); } finally { run('git', ['worktree', 'remove', '--force', was]); }
run('node', ['dev/package.mjs', now]);
const files = d => fs.readdirSync(d, { recursive: true }).map(f => String(f).replace(/\\/g, '/')).filter(f => fs.statSync(path.join(d, f)).isFile()).sort(), read = (d, f) => fs.readFileSync(path.join(d, f), 'latin1').replace(/\r\n/g, '\n');
const same = files(old).join() === files(now).join() && files(now).every(f => read(old, f) === read(now, f));
if (same) { console.log(`Nothing to release: the wallpaper is the same as in ${since}.`); process.exit(); }

// What's new: the titles of the merged pull requests that touched the wallpaper. A title that starts with "Add" raises the middle number, anything else the last one.
const log = (...paths) => run('git', ['log', '--reverse', '--format=%s', `${since}..HEAD`, '--', ...paths]).split('\n').filter(Boolean), touched = log('src', ':!src/viewer.js', ':!src/demo.js', 'index.html', 'wallpaper', 'LICENSE', 'dev/package.mjs'), news = touched.length ? touched : log('.');
const [major, minor, patch] = latest.slice(1).split('.').map(Number), next = news.some(t => /^add\b/i.test(t)) ? `v${major}.${minor + 1}.0` : `v${major}.${minor}.${patch + 1}`;
const notes = `${MARK}\n**What's new**\n\n${news.map(t => '- ' + t).join('\n')}\n\n${fs.readFileSync(path.join(root, '.github', 'release-notes.md'), 'utf8').replace(/\r\n/g, '\n')}`;
if (dry) { console.log(`Would prepare ${next} (compared with ${since}):\n\n${notes}`); process.exit(); }

for (const r of all) if (r.draft && (r.body || '').includes(MARK)) run('gh', ['api', '-X', 'DELETE', `repos/{owner}/{repo}/releases/${r.id}`]);   // an older draft of ours, now out of date
run('zip', ['-r', '-q', ZIP, 'deskimals'], tmp); fs.writeFileSync(path.join(tmp, 'notes.md'), notes);
const url = run('gh', ['release', 'create', next, path.join(tmp, ZIP), '--draft', '--target', run('git', ['rev-parse', 'HEAD']), '--title', `Deskimals ${next}`, '--notes-file', path.join(tmp, 'notes.md')]);
console.log(`Draft ready: Deskimals ${next}\n${url}`); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Deskimals ${next}** is ready to publish: open it under Releases, press the pencil, then **Publish release**.\n`);
