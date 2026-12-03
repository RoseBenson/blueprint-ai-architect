import { ARCHETYPES, type Archetype } from "../kb/archetypes";
import { COMPONENTS } from "../kb/components";
import { industryById } from "../kb/industries";
import { LEVEL_ORDER, RISKS } from "../kb/risks";
import { d, type Component, type CostAssumptions, type CostResult, type Decision, type Dual, type Level, type Phase, type Profile, type Risk } from "../kb/types";
import { normalizeProfile } from "../kb/questions";
import { chooseTier, computeCost, defaultAssumptions, effortWeeks, type Tier } from "./cost";

export interface Flag { level: Level; title: string; text: Dual }
export interface Plan {
  profile: Profile;
  scores: { id: string; name: string; score: number }[];
  archetypes: Archetype[];
  later: Archetype[];
  llm: boolean;
  components: Component[];
  decisions: Decision[];
  flags: Flag[];
  risks: Risk[];
  roadmap: Phase[];
  assumptions: CostAssumptions;
  cost: CostResult;
  tier: Tier;
  complexity: Level;
}

const atLeast = (v: string, floor: string, order: string[]) => order.indexOf(v) >= order.indexOf(floor);
const VOL = ["tiny", "small", "medium", "large", "huge"];

/** Scores each pattern against the goals and picks a main one, plus up to two supporting ones. */
export function pickArchetypes(p: Profile): { chosen: Archetype[]; later: Archetype[]; scores: Plan["scores"] } {
  const scored = ARCHETYPES.map((a) => {
    const base = p.goals.reduce((s, g) => s + (a.weights[g] ?? 0), 0);
    return { a, base, score: base > 0 ? base + a.boost(p) : 0 };
  });
  const eligible = scored.filter((x) => x.score > 0).sort((x, y) => y.score - x.score);
  const scores = scored.map((x) => ({ id: x.a.id, name: x.a.name, score: Math.round(x.score * 10) / 10 })).sort((x, y) => y.score - x.score);
  if (!eligible.length) return { chosen: [ARCHETYPES[0]], later: [], scores };
  const primary = eligible[0];
  // a pattern joins the design when the person explicitly chose its headline goal
  const explicit = (a: Archetype) => p.goals.some((g) => a.weights[g] === 3);
  const supporting = eligible.slice(1).filter((x) => explicit(x.a)).slice(0, 2);
  const chosen = [primary.a, ...supporting.map((x) => x.a)];
  const later = eligible.slice(1).filter((x) => !chosen.includes(x.a)).slice(0, 3).map((x) => x.a);
  return { chosen, later, scores };
}

/** Parts that almost every design needs, adjusted for the answers. */
function commonComponents(p: Profile, llm: boolean): string[] {
  const ids = ["users", "api-gateway", "observability", "eval"];
  const people = p.users !== "systems";
  if (llm && people) ids.push("feedback");
  if (llm && (p.users !== "staff" || p.stakes !== "low" || p.integration === "actions")) ids.push("guardrails");
  if (llm && atLeast(p.volume, "medium", VOL)) ids.push("router", "llm-small", "llm");
  if (llm && atLeast(p.volume, "large", VOL) && p.freshness !== "live") ids.push("cache");
  if (["personal", "regulated", "secret"].includes(p.sensitivity)) ids.push("pii");
  if (p.sensitivity === "regulated" || p.sensitivity === "secret" || p.stakes === "high" || p.integration === "actions") ids.push("audit");
  if (people && p.sensitivity !== "public") ids.push("identity");
  if (p.oversight !== "none" && p.stakes !== "low") ids.push("ui-review");
  return ids;
}

export function pickComponents(p: Profile, archs: Archetype[]): Component[] {
  const llm = archs.some((a) => a.llm);
  const ids = new Set<string>([...commonComponents(p, llm), ...archs.flatMap((a) => a.components(p))]);
  for (const x of industryById(p.industry).parts) ids.add(x);
  if (p.users === "systems") { ids.delete("ui-chat"); ids.delete("ui-embed"); }
  // the agent engine does the orchestrator's job, so showing both would only add clutter
  if (ids.has("agent-runtime")) ids.delete("orchestrator");
  return COMPONENTS.filter((c) => ids.has(c.id));
}

export function decide(p: Profile, archs: Archetype[], ids: Set<string>, tier: Tier): Decision[] {
  const out: Decision[] = [];
  const llm = archs.some((a) => a.llm);
  const primary = archs[0];

  // where it runs
  const deployment = p.hosting === "onprem" || p.sensitivity === "secret" ? "Self-hosted" : p.hosting === "private" || p.sensitivity === "regulated" ? "Private cloud endpoints" : "Managed cloud service";
  out.push({
    id: "deployment", title: "Where it runs", choice: deployment,
    why: deployment === "Self-hosted"
      ? d("Your data must not leave your own walls, so the AI model has to run on hardware you control. That costs more and takes more effort, but it is the only way to meet that rule.", "Confidentiality or on-premises constraints rule out external APIs. Run open-weights models on controlled GPUs, and budget for serving, patching and capacity engineering.")
      : deployment === "Private cloud endpoints"
        ? d("A private, contract-protected connection to a cloud AI service keeps your data inside your own cloud boundary without running the models yourself.", "Use cloud-provider private endpoints within your own tenancy, with no-training and data-residency terms, and no public internet path for data.")
        : d("A standard managed AI service is the quickest and cheapest start. Check the supplier's terms on how they use your data.", "Hosted model APIs with zero-retention or no-training terms, called over TLS from your backend. Revisit if sensitivity increases."),
    alternative: d("Switching later is possible if the model sits behind a single layer in your code.", "Keep a provider abstraction so you can move between hosted, private and self-hosted without rewriting the application."),
  });

  // the model
  if (llm) {
    const label = { small: "A small, fast model", mid: "A mid-sized model", frontier: "A top-tier model" }[tier];
    out.push({
      id: "model", title: "Which kind of language model", choice: label + (ids.has("router") ? ", with a model chooser" : ""),
      why: tier === "frontier"
        ? d("Mistakes here are costly or the task needs careful multi-step reasoning, so paying for the strongest model is justified.", "High error cost or complex tool-use reasoning justifies the strongest tier; use cheaper models for sub-steps where evals show no loss.")
        : tier === "small"
          ? d("The task is narrow or needs to be very fast, and a small model is cheaper and quicker.", "Narrow task or strict latency/volume; small models match larger ones on well-defined jobs and cut cost and latency sharply.")
          : d("A mid-sized model is the sensible default: good enough for most tasks without the highest price.", "Mid tier is the best quality-per-cost default; escalate selectively based on measured failures."),
      alternative: d("Test two sizes on your own examples. If the cheaper one scores as well, use it.", "Run your golden set against adjacent tiers and choose the cheapest that passes your quality bar."),
    });
  }

  // knowledge strategy
  if (archs.some((a) => a.id === "rag" || a.id === "bi" || a.id === "codeassist")) {
    out.push({
      id: "knowledge", title: "How the AI learns your information", choice: p.freshness === "static" && p.dataSize === "small" ? "Search plus a clear prompt (no training)" : "Retrieval over your sources (no training)",
      why: d("The AI looks things up at the moment of asking, so answers stay current, can cite their sources and respect permissions. Retraining a model on your documents is slower, costlier and hides where answers came from.", "Retrieval beats fine-tuning for facts: it is updatable, attributable, access-controllable and cheaper. Fine-tune only for style, format or latency once evals show a gap that retrieval cannot close."),
      alternative: d("Revisit training the model only if answers have the wrong style or format after the basics work.", "Consider fine-tuning or distillation later for tone, structured output, or to move work to a smaller model."),
    });
  }

  // autonomy
  if (archs.some((a) => a.id === "agent") || p.integration === "actions") {
    const level = p.oversight === "always" || p.stakes === "high" ? "Suggests, a person approves" : p.oversight === "sampled" ? "Acts on low-risk items, asks on the rest" : "Acts alone within strict limits";
    out.push({
      id: "autonomy", title: "How much freedom it gets", choice: level,
      why: d("The more it can change on its own, the more a mistake costs. Start with less freedom and widen it as the evidence builds.", "Autonomy should track measured reliability and the cost of error; ratchet from propose, to approve, to bounded auto-execute."),
      alternative: d("Begin in 'draft only' mode for the first few weeks regardless.", "Run in shadow or propose-only mode first and compare to human decisions before enabling side effects."),
    });
  }

  // build or buy
  const bb = p.team === "none" || p.budget === "low" ? "Buy or use a partner" : p.team === "ml" && p.budget !== "low" ? "Build the core, buy the commodity parts" : "Assemble from managed services";
  out.push({
    id: "buildbuy", title: "Build, buy or assemble", choice: bb,
    why: bb === "Buy or use a partner"
      ? d("Without a technical team or budget, a ready-made product or an experienced partner will get you there faster and with less risk.", "Limited capacity or funding favours a packaged product or an integrator; keep ownership of data, evaluation and success criteria.")
      : bb === "Assemble from managed services"
        ? d("Use managed building blocks and write only the glue that is specific to you. This is the best balance for a software team new to AI.", "Compose managed models, vector search and queues behind your own thin orchestration; custom code only where it differentiates.")
        : d("You have the people to build what is special to you. Still buy anything that is a commodity.", "Custom orchestration, evaluation and domain models where they differentiate; managed services for storage, search and serving."),
    alternative: d("Whatever you choose, keep your own test set and data: they make any later switch safe.", "Retain the golden set, prompts and data pipelines as portable assets that reduce switching cost."),
  });

  // evaluation and release
  out.push({
    id: "eval", title: "How you will know it works", choice: p.stakes === "high" ? "Formal test set, human review and staged release" : "A test set of real examples, checked on every change",
    why: d(`Pick 50 to 200 real examples now, with the answers a good person would give. Re-run them whenever anything changes. ${p.stakes === "high" ? "Because the stakes are high, add expert review and release to a small group first." : ""}`, `Golden dataset of 50 to 200 representative cases, automated graders calibrated against human labels, CI regression gates. ${p.stakes === "high" ? "Add expert adjudication, shadow mode and canary release." : ""}`),
    alternative: d("Without this, every change is a gamble.", "Absent evals, model or prompt changes are unverifiable."),
  });

  // scope of the first release
  if (primary) {
    out.push({
      id: "mvp", title: "What to build first", choice: p.timeline === "weeks" ? "One narrow use case, end to end" : "A pilot for one team and one use case",
      why: d("Choose one task, one group of users and a clear measure of success. A small version that works beats a big one that is late.", "Constrain scope to a single workflow with an explicit metric; defer secondary patterns and integrations to later phases."),
      alternative: d("Add the other goals one at a time, each with its own measure.", "Sequence additional capabilities behind the same platform components, each with its own eval slice."),
    });
  }
  return out;
}

/** Combinations of answers that deserve a second look. */
export function findFlags(p: Profile, archs: Archetype[], weeks: number): Flag[] {
  const f: Flag[] = [];
  const ids = new Set(archs.map((a) => a.id));
  const llm = archs.some((a) => a.llm);
  if (p.stakes === "high" && p.oversight === "none") f.push({ level: "high", title: "High stakes with no human checking", text: d("A wrong result could cause real harm and nobody would catch it. Add at least spot checks, and keep a person responsible for consequential decisions.", "High error cost with no oversight is a design smell. Add human review for consequential outputs, or restrict scope to cases the system can verify itself.") });
  if (p.sensitivity === "secret" && p.hosting === "any") f.push({ level: "high", title: "Confidential data, but any cloud allowed", text: d("These two answers disagree. For highly confidential data, plan for it to run only where you control it.", "Classified or highly confidential data is inconsistent with unrestricted hosting. The plan assumes self-hosting; confirm with security.") });
  if (p.latency === "instant" && ids.has("agent")) f.push({ level: "medium", title: "Instant answers and multi-step actions", text: d("Tasks that involve several steps cannot also be instant. Show progress, or reply quickly and finish the work in the background.", "Multi-step agent loops cannot meet a 2-second budget. Acknowledge immediately, stream status, and complete asynchronously.") });
  if (p.hosting === "onprem" && llm) f.push({ level: "medium", title: "Running the AI on your own hardware", text: d("Models you can run yourself are usually a step behind the best hosted ones, and you take on the running costs. Test whether the quality is good enough for your task early.", "Open-weights models trail frontier hosted models on hard reasoning; validate quality on your golden set before committing, and budget for GPUs and serving expertise.") });
  if (p.budget === "low" && ["voice", "vision", "agent"].some((x) => ids.has(x))) f.push({ level: "medium", title: "Ambitious goal on a tight budget", text: d("This type of project is among the costlier ones. Prove a very narrow slice first before committing more.", "Voice, vision and agent systems carry high build and run cost; time-box a narrow proof of concept with explicit exit criteria.") });
  if (p.timeline === "weeks" && weeks > 16) f.push({ level: "medium", title: "Tight timeline for a big scope", text: d(`The full design is roughly ${weeks} person-weeks. In a few weeks you can realistically deliver a narrow first version, not all of it.`, `Estimated ${weeks} person-weeks for the full scope. A weeks-long timeline implies a thin vertical slice with manual fallbacks.`) });
  if (p.freshness === "live" && ids.has("rag")) f.push({ level: "medium", title: "Up-to-the-minute knowledge", text: d("Keeping search results truly live is harder than overnight updates. Check whether minutes of delay are really a problem.", "Near-real-time indexing needs change-data-capture and incremental updates; confirm the freshness SLA is a hard requirement.") });
  if ((p.volume === "huge" || p.volume === "large") && llm) f.push({ level: "medium", title: "Very high volume", text: d("At this scale cost matters from day one. Plan for small models, caching and careful tracking of spend.", "At high request rates, unit economics dominate: route to small models, cache aggressively and track cost per request.") });
  if (p.team === "none" && ids.has("ml")) f.push({ level: "medium", title: "Prediction models need specialists", text: d("Building a good forecasting model takes data skills. A partner or a packaged forecasting product is likely the better route.", "Without data science capacity, prefer AutoML or packaged forecasting products and external expertise.") });
  if (p.integration === "actions" && p.oversight === "none") f.push({ level: "high", title: "It can change things, with nobody approving", text: d("Mistakes would take effect immediately. Start with 'suggest only', then allow small safe actions.", "Unsupervised write access couples model error to side effects. Use staged autonomy with limits and a kill switch.") });
  if (p.languages === "many" && llm) f.push({ level: "medium", title: "Many languages", text: d("Quality is rarely equal across languages. Decide which ones you truly support and test each.", "Multilingual coverage is uneven; define supported languages and evaluate each with native reviewers.") });
  return f.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

export function assessRisks(p: Profile, archs: Archetype[]): Risk[] {
  const a = new Set(archs.map((x) => x.id));
  const llm = archs.some((x) => x.llm);
  const out: Risk[] = [];
  for (const r of RISKS) {
    const level = r.rule(p, a, llm);
    if (level) out.push({ id: r.id, title: r.title, level, why: r.why, fix: r.fix });
  }
  return out.sort((x, y) => LEVEL_ORDER[x.level] - LEVEL_ORDER[y.level]);
}

/** Phases with plain steps. Length is scaled by the timeline and by how much help the team has. */
export function buildRoadmap(p: Profile, archs: Archetype[]): Phase[] {
  const base = { weeks: [1, 2, 3, 3, 2], quarter: [2, 4, 6, 6, 4], year: [3, 6, 10, 10, 8] }[p.timeline as "weeks" | "quarter" | "year"] ?? [2, 4, 6, 6, 4];
  const k = p.team === "none" ? 1.3 : 1;
  const w = base.map((x) => Math.max(1, Math.round(x * k)));
  const primary = archs[0];
  const ids = new Set(archs.map((a) => a.id));
  const rag = ids.has("rag") || ids.has("bi") || ids.has("codeassist");
  const regulated = p.sensitivity === "regulated" || p.sensitivity === "secret" || p.stakes === "high";
  return [
    {
      name: "Discover", weeks: w[0],
      goal: d("Agree exactly what problem you are solving and how you will know it worked.", "Define the use case, users, success metrics and constraints; confirm feasibility on real data."),
      steps: [
        d("Pick one use case and one group of users to start with.", "Select a single workflow and a pilot cohort; write the problem statement and non-goals."),
        d("Write down the success measure, for example time saved or accuracy.", "Define target metrics and a quality bar with an owner for each."),
        d("Collect 50 to 200 real examples and the answers a good person would give.", "Assemble the golden evaluation set from real, representative cases."),
        d(rag ? "Find where the information lives and who owns it. Look at the messy reality." : "Check the data you have is enough and who owns it.", rag ? "Inventory sources, formats, volumes, owners and access controls; sample for quality." : "Profile available data for coverage, quality, labels and leakage risk."),
        ...(regulated ? [d("Bring in legal, security and compliance people now, not at the end.", "Run privacy, security and regulatory review early; document intended use and risk classification.")] : []),
      ],
      exit: d("Everyone agrees on the use case, the measure of success and the test examples.", "Signed-off scope, metric targets and golden set; feasibility risks identified."),
    },
    {
      name: "Prove it", weeks: w[1],
      goal: d("Show on a small scale that the idea works well enough to be worth building properly.", "Build a thin end-to-end prototype and score it against the golden set."),
      steps: [
        d("Build the simplest version that does the job from end to end.", "Implement the minimal pipeline using managed services and defaults."),
        d("Score it against your test examples and look at the failures with real users.", "Run evals; categorise failure modes into retrieval, reasoning, data and UX."),
        d(primary.llm ? "Compare two model sizes and pick the cheaper one that is good enough." : "Compare against a simple baseline to show the model adds value.", primary.llm ? "Benchmark adjacent model tiers on the golden set; record cost and latency per request." : "Establish naive and heuristic baselines; require measurable lift."),
        d("Estimate real running costs from what you measured.", "Replace assumptions in the cost model with measured token counts and latency."),
      ],
      exit: d("It beats the current way of working on your test examples, at a cost you can afford.", "Meets the quality bar on the golden set within cost and latency targets."),
    },
    {
      name: "Pilot", weeks: w[2],
      goal: d("Put it in front of a small group of real users and learn from real use.", "Release to a limited cohort with monitoring, feedback capture and human fallbacks."),
      steps: [
        d("Connect it to the real systems and the real sign-in.", "Integrate production data sources, identity and permissions."),
        d("Add safety checks, and a person approving anything risky.", "Implement guardrails, approval gates, and audit logging proportional to risk."),
        d("Switch on monitoring, cost tracking and a way for users to flag bad results.", "Deploy tracing, dashboards, alerts and a structured feedback channel."),
        d("Train the pilot group and meet weekly to review what went wrong.", "Onboard cohort; weekly triage promoting failures into the evaluation set."),
        ...(ids.has("agent") || p.integration === "actions" ? [d("Run it in 'suggest only' mode first and compare with what people actually did.", "Shadow mode: record proposed actions and compare against human decisions before enabling side effects.")] : []),
      ],
      exit: d("The pilot group uses it by choice and the measured results hold up.", "Adoption and quality metrics hold over several weeks on live traffic; no unresolved severe issues."),
    },
    {
      name: "Harden", weeks: w[3],
      goal: d("Make it reliable, secure and cheap enough to roll out widely.", "Close security, reliability and cost gaps ahead of general availability."),
      steps: [
        d("Test it deliberately for misuse, leaks and odd inputs.", "Red-team for prompt injection, data exfiltration, abuse and permission bypass."),
        d("Decide what happens when the AI service is down or slow.", "Add timeouts, retries, fallbacks and graceful degradation; load-test to expected peak."),
        d("Tune cost: cache repeats, use smaller models where they are good enough.", "Introduce caching, routing and context trimming guided by cost telemetry."),
        d("Write the runbook and name the people who own it.", "Document operations, on-call, rollback and ownership; complete compliance sign-off."),
      ],
      exit: d("Security and compliance have signed off and the team can run it without you.", "Passes security review and load tests; operations ownership and rollback tested."),
    },
    {
      name: "Scale and improve", weeks: w[4],
      goal: d("Roll out to everyone and keep getting better.", "General availability and a continuous improvement loop."),
      steps: [
        d("Roll out in stages, watching the numbers at each step.", "Staged rollout with automated quality and cost gates."),
        d("Review quality and costs monthly and re-run your test examples.", "Scheduled evaluation, drift review and pricing or model re-benchmarking."),
        d("Add the next use case, using the same foundation.", "Reuse platform components for the next workflow; extend the golden set per use case."),
      ],
      exit: d("It is part of everyday work and improving on a regular rhythm.", "Stable SLOs with a standing improvement cadence."),
    },
  ];
}

/** Everything the screens need, computed from the answers in one pass. */
export function buildPlan(input: Partial<Profile> | Profile, overrides?: Partial<CostAssumptions>): Plan {
  const profile = normalizeProfile(input);
  const { chosen, later, scores } = pickArchetypes(profile);
  const components = pickComponents(profile, chosen);
  const ids = new Set(components.map((c) => c.id));
  const tier = chooseTier(profile, chosen);
  const assumptions = { ...defaultAssumptions(profile, chosen), ...overrides };
  const cost = computeCost(profile, chosen, assumptions, ids, tier);
  const weeks = effortWeeks(profile, chosen);
  const complexity: Level = weeks >= 28 ? "high" : weeks >= 14 ? "medium" : "low";
  return {
    profile, scores, archetypes: chosen, later, llm: chosen.some((a) => a.llm), components,
    decisions: decide(profile, chosen, ids, tier),
    flags: findFlags(profile, chosen, weeks),
    risks: assessRisks(profile, chosen),
    roadmap: buildRoadmap(profile, chosen),
    assumptions, cost, tier, complexity,
  };
}
