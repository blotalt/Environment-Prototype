// 12. Village water shortage forecast: the day a pond runs dry, from its size, users and the weather.
import { frame, select, slider, number, onInput, num, fail, SRC, int, replay, lines, badge, one } from '../../lib/proto.js';

export function run(p, from, o) {
  const level = [];
  let v = o.area * o.depth * (o.full / 100),
    dry = -1;
  const cap = o.area * o.depth;
  for (let i = from; i < p.rain.length; i++) {
    const wet = o.area * (0.3 + 0.7 * (v / cap)); // banks slope, so a low pond has a smaller surface
    v += ((p.rain[i] || 0) / 1000) * (wet + o.catch * o.runoff);
    v -= ((p.et0[i] ?? 4) * 1.05 * wet) / 1000 + (o.seep * wet) / 1000 + (o.people * o.litres + o.cows * 40) / 1000;
    v = Math.max(0, Math.min(cap, v));
    level.push((v / cap) * 100);
    if (dry < 0 && v / cap < 0.05) dry = i - from;
  }
  return { level, dry };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'When will the village pond run dry?',
    kind: 'mixed',
    what: 'You describe the pond. Rain and evaporation are real 2026 values.',
    problem: 'Villages find out a pond is empty when it is empty, and trucked water then costs far more.',
    solution: 'Add up rain, evaporation, leaks and use each day to show the date the pond runs out.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>Water left, % of full</h3><div id="ch"></div><div class="bar" style="margin-top:16px">${number('area', 'Pond surface (m²)', 2500, 10, 1e6)}${number('depth', 'Depth when full (m)', 3, 0.3, 20)}${number('catch', 'Land draining into it (m²)', 10000, 0, 1e8)}${number('people', 'People using it', 600, 0, 1e6)}${number('cows', 'Cattle using it', 80, 0, 1e6)}</div></div>
<section><div id="card" aria-live="polite"></div>${slider('start', 'Start date', 0, 330, 0)}${slider('full', 'Water level today', 5, 100, 70, 5, '%')}${slider('litres', 'Litres a person uses each day', 5, 120, 30, 5, ' L')}${slider('seep', 'Leaks into the ground', 0, 15, 3, 1, ' mm a day')}<div id="save"></div></section></div>`,
    limits: [
      'It replays 2026 weather. A real forecast would run many past years and give a range of dates.',
      'One fifth of the rain on the land around is assumed to reach the pond. Cattle are counted at 40 litres a day.',
      'It covers ponds, not wells. Groundwater needs local measurements. Running dry means under 5% full.',
      'It says nothing about whether the water is safe to drink.',
    ],
    sources: SRC.wx,
  });
  replay()
    .then((w) => {
      $('ctl').innerHTML = select('prov', 'Province', Object.entries(w.prov).map(([k, p]) => [k, p.n]), 'KH17');
      function draw() {
        const p = w.prov[$('prov').value],
          from = num($('start')),
          o = { runoff: 0.2 };
        for (const k of ['area', 'depth', 'catch', 'people', 'cows', 'full', 'litres', 'seep']) o[k] = num($(k));
        root.querySelector('output[data-for="start"]').textContent = w.days[from];
        const a = run(p, from, o),
          b = run(p, from, { ...o, litres: o.litres * 0.75 });
        lines($('ch'), w.days.slice(from), [['Current use', a.level, '#6cc6ef'], ['Use 25% less', b.level, '#4fc1c6', true]], { cut: 20, cutName: 'Order water now', max: 100, unit: '%' });
        const low = a.level.findIndex((x) => x < 20),
          l = a.dry < 0 ? (low < 0 ? 0 : 1) : a.dry < 45 ? 3 : 2;
        $('card').innerHTML = `<p>${badge(['Enough water', 'Runs low', 'Will run dry', 'Runs dry soon'][l], l)}</p><p style="margin-top:8px"><span class="big">${a.dry < 0 ? 'Lasts' : a.dry + ' days'}</span><br>${a.dry < 0 ? 'to the end of the year with 2026 weather' : `until it runs dry, on ${w.days[from + a.dry]}`}</p>${low >= 0 ? `<p class="dim">It drops under 20% on ${w.days[from + low]}. Plan other water before then.</p>` : ''}`;
        $('save').innerHTML = `<p class="note">Using 25% less: ${b.dry < 0 ? (a.dry < 0 ? 'the pond lasts either way.' : '<b>the pond does not run dry.</b>') : `the pond lasts <b>${b.dry - a.dry} more days</b>.`} Lowest level: ${one(Math.min(...a.level))}% now, ${one(Math.min(...b.level))}% with savings.</p>`;
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
