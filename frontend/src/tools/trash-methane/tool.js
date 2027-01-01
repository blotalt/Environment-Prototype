// 29. Waste methane tracker: modelled monthly methane by province and city, with a what-if cut.
import { esc, load } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, setSlider, fail, SRC, int, sum, lines, table, heat, provinces, provMap } from '../../lib/proto.js';

// Warming power of methane from waste over 100 years, against CO2 (IPCC AR6, not fossil).
export const GWP = 27;
export const co2e = (tonnes) => tonnes * GWP;

export function mount(root) {
  const $ = frame(root, {
    title: 'Where does trash give off the most methane?',
    kind: 'real',
    what: 'Modelled estimates for December 2024 to October 2026, not measurements.',
    problem: 'Rotting trash and wastewater give off methane, a strong greenhouse gas, but few places track it.',
    solution: 'Follow each province and city by month, and see what a cut would be worth in carbon dioxide.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key">Less <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> More methane that month</div></div>
<section><div id="card" aria-live="polite"></div>${slider('month', 'Month', 0, 22, 22)}${slider('cut', 'What if methane fell by', 0, 90, 20, 5, '%')}<div id="save"></div></section></div><h3 style="margin-top:24px" id="ct"></h3><div id="ch"></div><h3 style="margin-top:24px">Highest that month</h3><div id="rank"></div>`,
    limits: [
      'These are model estimates. World Bank figures for Cambodia are about half as high, so the true level is uncertain.',
      'Every month of 2026 is close to 1% above the same month of 2025. That looks like a rule in the model, so do not read it as a real trend.',
      'The figures cover solid waste and wastewater together. This file does not separate them.',
      `One tonne of methane is counted as ${GWP} tonnes of carbon dioxide over 100 years.`,
    ],
    sources: 'Methane: <a href="https://data.humdata.org/dataset/khm-climate-trace">Climate TRACE via HDX</a>, CC BY 4.0. ' + SRC.adm,
  });
  Promise.all([load('data/trash.json'), provinces()])
    .then(([{ methane: M }, geo]) => {
      const name = Object.fromEntries(geo.features.map((f) => [f.properties.adm1_srcid, f.properties.adm1_name])),
        nation = M.months.map((_, i) => sum(Object.values(M.prov).map((v) => v[i])));
      const series = (id) => (id === 'all' ? nation : M.prov[id] ?? M.city[id.slice(5)]),
        label = (id) => (id === 'all' ? 'Cambodia' : name[id] ?? `${id.slice(5)} city`);
      $('ctl').innerHTML = select('place', 'Place', [['all', 'All Cambodia'], ...Object.entries(name).sort((a, b) => a[1].localeCompare(b[1])), ...Object.keys(M.city).map((c) => ['city:' + c, c + ' city'])], 'all');
      $('month').max = M.months.length - 1;
      const map = provMap($('map'), geo.features, 'Methane from waste by province', (k) => `<b>${esc(name[k])}</b><br>${int(M.prov[k][num($('month'))])} tonnes`, (k) => {
        $('place').value = k;
        draw();
      });
      function draw() {
        const i = num($('month')),
          id = $('place').value,
          v = series(id),
          cut = num($('cut')) / 100,
          year = sum(v.slice(-12)),
          max = Math.max(...Object.values(M.prov).map((x) => x[i]));
        root.querySelector('output[data-for="month"]').textContent = M.months[i];
        map.paint((f) => heat(Math.sqrt(M.prov[f.properties.adm1_srcid][i] / max)));
        map.select((f) => f.properties.adm1_srcid === id);
        $('card').innerHTML = `<h2>${esc(label(id))}</h2><p style="margin-top:8px"><span class="big">${int(v[i])}</span> tonnes of methane in ${M.months[i]}</p><p class="dim">${id === 'all' ? '' : `${((v[i] / nation[i]) * 100).toFixed(1)}% of the national figure. `}${int(year)} tonnes in the latest 12 months.</p>`;
        $('save').innerHTML = `<p class="note">A ${num($('cut'))}% cut would avoid ${int(year * cut)} tonnes of methane a year, the same as <b>${int(co2e(year * cut))} tonnes of carbon dioxide</b>.</p>`;
        $('ct').textContent = `${label(id)}: tonnes of methane a month`;
        lines($('ch'), M.months, [['Modelled', v, '#ff9a3c'], ['With the cut', v.map((x) => x * (1 - cut)), '#4fc1c6', true]], { mark: i, unit: ' t' });
        $('rank').innerHTML = table(['Province', 'Tonnes', 'Share of Cambodia'], Object.entries(M.prov).sort((a, b) => b[1][i] - a[1][i]).slice(0, 6).map(([k, x]) => [esc(name[k]), int(x[i]), int((x[i] / nation[i]) * 100) + '%']));
      }
      onInput(root, draw);
      setSlider(root, 'month', M.months.length - 1);
      draw();
    })
    .catch(fail(root));
}
