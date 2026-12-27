// 9. Smoke and air quality: modelled PM2.5 by province and day, beside satellite fire counts.
import { load } from '../../lib/kit.js';
import { frame, dailyMap, fail, SRC, lines, one } from '../../lib/proto.js';

const ADVICE = [
  'Air is within the WHO daily guideline.',
  'Above the WHO guideline. People with asthma or heart disease should take it easier outdoors.',
  'Unhealthy. Children, older people and people who are pregnant should cut time outdoors. Do not burn waste.',
  'Very unhealthy. Stay indoors where possible, and wear a well-fitting N95 mask outside.',
];
export function mount(root) {
  const $ = frame(root, {
    title: 'Where is the air unhealthy, and is smoke the reason?',
    kind: 'real',
    what: 'Modelled air quality for 2026 or a live forecast, not readings from the ground.',
    problem: 'Smoke builds up in the dry season, but few places have an air monitor or a warning.',
    solution: 'Show fine dust for each province every day with health advice, and put fire counts next to it.',
    body: '<div id="daily"></div>',
    limits: [
      'PM2.5 is modelled on a coarse grid. City streets and places close to fires can be far worse. Ground sensors would correct it.',
      'Levels are the WHO daily guideline (15 µg/m³) and two of its interim targets (37.5 and 75).',
      'Fire counts cover only 19 to 26 December 2026. High dust on a day with fires does not prove the fires caused it.',
    ],
    sources: [SRC.air, 'Fires: <a href="https://firms.modaps.eosdis.nasa.gov/active_fire/">NASA FIRMS</a>.', SRC.adm].join(' '),
  });
  load('data/fires.json')
    .then((F) =>
      dailyMap(root, $, {
        label: 'Fine dust level by province',
        levels: ['Good', 'Moderate', 'Unhealthy', 'Very unhealthy'],
        start: '2026-02-10',
        score(p, i) {
          const v = p.pm[i];
          return v == null ? null : { level: v > 75 ? 3 : v > 37.5 ? 2 : v > 15 ? 1 : 0, text: `PM2.5 ${one(v)} µg/m³` };
        },
        detail(el, s, p, i, w) {
          const n = F.points.filter((q) => q[2] === w.days[i] && w.prov[q[5]].n === p.n).length;
          el.innerHTML = `<p><span class="big">${one(p.pm[i])}</span> µg/m³ of PM2.5, ${one(p.pm[i] / 15)} times the WHO guideline</p><p class="note">${ADVICE[s.level]}</p><p class="dim">${F.days.includes(w.days[i]) ? `${n} satellite fire detections in this province that day.` : 'No fire data saved for this day.'}</p><div id="ch"></div>`;
          lines(el.querySelector('#ch'), w.days, [['PM2.5', p.pm, '#c9b6a4']], { mark: i, cut: 15, cutName: 'WHO daily guideline', unit: ' µg/m³' });
        },
      }),
    )
    .catch(fail(root));
}
