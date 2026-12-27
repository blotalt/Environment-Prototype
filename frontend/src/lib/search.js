// BM25 keyword search over paper passages. No server and no outside service.
const STOP = new Set(
  'a an and are as at be been by can could did do does for from had has have how in into is it its may might more most much of on or our over should such than that the their them there these they this to under was we were what when where which who whom why will with would about across after also between both during each many other some through very cambodia cambodian'.split(
    ' ',
  ),
);
const stem = (w) =>
  w.length > 4 ? w.replace(/(ations|ation|ingly|ing|edly|ies|ied|ed|es|s|al|ly)$/, '') : w.replace(/s$/, '');
export const words = (t) => (t.toLowerCase().match(/[a-z]{2,}|\d{4}/g) || []).filter((w) => !STOP.has(w)).map(stem);
export function buildIndex(chunks, title) {
  const post = new Map(),
    len = [];
  let tot = 0;
  chunks.forEach((c, i) => {
    const w = words(c[2]),
      f = new Map();
    for (const x of w) f.set(x, (f.get(x) || 0) + 1);
    for (const x of new Set(words(title(c[0])))) f.set(x, (f.get(x) || 0) + 1.5);
    len.push(w.length);
    tot += w.length;
    for (const [x, n] of f) {
      let p = post.get(x);
      if (!p) post.set(x, (p = []));
      p.push(i, n);
    }
  });
  return { post, len, avg: tot / chunks.length, n: chunks.length, chunks };
}
export function search(ix, q, k = 8, per = 3) {
  const s = new Map(),
    Q = [...new Set(words(q))];
  for (const w of Q) {
    const p = ix.post.get(w);
    if (!p) continue;
    const df = p.length / 2,
      idf = Math.log(1 + (ix.n - df + 0.5) / (df + 0.5));
    for (let j = 0; j < p.length; j += 2) {
      const i = p[j],
        f = p[j + 1];
      s.set(i, (s.get(i) || 0) + (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * ix.len[i]) / ix.avg)));
    }
  }
  const c = {},
    o = [];
  for (const [i, v] of [...s].sort((a, b) => b[1] - a[1])) {
    const id = ix.chunks[i][0];
    if ((c[id] = (c[id] || 0) + 1) > per) continue;
    o.push({ i, score: v, id, page: ix.chunks[i][1], text: ix.chunks[i][2] });
    if (o.length >= k) break;
  }
  return o;
}
