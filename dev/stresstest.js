/* Test helper, not part of the wallpaper. Interrupts the panda at random moments and records every sudden jump.
   A jump = one frame changes far more pixels than the frames around it. Also checks speed, turning and paw grip. */
window.stressTest = async function (seeds = [11, 23, 37, 58], secs = 45, only = null, hz = 60) {
  const ring = [], caught = [];
  const S = 40, N = 420, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }), P = window.Panda, A = P.A, rnd = Math.random;
  const shot = () => { g.fillStyle = '#dfe6cd'; g.fillRect(0, 0, N, N); Rig.drawPanda(g, { pose: A.view, heading: A.h, lag: A.lag, S, x: N / 2, y: N * .62, t: 0 }); return g.getImageData(0, 0, N, N).data; };
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) n++; return n; };
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const mv = (x, y) => dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y }));
  const out = { frames: 0, pops: [], events: {}, states: {}, slidePerSec: 0, worstSlide: 0, teleports: 0, spins: 0, bad: 0 };
  let slide = 0, sn = 0; P.pause(true);
  for (const seed0 of seeds) {
    let seed = seed0; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let prev = null, last = null, hist = [], info = [], px = A.x, pz = A.z, ph = A.h, ev = 'start';
    // a pretend hand: glides between points, stops, clicks, shakes, throws the yarn
    const W = innerWidth, H = innerHeight, dp = devicePixelRatio || 1, m = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2 }; let left = 0, shakeA = 0, shakeF = 0, hold = false;
    const send = (type, o) => dispatchEvent(new MouseEvent(type, { clientX: m.x, clientY: m.y, ...o })), out2 = () => [W * (.12 + Math.random() * .76), H * (.25 + Math.random() * .62)];
    for (let i = 0; i < secs * 60; i++) {
      if (i % 90 === 0) await new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
      if (--left < 0) {
        if (hold) { send('mouseup', { button: 0 }); hold = false; }
        shakeA = 0; const r = only ? only[Math.floor(Math.random() * only.length)] : Math.random();
        if (r < .34) { ev = 'move'; [m.tx, m.ty] = out2(); left = 40 + Math.random() * 90; }
        else if (r < .56) { ev = 'click'; send('mousedown', { button: Math.floor(Math.random() * 3) }); send('mouseup'); left = 8 + Math.random() * 40; }
        else if (r < .68) { ev = 'gentle shake'; shakeA = 70; shakeF = .42; left = 90; }
        else if (r < .76) { ev = 'hard shake'; shakeA = 260; shakeF = .72; left = 60; }
        else if (r < .88) { ev = 'yarn'; m.x = m.tx = P.yarn.x * P.S / dp; m.y = m.ty = (P.yarn.z * Rig.SP - .36) * P.S / dp; send('mousemove'); send('mousedown', { button: 0 }); hold = true; [m.tx, m.ty] = out2(); left = 60 + Math.random() * 80; }
        else if (r < .96) { ev = 'rest'; left = 60 + Math.random() * 260; }
        else { ev = 'long rest'; left = 960; }
        out.events[ev] = (out.events[ev] || 0) + 1;
      }
      m.x += (m.tx - m.x) * .09; m.y += (m.ty - m.y) * .09; const sx = shakeA * Math.sin(i * shakeF);
      dispatchEvent(new MouseEvent('mousemove', { clientX: m.x + sx, clientY: m.y }));
      P.update(1 / hz); if (i % 3 === 0) P.draw(); out.frames++; out.states[A.state] = (out.states[A.state] || 0) + 1;
      const v = A.view; for (const k in v) if (!isFinite(v[k])) out.bad++;
      const s = shot(); hist.push(prev ? diff(prev, s) : 0); info.push(`seed ${seed0} t ${(i / 60).toFixed(2)} ${A.state} ${A.st.toFixed(2)}s after ${ev}`); prev = s; ring.push({ s, pose: Object.assign({}, v), h: A.h }); if (ring.length > 7) ring.shift();
      const k = hist.length - 4; if (k > 3) { const m = med([hist[k - 3], hist[k - 2], hist[k - 1], hist[k + 1], hist[k + 2], hist[k + 3]]); if (hist[k] > m * 1.6 + 110) { out.pops.push([hist[k] - m, info[k]]); if (caught.length < 6) caught.push({ label: info[k] + ' ' + (hist[k] - m) + 'px', f: ring.slice(ring.length - 5, ring.length - 2) }); } }
      if (Math.hypot(A.x - px, A.z - pz) > .26) out.teleports++; if (Math.abs(A.h - ph) > .13 && !A.spin) out.spins++; px = A.x; pz = A.z; ph = A.h;
      const co = Math.cos(A.h), si = Math.sin(A.h), feet = ['fl', 'fr', 'hl', 'hr'].map(n => ({ u: v[n + 'u'] + v.lift, x: A.x + v[n + 'f'] * co - v[n + 's'] * si, z: A.z + v[n + 'f'] * si + v[n + 's'] * co }));
      if (last && !A.spin && A.state !== 'spin' && A.state !== 'flop') feet.forEach((f, j) => { if (f.u < .015 && last[j].u < .015) { const m = Math.hypot(f.x - last[j].x, f.z - last[j].z); slide += m; sn++; out.worstSlide = Math.max(out.worstSlide, +m.toFixed(3)); } }); last = feet;
    }
    dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
  }
  // show frame before, frame of the jump, and what changed
  if (caught.length) {
    let e = document.getElementById('caught'); if (!e) { e = document.createElement('canvas'); e.id = 'caught'; e.style.cssText = 'position:fixed;inset:0;z-index:9;width:auto;height:auto'; document.body.append(e); }
    e.width = 3 * 400; e.height = caught.length * 260; const q = e.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, e.width, e.height);
    caught.forEach((k, r) => { const [a, b] = k.f, im = [a.s, b.s, new Uint8ClampedArray(a.s)]; for (let i = 0; i < b.s.length; i += 4) { const d = Math.abs(a.s[i] - b.s[i]) + Math.abs(a.s[i + 1] - b.s[i + 1]) + Math.abs(a.s[i + 2] - b.s[i + 2]); im[2][i] = d > 36 ? 255 : 235; im[2][i + 1] = im[2][i + 2] = d > 36 ? 0 : 235; }
      im.forEach((d, j) => { const t = document.createElement('canvas'); t.width = t.height = N; t.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d), N, N), 0, 0); q.drawImage(t, 110, 130, 200, 170, j * 400, r * 260 + 20, 280, 238); });
      q.fillStyle = '#000'; q.font = '14px sans-serif'; q.fillText(k.label, 6, r * 260 + 14);
      out['delta' + r] = Object.keys(b.pose).map(n => [n, +(b.pose[n] - a.pose[n]).toFixed(3)]).filter(x => Math.abs(x[1]) > .03).map(x => x.join(':')).join(' ') + ' dh:' + (b.h - a.h).toFixed(3); });
  }
  Math.random = rnd; P.pause(false); out.slidePerSec = +(slide / sn * 60).toFixed(4);
  out.popCount = out.pops.length; out.pops = out.pops.sort((a, b) => b[0] - a[0]).slice(0, 14); return out;
};
