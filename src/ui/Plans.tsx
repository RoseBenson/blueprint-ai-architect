import { useRef, useState } from "react";
import { download } from "../export";
import { store, useStore } from "../store";
import { buildPlan } from "../engine/plan";
import { money } from "../engine/format";

export default function Plans() {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  const exportAll = () => download("ai-architect-plans.json", JSON.stringify({ app: "ai-architect", version: 1, plans: s.saved }, null, 2), "application/json");
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const n = store.importSaved(await f.text());
    setMsg(n ? `Imported ${n} plan${n === 1 ? "" : "s"}.` : "That file did not contain any plans.");
    if (file.current) file.current.value = "";
  };

  return (
    <div className="stack">
      <header>
        <p className="eyebrow">My plans</p>
        <h1>Saved projects</h1>
        <p className="lead-sm">Plans are saved only in this browser. Download a backup to keep them safe or move them to another computer.</p>
      </header>
      <div className="toolbar">
        <button className="btn" onClick={exportAll} disabled={!s.saved.length}>Download backup</button>
        <button className="btn" onClick={() => file.current?.click()}>Restore from backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <span className="toast-inline" role="status">{msg}</span>
      </div>
      {!s.saved.length && <p className="card fine">Nothing saved yet. Build a plan, then choose "Save this plan".</p>}
      <ul className="saved">
        {s.saved.map((x) => {
          const p = buildPlan(x.profile, x.overrides);
          return (
            <li key={x.id} className="card">
              <div className="grow">
                <h3>{x.name}</h3>
                <p className="fine">{p.archetypes.map((a) => a.name).join(" + ")} · about {money(p.cost.monthlyLikely)} a month · saved {new Date(x.savedAt).toLocaleDateString()}</p>
              </div>
              <div className="row-gap">
                <button className="btn primary" onClick={() => store.open(x.id)}>Open</button>
                <button className="btn quiet" onClick={() => { if (confirm(`Delete "${x.name}"?`)) store.remove(x.id); }}>Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
