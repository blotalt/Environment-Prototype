// Flood impact predictor. mount() receives a detached element that already holds view.html.
import { esc, load, ramp, drawMap, xy } from '../../lib/kit.js';

export function mount(root) {
  const $ = (i) => root.querySelector('#' + i);

  const col = ramp(['#22356f', '#7a4a86', '#d8553f', '#ffd166']);
  let M,
    fs,
    m,
    mode = 'what';
  const sel = new Set();
  const pct = (x) => Math.round(x * 100) + '%';
  const pred = (p, k) => {
    const [a, b, c] = M.coef,
      q = (k - 52) / 10;
    return 1 / (1 + Math.exp(-(M.int + a * M.b[p] + (M.river.includes(p) ? b : c) * q)));
  };
  function draw() {
    const k = +$('flow').value,
      y = +$('yr').value,
      W = mode === 'what';
    $('sl').hidden = !W;
    $('yl').hidden = W;
    let P,
      act = {};
    if (W) {
      P = Object.keys(M.b).map((p) => [p, pred(p, k)]);
      $('fo').textContent = k.toLocaleString('en', { minimumFractionDigits: 1 }) + ' thousand m³ per second';
      const n = Object.entries(M.k)
        .sort((a, b) => Math.abs(a[1] - k) - Math.abs(b[1] - k))
        .slice(0, 2);
      $('near').textContent =
        'Closest past years: ' +
        n.map((a) => `${a[0]} (${a[1]} thousand)`).join(' and ') +
        '. The average peak from 1996 to 2016 was ' +
        (Object.values(M.k).reduce((a, b) => a + b) / 21).toFixed(0) +
        ' thousand.';
      $('lh').textContent = `About ${Math.round(P.reduce((s, a) => s + a[1], 0))} provinces with serious damage`;
      $('ls').textContent = 'Chance per province, highest first.';
    } else {
      P = M.rows
        .filter((r) => r[1] === y)
        .map((r) => {
          act[r[0]] = r[3];
          return [r[0], r[2]];
        });
      const n = Object.values(act).reduce((a, b) => a + b),
        e = P.reduce((s, a) => s + a[1], 0);
      $('lh').textContent = `${y}: ${n} provinces had serious damage`;
      $('ls').textContent =
        `The model expected about ${Math.round(e)}, from a peak of ${M.k[y]} thousand m³ per second. ● marks recorded serious damage.`;
    }
    P.sort((a, b) => b[1] - a[1]);
    const o = Object.fromEntries(P);
    $('list').innerHTML =
      P.slice(0, sel.has('all') ? 99 : 12)
        .map(
          (a) =>
            `<div class="row"><span>${act[a[0]] ? '<span style="color:var(--hot)" title="Recorded serious damage">●</span> ' : ''}${esc(a[0])}</span><span class="t"><i style="width:${a[1] * 100}%;background:${col(a[1] / 0.95)}"></i></span><span>${pct(a[1])}</span></div>`,
        )
        .join('') +
      `<button type="button" id="more" style="margin-top:10px">${sel.has('all') ? 'Show the top 12' : 'Show all 24'}</button>`;
    $('more').onclick = () => {
      sel.has('all') ? sel.delete('all') : sel.add('all');
      draw();
    };
    m.paint((f) => {
      const v = o[f.properties.adm1_name];
      return v == null ? null : col(v / 0.95);
    });
    m.over.innerHTML = W
      ? ''
      : fs
          .filter((f) => act[f.properties.adm1_name])
          .map((f) => {
            const r = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
              .map((p) => p[0])
              .sort((a, b) => b.length - a.length)[0];
            const xs = r.map((c) => c[0]),
              ys = r.map((c) => c[1]);
            const [x, y] = xy((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
            return `<circle cx="${x}" cy="${y}" r="7" fill="#ff6b4a" stroke="#fff" stroke-width="2" pointer-events="none"/>`;
          })
          .join('');
    $('key').innerHTML =
      `0% <span class="g" style="background:linear-gradient(90deg,${[0, 0.33, 0.66, 1].map(col).join()})"></span> 95% chance <i style="background:var(--none)"></i>No separate record${W ? '' : ' <i style="background:#ff6b4a;border:2px solid #fff;border-radius:50%;width:14px;height:14px"></i>Serious damage recorded'}`;
    tipv = o;
  }
  let tipv = {};
  Promise.all([load('data/flood-impact.json'), load('data/provinces.json')])
    .then(([a, g]) => {
      M = a;
      fs = g.features;
      m = drawMap($('map'), fs, {
        label: 'Map of provinces coloured by chance of serious flood damage',
        tip: (f) =>
          `<b>${esc(f.properties.adm1_name)}</b><br>${tipv[f.properties.adm1_name] == null ? 'Counted inside Kampong Cham in these records' : pct(tipv[f.properties.adm1_name]) + ' chance of serious damage'}`,
      });
      $('yr').innerHTML = Object.keys(M.k)
        .map((y) => `<option>${y}</option>`)
        .join('');
      $('yr').value = '2011';
      $('mode').onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        mode = b.dataset.m;
        for (const q of $('mode').children) q.ariaPressed = q === b;
        draw();
      };
      $('flow').oninput = $('yr').onchange = draw;
      draw();
      $('cal').innerHTML =
        `<table><thead><tr><th>Average prediction</th><th>Share that had serious damage</th><th class="n">Province-years</th></tr></thead><tbody>${M.cal.map((c) => `<tr><td>${pct(c[1])}</td><td><b>${pct(c[2])}</b></td><td class="n">${c[0]}</td></tr>`).join('')}</tbody></table>`;
    })
    .catch((e) => ($('list').textContent = 'The data did not load (' + e.message + '). Reload the page to try again.'));
}
