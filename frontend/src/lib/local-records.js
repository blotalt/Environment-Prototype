// Stands in for Laravel's RecordController in the static build. Entries live in localStorage.
const key = (kind) => `cdt-records-${kind}`;
const read = (kind) => {
  try {
    return JSON.parse(localStorage.getItem(key(kind))) ?? [];
  } catch {
    return [];
  }
};
function write(kind, rows) {
  try {
    localStorage.setItem(key(kind), JSON.stringify(rows));
  } catch {
    throw Error('This browser is blocking storage or has no space left.');
  }
}

// Same rule as RecordController::match: same type, same commune and close in time.
const DAYS = { drought: 60, flood: 14 };
const same = (a, b) => a.type === b.type && a.commune === b.commune && Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= (DAYS[a.type] ?? 3) * 864e5;

export async function localApi(path, method, body) {
  const [kind, target] = path.split('/');
  const rows = read(kind);
  if (method === 'DELETE') {
    write(kind, []);
    return { removed: rows.length };
  }
  if (method === 'PUT') {
    const old = rows.find((r) => r.id === Number(target));
    if (!old) throw Object.assign(Error('This report no longer exists.'), { status: 404, data: {} });
    const { dead, hurt, houses, ha } = body;
    const row = { ...old, dead, hurt, houses, ha, updates: old.updates + 1 };
    write(kind, rows.map((r) => (r === old ? row : r)));
    return row;
  }
  if (method === 'POST') {
    const { separate, ...fields } = body;
    const match = kind === 'reports' && !separate && rows.find((r) => same(r, fields));
    if (match) throw Object.assign(Error('This may already be reported.'), { status: 409, data: { match } });
    const row = { ...fields, id: Math.max(0, ...rows.map((r) => r.id)) + 1, mine: true, ...(kind === 'reports' && { updates: 0 }) };
    write(kind, [...rows, row]);
    return row;
  }
  return rows;
}
