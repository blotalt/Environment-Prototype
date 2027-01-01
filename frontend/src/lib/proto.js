// Shared parts of the project prototypes: page frame, inputs, charts, weather and saved records.
import { esc, load, drawMap, ramp, showTip, hideTip } from './kit.js';

export const C = { calm: '#2b4a94', watch: '#f7e463', alert: '#ff9a3c', severe: '#e8452c' };
export const LEVELS = [C.calm, C.watch, C.alert, C.severe];
export const heat = ramp(['#22356f', '#7a4a86', '#d8553f', '#ffd166']);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sum = (a) => a.reduce((s, x) => s + (x || 0), 0);
export const mean = (a) => {
  const b = a.filter((x) => x != null);
  return b.length ? sum(b) / b.length : null;
};
export const one = (x, unit = '') => (x == null || !isFinite(x) ? 'no data' : x.toFixed(1) + unit);
export const int = (x) => (x == null || !isFinite(x) ? 'no data' : Math.round(x).toLocaleString('en'));
export const badge = (text, level) =>
  `<span class="badge" style="background:${level == null ? 'var(--none)' : LEVELS[level]};color:${level === 1 || level === 2 ? '#0b1433' : '#fff'}">${esc(text)}</span>`;

// KIND says plainly what the numbers on a page are.
const KIND = {
  real: ['Real data', 0],
  mixed: ['Real data and assumptions', 1],
  sim: ['Simulated data', 2],
  form: ['You enter the data', 0],
};

// frame() writes the page and returns $, which finds elements by id inside this tool only.
export function frame(root, o) {
  root.innerHTML = `<header class="band"><h1>${esc(o.title)}</h1><p class="kind">${badge(...KIND[o.kind])} <span class="dim">${esc(o.what)}</span></p>
<div class="why"><p><b>Problem.</b> ${esc(o.problem)}</p><p><b>Prototype.</b> ${esc(o.solution)}</p></div></header>
<div class="band alt">${o.body}</div>
<section class="band"><h2>Limits and sources</h2><ul>${o.limits.map((x) => `<li>${esc(x)}</li>`).join('')}<li>Prototype: do not use it for safety decisions.</li></ul>
<p class="small dim" style="margin-top:14px">${o.sources || 'No outside data is used on this page.'}</p></section>`;
  return (id) => root.querySelector('#' + id);
}
export const SRC = {
  wx: 'Weather: <a href="https://open-meteo.com/">Open-Meteo</a> model data at one point per province, 1 Jan to 25 Dec 2026, CC BY 4.0.',
  air: 'Air: <a href="https://open-meteo.com/en/docs/air-quality-api">CAMS via Open-Meteo</a>, modelled daily mean PM2.5, CC BY 4.0.',
  river:
    'River flow: <a href="https://open-meteo.com/en/docs/flood-api">GloFAS via Open-Meteo</a>, modelled, 1997 to 2026, CC BY 4.0.',
  drought:
    'Rain: <a href="https://data.humdata.org/dataset/khm-rainfall-subnational">CHIRPS via WFP</a>, CC BY. Vegetation health: <a href="https://www.fao.org/giews/earthobservation/country/index.jsp?code=KHM&lang=en">FAO GIEWS</a>, FAO terms.',
  ccri: 'Commune scores: <a href="https://data.humdata.org/dataset/cambodia-children-s-climate-risk-index-ccri-subnational-risk-assessment">UNICEF climate risk index</a>, 0 to 10, CC BY.',
  trash: 'Trash: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9322170/">Pheakdey et al. 2022</a>, CC BY 4.0.',
  adm: 'Boundaries: <a href="https://data.humdata.org/dataset/cod-ab-khm">OCHA</a>, CC BY-IGO.',
};

export const select = (id, label, options, value) =>
  `<label>${esc(label)}<select id="${id}">${options
    .map((o) => (Array.isArray(o) ? o : [o, o]))
    .map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`)
    .join('')}</select></label>`;
export const slider = (id, label, min, max, value, step = 1, unit = '') =>
  `<label class="r sl">${esc(label)}: <output data-for="${id}" data-unit="${esc(unit)}">${value}${esc(unit)}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
export const number = (id, label, value, min = 0, max = 1e9, step = 'any') =>
  `<label>${esc(label)}<input type="number" id="${id}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`;

// Reads a number and keeps it inside the input's own limits, so an empty box cannot break the sums.
export const num = (el) => {
  const v = parseFloat(el.value);
  return clamp(isFinite(v) ? v : +el.min || 0, el.min === '' ? -Infinity : +el.min, el.max === '' ? Infinity : +el.max);
};
// Runs fn whenever any control in the tool changes, and keeps slider labels current.
export function onInput(root, fn) {
  root.addEventListener('input', (e) => {
    const out = root.querySelector(`output[data-for="${e.target.id}"]`);
    if (out) out.textContent = (+e.target.value).toLocaleString('en') + out.dataset.unit;
    if (!e.target.closest('form')) fn(e);
  });
}
export function setSlider(root, id, value) {
  const el = root.querySelector('#' + id);
  el.value = value;
  const out = root.querySelector(`output[data-for="${id}"]`);
  out.textContent = (+el.value).toLocaleString('en') + out.dataset.unit;
}

export const bars = (rows, max, colour = 'var(--acc)', unit = '') =>
  rows
    .map(
      ([n, v, c, text]) =>
        `<div class="row"><span>${esc(n)}</span><span class="t"><i style="width:${clamp((v / (max || 1)) * 100, 0, 100)}%;background:${c || colour}"></i></span><span>${esc(text ?? int(v) + unit)}</span></div>`,
    )
    .join('');
export const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}" class="dim">Nothing to show yet.</td></tr>`}</tbody></table></div>`;

// lines(host, labels, series, {cut, unit, label, mark}) : series = [name, values, colour, dashed]
export function lines(host, labels, series, o = {}) {
  const all = series.flatMap((s) => s[1]).concat(o.cut ?? []).filter((v) => v != null && isFinite(v));
  const lo = o.min ?? Math.min(0, ...all),
    hi = (o.max ?? Math.max(...all, lo + 1)) || 1,
    w = Math.max(280, host.clientWidth || 600),
    h = o.h || 210,
    n = labels.length,
    x = (i) => 44 + (i / Math.max(1, n - 1)) * (w - 56),
    y = (v) => 10 + (1 - (clamp(v, lo, hi) - lo) / (hi - lo || 1)) * (h - 38);
  const path = (v) => {
    let on = false;
    return v
      .map((a, i) => {
        if (a == null || !isFinite(a)) return (on = false) || '';
        const s = (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(a).toFixed(1);
        on = true;
        return s;
      })
      .join('');
  };
  const f = (v) => (Math.abs(v) >= 100 ? int(v) : +v.toFixed(1));
  const ticks = [...new Set((w < 520 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((t) => Math.round(t * (n - 1))))];
  host.innerHTML = `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(o.label || series.map((s) => s[0]).join(', '))}">
${[lo, (lo + hi) / 2, hi].map((v) => `<line x1="44" x2="${w - 12}" y1="${y(v)}" y2="${y(v)}" stroke="#2a3a74"/><text x="0" y="${y(v) + 4}">${f(v)}</text>`).join('')}
${o.cut == null ? '' : `<line x1="44" x2="${w - 12}" y1="${y(o.cut)}" y2="${y(o.cut)}" stroke="#f7e463" stroke-dasharray="5 4"/>`}
${series.map((s) => `<path d="${path(s[1])}" fill="none" stroke="${s[2]}" stroke-width="2.2"${s[3] ? ' stroke-dasharray="6 4"' : ''}/>`).join('')}
${o.mark == null ? '' : `<line x1="${x(o.mark)}" x2="${x(o.mark)}" y1="8" y2="${h - 26}" stroke="#fff"/>`}
${ticks.map((i, k) => `<text x="${x(i)}" y="${h - 5}" text-anchor="${k === 0 ? 'start' : k === ticks.length - 1 ? 'end' : 'middle'}">${esc(labels[i])}</text>`).join('')}</svg>
<div class="key">${series.map((s) => `<i style="background:${s[2]}"></i>${esc(s[0])}`).join(' ')}${o.cut == null ? '' : `<i style="background:#f7e463;height:3px"></i>${esc(o.cutName || 'Cut-off')}`}</div>`;
  const svg = host.querySelector('svg');
  svg.onpointermove = (e) => {
    const i = clamp(Math.round(((e.clientX - svg.getBoundingClientRect().left - 44) / (w - 56)) * (n - 1)), 0, n - 1);
    showTip(e, `<b>${esc(labels[i])}</b>` + series.map((s) => `<br>${esc(s[0])}: ${s[1][i] == null ? 'no data' : f(s[1][i])}${esc(o.unit || '')}`).join(''));
  };
  svg.onpointerleave = hideTip;
}

export const provinces = () => load('data/provinces.json');
export const provMap = (host, features, label, tip, pick) =>
  drawMap(host, features, { label, tip: (f) => tip(f.properties.adm1_srcid, f), pick: (f) => pick?.(f.properties.adm1_srcid) });

// Weather in one shape for both sources: the saved 2026 replay, and a live 7-day forecast from Open-Meteo.
export const replay = () => load('data/weather.json');
const LIVE = {
  tx: 'temperature_2m_max',
  tn: 'temperature_2m_min',
  rh: 'relative_humidity_2m_mean',
  rain: 'precipitation_sum',
  gust: 'wind_gusts_10m_max',
  et0: 'et0_fao_evapotranspiration',
  cape: 'cape_max',
};
let live;
export function forecast() {
  live ??= replay()
    .then(async (w) => {
      const ks = Object.keys(w.prov),
        at = (i) => ks.map((k) => w.prov[k].at[i]).join(',');
      const q = `latitude=${at(1)}&longitude=${at(0)}&timezone=Asia/Bangkok`;
      const get = async (u) => {
        const r = await fetch(u);
        if (!r.ok) throw Error('forecast ' + r.status);
        return r.json();
      };
      const [d, a] = await Promise.all([
        get(`https://api.open-meteo.com/v1/forecast?${q}&daily=${Object.values(LIVE)}&forecast_days=7`),
        get(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&hourly=pm2_5&forecast_days=5`).catch(() => null),
      ]);
      const days = d[0].daily.time,
        prov = {};
      ks.forEach((k, i) => {
        prov[k] = { n: w.prov[k].n, at: w.prov[k].at };
        for (const v in LIVE) prov[k][v] = d[i].daily[LIVE[v]];
        prov[k].pm = days.map((t) => (a ? mean(a[i].hourly.pm2_5.filter((_, j) => a[i].hourly.time[j].startsWith(t))) : null));
      });
      return { days, prov, live: true };
    })
    .catch((e) => {
      live = undefined;
      throw e;
    });
  return live;
}

// The common "colour provinces by a daily risk" page. o.score(p, i) -> {level, text, ...} or null.
export async function dailyMap(root, $, o) {
  $('daily').innerHTML = `<div class="bar">${select('src', 'Weather', [
    ['replay', 'Replay of 2026'],
    ['live', 'Live 7-day forecast'],
  ])}<div class="grow">${slider('day', 'Day', 0, 358, 0)}</div></div><p id="dsum" aria-live="polite"></p>
<div class="tool"><div><div id="map"></div><div class="key">${o.levels.map((l, i) => `<i style="background:${LEVELS[i]}"></i>${esc(l)}`).join(' ')} <i style="background:var(--none)"></i>No data</div></div><section id="card" aria-live="polite"></section></div>`;
  const [geo, past] = await Promise.all([provinces(), replay()]);
  let W = past,
    day = Math.max(0, past.days.indexOf(o.start || '2026-04-20')),
    prov = o.prov || 'KH12';
  const at = (k) => o.score(W.prov[k], day, W);
  const map = provMap(
    $('map'),
    geo.features,
    o.label,
    (k) => {
      const s = at(k);
      return `<b>${esc(W.prov[k].n)}</b><br>${s ? esc(o.levels[s.level] + ', ' + s.text) : 'No data'}`;
    },
    (k) => {
      prov = k;
      draw();
    },
  );
  function draw() {
    const n = Array(o.levels.length).fill(0);
    for (const k in W.prov) {
      const s = at(k);
      if (s) n[s.level]++;
    }
    root.querySelector('output[data-for="day"]').textContent = W.days[day];
    $('dsum').innerHTML = `<b>${W.days[day]}:</b> ${n.map((x, i) => `${x} ${o.levels[i].toLowerCase()}`).reverse().join(', ')}`;
    map.paint((f) => {
      const s = at(f.properties.adm1_srcid);
      return s && LEVELS[s.level];
    });
    map.select((f) => f.properties.adm1_srcid === prov);
    const s = at(prov);
    $('card').innerHTML =
      `<h2>${esc(W.prov[prov].n)}</h2><p style="margin:8px 0">${s ? badge(o.levels[s.level], s.level) : badge('No data')}</p><div id="detail"></div>`;
    if (s) o.detail($('detail'), s, W.prov[prov], day, W);
  }
  const fit = () => {
    $('day').max = W.days.length - 1;
    $('day').value = day;
  };
  $('src').onchange = async (e) => {
    const want = e.target.value;
    try {
      if (want === 'live') $('dsum').textContent = 'Loading the live forecast…';
      const next = want === 'live' ? await forecast() : past;
      if ($('src').value !== want) return;
      W = next;
      day = want === 'live' ? 0 : Math.max(0, past.days.indexOf(o.start || '2026-04-20'));
      fit();
      draw();
    } catch {
      $('src').value = 'replay';
      W = past;
      fit();
      draw();
      $('dsum').innerHTML += ' <b>The live forecast did not load, so this is still the 2026 replay.</b>';
    }
  };
  $('day').oninput = (e) => {
    day = +e.target.value;
    draw();
  };
  fit();
  draw();
  return { draw, pick: (k) => ((prov = k), draw()), get: () => ({ W, day, prov }) };
}

export { savedNote, store } from './records.js';
export function download(name, rows) {
  // A leading = + - @ would run as a formula in a spreadsheet, so text cells starting that way get a quote mark.
  const cell = (v) => {
    const s = String(v ?? '');
    return `"${(typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const km = (a, b) => {
  const r = Math.PI / 180,
    s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
};
export function fail(root) {
  return (e) => {
    console.error(e);
    root.querySelector('.alt').insertAdjacentHTML('afterbegin', `<p class="note">The data did not load (${esc(e.message)}). Reload the page to try again.</p>`);
  };
}
// Seeded random numbers, so a simulation gives the same run every time.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Heat formulas. Vapour pressure stays about the same through a day, so humidity at the hottest hour
// comes from the daily mean humidity and the mean temperature.
const esat = (t) => 6.112 * Math.exp((17.67 * t) / (t + 243.5));
export const rhAt = (p, i, t) => clamp((p.rh[i] * esat((p.tx[i] + p.tn[i]) / 2)) / esat(t), 5, 100);
export function heatIndex(t, rh) {
  const f = t * 1.8 + 32,
    simple = 0.5 * (f + 61 + (f - 68) * 1.2 + rh * 0.094);
  if ((simple + f) / 2 < 80) return ((simple + f) / 2 - 32) / 1.8;
  const h =
    -42.379 + 2.04901523 * f + 10.14333127 * rh - 0.22475541 * f * rh - 0.00683783 * f * f - 0.05481717 * rh * rh +
    0.00122874 * f * f * rh + 0.00085282 * f * rh * rh - 0.00000199 * f * f * rh * rh;
  return (h - 32) / 1.8;
}
// Wet-bulb temperature from air temperature and humidity (Stull 2011).
export const wetBulb = (t, rh) =>
  t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331) +
  0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035;
// Heat stress outdoors. The Australian Bureau of Meteorology shortcut assumes strong sun, so it counts in full
// only at midday (sun = 1) and fades to the shade value (0.7 wet bulb + 0.3 air) at sunrise and sunset (sun = 0).
export function wbgt(t, rh, sun = 1) {
  const shade = 0.7 * wetBulb(t, rh) + 0.3 * t,
    open = 0.567 * t + 0.393 * (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t)) + 3.94;
  return shade + sun * Math.max(0, open - shade);
}
