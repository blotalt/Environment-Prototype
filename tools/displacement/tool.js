// 22. Displacement tracker: send displaced families to the nearest safe sites and count what they need.
import { drawMap, esc, load, xy } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, fail, SRC, int, one, table, km, bars, sum } from '../../lib/proto.js';

export function assign(from, families, sites) {
  const out = [];
  for (const s of sites.map((s) => ({ s, d: km(from, s) })).sort((a, b) => a.d - b.d)) {
    if (families <= 0) break;
    const n = Math.min(families, s.s[4]);
    out.push({ ...s, n });
    families -= n;
  }
  return { out, left: Math.max(0, families) };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'Where will displaced families go, and what will they need?',
    kind: 'mixed',
    what: 'Districts, people at risk and evacuation sites are real. How many have to move is your scenario.',
    problem: 'When people flee, nobody has one view of who moved, where they are and what is running short.',
    solution: 'Pick a district and a share of people, fill the nearest sites, and list daily needs.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"></div><div class="key"><i style="background:#ff6b4a"></i>Chosen district <i style="background:#4fc1c6"></i>Site with space <i style="background:#ffd166"></i>Full site</div><div id="sites" style="margin-top:16px"></div></div>
<section><div id="card" aria-live="polite"></div>${slider('share', 'Share of exposed people who must move', 1, 100, 10, 1, '%')}${slider('size', 'People in a family', 2, 8, 4.5, 0.5)}${slider('open', 'Sites that can be used', 10, 100, 80, 5, '%')}<h3 style="margin-top:16px">Needed each day</h3><div id="need"></div></section></div>`,
    limits: [
      'Evacuation sites are known here only for Pursat and Oddar Meanchey, from a 2013 survey. Check that each site still exists.',
      'The survey’s family count is used as each site’s capacity. That is an assumption.',
      'Distance is a straight line from the middle of the district. Flooded roads are ignored.',
      'Needs use Sphere minimums: 15 litres of water a day, one toilet for 20 people and 3.5 m² of shelter a person.',
      'A live version would hold personal data, so it needs consent and strong protection.',
    ],
    sources: 'Sites: <a href="https://data.humdata.org/dataset/cambodia-other">HDX survey, 2013</a>. People exposed: <a href="https://data.humdata.org/dataset/cambodia---risk-assessment-indicators">HeiGIT</a>, CC BY-SA. Needs: <a href="https://spherestandards.org/handbook/">Sphere Handbook</a>. ' + SRC.adm,
  });
  Promise.all([load('data/flood-access.json'), load('data/districts.json'), load('data/provinces.json')])
    .then(([A, D, P]) => {
      const sites = A.sites.filter((s) => s[4] > 0),
        fs = D.features.filter((f) => ['Pursat', 'Oddar Meanchey'].includes(f.properties.adm1_name)),
        info = (f) => A.d[f.properties.adm2_srcid.replace('KH', '')];
      for (const f of fs) {
        const r = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((q) => q[0]).sort((a, b) => b.length - a.length)[0];
        f.at = [0, 1].map((k) => sum(r.map((c) => c[k])) / r.length);
      }
      const opts = fs.filter((f) => info(f)?.[1]).sort((a, b) => info(b)[1] - info(a)[1]);
      $('ctl').innerHTML = select('dist', 'District that floods', opts.map((f) => [f.properties.adm2_srcid, `${f.properties.adm2_name}, ${f.properties.adm1_name}`]));
      const map = drawMap($('map'), fs, { label: 'Evacuation sites and the flooded district', lines: P.features, tip: (f) => `<b>${esc(f.properties.adm2_name)}</b><br>${int(info(f)?.[1])} people exposed to flooding`, pick: (f) => { if (info(f)?.[1]) ($('dist').value = f.properties.adm2_srcid), draw(true); } });
      function draw(move) {
        const f = fs.find((q) => q.properties.adm2_srcid === $('dist').value),
          people = Math.round((info(f)[1] * num($('share'))) / 100),
          size = num($('size')),
          usable = sites.filter((_, i) => (i * 37) % 100 < num($('open'))),
          near = usable.filter((s) => km(f.at, s) < 80),
          { out, left } = assign(f.at, Math.ceil(people / size), near);
        map.paint((q) => (q === f ? '#ff6b4a' : '#1d3068'));
        if (move) map.zoomTo((q) => q.properties.adm1_name === f.properties.adm1_name);
        const got = new Map(out.map((o) => [o.s, o]));
        map.over.innerHTML = out.map((o) => `<path d="M${xy(...f.at)}L${xy(o.s[0], o.s[1])}" style="stroke:#fff;stroke-width:1;opacity:.5"/>`).join('') + near.map((s) => { const [x, y] = xy(s[0], s[1]), o = got.get(s); return `<circle cx="${x}" cy="${y}" r="2.6" fill="${o && o.n >= s[4] ? '#ffd166' : '#4fc1c6'}" data-h="${esc(`<b>${esc(s[2])}</b><br>${o ? int(o.n) : 0} of ${int(s[4])} families`)}"/>`; }).join('');
        const placed = sum(out.map((o) => o.n)),
          fam = Math.ceil(people / size);
        $('card').innerHTML = `<p><span class="big">${int(people)}</span> people, about ${int(fam)} families, must move</p>${bars([['Placed', placed, '#4fc1c6'], ['No space', left, '#e8452c']], fam)}<p class="note">${left ? `<b>${int(left)} families have nowhere to go</b> within 80 km. Open more sites or bring tents.` : `Everyone fits into ${out.length} site${out.length === 1 ? '' : 's'}. The furthest is ${one(out.at(-1)?.d)} km away.`}</p>`;
        $('need').innerHTML = table(['Need', 'Amount'], [['Water', int(people * 15) + ' litres'], ['Toilets', int(Math.ceil(people / 20))], ['Shelter', int(people * 3.5) + ' m²'], ['Tents for families without space', int(left)]]);
        $('sites').innerHTML = '<h3>Send families here</h3>' + table(['Site', 'Distance', 'Families', 'Full'], out.slice(0, 12).map((o) => [`${esc(o.s[2])}, ${esc(o.s[3])}<br><span class="dim small">${o.s[1]}, ${o.s[0]}</span>`, one(o.d) + ' km', int(o.n), int((o.n / o.s[4]) * 100) + '%'])) + (out.length > 12 ? `<p class="dim">And ${out.length - 12} more sites.</p>` : '');
      }
      onInput(root, (e) => draw(e.target.id === 'dist'));
      draw(true);
    })
    .catch(fail(root));
}
