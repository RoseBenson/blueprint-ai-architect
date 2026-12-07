import { useState } from "react";
import { AREAS, areaInfo, OUTCOMES, requiredReviews, reviewState, STATUSES, today, type Outcome, type ReviewArea, type Status } from "../engine/governance";
import type { Plan } from "../engine/plan";
import type { Mode } from "../kb/types";
import { store, useStore } from "../store";

const CHIP: Record<string, string> = { approved: "low", changes: "medium", rejected: "high" };

function AreaCard({ area, plan, saved }: { area: ReviewArea; plan: Plan; saved: boolean }) {
  const s = useStore();
  const info = areaInfo(area);
  const rs = reviewState(plan, s.extras.reviews);
  const rec = s.extras.reviews.find((r) => r.area === area);
  const stale = rs.stale.includes(area);
  const altered = rs.altered.includes(area);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(rec?.name ?? "");
  const [role, setRole] = useState(rec?.role ?? "");
  const [outcome, setOutcome] = useState<Outcome>(rec?.outcome ?? "approved");
  const [comment, setComment] = useState(rec?.comment ?? "");
  const [date, setDate] = useState(today());
  return (
    <section className="card review-card">
      <div className="between">
        <div className="grow"><h3>{info.label}</h3><p className="fine">{info.who}</p></div>
        {!rec ? <span className="pill medium">Not reviewed</span> : stale ? <span className="pill high">Out of date</span> : <span className={"pill " + CHIP[rec.outcome]}>{OUTCOMES.find((o) => o.id === rec.outcome)?.label}</span>}
      </div>
      {rec && (
        <p className="fine">{rec.name || "Unnamed"}{rec.role ? `, ${rec.role}` : ""}, {rec.date}.{rec.comment ? ` "${rec.comment}"` : ""}{stale ? " The plan has changed since this was recorded, so it needs another look." : ""}{altered ? " This record was edited after it was made (for example in a backup file). Ask the reviewer to confirm it." : ""}</p>
      )}
      {!open ? (
        <div className="toolbar"><button className="btn" onClick={() => setOpen(true)} disabled={!saved}>{rec ? "Record a new review" : "Record a review"}</button>{rec && <button className="btn quiet" onClick={() => store.removeReview(area)}>Clear</button>}</div>
      ) : (
        <form className="review-form" onSubmit={(e) => { e.preventDefault(); store.addReview({ area, name, role, outcome, comment, date }); setOpen(false); }}>
          <div className="grid2">
            <label className="field">Reviewer name<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required /></label>
            <label className="field">Role<input value={role} maxLength={80} onChange={(e) => setRole(e.target.value)} /></label>
            <label className="field">Outcome<select value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>{OUTCOMES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            <label className="field">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          </div>
          <label className="field">Comment (optional)<textarea value={comment} maxLength={500} rows={2} onChange={(e) => setComment(e.target.value)} /></label>
          <div className="toolbar"><button className="btn primary" type="submit">Save review</button><button className="btn quiet" type="button" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
    </section>
  );
}

export default function ReviewView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const s = useStore();
  const saved = !!s.currentId && s.saved.some((x) => x.id === s.currentId);
  const rs = reviewState(plan, s.extras.reviews);
  const gov = s.extras.gov;
  const extra = s.extras.reviews.map((r) => r.area).filter((a) => !rs.required.includes(a));
  const addable = AREAS.filter((a) => !rs.required.includes(a.id) && !extra.includes(a.id));
  const [more, setMore] = useState("");
  const areas = [...requiredReviews(plan), ...extra, ...(more && !extra.includes(more as ReviewArea) ? [more as ReviewArea] : [])];
  return (
    <div className="stack">
      <section className="card">
        <h2 className="h">Register entry</h2>
        <p className="fine">{mode === "plain" ? "Who looks after this system, and when it is next checked. It appears in the register of all your plans." : "Ownership and review cadence. These fields feed the register and are included in the proposal."}</p>
        {!saved && <p className="note">Save this plan first. Sign-offs and register entries are kept with a saved plan.</p>}
        <div className="grid2">
          <label className="field">Owner<input value={gov.owner} maxLength={80} placeholder="A named person" onChange={(e) => store.setGov({ owner: e.target.value })} disabled={!saved} /></label>
          <label className="field">Status<select value={gov.status} onChange={(e) => store.setGov({ status: e.target.value as Status })} disabled={!saved}>{STATUSES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
          <label className="field">Next review<input type="date" value={gov.nextReview} onChange={(e) => store.setGov({ nextReview: e.target.value })} disabled={!saved} /></label>
          <label className="field">Notes<input value={gov.notes} maxLength={200} onChange={(e) => store.setGov({ notes: e.target.value })} disabled={!saved} /></label>
        </div>
        <p className="fine">Sign-off progress: {rs.approved} of {rs.required.length} required reviews approved for the plan as it stands now.</p>
      </section>
      {areas.map((a) => <AreaCard key={a + (s.extras.reviews.find((r) => r.area === a)?.date ?? "")} area={a} plan={plan} saved={saved} />)}
      {addable.length > 0 && (
        <section className="card">
          <label className="field">Add another kind of review<select value={more} onChange={(e) => setMore(e.target.value)}><option value="">Choose…</option>{addable.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
        </section>
      )}
    </div>
  );
}
