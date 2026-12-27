// 21. Climate-safe schools: real schools in flood-prone areas, scored and fitted to a budget.
import { drawMap, esc, load, xy } from '../../lib/kit.js';
import { frame, select, slider, number, onInput, num, fail, SRC, int, one, table, heat, sum, download } from '../../lib/proto.js';

const UP = [
  ['Raised classroom floor and store', 'flood', 9000, 0.5],
  ['Stronger roof', 'wind', 5000, 0.5],
  ['Shade, fans and cool roof paint', 'heat', 3500, 0.4],
];
const inside = (x, y, r) => {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  return hit;
};
export function mount(root) {
  const $ = frame(root, {
    title: 'Which schools should be made safe first?',
    kind: 'mixed',
    what: 'Schools, pupils and hazard scores are real. Upgrade costs and effects are assumptions.',
    problem: 'Money covers a few schools, and there is no shared way to choose them.',
    solution: 'Score each school for flood, wind and heat, then pick the upgrades that protect the most pupils for the money.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"><p class="dim">Matching schools to communes…</p></div><div class="key">Lower <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> Higher risk <i style="background:#fff"></i>Chosen</div></div>
<section><div id="card" aria-live="polite"></div>${number('cash', 'Budget (US$)', 100000, 0, 1e9, 1000)}<h3 style="margin-top:16px">What matters most</h3>${['Flood', 'Wind', 'Heat'].map((n, i) => slider('w' + i, n, 0, 3, 1)).join('')}</section></div><div id="list" style="margin-top:20px"></div><p><button type="button" id="csv" style="margin-top:12px">Download the plan (CSV)</button></p>`,
    limits: [
      'Only 1,761 schools in areas marked flood-prone in 2013 are listed, with 2012 pupil numbers. Many schools are missing.',
      'Hazard scores are for the whole commune, not the building. Visit a school before choosing it.',
      `Costs (US$${UP.map((u) => int(u[2])).join(', ')}) and the share of risk removed (50%, 50%, 40%) are placeholders.`,
      'The plan picks the best value first, which is quick but not always the perfect mix.',
      'To measure results, compare upgraded schools with similar ones that were not upgraded.',
    ],
    sources: 'Schools: <a href="https://data.opendevelopmentcambodia.net/dataset/schools-in-flood-prone-area-2013">Open Development Cambodia</a>, CC BY-SA. ' + SRC.ccri,
  });
  Promise.all([load('data/flood-access.json'), load('data/communes.json'), load('data/provinces.json')])
    .then(([A, C, P]) => {
      const boxes = C.features.filter((f) => f.properties.v).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(([r]) => ({ f, r, x0: Math.min(...r.map((c) => c[0])), x1: Math.max(...r.map((c) => c[0])), y0: Math.min(...r.map((c) => c[1])), y1: Math.max(...r.map((c) => c[1])) })));
      const S = A.schools.map(([x, y, n, d, p, kids], id) => {
        const b = boxes.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && inside(x, y, q.r)),
          v = b?.f.properties.v;
        return { id, x, y, n, d, p, kids: kids || 0, h: v && [v[1], v[2], v[3]] };
      }).filter((s) => s.h);
      const lost = A.schools.length - S.length;
      $('ctl').innerHTML = select('prov', 'Province', [['', 'All provinces'], ...[...new Set(S.map((s) => s.p))].sort()], 'Kandal');
      let zoom = 1,
        ready = false;
      const map = drawMap($('map'), P.features, { label: 'Schools coloured by risk', tip: (f) => esc(f.properties.adm1_name), pick: () => {}, zoomed: (z) => { zoom = z; ready && draw(); } });
      map.paint(() => '#1d3068');
      let plan = [];
      function draw() {
        const w = [0, 1, 2].map((i) => num($('w' + i))),
          tot = sum(w) || 1,
          rows = S.filter((s) => !$('prov').value || s.p === $('prov').value);
        rows.forEach((s) => (s.score = sum(s.h.map((h, i) => h * w[i])) / tot));
        const opts = rows.flatMap((s) => UP.map((u, i) => ({ s, u, gain: (s.kids * s.h[i] * w[i] * u[3]) / u[2] }))).filter((o) => o.gain > 0).sort((a, b) => b.gain - a.gain);
        let left = num($('cash'));
        plan = [];
        for (const o of opts) if (o.u[2] <= left) (left -= o.u[2]), plan.push(o);
        const on = new Map();
        plan.forEach((o) => on.set(o.s, [...(on.get(o.s) || []), o.u]));
        map.over.innerHTML = rows.map((s) => { const [x, y] = xy(s.x, s.y); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((on.has(s) ? 5 : 3) * Math.sqrt(zoom) * zoom ** 0.4).toFixed(2)}" fill="${heat(s.score / 10)}" ${on.has(s) ? 'stroke="#fff" stroke-width="${1.6 * zoom}"' : ''} data-h="${esc(`<b>${esc(s.n)}</b><br>${int(s.kids)} pupils, risk ${one(s.score)}`)}"/>`; }).join('');
        const kids = sum([...on.keys()].map((s) => s.kids));
        $('card').innerHTML = `<p><span class="big">${int(kids)}</span> pupils in ${on.size} school${on.size === 1 ? '' : 's'} get an upgrade</p><p class="dim">$${int(num($('cash')) - left)} used, $${int(left)} left. ${int(rows.length)} schools compared. ${lost} schools could not be matched to a scored commune.</p>`;
        $('list').innerHTML = '<h3>The plan</h3>' + table(['School', 'Pupils', 'Flood', 'Wind', 'Heat', 'Upgrades'], [...on].slice(0, 25).map(([s, u]) => [`${esc(s.n)}<br><span class="dim small">${esc(s.d)}, ${esc(s.p)}</span>`, int(s.kids), ...s.h.map((h) => one(h)), u.map((q) => esc(q[0])).join('<br>')])) + (on.size > 25 ? `<p class="dim">And ${on.size - 25} more in the download.</p>` : '');
      }
      $('csv').onclick = () => download('school-upgrade-plan.csv', [['school', 'district', 'province', 'pupils', 'upgrade', 'cost_usd'], ...plan.map((o) => [o.s.n, o.s.d, o.s.p, o.s.kids, o.u[0], o.u[2]])]);
      const focus = () => ($('prov').value ? map.zoomTo((f) => f.properties.adm1_name.replace(/ /g, '').toLowerCase() === $('prov').value.replace(/ /g, '').toLowerCase()) : map.reset());
      onInput(root, (e) => (e.target.id === 'prov' ? focus() : draw()));
      ready = true;
      focus();
    })
    .catch(fail(root));
}
