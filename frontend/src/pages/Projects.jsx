import { GROUPS, PROJECTS } from '../lib/projects.js';
import ToolList from './ToolList.jsx';

export default function Projects() {
  return (
    <>
      <header className="band">
        <h1>{PROJECTS.length} project prototypes</h1>
        <p className="mt-3.5">
          Each one is a first working page to test an idea with real people. Some run on real data, some on simulated data, and every page says which at
          the top.
        </p>
        <p className="text-dim mt-2.5">
          Do not use them for safety decisions.
        </p>
      </header>
      <div className="band alt">
        {GROUPS.map(([group, list]) => (
          <section key={group} className="mb-8.5">
            <h2>{group}</h2>
            <ToolList rows={list.map(([id, n, name, ...rest]) => [id, `${n}. ${name}`, ...rest])} />
          </section>
        ))}
      </div>
    </>
  );
}
