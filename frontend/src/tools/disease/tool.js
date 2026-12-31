// 25. Disease and weather warning: weeks when rain and heat suit dengue or unsafe water, plus case counts.
import { esc, load } from '../../lib/kit.js';
import { frame, dailyMap, fail, SRC, select, sum, mean, one, int, lines, savedNote, store, number, num, table, today, badge } from '../../lib/proto.js';

const D = {
  dengue: 'Dengue',
  water: 'Diarrhoea and other water illness',
};
const back = (a, i, from, to) => a.slice(Math.max(0, i - to), Math.max(0, i - from + 1));
// Unusual week: above the average of earlier weeks by more than two standard deviations, and at least 5 cases.
export function unusual(now, past) {
  if (past.length < 4) return null;
  const m = mean(past),
    sd = Math.sqrt(mean(past.map((x) => (x - m) ** 2)));
  return { limit: Math.max(5, m + 2 * sd), high: now > Math.max(5, m + 2 * sd) };
}
export function mount(root) {
  const saved = store('cases');
  const $ = frame(root, {
    title: 'Where could the weather bring disease next?',
    kind: 'mixed',
    what: 'Weather and water scores are real. No health records are used, so nothing here has been checked against cases.',
    problem: 'Clinics see an outbreak when patients arrive, though rain and heat gave a hint weeks before.',
    solution: 'Flag provinces where recent weather suits a disease, and let a clinic compare its weekly count with its past.',
    body: `<div class="bar">${select('dis', 'Disease', Object.entries(D))}</div><div id="daily"></div>
<h2 style="margin-top:28px">Clinic check</h2><form id="f" class="bar" style="margin-top:12px"><label>Clinic<input type="text" name="clinic" required maxlength="60"></label>${number('n', 'Cases this week', 3, 0, 100000, 1)}<button>Save week</button><button type="button" id="demo">Add an example clinic</button></form><div id="log" aria-live="polite"></div>`,
    limits: [
      'Suitable weather is not an outbreak. Immunity, mosquito control and travel matter as much.',
      'Dengue rule: rain from 2 to 8 weeks ago and mean temperature over the last 2 weeks. Water illness rule: rain in the last week and UNICEF’s water and sanitation score.',
      'Both rules are simple guesses until they are tested on health ministry data.',
      'The live forecast has too little past rain for the dengue rule, so dengue shows no data there.',
      'Enter counts only, never patient names. ' + savedNote('Counts', 'Counts are saved in the shared database, where every user can see them.'),
    ],
    sources: [SRC.wx, SRC.ccri, SRC.adm].join(' '),
  });
  const log = () => {
    const by = {};
    for (const r of saved.all()) (by[r.clinic] ??= []).push(+r.n);
    $('log').innerHTML = Object.keys(by).length ? table(['Clinic', 'Weekly cases', 'Limit', 'Status'], Object.entries(by).map(([c, a]) => { const u = unusual(a.at(-1), a.slice(0, -1)); return [esc(c), a.slice(-10).join(', '), u ? one(u.limit) : 'needs 5 weeks', u ? badge(u.high ? 'Unusual: tell the health district' : 'Usual', u.high ? 3 : 0) : badge('Keep counting')]; })) : '';
  };
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    const clinic = e.target.clinic.value.trim();
    if (clinic) await saved.add({ clinic, n: num($('n')), date: today() });
    log();
  };
  $('demo').onclick = async () => {
    $('demo').disabled = true;
    if (!saved.all().some((r) => r.clinic === 'Example clinic')) for (const n of [3, 4, 2, 5, 3, 4, 12]) if (!(await saved.add({ clinic: 'Example clinic', n, date: today() }))) break;
    $('demo').disabled = false;
    log();
  };
  log();
  load('data/communes.json')
    .then((C) => {
      const wash = {};
      for (const { properties: p } of C.features) if (p.v) (wash[p.p] ??= []).push(p.v[5]);
      for (const k in wash) wash[k] = mean(wash[k]);
      return dailyMap(root, $, {
        label: 'Disease weather by province',
        levels: ['Low', 'Watch', 'Raised', 'High'],
        start: '2026-08-01',
        score(p, i) {
          if ($('dis').value === 'dengue') {
            if (i < 56) return null;
            const rain = sum(back(p.rain, i, 14, 56)),
              t = mean(back(p.tx, i, 0, 13).map((x, k) => (x == null ? null : (x + back(p.tn, i, 0, 13)[k]) / 2)));
            if (t == null) return null;
            const a = rain >= 300 ? 2 : rain >= 120 ? 1 : 0,
              b = t >= 26 && t <= 31 ? 1 : 0;
            return { level: a ? a + b : 0, text: `${int(rain)} mm rain 2 to 8 weeks ago`, why: `Rain from 2 to 8 weeks ago: ${int(rain)} mm. Mean temperature: ${one(t)} °C.` };
          }
          const rain = sum(back(p.rain, i, 0, 6)),
            w = wash[p.n] ?? 5,
            a = rain >= 120 ? 2 : rain >= 60 ? 1 : 0;
          return { level: a ? a + (w >= 5 ? 1 : 0) : 0, text: `${int(rain)} mm rain in a week`, why: `Rain in the last 7 days: ${int(rain)} mm. Water and sanitation risk score: ${one(w)} of 10.` };
        },
        detail(el, s, p, i, w) {
          const den = $('dis').value === 'dengue';
          el.innerHTML = `<p>${esc(s.why)}</p><p class="note">${s.level < 2 ? 'No special action. Keep normal prevention going.' : den ? 'Empty or cover standing water every week, use bed nets by day for small children, and make sure clinics have test kits.' : 'Share water treatment tablets and soap, check wells after flooding, and stock oral rehydration salts.'}</p><h3 style="margin-top:14px">Rain over 7 days, mm</h3><div id="ch"></div>`;
          lines(el.querySelector('#ch'), w.days, [['Rain', p.rain.map((_, k) => sum(back(p.rain, k, 0, 6))), '#6cc6ef']], { mark: i, unit: ' mm' });
        },
      });
    })
    .then((v) => ($('dis').onchange = () => v.draw()))
    .catch(fail(root));
}
