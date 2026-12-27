// 4. Typhoon impact forecast: a wind model along real storm tracks, scored by district.
import { drawMap, esc, load, xy } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, fail, SRC, table, int, km, LEVELS, clamp } from '../../lib/proto.js';

// Wind at r km from the centre: rises to the peak at rm, then fades with distance (modified Rankine profile).
export const windAt = (vmax, r, rm = 40) => (r < rm ? vmax * (r / rm) : vmax * (rm / r) ** 0.6);
export function mount(root) {
  const $ = frame(root, {
    title: 'Which districts will this storm hit?',
    kind: 'mixed',
    what: 'Tracks are real. The wind around each track is a simple model.',
    problem: 'A storm track shows a line on a map, not which districts and how many people face strong wind.',
    solution: 'Model the wind along the track, then move the track north and south to show how sure the answer is.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><div id="map"><p class="dim">Loading the map…</p></div><div class="key"><i style="background:${LEVELS[0]}"></i>Under 40 km/h <i style="background:${LEVELS[1]}"></i>40 to 62 <i style="background:${LEVELS[2]}"></i>63 to 88 <i style="background:${LEVELS[3]}"></i>89 or more</div></div>
<section aria-live="polite"><div id="sum"></div>${slider('shift', 'Move track north or south', -200, 200, 0, 10, ' km')}${slider('gain', 'Storm strength', 50, 200, 100, 5, '%')}<div id="top" style="margin-top:14px"></div></section></div>`,
    limits: [
      'Chance is the share of nine tracks, moved up to 100 km either way, that bring wind of 63 km/h or more. It is not an official forecast chance.',
      'Hills, forest and landfall are ignored, and most damage here comes from flooding, which this does not model.',
      'Only storms since 1980 that passed near Cambodia are listed.',
    ],
    sources: `Tracks: <a href="https://www.ncei.noaa.gov/products/international-best-track-archive">NOAA IBTrACS v04r01</a>. People: <a href="https://data.humdata.org/dataset/cambodia---risk-assessment-indicators">HeiGIT</a>, CC BY-SA. ${SRC.adm}`,
  });
  Promise.all([load('data/storms.json'), load('data/districts.json'), load('data/provinces.json'), load('data/flood-access.json')])
    .then(([S, D, P, A]) => {
      const list = S.map((s, i) => [i, `${s[1]} ${s[0]}`]).filter(([i]) => S[i][2].some((p) => p[2])).reverse();
      const pick = list.find(([i]) => S[i][0] === 'Ketsana' && S[i][1] === 2009)?.[0] ?? list[0][0];
      $('ctl').innerHTML = select('storm', 'Storm', list, pick);
      const map = drawMap($('map'), D.features, {
        label: 'Modelled wind by district',
        lines: P.features,
        tip: (f) => `<b>${esc(f.properties.adm2_name)}</b><br>${int(f.w)} km/h, chance ${int(f.chance * 100)}%`,
      });
      for (const f of D.features) {
        const r = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((q) => q[0]).sort((a, b) => b.length - a.length)[0];
        f.at = [0, 1].map((k) => r.reduce((s, c) => s + c[k], 0) / r.length);
        f.pop = A.d[f.properties.adm2_srcid.replace('KH', '')]?.[0] ?? null;
      }
      function draw() {
        const T = S[$('storm').value][2],
          path = [];
        for (let i = 1; i < T.length; i++) {
          const [a, b] = [T[i - 1], T[i]];
          for (let k = 0; k < 6; k++) path.push([a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6, (a[2] ?? b[2] ?? 0) + (((b[2] ?? a[2] ?? 0) - (a[2] ?? b[2] ?? 0)) * k) / 6]);
        }
        const shift = num($('shift')) / 111,
          gain = (num($('gain')) / 100) * 1.852;
        const peak = (at, s) => Math.max(0, ...path.map((p) => windAt(p[2] * gain, km(at, [p[0], p[1] + s]))));
        for (const f of D.features) {
          f.w = peak(f.at, shift);
          f.chance = [-4, -3, -2, -1, 0, 1, 2, 3, 4].filter((k) => peak(f.at, shift + (k * 25) / 111) >= 63).length / 9;
        }
        map.paint((f) => LEVELS[f.w >= 89 ? 3 : f.w >= 63 ? 2 : f.w >= 40 ? 1 : 0]);
        map.over.innerHTML = `<path d="M${T.map((p) => xy(p[0], p[1] + shift).map((v) => v.toFixed(1)).join()).join('L')}" style="fill:none;stroke:#fff;stroke-width:2.5"/>`;
        const hit = D.features.filter((f) => f.w >= 63),
          pop = hit.reduce((s, f) => s + (f.pop || 0), 0);
        $('sum').innerHTML = `<p><span class="big">${hit.length}</span> of ${D.features.length} districts at 63 km/h or more</p><p class="dim">${int(pop)} people live there. Tracks are drawn every 6 hours, peak ${int(Math.max(...T.map((p) => p[2] || 0)) * gain)} km/h.</p>`;
        $('top').innerHTML = table(['District', 'Wind', 'Chance', 'People'], [...D.features].sort((a, b) => b.chance - a.chance || b.w - a.w).slice(0, 8).map((f) => [`${esc(f.properties.adm2_name)}<br><span class="dim small">${esc(f.properties.adm1_name)}</span>`, int(f.w) + ' km/h', int(f.chance * 100) + '%', int(f.pop)]));
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
