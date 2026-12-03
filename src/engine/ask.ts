import { TOPICS, topicById, type Topic } from "../kb/topics";
import type { Mode } from "../kb/types";
import { money, range } from "./format";
import type { Plan } from "./plan";

export interface Answer {
  kind: "plan" | "topic" | "none";
  title: string;
  text: string;
  /** A line tying the general answer to the person's own project. */
  project?: string;
  /** Related topic ids to offer next. */
  more: string[];
}

const STOP = new Set("a an the is are was be to of and or for in on at it its i we you my our me do does did can could should would will how what why when which who with about this that there any as if so than then them they have has had not no".split(" "));
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, (m, _x, off) => (off > 2 ? "" : m));
export const tokens = (s: string): string[] => s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem);
const norm = (s: string) => " " + s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim() + " ";

/** Scores one topic against a question. Phrase matches count most, then title words, then wording in the answer. */
export function scoreTopic(q: string, qTokens: string[], t: Topic): number {
  const nq = norm(q);
  let s = 0;
  for (const k of t.keywords) {
    const nk = norm(k);
    if (nq.includes(nk)) s += 3 + k.split(" ").length;
  }
  const title = new Set(tokens(t.title));
  for (const w of qTokens) if (title.has(w)) s += 1.5;
  const body = new Set(tokens(t.answer.plain + " " + t.keywords.join(" ")));
  for (const w of qTokens) if (body.has(w)) s += 0.25;
  return s;
}

export function searchTopics(q: string, limit = 3): { topic: Topic; score: number }[] {
  const qt = tokens(q);
  if (!qt.length) return [];
  return TOPICS.map((topic) => ({ topic, score: scoreTopic(q, qt, topic) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Sentences that connect a general topic to the project in hand. */
function projectNote(id: string, plan: Plan, mode: Mode): string | undefined {
  const p = plan.profile;
  const dec = (k: string) => plan.decisions.find((x) => x.id === k);
  switch (id) {
    case "cost-drivers": return `For ${p.name}, the estimate is about ${money(plan.cost.monthlyLikely)} a month (${range(plan.cost.monthlyLow, plan.cost.monthlyHigh)}). Open the Cost tab to change the assumptions.`;
    case "small-vs-large": return plan.llm ? `For ${p.name}, the plan suggests ${dec("model")?.choice.toLowerCase()}. ${dec("model")?.why[mode] ?? ""}` : undefined;
    case "rag-vs-finetune": case "rag": return dec("knowledge") ? `For ${p.name}: ${dec("knowledge")!.choice.toLowerCase()}. ${dec("knowledge")!.why[mode]}` : undefined;
    case "open-vs-hosted": case "data-privacy": return `For ${p.name}, the plan recommends: ${dec("deployment")?.choice.toLowerCase()}. ${dec("deployment")?.why[mode] ?? ""}`;
    case "agent-vs-workflow": case "agents": case "tools-safety": return dec("autonomy") ? `For ${p.name}, autonomy is set to: ${dec("autonomy")!.choice.toLowerCase()}.` : undefined;
    case "human-in-loop": return `You said ${p.oversight === "always" ? "a person approves every result" : p.oversight === "sampled" ? "spot checks will be used" : "no one will check results"}, and the cost of an error is ${p.stakes}. ${plan.flags.find((f) => f.title.startsWith("High stakes")) ? "That combination is flagged in your plan." : ""}`.trim();
    case "compliance": return p.sensitivity === "regulated" || p.stakes === "high" ? `Your answers (${p.sensitivity} data, ${p.stakes} stakes) put ${p.name} in the category that needs early legal and compliance review.` : undefined;
    case "evals": return `For ${p.name}, start with the examples listed in the Discover phase of the roadmap.`;
    default: return undefined;
  }
}

/** Answers from the person's plan when the question is about the plan itself. */
function planAnswer(q: string, plan: Plan, mode: Mode): Answer | null {
  const n = norm(q);
  const has = (...w: string[]) => w.some((x) => n.includes(" " + x));
  const c = plan.cost;
  const p = plan.profile;
  if (has("how much", "cost", "price", "budget", "expensive", "estimate") && has("my", "our", "this", "plan", "project", p.name.toLowerCase().split(" ")[0]))
    return { kind: "plan", title: "What it is likely to cost", text: `About ${money(c.monthlyLikely)} a month to run, probably between ${money(c.monthlyLow)} and ${money(c.monthlyHigh)}, plus roughly ${money(c.buildCost)} to build (${c.buildWeeks} person-weeks). The biggest line is ${[...c.lines].sort((a, b) => b.monthly - a.monthly)[0].label.toLowerCase()}.`, more: ["cost-drivers", "router"] };
  if (has("risk", "danger", "dangerous", "worry", "worried") && has("my", "our", "this", "plan", "project"))
    return { kind: "plan", title: "Your biggest risks", text: plan.risks.slice(0, 3).map((r) => `${r.title}: ${r.fix[mode]}`).join("\n\n"), more: ["guardrails", "human-in-loop"] };
  if (has("how long", "timeline", "schedule", "when", "weeks", "phases", "roadmap") && has("my", "our", "this", "plan", "project", "take", "long"))
    return { kind: "plan", title: "How long it will take", text: `${plan.roadmap.slice(0, 4).map((ph) => `${ph.name}: about ${ph.weeks} weeks`).join(". ")}. That is about ${plan.roadmap.slice(0, 4).reduce((s, ph) => s + ph.weeks, 0)} weeks to a hardened release.`, more: ["adoption", "team-skills"] };
  if ((has("architecture", "components", "diagram", "design", "built from", "made of") || has("what parts")) && has("my", "our", "this", "plan", "project", "it"))
    return { kind: "plan", title: "What the design contains", text: plan.components.filter((x) => x.id !== "users").map((x) => `${x.name}: ${x.desc[mode]}`).join("\n\n"), more: ["rag", "agents"] };
  if (has("what should i", "recommend", "summary", "summarise", "overview", "what do you suggest") && has("do", "build", "use", "recommend", "summary", "overview", "suggest"))
    return { kind: "plan", title: "What I would recommend", text: `${plan.archetypes.map((a) => `${a.name}: ${a.tagline[mode]}`).join("\n\n")}\n\nStart with: ${plan.decisions.find((x) => x.id === "mvp")?.why[mode] ?? ""}`, more: ["when-not-ai", "build-vs-buy"] };
  return null;
}

export function answer(question: string, plan: Plan | null, mode: Mode): Answer {
  const q = question.trim();
  if (!q) return { kind: "none", title: "Ask me anything", text: "Try a question about choosing, building, costing or governing an AI solution.", more: [] };
  if (plan) { const a = planAnswer(q, plan, mode); if (a) return a; }
  const hits = searchTopics(q, 3);
  if (!hits.length || hits[0].score < 3) {
    const near = hits.map((h) => h.topic.id);
    return {
      kind: "none", title: "I am not sure I have that one",
      text: "I am a rule-based architect with a library of about forty topics, not a chatbot, so I can only answer questions that match what I know. Try rephrasing with the key term (for example: RAG, agent, fine-tune, cost, privacy, evaluation), or browse the Library.",
      more: near.length ? near : ["llm", "rag", "cost-drivers"],
    };
  }
  const top = hits[0].topic;
  return { kind: "topic", title: top.title, text: top.answer[mode], project: plan ? projectNote(top.id, plan, mode) : undefined, more: [...new Set([...top.related, ...hits.slice(1).map((h) => h.topic.id)])].filter((id) => id !== top.id && topicById(id)).slice(0, 4) };
}
