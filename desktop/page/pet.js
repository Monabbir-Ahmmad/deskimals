/* The desktop app's side of the page: turns the real mouse pointer into mouse moves for the pet.
   src/main.rs calls the functions in window.desk. */
(() => {
'use strict';
const P = window.Panda, { A, cfg } = P, clamp = Rig.clamp, unit = () => P.S / Math.min(devicePixelRatio || 1, 2);
cfg.yarn = false; cfg.theme = 'custom'; cfg.custom = '#8a8f99'; P.ground();      // no yarn, and shadows that suit any wallpaper

// The pet sits next to the pointer, not on it, so it never hides what you are about to click.
let side = -1;
function beside(x, y) {
  const u = unit(), px = A.x * u;
  if (Math.abs(px - x) > 3 * u) side = px < x ? -1 : 1;
  if (x < 3 * u) side = 1; else if (x > innerWidth - 3 * u) side = -1;
  return [clamp(x + side * 1.8 * u, 0, innerWidth - 1), clamp(y + 1.1 * u, 0, innerHeight - 1)];
}
window.desk = {
  pointer(x, y) { const [clientX, clientY] = beside(x, y); dispatchEvent(new MouseEvent('mousemove', { clientX, clientY })); },
  settings(s) { Rig.setKind(s.animal); const again = cfg.size !== s.size; cfg.size = s.size; cfg.speed = s.speed; if (again) P.resize(); P.pause(s.hidden); P.refresh(); },
  // Following the pointer to another screen: the window moves there, and the pet runs in from the nearest edge.
  enter(fx, fy, w, h) {
    const until = performance.now() + 600; document.body.style.opacity = 0;
    (function look() {
      if ((Math.abs(innerWidth - w) > 2 || Math.abs(innerHeight - h) > 2) && performance.now() < until) return setTimeout(look, 16);
      P.resize(); A.x = fx * innerWidth / unit(); A.z = fy * innerHeight / (unit() * Rig.SP); P.resize(); document.body.style.opacity = 1;
    })();
  },
  // for --check: where the pet is, and how much of its picture is filled
  report() {
    const c = document.getElementById('fg'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let drawn = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 200) drawn++;
    window.__TAURI__.core.invoke('report', { report: { x: A.x * unit(), w: innerWidth, h: innerHeight, drawn, total: px.length / 4, is3d: Rig.is3d(), why: Rig.error3d || '' } });
  }
};

const menu = document.createElement('select'); Rig.fillMenu(menu);
Rig.ready.then(() => window.__TAURI__.core.invoke('ready', { groups: [...menu.children].map(g => ({ name: g.label, animals: [...g.children].map(o => ({ id: o.value, name: o.text })) })) }));
})();
