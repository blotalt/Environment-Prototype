// 6. Heat safety for outdoor workers: hourly heat stress and the rest it calls for.
import { frame, select, slider, onInput, num, fail, SRC, badge, one, replay, rhAt, wbgt, table, LEVELS, setSlider } from '../../lib/proto.js';

const WORK = { light: ['Light: driving, sorting', 180], moderate: ['Moderate: weeding, bricklaying', 300], heavy: ['Heavy: digging, carrying', 415] },
  REST = 117;
// Most minutes of work per hour that stay inside the NIOSH limit for this heat.
export function workMinutes(w, watts, used) {
  for (const f of [60, 45, 30, 15]) {
    const m = (watts * f + REST * (60 - f)) / 60;
    if (w <= (used ? 56.7 - 11.5 * Math.log10(m) : 59.9 - 14.1 * Math.log10(m))) return f;
  }
  return 0;
}
export function mount(root) {
  const $ = frame(root, {
    title: 'How much rest does today’s heat call for?',
    kind: 'mixed',
    what: 'Daily weather is real. Hourly heat is estimated from it, and the wearable is simulated.',
    problem: 'Farm and building workers keep going in heat that can injure them, and nobody tells them when to stop.',
    solution: 'Estimate heat stress for each hour and turn it into minutes of work and rest, with a wearable check.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div class="grow">${slider('day', 'Day', 0, 358, 109)}</div><div id="tab"></div></div>
<section><div id="card" aria-live="polite"></div><h3 style="margin-top:20px">Simulated wearable</h3>${slider('age', 'Age', 18, 70, 35)}${slider('hr', 'Heart rate', 60, 190, 95, 1, ' bpm')}${slider('skin', 'Skin temperature', 32, 40, 35, 0.1, ' °C')}<div id="wear" aria-live="polite"></div></section></div>`,
    limits: [
      'Work limits use the NIOSH formulas for healthy adults. WBGT is estimated from temperature, humidity and the height of the sun under a clear sky, so a real meter is better.',
      'Hourly temperature is a smooth curve between the day’s low and high.',
      'The wearable cut-offs (180 minus age for heart rate, 38 °C for skin) are simple screening values, not a diagnosis.',
      'Confusion, fainting or hot dry skin is an emergency: cool the person and get medical help.',
    ],
    sources: SRC.wx + ' Limits: <a href="https://www.cdc.gov/niosh/docs/2016-106/">NIOSH 2016-106</a>.',
  });
  replay()
    .then((w) => {
      $('ctl').innerHTML =
        select('prov', 'Province', Object.entries(w.prov).map(([k, p]) => [k, p.n]), 'KH02') +
        select('work', 'Work', Object.entries(WORK).map(([k, v]) => [k, v[0]]), 'moderate') +
        select('used', 'Used to the heat?', [['yes', 'Yes, two weeks or more'], ['no', 'No, new or returning']]);
      function draw() {
        const p = w.prov[$('prov').value],
          i = num($('day')),
          watts = WORK[$('work').value][1];
        root.querySelector('output[data-for="day"]').textContent = w.days[i];
        if (p.tx[i] == null) return ($('tab').textContent = 'No data for this day.');
        const H = [];
        for (let h = 6; h <= 18; h++) {
          const t = p.tn[i] + (p.tx[i] - p.tn[i]) * (0.5 + 0.5 * Math.cos(((h - 14) / 16) * 2 * Math.PI)),
            g = wbgt(t, rhAt(p, i, t), Math.sin((Math.PI * (h - 6)) / 12));
          H.push([h, t, g, workMinutes(g, watts, $('used').value === 'yes')]);
        }
        const lv = (m) => (m >= 60 ? 0 : m >= 45 ? 1 : m >= 15 ? 2 : 3);
        $('tab').innerHTML = table(['Hour', 'Air', 'Heat stress (WBGT)', 'Work', 'Rest'], H.map(([h, t, g, m]) => [`${h}:00`, one(t) + ' °C', `<i class="dot" style="background:${LEVELS[lv(m)]}"></i> ${one(g)} °C`, m ? m + ' min' : 'Stop', 60 - m + ' min']));
        const total = H.reduce((s, x) => s + x[3], 0),
          full = H.filter((x) => x[3] === 60).map((x) => x[0]);
        $('card').innerHTML = `<p>${badge(['Normal work', 'Short breaks', 'Long breaks', 'Stop in the worst hours'][Math.max(...H.map((x) => lv(x[3])))], Math.max(...H.map((x) => lv(x[3]))))}</p><p style="margin-top:8px"><span class="big">${one(total / 60)}</span> safe work hours between 6:00 and 19:00</p><p class="dim">${full.length ? `Hours with no extra rest: ${full.map((h) => h + ':00').join(', ')}.` : 'Every hour needs extra rest for this work.'}</p>`;
        const hot = num($('hr')) > 180 - num($('age')) || num($('skin')) >= 38;
        $('wear').innerHTML = `<p class="note">${badge(hot ? 'Stop and cool down' : 'Keep checking', hot ? 3 : 0)} Heart rate limit for this age: ${180 - num($('age'))} bpm.</p>`;
      }
      onInput(root, draw);
      setSlider(root, 'day', 109);
      draw();
    })
    .catch(fail(root));
}
