// 20. National disaster reporting app: one form in Khmer and English that catches double reports.
import { esc, load } from '../../lib/kit.js';
import { frame, fail, store, table, today, download, int, sum, SRC, onInput } from '../../lib/proto.js';

const TYPE = { flood: ['Flood', 'ទឹកជំនន់'], storm: ['Storm', 'ខ្យល់ព្យុះ'], lightning: ['Lightning', 'រន្ទះបាញ់'], drought: ['Drought', 'រាំងស្ងួត'], fire: ['Fire', 'អគ្គិភ័យ'], bank: ['Riverbank collapse', 'បាក់ច្រាំងទន្លេ'] };
const COUNT = { dead: ['Deaths', 'ស្លាប់'], hurt: ['Injured', 'រងរបួស'], houses: ['Houses damaged', 'ផ្ទះខូចខាត'], ha: ['Crops damaged (ha)', 'ដំណាំខូចខាត (ហិកតា)'] };
const WINDOW = { drought: 60, flood: 14 };
// The same type in the same commune, close in time, is probably the same event.
export const same = (a, b) => a.type === b.type && a.commune === b.commune && Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 864e5 <= (WINDOW[a.type] ?? 3);
export function mount(root) {
  const saved = store('reports');
  const two = ([en, km]) => `${esc(en)} <span lang="km" class="km">${esc(km)}</span>`;
  const $ = frame(root, {
    title: 'Can every disaster be reported once, and only once?',
    kind: 'form',
    what: 'Reports are typed in here and stay in this browser.',
    problem: 'The same event is often filed several times, so national totals count people and houses twice.',
    solution: 'A short form checks for a matching report first, and lets the commune update it instead.',
    body: `<div class="tool"><form id="f"><div class="bar"><label>${two(['What happened', 'ព្រឹត្តិការណ៍'])}<select name="type">${Object.entries(TYPE).map(([k, [a, b]]) => `<option value="${k}">${a} / ${b}</option>`).join('')}</select></label><label>${two(['Date', 'កាលបរិច្ឆេទ'])}<input type="date" name="date" required></label></div>
<div class="bar"><label>${two(['Province', 'ខេត្ត'])}<select name="prov" id="prov"></select></label><label>${two(['Commune', 'ឃុំ'])}<select name="commune" id="commune"></select></label></div>
<div class="bar">${Object.entries(COUNT).map(([k, t]) => `<label>${two(t)}<input type="number" name="${k}" min="0" max="1000000" step="1" value="0" required></label>`).join('')}</div><button>Check and send</button><div id="dup" aria-live="assertive"></div></form>
<section><div id="tot" aria-live="polite"></div></section></div><div id="list" style="margin-top:22px"></div><p class="bar" style="margin-top:14px"><button type="button" id="demo">Add example reports</button><button type="button" id="csv">Download (CSV)</button><button type="button" id="clear">Remove all</button></p>`,
    limits: [
      'Two reports match when the type and commune are the same and the dates are close: 3 days, 14 for floods, 60 for drought. Real events can cross commune lines, which this misses.',
      'A real version needs logins, checking by the district, a shared database and offline use. It also needs NCDM as a partner.',
      'Do not type names or phone numbers here.',
      'The Khmer labels are a draft. A fluent speaker must check them.',
    ],
    sources: SRC.adm,
  });
  let avoided = 0,
    waiting = null;
  const f = $('f');
  f.date.value = f.date.max = today();
  load('data/communes.json')
    .then((g) => {
      const by = {},
        name = {};
      for (const { properties: p } of g.features) {
        (by[p.p] ??= []).push([p.c, `${p.n} (${p.d})`]);
        name[p.c] = [p.n, p.d, p.p];
      }
      $('prov').innerHTML = Object.keys(by).sort().map((p) => `<option>${esc(p)}</option>`).join('');
      const fill = () => ($('commune').innerHTML = by[$('prov').value].sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join(''));
      $('prov').onchange = fill;
      fill();
      function draw() {
        const a = saved.all();
        $('tot').innerHTML = `<h2>${a.length} event${a.length === 1 ? '' : 's'}</h2>` + table(['Total', ''], Object.entries(COUNT).map(([k, t]) => [two(t), int(sum(a.map((r) => +r[k])))])) + `<p class="note">${avoided} double report${avoided === 1 ? '' : 's'} caught since you opened this page.</p>`;
        $('list').innerHTML = '<h3>Reports</h3>' + table(['Date', 'Event', 'Commune', ...Object.values(COUNT).map((c) => c[0]), 'Updates'], [...a].sort((x, y) => y.date.localeCompare(x.date)).map((r) => [esc(r.date), esc(TYPE[r.type]?.[0]), esc((name[r.commune] || ['Unknown']).join(', ')), ...Object.keys(COUNT).map((k) => int(+r[k])), +r.updates || 0]));
        $('csv').disabled = $('clear').disabled = !a.length;
      }
      const add = (r) => saved.save([...saved.all(), { ...r, id: `${Date.now()}-${saved.all().length}`, updates: 0 }]);
      const done = (msg) => {
        waiting = null;
        $('dup').innerHTML = `<p class="note">${msg}</p>`;
        for (const k in COUNT) f[k].value = 0;
        draw();
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const r = { type: f.type.value, date: f.date.value, commune: f.commune.value };
        for (const k in COUNT) r[k] = Math.max(0, Math.round(+f[k].value || 0));
        const hit = saved.all().find((x) => same(x, r));
        if (!hit) return add(r), done('Report saved as a new event.');
        waiting = [r, hit];
        $('dup').innerHTML = `<div class="note"><b>This may already be reported.</b><br>${esc(TYPE[hit.type][0])} in ${esc(name[hit.commune]?.[0])} on ${esc(hit.date)}: ${Object.entries(COUNT).map(([k, c]) => `${c[0].toLowerCase()} ${int(+hit[k])}`).join(', ')}.<div class="seg" style="margin-top:10px"><button type="button" data-a="merge">Same event: use my new numbers</button><button type="button" data-a="new">Different event: add it</button></div></div>`;
      };
      $('dup').onclick = (e) => {
        const a = e.target.dataset.a;
        if (!a || !waiting) return;
        const [r, hit] = waiting;
        if (a === 'new') return add(r), done('Report saved as a separate event.');
        avoided++;
        saved.save(saved.all().map((x) => (x.id === hit.id ? { ...x, ...r, date: x.date, updates: x.updates + 1 } : x)));
        done('The earlier report was updated, so nothing is counted twice.');
      };
      onInput(f, () => {});
      f.addEventListener('input', () => {
        if (waiting) (waiting = null), ($('dup').innerHTML = '');
      });
      $('demo').onclick = () => {
        const c = by['Prey Veng'].map((x) => x[0]);
        [['storm', '2026-05-12', c[0], 0, 2, 34, 0], ['lightning', '2026-06-03', c[3], 1, 1, 0, 0], ['flood', '2026-09-28', c[5], 0, 0, 120, 340]].forEach(([type, date, commune, dead, hurt, houses, ha]) => {
          const r = { type, date, commune, dead, hurt, houses, ha };
          if (!saved.all().some((x) => same(x, r))) add(r);
        });
        draw();
      };
      $('csv').onclick = () => download('disaster-reports.csv', [['date', 'type', 'commune_code', 'commune', 'district', 'province', ...Object.keys(COUNT)], ...saved.all().map((r) => [r.date, r.type, r.commune, ...(name[r.commune] || ['', '', '']), ...Object.keys(COUNT).map((k) => +r[k])])]);
      $('clear').onclick = () => {
        if (confirm('Remove every report saved in this browser? This cannot be undone.')) saved.save([]), draw();
      };
      draw();
    })
    .catch(fail(root));
}
