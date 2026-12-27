// Records people type in. They are saved in the Laravel database and shared by everyone who uses the site.
let id;
function browserId() {
  if (id) return id;
  try {
    id = localStorage.getItem('cdt-browser');
  } catch {}
  if (!/^[0-9a-f-]{36}$/.test(id || '')) {
    // crypto.randomUUID is missing on plain http addresses other than localhost.
    const h = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    id = h.replace(/(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
    try {
      localStorage.setItem('cdt-browser', id);
    } catch {}
  }
  return id;
}

export async function api(path, method = 'GET', body) {
  const r = await fetch(`/api/records/${path}`, {
    method,
    headers: { Accept: 'application/json', 'X-Browser-Id': browserId(), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(r.status >= 500 ? 'The database did not answer.' : data.message || `Error ${r.status}`), { status: r.status, data });
  return data;
}

// The page shell listens for this and shows the message at the top.
export const report = (message) => dispatchEvent(new CustomEvent('cdt-error', { detail: message }));

// Which kind of record each tool uses. The shell loads them before the tool starts.
export const USES = { disease: 'cases', 'forest-fire': 'patrol', pest: 'pests', riverbank: 'bank', 'tonle-sap': 'lake' };
const kept = {};
export async function prefetch(kind) {
  try {
    kept[kind] = await api(kind);
  } catch (e) {
    kept[kind] = [];
    report(`Saved entries did not load. ${e.message} Check that MySQL and Laravel are running.`);
  }
}
export function store(kind) {
  kept[kind] ??= [];
  return {
    all: () => kept[kind],
    // Returns true once the row is in the database, so a page never shows something that was not saved.
    async add(row) {
      try {
        kept[kind] = [...kept[kind], await api(kind, 'POST', row)];
        return true;
      } catch (e) {
        report(`This entry was not saved. ${e.message}`);
        return false;
      }
    },
    async clearMine() {
      try {
        await api(`${kind}/mine`, 'DELETE');
        kept[kind] = kept[kind].filter((r) => !r.mine);
      } catch (e) {
        report(`Your entries were not removed. ${e.message}`);
      }
    },
  };
}
