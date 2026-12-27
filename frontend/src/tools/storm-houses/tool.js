// 2. Storm-safe houses: where wind risk is high, and what gust would lift each kind of roof.
import { drawMap, esc, load, ramp } from '../../lib/kit.js';
import { frame, slider, number, select, onInput, num, fail, SRC, table, int, one, bars, replay, mean } from '../../lib/proto.js';

const FIX = [
  ['Nails only', 0.6, 0],
  ['Screws with washers', 1.3, 60],
  ['Screws and metal straps', 2.2, 140],
  ['Screws, straps and extra battens', 3, 260],
];
export function mount(root) {
  const $ = frame(root, {
    title: 'Which cheap roof fix keeps the roof on?',
    kind: 'mixed',
    what: 'Storm scores and 2026 gusts are real. Roof strengths and costs are assumptions to replace with test results.',
    problem: 'Sudden winds tear off light metal roofs, and families rebuild them the same way.',
    solution: 'Find communes with high wind scores and poor households, then compare the gust each roof could survive.',
    body: `<div class="bar" id="pv"></div><div class="tool"><div><div id="map"><p class="dim">Loading the map…</p></div><div class="key">Lower <span class="g" style="background:linear-gradient(90deg,#1d3068,#7b62c9,#e2d4ff)"></span> Higher storm and livelihood score</div><div id="top" style="margin-top:18px"></div></div>
<section><h2>Roof test bench</h2>${slider('age', 'Strength lost to rust and age', 0, 70, 20, 5, '%')}${slider('cp', 'Wind suction factor', 0.8, 2.4, 1.4, 0.1)}<div id="roof" style="margin-top:12px"></div>
<h3 style="margin-top:20px">Budget</h3>${number('cash', 'Budget (US$)', 20000, 0, 1e8, 100)}<div id="buy" style="margin-top:12px" aria-live="polite"></div></section></div>`,
    limits: [
      'Pressure is 0.613 × gust² × the suction factor. The strengths (0.6 to 3 kPa) and prices are placeholders until roofs are tested.',
      'Model gusts are averages over a wide area. A local storm can be much stronger.',
      'A roof fix only helps if the walls and posts hold too. Ask a structural engineer before building.',
    ],
    sources: [SRC.ccri, SRC.wx, SRC.adm].join(' '),
  });
  Promise.all([load('data/communes.json'), load('data/provinces.json'), replay()])
    .then(([c, p, w]) => {
      const fs = c.features,
        colour = ramp(['#1d3068', '#7b62c9', '#e2d4ff']),
        score = (f) => f.properties.v && Math.sqrt(f.properties.v[2] * f.properties.v[7]);
      $('pv').innerHTML = select('prov', 'Province', [...new Set(fs.map((f) => f.properties.p))].sort(), 'Prey Veng');
      const map = drawMap($('map'), fs, {
        label: 'Storm wind and livelihood score by commune',
        lines: p.features,
        tip: (f) => `<b>${esc(f.properties.n)}</b><br>${esc(f.properties.d)}<br>Storm wind ${f.properties.v?.[2] ?? 'no data'}, livelihoods ${f.properties.v?.[7] ?? 'no data'}`,
        pick: (f) => {
          $('prov').value = f.properties.p;
          draw();
        },
      });
      map.paint((f) => score(f) != null && colour(score(f) / 10));
      function draw() {
        const name = $('prov').value,
          rows = fs.filter((f) => f.properties.p === name && f.properties.v).sort((a, b) => score(b) - score(a)),
          wx = Object.values(w.prov).find((x) => x.n === name),
          keep = 1 - num($('age')) / 100,
          fail = FIX.map(([, k]) => Math.sqrt((k * keep * 1000) / (0.613 * num($('cp')))) * 3.6);
        $('top').innerHTML = `<h3>Survey these communes first in ${esc(name)}</h3>` + table(['Commune', 'Storm', 'Livelihoods', 'Score'], rows.slice(0, 6).map((f) => [esc(f.properties.n), one(f.properties.v[2]), one(f.properties.v[7]), `<b>${one(score(f))}</b>`]));
        $('roof').innerHTML =
          bars(FIX.map(([n], i) => [n, fail[i], '#a08be6', int(fail[i])]), 260) +
          `<p class="small dim">Gust in km/h that would lift the roof. The strongest model gust in ${esc(name)} in 2026 was <b>${int(Math.max(...wx.gust.filter((g) => g != null)))} km/h</b>, and the average day reached ${int(mean(wx.gust))}.</p>`;
        $('buy').innerHTML = table(['Fix', 'US$ a house', 'Houses', 'Extra gust'], FIX.slice(1).map(([n, , cost], i) => [esc(n), cost, int(Math.floor(num($('cash')) / cost)), `+${int(fail[i + 1] - fail[0])} km/h`]));
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
