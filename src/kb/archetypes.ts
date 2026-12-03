import { d, type Dual, type Profile } from "./types";

export interface Archetype {
  id: string;
  name: string;
  tagline: Dual;
  summary: Dual;
  /** How strongly each goal points at this pattern. */
  weights: Record<string, number>;
  /** Small nudges from the rest of the answers. */
  boost: (p: Profile) => number;
  /** Uses a language model, so token costs apply. */
  llm: boolean;
  tokens: { in: number; out: number; retrieval: number; calls: number };
  /** Dollars per request for engines that are not language models. Placeholders, editable in the cost tab. */
  callCost: number;
  /** Person-weeks to a first production release for a competent team. */
  effortWeeks: number;
  components: (p: Profile) => string[];
  kpis: Dual[];
  eval: Dual;
  pitfalls: Dual[];
}

const has = (p: Profile, k: string) => p.knowledge.includes(k);
const big = (p: Profile) => p.dataSize !== "small";

export const ARCHETYPES: Archetype[] = [
  {
    id: "rag", name: "Knowledge assistant", llm: true, callCost: 0, effortWeeks: 14,
    tokens: { in: 500, out: 350, retrieval: 3200, calls: 1 },
    tagline: d("Answers questions using your own documents, and shows where each answer came from.", "Retrieval-augmented generation over private content, with citations."),
    summary: d(
      "People ask a question in plain language. The system finds the relevant passages in your documents, hands them to the AI, and the AI writes an answer that points back to its sources. This is the safest way to make an AI know about your business, because the knowledge stays in your documents rather than inside the AI.",
      "A retrieval pipeline (hybrid search, optional reranking) feeds grounded context to an LLM that answers with citations. Knowledge lives in the index, so it can be updated, access-controlled and audited without retraining anything."),
    weights: { qa: 3, search: 1, analyse: 0.5, research: 1, coach: 0.5 },
    boost: (p) => (has(p, "docs") ? 1 : 0) + (has(p, "tickets") ? 0.5 : 0),
    components: (p) => ["ui-chat", "orchestrator", "llm", "embed", "vector-db", "ingest", "doc-store", "enterprise-systems", ...(has(p, "docs") || has(p, "tickets") ? ["search-index"] : []), ...(big(p) ? ["reranker"] : [])],
    kpis: [d("Share of answers that people rate helpful", "Answer helpfulness rate from user feedback"), d("Share of answers that cite the right source", "Citation precision and recall against a labelled set"), d("Questions answered without escalation", "Deflection rate with no downstream reopen")],
    eval: d("Collect real questions with the correct source passage, and score both the answer and the cited source every time something changes.", "Golden set of questions with reference passages; measure retrieval recall@k, answer faithfulness and citation accuracy separately, so you know whether failures are retrieval or generation."),
    pitfalls: [d("Poor document parsing quietly ruins everything downstream.", "Bad chunking and table or scan parsing cap quality regardless of the model."), d("Out-of-date documents produce confident wrong answers.", "No freshness or versioning signal in the index leads to stale answers."), d("People can see answers drawn from documents they should not access.", "Missing document-level permission filtering at retrieval time.")],
  },
  {
    id: "docproc", name: "Document processing", llm: true, callCost: 0.01, effortWeeks: 16,
    tokens: { in: 2600, out: 500, retrieval: 0, calls: 1.5 },
    tagline: d("Reads documents and pulls out the details, then routes anything doubtful to a person.", "Structured extraction from documents with confidence-based human review."),
    summary: d(
      "Invoices, contracts, forms and emails arrive in bulk. The system reads each one, pulls out the fields you care about, checks them against rules, and sends anything it is unsure about to a person. Over time the person only sees the hard cases.",
      "A pipeline of OCR or layout analysis, LLM-based extraction into a typed schema, validation rules and confidence scoring. Low-confidence or rule-violating items go to a review queue; corrections become labelled data."),
    weights: { extract: 3, classify: 1, vision: 1 },
    boost: (p) => (has(p, "docs") ? 0.5 : 0) + (has(p, "media") ? 0.5 : 0) + (p.latency === "background" ? 1 : 0),
    components: (p) => ["workflow-engine", "vision-model", "llm", "ui-review", "doc-store", "enterprise-systems", ...(p.integration === "actions" ? ["tools"] : [])],
    kpis: [d("Share processed with no human touch", "Straight-through-processing rate"), d("Accuracy of each extracted field", "Field-level precision and recall on a labelled sample"), d("Time from arrival to finished", "End-to-end turnaround time")],
    eval: d("Label a few hundred real documents by hand, then measure accuracy field by field.", "Per-field accuracy on a stratified labelled set, including worst-case scans and layouts; track the confidence-calibration curve."),
    pitfalls: [d("Unusual layouts and bad scans cause most errors.", "Long-tail layouts and low-quality scans dominate error rates."), d("Teams trust the confidence score without checking it is accurate.", "Uncalibrated confidence undermines the review-routing threshold.")],
  },
  {
    id: "agent", name: "Workflow automation agent", llm: true, callCost: 0, effortWeeks: 22,
    tokens: { in: 3000, out: 800, retrieval: 0, calls: 6 },
    tagline: d("Carries out multi-step tasks by looking things up and acting, within limits you set.", "A tool-using agent executing bounded multi-step workflows."),
    summary: d(
      "Instead of just answering, this AI does a job: it reads a request, looks things up in your systems, makes a decision and takes an action, such as updating a record or drafting and sending a reply. Because it can change things, it works inside strict boundaries, and a person approves anything risky.",
      "An agent loop with narrow, typed tools over your systems of record, a step and cost budget, human approval gates for irreversible actions, and full audit logging. Prefer fixed workflows with LLM decision points; use open-ended planning only where necessary."),
    weights: { automate: 3, code: 0.5 },
    boost: (p) => (p.integration === "actions" ? 1.5 : 0) + (p.integration === "readonly" ? 0.3 : 0),
    components: (p) => ["agent-runtime", "llm", "tools", "enterprise-systems", "audit", ...(p.oversight !== "none" ? ["ui-review"] : [])],
    kpis: [d("Tasks completed correctly without help", "Task success rate under end-to-end evaluation"), d("Cost per completed task", "Tokens and tool calls per successful task"), d("Mistakes that needed undoing", "Rate of incorrect or reverted actions")],
    eval: d("Replay real past cases in a safe copy of your systems and check the end result, not just the wording.", "Scenario-based evaluation in a sandbox with checks on final state and on each tool call; include adversarial and out-of-scope cases."),
    pitfalls: [d("Giving it too much power too early.", "Over-broad tool permissions; autonomy before reliability is measured."), d("Loops that run up costs or repeat actions.", "Unbounded loops and non-idempotent tools causing duplicate side effects."), d("Instructions hidden in emails or web pages can hijack it.", "Prompt injection through untrusted content that the agent reads.")],
  },
  {
    id: "copilot", name: "Writing assistant", llm: true, callCost: 0, effortWeeks: 8,
    tokens: { in: 700, out: 800, retrieval: 0, calls: 1 },
    tagline: d("Drafts, summarises and rewrites, in your voice, for a person to review.", "Generation and summarisation with style and policy constraints."),
    summary: d(
      "A helper that produces first drafts: replies, summaries, reports, descriptions. A person always reads and edits the result. It is the quickest AI project to deliver and the easiest place to learn.",
      "Prompted generation with templates, style guides and optional few-shot examples, validated against policy checks, with the human editor as the final control."),
    weights: { generate: 3, summarise: 1, translate: 0.5 },
    boost: (p) => (p.oversight === "always" ? 1 : 0) + (p.stakes === "low" ? 0.5 : 0),
    components: (p) => ["orchestrator", "llm", p.integration === "standalone" ? "ui-chat" : "ui-embed"],
    kpis: [d("Time saved per task", "Median time-to-finish with versus without assistance"), d("How much of each draft is kept", "Edit distance or acceptance rate of suggestions"), d("Brand or policy slips", "Rate of style or policy violations caught in review")],
    eval: d("Have reviewers score a sample of drafts side by side against what they would have written.", "Pairwise human preference tests plus automated policy and tone checks on a fixed prompt set."),
    pitfalls: [d("Text that sounds right but contains made-up facts.", "Ungrounded generation presenting unsupported claims fluently."), d("Copyright or tone problems in published material.", "Unreviewed output released externally, with IP and brand-voice risk.")],
  },
  {
    id: "classifier", name: "Classification and routing", llm: true, callCost: 0, effortWeeks: 8,
    tokens: { in: 450, out: 30, retrieval: 0, calls: 1 },
    tagline: d("Sorts incoming items into the right category or queue, quickly and cheaply.", "Triage and routing with small models and confidence thresholds."),
    summary: d(
      "Every request, ticket or message gets a label and goes to the right place. Because the task is narrow, a small, cheap AI usually does it well, and anything unclear is passed to a person.",
      "A small or fine-tuned model assigns labels with calibrated confidence. High-confidence items route automatically; the rest go to review. Volume and latency favour small models."),
    weights: { classify: 3, extract: 0.5, moderate: 1 },
    boost: (p) => (has(p, "tickets") ? 1 : 0) + (p.volume === "large" || p.volume === "huge" ? 0.5 : 0),
    components: (p) => ["llm-small", p.latency === "background" ? "workflow-engine" : "orchestrator", "ui-review", "enterprise-systems"],
    kpis: [d("Items sent to the right place first time", "Macro and per-class F1 on a held-out set"), d("Share handled automatically", "Automation rate at the chosen confidence threshold"), d("Wrong routes that cost time", "Misroute rate and rework time")],
    eval: d("Label a few hundred examples per category and check accuracy for every category, not only the average.", "Stratified labelled set with per-class precision and recall; watch rare classes and confusion pairs."),
    pitfalls: [d("Categories that overlap, so even people disagree.", "Ambiguous label taxonomy yields a low ceiling on agreement."), d("Rare but important categories get ignored.", "Class imbalance hides failure on the cases that matter most.")],
  },
  {
    id: "ml", name: "Forecasting and prediction", llm: false, callCost: 0.0002, effortWeeks: 14,
    tokens: { in: 0, out: 0, retrieval: 0, calls: 0 },
    tagline: d("Learns from your past records to predict what is likely to happen next.", "Supervised models trained on historical tabular and time-series data."),
    summary: d(
      "A model is trained on your history, such as past sales, customers or machine readings, so it can forecast demand, flag customers likely to leave, or estimate risk. This is classic machine learning, not a chatbot, and it is often cheaper and more accurate than people expect.",
      "Feature engineering and a supervised model (frequently gradient-boosted trees) trained on historical data, evaluated with time-aware validation, served in batch or real time, and monitored for drift."),
    weights: { predict: 3, detect: 1 },
    boost: (p) => (has(p, "db") ? 1.5 : 0) + (p.team === "ml" ? 0.5 : 0),
    components: (p) => ["ml-model", "feature-store", "warehouse", "mlops", p.latency === "background" ? "workflow-engine" : "api-gateway"],
    kpis: [d("How much better than the current guess", "Lift over the baseline on a time-split holdout"), d("Forecast error", "MAPE, RMSE or the metric that maps to money"), d("Decisions actually changed by the prediction", "Adoption and downstream business impact")],
    eval: d("Always compare with a simple baseline, using data the model has not seen and that comes after the training period.", "Time-based validation with leakage checks; compare against naive and heuristic baselines; monitor calibration and drift in production."),
    pitfalls: [d("Not enough history, or history that no longer reflects reality.", "Insufficient or non-stationary data; target leakage inflating offline scores."), d("A prediction nobody acts on.", "No defined decision or owner downstream of the score.")],
  },
  {
    id: "vision", name: "Image and video analysis", llm: false, callCost: 0.0015, effortWeeks: 18,
    tokens: { in: 0, out: 0, retrieval: 0, calls: 0 },
    tagline: d("Looks at pictures or video and finds, reads or judges what matters.", "Computer vision: detection, classification, OCR and visual inspection."),
    summary: d(
      "Cameras or uploaded images are checked automatically, for example spotting defects, reading labels or verifying a photo. Ready-made image models handle many cases; unusual ones need training on your own pictures.",
      "A vision pipeline using hosted multimodal or document models where they suffice, and custom-trained detectors or classifiers for domain-specific imagery, with human review for low-confidence cases."),
    weights: { vision: 3 },
    boost: (p) => (has(p, "media") ? 1.5 : 0),
    components: (p) => ["vision-model", "workflow-engine", "doc-store", "ui-review", ...(p.team === "ml" ? ["mlops"] : [])],
    kpis: [d("Defects caught versus missed", "Precision and recall per defect class"), d("False alarms per day", "False-positive rate at the operating threshold"), d("Speed per image", "p95 inference latency")],
    eval: d("Collect real images, including the awkward ones, label them, and measure what is caught and what is missed.", "Held-out labelled images covering lighting, angle and rare classes; report per-class precision and recall at the deployment threshold."),
    pitfalls: [d("Training pictures that look nothing like real conditions.", "Domain shift between curated training data and production imagery."), d("Too few examples of the rare, important faults.", "Severe class imbalance for the rare events that matter.")],
  },
  {
    id: "voice", name: "Voice assistant", llm: true, callCost: 0.012, effortWeeks: 20,
    tokens: { in: 600, out: 160, retrieval: 0, calls: 5 },
    tagline: d("Talks with people by voice, over the phone or a speaker, and gets things done.", "A real-time voice agent: streaming ASR, LLM and TTS."),
    summary: d(
      "Callers speak naturally and the system understands, answers and acts. Speed matters a lot: long pauses feel broken. It should hand over to a person gracefully whenever it is stuck.",
      "A streaming pipeline of speech recognition, an LLM with tools, and text-to-speech, tuned for sub-second turn latency, interruption handling and a clean human handover."),
    weights: { voice: 3 },
    boost: (p) => (p.latency === "instant" ? 1 : 0),
    components: (p) => ["ui-voice", "speech", "orchestrator", p.latency === "instant" ? "llm-small" : "llm", ...(p.integration !== "standalone" ? ["tools", "enterprise-systems"] : [])],
    kpis: [d("Calls resolved without a person", "Containment rate with satisfaction guardrails"), d("Pauses and interruptions that feel awkward", "Turn latency p95 and barge-in success rate"), d("Calls handed over smoothly", "Handover success and context-transfer quality")],
    eval: d("Test with real recorded calls, with accents and background noise, not clean studio audio.", "Replay real call audio through the pipeline; measure word error rate, task success, latency per turn and handover quality."),
    pitfalls: [d("Delays of more than a second make callers hang up.", "Latency budget blown by serial ASR, LLM and TTS stages."), d("Recording and consent rules vary by place.", "Call-recording consent and data-retention obligations differ by jurisdiction.")],
  },
  {
    id: "recsys", name: "Search and recommendations", llm: false, callCost: 0.0001, effortWeeks: 18,
    tokens: { in: 0, out: 0, retrieval: 0, calls: 0 },
    tagline: d("Helps people find the right thing, or suggests what they may like next.", "Semantic and hybrid search plus learning-to-rank recommendation."),
    summary: d(
      "Better search understands what a person means, not just the words they typed, and recommendations learn what each person tends to want. It improves steadily as you watch what people click and buy.",
      "Hybrid lexical and vector retrieval with a learned ranking stage, personalised by behavioural signals, with online experimentation to measure real impact."),
    weights: { search: 3 },
    boost: (p) => (has(p, "db") ? 0.5 : 0) + (p.users === "customers" ? 0.5 : 0),
    components: () => ["ui-embed", "search-index", "vector-db", "embed", "ml-model", "ingest", "reranker"],
    kpis: [d("Searches that end in a click or sale", "Click-through, conversion and null-result rates"), d("Results people rate relevant", "NDCG on a judged query set"), d("Return visits", "Retention uplift in A/B tests")],
    eval: d("Judge a sample of real searches by hand, then confirm improvements with a live comparison test.", "Offline NDCG@k on judged queries, then online A/B testing with guardrail metrics."),
    pitfalls: [d("Recommendations that only repeat what is already popular.", "Popularity bias and feedback loops narrowing exposure."), d("Not enough behaviour data at the start.", "Cold-start for new users and items.")],
  },
  {
    id: "codeassist", name: "Code assistant", llm: true, callCost: 0, effortWeeks: 10,
    tokens: { in: 4000, out: 650, retrieval: 0, calls: 2 },
    tagline: d("Helps engineers write, explain and review code faster.", "Code generation, review and refactoring assistance with repository context."),
    summary: d(
      "A helper for software teams that suggests code, explains unfamiliar parts, reviews changes and drafts tests. Engineers stay in charge and review everything it writes.",
      "An LLM with repository-aware retrieval and tool access (read, search, run tests), integrated into the IDE and pull-request flow, with code-review and security gates unchanged."),
    weights: { code: 3 },
    boost: (p) => (p.users === "staff" ? 0.5 : 0),
    components: () => ["ui-embed", "orchestrator", "llm", "tools", "ingest", "vector-db", "search-index", "enterprise-systems"],
    kpis: [d("Time saved on routine tasks", "Cycle time and PR throughput"), d("Suggestions engineers keep", "Suggestion acceptance rate"), d("Bugs or security issues introduced", "Defect and vulnerability rates on assisted changes")],
    eval: d("Try it on real tickets from your own codebase and compare the time and quality with normal work.", "Task-based benchmarks drawn from your repo's history, with tests as the pass/fail oracle."),
    pitfalls: [d("Code that looks right but hides subtle bugs.", "Plausible but incorrect code passing a casual review."), d("Company code leaking to an outside service.", "Source code exfiltration through external model providers.")],
  },
  {
    id: "bi", name: "Ask your data", llm: true, callCost: 0, effortWeeks: 14,
    tokens: { in: 1800, out: 350, retrieval: 0, calls: 2 },
    tagline: d("Lets people ask questions of company data in plain English and get a number or chart.", "Natural-language analytics: governed text-to-SQL over a semantic layer."),
    summary: d(
      "Someone types 'how did sales in the north compare with last quarter?' and gets the answer. It only works well when your business terms are defined once and clearly, and the AI can only read, never change, the data.",
      "A text-to-SQL service constrained by a curated semantic layer, read-only credentials, query validation and cost limits, returning the SQL and result so users can verify what was asked."),
    weights: { analyse: 3 },
    boost: (p) => (has(p, "db") ? 1.5 : 0),
    components: () => ["ui-chat", "orchestrator", "llm", "sql-engine", "warehouse", "identity"],
    kpis: [d("Questions answered correctly", "Execution accuracy on a benchmark of real business questions"), d("Questions answered without an analyst", "Self-serve resolution rate"), d("Answers people could not verify", "Share of answers showing their working")],
    eval: d("Collect real questions with the right answer, written by an analyst, and score whether the AI gets the same number.", "Benchmark set of NL questions with gold SQL or results; measure execution accuracy and semantic-layer coverage."),
    pitfalls: [d("Different people meaning different things by the same word.", "Ambiguous metric definitions leading to confidently wrong numbers."), d("Accidentally exposing data people should not see.", "Row- and column-level security not enforced in generated queries.")],
  },
  {
    id: "anomaly", name: "Anomaly and fraud detection", llm: false, callCost: 0.0001, effortWeeks: 14,
    tokens: { in: 0, out: 0, retrieval: 0, calls: 0 },
    tagline: d("Watches activity continuously and raises a flag when something looks unusual.", "Streaming and batch detection of anomalous events and fraud."),
    summary: d(
      "The system learns what normal looks like and alerts people when something drifts away from it, such as a suspicious payment or a failing machine. Too many false alarms is the biggest danger, so tuning with the people who respond to alerts is essential.",
      "Unsupervised and supervised detectors over events and metrics, scored in streaming or batch, with thresholds tuned to analyst capacity and a case-review loop that feeds labels back."),
    weights: { detect: 3, predict: 0.5 },
    boost: (p) => (has(p, "db") ? 1 : 0) + (p.latency === "instant" ? 0.5 : 0),
    components: (p) => ["ml-model", "feature-store", "warehouse", "mlops", "ui-review", p.latency === "instant" ? "api-gateway" : "workflow-engine"],
    kpis: [d("Real problems caught", "Recall at a fixed alert volume"), d("Alerts that were false alarms", "Precision and analyst time per true positive"), d("Time to spot a problem", "Detection latency")],
    eval: d("Replay past incidents and see how many the system would have caught, and how many false alarms it would have raised.", "Backtest on labelled historical incidents with precision-recall at operating points sized to review capacity."),
    pitfalls: [d("Alert fatigue: too many warnings and people stop looking.", "Threshold set without regard to analyst capacity."), d("Few confirmed examples to learn from.", "Scarce and delayed labels; attackers adapt to the model.")],
  },
  {
    id: "translate", name: "Translation and localisation", llm: true, callCost: 0, effortWeeks: 10,
    tokens: { in: 900, out: 950, retrieval: 300, calls: 1.2 },
    tagline: d("Translates content into other languages, keeping your terms and tone consistent.", "Machine translation with glossaries, translation memory and human review."),
    summary: d(
      "Content goes in one language and comes out in others, using your approved terms so a product or policy is always called the same thing. A native speaker reviews anything important, and their fixes make the next translation better.",
      "An LLM or MT pipeline constrained by a glossary and translation memory, with automatic quality estimation to route low-confidence segments to linguists, and a feedback loop that updates the memory."),
    weights: { translate: 3, generate: 0.5 },
    boost: (p) => (p.languages !== "one" ? 1 : 0) + (p.latency === "background" ? 0.5 : 0),
    components: () => ["workflow-engine", "llm", "doc-store", "search-index", "ui-review"],
    kpis: [d("Translations accepted without edits", "Post-edit distance and acceptance rate by language"), d("Terms used consistently", "Glossary adherence rate"), d("Time from request to finished", "Turnaround time per document")],
    eval: d("Have native speakers score a sample in each language, and track how much they change.", "Per-language human evaluation (adequacy and fluency) plus automatic metrics and glossary checks on a fixed sample."),
    pitfalls: [d("Quality drops sharply for less common languages.", "Low-resource languages perform markedly worse and need explicit evaluation."), d("Names, units and legal wording get mistranslated.", "Named entities, numerics and regulated text require locked terminology and review.")],
  },
  {
    id: "moderation", name: "Content moderation and policy checking", llm: true, callCost: 0, effortWeeks: 10,
    tokens: { in: 500, out: 40, retrieval: 0, calls: 1 },
    tagline: d("Checks posts, uploads or messages against your rules and routes the borderline ones to people.", "Policy classification with human review and an appeals path."),
    summary: d(
      "Every item is checked against your written policy. Clear breaches are blocked or flagged automatically, clear passes go through, and anything borderline goes to a person. People can appeal, and decisions are recorded.",
      "A policy-aware classifier (small model with a rubric prompt, or fine-tuned) returns labels with confidence. Thresholds split auto-action, review and allow; every decision is logged with the policy version, and appeals feed back into evaluation."),
    weights: { moderate: 3, classify: 1 },
    boost: (p) => (p.users === "customers" || p.users === "both" ? 1 : 0) + (p.volume === "large" || p.volume === "huge" ? 0.5 : 0),
    components: (p) => ["llm-small", p.latency === "background" ? "workflow-engine" : "orchestrator", "ui-review", "audit", "enterprise-systems"],
    kpis: [d("Harmful items caught versus missed", "Recall on policy violations at a fixed precision"), d("Wrong decisions overturned on appeal", "Appeal overturn rate"), d("Time borderline items wait for a person", "Review queue latency")],
    eval: d("Label a sample that includes borderline and tricky cases, and check results for different languages and groups.", "Stratified labelled set with adversarial and borderline examples; report precision and recall per policy category, language and demographic slice."),
    pitfalls: [d("Slang, sarcasm and context are easy to misread.", "Context-dependent harms cause false positives and false negatives."), d("People deliberately try to get around the checks.", "Adversarial evasion requires continuous red-teaming and policy updates.")],
  },
  {
    id: "research", name: "Research and synthesis assistant", llm: true, callCost: 0, effortWeeks: 18,
    tokens: { in: 1500, out: 1200, retrieval: 6000, calls: 5 },
    tagline: d("Gathers information from many sources and writes a sourced summary of what it found.", "A multi-step research agent with retrieval, citation and verification."),
    summary: d(
      "Given a question, it searches your documents and approved sources, reads what it finds, compares the evidence and writes a summary that cites each claim. A person checks the sources before anything is relied on.",
      "An agent plans sub-questions, retrieves and reads sources, extracts claims with citations, cross-checks conflicts and drafts a report. Source allow-lists, citation verification and step budgets keep it grounded and bounded."),
    weights: { research: 3, qa: 1 },
    boost: (p) => (p.knowledge.includes("web") ? 1 : 0) + (p.knowledge.includes("docs") ? 0.5 : 0),
    components: () => ["ui-chat", "agent-runtime", "llm", "tools", "search-index", "vector-db", "embed", "ingest", "doc-store"],
    kpis: [d("Claims that are supported by their cited source", "Citation support rate under spot-check"), d("Time saved compared with doing it by hand", "Time-to-report versus manual baseline"), d("Important sources it missed", "Coverage against an expert-built reference list")],
    eval: d("Ask it questions an expert has already researched, and compare its findings and sources with theirs.", "Benchmark of expert-researched questions; score claim support, source quality and coverage, plus cost per report."),
    pitfalls: [d("Invented or misquoted sources.", "Fabricated or unsupported citations; verify each against the retrieved text."), d("Relying on poor-quality or biased sources.", "Source-quality and bias issues without allow-lists and provenance ranking.")],
  },
  {
    id: "coach", name: "Coaching and tutoring assistant", llm: true, callCost: 0, effortWeeks: 14,
    tokens: { in: 900, out: 450, retrieval: 1500, calls: 1 },
    tagline: d("Guides each person step by step, remembering their progress, rather than just giving answers.", "A conversational tutor with memory, a curriculum and pedagogical guardrails."),
    summary: d(
      "A patient guide that asks questions, explains in different ways, adapts to how someone is doing, and remembers where they left off. It is built to help people learn or improve, not simply to hand over the answer, and it knows when to bring in a human.",
      "A retrieval-grounded conversational agent with a learner model and long-term memory, prompted and evaluated against pedagogical rubrics (scaffolding, no premature answers), with safeguards for sensitive topics and escalation to humans."),
    weights: { coach: 3, qa: 0.5 },
    boost: (p) => (p.users === "customers" ? 0.5 : 0) + (p.knowledge.includes("docs") ? 0.5 : 0),
    components: () => ["ui-chat", "orchestrator", "llm", "memory", "vector-db", "embed", "ingest", "doc-store"],
    kpis: [d("People who finish what they started", "Completion and retention rates"), d("Real improvement over time", "Learning gain on assessments versus control"), d("How helpful people rate it", "Session satisfaction and return rate")],
    eval: d("Have experts score sample conversations against a checklist of good teaching, and measure real results with a pilot group.", "Rubric-based expert review of transcripts plus a controlled pilot measuring outcome improvement."),
    pitfalls: [d("It gives the answer instead of helping people work it out.", "Over-helpfulness undermines the pedagogical goal."), d("Remembering personal details, especially about young people.", "Long-term memory creates privacy and safeguarding obligations, particularly for minors.")],
  },
  {
    id: "summarise", name: "Meeting and call summaries", llm: true, callCost: 0.006, effortWeeks: 10,
    tokens: { in: 6000, out: 700, retrieval: 0, calls: 1.5 },
    tagline: d("Turns recordings and long documents into short notes, decisions and action items.", "Transcription plus summarisation and action-item extraction."),
    summary: d(
      "Recordings are transcribed, then summarised into key points, decisions and who agreed to do what. People can correct the notes before they are shared, and the originals stay available.",
      "A pipeline of speech-to-text with diarisation, chunked summarisation for long inputs, and structured extraction of decisions and actions, with links back to transcript timestamps and a review step before distribution."),
    weights: { summarise: 3, voice: 0.3 },
    boost: (p) => (p.knowledge.includes("media") ? 1 : 0) + (p.latency === "background" ? 0.5 : 0),
    components: (p) => ["workflow-engine", "speech", "llm", "doc-store", "ui-embed", "enterprise-systems", ...(p.oversight !== "none" ? ["ui-review"] : [])],
    kpis: [d("Action items captured correctly", "Action-item precision and recall against human notes"), d("Time saved writing notes", "Minutes saved per meeting"), d("Notes people trust enough to share", "Share rate without edits")],
    eval: d("Compare the summaries with notes written by a person for the same meetings, and ask attendees what was missed or wrong.", "Side-by-side with human-written minutes on a sample; measure factual consistency, coverage of decisions and attribution accuracy."),
    pitfalls: [d("Attributing a statement to the wrong person.", "Speaker diarisation errors lead to misattributed decisions."), d("Recording people without proper consent.", "Consent, retention and confidentiality of recorded meetings.")],
  },
];

export const archetypeById = (id: string) => ARCHETYPES.find((a) => a.id === id);
