import { useMemo, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { layoutDiagram, toMermaid } from "../engine/diagram";
import { slug } from "../engine/format";
import type { Plan } from "../engine/plan";
import { LAYERS } from "../kb/components";
import type { Mode } from "../kb/types";
import { copyText, download, svgToPng } from "../export";
import DiagramSvg, { LAYER_COLOR } from "./DiagramSvg";

/** The whole design as standalone SVG text, used by every export. */
export function diagramSvg(plan: Plan): string {
  const layout = layoutDiagram(plan.components);
  return renderToStaticMarkup(<DiagramSvg layout={layout} title={`${plan.profile.name}: solution architecture`} />);
}

export default function DiagramView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const layout = useMemo(() => layoutDiagram(plan.components), [plan.components]);
  const [sel, setSel] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const comp = sel ? plan.components.find((c) => c.id === sel) : null;
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 2500); };
  const name = slug(plan.profile.name);

  const exportPng = async () => {
    try { download(`${name}-architecture.png`, await svgToPng(diagramSvg(plan), layout.width, layout.height), "image/png"); flash("PNG saved"); } catch { flash("Could not make the PNG in this browser. Try the SVG."); }
  };
  const incoming = comp ? layout.edges.filter((e) => e.to === comp.id).map((e) => plan.components.find((c) => c.id === e.from)!.name) : [];
  const outgoing = comp ? layout.edges.filter((e) => e.from === comp.id).map((e) => plan.components.find((c) => c.id === e.to)!.name) : [];

  return (
    <div className="stack">
      <div className="toolbar">
        <p className="fine grow">Select any part to see what it does and what it connects to. Arrows show how a request and its data flow.</p>
        <button className="btn" onClick={() => { download(`${name}-architecture.svg`, diagramSvg(plan), "image/svg+xml"); flash("SVG saved"); }}>Download SVG</button>
        <button className="btn" onClick={exportPng}>Download PNG</button>
        <button className="btn" onClick={async () => flash((await copyText(toMermaid(plan.components))) ? "Mermaid copied" : "Could not copy")}>Copy as Mermaid</button>
        <span className="toast-inline" role="status">{note}</span>
      </div>

      <p className="fine only-small">Swipe sideways to see the whole diagram, or use the list of parts below.</p>
      <div className="diagram-wrap">
        <div className="diagram-scroll"><DiagramSvg layout={layout} selected={sel} onSelect={setSel} title={`${plan.profile.name}: solution architecture`} /></div>
      </div>

      <aside className="card detail" aria-live="polite">
        {comp ? (
          <>
            <p className="eyebrow" style={{ color: LAYER_COLOR[comp.layer] }}>{LAYERS.find((l) => l.id === comp.layer)!.label}</p>
            <h3>{comp.name}</h3>
            <p>{comp.desc[mode]}</p>
            <p><strong>{mode === "plain" ? "How to get it: " : "Options: "}</strong>{comp.options[mode]}</p>
            {(incoming.length > 0 || outgoing.length > 0) && (
              <p className="fine">{incoming.length > 0 && <>Receives from: {incoming.join(", ")}. </>}{outgoing.length > 0 && <>Sends to: {outgoing.join(", ")}.</>}</p>
            )}
          </>
        ) : (
          <p className="fine">Nothing selected. Pick a box in the diagram, or browse the parts below.</p>
        )}
      </aside>

      <section>
        <h2 className="h">Every part and why it is there</h2>
        {LAYERS.map((l) => {
          const items = plan.components.filter((c) => c.layer === l.id && c.id !== "users");
          if (!items.length) return null;
          return (
            <details key={l.id} className="layer-group" open>
              <summary><i style={{ background: LAYER_COLOR[l.id] }} />{l.label} <span>{items.length}</span></summary>
              <ul className="parts">
                {items.map((c) => (
                  <li key={c.id}>
                    <button className="link" onClick={() => { setSel(c.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}><strong>{c.name}</strong></button>
                    <p>{c.desc[mode]}</p>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </section>
    </div>
  );
}
