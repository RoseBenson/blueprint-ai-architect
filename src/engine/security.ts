import { d, type Dual, type Level } from "../kb/types";
import type { Plan } from "./plan";

export interface Threat { id: string; code?: string; title: string; level: Level; why: Dual; fix: Dual; parts: string[] }
export interface StrideRow { element: string; kind: "Spoofing" | "Tampering" | "Repudiation" | "Information disclosure" | "Denial of service" | "Elevation of privilege"; threat: Dual; fix: Dual; level: Level }
/** The edition of the OWASP list whose codes are used below. A newer edition exists and renumbers the list, so codes must not be mixed. */
export const OWASP_EDITION = "OWASP Top 10 for LLM Applications, 2025 edition. A 2026 edition was published in August 2026 with the same ten risks in a different order, and System prompt leakage renamed Hidden Context Exposure.";
export interface ThreatModel { owasp: Threat[]; stride: StrideRow[]; notes: Dual[] }

interface Ctx { plan: Plan; ids: Set<string>; llm: boolean; people: boolean; actions: boolean; retrieval: boolean; exposed: boolean; agent: boolean; sensitive: boolean; high: boolean }
const bump = (l: Level, up: boolean): Level => (up ? "high" : l);

const OWASP: { id: string; code: string; title: string; when: (c: Ctx) => Level | null; why: Dual; fix: Dual; parts: string[] }[] = [
  { id: "llm01", code: "LLM01", title: "Prompt injection", parts: ["guardrails", "tools"], when: (c) => (c.llm ? bump("medium", c.actions || c.exposed || c.agent) : null),
    why: d("Text the AI reads, from a user, a document or a web page, can contain instructions that trick it into misbehaving.", "Direct and indirect injection through user input, retrieved documents and tool outputs can override instructions."),
    fix: d("Treat everything the AI reads as untrusted, limit what it can do, and ask a person before risky actions.", "Separate instructions from data, least-privilege tools, output validation, allow-lists, approval gates and regular red-teaming.") },
  { id: "llm02", code: "LLM02", title: "Sensitive information disclosure", parts: ["pii", "identity"], when: (c) => (c.llm && c.sensitive ? bump("medium", c.high || c.plan.profile.sensitivity !== "personal") : c.llm ? "low" : null),
    why: d("The AI may reveal personal or confidential details in an answer, or send them to places they should not go.", "Leakage of PII or secrets through outputs, logs, prompts and cross-user retrieval."),
    fix: d("Hide personal details before they reach the model, check what leaves, and keep each person's data separate.", "Redaction before model calls, output filtering, per-user retrieval filters, short retention and tenant isolation.") },
  { id: "llm03", code: "LLM03", title: "Supply chain", parts: ["llm", "mlops"], when: (c) => (c.llm || c.ids.has("ml-model") ? "medium" : null),
    why: d("The models, libraries and services you rely on can be changed, compromised or withdrawn.", "Compromised models, packages, datasets or hosted services; unpinned versions and unverified artefacts."),
    fix: d("Choose suppliers carefully, pin versions and keep a way to switch.", "Pin and verify artefacts, scan dependencies, record model provenance (SBOM or model cards) and keep a tested fallback.") },
  { id: "llm04", code: "LLM04", title: "Data and model poisoning", parts: ["ingest", "eval"], when: (c) => (c.retrieval || c.ids.has("ml-model") || c.ids.has("feedback") ? bump("medium", c.plan.profile.knowledge.includes("web") || c.plan.profile.knowledge.includes("tickets")) : null),
    why: d("Bad or malicious content added to your documents, feedback or training data can quietly change what the AI says or does.", "Poisoned knowledge sources, feedback loops or training data bias or backdoor system behaviour."),
    fix: d("Control who can add content, check new content and keep a test set that would reveal drift.", "Authenticate and review ingestion sources, quarantine untrusted content, gate feedback into training, and monitor with a golden set.") },
  { id: "llm05", code: "LLM05", title: "Improper output handling", parts: ["guardrails"], when: (c) => (c.llm ? bump("medium", c.actions || c.ids.has("sql-engine")) : null),
    why: d("If other software trusts what the AI writes, a bad answer can become a bad action, such as a harmful database query.", "Unvalidated model output flowing into SQL, shells, HTML or APIs enables injection and downstream compromise."),
    fix: d("Check everything the AI produces before another system acts on it.", "Treat output as untrusted input: validate against schemas, parameterise queries, encode for context and sandbox execution.") },
  { id: "llm06", code: "LLM06", title: "Excessive agency", parts: ["tools", "ui-review", "audit"], when: (c) => (c.llm && (c.actions || c.agent) ? bump("medium", c.actions && c.plan.profile.oversight === "none") : null),
    why: d("An AI that can act on its own can do more damage when it is wrong, tricked or misunderstood.", "Over-broad tools, permissions or autonomy let a single faulty output cause real-world side effects."),
    fix: d("Give it the fewest abilities it needs, require approval for anything that cannot be undone and keep an off switch.", "Least-privilege tools, scoped credentials, human approval for irreversible actions, rate and spend limits, and a kill switch.") },
  { id: "llm07", code: "LLM07", title: "System prompt leakage (Hidden Context Exposure in the 2026 edition)", parts: ["guardrails"], when: (c) => (c.llm && c.exposed ? "low" : null),
    why: d("Users may be able to coax the AI into revealing its hidden instructions, which should never contain secrets.", "Extraction of system prompts can expose logic, credentials or policy details."),
    fix: d("Never put secrets or passwords in the instructions, and assume they can be read.", "Keep secrets out of prompts, enforce controls outside the model, and treat the prompt as public.") },
  { id: "llm08", code: "LLM08", title: "Vector and embedding weaknesses", parts: ["vector-db", "identity"], when: (c) => (c.ids.has("vector-db") ? bump("medium", c.sensitive && c.people) : null),
    why: d("The search index can leak documents to people who should not see them, or be fed misleading content.", "Missing access control on embeddings, cross-tenant leakage and poisoned or inverted embeddings."),
    fix: d("Apply each person's permissions in the search itself and test it with different accounts.", "Document-level ACL filters at query time, tenant partitioning, ingestion validation and cross-permission tests.") },
  { id: "llm09", code: "LLM09", title: "Misinformation", parts: ["eval", "guardrails"], when: (c) => (c.llm ? bump("medium", c.plan.profile.stakes === "high") : null),
    why: d("The AI can state wrong things confidently, and people may act on them.", "Hallucinated or unsupported content presented as fact; over-reliance by users."),
    fix: d("Answer from your own sources, show them and say 'I do not know' when the evidence is weak.", "Grounding with citations, abstention thresholds, faithfulness evaluation and clear uncertainty in the UI.") },
  { id: "llm10", code: "LLM10", title: "Unbounded consumption", parts: ["observability", "cache", "router"], when: (c) => (c.llm ? bump("medium", c.exposed && c.plan.profile.volume !== "tiny") : null),
    why: d("Heavy or abusive use, or an AI stuck in a loop, can run up a large bill or take the service down.", "Resource exhaustion, denial of wallet and model extraction through excessive or crafted requests."),
    fix: d("Set limits per user, cap spend and alert on unusual use.", "Rate limits, token and step budgets, spend caps, anomaly alerts, caching and request-size limits.") },
];

const STRIDE: { element: string; kind: StrideRow["kind"]; threat: Dual; fix: Dual; level: (c: Ctx) => Level | null }[] = [
  { element: "Users and sign-in", kind: "Spoofing", level: (c) => (c.people ? bump("medium", c.exposed) : null), threat: d("Someone pretends to be a legitimate user, or a stolen login is used.", "Credential theft, session hijack or weak authentication allows impersonation."), fix: d("Use your company sign-in with a second step, and short-lived sessions.", "SSO with MFA, short-lived tokens, device and anomaly checks.") },
  { element: "Users and sign-in", kind: "Denial of service", level: (c) => (c.exposed ? "medium" : null), threat: d("A flood of requests makes the service unavailable or very costly.", "Request flooding or expensive prompts exhaust capacity and budget."), fix: d("Limit how fast each user can ask, and cap spending.", "Per-user rate limits, request-size caps and spend budgets with alerts.") },
  { element: "AI application logic", kind: "Tampering", level: (c) => (c.llm ? bump("medium", c.actions || c.exposed) : null), threat: d("Crafted input changes what the AI is told to do.", "Prompt injection alters control flow or tool use."), fix: d("Keep instructions separate from data and check outputs.", "Instruction and data separation, output validation and tool allow-lists.") },
  { element: "AI application logic", kind: "Elevation of privilege", level: (c) => (c.llm && (c.actions || c.agent) ? "high" : null), threat: d("The AI is tricked into using abilities the person asking should not have.", "Confused-deputy: the agent's credentials exceed the requester's privileges."), fix: d("Act with the permissions of the person asking, not a powerful shared account.", "Propagate end-user identity to tools (on-behalf-of tokens); scope credentials per action.") },
  { element: "Model provider", kind: "Information disclosure", level: (c) => (c.llm ? bump("medium", c.sensitive) : null), threat: d("Your data is kept or used by the AI supplier in ways you did not expect.", "Retention, training or logging of prompts at the provider; cross-region processing."), fix: d("Use contracts that forbid training on your data and set where it is processed.", "Zero-retention and no-training terms, regional endpoints, private connectivity, and redaction.") },
  { element: "Model provider", kind: "Denial of service", level: (c) => (c.llm ? "medium" : null), threat: d("The supplier has an outage or limits your use.", "Upstream outage, rate limiting or deprecation interrupts service."), fix: d("Plan a simpler fallback and consider a second supplier.", "Timeouts, retries with backoff, circuit breakers and a secondary model or degraded mode.") },
  { element: "Knowledge stores", kind: "Tampering", level: (c) => (c.retrieval ? bump("medium", c.plan.profile.knowledge.includes("web")) : null), threat: d("Someone alters or adds documents so that the AI gives wrong or harmful answers.", "Poisoning of indexed content or write access to source repositories."), fix: d("Limit who can add content and review changes to important sources.", "Source authentication, change review, content hashing and ingestion quarantine.") },
  { element: "Knowledge stores", kind: "Information disclosure", level: (c) => (c.retrieval || c.ids.has("warehouse") ? bump("medium", c.sensitive && c.people) : null), threat: d("Answers reveal documents or data the person should not be able to see.", "Retrieval bypasses source ACLs; over-broad service account reads."), fix: d("Apply the person's permissions in every search, and test with different accounts.", "Query-time ACL filters, row-level security and cross-permission test cases.") },
  { element: "Connectors to your systems", kind: "Tampering", level: (c) => (c.actions ? bump("medium", c.plan.profile.stakes === "high") : null), threat: d("A wrong or manipulated request changes records in your systems.", "Unvalidated tool arguments perform unintended writes."), fix: d("Check each request, use draft mode first and make changes reversible.", "Schema-validated arguments, idempotency keys, approval gates and rollback paths.") },
  { element: "Connectors to your systems", kind: "Repudiation", level: (c) => (c.actions || c.high ? bump("medium", !c.ids.has("audit")) : null), threat: d("Nobody can prove who or what made a change.", "Missing or mutable logs prevent attribution of actions."), fix: d("Record every action with who asked, what the AI did and which version was used.", "Append-only audit with user, model and prompt versions and tool call details.") },
  { element: "Logs and monitoring", kind: "Information disclosure", level: (c) => (c.sensitive ? "medium" : null), threat: d("Personal or confidential text ends up in logs that many people can read.", "Prompts and outputs containing PII persist in observability and error tooling."), fix: d("Hide personal details before logging and limit who can read logs.", "Redact before logging, set retention, restrict access and encrypt at rest.") },
  { element: "Review queue", kind: "Spoofing", level: (c) => (c.ids.has("ui-review") ? "low" : null), threat: d("An unauthorised person approves or rejects items.", "Weak authorisation on approval actions."), fix: d("Only trained reviewers can approve, and every approval is recorded.", "Role-based approval rights and signed approval records.") },
];

export function buildThreatModel(plan: Plan): ThreatModel {
  const ids = new Set(plan.components.map((c) => c.id));
  const p = plan.profile;
  const ctx: Ctx = {
    plan, ids, llm: plan.llm, people: p.users !== "systems", actions: p.integration === "actions",
    retrieval: ids.has("vector-db") || ids.has("search-index"), exposed: p.users === "customers" || p.users === "both",
    agent: plan.archetypes.some((a) => a.id === "agent" || a.id === "research"),
    sensitive: p.sensitivity !== "public" && p.sensitivity !== "internal", high: p.stakes === "high",
  };
  const owasp: Threat[] = [];
  for (const o of OWASP) { const level = o.when(ctx); if (level) owasp.push({ id: o.id, code: o.code, title: o.title, level, why: o.why, fix: o.fix, parts: o.parts.filter((x) => ids.has(x)) }); }
  const order: Record<Level, number> = { high: 0, medium: 1, low: 2 };
  owasp.sort((a, b) => order[a.level] - order[b.level]);
  const stride: StrideRow[] = [];
  for (const s of STRIDE) { const level = s.level(ctx); if (level) stride.push({ element: s.element, kind: s.kind, threat: s.threat, fix: s.fix, level }); }
  stride.sort((a, b) => order[a.level] - order[b.level]);
  const notes: Dual[] = [
    d("This is a starting point drawn from common patterns. A security specialist should review it against your actual design before launch.", "Pattern-based threat model; validate against the implemented design, data flows and trust boundaries."),
    d("Test it for real: ask someone to try to trick it, leak data and run it up.", "Schedule red-teaming covering injection, exfiltration, abuse and denial of wallet before general availability."),
    d("The risk list uses the 2025 edition of the OWASP list for language-model applications. A newer 2026 edition reorders it, so check the current one.", "Codes follow the OWASP Top 10 for LLM Applications 2025. The 2026 edition renumbers the list and renames LLM07; do not mix numberings. The STRIDE table is a general method, not designed for language-model risks, so it is paired here with the OWASP list."),
    ...(ctx.agent || ctx.actions ? [d("Designs where the AI acts on its own should also be reviewed against the OWASP list for agentic applications (2026), which covers goal hijacking, tool misuse and identity and privilege abuse.", "Also review against the OWASP Top 10 for Agentic Applications (2026): ASI01 goal hijack, ASI02 tool misuse, ASI03 identity and privilege abuse, among others.")] : []),
  ];
  return { owasp, stride, notes };
}
