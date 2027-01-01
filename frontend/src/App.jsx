import { useEffect, useState, useSyncExternalStore } from 'react';
import { TOOLS } from './lib/catalog.js';
import { PROJECTS } from './lib/projects.js';
import Home from './pages/Home.jsx';
import Projects from './pages/Projects.jsx';
import Reporting from './pages/Reporting.jsx';
import ToolHost, { hasTool } from './ToolHost.jsx';

const PAGES = { home: Home, projects: Projects, reporting: Reporting };
const MENU = [['home', 'Cambodia disaster tools'], ['projects', `${PROJECTS.length} projects`], ...TOOLS];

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
      <nav className="flex items-center gap-1 overflow-x-auto border-0 border-b border-solid border-line bg-bar px-[max(16px,calc((100%-1240px)/2),3vw)]" id="nav" aria-label="Tools">
        {MENU.map(([key, name]) => (
          <a
            key={key}
            href={`#${key}`}
            aria-current={key === menu ? 'page' : undefined}
            className={`min-h-12 flex-none border-0 border-b-3 border-solid py-[13px] no-underline hover:text-ink ${key === menu ? 'border-accent text-ink' : 'border-transparent'} ${key === 'home' ? 'pr-2 font-display text-base font-extrabold text-ink' : `px-2 text-[14px] ${key === menu ? '' : 'text-dim'}`}`}
          >
            {name}
          </a>
        ))}
      </nav>
      {error && (
        <div className="sticky top-0 z-8 flex items-center justify-between gap-4 bg-problem px-[max(16px,3vw)] py-2.5" role="alert">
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
