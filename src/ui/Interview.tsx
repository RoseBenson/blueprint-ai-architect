import { useEffect, useRef } from "react";
import { QUESTIONS, normalizeProfile } from "../kb/questions";
import type { Profile } from "../kb/types";
import { STEPS, store, useStore } from "../store";

/** One question at a time, like a first conversation. The first step names the project. */
export default function Interview() {
  const s = useStore();
  const head = useRef<HTMLHeadingElement>(null);
  const step = s.step;
  const q = step > 0 ? QUESTIONS[step - 1] : null;
  const last = step === STEPS - 1;
  const answered = (key: keyof Profile) => s.profile[key] !== undefined;

  useEffect(() => { head.current?.focus(); }, [step]);

  const value = q ? s.profile[q.id] : undefined;
  const chosen = (id: string) => (Array.isArray(value) ? value.includes(id) : value === id);
  const needs = q?.multi && (!Array.isArray(value) || value.length === 0) && q.id === "goals";
  const full = normalizeProfile(s.profile);

  const next = () => (last ? store.finish() : store.step(step + 1));
  const skip = () => { if (q && !answered(q.id)) store.setField(q.id as never, q.fallback as never); next(); };

  return (
    <div className="interview">
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={STEPS - 1} aria-valuenow={step} aria-label="Interview progress">
        <i style={{ width: `${(step / (STEPS - 1)) * 100}%` }} />
      </div>
      <p className="eyebrow">{q ? `${q.group} · question ${step} of ${STEPS - 1}` : "Start here"}</p>

      {!q && (
        <>
          <h2 ref={head} tabIndex={-1} className="q">Tell me about the project</h2>
          <p className="help">A name and one sentence is plenty. They appear on your proposal.</p>
          <label className="field">Project name
            <input value={s.profile.name ?? ""} placeholder="My AI project" maxLength={80} onChange={(e) => store.setField("name", e.target.value)} />
          </label>
          <label className="field">What problem are you trying to solve? <span className="opt">(optional)</span>
            <textarea value={s.profile.summary ?? ""} rows={3} maxLength={600} placeholder="For example: our support team spends hours answering the same questions." onChange={(e) => store.setField("summary", e.target.value)} />
          </label>
        </>
      )}

      {q && (
        <>
          <h2 ref={head} tabIndex={-1} className="q">{q.text[s.mode]}</h2>
          <p className="help">{q.help[s.mode]}</p>
          <div className="options" role={q.multi ? "group" : "radiogroup"} aria-label={q.text[s.mode]}>
            {q.options.map((o) => (
              <button key={o.id} className={"option" + (chosen(o.id) ? " on" : "")} role={q.multi ? "checkbox" : "radio"} aria-checked={chosen(o.id)}
                onClick={() => { if (q.multi) store.toggle(q.id as "goals" | "knowledge", o.id); else { store.setField(q.id as never, o.id as never); } }}>
                <span className="mark" aria-hidden>{q.multi ? (chosen(o.id) ? "✓" : "") : chosen(o.id) ? "●" : ""}</span>
                <span><strong>{o.label}</strong>{o.hint && <small>{o.hint[s.mode]}</small>}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="nav-row">
        <button className="btn" onClick={() => (step === 0 ? store.home() : store.step(step - 1))}>Back</button>
        <span className="grow" />
        {q && !needs && !answered(q.id) && <button className="btn quiet" onClick={skip} title={"Uses the default"}>Skip</button>}
        <button className="btn primary" disabled={!!needs} onClick={next}>{last ? "Build my architecture" : "Next"}</button>
      </div>
      {needs && <p className="fine">Pick at least one goal to continue.</p>}
      {last && <p className="fine">Anything you skipped uses a sensible default. You can change any answer later. Current project: {full.name}.</p>}
    </div>
  );
}
