// Commune risk map. mount() receives a detached element that already holds view.html.
import { esc, load, ramp, drawMap } from '../../lib/kit.js';

export function mount(root) {
  const $ = (i) => root.querySelector('#' + i);

  const wait = $('wait'),
    R = {
      risk: ramp(['#22356f', '#7a4a86', '#d8553f', '#ffd166']),
      1: ramp(['#1d3068', '#2f7fc4', '#a9ecff']),
      0: ramp(['#1d3068', '#a8692f', '#ffd58a']),
      2: ramp(['#1d3068', '#7b62c9', '#e2d4ff']),
      9: ramp(['#1d3068', '#b0477f', '#ffc2dc']),
    };
  const nm = {
    risk: 'Combined risk',
    1: 'Flood',
    0: 'Drought',
    2: 'Storm wind',
    9: 'Child vulnerability',
    dis: 'Flood sources',
  };
  let fs,
    m,
    cur,
    layer = 'risk',
    w = { 0: 1, 1: 1, 2: 1 };
  const haz = (v) => {
    const s = w[0] + w[1] + w[2];
    return s ? (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / s : 0;
  };
  const risk = (v) => Math.sqrt(haz(v) * v[9]);
  const dis = (p) => (p.v && p.w != null ? (p.v[1] >= 7 && p.w <= 1 ? 1 : p.v[1] <= 1 && p.w >= 15 ? 2 : 0) : null);
  const val = (p) => (!p.v ? null : layer === 'risk' ? risk(p.v) : layer === 'dis' ? dis(p) : p.v[layer]);
  const col = (f) => {
    const x = val(f.properties);
    return x == null ? null : layer === 'dis' ? ['#22356f', '#4fc1c6', '#ff6b4a'][x] : R[layer](x / 10);
  };
  const one = (x) => (x == null ? 'no data' : x.toFixed(1));
  function key() {
    $('key').innerHTML =
      layer === 'dis'
        ? '<i style="background:#4fc1c6"></i>UNICEF high, WFP near zero <i style="background:#ff6b4a"></i>WFP high, UNICEF near zero <i style="background:#22356f"></i>No strong conflict <i style="background:var(--none)"></i>Missing a score'
        : `0 <span class="g" style="background:linear-gradient(90deg,${[0, 0.25, 0.5, 0.75, 1].map(R[layer]).join()})"></span> 10 &nbsp; <i style="background:var(--none)"></i>No score`;
  }
  const row = (n, x, c) =>
    `<div class="row"><span>${n}</span><span class="t"><i style="width:${(x || 0) * 10}%;background:${c}"></i></span><span>${one(x)}</span></div>`;
  function card() {
    const p = cur.properties,
      v = p.v;
    let h = `<h2>${esc(p.n)}</h2><p class="dim">${esc(p.d)}, ${esc(p.p)}</p>`;
    if (!v) h += '<p class="note">No UNICEF score could be matched to this commune, so it is left blank.</p>';
    else {
      const r = risk(v),
        all = fs.filter((f) => f.properties.v).map((f) => risk(f.properties.v)),
        rk = all.filter((x) => x > r + 1e-9).length + 1;
      const parts = [
        ['flood', v[1], w[1]],
        ['drought', v[0], w[0]],
        ['storm wind', v[2], w[2]],
      ]
        .filter((a) => a[2] && a[1] >= 5)
        .sort((a, b) => b[1] * b[2] - a[1] * a[2])
        .map((a) => a[0]);
      const vn = [
        ['child health and nutrition', v[4]],
        ['water and sanitation', v[5]],
        ['education', v[6]],
        ['livelihoods', v[7]],
        ['child protection', v[8]],
      ].sort((a, b) => b[1] - a[1]);
      h += `<p style="margin:14px 0 4px"><span class="big">${one(r)}</span> <span class="dim">out of 10, rank ${rk.toLocaleString('en')} of ${all.length.toLocaleString('en')}</span></p><p>${parts.length ? 'Main hazards: ' + parts.join(', ') + '.' : 'No hazard scores 5 or more.'} Weakest area for children: ${vn[0][0]}.</p>
 <h3 style="margin-top:16px">Hazards</h3>${row('Flood', v[1], '#6cc6ef')}${row('Drought', v[0], '#e0a04f')}${row('Storm wind', v[2], '#a08be6')}
 <h3 style="margin-top:14px">Child vulnerability ${one(v[9])}</h3>${vn.map((a) => row(a[0][0].toUpperCase() + a[0].slice(1), a[1], '#e07aa8')).join('')}
 <p class="small dim" style="margin-top:10px">${v[13].toLocaleString('en')} children under 18. WFP flood index: ${p.w == null ? 'no data' : p.w + ' of 100'}.${dis(p) ? ' <b style="color:var(--hot)">The two flood sources disagree here.</b>' : ''} UNICEF's own overall score, which also counts heat, disease and air pollution, is ${one(v[11])}.</p>`;
    }
    $('card').innerHTML = h;
    m.select((f) => f === cur);
  }
  function top() {
    const pv = $('prov').value,
      a = fs
        .filter((f) => f.properties.v && (!pv || f.properties.p === pv))
        .sort((x, y) => risk(y.properties.v) - risk(x.properties.v))
        .slice(0, 10);
    $('ln').textContent = (pv || 'All Cambodia') + ', with the current weights. Select a row to see why.';
    $('top').innerHTML = a
      .map(
        (f) =>
          `<tr class="pick" tabindex="0" data-c="${esc(f.properties.c)}"><td>${esc(f.properties.n)}<br><span class="dim small">${esc(f.properties.d)}</span></td><td>${esc(f.properties.p)}</td><td class="n">${one(risk(f.properties.v))}</td></tr>`,
      )
      .join('');
    return a[0];
  }
  const pick = (f) => {
    cur = f;
    card();
  };
  function draw() {
    m.paint(col);
    key();
    top();
    card();
  }
  Promise.all([
    load('data/communes.json', (t) => (wait.textContent = 'Loading commune boundaries, ' + t)),
    load('data/provinces.json'),
  ])
    .then(([g, a]) => {
      fs = g.features;
      m = drawMap($('map'), fs, {
        label: 'Map of Cambodian communes coloured by risk',
        lines: a.features,
        pick,
        tip: (f) =>
          `<b>${esc(f.properties.n)}</b><br>${esc(f.properties.d)}, ${esc(f.properties.p)}<br>${layer === 'dis' ? `UNICEF flood ${f.properties.v ? one(f.properties.v[1]) : 'no data'} of 10, WFP ${f.properties.w ?? 'no data'} of 100` : nm[layer] + ' ' + one(val(f.properties))}`,
      });
      $('prov').innerHTML += [...new Set(fs.map((f) => f.properties.p))]
        .sort()
        .map((p) => `<option>${esc(p)}</option>`)
        .join('');
      $('names').innerHTML = fs.map((f) => `<option value="${esc(f.properties.n + ', ' + f.properties.d)}">`).join('');
      cur = top();
      draw();
      const go = (e) => {
        const r = e.target.closest('tr');
        if (r && (e.type === 'click' || e.key === 'Enter')) {
          pick(fs.find((f) => f.properties.c === r.dataset.c));
          $('card').scrollIntoView({ block: 'center' });
        }
      };
      $('top').onclick = go;
      $('top').onkeydown = go;
      $('layer').onchange = (e) => {
        layer = e.target.value;
        draw();
      };
      $('prov').onchange = (e) => {
        const p = e.target.value;
        p ? m.zoomTo((f) => f.properties.p === p) : m.reset();
        const t = top();
        if (t) pick(t);
      };
      $('find').oninput = (e) => {
        const q = e.target.value.toLowerCase().trim();
        if (q.length < 3) return;
        const f = fs.find((f) => (f.properties.n + ', ' + f.properties.d).toLowerCase() === q);
        if (f) {
          pick(f);
          m.zoomTo((x) => x.properties.d === f.properties.d && x.properties.p === f.properties.p);
        }
      };
      const ws = () => {
        for (const i of [0, 1, 2]) {
          w[i] = +$('w' + i).value;
          $('o' + i).textContent = ['off', 'normal', 'double', 'triple'][w[i]];
        }
        draw();
      };
      for (const i of [0, 1, 2]) $('w' + i).oninput = ws;
      $('reset').onclick = () => {
        for (const i of [0, 1, 2]) $('w' + i).value = 1;
        ws();
      };
      ws();
    })
    .catch((e) => (wait.textContent = 'The map data did not load (' + e.message + '). Reload the page to try again.'));
}
