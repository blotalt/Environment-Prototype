// 18. Tonle Sap health tracker: a modelled lake level from river flow, and a water quality log.
import { esc, load } from '../../lib/kit.js';
import { frame, select, number, onInput, num, fail, SRC, int, one, lines, bars, badge, savedNote, store, table, today, mean, clamp, download } from '../../lib/proto.js';

const MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
// The lake follows the Mekong about a month late. Scaled to a usual range of about 1.3 m to 9 m.
export const lakeLevel = (now, before) => clamp(1.3 + (7.7 * Math.max(0, 0.4 * now + 0.6 * before - 2200)) / 30500, 1, 12);
export const lakeArea = (h) => 2500 + (h - 1.3) * 1560;
const TEST = [
  ['do', 'Dissolved oxygen (mg/L)', 6, (v) => (v < 2 ? 3 : v < 4 ? 2 : v < 5 ? 1 : 0), 'Low oxygen: fish may be gasping at the surface. Look for dead plants, sewage or an algae bloom.'],
  ['ph', 'pH', 7.4, (v) => (v < 5 || v > 9.5 ? 3 : v < 6 || v > 9 ? 2 : v < 6.5 || v > 8.5 ? 1 : 0), 'Unusual pH: measure again, then look for an algae bloom or waste nearby.'],
  ['tu', 'Cloudiness (NTU)', 40, (v) => (v > 500 ? 2 : v > 150 ? 1 : 0), 'Very cloudy: common in the dry season, when wind stirs the shallow lake.'],
  ['te', 'Water temperature (°C)', 29, (v) => (v > 35 ? 3 : v > 33 ? 2 : v > 31.5 ? 1 : 0), 'Warm water holds less oxygen. Check oxygen at dawn.'],
];
export function mount(root) {
  const saved = store('lake');
  const $ = frame(root, {
    title: 'Is Tonle Sap filling the way it should?',
    kind: 'mixed',
    what: 'Mekong flow is modelled data. The lake level is a rough estimate from it. You enter water tests.',
    problem: 'Fish depend on the yearly flood, but level, water quality and catch are tracked in separate places.',
    solution: 'Follow the flood season against normal, and turn simple water tests into a clear status for fishers.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>Estimated lake level, m</h3><div id="ch"></div></div><section id="card" aria-live="polite"></section></div>
<h2 style="margin-top:28px">Water test</h2><form id="f"><div class="bar" style="margin-top:12px"><label>Place<input type="text" name="place" required maxlength="60"></label>${TEST.map(([k, n, v]) => number(k, n, v, 0, k === 'ph' ? 14 : 2000)).join('')}${number('kg', 'Fish caught today (kg)', 5, 0, 1e5)}<button>Save test</button></div></form><div id="wq" class="note" aria-live="polite"></div><div id="log" style="margin-top:14px"></div>`,
    limits: [
      'The lake level is not measured. It is scaled from Mekong flow at Kratie and has not been checked against a gauge. Swap in the 2002 to 2017 lake record first.',
      'In very wet years the estimate can go above any level on record. It ignores rain on the lake’s own basin and changes in the river bed.',
      'Water limits are general values for warm-water fish, not Cambodian law.',
      savedNote('Tests', 'Tests are saved in the shared database, where every user can see them.'),
    ],
    sources: SRC.river,
  });
  function water() {
    const r = TEST.map(([k, n, , f, why]) => [n, f(num($(k))), why]),
      l = Math.max(...r.map((x) => x[1]));
    $('wq').innerHTML = `${badge(['Good for fish', 'Watch', 'Poor', 'Dangerous for fish'][l], l)} ${r.filter((x) => x[1]).map((x) => x[2]).join(' ') || 'All four readings are in the usual range.'}`;
    return l;
  }
  const log = () => {
    const a = saved.all();
    $('log').innerHTML = a.length ? table(['Date', 'Place', 'Oxygen', 'pH', 'Cloudiness', 'Temp', 'Catch', 'Status'], [...a].reverse().map((r) => [esc(r.date), esc(r.place), +r.do, +r.ph, +r.tu, +r.te, +r.kg + ' kg', badge(['Good', 'Watch', 'Poor', 'Dangerous'][r.l], r.l)])) + '<p><button type="button" id="csv" style="margin-top:12px">Download tests (CSV)</button></p>' : '';
    if (a.length) $('csv').onclick = () => download('tonle-sap-tests.csv', [['date', 'place', 'oxygen_mg_l', 'ph', 'turbidity_ntu', 'temperature_c', 'catch_kg'], ...a.map((r) => [r.date, r.place, r.do, r.ph, r.tu, r.te, r.kg])]);
  };
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    const r = { date: today(), place: e.target.place.value.trim(), l: water(), kg: num($('kg')) };
    for (const [k] of TEST) r[k] = num($(k));
    await saved.add(r);
    log();
  };
  $('f').addEventListener('input', water);
  water();
  log();
  load('data/rivers.json')
    .then((R) => {
      const m = R.Kratie.m,
        yr = [...new Set(Object.keys(m).map((k) => +k.slice(0, 4)))].filter((y) => m[`${y - 1}-12`] != null);
      $('ctl').innerHTML = select('year', 'Year', [...yr].reverse(), yr.at(-1));
      const lv = (y, q) => {
        const now = m[`${y}-${String(q + 1).padStart(2, '0')}`],
          b = q ? m[`${y}-${String(q).padStart(2, '0')}`] : m[`${y - 1}-12`];
        return now == null || b == null ? null : lakeLevel(now, b);
      };
      const base = MN.map((_, q) => mean(yr.filter((y) => y <= 2010).map((y) => lv(y, q))));
      function draw() {
        const y = +$('year').value,
          s = MN.map((_, q) => lv(y, q)),
          top = Math.max(...s),
          usual = Math.max(...base);
        lines($('ch'), MN, [[String(y), s, '#6cc6ef'], ['Average up to 2010', base, '#b4c0e6', true]], { min: 0, unit: ' m' });
        const rank = yr.filter((q) => Math.max(...MN.map((_, i) => lv(q, i))) < top).length + 1,
          l = top < usual * 0.8 ? 3 : top < usual * 0.9 ? 2 : top < usual * 0.97 ? 1 : 0;
        $('card').innerHTML = `<p>${badge(['Normal or high flood', 'Slightly low flood', 'Low flood', 'Very low flood'][l], l)}</p><p style="margin-top:8px"><span class="big">${one(top)} m</span> estimated peak in ${MN[s.indexOf(top)]}</p><p class="dim">Usual peak: ${one(usual)} m. Number ${rank} from the lowest of ${yr.length} years.</p><h3 style="margin-top:16px">Lake area at its peak, km²</h3>${bars([[String(y), lakeArea(top), '#6cc6ef'], ['Usual', lakeArea(usual), '#8290bd']], 20000)}<p class="dim small" style="margin-top:8px">A smaller flood leaves less flooded forest for young fish to feed in.</p>`;
      }
      onInput(root, (e) => e.target.id === 'year' && draw());
      draw();
    })
    .catch(fail(root));
}
