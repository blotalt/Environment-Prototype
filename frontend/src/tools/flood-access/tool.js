// Flood access finder. mount() receives a detached element that already holds view.html.
import { esc, fmt, load, ramp, drawMap, xy } from '../../lib/kit.js';

export function mount(root) {
  const $ = (i) => root.querySelector('#' + i);

  const RM = {
    p: ramp(['#22356f', '#8c4a86', '#e8553f', '#ffd166']),
    e: ramp(['#22356f', '#2f7fc4', '#a9ecff']),
    t: ramp(['#22356f', '#7b62c9', '#e8dcff']),
  };
  let D,
    fs,
    m,
    rp = 0,
    by = 'p',
    cur,
    z = 1;
  const id = (f) => f.properties.adm2_srcid.replace(/\D/g, '').padStart(4, '0'),
    d = (f) => D.d[id(f)];
  const E = (f) => (d(f) ? d(f)[1 + rp] : null),
    T = (f) => (d(f) ? d(f)[3 + rp] : null),
    Pp = (f) => (E(f) == null || T(f) == null ? null : E(f) * T(f));
  const V = () => ({ p: Pp, e: E, t: T })[by];
  const sch = (f) => D.schools.filter((s) => s[7] === id(f));
  function inside(x, y, g) {
    let c = false;
    for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
      for (const r of p)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++)
          if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0])
            c = !c;
    return c;
  }
  function dots() {
    const s = Math.max(0.25, Math.sqrt(z) * z ** 0.3);
    let h = '';
    if ($('sc').ariaPressed === 'true')
      h += D.schools
        .map((a, i) => {
          const [x, y] = xy(a[0], a[1]);
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.9 * s).toFixed(2)}" fill="#fff" fill-opacity=".85" data-h="${esc(`<b>${esc(a[2])}</b><br>${esc(a[3])}, ${esc(a[4])}<br>${a[5]} pupils (2012)${a[6] != null ? `<br>${a[6]} km to nearest listed site` : ''}`)}"/>`;
        })
        .join('');
    if ($('si').ariaPressed === 'true')
      h += D.sites
        .map((a) => {
          const [x, y] = xy(a[0], a[1]),
            q = 3.6 * s;
          return `<path d="M${x} ${y - q}L${x + q} ${y + q}L${x - q} ${y + q}Z" fill="#4fe3a1" stroke="#0b1433" style="stroke:#0b1433" data-h="${esc(`<b>${esc(a[2])}</b><br>${esc(a[3])}<br>Families sheltered: ${a[4] ?? 'no data'}`)}"/>`;
        })
        .join('');
    m.over.innerHTML = h;
  }
  function paint() {
    const g = V(),
      v = fs
        .map(g)
        .filter((x) => x != null)
        .sort((a, b) => a - b),
      mx = v[Math.floor(v.length * 0.97)];
    m.paint((f) => {
      const x = g(f);
      return x == null ? null : RM[by](Math.sqrt(x / mx));
    });
    $('key').innerHTML =
      `Lower <span class="g" style="background:linear-gradient(90deg,${[0, 0.33, 0.66, 1].map(RM[by]).join()})"></span> higher <i style="background:var(--none)"></i>No data <i style="background:#fff;border-radius:50%;width:9px;height:9px"></i>Primary school in flood area <i style="background:#4fe3a1;clip-path:polygon(50% 0,100% 100%,0 100%)"></i>Evacuation site`;
  }
  function card() {
    const f = cur,
      a = d(f),
      s = sch(f),
      pu = s.reduce((q, x) => q + x[5], 0);
    let h = `<h2>${esc(f.properties.adm2_name)}</h2><p class="dim">${esc(f.properties.adm1_name)}</p>`;
    if (!a) h += '<p class="note">HeiGIT has no figures for this newer district, so it is left blank.</p>';
    else {
      const r = fs.filter((x) => Pp(x) > Pp(f)).length + 1;
      h += `<p style="margin:14px 0"><span class="big">${fmt(E(f))}</span><br>people exposed in a ${rp ? 100 : 10}-year flood, about ${Math.round((E(f) / a[0]) * 100)}% of the district</p><table><tbody><tr><td>Median time to evacuate</td><td class="n">${T(f) == null ? 'no data' : T(f) + ' min'}</td></tr><tr><td>People within 1 hour of a hospital</td><td class="n">${a[9]}%</td></tr><tr><td>Hospitals, and those flooded in a 10-year flood</td><td class="n">${a[7]}, ${a[8]}</td></tr><tr><td>Primary schools in the flood-prone list</td><td class="n">${s.length}</td></tr><tr><td>Pupils in those schools, 2012</td><td class="n">${pu.toLocaleString('en')}</td></tr></tbody></table>${Pp(f) == null ? '' : `<p class="dim small" style="margin-top:10px">Priority rank ${r} of ${fs.filter((x) => Pp(x) != null).length} districts.</p>`}`;
    }
    if (s.length)
      h += `<h3 style="margin-top:14px">Largest schools at risk</h3><table><tbody>${s
        .sort((x, y) => y[5] - x[5])
        .slice(0, 4)
        .map((x) => `<tr><td>${esc(x[2])}</td><td class="n">${x[5].toLocaleString('en')} pupils</td></tr>`)
        .join('')}</tbody></table>`;
    $('card').innerHTML = h;
    m.select((x) => x === cur);
  }
  function top() {
    const p = $('prov').value,
      a = fs
        .filter((f) => Pp(f) != null && (!p || f.properties.adm1_name === p))
        .sort((x, y) => Pp(y) - Pp(x))
        .slice(0, 10);
    $('ln').textContent =
      `${p || 'All Cambodia'}, ${rp ? 100 : 10}-year flood, by people × minutes. Select a row for details.`;
    $('top').innerHTML = a
      .map(
        (f) =>
          `<tr class="pick" tabindex="0" data-c="${id(f)}"><td>${esc(f.properties.adm2_name)}</td><td>${esc(f.properties.adm1_name)}</td><td class="n">${fmt(E(f))}</td><td class="n">${T(f)}</td><td class="n">${sch(f).length}</td></tr>`,
      )
      .join('');
    return a[0];
  }
  Promise.all([load('data/flood-access.json'), load('data/districts.json'), load('data/provinces.json')])
    .then(([a, g, l]) => {
      D = a;
      fs = g.features;
      for (const s of D.schools) s[7] = ((f) => (f ? id(f) : ''))(fs.find((f) => inside(s[0], s[1], f.geometry)));
      m = drawMap($('map'), fs, {
        label: 'Map of districts coloured by flood evacuation priority',
        lines: l.features,
        zoomed: (k) => {
          if (k !== z) {
            z = k;
            dots();
          }
        },
        pick: (f) => {
          cur = f;
          card();
        },
        tip: (f) =>
          `<b>${esc(f.properties.adm2_name)}</b><br>${esc(f.properties.adm1_name)}<br>Exposed: ${fmt(E(f))}<br>Evacuation: ${T(f) == null ? 'no data' : T(f) + ' min'}`,
      });
      $('prov').innerHTML += [...new Set(fs.map((f) => f.properties.adm1_name))]
        .sort()
        .map((p) => `<option>${esc(p)}</option>`)
        .join('');
      cur = top();
      paint();
      dots();
      card();
      $('rp').onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        rp = +b.dataset.r;
        for (const q of $('rp').children) q.ariaPressed = q === b;
        paint();
        top();
        card();
      };
      $('by').onchange = (e) => {
        by = e.target.value;
        paint();
      };
      $('prov').onchange = (e) => {
        const p = e.target.value;
        p ? m.zoomTo((f) => f.properties.adm1_name === p) : m.reset();
        const t = top();
        if (t) {
          cur = t;
          card();
        }
      };
      for (const i of ['sc', 'si'])
        $(i).onclick = (e) => {
          e.target.ariaPressed = e.target.ariaPressed !== 'true';
          dots();
        };
      const go = (e) => {
        const r = e.target.closest('tr');
        if (r && (e.type === 'click' || e.key === 'Enter')) {
          cur = fs.find((f) => id(f) === r.dataset.c);
          card();
          $('card').scrollIntoView({ block: 'center' });
        }
      };
      $('top').onclick = go;
      $('top').onkeydown = go;
    })
    .catch(
      (e) => ($('map').textContent = 'The map data did not load (' + e.message + '). Reload the page to try again.'),
    );
}
