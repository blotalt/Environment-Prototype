// 7. House fire alarm network: does linking cheap alarms save houses? A repeatable street simulation.
import { frame, slider, onInput, num, rng, one, bars, badge } from '../../lib/proto.js';

const W = 10,
  H = 6,
  N = W * H;
export function burn(seed, start, alarms, o) {
  const r = rng(seed),
    lit = Array(N).fill(Infinity);
  lit[start] = 0;
  // Unlinked alarms only wake one house. Linked alarms call neighbours and the fire service at once.
  let called = null;
  for (let m = 0; m <= 90; m++) {
    if (called == null) {
      const sensed = lit.some((t, i) => alarms[i] && m - t >= 1),
        seen = m >= o.notice;
      if ((o.linked && sensed) || seen) called = m;
    }
    if (called != null && m >= called + o.arrive) return { lit, called, end: m, lost: lit.filter((t) => t <= m).length };
    const fight = called != null ? 1 - o.help / 100 : 1;
    for (let i = 0; i < N; i++) {
      if (m - lit[i] < 3 || lit[i] === Infinity) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = (i % W) + dx,
          y = ((i / W) | 0) + dy,
          j = y * W + x;
        if (x >= 0 && x < W && y >= 0 && y < H && lit[j] === Infinity && r() < (o.spread / 100) * fight) lit[j] = m + 1;
      }
    }
  }
  return { lit, called, end: 90, lost: lit.filter((t) => t <= 90).length };
}
export function mount(root) {
  const $ = frame(root, {
    title: 'Would linked smoke alarms save more houses?',
    kind: 'sim',
    what: 'An imaginary street of 60 close-packed houses.',
    problem: 'In crowded areas a fire is often noticed late and jumps from house to house before help arrives.',
    solution: 'Link cheap smoke and wiring sensors so one alarm warns the street and calls for help straight away.',
    body: `<div class="tool"><div><div class="bar"><button type="button" id="play">Play fire</button><p class="dim" style="align-self:center">Click a house to start the fire there.</p></div><div id="grid"></div><div class="key"><i style="background:#2b4a94"></i>House <i style="background:#4fc1c6"></i>House with alarm <i style="background:#e8452c"></i>Burning</div><div id="now" aria-live="polite" style="margin-top:12px"></div></div>
<section><div id="res" aria-live="polite"></div>${slider('cover', 'Houses with an alarm', 0, 100, 40, 5, '%')}${slider('notice', 'Fire noticed without alarms after', 2, 30, 10, 1, ' min')}${slider('arrive', 'Fire service arrives after', 5, 45, 15, 1, ' min')}${slider('help', 'Spread slowed by warned neighbours', 0, 80, 40, 5, '%')}${slider('spread', 'Chance of spread per minute', 1, 20, 5, 1, '%')}
<h3 style="margin-top:20px">Wiring sensor</h3>${slider('wire', 'Wire temperature', 25, 120, 45, 1, ' °C')}<div id="wireout"></div></section></div>`,
    limits: [
      'Every number is an assumption. Use it to see which one matters most, then measure that one in the field.',
      'The comparison averages 300 simulated fires, using the same starting houses for both cases.',
      'Ordinary PVC wire is commonly rated to 70 °C. The 60 °C early warning is our choice.',
    ],
  });
  let start = 24,
    minute = 0,
    timer;
  const alarmsFor = (seed, share) => {
    const r = rng(seed);
    return Array.from({ length: N }, () => r() < share);
  };
  const opts = (linked) => ({ linked, notice: num($('notice')), arrive: num($('arrive')), help: num($('help')), spread: num($('spread')) });
  function show() {
    const al = alarmsFor(5, num($('cover')) / 100),
      b = burn(11, start, al, opts(true));
    $('grid').innerHTML = `<svg viewBox="0 0 500 300" width="100%" role="group" aria-label="Street of 60 houses">${al.map((a, i) => `<rect data-i="${i}" x="${(i % W) * 50 + 4}" y="${((i / W) | 0) * 50 + 4}" width="42" height="42" rx="4" fill="${b.lit[i] <= Math.min(minute, b.end) ? '#e8452c' : a ? '#4fc1c6' : '#2b4a94'}" style="cursor:pointer"/>`).join('')}</svg>`;
    const m = Math.min(minute, b.end);
    $('now').innerHTML = `<p><b>Minute ${m}.</b> Houses burning or lost: ${b.lit.filter((t) => t <= m).length}. ${b.called != null && b.called <= m ? `Help was called at minute ${b.called}.` : 'Nobody has called for help yet.'}${m >= b.end ? ' The fire service has arrived.' : ''}</p>`;
    return b;
  }
  function draw() {
    show();
    const avg = (linked) => {
      let s = 0;
      for (let k = 0; k < 300; k++) s += burn(k, (k * 7) % N, alarmsFor(k + 1000, num($('cover')) / 100), opts(linked)).lost;
      return s / 300;
    };
    const a = avg(false),
      b = avg(true);
    $('res').innerHTML = `<p><span class="big">${one(a - b)}</span> fewer houses lost per fire with linked alarms</p>${bars([['Not linked', a, '#e8452c', one(a)], ['Linked', b, '#4fc1c6', one(b)]], Math.max(a, b))}`;
    const w = num($('wire')),
      l = w >= 70 ? 3 : w >= 60 ? 2 : 0;
    $('wireout').innerHTML = `<p>${badge(['Normal', '', 'Check the wiring', 'Switch off the power'][l], l)}</p>`;
  }
  $('grid').onclick = (e) => {
    if (e.target.dataset.i) {
      start = +e.target.dataset.i;
      minute = 0;
      show();
    }
  };
  const stop = () => {
    clearInterval(timer);
    timer = 0;
    $('play').textContent = 'Play fire';
  };
  $('play').onclick = () => {
    if (timer) return stop();
    minute = 0;
    $('play').textContent = 'Stop';
    timer = setInterval(() => {
      if (!root.isConnected) return stop();
      minute++;
      if (minute >= show().end) stop();
    }, 180);
  };
  onInput(root, draw);
  draw();
}
