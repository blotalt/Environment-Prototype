// 3. Sudden windstorm warning: storm energy, gusts and rain combined into one daily level.
import { frame, dailyMap, fail, SRC, bars, lines, one, int } from '../../lib/proto.js';

const step = (v, a, b) => (v == null ? 0 : v >= b ? 2 : v >= a ? 1 : 0);
export function score(p, i) {
  if (p.cape[i] == null || p.gust[i] == null) return null;
  const e = step(p.cape[i], 1500, 2500),
    g = step(p.gust[i], 45, 60),
    r = step(p.rain[i], 10, 30),
    n = e + g + r;
  return { level: n >= 5 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0, text: `gusts ${int(p.gust[i])} km/h`, e, g, r };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'Where could a sudden windstorm hit today?',
    kind: 'real',
    what: 'Weather model data for 2026, or a live 7-day forecast. The cut-offs are ours.',
    problem: 'Short violent storms destroy roofs before national warnings reach a village.',
    solution: 'Combine storm energy in the air, expected gusts and rain into one level for each province and day.',
    body: '<div id="daily"></div>',
    limits: [
      'This flags days when storms are more likely. It cannot give the hour or the village. That needs radar or satellite images.',
      'Points: storm energy (CAPE) 1,500 and 2,500 J/kg, gusts 45 and 60 km/h, rain 10 and 30 mm. These have not been checked against storm reports.',
      'One weather point stands for a whole province.',
    ],
    sources: [SRC.wx, SRC.adm].join(' '),
  });
  dailyMap(root, $, {
    label: 'Windstorm level by province',
    levels: ['Low', 'Watch', 'Alert', 'High'],
    start: '2026-05-10',
    score,
    detail(el, s, p, i, w) {
      el.innerHTML =
        bars([
          ['Storm energy', p.cape[i], '#e0a04f', int(p.cape[i])],
        ], 4000) + bars([['Gust, km/h', p.gust[i], '#a08be6', int(p.gust[i])]], 100) + bars([['Rain, mm', p.rain[i] || 0, '#6cc6ef', one(p.rain[i])]], 60) +
        '<h3 style="margin-top:16px">Gusts, km/h</h3><div id="ch"></div>';
      lines(el.querySelector('#ch'), w.days, [['Gust', p.gust, '#a08be6']], { mark: i, cut: 60, unit: ' km/h' });
    },
  }).catch(fail(root));
}
