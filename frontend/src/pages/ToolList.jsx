// rows: [folder, name, problem, solution]
export default function ToolList({ rows }) {
  return (
    <div className="list" style={{ marginTop: 10 }}>
      {rows.map(([id, name, problem, solution]) => (
        <a key={id} href={`#${id}`}>
          <h3>{name}</h3>
          <span className="dim">{problem}</span>
          <span>{solution}</span>
        </a>
      ))}
    </div>
  );
}
