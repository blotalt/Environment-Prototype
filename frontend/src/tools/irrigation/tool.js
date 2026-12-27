// 11. Smart irrigation: a soil water bucket run on real 2026 weather, with and without a sensor.
import { frame, select, slider, onInput, num, fail, SRC, int, replay, lines, table, setSlider, clamp } from '../../lib/proto.js';

const SOIL = { sandy: ['Sandy', 60], loam: ['Loam', 120], clay: ['Clay', 160] };
export function run(p, from, days, o) {
  let water = o.cap * 0.7;
  const level = [],
    pump = [];
  let used = 0,
    stress = 0,
    waste = 0;
  for (let d = 0; d < days; d++) {
    const i = from + d;
    let add = 0;
    if (o.smart ? (water / o.cap) * 100 < o.trigger : d % o.every === 0) add = o.dose;
    // The sensor pump skips a day when at least 10 mm of rain falls.
    if (o.smart && (p.rain[i] || 0) >= 10) add = 0;
    used += add;
    water += add + (p.rain[i] || 0) - (p.et0[i] ?? 4) * o.kc;
    if (water > o.cap) waste += water - o.cap;
    water = clamp(water, 0, o.cap);
    if (water / o.cap < 0.35) stress++;
    level.push((water / o.cap) * 100);
    pump.push(add);
  }
  return { level, pump, used, stress, waste, runs: pump.filter((x) => x).length };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'How much water would a soil sensor save?',
    kind: 'mixed',
    what: 'Rain and water loss are real 2026 values. The soil sensor and pump are simulated.',
    problem: 'Pumps run on a fixed routine, so fields get water after rain and miss it in dry spells.',
    solution: 'Let a soil sensor start the pump only when the soil is dry, and compare it with a fixed routine.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>Soil water, % full</h3><div id="ch"></div><div id="tab" style="margin-top:14px"></div></div><section><div id="card" aria-live="polite"></div>${slider('start', 'Season starts on day', 0, 240, 10)}${slider('trigger', 'Start pump when soil is below', 35, 80, 50, 5, '%')}${slider('dose', 'Water each time', 5, 50, 20, 5, ' mm')}${slider('every', 'Fixed routine: every', 1, 14, 4, 1, ' days')}${slider('area', 'Field size', 0.1, 5, 1, 0.1, ' ha')}</section></div>
<h3 style="margin-top:22px">What would the controller do now?</h3><div class="bar" style="margin-top:8px">${slider('read', 'Sensor reading', 0, 100, 42, 1, '%')}${slider('soon', 'Rain expected today', 0, 60, 0, 1, ' mm')}</div><p class="note" id="cmd" aria-live="polite"></p>`,
    limits: [
      'For vegetables and other dry-field crops. Flooded rice needs a different water rule.',
      'The soil is treated as one bucket. Drainage, runoff and uneven fields are left out.',
      'Stress means the soil is under 35% full. Real crops differ.',
    ],
    sources: SRC.wx,
  });
  replay()
    .then((w) => {
      $('ctl').innerHTML = select('prov', 'Province', Object.entries(w.prov).map(([k, p]) => [k, p.n]), 'KH08') + select('soil', 'Soil', Object.entries(SOIL).map(([k, v]) => [k, v[0]]), 'loam') + select('kc', 'Crop stage', [['0.6', 'Young plants'], ['0.9', 'Growing'], ['1.1', 'Full size']], '0.9');
      const DAYS = 110;
      function draw() {
        const p = w.prov[$('prov').value],
          from = num($('start')),
          o = { cap: SOIL[$('soil').value][1], kc: +$('kc').value, trigger: num($('trigger')), dose: num($('dose')), every: num($('every')) },
          a = run(p, from, DAYS, { ...o, smart: true }),
          b = run(p, from, DAYS, o),
          m3 = (mm) => mm * 10 * num($('area'));
        root.querySelector('output[data-for="start"]').textContent = w.days[from];
        lines($('ch'), w.days.slice(from, from + DAYS), [['With sensor', a.level, '#4fc1c6'], ['Fixed routine', b.level, '#ff9a3c']], { cut: 35, cutName: 'Crop stress', max: 100, unit: '%' });
        const saved = m3(b.used - a.used);
        $('card').innerHTML = `<p><span class="big">${int(Math.abs(saved))}</span> m³ ${saved >= 0 ? 'less' : 'more'} water over ${DAYS} days</p><p class="dim">${a.stress < b.stress ? `And ${b.stress - a.stress} fewer days of crop stress.` : a.stress === b.stress ? 'With the same number of crop stress days.' : `But ${a.stress - b.stress} more days of crop stress. Raise the start level.`}</p>`;
        $('tab').innerHTML = table(['', 'Water used', 'Pump runs', 'Stress days', 'Water lost'], [['Sensor', a], ['Fixed', b]].map(([n, r]) => [n, int(m3(r.used)) + ' m³', r.runs, r.stress, int(m3(r.waste)) + ' m³']));
        const on = num($('read')) < o.trigger && num($('soon')) < 10;
        $('cmd').innerHTML = `<b>${on ? 'Pump on' : 'Pump off'}.</b> ${on ? `Soil is at ${num($('read'))}%, below ${o.trigger}%. Give ${o.dose} mm, which is ${int(m3(o.dose))} m³.` : num($('read')) >= o.trigger ? 'The soil is wet enough.' : 'The soil is dry, but enough rain is expected today.'}`;
      }
      onInput(root, draw);
      setSlider(root, 'start', 10);
      draw();
    })
    .catch(fail(root));
}
