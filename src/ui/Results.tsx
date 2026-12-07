import { useEffect, useState } from "react";
import { RESULT_TABS, store, usePlan, useStore } from "../store";
import BuildView from "./BuildView";
import Caution from "./Caution";
import ComplianceView from "./ComplianceView";
import CostView from "./CostView";
import DeployView from "./DeployView";
import DiagramView from "./DiagramView";
import DocView from "./DocView";
import Overview from "./Overview";
import ReadinessView from "./ReadinessView";
import ReviewView from "./ReviewView";
import SecurityView from "./SecurityView";
import ValueView from "./ValueView";
import { copyText } from "../export";
import { shareUrl } from "../engine/share";
import { RisksView, RoadmapView } from "./RisksView";

export default function Results() {
  const s = useStore();
  const plan = usePlan();
  const [saved, setSaved] = useState(false);
  const [shared, setShared] = useState("");
  const isSaved = !!s.currentId && s.saved.some((x) => x.id === s.currentId);
  useEffect(() => { if (saved) { const t = setTimeout(() => setSaved(false), 2000); return () => clearTimeout(t); } }, [saved]);
  useEffect(() => { if (shared) { const t = setTimeout(() => setShared(""), 2500); return () => clearTimeout(t); } }, [shared]);
  const share = async () => setShared((await copyText(shareUrl(location.origin + location.pathname, { profile: s.profile, overrides: s.overrides, extras: s.extras }))) ? "Link copied" : "Could not copy");
  const highs = plan.risks.filter((r) => r.level === "high").length;

  return (
    <div className="results">
      <header className="results-head">
        <div className="grow">
          <p className="eyebrow">Your architecture</p>
          <h1>{plan.profile.name}</h1>
          {plan.profile.summary && <p className="lead-sm">{plan.profile.summary}</p>}
        </div>
        <div className="row-gap">
          <button className="btn" onClick={() => store.edit()}>Change my answers</button>
          <button className="btn" onClick={() => void share()}>{shared || "Copy share link"}</button>
          <button className="btn primary" onClick={() => { store.save(); setSaved(true); }}>{saved ? "Saved" : isSaved ? "Save changes" : "Save this plan"}</button>
          <button className="btn quiet" onClick={() => store.start()}>New project</button>
        </div>
      </header>

      <nav className="subtabs" role="tablist" aria-label="Plan sections">
        {RESULT_TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={s.tab === t.id} className={s.tab === t.id ? "on" : ""} onClick={() => store.setTab(t.id)}>
            {t.label}{t.id === "risks" && highs > 0 && <i className="badge">{highs}</i>}
          </button>
        ))}
      </nav>

      <div role="tabpanel" className="tabpanel">
        <Caution area={(["cost", "value", "compliance", "security", "readiness", "review", "build", "deploy"] as const).find((a) => a === s.tab) ?? "overview"} mode={s.mode} dated={s.tab === "compliance" || s.tab === "security" || s.tab === "build" || s.tab === "deploy"} />
        {s.tab === "overview" && <Overview plan={plan} mode={s.mode} />}
        {s.tab === "architecture" && <DiagramView plan={plan} mode={s.mode} />}
        {s.tab === "cost" && <CostView plan={plan} mode={s.mode} />}
        {s.tab === "value" && <ValueView plan={plan} mode={s.mode} />}
        {s.tab === "risks" && <RisksView plan={plan} mode={s.mode} />}
        {s.tab === "compliance" && <ComplianceView plan={plan} mode={s.mode} />}
        {s.tab === "security" && <SecurityView plan={plan} mode={s.mode} />}
        {s.tab === "readiness" && <ReadinessView plan={plan} mode={s.mode} />}
        {s.tab === "review" && <ReviewView plan={plan} mode={s.mode} />}
        {s.tab === "build" && <BuildView plan={plan} mode={s.mode} />}
        {s.tab === "deploy" && <DeployView plan={plan} mode={s.mode} />}
        {s.tab === "roadmap" &&<RoadmapView plan={plan} mode={s.mode} />}
        {s.tab === "document" && <DocView plan={plan} mode={s.mode} />}
      </div>
    </div>
  );
}
