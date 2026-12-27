// 20. National disaster reporting app: one form in Khmer and English. The server catches double reports.
import { useEffect, useMemo, useRef, useState } from 'react';
import { load } from '../lib/kit.js';
import { badge, download, int, sum, today } from '../lib/proto.js';
import { api, report as problem } from '../lib/records.js';

const TYPE = { flood: ['Flood', 'ទឹកជំនន់'], storm: ['Storm', 'ខ្យល់ព្យុះ'], lightning: ['Lightning', 'រន្ទះបាញ់'], drought: ['Drought', 'រាំងស្ងួត'], fire: ['Fire', 'អគ្គិភ័យ'], bank: ['Riverbank collapse', 'បាក់ច្រាំងទន្លេ'] };
const COUNT = { dead: ['Deaths', 'ស្លាប់'], hurt: ['Injured', 'រងរបួស'], houses: ['Houses damaged', 'ផ្ទះខូចខាត'], ha: ['Crops damaged (ha)', 'ដំណាំខូចខាត (ហិកតា)'] };
const LIMITS = [
  'Two reports match when the type and commune are the same and the dates are close: 3 days, 14 for floods, 60 for drought. Real events can cross commune lines, which this misses.',
  'There are no logins yet, so anyone who can open the site can add a report or update one. Keep it on your own network until logins are added.',
  'A real version also needs checking by the district, offline use, and NCDM as a partner.',
  'Do not type names or phone numbers here.',
  'The Khmer labels are a draft. A fluent speaker must check them.',
  'Prototype: do not use it for safety decisions.',
];

const Two = ({ text: [en, km] }) => (
  <>
    {en}{' '}
    <span lang="km" className="km">
      {km}
    </span>
  </>
);

function Duplicate({ match, commune, onMerge, onSeparate, busy }) {
  return (
    <div className="note">
      <b>This may already be reported.</b>
      <br />
      {TYPE[match.type][0]} in {commune} on {match.date}: {Object.entries(COUNT).map(([k, c]) => `${c[0].toLowerCase()} ${int(match[k])}`).join(', ')}.
      <div className="seg" style={{ marginTop: 10 }}>
        <button type="button" data-a="merge" disabled={busy} onClick={onMerge}>
          Same event: use my new numbers
        </button>
        <button type="button" data-a="new" disabled={busy} onClick={onSeparate}>
          Different event: add it
        </button>
      </div>
    </div>
  );
}

export default function Reporting() {
  const [places, setPlaces] = useState([]);
  const [rows, setRows] = useState(null);
  const [province, setProvince] = useState('');
  const [waiting, setWaiting] = useState(null); // { row, match } while a possible double is being decided
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef(null);

  useEffect(() => {
    let gone = false;
    const fetchAll = async () => {
      try {
        const [geo, saved] = await Promise.all([load('data/communes.json'), api('reports')]);
        if (gone) return;
        setPlaces(geo.features.map((f) => f.properties).sort((a, b) => a.n.localeCompare(b.n)));
        setRows(saved);
      } catch (e) {
        if (!gone) problem(`The reports did not load. ${e.message} Check that MySQL and Laravel are running.`);
      }
    };
    fetchAll();
    return () => (gone = true);
  }, []);

  const place = useMemo(() => new Map(places.map((p) => [p.c, p])), [places]);
  const provinces = useMemo(() => [...new Set(places.map((p) => p.p))].sort(), [places]);
  const chosen = province || provinces[0];
  const list = rows ?? [];

  const done = (text) => {
    setWaiting(null);
    setMessage(text);
    for (const k in COUNT) form.current[k].value = 0;
  };
  const run = async (work) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      problem(`This report was not saved. ${e.message}`);
    }
    setBusy(false);
  };
  const add = (row, text) =>
    run(async () => {
      try {
        const saved = await api('reports', 'POST', row);
        setRows((r) => [...(r ?? []), saved]);
        done(text);
      } catch (e) {
        if (e.status !== 409) throw e;
        setMessage('');
        setWaiting({ row, match: e.data.match });
      }
    });
  const submit = (e) => {
    e.preventDefault();
    const f = new FormData(form.current);
    const row = { type: f.get('type'), date: f.get('date'), commune: f.get('commune') };
    for (const k in COUNT) row[k] = Number(f.get(k));
    add(row, 'Report saved as a new event.');
  };
  const merge = () =>
    run(async () => {
      const saved = await api(`reports/${waiting.match.id}`, 'PUT', waiting.row);
      setRows((r) => [...(r ?? []).filter((x) => x.id !== saved.id), saved]);
      done('The earlier report was updated, so nothing is counted twice.');
    });
  const examples = () =>
    run(async () => {
      const c = places.filter((p) => p.p === 'Prey Veng').map((p) => p.c);
      for (const [type, date, commune, dead, hurt, houses, ha] of [
        ['storm', '2026-05-12', c[0], 0, 2, 34, 0],
        ['lightning', '2026-06-03', c[3], 1, 1, 0, 0],
        ['flood', '2026-09-28', c[5], 0, 0, 120, 340],
      ]) {
        try {
          const saved = await api('reports', 'POST', { type, date, commune, dead, hurt, houses, ha });
          setRows((r) => [...(r ?? []), saved]);
        } catch (e) {
          if (e.status !== 409) throw e; // the example is already there
        }
      }
    });
  const clear = () => {
    if (!confirm('Remove every report you added from this browser? This cannot be undone.')) return;
    run(async () => {
      await api('reports/mine', 'DELETE');
      setRows((r) => r.filter((x) => !x.mine));
      setMessage('Your reports were removed.');
    });
  };
  const csv = () =>
    download('disaster-reports.csv', [
      ['date', 'type', 'commune_code', 'commune', 'district', 'province', ...Object.keys(COUNT)],
      ...list.map((r) => {
        const p = place.get(r.commune) ?? {};
        return [r.date, r.type, r.commune, p.n, p.d, p.p, ...Object.keys(COUNT).map((k) => r[k])];
      }),
    ]);

  const updates = sum(list.map((r) => r.updates));
  return (
    <>
      <header className="band">
        <h1>Can every disaster be reported once, and only once?</h1>
        <p className="kind">
          <span dangerouslySetInnerHTML={{ __html: badge('You enter the data', 0) }} />{' '}
          <span className="dim">Reports are saved in the shared database, so everyone using this site sees them.</span>
        </p>
        <div className="why">
          <p>
            <b>Problem.</b> The same event is often filed several times, so national totals count people and houses twice.
          </p>
          <p>
            <b>Prototype.</b> A short form checks for a matching report first, and lets the commune update it instead.
          </p>
        </div>
      </header>
      <div className="band alt">
        <div className="tool">
          <form id="f" ref={form} onSubmit={submit} onChange={() => waiting && setWaiting(null)}>
            <div className="bar">
              <label>
                <Two text={['What happened', 'ព្រឹត្តិការណ៍']} />
                <select name="type">
                  {Object.entries(TYPE).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t.join(' / ')}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <Two text={['Date', 'កាលបរិច្ឆេទ']} />
                <input type="date" name="date" required min="1950-01-02" max={today()} defaultValue={today()} />
              </label>
            </div>
            <div className="bar">
              <label>
                <Two text={['Province', 'ខេត្ត']} />
                <select id="prov" value={chosen ?? ''} onChange={(e) => setProvince(e.target.value)}>
                  {provinces.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                <Two text={['Commune', 'ឃុំ']} />
                <select name="commune" id="commune" required>
                  {places
                    .filter((p) => p.p === chosen)
                    .map((p) => (
                      <option key={p.c} value={p.c}>
                        {p.n} ({p.d})
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="bar">
              {Object.entries(COUNT).map(([k, t]) => (
                <label key={k}>
                  <Two text={t} />
                  <input type="number" name={k} min="0" max="1000000" step="1" defaultValue="0" required />
                </label>
              ))}
            </div>
            <button disabled={busy || !rows}>Check and send</button>
            <div id="dup" aria-live="assertive">
              {waiting && (
                <Duplicate
                  match={waiting.match}
                  commune={place.get(waiting.match.commune)?.n ?? 'this commune'}
                  busy={busy}
                  onMerge={merge}
                  onSeparate={() => add({ ...waiting.row, separate: true }, 'Report saved as a separate event.')}
                />
              )}
              {message && !waiting && <p className="note">{message}</p>}
            </div>
          </form>
          <section id="tot" aria-live="polite">
            <h2>{rows ? `${list.length} event${list.length === 1 ? '' : 's'}` : 'Loading reports…'}</h2>
            <table>
              <tbody>
                {Object.entries(COUNT).map(([k, t]) => (
                  <tr key={k}>
                    <td>
                      <Two text={t} />
                    </td>
                    <td className="n">{int(sum(list.map((r) => r[k])))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">
              {updates} double report{updates === 1 ? '' : 's'} caught and merged.
            </p>
          </section>
        </div>
        <h3 style={{ marginTop: 22 }}>Reports</h3>
        <div className="scroll" id="list">
          <table>
            <thead>
              <tr>
                {['Date', 'Event', 'Commune', ...Object.values(COUNT).map((c) => c[0]), 'Updates'].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...list]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r) => {
                  const p = place.get(r.commune);
                  return (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td>{TYPE[r.type]?.[0]}</td>
                      <td>{p ? `${p.n}, ${p.d}, ${p.p}` : r.commune}</td>
                      {Object.keys(COUNT).map((k) => (
                        <td key={k}>{int(r[k])}</td>
                      ))}
                      <td>{r.updates}</td>
                    </tr>
                  );
                })}
              {!list.length && (
                <tr>
                  <td colSpan="8" className="dim">
                    Nothing to show yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="bar" style={{ marginTop: 14 }}>
          <button type="button" id="demo" disabled={busy || !rows} onClick={examples}>
            Add example reports
          </button>
          <button type="button" id="csv" disabled={!list.length} onClick={csv}>
            Download (CSV)
          </button>
          <button type="button" id="clear" disabled={busy || !list.some((r) => r.mine)} onClick={clear}>
            Remove my reports
          </button>
        </p>
      </div>
      <section className="band">
        <h2>Limits and sources</h2>
        <ul>
          {LIMITS.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="small dim" style={{ marginTop: 14 }}>
          Commune names: <a href="https://data.humdata.org/dataset/cod-ab-khm">OCHA</a>, CC BY-IGO.
        </p>
      </section>
    </>
  );
}
