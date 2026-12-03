import { useMemo, useState } from "react";
import { buildDoc, toHtml, toMarkdown, type Block } from "../engine/doc";
import { slug } from "../engine/format";
import type { Plan } from "../engine/plan";
import type { Mode } from "../kb/types";
import { copyText, download } from "../export";
import { diagramSvg } from "./DiagramView";

function Render({ b, svg }: { b: Block; svg: string }) {
  switch (b.t) {
    case "h1": return <h1>{b.text}</h1>;
    case "h2": return <h2>{b.text}</h2>;
    case "h3": return <h3>{b.text}</h3>;
    case "p": return <p>{b.text}</p>;
    case "note": return <p className="note">{b.text}</p>;
    case "ul": return <ul>{b.items.map((i, k) => <li key={k}>{i}</li>)}</ul>;
    case "ol": return <ol>{b.items.map((i, k) => <li key={k}>{i}</li>)}</ol>;
    case "table": return <div className="table-wrap"><table><thead><tr>{b.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
    case "diagram": return <div className="doc-diagram" dangerouslySetInnerHTML={{ __html: svg }} />;
    case "code": return null;
  }
}

export default function DocView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const blocks = useMemo(() => buildDoc(plan, mode), [plan, mode]);
  const svg = useMemo(() => diagramSvg(plan), [plan]);
  const [note, setNote] = useState("");
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 2500); };
  const name = slug(plan.profile.name);
  const html = () => toHtml(blocks, svg, plan.profile.name);

  const print = () => {
    // opens the finished page in a new tab so the browser's own Print dialog can save a PDF
    const w = window.open("", "_blank");
    if (!w) { flash("Allow pop-ups to print, or download the HTML and print it."); return; }
    w.document.open();
    w.document.write(html());
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="stack">
      <div className="toolbar">
        <p className="fine grow">A proposal written for {mode === "plain" ? "business readers" : "technical readers"}. Switch the audience at the top to change the wording.</p>
        <button className="btn primary" onClick={() => { download(`${name}-proposal.html`, html(), "text/html"); flash("HTML saved"); }}>Download HTML</button>
        <button className="btn" onClick={() => { download(`${name}-proposal.md`, toMarkdown(blocks), "text/markdown"); flash("Markdown saved"); }}>Download Markdown</button>
        <button className="btn" onClick={print}>Print or save as PDF</button>
        <button className="btn" onClick={async () => flash((await copyText(toMarkdown(blocks))) ? "Copied" : "Could not copy")}>Copy text</button>
        <span className="toast-inline" role="status">{note}</span>
      </div>
      <article className="doc card">{blocks.map((b, i) => <Render key={i} b={b} svg={svg} />)}</article>
    </div>
  );
}
