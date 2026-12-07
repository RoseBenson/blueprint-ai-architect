import { useState } from "react";

const KEY = "ai-architect-welcomed";
const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };

/** A short first-visit guide. Shown once, and dismissed for good. */
export default function Welcome() {
  const [open, setOpen] = useState(!seen());
  if (!open) return null;
  const close = () => { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } setOpen(false); };
  return (
    <section className="card welcome" aria-label="How Blueprint works">
      <div className="between"><h2 className="h">New here? Three steps</h2><button className="btn quiet" onClick={close}>Got it</button></div>
      <ol className="steps">
        <li><strong>Answer the questions.</strong> About five minutes, in plain English. Nothing leaves your browser.</li>
        <li><strong>Read the plan.</strong> Each tab covers one thing: design, cost, risks, rules. Every tab says how far to trust it.</li>
        <li><strong>Share and track it.</strong> Save the plan, get it reviewed on the Sign-off tab, and download a Word or PowerPoint file. The Register shows all your plans in one list.</li>
      </ol>
    </section>
  );
}
