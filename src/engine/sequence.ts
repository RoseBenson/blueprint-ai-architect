import { d, type Dual } from "../kb/types";
import type { Plan } from "./plan";

export interface Participant { id: string; name: string }
export interface Step { from: string; to: string; text: Dual; kind: "call" | "return" | "note" }
export interface Sequence { title: Dual; participants: Participant[]; steps: Step[] }

/** A typical journey of one request through the parts in the plan. Only parts that are present take part. */
export function buildSequence(plan: Plan): Sequence {
  const has = (id: string) => plan.components.some((c) => c.id === id);
  const p = plan.profile;
  const batch = has("workflow-engine") && p.latency === "background";
  const people = p.users !== "systems";
  const ui = has("ui-voice") && p.goals.includes("voice") ? "ui-voice" : has("ui-chat") ? "ui-chat" : has("ui-embed") ? "ui-embed" : null;
  const logic = has("agent-runtime") ? "agent-runtime" : batch ? "workflow-engine" : has("orchestrator") ? "orchestrator" : has("workflow-engine") ? "workflow-engine" : has("ml-model") ? "ml-model" : "api-gateway";
  const find = (id: string): Participant => ({ id, name: plan.components.find((c) => c.id === id)?.name ?? id });
  const retr = has("vector-db") ? "vector-db" : has("search-index") ? "search-index" : null;
  const model = has("router") ? "router" : has("llm") ? "llm" : has("llm-small") ? "llm-small" : has("vision-model") ? "vision-model" : has("ml-model") ? "ml-model" : null;
  const parts: Participant[] = [];
  const add = (id: string | null) => { if (id && !parts.some((x) => x.id === id)) parts.push(id === "user" ? { id, name: people ? "Person" : "Your software" } : find(id)); };
  const steps: Step[] = [];
  const s = (from: string | null, to: string | null, text: Dual, kind: Step["kind"] = "call") => { if (from && to && from !== to) { add(from); add(to); steps.push({ from, to, text, kind }); } };

  add("user");
  if (ui) add(ui);
  add("api-gateway");
  if (has("identity")) add("identity");
  add(logic);

  s("user", ui ?? "api-gateway", batch ? d("A document or item arrives", "An item or event arrives") : people ? d("Asks a question or makes a request", "Submits a request") : d("Sends a request", "Calls the API"));
  if (ui) s(ui, "api-gateway", d("Passes the request on, with who is asking", "Forwards request with credentials"));
  if (has("identity")) { s("api-gateway", "identity", d("Checks who they are and what they may see", "Authenticates and resolves permissions")); s("identity", "api-gateway", d("Confirmed, with their permissions", "Returns identity and entitlements"), "return"); }
  s("api-gateway", logic, d("Hands the request to the application logic", "Routes to the orchestration layer"));
  if (has("pii")) s(logic, "pii", d("Hides personal details", "Redacts PII before model calls"));
  if (has("guardrails")) s(logic, "guardrails", d("Checks the request is safe to answer", "Input guardrail check"));
  if (has("cache")) s(logic, "cache", d("Looks for a recent identical answer", "Cache lookup"));
  if (retr) { s(logic, retr, d("Searches your information, using the person's permissions", "Retrieval with ACL filters")); s(retr, logic, d("Returns the most relevant passages", "Top-k passages with metadata"), "return"); }
  if (has("sql-engine")) { s(logic, "sql-engine", d("Asks the data a safe, approved question", "Generates a constrained query via the semantic layer")); s("sql-engine", logic, d("Returns the numbers", "Result set"), "return"); }
  if (model) { s(logic, model, d(has("ml-model") && model === "ml-model" ? "Sends the details to be scored" : "Sends the question and the evidence to the AI model", model === "ml-model" ? "Feature vector for scoring" : "Prompt with retrieved context")); s(model, logic, d("Returns a draft answer or a score", "Completion or prediction"), "return"); }
  if (has("tools") && p.integration !== "standalone") {
    s(logic, "tools", d(p.integration === "actions" ? "Asks to make a change in your systems" : "Looks things up in your systems", p.integration === "actions" ? "Invokes a write tool with validated arguments" : "Invokes a read tool"));
    s("tools", "enterprise-systems", d("Talks to the real system", "Calls the system of record"));
    s("enterprise-systems", logic, d("Returns the result", "Tool result"), "return");
  }
  if (has("guardrails")) s(logic, "guardrails", d("Checks the answer before it goes out", "Output validation"));
  if (has("ui-review") && p.oversight !== "none") { s(logic, "ui-review", d("Sends it to a person to approve", "Queues for human approval")); s("ui-review", logic, d("Approved or corrected", "Decision and edits"), "return"); }
  if (has("audit")) s(logic, "audit", d("Records what happened", "Append-only audit record"));
  else if (has("observability")) s(logic, "observability", d("Records timing and cost", "Trace and metrics"));
  s(logic, "api-gateway", d("Returns the result", "Response"), "return");
  s("api-gateway", ui ?? "user", d(people ? "Shows the answer, with its sources" : "Sends the result", "Delivers response with citations"), "return");
  if (ui) s(ui, "user", d("Shows the answer", "Renders response"), "return");
  return {
    title: d(batch ? "How one item moves through the system" : "How one request moves through the system", "Request flow"),
    participants: parts, steps,
  };
}

const safe = (s: string) => s.replace(/[;#:]/g, ",").replace(/\n/g, " ");

export function toMermaidSequence(seq: Sequence, mode: "plain" | "tech" = "tech"): string {
  const lines = ["sequenceDiagram"];
  for (const p of seq.participants) lines.push(`  participant ${p.id.replace(/-/g, "_")} as ${safe(p.name)}`);
  for (const st of seq.steps) lines.push(`  ${st.from.replace(/-/g, "_")}${st.kind === "return" ? "-->>" : "->>"}${st.to.replace(/-/g, "_")}: ${safe(st.text[mode])}`);
  return lines.join("\n");
}
