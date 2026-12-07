import { useState } from "react";
import { adviseDeployment, type Route } from "../engine/deploy";
import type { Plan } from "../engine/plan";
import { copyText } from "../export";
import { HANDOVER_CHECKLIST, METHODS, PLATFORMS, type Platform } from "../kb/deploy";
import type { Mode } from "../kb/types";

const VERIFIED: Record<Platform["verified"], { label: string; cls: string }> = {
  mostly: { label: "Mostly read from official pages", cls: "low" },
  partly: { label: "Partly read from official pages", cls: "medium" },
  little: { label: "Mostly general knowledge", cls: "high" },
};

function Sources({ p }: { p: Platform }) {
  if (!p.sources.length) return null;
  return <p className="fine">Sources: {p.sources.map((u, i) => <span key={u}>{i > 0 && " · "}<a href={u} target="_blank" rel="noreferrer">{new URL(u).hostname.replace(/^www\./, "")}</a></span>)}</p>;
}

function PlatformDetail({ p, mode }: { p: Platform; mode: Mode }) {
  return (
    <div className="stack-sm">
      <p className="fine"><span className={"pill " + VERIFIED[p.verified].cls}>{VERIFIED[p.verified].label}</span></p>
      <p><strong>Good for.</strong> {p.bestFor[mode]}</p>
      <p><strong>Not for.</strong> {p.notFor[mode]}</p>
      <p><strong>Cost.</strong> {p.cost[mode]}</p>
      <p><strong>Data and compliance.</strong> {p.data[mode]}</p>
      <p><strong>Moving it to a company account.</strong> {p.moving[mode]}</p>
      <ul>{p.gotchas.map((g, i) => <li key={i}>{g[mode]}</li>)}</ul>
      <p className="note"><strong>Could not confirm:</strong> {p.unchecked.join("; ")}.</p>
      <Sources p={p} />
    </div>
  );
}

export function RouteCard({ r, mode, primary }: { r: Route; mode: Mode; primary?: boolean }) {
  return (
    <section className={"card" + (primary ? " route-primary" : "")}>
      <div className="between"><h3>{r.platform.name}</h3><span className="pill low">{primary ? "Recommended start" : "Alternative"}</span></div>
      <p className="fine">{r.platform.tagline[mode]}</p>
      <p><strong>Why here.</strong> {r.why[mode]}</p>
      {r.checks.length > 0 && <ul>{r.checks.map((c, i) => <li key={i}>{c[mode]}</li>)}</ul>}
      <details><summary>Details, costs and limits</summary><PlatformDetail p={r.platform} mode={mode} /></details>
    </section>
  );
}

export default function DeployView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const advice = adviseDeployment(plan);
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("transfer");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState("");
  const m = METHODS.find((x) => x.id === method) ?? METHODS[0];
  const gitSteps = m.steps.filter((s) => /^git /.test(s) || /: git /.test(s));
  const total = HANDOVER_CHECKLIST.reduce((n, g) => n + g.items.length, 0);
  const ticked = Object.values(done).filter(Boolean).length;
  const copySteps = async () => setMsg((await copyText(m.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"))) ? "Steps copied" : "Could not copy");
  return (
    <div className="stack">
      <section className="card">
        <h2 className="h">Where it will run</h2>
        <p className="lead-sm">{advice.shape[mode]}</p>
        {advice.restricted && <p className="note"><strong>Your answers restrict where this can run.</strong> {mode === "plain" ? "Check with your security and legal people before using a shared hosting service." : "Hosting, sensitivity or the likely regulatory tier restrict shared PaaS. Review terms, regions and data agreements first."}</p>}
      </section>
      <RouteCard r={advice.primary} mode={mode} primary />
      {advice.alternatives.length > 0 && <h2 className="h">Other options that could work</h2>}
      {advice.alternatives.map((r) => <RouteCard key={r.platform.id} r={r} mode={mode} />)}
      {advice.passed.length > 0 && (
        <section className="card">
          <h2 className="h">Not recommended for this plan</h2>
          <ul>{advice.passed.map((x) => <li key={x.platform.id}><strong>{x.platform.name}.</strong> {x.why[mode]}</li>)}</ul>
        </section>
      )}

      <section className="card">
        <h2 className="h">Handing it over to a team or client</h2>
        <p className="fine">{mode === "plain" ? "Pick how the code reaches the company's own account." : "Choose a repository handover method."}</p>
        <div className="chips" role="tablist" aria-label="Handover method">
          {METHODS.map((x) => <button key={x.id} role="tab" aria-selected={method === x.id} className={"chip-btn" + (method === x.id ? " on" : "")} onClick={() => setMethod(x.id)}>{x.name}</button>)}
        </div>
        <p><strong>Use it when.</strong> {m.when[mode]}</p>
        <p><strong>What comes across.</strong> {m.keeps[mode]}</p>
        <p><strong>What to re-check or rebuild.</strong> {m.loses[mode]}</p>
        <ol>{m.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <div className="toolbar">
          <button className="btn" onClick={() => void copySteps()}>Copy steps</button>
          {gitSteps.length > 0 && <span className="fine">Commands use placeholders such as OLD_URL and NEW_URL. Replace them before running.</span>}
          {msg && <span className="fine" role="status">{msg}</span>}
        </div>
      </section>

      <section className="card">
        <div className="between"><h2 className="h">Handover checklist</h2><span className="pill medium">{ticked} of {total} ticked</span></div>
        <p className="fine">Ticks stay on this screen only and are not saved with the plan.</p>
        {HANDOVER_CHECKLIST.map((g) => (
          <div key={g.title}>
            <h3>{g.title}</h3>
            <ul className="checklist">
              {g.items.map((it, i) => {
                const k = g.title + i;
                return <li key={k}><label><input type="checkbox" checked={!!done[k]} onChange={(e) => setDone({ ...done, [k]: e.target.checked })} /> {it[mode]}</label></li>;
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="h">All platforms compared</h2>
        <p className="fine">Every option we looked at, with what we could and could not confirm.</p>
        {PLATFORMS.map((p) => (
          <details key={p.id}>
            <summary><strong>{p.name}</strong> <span className="fine">· {p.kind}</span></summary>
            <p className="fine">{p.tagline[mode]}</p>
            <PlatformDetail p={p} mode={mode} />
          </details>
        ))}
      </section>
    </div>
  );
}
