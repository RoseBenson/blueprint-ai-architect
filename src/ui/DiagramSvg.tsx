import { NODE_H, NODE_W, type Layout } from "../engine/diagram";
import type { Layer } from "../kb/types";

export const LAYER_COLOR: Record<Layer, string> = {
  users: "#94a3b8", experience: "#38bdf8", orchestration: "#a78bfa", intelligence: "#f472b6", knowledge: "#34d399", integration: "#fbbf24", governance: "#fb923c",
};

interface Props { layout: Layout; selected?: string | null; onSelect?: (id: string | null) => void; title?: string }

/** Draws the design. All styling is inline so the same markup works on screen and in exported files. */
export default function DiagramSvg({ layout, selected = null, onSelect, title = "Solution architecture diagram" }: Props) {
  const { nodes, edges, bands, gov, width, height } = layout;
  const linked = new Set<string>();
  if (selected) for (const e of edges) if (e.from === selected || e.to === selected) { linked.add(e.from); linked.add(e.to); }
  const dim = (id: string) => (selected && id !== selected && !linked.has(id) ? 0.35 : 1);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={title} fontFamily="Inter, system-ui, Segoe UI, sans-serif" onClick={() => onSelect?.(null)}>
      <title>{title}</title>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#6b84a8" /></marker>
        <marker id="arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7dd3fc" /></marker>
      </defs>
      <rect width={width} height={height} fill="#0b1626" rx="12" />
      {bands.map((b) => (
        <g key={b.layer}>
          <text x={b.x} y={26} fontSize="11.5" fontWeight="700" letterSpacing="1.2" fill={LAYER_COLOR[b.layer]}>{b.label.toUpperCase()}</text>
          <rect x={b.x} y={32} width={b.w} height={3} rx="1.5" fill={LAYER_COLOR[b.layer]} opacity="0.55" />
        </g>
      ))}
      {gov && (
        <g>
          <rect x={14} y={gov.y} width={width - 28} height={gov.h} rx="10" fill="none" stroke={LAYER_COLOR.governance} strokeOpacity="0.5" strokeDasharray="6 5" />
          <text x={30} y={gov.y + 22} fontSize="11.5" fontWeight="700" letterSpacing="1.2" fill={LAYER_COLOR.governance}>{gov.label.toUpperCase()}</text>
        </g>
      )}
      <g fill="none">
        {edges.map((e) => {
          const hot = selected && (e.from === selected || e.to === selected);
          return <path key={e.from + e.to} d={e.d} stroke={hot ? "#7dd3fc" : "#4b6384"} strokeWidth={hot ? 2.4 : 1.5} opacity={selected && !hot ? 0.18 : 0.9} markerEnd={`url(#arrow${hot ? "-hot" : ""})`} />;
        })}
      </g>
      {nodes.map((n) => {
        const color = LAYER_COLOR[n.comp.layer];
        const on = selected === n.id;
        const clickable = !!onSelect;
        return (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={dim(n.id)} style={{ cursor: clickable ? "pointer" : "default" }}
            onClick={(ev) => { ev.stopPropagation(); onSelect?.(on ? null : n.id); }}
            tabIndex={clickable ? 0 : undefined} role={clickable ? "button" : undefined} aria-label={clickable ? `${n.comp.name}. Show details` : undefined} aria-pressed={clickable ? on : undefined}
            onKeyDown={(ev) => { if (clickable && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); onSelect?.(on ? null : n.id); } }}>
            <rect width={NODE_W} height={NODE_H} rx="9" fill={on ? "#1b3050" : "#112039"} stroke={color} strokeWidth={on ? 2.6 : 1.4} />
            <rect width="5" height={NODE_H} rx="2.5" fill={color} />
            <text x={18} y={n.lines.length === 1 ? NODE_H / 2 + 5 : NODE_H / 2 - 5} fontSize="14" fontWeight="600" fill="#e6eefc">
              {n.lines.map((l, i) => <tspan key={i} x={18} dy={i === 0 ? 0 : 17}>{l}</tspan>)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
