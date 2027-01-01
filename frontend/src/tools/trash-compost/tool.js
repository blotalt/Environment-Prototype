// 28. Food waste to compost: how much food is in the trash, and what composting some of it could give.
import { esc, load } from '../../lib/kit.js';
import { frame, select, slider, number, onInput, num, setSlider, fail, SRC, int, one, bars, badge } from '../../lib/proto.js';

const PARTS = [['Food', '#4fe3a1'], ['Paper', '#e8dcff'], ['Plastic', '#ff6b4a'], ['Metal', '#b4c0e6'], ['Textile', '#a08be6'], ['Glass', '#6cc6ef'], ['Wood and dry matter', '#c9b6a4'], ['Other', '#7785b0']];
export function compost({ tonnes, food, caught, yields, price, cost }) {
  const input = (tonnes * food * caught) / 1e4,
    out = (input * yields) / 100;
  return { input, out, profit: (out * price - input * cost) * 365, even: yields ? (cost * 100) / yields : null };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'How much trash could become compost?',
    kind: 'mixed',
    what: 'What trash is made of is real, from separate studies. Compost yield, price and cost are assumptions.',
    problem: 'More than half of Cambodia’s trash is food, yet most of it is dumped or burned with everything else.',
    solution: 'Work out how much food could be kept out of the dump, and the price at which compost pays for itself.',
    body: `<div class="bar" id="ctl"></div><div class="tool"><div><h3>What the trash is made of, % of weight</h3><div id="parts" style="margin-top:10px"></div><p class="dim small" id="note" style="margin-top:10px"></p></div>
<section><div id="card" aria-live="polite"></div>${slider('caught', 'Food waste sorted and brought in', 0, 100, 30, 5, '%')}${slider('yields', 'Compost made from food waste, by weight', 10, 60, 30, 5, '%')}<div class="bar" style="margin-top:12px">${number('tonnes', 'Trash made (tonnes a day)', 0, 0, 20000)}${number('price', 'Compost sells for (US$ a tonne)', 60, 0, 5000)}${number('cost', 'Cost to compost a tonne of food (US$)', 20, 0, 5000)}</div></section></div>`,
    limits: [
      'Yield, price and cost are placeholders. Compost is often hard to sell, so check for buyers first.',
      'The make-up figures come from different studies and years. Compare places with care.',
      'Pursat is printed as ranges, so the middle of each range is used. Some places do not add up to 100%.',
      'Trash made is for city and district centres in 2021. Mixed trash can leave glass and metals in compost, so food must be sorted at the source.',
    ],
    sources: SRC.trash,
  });
  load('data/trash.json')
    .then((T) => {
      const total = Object.values(T.prov).reduce((s, p) => s + p[2], 0);
      $('ctl').innerHTML = select('place', 'Place', T.makeup.map((m, i) => [i, m[0]]), 2);
      const fill = () => {
        const [, code] = T.makeup[$('place').value];
        $('tonnes').value = code ? T.prov[code][2] : total;
      };
      function draw() {
        const m = T.makeup[$('place').value],
          part = m.slice(2),
          known = part.reduce((s, v) => s + (v ?? 0), 0),
          o = { food: part[0] };
        for (const k of ['tonnes', 'caught', 'yields', 'price', 'cost']) o[k] = num($(k));
        const c = compost(o);
        $('parts').innerHTML = bars(PARTS.map(([n, colour], i) => [n, part[i] ?? 0, colour, part[i] == null ? 'none' : one(part[i])]), 100);
        $('note').textContent = `The parts add up to ${one(known)}%. "none" means the study gives no figure.`;
        const l = c.input === 0 ? null : c.profit >= 0 ? 0 : 2;
        $('card').innerHTML = `<p>${badge(l == null ? 'Nothing composted' : l ? 'Needs support' : 'Pays for itself', l)}</p><p style="margin-top:8px"><span class="big">${one(c.input)}</span> tonnes a day kept out of the dump</p><p class="dim">${esc(m[0])} throws away about ${int((o.tonnes * o.food) / 100)} tonnes of food a day.</p><p class="note">That makes <b>${one(c.out)} tonnes of compost a day</b> and ${c.profit < 0 ? 'loses' : 'earns'} about US$${int(Math.abs(c.profit))} a year. Compost must sell for <b>US$${int(c.even)} a tonne</b> to cover the cost.</p>`;
      }
      onInput(root, (e) => {
        if (e.target.id === 'place') fill();
        draw();
      });
      fill();
      setSlider(root, 'caught', 30);
      draw();
    })
    .catch(fail(root));
}
