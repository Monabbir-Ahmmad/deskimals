// node run.mjs <page> <expression> [picture.png]  : runs an expression in a hidden Edge and prints the result
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [page, expr, pic] = process.argv.slice(2), port = 9400 + Math.floor(Math.random() * 400), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'petcheck-'));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--no-first-run', `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, '--window-size=1500,1100', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms)); let tab;
for (let i = 0; i < 60 && !tab; i++) { await wait(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* starting */ } }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const pend = {};
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { pend[d.id](d); delete pend[d.id]; } }; const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const run = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.error || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error || r.result.exceptionDetails).slice(0, 600)); return r.result.result.value; };
try {
  await send('Page.enable'); await send('Page.navigate', { url: page });
  let ready = false; for (let i = 0; i < 100 && !ready; i++) { await wait(200); if (i && i % 25 === 0) await send('Page.navigate', { url: page }); try { ready = await run('document.readyState === "complete" && !!window.Rig && (!!window.Viewer || !!window.Panda) && (Rig.is3d() || !!Rig.error3d)'); } catch { /* still loading */ } } if (!ready) throw new Error('page never became ready');
  await wait(300);
  console.log(JSON.stringify(await run(`(async()=>{${expr}})()`), null, 1));
  if (pic) { const u = await run(`window.__shot ? window.__shot.toDataURL("image/${/jpe?g$/.test(pic) ? 'jpeg' : 'png'}", .92) : ""`); if (u) fs.writeFileSync(pic, Buffer.from(u.split(',')[1], 'base64')); }
} catch (e) { console.error(String(e)); process.exitCode = 1; } finally { try { await Promise.race([send('Browser.close'), wait(1500)]); } catch { /* closed */ } edge.kill(); await wait(400); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* in use */ } }
