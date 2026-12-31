// Satellite flood mapper. mount() receives a detached element that already holds view.html.
import { address, esc, load } from '../../lib/kit.js';

export function mount(root) {
  const $ = (i) => root.querySelector('#' + i);

  const N = 512,
    cv = $('cv'),
    cx = cv.getContext('2d', { willReadFrequently: true });
  let M,
    cur,
    px,
    prob,
    view = 'err';
  const pc = (x) => (x * 100).toFixed(0) + '%';
  // mean of a (2r+1)² window, repeating edge pixels, same as the training code
  function box(a, r) {
    const t = new Float32Array(N * N),
      o = new Float32Array(N * N),
      c = (i) => (i < 0 ? 0 : i > N - 1 ? N - 1 : i),
      k = 2 * r + 1;
    for (let y = 0; y < N; y++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += a[y * N + c(i)];
      for (let x = 0; x < N; x++) {
        t[y * N + x] = s / k;
        s += a[y * N + c(x + r + 1)] - a[y * N + c(x - r)];
      }
    }
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += t[c(i) * N + x];
      for (let y = 0; y < N; y++) {
        o[y * N + x] = s / k;
        s += t[c(y + r + 1) * N + x] - t[c(y - r) * N + x];
      }
    }
    return o;
  }
  function run(m, vv, vh) {
    const F = [vv, vh, box(vv, 2), box(vh, 2), box(vv, 7), box(vh, 7)],
      [w1, w2, w3] = m.w,
      [b1, b2, b3] = m.b,
      o = new Float32Array(N * N),
      h1 = new Float64Array(b1.length),
      h2 = new Float64Array(b2.length);
    for (let i = 0; i < N * N; i++) {
      for (let j = 0; j < h1.length; j++) {
        let s = b1[j];
        for (let k = 0; k < 6; k++) s += (F[k][i] - 0.5) * 4 * w1[k][j];
        h1[j] = s > 0 ? s : 0;
      }
      for (let j = 0; j < h2.length; j++) {
        let s = b2[j];
        for (let k = 0; k < h1.length; k++) s += h1[k] * w2[k][j];
        h2[j] = s > 0 ? s : 0;
      }
      let s = b3[0];
      for (let k = 0; k < h2.length; k++) s += h2[k] * w3[k][0];
      o[i] = 1 / (1 + Math.exp(-s));
    }
    return o;
  }
  function draw() {
    const th = +$('th').value / 100,
      im = cx.createImageData(N, N),
      d = im.data;
    let tp = 0,
      fp = 0,
      fn = 0,
      tn = 0;
    for (let i = 0; i < N * N; i++) {
      const L = px[i * 4 + 2],
        g = Math.min(255, px[i * 4] * 1.15),
        w = prob[i] >= th,
        j = i * 4;
      let c = [g * 0.8, g * 0.85, g];
      if (L !== 128) {
        if (L > 200) w ? tp++ : fn++;
        else w ? fp++ : tn++;
      }
      const blue = [62, 190, 240];
      if (view === 'pred' && w) c = blue;
      else if (view === 'lab') {
        if (L === 128) c = [60, 66, 90];
        else if (L > 200) c = blue;
      } else if (view === 'err') {
        if (L === 128) c = [60, 66, 90];
        else if (L > 200) c = w ? blue : [255, 92, 160];
        else if (w) c = [255, 196, 70];
      }
      d[j] = c[0];
      d[j + 1] = c[1];
      d[j + 2] = c[2];
      d[j + 3] = 255;
    }
    cx.putImageData(im, 0, 0);
    $('tho').textContent = $('th').value + '%';
    const iou = tp / Math.max(1, tp + fp + fn),
      wat = (tp + fn) / Math.max(1, tp + fp + fn + tn);
    $('card').innerHTML =
      `<p style="margin-top:8px"><span class="big">${pc(iou)}</span><br>overlap with the hand labels on this tile</p><table style="margin-top:10px"><tbody><tr><td>Of what it marked, truly water</td><td class="n">${tp + fp ? pc(tp / (tp + fp)) : 'none marked'}</td></tr><tr><td>Of the real water, found</td><td class="n">${tp + fn ? pc(tp / (tp + fn)) : 'no water'}</td></tr><tr><td>Tile covered by water, by hand label</td><td class="n">${(wat * 100).toFixed(1)}%</td></tr><tr><td>Simple cut-off on this tile, overlap</td><td class="n">${pc(cur.ot)}</td></tr></tbody></table><p class="dim small" style="margin-top:8px">Tile centre ${cur.at[0]}°N, ${cur.at[1]}°E. This tile was held out of training.</p>`;
    const b = '<i style="background:#3ebef0"></i>';
    $('key').innerHTML = {
      err:
        b +
        'Water, correct <i style="background:#ffc446"></i>False alarm <i style="background:#ff5ca0"></i>Missed <i style="background:#3c425a"></i>Not labelled',
      pred: b + 'Model says water',
      lab: b + 'Water, drawn by hand <i style="background:#3c425a"></i>Not labelled',
      raw: 'Dark areas reflect little radar, as smooth water does',
    }[view];
    cv.dataset.counts = [tp, fp, fn, tn];
  }
  async function pick(t) {
    cur = t;
    for (const b of $('thumbs').children) b.ariaPressed = b.dataset.i === t.id;
    const im = new Image();
    im.src = address(`data/flood-mapper/t${t.id}.png`);
    await im.decode();
    if (cur !== t) return;
    cx.drawImage(im, 0, 0);
    px = cx.getImageData(0, 0, N, N).data;
    const vv = new Float32Array(N * N),
      vh = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      vv[i] = px[i * 4] / 255;
      vh[i] = px[i * 4 + 1] / 255;
    }
    prob = run(M.models[t.fold], vv, vh);
    draw();
  }
  load('data/flood-mapper/model.json')
    .then((d) => {
      M = d;
      $('thumbs').innerHTML = M.tiles
        .map(
          (t) =>
            `<button type="button" data-i="${t.id}" style="padding:8px 4px;line-height:1.25"><b>${t.w < 10 ? t.w : Math.round(t.w)}%</b><br><span class="small">water</span></button>`,
        )
        .join('');
      $('thumbs').onclick = (e) => {
        const b = e.target.closest('button');
        if (b) pick(M.tiles.find((t) => t.id === b.dataset.i));
      };
      $('th').oninput = () => px && draw();
      $('view').onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        view = b.dataset.v;
        for (const q of $('view').children) q.ariaPressed = q === b;
        px && draw();
      };
      const tb = (h, r) =>
        `<table><thead><tr>${h.map((x, i) => `<th${i ? ' class="n"' : ''}>${x}</th>`).join('')}</tr></thead><tbody>${r.map((a) => `<tr>${a.map((x, i) => `<td${i ? ' class="n"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      const a = M.all;
      $('cmp').innerHTML = tb(
        ['Method', 'Overlap', 'Marked water that is water', 'Real water found'],
        [
          ['<b>This model</b>', `<b>${pc(a.m[0])}</b>`, pc(a.m[1]), pc(a.m[2])],
          ['Simple cut-off', pc(a.o[0]), pc(a.o[1]), pc(a.o[2])],
        ],
      );
      $('prod').innerHTML = M.prod
        .map(
          (p) =>
            `<div class="row" style="grid-template-columns:minmax(0,12em) minmax(0,1fr) 3.2em"><span>${esc(p[0])}</span><span class="t"><i style="width:${p[1] * 100}%;background:#3ebef0"></i></span><span>${pc(p[1])}</span></div>`,
        )
        .join('');
      return pick(M.tiles[2]);
    })
    .catch(
      (e) =>
        ($('card').textContent = 'The model or image did not load (' + e.message + '). Reload the page to try again.'),
    );
}
