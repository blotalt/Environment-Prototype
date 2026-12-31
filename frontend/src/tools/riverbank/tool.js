// 17. Riverbank collapse monitor: repeated measurements to the bank edge give a rate and a date.
import { esc, load } from '../../lib/kit.js';
import { frame, slider, onInput, num, one, table, badge, savedNote, store, today, lines, number, LEVELS, SRC, fail } from '../../lib/proto.js';

const DAY = 864e5,
  SAMPLE = [
    ['Example house A', [['2025-06-10', 34], ['2025-09-15', 29.5], ['2026-01-12', 28], ['2026-07-02', 24], ['2026-10-20', 17.5]]],
    ['Example school B', [['2025-05-02', 61], ['2025-11-08', 58.5], ['2026-05-10', 58], ['2026-11-15', 55]]],
    ['Example pagoda C', [['2025-08-01', 22], ['2026-02-01', 21.8], ['2026-08-01', 21.9]]],
  ].flatMap(([site, m]) => m.map(([date, dist]) => ({ site, date, dist, sample: true })));
// Straight-line fit. rate is metres lost per year.
export function trend(rows) {
  const t = rows.map((r) => Date.parse(r.date) / DAY / 365.25),
    mt = t.reduce((a, b) => a + b, 0) / t.length,
    md = rows.reduce((a, r) => a + r.dist, 0) / rows.length,
    v = t.reduce((a, x) => a + (x - mt) ** 2, 0);
  return v ? -t.reduce((a, x, i) => a + (x - mt) * (rows[i].dist - md), 0) / v : null;
}
export function mount(root) {
  const saved = store('bank');
  const $ = frame(root, {
    title: 'How long until the riverbank reaches this house?',
    kind: 'form',
    what: 'You measure the distance from a building to the bank. Three made-up examples show how it works.',
    problem: 'Banks collapse with little warning, and families near the edge have no record of how fast it is moving.',
    solution: 'Measure the same line with a tape every few weeks. The page works out the speed and when to move.',
    body: `<div class="tool"><div><div id="sites"></div><h3 style="margin-top:20px" id="ct"></h3><div id="ch"></div></div><section>${slider('safe', 'Move before the bank is within', 2, 30, 10, 1, ' m')}
<form id="f" style="display:grid;gap:12px;margin-top:16px"><h3>Add a measurement</h3><label>Building<input type="text" name="site" required maxlength="60" list="known"></label><datalist id="known"></datalist><label>Date<input type="date" name="date" required></label>${number('dist', 'Distance to the bank edge (m)', 25, 0, 5000, 0.1)}<button>Save measurement</button></form><p><button type="button" id="clear" style="margin-top:12px">Remove my measurements</button></p><div id="river" class="note"></div></section></div>`,
    limits: [
      'A bank can lose many metres in one night. A slow average is not proof that a house is safe.',
      'Cracks in the ground, leaning trees or fresh slumps mean leave now, whatever the date here says.',
      'Collapse is most likely as the river falls after the flood peak. A straight line misses that.',
      savedNote('Measurements', 'Measurements are saved in the shared database, so do not use people’s names for buildings.') + ' Satellite water maps are not included yet.',
    ],
    sources: SRC.river,
  });
  let site = SAMPLE[0].site;
  const all = () => [...SAMPLE, ...saved.all()];
  function draw() {
    const safe = num($('safe')),
      by = Object.groupBy ? Object.groupBy(all(), (r) => r.site) : all().reduce((o, r) => ((o[r.site] ??= []).push(r), o), {});
    if (!by[site]) site = SAMPLE[0].site;
    const rows = Object.entries(by).map(([n, m]) => {
      m.sort((a, b) => a.date.localeCompare(b.date));
      const last = m.at(-1),
        rate = m.length > 1 ? trend(m) : null,
        years = last.dist <= safe ? 0 : rate > 0.2 ? (last.dist - safe) / rate : Infinity;
      return { n, m, last, rate, years, l: rate == null && last.dist > safe ? null : years <= 0.25 ? 3 : years <= 1 ? 2 : years <= 5 ? 1 : 0 };
    });
    rows.sort((a, b) => a.years - b.years);
    $('sites').innerHTML = table(['Building', 'Now', 'Speed', 'Status'], rows.map((r) => [`<button type="button" data-s="${esc(r.n)}" aria-pressed="${r.n === site}">${esc(r.n)}</button>`, one(r.last.dist) + ' m', r.rate == null ? 'needs 2 dates' : one(r.rate) + ' m a year', r.l == null ? badge('Keep measuring') : `${badge(['Stable for now', 'Watch', 'Plan to move', 'Move now'][r.l], r.l)}<br><span class="dim small">${r.years === 0 ? 'Already inside your limit' : isFinite(r.years) ? `Reaches ${safe} m around ${new Date(Date.parse(r.last.date) + r.years * 365.25 * DAY).toISOString().slice(0, 7)}` : 'No clear movement'}</span>`]));
    const c = rows.find((r) => r.n === site);
    $('ct').textContent = `${site}: distance to the bank, m`;
    lines($('ch'), c.m.map((r) => r.date), [['Distance', c.m.map((r) => r.dist), LEVELS[2]]], { cut: safe, cutName: 'Your limit', unit: ' m' });
    $('known').innerHTML = rows.map((r) => `<option value="${esc(r.n)}">`).join('');
    $('clear').hidden = !saved.all().some((r) => r.mine);
  }
  $('sites').onclick = (e) => {
    const b = e.target.closest('[data-s]');
    if (b) (site = b.dataset.s), draw();
  };
  const f = $('f');
  f.date.value = f.date.max = today();
  f.onsubmit = async (e) => {
    e.preventDefault();
    site = f.site.value.trim();
    if (!site) return;
    await saved.add({ site, date: f.date.value, dist: num($('dist')) });
    draw();
  };
  $('clear').onclick = async () => {
    if (!confirm('Remove all the measurements you added? This cannot be undone.')) return;
    await saved.clearMine();
    draw();
  };
  onInput(root, draw);
  draw();
  load('data/rivers.json')
    .then((R) => {
      const m = R.Kratie.m,
        k = Object.keys(m).at(-1),
        prev = Object.keys(m).at(-2);
      $('river').innerHTML = `<b>Mekong at Kratie, ${k}:</b> ${m[k] < m[prev] * 0.85 ? 'the river is falling, so check banks more often.' : m[k] > m[prev] * 1.15 ? 'the river is rising.' : 'the river is steady.'}`;
    })
    .catch(fail(root));
}
