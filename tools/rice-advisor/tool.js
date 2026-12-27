// 10. Drought advisor for rice farmers: how often each planting month had enough rain since 1984.
import { esc, load } from '../../lib/kit.js';
import { frame, select, slider, onInput, num, fail, SRC, int, badge, LEVELS, lines, mean } from '../../lib/proto.js';

const MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export function mount(root) {
  const $ = frame(root, {
    title: 'Which month is safest for planting rice?',
    kind: 'real',
    what: 'Rain and vegetation records by province, 1984 to 2026.',
    problem: 'Farmers plant when the first rain comes, then lose seedlings if the rain stops.',
    solution: 'Look back over 43 years and show how often each planting month got enough rain in its first three months.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>Years with enough rain, by planting month</h3><div id="months" style="margin-top:10px"></div></div><section aria-live="polite"><div id="card"></div>${slider('need', 'Rain needed in the first three months', 200, 900, 500, 50, ' mm')}<div id="now"></div></section></div><h3 style="margin-top:22px">Rain in the first three months after planting, by year</h3><div id="ch"></div>`,
    limits: [
      'Advice is by province, because the rain file used here has no district series. Districts inside a province can differ a lot.',
      'The 500 mm default is a rough need for rain-fed rice. Soil, variety and irrigation change it, so set your own.',
      'Past years do not promise the next one. Ask the local agriculture office before changing a planting date.',
    ],
    sources: SRC.drought,
  });
  load('data/drought.json')
    .then((D) => {
      const ks = Object.entries(D.prov).sort((a, b) => a[1].n.localeCompare(b[1].n));
      $('ctl').innerHTML = select('prov', 'Province', ks.map(([k, p]) => [k, p.n]), 'KH02') + select('month', 'Planting month', MN.map((m, i) => [i, m]), 5) + select('water', 'Extra water?', [['0', 'Rain only'], ['150', 'Some: about 150 mm from a pond'], ['350', 'Good irrigation: about 350 mm']]);
      function draw() {
        const p = D.prov[$('prov').value],
          need = num($('need')) - +$('water').value;
        // Entry i holds rain over the three months that end in month i, as % of normal.
        const total = (m) => {
          const out = [];
          for (let y = 1984; y <= 2026; y++) {
            const i = (y - 1984) * 12 + m + 2,
              r = p.r[i],
              a = p.a[i];
            if (r != null && a != null) out.push([y, (r * a) / 100]);
          }
          return out;
        };
        const share = MN.map((_, m) => {
            const t = total(m);
            return t.filter((x) => x[1] >= need).length / t.length;
          }),
          m = +$('month').value,
          best = share.indexOf(Math.max(...share)),
          col = (s) => LEVELS[s >= 0.8 ? 0 : s >= 0.6 ? 1 : s >= 0.4 ? 2 : 3];
        $('months').innerHTML = MN.map((n, i) => `<div class="row"${i === m ? ' style="font-weight:700"' : ''}><span>${n}${i === m ? ' (chosen)' : ''}</span><span class="t"><i style="width:${share[i] * 100}%;background:${i === m ? '#fff' : 'var(--acc)'}"></i></span><span>${int(share[i] * 100)}%</span></div>`).join('');
        const s = share[m],
          lv = LEVELS.indexOf(col(s));
        $('card').innerHTML = `<h2>${esc(p.n)}, planting in ${MN[m]}</h2><p style="margin:8px 0">${badge(['Low drought risk', 'Some risk', 'High risk', 'Very high risk'][lv], lv)}</p><p><span class="big">${total(m).filter((x) => x[1] >= need).length} of ${total(m).length}</span><br>past years had enough rain</p><p style="margin-top:10px">${s >= 0.8 ? 'Rain has usually been enough. Keep some seed back in case of a dry spell.' : s >= 0.4 ? 'Store water first, use a short-season variety, or plant part of the field later.' : 'Do not rely on rain alone in this month. Wait, or plant only what you can water.'}${best !== m && share[best] > s + 0.05 ? ` <b>${MN[best]}</b> did best, at ${int(share[best] * 100)}%.` : ''}</p>`;
        const L = D.months.length - 1,
          i = [L, L - 1, L - 2].find((q) => p.v[q] != null);
        $('now').innerHTML = `<p class="note"><b>Latest signal, ${D.months[i]}:</b> rain ${p.r[i] ?? 'no data'}% of normal over three months, vegetation health ${p.v[i]} of 100${p.v[i] < 40 ? ', which is stressed' : ''}.</p>`;
        const t = total(m);
        lines($('ch'), t.map((x) => x[0]), [['Rain', t.map((x) => x[1]), '#6cc6ef'], ['Average', t.map(() => mean(t.map((x) => x[1]))), '#b4c0e6', true]], { cut: Math.max(0, need), cutName: 'Rain needed', unit: ' mm' });
      }
      onInput(root, draw);
      draw();
    })
    .catch(fail(root));
}
