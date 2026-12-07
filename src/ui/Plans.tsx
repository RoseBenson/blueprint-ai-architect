import { useRef, useState } from "react";
import { copyText, download } from "../export";
import { codeFromHash, shareUrl } from "../engine/share";
import { store, useStore, type Saved, type Version } from "../store";
import { buildPlan } from "../engine/plan";
import { money } from "../engine/format";
import { QUESTIONS, normalizeProfile } from "../kb/questions";
import type { Profile } from "../kb/types";
import BrandCard from "./BrandCard";
import Compare from "./Compare";
import { importMessage } from "./importMessage";

const DEFAULT_FIELDS = ["industry", "hosting", "sensitivity", "stakes", "oversight", "team", "budget", "languages"] as const;
const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const link = (x: { profile: Partial<Profile>; overrides: Saved["overrides"]; extras: Saved["extras"] }) => shareUrl(location.origin + location.pathname, x);

export default function Plans() {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState<[Saved, Saved] | null>(null);
  const [openHist, setOpenHist] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 3000); };
  const chosen = picked.map((id) => s.saved.find((x) => x.id === id)).filter((x): x is Saved => !!x);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));
  if (comparing) return <Compare a={comparing[0]} b={comparing[1]} onClose={() => setComparing(null)} />;

  const exportAll = () => download("ai-architect-plans.json", JSON.stringify({ app: "ai-architect", version: 3, plans: s.saved, orgDefaults: s.orgDefaults, brand: s.brand }, null, 2), "application/json");
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = store.importSaved(await f.text());
    flash(r.read ? importMessage(r) : "That file did not contain any plans.");
    if (file.current) file.current.value = "";
  };
  const copyLink = async (x: Saved) => flash((await copyText(link(x))) ? "Link copied. Anyone with it can open this plan; nothing is stored on a server." : "Could not copy the link.");
  const openPasted = () => {
    const code = codeFromHash(paste.includes("#") ? paste.slice(paste.indexOf("#")) : "#plan=" + paste.trim());
    if (!code || !store.openShared(code)) flash("That does not look like a Blueprint link or code.");
  };
  const asSaved = (x: Saved, v: Version): Saved => ({ ...x, name: `${x.name} (${when(v.at)})`, profile: v.profile, overrides: v.overrides, extras: v.extras, history: [] });
  const defs = normalizeProfile(s.orgDefaults);
  const setDefault = (id: string, v: string) => store.setOrgDefaults(v === "" ? Object.fromEntries(Object.entries(s.orgDefaults).filter(([k]) => k !== id)) : { ...s.orgDefaults, [id]: v });

  return (
    <div className="stack">
      <header>
        <p className="eyebrow">My plans</p>
        <h1>Saved projects</h1>
        <p className="lead-sm">Plans are saved only in this browser. Download a backup to keep them safe or move them to another computer, or copy a link to share one.</p>
      </header>
      <div className="toolbar">
        <button className="btn" onClick={exportAll} disabled={!s.saved.length && !Object.keys(s.orgDefaults).length}>Download backup</button>
        <button className="btn" onClick={() => file.current?.click()}>Restore from backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <button className="btn primary" disabled={chosen.length !== 2} onClick={() => setComparing([chosen[0], chosen[1]])} title="Tick two plans below">Compare two plans{chosen.length === 2 ? "" : ` (${chosen.length}/2 ticked)`}</button>
        <span className="toast-inline" role="status">{msg}</span>
      </div>
      {!s.saved.length && <p className="card fine">Nothing saved yet. Build a plan, then choose "Save this plan".</p>}
      <ul className="saved">
        {s.saved.map((x) => {
          const p = buildPlan(x.profile, x.overrides);
          return (
            <li key={x.id} className="card col">
              <div className="row">
                <label className="pick"><input type="checkbox" checked={picked.includes(x.id)} onChange={() => toggle(x.id)} aria-label={"Select " + x.name + " to compare"} />Compare</label>
                <div className="grow">
                  <h3>{x.name}</h3>
                  <p className="fine">{p.archetypes.map((a) => a.name).join(" + ")} · about {money(p.cost.monthlyLikely)} a month · saved {when(x.savedAt)}</p>
                </div>
                <div className="row-gap">
                  <button className="btn primary" onClick={() => store.open(x.id)}>Open</button>
                  <button className="btn" onClick={() => store.useAsTemplate(x.id)} title="Start a new project with these answers">Use as template</button>
                  <button className="btn" onClick={() => void copyLink(x)}>Copy link</button>
                  {x.history.length > 0 && <button className="btn quiet" aria-expanded={openHist === x.id} onClick={() => setOpenHist(openHist === x.id ? null : x.id)}>History ({x.history.length})</button>}
                  <button className="btn quiet" onClick={() => { if (confirm(`Delete "${x.name}"?`)) store.remove(x.id); }}>Delete</button>
                </div>
              </div>
              {openHist === x.id && (
                <ul className="history">
                  {x.history.map((v, i) => (
                    <li key={v.at + "-" + i}>
                      <span>{when(v.at)}</span>
                      <span className="row-gap">
                        <button className="btn quiet" onClick={() => store.restore(x.id, i)}>Restore</button>
                        <button className="btn quiet" onClick={() => setComparing([asSaved(x, v), x])}>Compare with current</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <section className="card">
        <h2 className="h">Open a shared plan</h2>
        <p className="fine">Paste a link or code someone sent you. It opens as a new, unsaved plan.</p>
        <div className="toolbar">
          <input className="grow" value={paste} placeholder="Paste a link or code" aria-label="Shared link or code" onChange={(e) => setPaste(e.target.value)} />
          <button className="btn" disabled={!paste.trim()} onClick={openPasted}>Open</button>
        </div>
      </section>

      <BrandCard />

      <section className="card">
        <div className="between"><h2 className="h">Your organisation's defaults</h2>{Object.keys(s.orgDefaults).length > 0 && <button className="btn quiet" onClick={() => store.setOrgDefaults({})}>Clear all</button>}</div>
        <p className="fine">Set the answers that are the same for every project, such as your sector and hosting rules. Each new project starts with them filled in. You can still change any answer.</p>
        <div className="grid2">
          {DEFAULT_FIELDS.map((id) => {
            const q = QUESTIONS.find((x) => x.id === id)!;
            const cur = (s.orgDefaults as Record<string, string | undefined>)[id] ?? "";
            return (
              <label key={id} className="field">{q.text[s.mode]}
                <select value={cur} onChange={(e) => setDefault(id, e.target.value)}>
                  <option value="">No default ({q.options.find((o) => o.id === (defs as unknown as Record<string, string>)[id])?.label ?? "ask me"})</option>
                  {q.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
            );
          })}
        </div>
        <p className="note">Defaults are saved in this browser and included in the backup file, so a team can share one by passing the file around.</p>
      </section>
    </div>
  );
}
