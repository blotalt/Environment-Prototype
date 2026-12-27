import { GROUPS } from '../lib/projects.js';
import ToolList from './ToolList.jsx';

export default function Projects() {
  return (
    <>
      <header className="band">
        <h1>25 project prototypes</h1>
        <p style={{ marginTop: 14 }}>
          Each one is a first working page to test an idea with real people. Some run on real data, some on simulated data, and every page says which at
          the top.
        </p>
        <p className="dim" style={{ marginTop: 10 }}>
          Do not use them for safety decisions.
        </p>
      </header>
      <div className="band alt">
        {GROUPS.map(([group, list]) => (
          <section key={group} style={{ marginBottom: 34 }}>
            <h2>{group}</h2>
            <ToolList rows={list.map(([id, n, name, ...rest]) => [id, `${n}. ${name}`, ...rest])} />
          </section>
        ))}
      </div>
    </>
  );
}
