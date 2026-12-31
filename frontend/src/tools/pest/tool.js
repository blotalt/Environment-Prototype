// 15. Pest outbreak warning: days in the last two weeks that suit each pest, plus field reports.
import { esc } from '../../lib/kit.js';
import { frame, dailyMap, fail, SRC, select, number, sum, one, lines, savedNote, store, table, today, num, badge } from '../../lib/proto.js';

const PEST = {
  bph: { n: 'Brown planthopper', t: [25, 30], rh: 80, act: 'Look at the base of the plants. Avoid routine spraying, which kills the insects that eat planthoppers.' },
  blast: { n: 'Rice blast', t: [20, 28], rh: 85, act: 'Look for diamond-shaped spots on leaves. Hold back extra nitrogen fertiliser.' },
  worm: { n: 'Fall armyworm (maize)', t: [24, 31], rh: 60, act: 'Check the inner leaves in the early morning, and crush egg masses.' },
};
const good = (p, i, q) => p.rh[i] != null && p.tx[i] != null && p.rh[i] >= q.rh && (p.tx[i] + p.tn[i]) / 2 >= q.t[0] && (p.tx[i] + p.tn[i]) / 2 <= q.t[1];
export function mount(root) {
  const saved = store('pests');
  const $ = frame(root, {
    title: 'Where does the weather suit crop pests?',
    kind: 'mixed',
    what: 'Weather is real. The link between weather and each pest is a simple rule, not yet tested here.',
    problem: 'Farmers often see a pest only when it is everywhere, then spray too much and too late.',
    solution: 'Count recent days that suit each pest, tell farmers when to go and look, and collect what they find.',
    body: `<div class="bar">${select('pest', 'Pest', Object.entries(PEST).map(([k, v]) => [k, v.n]))}</div><div id="daily"></div>
<form id="f" class="bar" style="margin-top:26px"><h3 style="width:100%">Report a field check</h3><label>Village or commune<input type="text" name="where" required maxlength="80"></label>${number('count', 'Insects or sick plants, out of 20 plants', 0, 0, 10000, 1)}<button>Save check</button></form><div id="log"></div>`,
    limits: [
      'Suitable weather is not an outbreak. The crop, the season and natural enemies matter as much.',
      'The temperature and humidity ranges are general values. The 97 pest reports in your collection are too few to check them.',
      'In the live forecast, only the days in the forecast are counted, so levels start low.',
      savedNote('Field checks', 'Field checks are saved in the shared database, where every user can see them.'),
    ],
    sources: [SRC.wx, SRC.adm].join(' '),
  });
  let view;
  const log = () => ($('log').innerHTML = saved.all().length ? table(['Date', 'Pest', 'Place', 'Count', 'Action'], [...saved.all()].reverse().map((r) => [esc(r.date), esc(PEST[r.pest]?.n), esc(r.where), +r.count, r.count >= 20 ? badge('Call the agriculture office', 3) : r.count >= 5 ? badge('Check again in 3 days', 1) : badge('Low', 0)])) : '');
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    if (await saved.add({ date: today(), pest: $('pest').value, where: f.where.value.trim(), count: num($('count')) })) f.reset();
    log();
  };
  log();
  dailyMap(root, $, {
    label: 'Pest weather by province',
    levels: ['Low', 'Watch', 'Go and look', 'High'],
    start: '2026-08-15',
    score(p, i) {
      const q = PEST[$('pest').value],
        a = Math.max(0, i - 13);
      if (p.rh[i] == null) return null;
      let n = 0;
      for (let k = a; k <= i; k++) n += good(p, k, q);
      return { level: n >= 12 ? 3 : n >= 9 ? 2 : n >= 5 ? 1 : 0, text: `${n} suitable days of the last ${i - a + 1}`, n, of: i - a + 1 };
    },
    detail(el, s, p, i, w) {
      const q = PEST[$('pest').value];
      el.innerHTML = `<p><span class="big">${s.n}</span> of the last ${s.of} days suited ${esc(q.n.toLowerCase())}</p><p class="dim">Suitable: mean temperature ${q.t[0]} to ${q.t[1]} °C and humidity of ${q.rh}% or more. Rain in this period: ${one(sum(p.rain.slice(Math.max(0, i - 13), i + 1)))} mm.</p><p class="note">${s.level >= 2 ? q.act : 'No special action. Keep up a weekly walk through the field.'}</p><div id="ch"></div>`;
      lines(el.querySelector('#ch'), w.days, [['Humidity, %', p.rh, '#6cc6ef'], ['Mean temperature, °C', p.tx.map((x, k) => (x == null ? null : (x + p.tn[k]) / 2)), '#ff9a3c']], { mark: i, max: 100 });
    },
  })
    .then((v) => {
      view = v;
      $('pest').onchange = () => view.draw();
    })
    .catch(fail(root));
}
