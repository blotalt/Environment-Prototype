// 14. Rice harvest forecast: does plant health improve on last year's yield plus the usual growth?
import { load } from '../../lib/kit.js';
import { frame, select, onInput, fail, SRC, int, mean, lines, bars, table } from '../../lib/proto.js';

// Least squares with an intercept, solved by elimination.
export function fit(X, y) {
  const A = X.map((r) => [1, ...r]),
    n = A[0].length,
    M = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => A.reduce((s, r) => s + r[i] * r[j], 0)), A.reduce((s, r, k) => s + r[i] * y[k], 0)]);
  for (let i = 0; i < n; i++) {
    const p = M.slice(i).reduce((b, r, k) => (Math.abs(r[i]) > Math.abs(M[b][i]) ? k + i : b), i);
    [M[i], M[p]] = [M[p], M[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
  }
  const b = M.map((r, i) => r[n] / r[i]);
  return (x) => [1, ...x].reduce((s, v, i) => s + v * b[i], 0);
}
export function mount(root) {
  const $ = frame(root, {
    title: 'Can satellites forecast the rice harvest?',
    kind: 'real',
    what: 'National cereal yield, rain and plant health, 1984 to 2026.',
    problem: 'Buyers and planners learn the size of the harvest after it is in, too late to act on a bad year.',
    solution: 'Forecast yield from the season’s rain and plant health, and test it fairly against a simple guess.',
    body: `<div class="bar">${select('use', 'Signals used', [['both', 'Rain and plant health'], ['v', 'Plant health only'], ['r', 'Rain only']])}${select('since', 'Learn from years since', [1985, 1995, 2005], 1995)}</div><div class="tool"><div><h3>Yield, kg per hectare</h3><div id="ch"></div><div id="next" style="margin-top:14px"></div></div><section><div id="card" aria-live="polite"></div></section></div>`,
    limits: [
      'Yield is for all cereals in the whole country. Rice is most of it, but not all.',
      'The test hides one year at a time, so it uses some later years to judge earlier ones. A strict test would use only the past.',
      'With so few years, small differences between methods can be luck.',
      'A useful version needs yields by province or district.',
    ],
    sources: 'Yield: <a href="https://data.worldbank.org/indicator/AG.YLD.CREL.KG?locations=KH">World Bank, from FAO</a>, CC BY 4.0. ' + SRC.drought,
  });
  Promise.all([load('data/yield.json'), load('data/drought.json')])
    .then(([Y, D]) => {
      const last = Math.max(...Object.keys(Y).map(Number)),
        P = Object.values(D.prov);
      const sig = (y) => {
        const at = (m) => (y - 1984) * 12 + m;
        return { v: mean(P.map((p) => mean(p.v.slice(at(6), at(11))))), r: mean(P.map((p) => p.r[at(9)])) };
      };
      function draw() {
        const use = $('use').value,
          first = +$('since').value,
          keys = use === 'both' ? ['v', 'r'] : [use],
          x = (y) => keys.map((k) => sig(y)[k]);
        const yrs = [];
        for (let y = first; y <= last; y++) if (Y[y] && Y[y - 1]) yrs.push(y);
        const grow = (y) => Y[y] - Y[y - 1],
          model = [],
          plain = [];
        for (const y of yrs) {
          const tr = yrs.filter((q) => q !== y);
          model.push(Y[y - 1] + fit(tr.map(x), tr.map(grow))(x(y)));
          plain.push(Y[y - 1] + mean(tr.map(grow)));
        }
        const err = (a) => mean(a.map((v, i) => Math.abs(v - Y[yrs[i]]))),
          a = err(model),
          b = err(plain);
        lines($('ch'), yrs, [['Actual', yrs.map((y) => Y[y]), '#fff'], ['Forecast', model, '#ffd166'], ['Simple guess', plain, '#8290bd', true]], { min: Math.floor(Math.min(...yrs.map((y) => Y[y])) / 500) * 500, unit: ' kg/ha' });
        const better = ((b - a) / b) * 100;
        $('card').innerHTML = `<h2>${better > 5 ? 'The signals help' : better > -5 ? 'The signals make little difference' : 'The signals make it worse'}</h2><p style="margin:8px 0" class="dim">Typical miss on years the method had not seen, in kg per hectare. Lower is better.</p>${bars([['Signals', a, '#ffd166'], ['Simple guess', b, '#8290bd']], Math.max(a, b))}<p class="dim">The simple guess is last year’s yield plus average growth. Tested on ${yrs.length} years. ${Math.abs(better) <= 5 ? '' : `The signals are ${int(Math.abs(better))}% ${better > 0 ? 'closer' : 'further off'}.`}</p>`;
        const f = fit(yrs.map(x), yrs.map(grow)),
          rows = [];
        for (let y = last + 1, v = Y[last]; y <= 2026; y++) rows.push([y, int((v += f(x(y)))) + ' kg/ha', '± ' + int(a * Math.sqrt(y - last))]);
        $('next').innerHTML = `<h3>Forecast after the last official figure (${last}: ${int(Y[last])} kg/ha)</h3>` + table(['Year', 'Forecast', 'Typical miss'], rows);
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
