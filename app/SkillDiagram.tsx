type VisualModel = { title: string; description: string; nodes: Array<{ id: string; label: string; x: number; y: number }>; links: Array<{ from: string; to: string; label: string }> };

export default function SkillDiagram({ model }: { model: VisualModel }) {
  const nodes = Object.fromEntries(model.nodes.map((node) => [node.id, node]));
  return <svg className="skill-beginner-diagram" viewBox="0 0 440 210" role="img" aria-labelledby="skill-diagram-title skill-diagram-description">
    <title id="skill-diagram-title">{model.title}</title><desc id="skill-diagram-description">{model.description}</desc>
    <defs><marker id="skill-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#1c6b9f" /></marker></defs>
    {model.links.map((link) => { const from = nodes[link.from]; const to = nodes[link.to]; return <g key={`${link.from}-${link.to}`}><line x1={from.x + 48} y1={from.y} x2={to.x - 48} y2={to.y} stroke="#1c6b9f" strokeWidth="3" markerEnd="url(#skill-arrow)" /><text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 10} textAnchor="middle">{link.label}</text></g>; })}
    {model.nodes.map((node) => <g key={node.id}><rect x={node.x - 52} y={node.y - 28} width="104" height="56" rx="12" fill="#eef6fa" stroke="#8bb8d2" /><text x={node.x} y={node.y - 3} textAnchor="middle">{node.label.slice(0, 9)}</text>{node.label.length > 9 ? <text x={node.x} y={node.y + 15} textAnchor="middle">{node.label.slice(9, 18)}</text> : null}</g>)}
  </svg>;
}

