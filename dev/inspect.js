/* Test helper, not part of the wallpaper. Draws every clip from many angles and looks for flaws:
   scrap = a tiny loose patch of pale colour, gap = a hole showing the outline inside the body, loose = a detached piece, jump = a sudden change between frames. */
window.inspect = async function ({ kind = 'cat', clips, angles = 24, fps = 20, S = 40, sheet = 20 } = {}) {
  Rig.setKind(kind); const N = Math.round(S * 9), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), C = Rig.COL, fur = hex(C.fur), pale = hex(C.dark), out = hex(C.outline);
  const near = (r, gg, b, q, d) => Math.abs(r - q[0]) + Math.abs(gg - q[1]) + Math.abs(b - q[2]) < d;
  const cls = new Uint8Array(N * N), seen = new Uint8Array(N * N), stack = new Int32Array(N * N), found = [], tally = {}; let drawn = 0;
  const shoot = (clip, t, deg) => { g.clearRect(0, 0, N, N); Viewer.draw(g, clip, t, deg, N / 2, N * .62, S, false); drawn++; return g.getImageData(0, 0, N, N).data; };
  const blobs = want => { const r = []; seen.fill(0); for (let i = 0; i < cls.length; i++) { if (cls[i] !== want || seen[i]) continue; let n = 0, top = 0, open = false, sx = 0, sy = 0, core = 0, pink = 0; stack[top++] = i; seen[i] = 1; while (top) { const p = stack[--top], x = p % N, y = (p / N) | 0; n++; sx += x; sy += y; if (cls[p - 1] === want && cls[p + 1] === want && cls[p - N] === want && cls[p + N] === want) core++; for (const q of [p - 1, p + 1, p - N, p + N]) { if (q < 0 || q >= cls.length) { open = true; continue; } if (cls[q] === 0) open = true; if (cls[q] === 4) pink++; if (cls[q] === want && !seen[q]) { seen[q] = 1; stack[top++] = q; } } } r.push({ n, open, core, pink, x: Math.round(sx / n), y: Math.round(sy / n) }); } return r; };
  const note = (type, clip, t, deg, size, x, y) => { found.push({ type, clip, t: +t.toFixed(3), deg, size: Math.round(size), x, y }); const k = type + ' ' + clip; tally[k] = (tally[k] || 0) + 1; };
  for (const clip of clips || Object.keys(Viewer.CLIPS)) {
    const dur = Viewer.CLIPS[clip].dur, F = Math.max(6, Math.round(dur * fps));
    for (let a = 0; a < angles; a++) {
      const deg = a * 360 / angles; let prev = null; const d = []; await new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
      for (let f = 0; f < F; f++) {
        const t = f / F * dur, px = shoot(clip, t, deg); let diff = 0;
        for (let i = 0, p = 0; i < cls.length; i++, p += 4) {
          const r = px[p], gg = px[p + 1], b = px[p + 2], al = px[p + 3];
          if (prev && Math.abs(r - prev[p]) + Math.abs(gg - prev[p + 1]) + Math.abs(b - prev[p + 2]) + Math.abs(al - prev[p + 3]) > 60) diff++;
          if (al < 200) { cls[i] = 0; continue; }
          if (near(r, gg, b, out, 14)) { cls[i] = 1; continue; }
          const k = (r - fur[0]) / (pale[0] - fur[0]), off = Math.abs(r - (fur[0] + (pale[0] - fur[0]) * k)) + Math.abs(gg - (fur[1] + (pale[1] - fur[1]) * k)) + Math.abs(b - (fur[2] + (pale[2] - fur[2]) * k));
          cls[i] = k > .30 && k < 1.08 && off < 24 ? 3 : r > 200 && r - b > 30 && gg < 215 ? 4 : 2;
        }
        for (const b of blobs(3)) if (!b.pink && b.core >= 1 && b.n < S * S * .016) note('scrap', clip, t, deg, b.n, b.x, b.y);
        for (const b of blobs(1)) if (!b.open && b.core >= 1) note('gap', clip, t, deg, b.n, b.x, b.y);
        for (let i = 0; i < cls.length; i++) if (cls[i]) cls[i] = 9; const parts = blobs(9).filter(b => b.n > S * S * .01); if (parts.length > 1) { const p = parts.sort((m, n) => m.n - n.n)[0]; note('loose', clip, t, deg, p.n, p.x, p.y); }
        d.push(prev ? diff : 0); prev = px;
      }
      for (let i = 3; i < d.length - 3; i++) { const m = [d[i - 3], d[i - 2], d[i - 1], d[i + 1], d[i + 2], d[i + 3]].sort((p, q) => p - q)[3]; if (d[i] > m * 1.7 + S * S * .12) note('jump', clip, i / F * dur, deg, d[i] - m); }
    }
  }
  // one picture per distinct problem, biggest groups first
  const groups = {}; for (const f of found) { const k = f.type + '|' + f.clip + '|' + Math.round(f.deg / 45); (groups[k] = groups[k] || []).push(f); }
  const list = Object.values(groups).sort((a, b) => b.length - a.length).slice(0, sheet), W = 5, cell = 330, big = document.createElement('canvas'); big.width = W * cell; big.height = Math.ceil(list.length / W) * cell; const q = big.getContext('2d'); q.fillStyle = '#ebebeb'; q.fillRect(0, 0, big.width, big.height);
  list.forEach((l, i) => { const f = l[l.length >> 1], x = (i % W) * cell, y = Math.floor(i / W) * cell, Z = 62; Viewer.draw(q, f.clip, f.t, f.deg, x + cell / 2, y + cell * .74, Z, false); q.strokeStyle = '#f0f'; q.lineWidth = 2; q.beginPath(); q.arc(x + cell / 2 + (f.x - N / 2) * Z / S, y + cell * .74 + (f.y - N * .62) * Z / S, 20, 0, 7); if (f.x != null) q.stroke(); q.fillStyle = '#222'; q.font = '13px sans-serif'; q.fillText(`${f.type} x${l.length}  ${f.clip} ${f.deg}deg ${f.t}s`, x + 6, y + 16); });
  window.__shot = big; return { drawn, problems: found.length, tally: Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 40), groups: list.map(l => [l[0].type, l[0].clip, l.length, [...new Set(l.map(f => f.deg))].join('/')].join(' ')) };
};
