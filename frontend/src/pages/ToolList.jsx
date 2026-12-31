// rows: [folder, name, problem, solution]
export default function ToolList({ rows }) {
  return (
    <div className="list mt-2.5">
      {rows.map(([id, name, problem, solution]) => (
        <a
          key={id}
          href={`#${id}`}
          className="group grid grid-cols-1 gap-x-8 gap-y-1.5 border-0 border-b border-solid border-line py-5 text-ink no-underline wide:grid-cols-[minmax(0,15em)_minmax(0,1fr)_minmax(0,1fr)]"
        >
          <h3 className="group-hover:text-accent group-focus-visible:text-accent">{name}</h3>
          <span className="text-dim">{problem}</span>
          <span>{solution}</span>
        </a>
      ))}
    </div>
  );
}
