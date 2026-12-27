// 24. Commune climate planner: rank a commune's risks and fit a set of fixes to its budget.
import { drawMap, esc, load } from '../../lib/kit.js';
import { frame, select, number, onInput, num, fail, SRC, int, one, table, bars, heat, sum, download } from '../../lib/proto.js';

const RISK = { flood: ['Flood', 1, '#6cc6ef'], drought: ['Drought', 0, '#e0a04f'], wind: ['Storm wind', 2, '#a08be6'], heat: ['Heat', 3, '#ff9a3c'], water: ['Unsafe water', 5, '#4fc1c6'] };
const FIX = [
  ['Raised safe place for people and animals', 20000, { flood: 0.35 }],
  ['Clear and widen drains', 6000, { flood: 0.2 }],
  ['Community pond repair', 12000, { drought: 0.35, water: 0.1 }],
  ['Short-season rice seed for 200 families', 5000, { drought: 0.2 }],
  ['Roof straps for 100 poor houses', 9000, { wind: 0.3 }],
  ['Windbreak and shade trees', 3000, { wind: 0.1, heat: 0.15 }],
  ['Cool rooms in school and health centre', 7000, { heat: 0.3 }],
  ['Water filters for 300 families', 8000, { water: 0.4, flood: 0.05 }],
  ['Village loudspeakers and warning drills', 2500, { flood: 0.1, wind: 0.1, heat: 0.05 }],
];
// Adds the fix with the most risk removed per dollar, again and again. Repeated effects shrink as risk falls.
export function choose(risk, cash) {
  const left = { ...risk },
    plan = [];
  let pool = [...FIX];
  for (;;) {
    const cut = (f) => sum(Object.entries(f[2]).map(([k, s]) => left[k] * left[k] * s)),
      best = pool.filter((f) => f[1] <= cash && cut(f) > 0.5).sort((a, b) => cut(b) / b[1] - cut(a) / a[1])[0];
    if (!best) return { plan, left, cash };
    for (const [k, s] of Object.entries(best[2])) left[k] *= 1 - s;
    cash -= best[1];
    plan.push(best);
    pool = pool.filter((f) => f !== best);
  }
}
export function mount(root) {
  const $ = frame(root, {
    title: 'What can this commune afford to fix first?',
    kind: 'mixed',
    what: 'Risk scores are real. The costs and effects of each fix are assumptions to edit with local quotes.',
    problem: 'Communes have small budgets and long wish lists, and few can show why one project comes first.',
    solution: 'Show the commune’s biggest risks, then build a list of fixes that removes the most risk for the money.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"><p class="dim">Loading the map…</p></div><div class="key">Lower <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> Higher average risk. Select a commune.</div></div><section aria-live="polite"><div id="card"></div>${number('cash', 'Budget (US$)', 30000, 0, 1e8, 500)}</section></div><div id="plan" style="margin-top:20px"></div><p><button type="button" id="csv" style="margin-top:12px">Download the plan (CSV)</button></p>`,
    limits: [
      'Costs and effects are placeholders. Replace them with local quotes and results from past projects.',
      'Scores come from UNICEF’s child risk index and describe the whole commune. Villages inside it differ.',
      'High risks count more, because each score is squared before fixes are compared.',
      'Use the result to start a commune meeting. Residents should make the choice.',
    ],
    sources: [SRC.ccri, SRC.adm].join(' '),
  });
  Promise.all([load('data/communes.json'), load('data/provinces.json')])
    .then(([C, P]) => {
      const fs = C.features.filter((f) => f.properties.v),
        risk = (f) => Object.fromEntries(Object.entries(RISK).map(([k, r]) => [k, f.properties.v[r[1]]])),
        avg = (f) => sum(Object.values(risk(f))) / 5;
      const provs = [...new Set(fs.map((f) => f.properties.p))].sort();
      $('ctl').innerHTML = select('prov', 'Province', provs, 'Battambang') + '<label>Commune<select id="com"></select></label>';
      let cur, last;
      const fill = () => {
        const l = fs.filter((f) => f.properties.p === $('prov').value).sort((a, b) => a.properties.n.localeCompare(b.properties.n));
        $('com').innerHTML = l.map((f) => `<option value="${esc(f.properties.c)}">${esc(f.properties.n)} (${esc(f.properties.d)})</option>`).join('');
        cur = l.reduce((a, b) => (avg(b) > avg(a) ? b : a));
        $('com').value = cur.properties.c;
      };
      const map = drawMap($('map'), C.features, {
        label: 'Average risk by commune',
        lines: P.features,
        tip: (f) => `<b>${esc(f.properties.n)}</b><br>${esc(f.properties.d)}, ${esc(f.properties.p)}`,
        pick: (f) => {
          if (!f.properties.v) return;
          if ($('prov').value !== f.properties.p) ($('prov').value = f.properties.p), fill();
          cur = f;
          $('com').value = f.properties.c;
          draw();
        },
      });
      map.paint((f) => f.properties.v && heat((avg(f) - 2) / 6));
      function draw() {
        const r = risk(cur);
        last = choose(r, num($('cash')));
        map.select((f) => f === cur);
        const o = Object.entries(RISK).sort((a, b) => r[b[0]] - r[a[0]]);
        $('card').innerHTML = `<h2>${esc(cur.properties.n)}</h2><p class="dim">${esc(cur.properties.d)}, ${esc(cur.properties.p)}. ${int(cur.properties.v[13])} children under 18.</p><h3 style="margin-top:14px">Risks, highest first</h3>${bars(o.map(([k, q]) => [q[0], r[k], q[2], `${one(r[k])}`]), 10)}<h3 style="margin-top:14px">After the plan</h3>${bars(o.map(([k, q]) => [q[0], last.left[k], q[2], one(last.left[k])]), 10)}`;
        $('plan').innerHTML = `<h3>Suggested plan: $${int(num($('cash')) - last.cash)} of $${int(num($('cash')))}</h3>` + table(['Order', 'Fix', 'Cost', 'Helps with'], last.plan.map((f, i) => [i + 1, esc(f[0]), '$' + int(f[1]), Object.entries(f[2]).map(([k, s]) => `${RISK[k][0].toLowerCase()} −${int(s * 100)}%`).join(', ')])) + (last.plan.length ? '' : '<p class="dim">No fix on the list fits this budget and these risks.</p>');
      }
      onInput(root, (e) => {
        if (e.target.id === 'prov') fill();
        if (e.target.id === 'com') cur = fs.find((f) => f.properties.c === $('com').value);
        draw();
      });
      $('csv').onclick = () => download('commune-plan.csv', [['commune', 'province', 'order', 'fix', 'cost_usd'], ...last.plan.map((f, i) => [cur.properties.n, cur.properties.p, i + 1, f[0], f[1]])]);
      fill();
      draw();
    })
    .catch(fail(root));
}
