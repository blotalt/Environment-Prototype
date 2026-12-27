// Index of the 25 project prototypes, grouped by theme.
import { esc } from '../../lib/kit.js';
import { GROUPS } from '../../lib/projects.js';

export function mount(root) {
  root.innerHTML = `<header class="band"><h1>25 project prototypes</h1><p style="margin-top:14px">Each one is a first working page to test an idea with real people. Some run on real data, some on simulated data, and every page says which at the top.</p><p class="dim" style="margin-top:10px">Do not use them for safety decisions.</p></header>
<div class="band alt">${GROUPS.map(([g, list]) => `<h2>${esc(g)}</h2><div class="list" style="margin:6px 0 34px">${list.map(([id, n, name, problem, solution]) => `<a href="#${id}"><h3>${n}. ${esc(name)}</h3><span class="dim">${esc(problem)}</span><span>${esc(solution)}</span></a>`).join('')}</div>`).join('')}</div>`;
}
