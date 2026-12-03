import { useState } from "react";
import { AI_MODEL, aiRemembered, clearAiKey, critique, critiquePrompt, intake, setAiKey, useAiKey } from "../ai";
import type { Plan } from "../engine/plan";
import { store } from "../store";

function KeyBox() {
  const key = useAiKey();
  const [draft, setDraft] = useState("");
  const [remember, setRemember] = useState(false);
  if (key) {
    return (
      <p className="fine">A key is set{aiRemembered() ? " and remembered on this device" : " for this tab only"}. <button className="btn quiet" onClick={clearAiKey}>Remove key</button></p>
    );
  }
  return (
    <div className="stack tight">
      <label className="field">Anthropic API key
        <input type="password" autoComplete="off" spellCheck={false} value={draft} placeholder="sk-ant-..." onChange={(e) => setDraft(e.target.value)} />
      </label>
      <label className="pick"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember it on this device (otherwise it is forgotten when you close the tab)</label>
      <div><button className="btn" disabled={!draft.trim()} onClick={() => { setAiKey(draft, remember); setDraft(""); }}>Use this key</button></div>
    </div>
  );
}

const PRIVACY = "Blueprint works fully without this. If you use it, the text shown here is sent from your browser straight to Anthropic's API using your own key, and you are billed by them. Nothing is sent until you click, and your key is never sent anywhere else. Anyone with access to this browser could read a key stored in it, so use a key with a spending limit, and do not use it on a shared computer. An AI second opinion can be wrong about products and regulations, so treat it with the same caution as the rest of the plan.";

/** Describe a project in free text and let the AI pre-fill the interview. */
export function AiIntake() {
  const key = useAiKey();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    try { store.start(await intake(text, key)); store.step(1); } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  return (
    <details className="card ai">
      <summary><strong>Describe your project in your own words</strong> <span className="tag">optional, uses an AI service</span></summary>
      <p className="note">{PRIVACY}</p>
      <KeyBox />
      {key && (
        <div className="stack tight">
          <label className="field">What are you trying to do?
            <textarea rows={4} maxLength={4000} value={text} placeholder="For example: we are a regional insurer and want to speed up motor claims by reading the forms and flagging unusual ones for a handler." onChange={(e) => setText(e.target.value)} />
          </label>
          <p className="fine">Only this text is sent (up to 4,000 characters), with the list of interview options. Model: {AI_MODEL}.</p>
          <div className="row-gap"><button className="btn primary" disabled={busy || text.trim().length < 15} onClick={() => void go()}>{busy ? "Reading..." : "Fill in the interview"}</button>{err && <span className="err" role="alert">{err}</span>}</div>
          <p className="fine">You will review every answer before the plan is built.</p>
        </div>
      )}
    </details>
  );
}

/** A second opinion on the finished plan. */
export function AiCritique({ plan }: { plan: Plan }) {
  const key = useAiKey();
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const sent = critiquePrompt(plan);
  const go = async () => {
    setBusy(true); setErr("");
    try { setOut(await critique(plan, key)); } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  };
  return (
    <details className="card ai">
      <summary><strong>Get a second opinion from an AI</strong> <span className="tag">optional, uses an AI service</span></summary>
      <p className="note">{PRIVACY}</p>
      <KeyBox />
      {key && (
        <div className="stack tight">
          <details><summary className="fine">See exactly what would be sent</summary><pre className="code" tabIndex={0}>{sent}</pre></details>
          <div className="row-gap"><button className="btn primary" disabled={busy} onClick={() => void go()}>{busy ? "Reviewing..." : "Review this plan"}</button>{err && <span className="err" role="alert">{err}</span>}</div>
          {out && <div className="ai-out"><p className="eyebrow">AI review, from {AI_MODEL}</p><div className="ai-text">{out}</div><p className="note">An AI's opinion can be wrong or miss things. Use it to prompt questions, not to settle them.</p></div>}
        </div>
      )}
    </details>
  );
}
