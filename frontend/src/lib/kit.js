// Shared helpers for all tools: escaping, tooltip, loading, colour ramps and an SVG map.
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const fmt = (n) => (n == null ? 'no data' : Math.round(n).toLocaleString('en'));
const tip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tip' }));
export function showTip(e, html) {
  tip.innerHTML = html;
  tip.style.display = 'block';
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(4, Math.min(e.clientX + 14, innerWidth - r.width - 8)) + 'px';
  tip.style.top = (e.clientY + 18 + r.height > innerHeight ? e.clientY - r.height - 10 : e.clientY + 16) + 'px';
}
export const hideTip = () => (tip.style.display = 'none');
// Loads a JSON file once and shares it between tools. note(text) reports progress on big files.
const cache = new Map();
export function load(url, note) {
  if (!cache.has(url)) {
    const p = get(url, note);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url);
}
// Datasets come from the Laravel database. Trained model files are served as files.
// The static build has no Laravel and reads the same data as plain files.
export const STATIC = import.meta.env.MODE === 'static';
const FILES = /flood-(impact|mapper)/;
export const address = (url) =>
  STATIC ? `/${url}` : FILES.test(url) ? url.replace(/^data\//, '/api/files/') : url.replace(/^data\//, '/api/data/').replace(/\.json$/, '');
async function get(url, note) {
  const r = await fetch(address(url));
  if (!r.ok) throw Error(url + ' ' + r.status);
  if (!note || !r.body) return r.json();
  const rd = r.body.getReader(),
    a = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    a.push(value);
    n += value.length;
    note((n / 1e6).toFixed(1) + ' MB loaded');
  }
  return JSON.parse(await new Blob(a).text());
}
export function ramp(cs) {
  const p = cs.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  return (t) => {
    t = Math.max(0, Math.min(1, t)) * (p.length - 1);
    const i = Math.min(p.length - 2, t | 0),
      f = t - i;
    return 'rgb(' + p[i].map((v, k) => Math.round(v + (p[i + 1][k] - v) * f)) + ')';
  };
}
const W = 720,
  X0 = 102.3,
  KX = Math.cos((12.6 * Math.PI) / 180),
  S = W / ((107.65 - X0) * KX),
  Y0 = 14.72,
  H = Math.round((Y0 - 10.32) * S);
export const xy = (lon, lat) => [(lon - X0) * KX * S, (Y0 - lat) * S];
function pathOf(g) {
  const P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return P.map((p) =>
    p.map((r) => 'M' + r.map((c) => xy(c[0], c[1]).map((v) => v.toFixed(1))).join('L') + 'Z').join(''),
  ).join('');
}
// drawMap(host, features, {id, tip, pick, lines}) -> {paint(fn), select(id), zoomTo(ids)}
export function drawMap(host, fs, o) {
  host.classList.add('map');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><g class="a">${fs.map((f, i) => `<path data-i="${i}" d="${pathOf(f.geometry)}"/>`).join('')}</g><g>${(o.lines || []).map((f) => `<path class="ln" d="${pathOf(f.geometry)}"/>`).join('')}</g><g class="over"></g></svg>
  <div class="zoom"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button></div>`;
  const svg = host.querySelector('svg'),
    ps = [...svg.querySelectorAll('.a path')],
    over = svg.querySelector('.over');
  let vb = [0, 0, W, H],
    drag = null,
    moved = false;
  const set = (v) => {
    let w = Math.max(40, Math.min(W, v[2])),
      h = (w * H) / W;
    vb = [Math.max(0, Math.min(W - w, v[0])), Math.max(0, Math.min(H - h, v[1])), w, h];
    svg.setAttribute('viewBox', vb.join(' '));
    svg.style.touchAction = w < W ? 'none' : 'pan-y';
    o.zoomed?.(w / W);
  };
  const by = (f, cx = 0.5, cy = 0.5) => set([vb[0] + vb[2] * (1 - f) * cx, vb[1] + vb[3] * (1 - f) * cy, vb[2] * f]);
  const [a, b] = host.querySelectorAll('.zoom button');
  a.onclick = () => by(0.6);
  b.onclick = () => by(1 / 0.6);
  svg.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      by(e.deltaY > 0 ? 1.2 : 0.83, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
    { passive: false },
  );
  svg.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, ...vb];
    moved = false;
  };
  svg.onpointermove = (e) => {
    if (drag && e.buttons) {
      const k = vb[2] / svg.clientWidth,
        dx = e.clientX - drag[0],
        dy = e.clientY - drag[1];
      if (Math.hypot(dx, dy) > 4) {
        moved = true;
        if (vb[2] < W) set([drag[2] - dx * k, drag[3] - dy * k, vb[2]]);
      }
    }
    const t = e.target,
      h = t.dataset?.h;
    if (h) showTip(e, h);
    else if (t.dataset?.i) showTip(e, o.tip(fs[t.dataset.i]));
    else hideTip();
  };
  svg.onpointerup = () => (drag = null);
  svg.onpointerleave = () => {
    drag = null;
    hideTip();
  };
  svg.onclick = (e) => {
    if (!moved && e.target.dataset?.i) o.pick?.(fs[e.target.dataset.i]);
  };
  return {
    over,
    paint: (fn) => ps.forEach((p, i) => p.setAttribute('fill', fn(fs[i]) || 'var(--none)')),
    select: (t) =>
      ps.forEach((p, i) => {
        const on = t(fs[i]);
        p.classList.toggle('on', on);
        if (on) p.parentNode.append(p);
      }),
    zoomTo: (t) => {
      let q = [1e9, 1e9, -1e9, -1e9];
      ps.forEach((p) => {
        if (!t(fs[p.dataset.i])) return;
        const b = p.getBBox();
        q = [Math.min(q[0], b.x), Math.min(q[1], b.y), Math.max(q[2], b.x + b.width), Math.max(q[3], b.y + b.height)];
      });
      if (q[2] < 0) return set([0, 0, W]);
      const w = Math.max(q[2] - q[0], ((q[3] - q[1]) * W) / H) * 1.15;
      set([(q[0] + q[2] - w) / 2, (q[1] + q[3] - (w * H) / W) / 2, w]);
    },
    reset: () => set([0, 0, W]),
  };
}
