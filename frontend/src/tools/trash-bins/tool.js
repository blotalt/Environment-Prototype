// 30. Phnom Penh cart planner: people per trash cart in each khan, and where new carts help most.
import { drawMap, esc, load } from '../../lib/kit.js';
import { frame, slider, onInput, num, fail, SRC, int, table, badge, heat, sum } from '../../lib/proto.js';

// Gives carts out one at a time to the khan with the most people per cart. No carts at all comes first.
export function share(khans, spare) {
  const out = khans.map((k) => ({ ...k, add: 0 }));
  const load = (k) => (k.carts + k.add ? k.people / (k.carts + k.add) : Infinity);
  for (let i = 0; i < spare && out.length; i++) out.reduce((a, b) => (load(b) > load(a) ? b : a)).add++;
  return out;
}
export function mount(root) {
  const $ = frame(root, {
    title: 'Where should Phnom Penh put new trash carts?',
    kind: 'real',
    what: 'Carts, people and area are for 2018, before the city changed its collection companies.',
    problem: 'Carts crowd the old centre, while outer districts grow with almost none.',
    solution: 'Compare people per cart in each khan, then give new carts to the most crowded ones first.',
    body: `<div class="tool"><div><div id="map"></div><div class="key">Fewer <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> More people per cart <i style="background:var(--none)"></i>No figure</div></div>
<section><div id="card" aria-live="polite"></div>${slider('spare', 'New carts to place', 0, 300, 0, 5)}${slider('goal', 'Goal: people per cart', 500, 10000, 4000, 100)}<div id="need"></div></section></div><div id="tab" style="margin-top:20px"></div>`,
    limits: [
      'The figures are from 2018 and are out of date. Treat this as a method to run again with a new count.',
      'Three khans have no population figure in the source, so new carts cannot be shared out to them here. Chbar Ampov had no carts at all.',
      'Boeng Keng Kang and Kamboul became separate khans after the count. Their carts are counted in the khans they came from.',
      'A cart only helps if a truck can reach it and empties it. Bins, shops and private collection are not included.',
    ],
    sources: 'Carts: <a href="https://data.opendevelopmentcambodia.net/dataset/number-of-trash-cart-in-phnom-penh">Open Development Cambodia</a>, from Sahmakum Teang Tnaut 2019. No licence is stated, so ask before republishing. ' + SRC.adm,
  });
  Promise.all([load('data/trash.json'), load('data/districts.json')])
    .then(([T, geo]) => {
      const id = (f) => 'KH' + f.properties.adm2_srcid.replace(/\D/g, '').padStart(4, '0'),
        khans = T.khans.map(([k, n, people, km2, carts, poor]) => ({ k, n, people, km2, carts, poor })),
        known = khans.filter((k) => k.people),
        fs = geo.features.filter((f) => f.properties.adm1_srcid === 'KH12');
      let now = {};
      const rate = (k) => (k.carts + k.add ? k.people / (k.carts + k.add) : null);
      const map = drawMap($('map'), fs, {
        label: 'People per trash cart by Phnom Penh district',
        tip: (f) => {
          const k = now[id(f)] ?? khans.find((x) => x.k === id(f));
          return `<b>${esc(f.properties.adm2_name)}</b><br>${!k ? 'Not a separate khan in 2018' : k.people ? `${int(rate(k))} people per cart` : `${k.carts} carts, no population figure`}`;
        },
      });
      map.zoomTo(() => true);
      function draw() {
        const goal = num($('goal')),
          rows = share(known, num($('spare'))).sort((a, b) => b.people / Math.max(1, b.carts) - a.people / Math.max(1, a.carts));
        now = Object.fromEntries(rows.map((r) => [r.k, r]));
        map.paint((f) => now[id(f)] && heat(Math.sqrt(rate(now[id(f)]) / 65000)));
        const worst = Math.max(...rows.map(rate)),
          before = rows[0];
        $('card').innerHTML = `<p><span class="big">${int(worst)}</span> people share one cart in the worst khan${num($('spare')) ? ' after the new carts' : ''}</p><p class="dim">${num($('spare')) ? `In 2018 it was ${int(before.people / before.carts)}, in ${esc(before.n)}.` : `That was ${esc(before.n)} in 2018. Add new carts to see the gap close.`}</p>`;
        const need = sum(rows.map((r) => Math.max(0, Math.ceil(r.people / goal) - r.carts)));
        $('need').innerHTML = `<p class="note">${need ? `No more than ${int(goal)} people per cart needs <b>${int(need)} new carts</b> in the nine khans with a population figure.` : 'Every khan with a population figure already meets this goal.'}</p>`;
        $('tab').innerHTML = table(['Khan', 'Carts in 2018', 'People per cart', 'New carts', 'After'], [
          ...rows.map((r) => [esc(r.n), r.carts, int(r.people / r.carts), r.add ? `<b>+${r.add}</b>` : '0', int(rate(r))]),
          ...khans.filter((k) => !k.people).map((k) => [esc(k.n), k.carts, `<span class="dim">no population figure</span>`, badge('Count people first'), '']),
        ]);
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
