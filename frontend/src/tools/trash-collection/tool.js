// 26. Trash collection planner: how much is left behind in each province, and what a higher target would take.
import { esc, load } from '../../lib/kit.js';
import { frame, select, slider, number, onInput, num, setSlider, fail, SRC, int, one, sum, table, heat, provinces, provMap, download } from '../../lib/proto.js';

// Trucks and money needed to lift collection from today's tonnes to a target share.
export function plan({ made, taken, target, load, trips, cost }) {
  const extra = Math.max(0, (made * target) / 100 - taken);
  return { extra, loads: Math.ceil(extra / load), trucks: Math.ceil(extra / (load * trips)), year: extra * 365 * cost };
}
const MEASURES = { left: 'Left behind, tonnes a day', share: 'Share not collected, %', unserved: 'Districts with no service' };

export function mount(root) {
  const $ = frame(root, {
    title: 'Which province needs trash collection next?',
    kind: 'mixed',
    what: 'Trash made and collected is real, for 2021. Truck and cost figures are assumptions you can change.',
    problem: 'A collection rate alone hides the size of the gap, so money can go to the wrong place.',
    solution: 'Rank provinces by the tonnes left behind each day, then work out the trucks and money a target would take.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key">Less <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> More</div></div>
<section><div id="card" aria-live="polite"></div>${slider('target', 'Collection target', 5, 100, 60, 1, '%')}<div class="bar" style="margin-top:12px">${number('load', 'Tonnes in one truck load', 5, 0.5, 40)}${number('trips', 'Loads per truck each day', 2, 1, 10)}${number('cost', 'Cost to collect a tonne (US$)', 25, 0, 1000)}</div></section></div>
<h2 style="margin-top:28px">Provinces with the most left behind</h2><p class="dim" id="sum" style="margin:8px 0"></p><div id="rank"></div><p><button type="button" id="csv" style="margin-top:12px">Download the list (CSV)</button></p>`,
    limits: [
      'The figures cover city and district centres in 2021. Rural trash is not counted.',
      'Truck size, loads per day and cost are placeholders, not quotes. Ask a local operator before using them.',
      'The cost covers collection only. It leaves out buying trucks, landfill space and collecting fees.',
      'Collected trash still has to go somewhere. Many landfills are open dumps.',
    ],
    sources: SRC.trash + ' ' + SRC.adm,
  });
  Promise.all([load('data/trash.json'), provinces()])
    .then(([T, geo]) => {
      const name = Object.fromEntries(geo.features.map((f) => [f.properties.adm1_srcid, f.properties.adm1_name]));
      const rows = Object.entries(T.prov).map(([k, [cd, served, made, taken]]) => ({ k, n: name[k], made, taken, left: made - taken, share: 100 - (taken / made) * 100, unserved: cd - served }));
      rows.sort((a, b) => b.left - a.left);
      const all = sum(rows.map((r) => r.left));
      $('ctl').innerHTML = select('prov', 'Province', [...rows].sort((a, b) => a.n.localeCompare(b.n)).map((r) => [r.k, r.n]), 'KH14') + select('by', 'Colour the map by', Object.entries(MEASURES), 'left');
      const at = (k) => rows.find((r) => r.k === k);
      const pick = (k) => {
        $('prov').value = k;
        aim();
        draw();
      };
      const map = provMap($('map'), geo.features, 'Trash left behind by province', (k) => `<b>${esc(at(k).n)}</b><br>${int(at(k).left)} tonnes a day left behind<br>${int(at(k).taken)} of ${int(at(k).made)} collected`, pick);
      // Start each province from a target above what it already does.
      const aim = () => {
        const now = 100 - at($('prov').value).share;
        setSlider(root, 'target', now < 55 ? 60 : Math.min(100, Math.ceil((now + 5) / 5) * 5));
      };
      function draw() {
        const by = $('by').value,
          r = at($('prov').value),
          top = Math.max(...rows.map((x) => x[by]));
        map.paint((f) => heat(Math.sqrt(at(f.properties.adm1_srcid)[by] / top)));
        map.select((f) => f.properties.adm1_srcid === r.k);
        const p = plan({ made: r.made, taken: r.taken, target: num($('target')), load: num($('load')), trips: num($('trips')), cost: num($('cost')) });
        $('card').innerHTML = `<h2>${esc(r.n)}</h2><p style="margin-top:8px"><span class="big">${int(r.left)}</span> tonnes a day left behind</p><p class="dim">${int(r.taken)} of ${int(r.made)} tonnes collected, or ${int(100 - r.share)}%. ${r.unserved ? `${r.unserved} of ${r.unserved + T.prov[r.k][1]} districts have no service.` : 'Every district has some service.'}</p><p class="note">${p.extra ? `Reaching ${num($('target'))}% means <b>${one(p.extra)} more tonnes a day</b>: ${int(p.loads)} truck loads, about <b>${int(p.trucks)} truck${p.trucks === 1 ? '' : 's'}</b> and US$${int(p.year)} a year.` : `It already collects at least ${num($('target'))}%.`}</p>`;
        $('sum').textContent = `${int(all)} tonnes a day are left behind in total. The first five provinces hold ${int((sum(rows.slice(0, 5).map((x) => x.left)) / all) * 100)}% of it.`;
        $('rank').innerHTML = table(['Province', 'Left behind, t/day', 'Share of the national gap', 'Collected now'], rows.slice(0, 10).map((x) => [`<button type="button" data-p="${x.k}" aria-pressed="${x.k === r.k}">${esc(x.n)}</button>`, int(x.left), int((x.left / all) * 100) + '%', int(100 - x.share) + '%']));
      }
      $('rank').onclick = (e) => {
        const b = e.target.closest('[data-p]');
        if (b) pick(b.dataset.p);
      };
      $('csv').onclick = () => download('trash-collection.csv', [['Province', 'Made, t/day', 'Collected, t/day', 'Left behind, t/day', 'Collected, %'], ...rows.map((r) => [r.n, r.made, r.taken, r.left, Math.round(100 - r.share)])]);
      onInput(root, (e) => {
        if (e.target.id === 'prov') aim();
        draw();
      });
      aim();
      draw();
    })
    .catch(fail(root));
}
