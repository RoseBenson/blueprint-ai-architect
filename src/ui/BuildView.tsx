import { useMemo, useState } from "react";
import { buildEvalPlan } from "../engine/evalplan";
import { slug } from "../engine/format";
import { CLOUDS, toTerraform } from "../engine/iac";
import type { Plan } from "../engine/plan";
import { buildSequence, toMermaidSequence, type Sequence } from "../engine/sequence";
import { buildShortlist, hostingNote } from "../engine/vendors";
import type { Mode } from "../kb/types";
import { VENDORS_NOTE, VENDORS_REVIEWED } from "../kb/vendors";
import { copyText, download } from "../export";
import { store, useStore } from "../store";

/** A sequence diagram drawn as plain SVG, so it prints and exports cleanly. */
export function SequenceSvg({ seq, mode }: { seq: Sequence; mode: Mode }) {
  const colW = 150, top = 14, boxH = 44, rowH = 40;
  const idx = new Map(seq.participants.map((p, i) => [p.id, i]));
  const W = Math.max(520, seq.participants.length * colW);
  const H = top + boxH + 20 + seq.steps.length * rowH + 20;
  const cx = (i: number) => colW / 2 + i * colW;
  const words = (s: string, n: number) => { const out: string[] = []; let cur = ""; for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } if (cur) out.push(cur); return out.slice(0, 2); };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ minWidth: Math.round(W * 0.9) }} className="seq" role="img" aria-label={`Request flow with ${seq.steps.length} steps`}>
      <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#7dd3fc" /></marker></defs>
      {seq.participants.map((p, i) => (
        <g key={p.id}>
          <line x1={cx(i)} x2={cx(i)} y1={top + boxH} y2={H - 10} stroke="#24415f" strokeDasharray="3 5" />
          <rect x={cx(i) - 62} y={top} width="124" height={boxH} rx="8" fill="#0e2a47" stroke="#38bdf8" />
          {words(p.name, 18).map((l, k, a) => <text key={k} x={cx(i)} y={top + boxH / 2 + 4 + (k - (a.length - 1) / 2) * 13} fill="#e6f1ff" fontSize="11.5" textAnchor="middle">{l}</text>)}
        </g>
      ))}
      {seq.steps.map((st, n) => {
        const a = idx.get(st.from)!, b = idx.get(st.to)!;
        const y = top + boxH + 34 + n * rowH;
        const x1 = cx(a) + (b > a ? 4 : -4), x2 = cx(b) + (b > a ? -4 : 4);
        const label = st.text[mode];
        const mid = (x1 + x2) / 2;
        return (
          <g key={n}>
            <line x1={x1} x2={x2} y1={y} y2={y} stroke={st.kind === "return" ? "#8fa5c2" : "#7dd3fc"} strokeWidth="1.6" strokeDasharray={st.kind === "return" ? "5 4" : undefined} markerEnd="url(#arr)" />
            <text x={mid} y={y - 7} fill="#cfe3ff" fontSize="11.5" textAnchor="middle" stroke="#0b1220" strokeWidth="4" paintOrder="stroke">{n + 1}. {label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function BuildView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const s = useStore();
  const cloud = s.extras.cloud;
  const seq = useMemo(() => buildSequence(plan), [plan]);
  const ep = useMemo(() => buildEvalPlan(plan), [plan]);
  const shortlist = useMemo(() => buildShortlist(plan), [plan]);
  const tf = useMemo(() => toTerraform(plan, cloud), [plan, cloud]);
  const [note, setNote] = useState("");
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 2200); };
  const name = slug(plan.profile.name);

  return (
    <div className="stack">
      <section className="card">
        <div className="between"><h2 className="h">{seq.title[mode]}</h2>
          <div className="row-gap">
            <button className="btn" onClick={async () => flash((await copyText(toMermaidSequence(seq, mode))) ? "Copied as Mermaid text" : "Could not copy")}>Copy as Mermaid</button>
            <span className="toast-inline" role="status">{note}</span>
          </div>
        </div>
        <p className="fine">The steps one request takes through the parts of your design. Dashed lines are replies.</p>
        <div className="seq-wrap"><SequenceSvg seq={seq} mode={mode} /></div>
      </section>

      <section className="card">
        <h2 className="h">Evaluation plan</h2>
        <p className="fine">{ep.note[mode]}</p>
        <div className="tiles">
          <div className="tile"><span className="k">Test set</span><strong>{ep.testSetSize}+</strong><small>real cases, at least {ep.perSlice} per group</small></div>
          <div className="tile"><span className="k">Groups to cover</span><strong>{ep.slices.length}</strong><small>so no weak spot hides in the average</small></div>
        </div>
        <ul className="plain">{ep.slices.map((x) => <li key={x}>{x}</li>)}</ul>
        <div className="table-wrap">
          <table className="cmp">
            <thead><tr><th scope="col">Measure</th><th scope="col">Starting target</th><th scope="col">How it is measured</th></tr></thead>
            <tbody>{ep.metrics.map((m) => <tr key={m.pattern + m.name}><th scope="row">{m.name}</th><td>{m.target}</td><td>{m.how[mode]}</td></tr>)}</tbody>
          </table>
        </div>
        <h3>Where the test cases come from</h3>
        <ul className="plain">{ep.sources.map((x, i) => <li key={i}>{x[mode]}</li>)}</ul>
        <h3>Release gates</h3>
        <ul className="plain">{ep.gates.map((x, i) => <li key={i}>{x[mode]}</li>)}</ul>
        <h3>How often</h3>
        <ul className="plain">{ep.cadence.map((x, i) => <li key={i}>{x[mode]}</li>)}</ul>
        <p className="fine">{ep.labelling[mode]}</p>
        <p className="note"><strong>How much to trust the numbers.</strong> {ep.caution[mode]}</p>
      </section>

      <section className="card">
        <h2 className="h">Example products to evaluate</h2>
        <p className="fine">{hostingNote(plan)[mode]}</p>
        <div className="vendors">
          {shortlist.filter((x) => x.products.length).map((x) => (
            <article key={x.part} className="vendor">
              <h3>{x.label}</h3>
              <ul>{x.products.map((p) => <li key={p.name}><strong>{p.name}</strong> <span className={"tag " + p.kind.replace(" ", "-")}>{p.kind}</span><small>{p.note}. {p.why}.</small>{p.caveat && <small className="cav">Check: {p.caveat}</small>}</li>)}</ul>
            </article>
          ))}
        </div>
        <p className="note">Examples only, last reviewed {VENDORS_REVIEWED}. Products, prices and data terms change quickly. Check what is current, and test two or three options on your own examples before choosing. {VENDORS_NOTE}</p>
      </section>

      <section className="card">
        <div className="between"><h2 className="h">Starter infrastructure code</h2>
          <div className="row-gap">
            <div className="seg-toggle" role="group" aria-label="Cloud">
              {CLOUDS.map((c) => <button key={c.id} className={cloud === c.id ? "on" : ""} aria-pressed={cloud === c.id} onClick={() => store.setCloud(c.id)}>{c.label}</button>)}
            </div>
          </div>
        </div>
        <p className="note"><strong>A skeleton, not a finished deployment.</strong> It covers the plain cloud resources (storage, queues, logging, model access). Review names, networking, encryption and permissions against your own standards, and run <code>terraform validate</code> before use. It was written from the providers' documentation for releases current in December 2026 (AWS 6, Azure 5, Google 8) and has not been run through <code>terraform validate</code> here, so expect small fixes.</p>
        <div className="toolbar">
          <button className="btn primary" onClick={() => { download(`${name}-${cloud}.tf`, tf, "text/plain"); flash("Saved"); }}>Download .tf</button>
          <button className="btn" onClick={async () => flash((await copyText(tf)) ? "Copied" : "Could not copy")}>Copy</button>
        </div>
        <pre className="code" tabIndex={0} aria-label="Terraform code">{tf}</pre>
      </section>
    </div>
  );
}
