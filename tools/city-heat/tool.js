// 5. Phnom Penh heat warning: real city weather plus made-up street sensor differences.
import { drawMap, esc, load } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, fail, SRC, badge, one, LEVELS, replay, forecast, heatIndex, rhAt, rng, lines, table } from '../../lib/proto.js';

const NAMES = ['Caution or less', 'Extreme caution', 'Danger', 'Extreme danger'],
  level = (h) => (h >= 54 ? 3 : h >= 41 ? 2 : h >= 32 ? 1 : 0);
export function mount(root) {
  const $ = frame(root, {
    title: 'Which parts of Phnom Penh are dangerously hot?',
    kind: 'mixed',
    what: 'City weather is real. The differences between districts are simulated until street sensors exist.',
    problem: 'One city forecast hides hot streets with little shade, where people live and work.',
    solution: 'Street sensors adjust the forecast for each district, and the map shows where to send a warning first.',
    body: `<div class="bar">${select('src', 'Weather', [['replay', 'Replay of 2026'], ['live', 'Live 7-day forecast']])}<div class="grow">${slider('day', 'Day', 0, 358, 109)}</div></div><p id="msg"></p>
<div class="tool"><div><div id="map"></div><div class="key">${NAMES.map((n, i) => `<i style="background:${LEVELS[i]}"></i>${n}`).join(' ')}</div><div id="ch" style="margin-top:14px"></div></div><section><div id="card" aria-live="polite"></div>${slider('gap', 'Simulated gap between coolest and hottest district', 0, 6, 3, 0.5, ' °C')}<div id="tab"></div></section></div>`,
    limits: [
      'Levels follow the US National Weather Service heat index bands: 32, 41 and 54 °C.',
      'District differences are random placeholders. They say nothing about real districts.',
      'The heat index assumes shade. Full sun can feel up to about 8 °C hotter.',
    ],
    sources: [SRC.wx, SRC.adm].join(' '),
  });
  Promise.all([load('data/districts.json'), replay()])
    .then(([g, past]) => {
      const fs = g.features.filter((f) => f.properties.adm1_srcid === 'KH12'),
        r = rng(12);
      fs.forEach((f) => (f.off = r()));
      const lo = Math.min(...fs.map((f) => f.off)),
        hi = Math.max(...fs.map((f) => f.off));
      fs.forEach((f) => (f.off = (f.off - lo) / (hi - lo)));
      let W = past;
      const map = drawMap($('map'), fs, { label: 'Heat index by Phnom Penh district', tip: (f) => `<b>${esc(f.properties.adm2_name)}</b><br>Feels like ${one(f.h)} °C` });
      map.zoomTo(() => true);
      const hot = (i, add) => {
        const p = W.prov.KH12;
        if (p.tx[i] == null || p.rh[i] == null) return null;
        return heatIndex(p.tx[i] + add, rhAt(p, i, p.tx[i] + add));
      };
      function draw() {
        const i = num($('day')),
          gap = num($('gap')),
          p = W.prov.KH12;
        root.querySelector('output[data-for="day"]').textContent = W.days[i];
        fs.forEach((f) => (f.h = hot(i, (f.off - 0.5) * gap)));
        map.paint((f) => f.h != null && LEVELS[level(f.h)]);
        const s = [...fs].sort((a, b) => b.h - a.h),
          top = s[0];
        $('card').innerHTML = `<p>${badge(NAMES[level(top.h)], level(top.h))}</p><p style="margin-top:8px"><span class="big">${one(top.h)}°</span> feels-like peak, in ${esc(top.properties.adm2_name)}</p><p class="dim">City forecast: ${one(p.tx[i])} °C with ${p.rh[i]}% mean humidity.</p>${level(top.h) >= 2 ? '<p class="note"><b>Draft alert.</b> Avoid outdoor work from 11:00 to 15:00, drink water often, and check on older neighbours.</p>' : ''}`;
        $('tab').innerHTML = table(['Warn first', 'Feels like'], s.slice(0, 6).map((f) => [esc(f.properties.adm2_name), one(f.h) + ' °C']));
        lines($('ch'), W.days, [['City heat index, °C', W.days.map((_, k) => hot(k, 0)), '#ff9a3c']], { cut: 41, cutName: 'Danger', mark: i, min: 20, unit: ' °C' });
      }
      $('src').onchange = async () => {
        $('msg').textContent = '';
        const want = $('src').value;
        try {
          W = want === 'live' ? await forecast() : past;
        } catch {
          W = past;
          $('src').value = 'replay';
          $('msg').textContent = 'The live forecast did not load, so this is still the 2026 replay.';
        }
        $('day').max = W.days.length - 1;
        $('day').value = W.live ? 0 : 109;
        draw();
      };
      onInput(root, (e) => e.target.id !== 'src' && draw());
      draw();
    })
    .catch(fail(root));
}
