// 1. Lightning safety: a simulated storm, three simulated sensors, and the alert rule they would drive.
import { drawMap, xy, esc } from '../../lib/kit.js';
import { frame, slider, badge, onInput, provinces, rng, km, clamp, fail, SRC, bars, num } from '../../lib/proto.js';

const TEXT = [
  ['No lightning nearby', 'គ្មានរន្ទះនៅជិតទេ'],
  ['Be ready: storm approaching', 'សូមត្រៀមខ្លួន មានព្យុះផ្គររន្ទះនៅជិត'],
  ['', ''],
  ['Take shelter now', 'សូមចូលជ្រកក្នុងអគារឥឡូវនេះ'],
];
const MINUTES = 150;
export function mount(root) {
  const $ = frame(root, {
    title: 'When should farmers leave the field?',
    kind: 'sim',
    what: 'The storm, the strikes and the sensors are all made up.',
    problem: 'Lightning kills farmers in open fields, and a national forecast does not say when a storm reaches one village.',
    solution: 'Three low-cost sensors listen for strikes. Simple rules turn them into "be ready", "take shelter" and "all clear".',
    body: `<div class="bar"><button type="button" id="play">Play storm</button><button type="button" id="new">New storm</button><div class="grow">${slider('t', 'Minute', 0, MINUTES, 0)}</div></div>
<div class="tool"><div><div id="map"></div><div class="key"><i style="background:#ffd166"></i>Strike heard <i style="background:#8290bd"></i>Strike missed <i style="background:#4fc1c6"></i>Sensor <i style="background:#fff"></i>Village. Click the map to move the village.</div></div>
<section><div id="now" aria-live="polite"></div><h3 style="margin-top:20px">This storm</h3><div id="res"></div>
<h3 style="margin-top:20px">Test the design</h3>${slider('catch', 'Strikes each sensor hears', 10, 100, 70, 5, '%')}${slider('near', 'Shelter when lightning is within', 5, 25, 10, 1, ' km')}${slider('noise', 'False signals per hour', 0, 6, 0)}</section></div>`,
    limits: [
      'The 30-minute wait after the last close strike is a common outdoor safety rule. The 10 km and 25 km distances are starting points to test.',
      'Real low-cost sensors give a rough distance and no direction. Here the error is about 15%.',
      'The Khmer wording is a draft. A fluent speaker must check it before anyone relies on it.',
    ],
    sources: SRC.adm,
  });
  provinces()
    .then((geo) => {
      let seed = 7,
        village = [104.6, 12.4],
        strikes,
        timer;
      const map = drawMap($('map'), geo.features, { label: 'Simulated storm crossing Cambodia', tip: (f) => esc(f.properties.adm1_name) });
      map.paint(() => '#1d3068');
      map.zoomTo((f) => ['KH04', 'KH06', 'KH05', 'KH03'].includes(f.properties.adm1_srcid));
      const sensors = () => [[0.05, 0.03], [-0.06, 0.02], [0, -0.06]].map(([a, b]) => [village[0] + a, village[1] + b]);
      function build() {
        const r = rng(seed),
          bend = (r() - 0.5) * 0.5;
        strikes = [];
        for (let m = 0; m < MINUTES; m++) {
          const n = Math.round(5 * Math.sin((Math.PI * m) / MINUTES) + r());
          for (let i = 0; i < n; i++) {
            const x = village[0] - 0.95 + (m / MINUTES) * 1.9 + (r() + r() - 1) * 0.16,
              y = village[1] + bend * (m / MINUTES - 0.5) + (r() + r() - 1) * 0.16;
            strikes.push({ m, p: [x, y], rolls: [r(), r(), r()], err: 1 + (r() - 0.5) * 0.3 });
          }
        }
      }
      function analyse() {
        const c = num($('catch')) / 100,
          near = num($('near')),
          S = sensors(),
          noise = rng(seed + 99),
          rate = num($('noise')) / 60;
        const heard = [];
        for (const s of strikes) {
          const ds = S.map((q) => km(q, s.p));
          s.d = km(village, s.p);
          s.heard = ds.some((d, i) => d < 40 && s.rolls[i] < c);
          if (s.heard) heard.push([s.m, Math.min(...ds.filter((d, i) => d < 40 && s.rolls[i] < c)) * s.err]);
        }
        const fake = [];
        for (let m = 0; m < MINUTES; m++) if (noise() < rate) fake.push(m), heard.push([m, 5]);
        const level = [];
        let close = -99,
          far = -99;
        for (let m = 0; m < MINUTES + 1; m++) {
          for (const [q, d] of heard) if (q === m) d <= near ? (close = m) : d <= Math.max(25, near + 5) && (far = m);
          level.push(m - close < 30 ? 3 : m - far < 15 ? 1 : 0);
          level[m] === 3 && (level['c' + m] = 30 - (m - close));
        }
        return { level, fake, near };
      }
      function draw() {
        const t = num($('t')),
          a = analyse(),
          l = a.level[t];
        root.querySelector('output[data-for="t"]').textContent = t;
        const dot = (p, r, fill, extra = '') => {
          const [x, y] = xy(...p);
          return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
        };
        const [vx, vy] = xy(...village),
          kmPx = Math.abs(xy(0, 0)[1] - xy(0, 1)[1]) / 111;
        map.over.innerHTML =
          `<circle cx="${vx}" cy="${vy}" r="${a.near * kmPx}" fill="none" stroke="#ff6b4a" stroke-width="1.5"/><circle cx="${vx}" cy="${vy}" r="${40 * kmPx}" fill="none" stroke="#4fc1c6" stroke-dasharray="4 4"/>` +
          strikes.filter((s) => s.m <= t && t - s.m < 12).map((s) => dot(s.p, 3, s.heard ? '#ffd166' : '#8290bd', `opacity="${1 - (t - s.m) / 14}"`)).join('') +
          sensors().map((p) => dot(p, 3, '#4fc1c6')).join('') +
          dot(village, 4, '#fff', 'stroke="#0b1433"');
        $('now').innerHTML =
          `<p>${badge(['Clear', 'Be ready', '', 'Take shelter'][l], l)}</p><h2 style="margin-top:10px">${TEXT[l][0]}</h2><p lang="km" class="km">${TEXT[l][1]}</p>${l === 3 ? `<p><span class="big">${a.level['c' + t]}</span> min until all clear, if no more close strikes</p>` : ''}`;
        const first = strikes.find((s) => s.d <= a.near)?.m,
          alarm = a.level.indexOf(3),
          ready = a.level.findIndex((x) => x > 0),
          close = strikes.filter((s) => s.d <= a.near),
          bad = close.filter((s) => a.level[s.m] !== 3).length;
        $('res').innerHTML =
          bars([
            ['Strikes heard', strikes.filter((s) => s.heard).length, '#ffd166', `${strikes.filter((s) => s.heard).length}/${strikes.length}`],
          ], strikes.length) +
          `<ul><li>First strike within ${a.near} km: <b>${first == null ? 'none' : 'minute ' + first}</b></li><li>First "be ready" or stronger: <b>${ready < 0 ? 'never' : 'minute ' + ready}</b>${first != null && ready >= 0 ? `, ${Math.abs(first - ready)} min ${ready <= first ? 'before' : '<b>after</b>'} it` : ''}</li><li>First "take shelter": <b>${alarm < 0 ? 'never' : 'minute ' + alarm}</b></li><li>Close strikes without a shelter alert: <b>${bad} of ${close.length}</b></li><li>False signals: <b>${a.fake.length}</b></li></ul>`;
      }
      const stop = () => {
        clearInterval(timer);
        timer = 0;
        $('play').textContent = 'Play storm';
      };
      $('play').onclick = () => {
        if (timer) return stop();
        if (num($('t')) >= MINUTES) $('t').value = 0;
        $('play').textContent = 'Pause';
        timer = setInterval(() => {
          if (!root.isConnected) return stop();
          $('t').value = num($('t')) + 1;
          draw();
          if (num($('t')) >= MINUTES) stop();
        }, 120);
      };
      $('new').onclick = () => {
        stop();
        seed++;
        $('t').value = 0;
        build();
        draw();
      };
      let down = [0, 0];
      $('map').addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]), true);
      $('map').querySelector('svg').addEventListener('click', (e) => {
        if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; // that was a drag, not a click
        const svg = e.currentTarget,
          q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()),
          o = xy(0, 0),
          u = xy(1, 1);
        village = [clamp((q.x - o[0]) / (u[0] - o[0]), 102.6, 107.4), clamp((q.y - o[1]) / (u[1] - o[1]), 10.5, 14.5)];
        build();
        draw();
      });
      onInput(root, draw);
      build();
      draw();
    })
    .catch(fail(root));
}
