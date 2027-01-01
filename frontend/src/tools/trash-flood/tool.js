// 27. Trash and flood overlap: uncollected trash beside the share of people exposed to floods.
import { esc, load } from '../../lib/kit.js';
import { frame, select, onInput, fail, SRC, int, one, table, heat, provinces, provMap } from '../../lib/proto.js';

// Adds district flood figures up to provinces. col is 1 for the 10-year flood and 2 for the 100-year flood.
export function exposed(districts, col) {
  const out = {};
  for (const [id, v] of Object.entries(districts)) {
    if (v[0] == null || v[col] == null) continue;
    const p = (out['KH' + id.slice(0, 2)] ??= { people: 0, wet: 0 });
    p.people += v[0];
    p.wet += v[col];
  }
  return out;
}
// 0 to 100. Both must be high for a high score, because they are multiplied.
export const overlap = (left, share, maxLeft, maxShare) => 100 * Math.sqrt((left / maxLeft) * (share / maxShare));

export function mount(root) {
  const $ = frame(root, {
    title: 'Where do uncollected trash and floods meet?',
    kind: 'real',
    what: 'Trash is for 2021 and flood exposure is modelled. The combined score is ours.',
    problem: 'Trash left in streets and drains can be carried off by floodwater, but trash and flood plans are made apart.',
    solution: 'Put both on one map, so clean-up before the rains can start where the two overlap most.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key">Lower <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> Higher</div></div><section id="card" aria-live="polite"></section></div>
<h2 style="margin-top:28px">Clean up here before the rains</h2><div id="rank" style="margin-top:8px"></div>`,
    limits: [
      'This shows two problems in the same province. It does not prove that trash blocks drains there or makes floods worse.',
      'The score is the square root of uncollected tonnes times the share of people exposed, each compared with the highest province. It has not been checked against real events.',
      'Trash figures cover city and district centres only, while flood figures cover whole provinces. The two may be in different places.',
      'Some newer districts have no flood figures and are left out of the province totals.',
    ],
    sources: SRC.trash + ' Floods: <a href="https://data.humdata.org/dataset/cambodia---risk-assessment-indicators">HeiGIT</a>, people exposed to at least 30 cm of water, CC BY-SA. ' + SRC.adm,
  });
  Promise.all([load('data/trash.json'), load('data/flood-access.json'), provinces()])
    .then(([T, F, geo]) => {
      let cur = 'KH14';
      $('ctl').innerHTML = select('size', 'Flood size', [[1, '10-year flood'], [2, '100-year flood']]) + select('by', 'Colour the map by', [['score', 'Overlap score'], ['left', 'Uncollected trash'], ['share', 'People exposed to floods']]);
      const map = provMap($('map'), geo.features, 'Overlap of trash and floods by province', (k) => `<b>${esc(R[k].n)}</b><br>Score ${int(R[k].score)}<br>${int(R[k].left)} tonnes a day uncollected<br>${int(R[k].share)}% of people exposed`, (k) => {
        cur = k;
        draw();
      });
      let R;
      function draw() {
        const wet = exposed(F.d, +$('size').value);
        R = Object.fromEntries(geo.features.map((f) => {
          const k = f.properties.adm1_srcid,
            [, , made, taken] = T.prov[k];
          return [k, { k, n: f.properties.adm1_name, left: made - taken, share: (wet[k].wet / wet[k].people) * 100, wet: wet[k].wet }];
        }));
        const rows = Object.values(R),
          max = (key) => Math.max(...rows.map((r) => r[key])),
          top = { left: max('left'), share: max('share') };
        for (const r of rows) r.score = overlap(r.left, r.share, top.left, top.share);
        top.score = max('score');
        rows.sort((a, b) => b.score - a.score);
        const by = $('by').value,
          c = R[cur];
        map.paint((f) => heat(R[f.properties.adm1_srcid][by] / top[by]));
        map.select((f) => f.properties.adm1_srcid === cur);
        $('card').innerHTML = `<h2>${esc(c.n)}</h2><p style="margin-top:8px"><span class="big">${int(c.score)}</span> out of 100, rank ${rows.indexOf(c) + 1} of ${rows.length}</p>${table(['', 'This province', 'Highest'], [['Uncollected trash', int(c.left) + ' t a day', int(top.left) + ' t a day'], ['People exposed', one(c.share) + '%', one(top.share) + '%'], ['Number exposed', int(c.wet), int(max('wet'))]])}`;
        $('rank').innerHTML = table(['Province', 'Score', 'Uncollected, t/day', 'People exposed'], rows.slice(0, 8).map((r) => [`<button type="button" data-p="${r.k}" aria-pressed="${r.k === cur}">${esc(r.n)}</button>`, int(r.score), int(r.left), int(r.share) + '%']));
      }
      $('rank').onclick = (e) => {
        const b = e.target.closest('[data-p]');
        if (b) (cur = b.dataset.p), draw();
      };
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
