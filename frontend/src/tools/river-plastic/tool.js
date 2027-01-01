// 31. River plastic counter: floating items counted from bridges, scaled to the whole river.
import { esc } from '../../lib/kit.js';
import { frame, slider, number, onInput, num, int, one, mean, bars, table, savedNote, store, today } from '../../lib/proto.js';

const SAMPLE = [
  ['Example upstream bridge', [['2026-08-03', 10, 15, 900, 4], ['2026-09-07', 10, 15, 900, 6]]],
  ['Example downstream bridge', [['2026-08-03', 10, 15, 800, 13], ['2026-09-07', 10, 15, 800, 17]]],
].flatMap(([bridge, m]) => m.map(([date, minutes, watched, width, items]) => ({ bridge, date, minutes, watched, width, items, sample: true })));
// Items an hour over the full river width, from a count over part of it.
export const flux = (r) => (r.items / r.minutes) * 60 * (r.width / r.watched);

export function mount(root) {
  const saved = store('plastic');
  const $ = frame(root, {
    title: 'How much plastic floats past this bridge?',
    kind: 'form',
    what: 'You count floating plastic from a bridge. Two made-up example bridges show how it works.',
    problem: 'Nobody can say how much plastic a city adds to the river without regular counts.',
    solution: 'Count for a few minutes over one stretch of water. The page scales it up and compares bridges.',
    body: `<div class="tool"><div><h3>Plastic items an hour, whole river</h3><div id="bars" style="margin-top:10px"></div><div class="bar" style="margin-top:20px"><label>Upstream bridge<select id="up"></select></label><label>Downstream bridge<select id="down"></select></label></div><div id="card" aria-live="polite"></div><h3 style="margin-top:24px">Counts</h3><div id="log"></div></div>
<section>${slider('grams', 'Average weight of one item', 1, 50, 10, 1, ' g')}<form id="f" style="display:grid;gap:12px;margin-top:16px"><h3>Add a count</h3><label>Bridge<input type="text" name="bridge" required maxlength="60" list="known"></label><datalist id="known"></datalist><label>Date<input type="date" name="date" required></label>${number('minutes', 'Minutes counted', 10, 1, 1440)}${number('watched', 'Width of water you watched (m)', 15, 0.5, 5000)}${number('width', 'Full width of the river (m)', 500, 1, 5000)}${number('items', 'Plastic items counted', 0, 0, 1000000, 1)}<p id="msg" class="note" role="alert" hidden></p><button>Save count</button></form><p><button type="button" id="clear" style="margin-top:12px">Remove my counts</button></p></section></div>`,
    limits: [
      'Scaling up assumes plastic is spread evenly over the river. It is not, so count at several points along the bridge.',
      'Only plastic you can see at the surface is counted. Sunken and very small pieces are missed.',
      'Compare bridges counted on the same day. The river carries far more in the rainy season.',
      'Item weight is an assumption. Weigh a sample to correct it.',
      savedNote('Counts', 'Counts are saved in the shared database, where every user can see them.') + ' Count from the pavement, never alone at night.',
    ],
    sources: 'The scaling follows <a href="https://doi.org/10.4121/21763220">van Emmerik and Schreyers, River plastic measurements in the Rhine, Odaw and Mekong</a>, CC BY 4.0. Their Phnom Penh counts are not included yet.',
  });
  const f = $('f');
  function draw() {
    const all = [...SAMPLE, ...saved.all()],
      names = [...new Set(all.map((r) => r.bridge))],
      avg = Object.fromEntries(names.map((n) => [n, mean(all.filter((r) => r.bridge === n).map(flux))]));
    for (const [id, i] of [['up', 0], ['down', 1]]) {
      const keep = $(id).value;
      $(id).innerHTML = names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
      $(id).value = names.includes(keep) ? keep : names[i];
    }
    const up = $('up').value,
      down = $('down').value,
      more = avg[down] - avg[up],
      kg = (Math.abs(more) * 24 * num($('grams'))) / 1000;
    $('bars').innerHTML = bars(names.map((n) => [n, avg[n]]), Math.max(...Object.values(avg)));
    $('card').innerHTML =
      up === down
        ? '<p class="note">Choose two different bridges to compare them.</p>'
        : `<p style="margin-top:8px"><span class="big">${int(Math.abs(more))}</span> ${more >= 0 ? 'more' : 'fewer'} items an hour downstream</p><p class="dim">About ${one(kg)} kg a day at ${num($('grams'))} g an item. ${more >= 0 ? 'Plastic is being added between the two bridges.' : 'Plastic is stopping or sinking between the two bridges, or the counts vary by chance.'}</p>`;
    $('log').innerHTML = table(['Bridge', 'Date', 'Counted', 'Whole river'], [...all].sort((a, b) => b.date.localeCompare(a.date)).map((r) => [esc(r.bridge) + (r.sample ? '<br><span class="dim small">Made up</span>' : ''), r.date, `${int(r.items)} in ${+r.minutes} min`, int(flux(r)) + ' an hour']));
    $('known').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
    $('clear').hidden = !saved.all().some((r) => r.mine);
  }
  f.date.value = f.date.max = today();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const row = { bridge: f.bridge.value.trim(), date: f.date.value };
    for (const k of ['minutes', 'watched', 'width', 'items']) row[k] = num($(k));
    $('msg').hidden = row.width >= row.watched;
    $('msg').textContent = 'The river cannot be narrower than the water you watched.';
    if (!row.bridge || row.width < row.watched) return;
    await saved.add(row);
    draw();
  };
  $('clear').onclick = async () => {
    if (!confirm('Remove all the counts you added? This cannot be undone.')) return;
    await saved.clearMine();
    draw();
  };
  onInput(root, draw);
  draw();
}
