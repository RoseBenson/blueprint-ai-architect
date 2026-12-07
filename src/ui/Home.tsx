import { useState } from "react";
import { EXAMPLES } from "../kb/examples";
import { INDUSTRIES } from "../kb/industries";
import { AiIntake } from "./AiPanel";
import { InstallCard } from "./Install";
import Welcome from "./Welcome";
import { STEPS, store, useStore } from "../store";

const GETS = [
  ["A recommended solution", "Which kind of AI approach fits, and why, ranked against your goals."],
  ["An architecture diagram", "Every part of the design and how data flows between them, ready to export."],
  ["Cost and effort estimates", "Monthly running cost, build effort and first-year total, with every assumption editable."],
  ["Risks and decisions", "What could go wrong, how to reduce it, and the key choices explained."],
  ["A phased roadmap", "From first discovery to full rollout, with exit criteria for each phase."],
  ["A document to share", "A formatted proposal you can download, print or send to a client or team."],
];

export default function Home() {
  const s = useStore();
  const has = Object.keys(s.profile).length > 0;
  const [sector, setSector] = useState("all");
  const shown = EXAMPLES.filter((e) => sector === "all" || (e.industry ?? "general") === sector);
  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">Virtual AI solutions architect</p>
        <h1>Design the right AI solution before you build the wrong one.</h1>
        <p className="lead">
          Answer {STEPS - 1} questions the way you would in a first meeting with an experienced architect. You get a recommended design, a diagram, a cost
          estimate, the risks to watch, a roadmap and a proposal you can share. Switch between plain English and technical depth at any time.
        </p>
        <div className="hero-actions">
          <button className="btn primary big" onClick={() => store.start()}>Start the interview</button>
          {has && <button className="btn big" onClick={() => store.finish()}>Open my last plan</button>}
        </div>
        <AiIntake />
        <p className="fine">Takes about five minutes. Runs entirely in your browser: nothing you type is sent anywhere.</p>
      </section>

      <Welcome />

      <section>
        <h2 className="h">Or see an example first</h2>
        <div className="chips" role="group" aria-label="Filter examples by sector">
          {[{ id: "all", label: "All sectors" }, ...INDUSTRIES.map((i) => ({ id: i.id, label: i.id === "general" ? "Cross-sector" : i.label.split(" and ")[0] }))].map((c) => (
            <button key={c.id} className={"chip-btn" + (sector === c.id ? " on" : "")} aria-pressed={sector === c.id} onClick={() => setSector(c.id)}>{c.label}</button>
          ))}
        </div>
        <div className="examples">
          {shown.map((e) => (
            <button key={e.id} className="example" onClick={() => store.showExample(e.profile)}>
              <strong>{e.label}</strong>
              <span>{e.blurb}</span>
              <em>See the plan</em>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="h">What you get</h2>
        <ul className="gets">
          {GETS.map(([t, x]) => <li key={t}><strong>{t}</strong><span>{x}</span></li>)}
        </ul>
      </section>

      <InstallCard />

      <section className="honest card">
        <h2 className="h">How this works, honestly</h2>
        <p>
          This is a rule-based architect, not a chatbot. It encodes widely used practice for choosing and designing AI systems: a catalogue of solution
          patterns, a parts library, scoring rules, cost formulas and a risk register. That makes it fast, private, free to run and fully predictable. It does not
          know your organisation, so treat its output as a strong, structured starting point and validate the estimates with your suppliers. It is not legal advice.
        </p>
      </section>
    </div>
  );
}
