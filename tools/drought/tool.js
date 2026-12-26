// Drought early warning. mount() receives a detached element that already holds view.html.
import { esc, load, ramp, drawMap, showTip, hideTip } from '../../lib/kit.js';

export function mount(root) {
  const $ = (i) => root.querySelector('#' + i);

  const C = ['#2b4a94', '#f7e463', '#ff9a3c', '#e8452c'],
    L = ['Normal', 'Watch', 'Alert', 'Severe'],
    MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  let D,
    fs,
    m,
    t,
    k = 'KH02';
  const rs = (o, i) => (o.r[i] == null || o.a[i] == null || o.a[i] < 100 ? 0 : o.r[i] < 60 ? 2 : o.r[i] < 80 ? 1 : 0),
    vs = (o, i) => (o.v[i] == null ? 0 : o.v[i] < 35 ? 2 : o.v[i] < 40 ? 1 : 0);
  const lev = (o, i) => (o.r[i] == null && o.v[i] == null ? null : Math.min(3, rs(o, i) + vs(o, i)));
  const mt = (i) => MN[+D.months[i].slice(5) - 1] + ' ' + D.months[i].slice(0, 4);
  function chart(id, key, name, lo, hi, cut, unit) {
    const s = $(id),
      w = s.clientWidth || 400,
      h = 150,
      a = Math.max(0, t - 59),
      b = a + 59,
      o = D.prov[k],
      x = (i) => 34 + ((i - a) / (b - a)) * (w - 44),
      y = (v) => 12 + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (h - 36);
    let p = '',
      on = false;
    for (let i = a; i <= b && i < D.months.length; i++) {
      const v = o[key][i];
      if (v == null) {
        on = false;
        continue;
      }
      p += (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1);
      on = true;
    }
    let g = '';
    for (let i = a; i <= b; i++)
      if (D.months[i]?.endsWith('-01'))
        g += `<text x="${x(i)}" y="${h - 4}" text-anchor="middle">${D.months[i].slice(0, 4)}</text>`;
    s.setAttribute('height', h);
    s.innerHTML = `<line x1="34" x2="${w - 10}" y1="${y(cut)}" y2="${y(cut)}" stroke="#f7e463" stroke-dasharray="4 4"/><text x="0" y="${y(cut) + 4}">${cut}</text><text x="0" y="${y(hi) + 6}">${hi}</text><path d="${p}" fill="none" stroke="#7fd6da" stroke-width="2"/>${o[key][t] == null ? '' : `<circle cx="${x(t)}" cy="${y(o[key][t])}" r="5" fill="#fff"/>`}${g}`;
    s.onpointermove = (e) => {
      const i = Math.round(a + ((e.clientX - s.getBoundingClientRect().left - 34) / (w - 44)) * (b - a));
      if (D.months[i] && i >= a)
        showTip(e, `<b>${mt(i)}</b><br>${name}: ${o[key][i] ?? 'no data'}${o[key][i] == null ? '' : unit}`);
    };
    s.onpointerleave = hideTip;
  }
  function card() {
    const o = D.prov[k],
      l = lev(o, t),
      dry = o.a[t] != null && o.a[t] < 100;
    $('card').innerHTML =
      `<h2>${esc(o.n)}</h2><p style="margin:8px 0"><span style="display:inline-block;padding:3px 12px;border-radius:4px;font-weight:700;background:${l == null ? 'var(--none)' : C[l]};color:${l === 1 || l === 2 ? '#0b1433' : '#fff'}">${l == null ? 'No data' : L[l]}</span> <span class="dim">${mt(t)}</span></p>
 <p>Rain over 3 months: <b>${o.r[t] == null ? 'no data' : o.r[t] + '% of normal'}</b>${dry ? ' <span class="dim">(dry season, not counted)</span>' : ''}. Vegetation health: <b>${o.v[t] ?? 'no data'}</b>.</p>
 <h3 style="margin-top:16px">3-month rain, % of normal</h3><svg id="c1" width="100%"></svg><h3 style="margin-top:10px">Vegetation health, 0 to 100</h3><svg id="c2" width="100%"></svg><p class="dim small">Five years. Dashed line: the first cut-off. White dot: the chosen month.</p>`;
    chart('c1', 'r', 'Rain', 0, 200, 80, '%');
    chart('c2', 'v', 'Vegetation health', 0, 100, 40, '');
    m.select((f) => f.properties.adm1_srcid === k);
  }
  function draw() {
    const P = Object.values(D.prov),
      n = [0, 0, 0, 0];
    P.forEach((o) => {
      const l = lev(o, t);
      if (l != null) n[l]++;
    });
    $('sum').innerHTML = `<b>${mt(t)}:</b> ${n[3]} severe, ${n[2]} alert, ${n[1]} watch, ${n[0]} normal`;
    m.paint((f) => {
      const l = lev(D.prov[f.properties.adm1_srcid], t);
      return l == null ? null : C[l];
    });
    root.querySelectorAll('#cal rect.on').forEach((r) => r.classList.remove('on'));
    $('cal').querySelector(`[data-i="${t}"]`)?.classList.add('on');
    $('prev').disabled = t < 1;
    $('next').disabled = t >= D.months.length - 1;
    card();
  }
  function cal() {
    const P = Object.values(D.prov),
      w = Math.max(300, $('cal').clientWidth),
      cw = (w - 36) / 43,
      ch = Math.min(18, Math.max(14, cw)),
      r = ramp(['#1a2858', '#a5452f', '#ff7a4a', '#ffe08a']);
    let s = '';
    D.months.forEach((mo, i) => {
      const y = +mo.slice(0, 4) - 1984,
        q = +mo.slice(5) - 1,
        n = P.filter((o) => lev(o, i) >= 2).length;
      s += `<rect data-i="${i}" x="${(36 + y * cw).toFixed(1)}" y="${q * ch}" width="${(cw - 1).toFixed(1)}" height="${ch - 1}" fill="${r(n / 20)}" data-n="${n}"/>`;
    });
    for (let q = 0; q < 12; q += w < 600 ? 2 : 1) s += `<text x="0" y="${q * ch + 12}">${MN[q]}</text>`;
    for (let y = 1985; y <= 2026; y += w < 600 ? 10 : 5)
      s += `<text x="${36 + (y - 1984) * cw}" y="${12 * ch + 16}">${y}</text>`;
    $('cal').innerHTML =
      `<style>#cal rect{cursor:pointer}#cal rect.on{stroke:#fff;stroke-width:2.5}</style><svg width="100%" height="${12 * ch + 22}" role="img" aria-label="Number of provinces at alert, by month and year">${s}</svg><div class="key">0 provinces <span class="g" style="background:linear-gradient(90deg,${[0, 0.33, 0.66, 1].map(r).join()})"></span> 20 or more</div>`;
    const g = $('cal').querySelector('svg');
    g.onclick = (e) => {
      if (e.target.dataset.i) {
        t = +e.target.dataset.i;
        draw();
      }
    };
    g.onpointermove = (e) =>
      e.target.dataset.i
        ? showTip(e, `<b>${mt(+e.target.dataset.i)}</b><br>${e.target.dataset.n} of 25 provinces at Alert or Severe`)
        : hideTip();
    g.onpointerleave = hideTip;
  }
  Promise.all([load('data/drought.json'), load('data/provinces.json')])
    .then(([d, a]) => {
      D = d;
      fs = a.features;
      t = D.months.length - 1;
      const n = Object.values(D.prov).filter((o) => lev(o, t) >= 2).length,
        rn = Object.values(D.prov).filter((o) => rs(o, t) > 0).length;
      $('head').textContent =
        `Crops look stressed in ${n} of 25 provinces, ${rn ? `and ${rn} are short of rain` : 'but rain is near normal'}`;
      m = drawMap($('map'), fs, {
        label: 'Map of provinces coloured by drought level',
        pick: (f) => {
          k = f.properties.adm1_srcid;
          card();
        },
        tip: (f) => {
          const o = D.prov[f.properties.adm1_srcid],
            l = lev(o, t);
          return `<b>${esc(o.n)}</b><br>${l == null ? 'No data' : L[l]}<br>Rain ${o.r[t] ?? '?'}% of normal, vegetation ${o.v[t] ?? '?'}`;
        },
      });
      $('key').innerHTML = L.map((x, i) => `<i style="background:${C[i]}"></i>${x}`).join(' ');
      cal();
      draw();
      $('prev').onclick = () => {
        t--;
        draw();
      };
      $('next').onclick = () => {
        t++;
        draw();
      };
      $('now').onclick = () => {
        t = D.months.length - 1;
        draw();
      };
      let ww = innerWidth;
      addEventListener('resize', () => {
        if (root.isConnected && innerWidth !== ww) {
          ww = innerWidth;
          cal();
          draw();
        }
      });
    })
    .catch((e) => ($('sum').textContent = 'The data did not load (' + e.message + '). Reload the page to try again.'));
}
