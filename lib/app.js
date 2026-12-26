// Page shell: the navigation bar, the home page, and switching between tools by #name.
import { drawMap, esc, load, ramp } from './kit.js';

const TOOLS = [
  [
    'risk-map',
    'Commune risk map',
    'Risk data is scattered, so it is hard to say who needs help first.',
    'One map that scores each commune and shows why.',
  ],
  [
    'drought',
    'Drought early warning',
    'Drought is noticed only after crops fail.',
    'Monthly alerts from rain and crop greenness.',
  ],
  [
    'research',
    'Research assistant',
    'Findings are buried in 833 papers and reports.',
    'Search with cited passages, and written answers from Claude.',
  ],
  [
    'flood-access',
    'Flood access finder',
    "Flood maps don't show who gets stuck.",
    'Districts ranked by people exposed and time to get out.',
  ],
  [
    'flood-mapper',
    'Satellite flood mapper',
    'Cloud hides floods from normal satellite photos.',
    'A small model that finds water in radar images.',
  ],
  [
    'flood-impact',
    'Flood impact predictor',
    "River forecasts don't say which provinces get hurt.",
    'River flow turned into a chance of damage per province.',
  ],
];
const view = document.getElementById('view');
const home = document.getElementById('home');
home.remove();
home.hidden = false;
const pages = new Map([['home', home]]);

document.getElementById('nav').innerHTML = [['home', 'Cambodia disaster tools'], ...TOOLS]
  .map(([id, name]) => `<a href="#${id}">${esc(name)}</a>`)
  .join('');
home.querySelector('#list').innerHTML = TOOLS.map(
  ([id, name, problem, solution]) =>
    `<a href="#${id}"><h3>${esc(name)}</h3><span class="dim">${esc(problem)}</span><span>${esc(solution)}</span></a>`,
).join('');

function homeMap() {
  const host = home.querySelector('#home-map');
  Promise.all([load('data/communes.json'), load('data/provinces.json')])
    .then(([communes, provinces]) => {
      const colour = ramp(['#22356f', '#7a4a86', '#d8553f', '#ffd166']);
      drawMap(host, communes.features, {
        label: 'Map of Cambodian communes coloured by combined risk',
        lines: provinces.features,
        pick: () => (location.hash = 'risk-map'),
        tip: (f) => `<b>${esc(f.properties.n)}</b><br>${esc(f.properties.d)}, ${esc(f.properties.p)}`,
      }).paint(({ properties: { v } }) => v && colour(Math.sqrt(((v[0] + v[1] + v[2]) / 3) * v[9]) / 10));
    })
    .catch(() => (host.textContent = 'The map did not load. Reload the page to try again.'));
}

// Each tool is built once and kept, so its settings survive moving between tools.
async function page(id) {
  if (pages.has(id)) return pages.get(id);
  const root = document.createElement('div');
  const [html, tool] = await Promise.all([
    fetch(`tools/${id}/view.html`).then((r) => (r.ok ? r.text() : Promise.reject(Error(`${r.status}`)))),
    import(`../tools/${id}/tool.js`),
  ]);
  root.innerHTML = html;
  pages.set(id, root);
  root.start = () => tool.mount(root);
  return root;
}

async function route() {
  const id = TOOLS.some(([t]) => t === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.hash === `#${id}`) {
      a.setAttribute('aria-current', 'page');
      a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 60;
    } else a.removeAttribute('aria-current');
  }
  if (!pages.has(id)) view.innerHTML = '<p class="band dim">Loading…</p>';
  try {
    const root = await page(id);
    if (id !== (location.hash.slice(1) || 'home') && id !== 'home') return; // moved on while loading
    view.replaceChildren(root);
    scrollTo(0, 0);
    // Tools measure their width, so they start only once they are on the page.
    const { start } = root;
    delete root.start;
    start?.();
    dispatchEvent(new Event('resize'));
  } catch (e) {
    view.innerHTML = `<p class="band">This tool did not load (${esc(e.message)}). Reload the page to try again.</p>`;
  }
}
homeMap();
addEventListener('hashchange', route);
route();
