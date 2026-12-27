import { useEffect, useRef, useState } from 'react';
import { prefetch, USES } from './lib/records.js';

// Every folder in tools/ is a tool. tool.js draws into the element it is given; view.html is optional markup.
const code = import.meta.glob('./tools/*/tool.js');
const markup = import.meta.glob('./tools/*/view.html', { query: '?raw', import: 'default' });
export const hasTool = (id) => `./tools/${id}/tool.js` in code;

// Each tool is built once and kept, so its settings survive moving between tools.
const kept = new Map();
function build(id) {
  if (!kept.has(id)) {
    const made = (async () => {
      const [tool, html] = await Promise.all([code[`./tools/${id}/tool.js`](), markup[`./tools/${id}/view.html`]?.() ?? '', USES[id] && prefetch(USES[id])]);
      const root = document.createElement('div');
      root.innerHTML = html;
      return { root, start: () => tool.mount(root) };
    })();
    made.catch(() => kept.delete(id));
    kept.set(id, made);
  }
  return kept.get(id);
}

export default function ToolHost({ id }) {
  const host = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    let gone = false,
      root;
    build(id)
      .then((tool) => {
        if (gone) return;
        root = tool.root;
        host.current.append(root);
        setState('ready');
        // Tools measure their width, so they start only once they are on the page.
        const { start } = tool;
        delete tool.start;
        start?.();
        dispatchEvent(new Event('resize'));
      })
      .catch((e) => !gone && setState(e.message));
    return () => {
      gone = true;
      root?.remove();
    };
  }, [id]);

  return (
    <>
      {state === 'loading' && <p className="band dim">Loading…</p>}
      {state !== 'loading' && state !== 'ready' && <p className="band">This tool did not load ({state}). Reload the page to try again.</p>}
      <div ref={host} />
    </>
  );
}
