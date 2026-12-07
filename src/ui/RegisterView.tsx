import { useMemo, useRef, useState } from "react";
import { buildRegister, registerToCsv, registerToXlsx, statusLabel } from "../engine/register";
import { STATUSES, type Status } from "../engine/governance";
import { download } from "../export";
import { importMessage } from "./importMessage";
import { store, useStore } from "../store";

const PILL: Record<string, string> = { approved: "low", "in review": "medium", "changes requested": "high", "not reviewed": "medium", "out of date": "high" };
const TIER: Record<string, string> = { "High-risk": "high", "Limited-risk": "medium", "Minimal-risk": "low" };

export default function RegisterView() {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const merge = async (f: File | undefined) => {
    if (!f) return;
    const r = store.importSaved(await f.text());
    setMsg(r.read ? importMessage(r) : "That file did not contain any plans.");
    if (file.current) file.current.value = "";
  };
  const rows = useMemo(() => buildRegister(s.saved), [s.saved]);
  const stamp = new Date().toISOString().slice(0, 10);
  const high = rows.filter((r) => r.tier === "High-risk").length;
  const live = rows.filter((r) => r.status === "live").length;
  const overdue = rows.filter((r) => r.overdue).length;
  const noOwner = rows.filter((r) => !r.owner && r.status !== "retired").length;
  return (
    <div className="stack">
      <header>
        <p className="eyebrow">Governance</p>
        <h1>AI system register</h1>
        <p className="lead-sm">One list of every AI system you have planned: who owns it, how risky it probably is, where it stands and when it is next reviewed. It is built from your saved plans and stays in this browser.</p>
      </header>
      {rows.length === 0 ? (
        <section className="card"><h2 className="h">Nothing here yet</h2><p className="fine">Save a plan and it appears in the register. Then name an owner and record sign-offs on the Sign-off tab.</p><div className="toolbar"><button className="btn primary" onClick={() => store.start()}>Start a plan</button></div></section>
      ) : (
        <>
          <section className="tiles compact">
            <div className="tile"><span className="k">Systems</span><strong>{rows.length}</strong></div>
            <div className="tile"><span className="k">Likely high-risk</span><strong>{high}</strong></div>
            <div className="tile"><span className="k">Live</span><strong>{live}</strong></div>
            <div className="tile"><span className="k">Review overdue</span><strong>{overdue}</strong></div>
            <div className="tile"><span className="k">No owner</span><strong>{noOwner}</strong></div>
          </section>
          <div className="toolbar">
            <button className="btn primary" onClick={() => download(`ai-system-register-${stamp}.xlsx`, registerToXlsx(rows) as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}>Download Excel</button>
            <button className="btn" onClick={() => file.current?.click()}>Merge a teammate's backup</button>
            <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Merge a teammate's backup" onChange={(e) => void merge(e.target.files?.[0])} />
            <button className="btn" onClick={() => download(`ai-system-register-${stamp}.csv`, registerToCsv(rows), "text/csv;charset=utf-8")}>Download CSV</button>
          </div>
          {msg && <p className="note" role="status">{msg}</p>}
          <div className="table-wrap">
            <table className="register">
              <thead><tr><th>System</th><th>Likely category</th><th>Owner</th><th>Status</th><th>Next review</th><th>Sign-off</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong><br /><span className="fine">{r.sector} · {r.pattern}</span></td>
                    <td><span className={"pill " + TIER[r.tier]}>{r.tier}</span></td>
                    <td><input aria-label={`Owner of ${r.name}`} value={r.owner} maxLength={80} placeholder="Name an owner" onChange={(e) => store.setSavedGov(r.id, { owner: e.target.value })} /></td>
                    <td><select aria-label={`Status of ${r.name}`} value={r.status} onChange={(e) => store.setSavedGov(r.id, { status: e.target.value as Status })}>{STATUSES.map((x) => <option key={x.id} value={x.id}>{statusLabel(x.id)}</option>)}</select></td>
                    <td><input type="date" aria-label={`Next review of ${r.name}`} value={r.nextReview} onChange={(e) => store.setSavedGov(r.id, { nextReview: e.target.value })} />{r.overdue && <><br /><span className="pill high">Overdue</span></>}</td>
                    <td><span className={"pill " + PILL[r.review]}>{r.review}</span><br /><span className="fine">{r.signoffs} approved</span>{r.altered > 0 && <><br /><span className="pill high">{r.altered} edited after signing</span></>}</td>
                    <td><button className="btn" onClick={() => { store.open(r.id); store.setTab("review"); }}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Categories are likely EU AI Act tiers worked out by a rule-based tool, not legal conclusions. Sign-offs are notes typed in by people using this browser, not authenticated signatures.</p>
        </>
      )}
    </div>
  );
}
