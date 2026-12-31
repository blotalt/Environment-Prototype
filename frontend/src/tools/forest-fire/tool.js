// 8. Forest fire watch: real satellite detections, grouped into places to patrol, plus patrol reports.
import { esc, load, xy } from '../../lib/kit.js';
import { frame, select, fail, SRC, table, int, one, provinces, provMap, heat, savedNote, store, today, onInput } from '../../lib/proto.js';

export function mount(root) {
  const saved = store('patrol');
  const $ = frame(root, {
    title: 'Where should patrols look for fires first?',
    kind: 'real',
    what: 'Satellite heat detections from 19 to 26 December 2026. Patrol reports are yours.',
    problem: 'Satellite points, drone photos and patrol notes sit in different places, so teams chase old fires.',
    solution: 'Group fresh satellite points into small areas, rank them, and mark each one as checked.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key">Fewer <span class="g" style="background:linear-gradient(90deg,#22356f,#7a4a86,#d8553f,#ffd166)"></span> More detections by province</div></div><section aria-live="polite"><div id="sum"></div><div id="rank"></div></section></div>
<form id="f" class="bar" style="margin-top:24px"><h3 style="width:100%">Add a patrol or drone report</h3><label>Area<select name="cell" id="cell"></select></label>${select('found', 'What was found', ['Active fire', 'Burnt, now out', 'Farm burning', 'No fire'])}<label>Note<input type="text" name="note" maxlength="200"></label><button>Save report</button></form><div id="log"></div>`,
    limits: [
      'A point is heat seen from space. It can be farm burning, a factory or a real forest fire. This page does not separate forest from farmland.',
      'Small or short fires, and fires under cloud, are missed. Only the NOAA-20 satellite is included, and the saved week does not update by itself.',
      savedNote('Reports', 'Reports are saved in the shared database, where every user can see them. There are no logins yet.'),
    ],
    sources: 'Fires: <a href="https://firms.modaps.eosdis.nasa.gov/active_fire/">NASA FIRMS</a>, VIIRS NOAA-20, near real time. ' + SRC.adm,
  });
  Promise.all([load('data/fires.json'), provinces()])
    .then(([F, geo]) => {
      const name = Object.fromEntries(geo.features.map((f) => [f.properties.adm1_srcid, f.properties.adm1_name]));
      $('ctl').innerHTML =
        select('prov', 'Province', [['', 'All Cambodia'], ...Object.entries(name).sort((a, b) => a[1].localeCompare(b[1]))]) +
        select('since', 'Since', F.days, F.days[0]) +
        select('conf', 'Confidence', [['', 'All'], ['nh', 'Normal and high'], ['h', 'High only']], 'nh');
      let rows, count;
      const map = provMap($('map'), geo.features, 'Fire detections by province', (k) => `<b>${esc(name[k])}</b><br>${count[k] || 0} detections`, (k) => {
        $('prov').value = k;
        draw();
      });
      function draw() {
        const base = F.points.filter((p) => p[2] >= $('since').value && (!$('conf').value || $('conf').value.includes(p[3])));
        count = {};
        base.forEach((p) => (count[p[5]] = (count[p[5]] || 0) + 1));
        const pts = base.filter((p) => !$('prov').value || p[5] === $('prov').value),
          G = {},
          last = F.days.at(-1);
        for (const p of pts) {
          const id = `${(Math.floor(p[1] * 10) / 10 + 0.05).toFixed(2)}, ${(Math.floor(p[0] * 10) / 10 + 0.05).toFixed(2)}`,
            g = (G[id] ??= { id, n: 0, frp: 0, last: '', prov: name[p[5]], score: 0 });
          g.n++;
          g.frp += p[4];
          if (p[2] > g.last) g.last = p[2];
          g.score += p[4] * 0.6 ** ((Date.parse(last) - Date.parse(p[2])) / 864e5);
        }
        const max = Math.max(1, ...Object.values(count));
        map.paint((f) => heat(Math.sqrt((count[f.properties.adm1_srcid] || 0) / max)));
        map.select((f) => f.properties.adm1_srcid === $('prov').value);
        map.over.innerHTML = pts.map((p) => { const [x, y] = xy(p[0], p[1]); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.7" fill="#fff" opacity=".75" pointer-events="none"/>`; }).join('');
        rows = Object.values(G).sort((a, b) => b.score - a.score);
        const keep = $('cell').value;
        $('cell').innerHTML = rows.slice(0, 60).map((g) => `<option>${g.id}</option>`).join('');
        if (rows.slice(0, 60).some((g) => g.id === keep)) $('cell').value = keep;
        $('sum').innerHTML = `<p><span class="big">${int(pts.length)}</span> detections in ${rows.length} areas</p>`;
        const seen = new Map(saved.all().map((r) => [r.cell, r.found]));
        $('rank').innerHTML = '<h3 style="margin:12px 0 4px">Check these first</h3>' + table(['Area (lat, lon)', 'Points', 'Last seen', 'Status'], rows.slice(0, 8).map((g) => [`${g.id}<br><span class="dim small">${esc(g.prov)}, about 11 km wide</span>`, g.n, g.last.slice(5), esc(seen.get(g.id) || 'Not checked')]));
        $('log').innerHTML = saved.all().length ? '<h3>Saved reports</h3>' + table(['Date', 'Area', 'Found', 'Note'], [...saved.all()].reverse().map((r) => [r.date, r.cell, r.found, r.note].map(esc))) : '';
      }
      $('f').onsubmit = async (e) => {
        e.preventDefault();
        if (!$('cell').value) return;
        const f = e.target;
        if (await saved.add({ date: today(), cell: $('cell').value, found: $('found').value, note: f.note.value.trim() })) f.note.value = '';
        draw();
      };
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
