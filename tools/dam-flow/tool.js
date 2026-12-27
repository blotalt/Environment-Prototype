// 19. Dam and river flow tracker: compare periods, then try more dam storage or a changed climate.
import { load } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, fail, SRC, int, lines, bars, mean } from '../../lib/proto.js';

const MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  WET = [6, 7, 8, 9],
  DRY = [0, 1, 2, 3, 4];
// 1 km³ kept back over four wet months, or let go over five dry months, as m³ per second.
export const change = (flow, q, km3, climate) => {
  const f = flow * (WET.includes(q) ? 1 + climate / 100 : 1);
  return Math.max(0, f + (WET.includes(q) ? -km3 * 94 : DRY.includes(q) ? km3 * 76.6 : 0));
};
export function mount(root) {
  const $ = frame(root, {
    title: 'How could dams and climate change the Mekong’s year?',
    kind: 'mixed',
    what: 'Flow comes from a global river model, 1997 to 2026. The scenario is simple arithmetic on top.',
    problem: 'Dams hold back wet-season water and release it in the dry season, and climate change moves flow as well.',
    solution: 'Compare any year with the past, then move two sliders to see how storage and rainfall reshape it.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>Mean flow by month, m³ per second</h3><div id="ch"></div></div><section><div id="card" aria-live="polite"></div>${slider('dam', 'Extra water held by dams each wet season', 0, 60, 20, 1, ' km³')}${slider('cli', 'Climate change in wet-season flow', -30, 30, 0, 1, '%')}</section></div><h3 style="margin-top:22px">Highest daily flow each year, m³ per second</h3><div id="pk"></div>`,
    limits: [
      'The flow is modelled. The model does not fully follow how real dams are run, so do not read the past line as proof of a dam effect.',
      'It differs from measured flow at Kratie. Use gauge records from the Mekong River Commission for real decisions.',
      'The dam slider spreads storage evenly over July to October and release over January to May. Real dams change flow day by day.',
    ],
    sources: SRC.river,
  });
  load('data/rivers.json')
    .then((R) => {
      const years = Object.keys(R.Kratie.peak).map(Number);
      $('ctl').innerHTML = select('at', 'Place', Object.keys(R), 'Kratie') + select('year', 'Start from', [['base', 'Average of 1997 to 2007'], ...[...years].reverse()], 'base');
      function draw() {
        const s = R[$('at').value],
          avg = MN.map((_, q) => mean(years.filter((y) => y <= 2007).map((y) => s.m[`${y}-${String(q + 1).padStart(2, '0')}`]))),
          y = $('year').value,
          from = y === 'base' ? avg : MN.map((_, q) => s.m[`${y}-${String(q + 1).padStart(2, '0')}`] ?? null),
          dam = num($('dam')),
          cli = num($('cli')),
          to = from.map((f, q) => (f == null ? null : change(f, q, dam, cli)));
        lines($('ch'), MN, [[y === 'base' ? '1997 to 2007' : y, from, '#6cc6ef'], ['Scenario', to, '#ffd166'], ...(y === 'base' ? [] : [['1997 to 2007', avg, '#8290bd', true]])], { min: 0, unit: ' m³/s' });
        const part = (a, m) => mean(m.map((q) => a[q])),
          pc = (m) => (part(to, m) / part(from, m) - 1) * 100,
          say = (v) => `${v >= 0 ? '+' : '−'}${int(Math.abs(v))}%`;
        $('card').innerHTML = `<p><span class="big">${say(pc(WET))}</span> flow in July to October</p><p><span class="big">${say(pc(DRY))}</span> flow in January to May</p><h3 style="margin-top:14px">Wet season, m³ per second</h3>${bars([['Start', part(from, WET), '#6cc6ef'], ['Scenario', part(to, WET), '#ffd166']], 45000)}<p class="dim small">Less wet-season flow means a smaller flood for Tonle Sap. More dry-season flow can help irrigation but floods sandbars and river plants.</p>`;
        lines($('pk'), years, [['Peak', years.map((q) => s.peak[q]), '#6cc6ef']], { min: 0, cut: mean(years.filter((q) => q <= 2007).map((q) => s.peak[q])), cutName: 'Average of 1997 to 2007', unit: ' m³/s', h: 180 });
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
