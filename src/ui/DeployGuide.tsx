import { useMemo, useState } from "react";
import { adviseDeployment } from "../engine/deploy";
import { buildPlan } from "../engine/plan";
import { HANDOVER_CHECKLIST, METHODS, PLATFORMS } from "../kb/deploy";
import type { Profile } from "../kb/types";
import { store, useStore } from "../store";
import Caution from "./Caution";
import { RouteCard } from "./DeployView";

type Opt = { id: string; label: string; p: Partial<Profile> };
const KIND: Opt[] = [
  { id: "app", label: "A web app or tool with a back end", p: { goals: ["qa"], users: "staff", volume: "small" } },
  { id: "site", label: "A public website or customer-facing app", p: { goals: ["qa"], users: "customers", volume: "small" } },
  { id: "auto", label: "An automation that connects my tools", p: { goals: ["automate"], integration: "actions", users: "staff", volume: "small" } },
  { id: "heavy", label: "Heavy AI work (models, images, audio, lots of volume)", p: { goals: ["predict"], users: "staff", volume: "large" } },
];
const DATA: Opt[] = [
  { id: "public", label: "Public or harmless", p: { sensitivity: "public" } },
  { id: "internal", label: "Internal business data", p: { sensitivity: "internal" } },
  { id: "personal", label: "Personal data", p: { sensitivity: "personal" } },
  { id: "regulated", label: "Regulated, secret or very sensitive", p: { sensitivity: "regulated" } },
];
const WHERE: Opt[] = [
  { id: "any", label: "Anywhere is fine", p: { hosting: "any" } },
  { id: "private", label: "Must be in our own cloud account", p: { hosting: "private" } },
  { id: "onprem", label: "Must stay on our own hardware", p: { hosting: "onprem" } },
];
const TEAM: Opt[] = [
  { id: "none", label: "No developers", p: { team: "none" } },
  { id: "devs", label: "We have developers", p: { team: "devs" } },
];

const STUCK: [string, string][] = [
  ["I can't transfer the repository to the company's GitHub.", "Company rules often block transfers, or an organisation owner must accept. Use \"New repository, history copied across\" below: the company creates an empty repository and you push a full mirror to it."],
  ["Everything broke after I transferred it.", "Secrets, environment variables, integrations and the deploy platform's git link are the usual losses. Re-create them in the new place and re-connect the platform to the new repository."],
  ["I deployed on Render and now can't move it to the company's workspace.", "Render services cannot be transferred between workspaces. Create the company workspace first and redeploy there; keep render.yaml in the repository so it is quick."],
  ["I deployed on Vercel's free plan for a client.", "The free plan is for personal, non-commercial use. Move to a paid team plan, then use Settings > Transfer Project to the company's team."],
  ["My n8n workflows lost their logins after moving.", "Workflows export as files but credentials must be re-created on the new system. Set and back up the encryption key yourself, and keep a different key per environment."],
  ["Webhooks or callbacks don't arrive behind a proxy.", "Tell the app its public web address (for n8n, the webhook URL setting) and make sure the proxy passes the right headers."],
  ["Nobody at the company can run it after I leave.", "Hand over a short runbook (deploy, roll back, restart, who to call), do a two-week period where they deploy and you only watch, and write down the date your support ends."],
];

function Chips({ label, opts, v, on }: { label: string; opts: Opt[]; v: string; on: (id: string) => void }) {
  return (
    <fieldset className="quick-q">
      <legend>{label}</legend>
      <div className="chips">{opts.map((o) => <button key={o.id} type="button" aria-pressed={v === o.id} className={"chip-btn" + (v === o.id ? " on" : "")} onClick={() => on(o.id)}>{o.label}</button>)}</div>
    </fieldset>
  );
}

/** A stand-alone quick answer to "where do I put this?". No plan needed. */
export default function DeployGuide() {
  const mode = useStore().mode;
  const [kind, setKind] = useState("app");
  const [data, setData] = useState("internal");
  const [where, setWhere] = useState("any");
  const [team, setTeam] = useState("devs");
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("transfer");
  const advice = useMemo(() => {
    const pick = (a: Opt[], id: string) => a.find((x) => x.id === id)?.p ?? {};
    return adviseDeployment(buildPlan({ ...pick(KIND, kind), ...pick(DATA, data), ...pick(WHERE, where), ...pick(TEAM, team) }));
  }, [kind, data, where, team]);
  const m = METHODS.find((x) => x.id === method) ?? METHODS[0];
  return (
    <div className="stack">
      <header>
        <p className="eyebrow">Deploy</p>
        <h1>Where do I put this?</h1>
        <p className="lead-sm">Stuck on how to deploy an AI solution or hand it to a team or client? Answer four quick questions for a suggestion, then use the handover steps and the fixes for common problems. No plan needed.</p>
      </header>
      <Caution area="deploy" mode={mode} dated />
      <section className="card">
        <Chips label="What are you deploying?" opts={KIND} v={kind} on={setKind} />
        <Chips label="How sensitive is the data?" opts={DATA} v={data} on={setData} />
        <Chips label="Where must it run?" opts={WHERE} v={where} on={setWhere} />
        <Chips label="Who will look after it?" opts={TEAM} v={team} on={setTeam} />
      </section>
      <p className="lead-sm">{advice.shape[mode]}</p>
      {advice.restricted && <p className="note"><strong>Your answers restrict where this can run.</strong> Check with your security and legal people before using a shared hosting service.</p>}
      <RouteCard r={advice.primary} mode={mode} primary />
      {advice.alternatives.length > 0 && <h2 className="h">Other options</h2>}
      {advice.alternatives.map((r) => <RouteCard key={r.platform.id} r={r} mode={mode} />)}

      <section className="card">
        <h2 className="h">Moving it to a team's or client's GitHub</h2>
        <div className="chips" role="tablist" aria-label="Handover method">
          {METHODS.map((x) => <button key={x.id} role="tab" aria-selected={method === x.id} className={"chip-btn" + (method === x.id ? " on" : "")} onClick={() => setMethod(x.id)}>{x.name}</button>)}
        </div>
        <p><strong>Use it when.</strong> {m.when[mode]}</p>
        <p><strong>Re-check afterwards.</strong> {m.loses[mode]}</p>
        <ol>{m.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </section>

      <section className="card">
        <h2 className="h">Stuck on something specific?</h2>
        {STUCK.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>

      <section className="card">
        <h2 className="h">Before you call it handed over</h2>
        <ul>{HANDOVER_CHECKLIST.map((g) => <li key={g.title}><strong>{g.title}.</strong> {g.items.map((i) => i[mode]).join(" ")}</li>)}</ul>
        <p className="fine">All {PLATFORMS.length} platforms are compared in full on the Deploy tab of any plan.</p>
        <div className="toolbar"><button className="btn" onClick={() => store.start()}>Start a plan for the full picture</button></div>
      </section>
    </div>
  );
}
