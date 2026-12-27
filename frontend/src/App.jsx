import { useEffect, useState, useSyncExternalStore } from 'react';
import { TOOLS } from './lib/catalog.js';
import { PROJECTS } from './lib/projects.js';
import Home from './pages/Home.jsx';
import Projects from './pages/Projects.jsx';
import Reporting from './pages/Reporting.jsx';
import ToolHost, { hasTool } from './ToolHost.jsx';

const PAGES = { home: Home, projects: Projects, reporting: Reporting };
const MENU = [['home', 'Cambodia disaster tools'], ['projects', '25 projects'], ...TOOLS];

const listen = (fn) => {
  addEventListener('hashchange', fn);
  return () => removeEventListener('hashchange', fn);
};

export default function App() {
  const hash = useSyncExternalStore(listen, () => location.hash.slice(1));
  const id = PAGES[hash] || hasTool(hash) ? hash : 'home';
  const menu = PROJECTS.some(([p]) => p === id) ? 'projects' : id;
  const [error, setError] = useState('');
  const Page = PAGES[id];

  useEffect(() => {
    const show = (e) => setError(e.detail);
    addEventListener('cdt-error', show);
    return () => removeEventListener('cdt-error', show);
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
    setError('');
    const a = document.querySelector('#nav [aria-current]');
    if (a) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 60;
  }, [id]);

  return (
    <>
      <nav className="top" id="nav" aria-label="Tools">
        {MENU.map(([key, name]) => (
          <a key={key} href={`#${key}`} aria-current={key === menu ? 'page' : undefined}>
            {name}
          </a>
        ))}
      </nav>
      {error && (
        <div className="problem" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Close
          </button>
        </div>
      )}
      <main id="view">{Page ? <Page /> : <ToolHost key={id} id={id} />}</main>
    </>
  );
}
