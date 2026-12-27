// 13. Crop loss estimator: seasonal plant health against its own history, turned into a trial payout.
import { esc, load } from '../../lib/kit.js';
import { frame, select, slider, number, onInput, num, fail, SRC, int, one, provinces, provMap, clamp, mean, heat, bars, lines, download } from '../../lib/proto.js';

// Mean vegetation health from July to November, the main rice season.
export const season = (p, y) => mean(p.v.slice((y - 1984) * 12 + 6, (y - 1984) * 12 + 11));
export function mount(root) {
  const $ = frame(root, {
    title: 'How bad was the harvest season, and what should be paid?',
    kind: 'mixed',
    what: 'Plant health since 1984 is real. The link from plant health to crop loss is an assumption.',
    problem: 'Checking losses field by field is slow, so insurance and aid reach farmers late.',
    solution: 'Compare each season with the province’s own past and turn a poor season into a first loss estimate.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key">0% <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> 60% estimated loss</div><h3 style="margin-top:18px">July to November plant health</h3><div id="ch"></div></div>
<section><div id="card" aria-live="polite"></div><h3 style="margin-top:18px">Loss rule</h3>${slider('gap', 'Ignore drops smaller than', 0, 20, 5, 1, ' points')}${slider('sens', 'Loss for each point below that', 0.5, 5, 2, 0.5, '%')}<h3 style="margin-top:18px">Trial payout</h3><div class="bar">${number('ha', 'Insured area (ha)', 2, 0, 1e7)}${number('value', 'Insured value (US$ per ha)', 600, 0, 1e5)}</div>${slider('ded', 'Farmer carries the first', 0, 50, 20, 5, '%')}<div id="pay" aria-live="polite"></div><button type="button" id="csv">Download this season (CSV)</button></section></div>`,
    limits: [
      'The loss rule is not calibrated. It needs measured yields from real fields before anyone is paid from it.',
      'A province average hides single farms. A usable version needs 10 m satellite images for each field.',
      'Low plant health can also mean flooding, early harvest or a different crop.',
      'Tboung Khmum uses Kampong Cham’s series, which it was part of until 2013.',
    ],
    sources: [SRC.drought, SRC.adm].join(' '),
  });
  Promise.all([load('data/drought.json'), provinces()])
    .then(([D, geo]) => {
      const years = Array.from({ length: 43 }, (_, i) => 1984 + i);
      $('ctl').innerHTML = select('year', 'Season', [...years].reverse(), 2026) + select('prov', 'Province', Object.entries(D.prov).map(([k, p]) => [k, p.n]), 'KH02');
      const est = (k, y) => {
        const p = D.prov[k],
          base = mean(years.filter((x) => x !== y).map((x) => season(p, x))),
          v = season(p, y);
        if (v == null) return null;
        return { v, base, loss: clamp((base - v - num($('gap'))) * num($('sens')), 0, 100) };
      };
      const map = provMap(
        $('map'),
        geo.features,
        'Estimated crop loss by province',
        (k) => `<b>${esc(D.prov[k].n)}</b><br>${one(est(k, +$('year').value)?.loss)}% estimated loss`,
        (k) => {
          $('prov').value = k;
          draw();
        },
      );
      function draw() {
        const y = +$('year').value,
          k = $('prov').value,
          e = est(k, y);
        map.paint((f) => {
          const x = est(f.properties.adm1_srcid, y);
          return x && heat(x.loss / 60);
        });
        map.select((f) => f.properties.adm1_srcid === k);
        const s = years.map((x) => season(D.prov[k], x));
        lines($('ch'), years, [['Plant health', s, '#8fd18a']], { cut: e.base, cutName: 'Average of other years', mark: y - 1984, max: 100 });
        const worse = s.filter((x) => x != null && x < e.v).length;
        $('card').innerHTML = `<h2>${esc(D.prov[k].n)}, ${y}</h2><p style="margin-top:8px"><span class="big">${one(e.loss)}%</span> estimated loss</p><p class="dim">Plant health ${one(e.v)}, against ${one(e.base)} in other years. ${worse} of ${years.length - 1} other seasons were worse.</p>`;
        const insured = num($('ha')) * num($('value')),
          pay = insured * Math.max(0, e.loss - num($('ded')));
        $('pay').innerHTML = bars([['Insured', insured, '#6cc6ef', '$' + int(insured)], ['Payout', pay / 100, '#ffd166', '$' + int(pay / 100)]], insured);
      }
      $('csv').onclick = () => {
        const y = +$('year').value;
        download(`crop-loss-estimate-${y}.csv`, [['province', 'year', 'plant_health', 'usual', 'estimated_loss_percent'], ...Object.keys(D.prov).map((k) => { const e = est(k, y); return [D.prov[k].n, y, +e.v.toFixed(1), +e.base.toFixed(1), +e.loss.toFixed(1)]; })]);
      };
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
