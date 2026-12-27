// 16. Livestock heat and feed advisor: temperature-humidity index by animal, plus pasture condition.
import { load } from '../../lib/kit.js';
import { frame, dailyMap, fail, SRC, select, one, int, lines, rhAt, number, onInput, num, table } from '../../lib/proto.js';

const ANIMAL = {
  cattle: { n: 'Cattle and buffalo', cut: [74, 79, 84], feed: 25, water: 45 },
  pigs: { n: 'Pigs', cut: [74, 79, 84], feed: 2.2, water: 9 },
  hens: { n: 'Chickens and ducks', cut: [74, 79, 84], feed: 0.11, water: 0.25 },
};
export const thi = (t, rh) => 1.8 * t + 32 - (0.55 - 0.0055 * rh) * (1.8 * t - 26);
export function mount(root) {
  const $ = frame(root, {
    title: 'Is it too hot for the animals, and is there enough to eat?',
    kind: 'mixed',
    what: 'Weather and plant health are real. Feed and water needs are rough averages.',
    problem: 'Heat and poor pasture cut milk, growth and egg laying, and can kill animals on the worst days.',
    solution: 'Give a heat level for each day, the feed and water a herd needs, and a flag when pasture is weak.',
    body: `<div class="bar">${select('animal', 'Animals', Object.entries(ANIMAL).map(([k, v]) => [k, v.n]))}${number('herd', 'How many', 10, 0, 1e6, 1)}${number('stock', 'Feed in store (kg)', 1500, 0, 1e8)}</div><div id="daily"></div>`,
    limits: [
      'Levels follow the Livestock Weather Safety Index (74, 79 and 84), which was made for cattle and pigs. Poultry limits differ and need their own source.',
      'Local cattle and buffalo often cope with heat better than the breeds the index was built on.',
      'Feed is fresh weight for grazing animals, counted as if they eat nothing else. Water needs rise in heat.',
      'Pasture condition comes from cropland plant health for the province, not from grazing land.',
    ],
    sources: [SRC.wx, SRC.drought, SRC.adm].join(' '),
  });
  load('data/drought.json')
    .then((D) =>
      dailyMap(root, $, {
        label: 'Animal heat stress by province',
        levels: ['Normal', 'Alert', 'Danger', 'Emergency'],
        prov: 'KH05',
        score(p, i) {
          if (p.tx[i] == null || p.rh[i] == null) return null;
          const x = thi(p.tx[i], rhAt(p, i, p.tx[i]));
          return { level: ANIMAL[$('animal').value].cut.filter((c) => x >= c).length, text: `heat index ${one(x)}`, x };
        },
        detail(el, s, p, i, w) {
          const a = ANIMAL[$('animal').value],
            n = num($('herd')),
            feed = n * a.feed,
            water = n * a.water * (1 + 0.2 * s.level),
            m = D.months.indexOf(w.days[i].slice(0, 7)),
            v = m < 0 ? null : Object.values(D.prov).find((q) => q.n === p.n)?.v[m];
          el.innerHTML = `<p><span class="big">${one(s.x)}</span> peak temperature-humidity index</p><p class="note">${['No extra steps needed.', 'Give shade and extra water. Move animals early or late in the day.', 'Wet the animals or the ground, keep air moving, and do not transport them.', 'Risk of death. Cool the animals now, stop all handling, and call a vet if they pant heavily or fall.'][s.level]}</p>${table(['For the herd', 'Each day'], [['Water', int(water) + ' litres'], ['Feed', int(feed) + ' kg'], ['Feed in store lasts', feed ? int(num($('stock')) / feed) + ' days' : 'no animals']])}<p class="dim" style="margin-top:8px">Pasture signal: ${v == null ? 'no data for this month' : `${v} of 100${v < 35 ? ', poor. Buy or store feed now' : v < 40 ? ', getting weak' : ', fair or good'}`}.</p><div id="ch"></div>`;
          lines(el.querySelector('#ch'), w.days, [['Heat index', p.tx.map((t, k) => (t == null || p.rh[k] == null ? null : thi(t, rhAt(p, k, t)))), '#ff9a3c']], { mark: i, min: 60, cut: a.cut[1], cutName: 'Danger' });
        },
      }),
    )
    .then((v) => onInput(root, (e) => ['animal', 'herd', 'stock'].includes(e.target.id) && v.draw()))
    .catch(fail(root));
}
