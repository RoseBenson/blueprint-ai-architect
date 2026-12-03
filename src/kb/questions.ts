import { INDUSTRIES, industryById } from "./industries";
import { d, type Profile, type Question } from "./types";

/** The discovery interview. Order matters: it moves from the goal, to the data, to the limits, to the team, like a real first meeting. */
export const QUESTIONS: Question[] = [
  {
    id: "goals", group: "Goal", multi: true, fallback: ["qa"],
    text: d("What do you want the AI to do for you?", "Which capabilities does the solution need to provide?"),
    help: d("Pick everything that applies. Most real projects are a mix, and that is fine.", "Select all that apply. The recommender scores each pattern and composes a combined design."),
    options: [
      { id: "qa", label: "Answer questions from our own information", hint: d("Staff or customers ask, it replies using your documents.", "Retrieval-augmented question answering over private content.") },
      { id: "extract", label: "Pull information out of documents, emails or forms", hint: d("Invoices, contracts, applications, claims.", "Structured extraction from semi-structured and unstructured inputs.") },
      { id: "automate", label: "Carry out multi-step tasks for people", hint: d("Look things up, make decisions, then do something.", "Tool-using agents and workflow automation.") },
      { id: "generate", label: "Write or draft content", hint: d("Reports, replies, marketing, summaries.", "Generation and summarisation with brand and policy constraints.") },
      { id: "classify", label: "Sort, tag or route things", hint: d("Tickets, emails, requests, content.", "Classification, triage and routing.") },
      { id: "predict", label: "Forecast or predict numbers and outcomes", hint: d("Demand, churn, prices, risk.", "Supervised learning on tabular and time-series data.") },
      { id: "vision", label: "Understand images or video", hint: d("Inspections, photos, scans, cameras.", "Computer vision: detection, OCR, quality inspection.") },
      { id: "voice", label: "Work with speech or phone calls", hint: d("Voice assistants, call transcripts.", "Speech-to-text, text-to-speech and voice agents.") },
      { id: "search", label: "Search better or recommend things", hint: d("Find products, content or people.", "Semantic search, ranking and recommendation.") },
      { id: "code", label: "Help people write or review code", hint: d("Coding help, code review, migrations.", "Code generation, review and refactoring assistants.") },
      { id: "analyse", label: "Let people ask questions of our data", hint: d("Ask in English, get a chart or number.", "Natural-language to SQL over a governed warehouse.") },
      { id: "detect", label: "Spot fraud, faults or unusual behaviour", hint: d("Catch the odd one out early.", "Anomaly and fraud detection on events and metrics.") },
      { id: "translate", label: "Translate or localise content", hint: d("Websites, manuals and replies in other languages.", "Machine translation with terminology control and human review.") },
      { id: "moderate", label: "Check content against your rules", hint: d("Spot posts, uploads or messages that break your policy.", "Content moderation and policy classification with appeals.") },
      { id: "research", label: "Research a topic across many sources", hint: d("Gather, compare and summarise findings, with sources.", "Multi-source research agents with grounded citations.") },
      { id: "coach", label: "Coach, tutor or guide people", hint: d("Personalised learning, onboarding or advice.", "Conversational tutoring with memory and pedagogical constraints.") },
      { id: "summarise", label: "Summarise meetings, calls or long documents", hint: d("Turn recordings and long text into notes and actions.", "Transcription plus summarisation and action-item extraction.") },
    ],
  },
  {
    id: "industry", group: "Goal", fallback: "general",
    text: d("Which kind of organisation is this for?", "Which sector does the deployment serve?"),
    help: d("This adds the rules, risks and starting answers that matter in your sector. Pick the closest.", "Selects a sector pack: regulatory mapping, risks, parts and default answers."),
    options: INDUSTRIES.map((i) => ({ id: i.id, label: i.label, hint: i.blurb })),
  },
  {
    id: "users", group: "Goal", fallback: "staff",
    text: d("Who will use it?", "Who are the consumers of the system?"),
    help: d("This changes how careful the answers must be and how it is delivered.", "Drives exposure, abuse-resistance and the interface layer."),
    options: [
      { id: "staff", label: "Our own staff" },
      { id: "customers", label: "Our customers or the public" },
      { id: "both", label: "Both staff and customers" },
      { id: "systems", label: "Other software (no people involved)" },
    ],
  },
  {
    id: "volume", group: "Goal", fallback: "small",
    text: d("How often will it be used?", "What is the expected request volume?"),
    help: d("A rough guess is fine. This drives cost more than anything else.", "Requests per day at steady state. This is the main cost and capacity driver."),
    options: [
      { id: "tiny", label: "Under 100 times a day" },
      { id: "small", label: "100 to 1,000 times a day" },
      { id: "medium", label: "1,000 to 50,000 times a day" },
      { id: "large", label: "50,000 to 1 million times a day" },
      { id: "huge", label: "Over 1 million times a day" },
    ],
  },
  {
    id: "knowledge", group: "Data", multi: true, fallback: ["docs"],
    text: d("Where does the information it needs live?", "What are the knowledge and data sources?"),
    help: d("Pick all that apply.", "Determines ingestion, indexing and access control design."),
    options: [
      { id: "docs", label: "Documents and files", hint: d("PDFs, Word files, wikis, slide decks.", "Unstructured documents, wikis, file shares.") },
      { id: "db", label: "Databases and spreadsheets", hint: d("Tables of numbers and records.", "Relational and tabular data, warehouses.") },
      { id: "tickets", label: "Emails, tickets or chat history", hint: d("Conversations and cases.", "Semi-structured conversational records.") },
      { id: "web", label: "Websites or public sources" },
      { id: "media", label: "Images, audio or video" },
      { id: "general", label: "Nothing special, general knowledge is enough" },
    ],
  },
  {
    id: "dataSize", group: "Data", fallback: "medium",
    text: d("How much information is there?", "What is the corpus or dataset size?"),
    help: d("Roughly. A few hundred files is small; a whole company archive is large.", "Order of magnitude of documents or rows."),
    options: [
      { id: "small", label: "Small: under a thousand items" },
      { id: "medium", label: "Medium: thousands to a million items" },
      { id: "large", label: "Large: millions of items or more" },
    ],
  },
  {
    id: "freshness", group: "Data", fallback: "daily",
    text: d("How quickly does that information change?", "How fresh must the data be?"),
    help: d("If answers must reflect this morning's changes, say so.", "Sets update strategy: batch re-index, incremental sync or live queries."),
    options: [
      { id: "static", label: "Rarely: it is mostly fixed" },
      { id: "daily", label: "Daily or weekly updates" },
      { id: "live", label: "Constantly: it must be up to the minute" },
    ],
  },
  {
    id: "stakes", group: "Constraints", fallback: "medium",
    text: d("What happens if it gets something wrong?", "What is the cost of an error?"),
    help: d("Be honest. This is the single most important question for choosing how much checking to build in.", "Sets guardrail strength, eval rigour and the level of human oversight."),
    options: [
      { id: "low", label: "A minor annoyance, easily corrected" },
      { id: "medium", label: "Some cost or embarrassment, someone will notice" },
      { id: "high", label: "Real harm: money, safety, legal or health" },
    ],
  },
  {
    id: "sensitivity", group: "Constraints", fallback: "internal",
    text: d("How sensitive is the information involved?", "What is the data classification?"),
    help: d("This decides where the AI is allowed to run and who can see the data.", "Determines deployment model, redaction, retention and vendor terms."),
    options: [
      { id: "public", label: "Public: nothing secret" },
      { id: "internal", label: "Internal business information" },
      { id: "personal", label: "Personal data about individuals" },
      { id: "regulated", label: "Regulated data: health, finance, government" },
      { id: "secret", label: "Highly confidential or classified" },
    ],
  },
  {
    id: "hosting", group: "Constraints", fallback: "any",
    text: d("Where is it allowed to run?", "What hosting constraints apply?"),
    help: d("If your security team has a rule, pick the nearest match.", "Public API, private cloud endpoints or self-hosted models."),
    options: [
      { id: "any", label: "Any reputable cloud is fine" },
      { id: "private", label: "Only inside our own cloud account or private network" },
      { id: "onprem", label: "Only on our own hardware, with no outside calls" },
    ],
  },
  {
    id: "latency", group: "Constraints", fallback: "interactive",
    text: d("How fast must an answer come back?", "What is the latency requirement?"),
    help: d("A person waiting at a screen is very different from an overnight job.", "Interactive vs batch changes model size, streaming and caching choices."),
    options: [
      { id: "instant", label: "Almost instantly, under 2 seconds" },
      { id: "interactive", label: "A few seconds is fine" },
      { id: "background", label: "It can take minutes or run overnight" },
    ],
  },
  {
    id: "integration", group: "Constraints", fallback: "readonly",
    text: d("Does it need to connect to your other systems?", "What is the integration depth?"),
    help: d("Reading information is much safer than being allowed to change it.", "Read-only access vs write access with side effects. Write access raises the safety bar."),
    options: [
      { id: "standalone", label: "No, it can work on its own" },
      { id: "readonly", label: "Yes, but only to read information" },
      { id: "actions", label: "Yes, and it must make changes (send, update, approve)" },
    ],
  },
  {
    id: "oversight", group: "Constraints", fallback: "sampled",
    text: d("Will a person check its work?", "What level of human oversight is planned?"),
    help: d("Having someone approve the important outputs is the cheapest safety feature there is.", "Human-in-the-loop, human-on-the-loop or fully automated."),
    options: [
      { id: "always", label: "Yes, a person approves every result" },
      { id: "sampled", label: "Spot checks and review of anything unusual" },
      { id: "none", label: "No, it must run on its own" },
    ],
  },
  {
    id: "languages", group: "Constraints", fallback: "one",
    text: d("How many languages must it handle?", "What are the language requirements?"),
    help: d("Quality varies a lot between languages.", "Multilingual evaluation and retrieval need extra care."),
    options: [
      { id: "one", label: "One language" },
      { id: "few", label: "A few major languages" },
      { id: "many", label: "Many languages, including less common ones" },
    ],
  },
  {
    id: "team", group: "Team", fallback: "devs",
    text: d("Who will build and run it?", "What engineering capability is available?"),
    help: d("No wrong answer. It decides whether to buy, assemble or build.", "Determines build vs buy and how much custom ML is realistic."),
    options: [
      { id: "none", label: "No technical team: we would buy or hire a partner" },
      { id: "devs", label: "A software team with no AI specialists" },
      { id: "ml", label: "Software engineers and data or ML specialists" },
    ],
  },
  {
    id: "budget", group: "Team", fallback: "medium",
    text: d("What is the budget like?", "What is the funding envelope?"),
    help: d("This only sets how ambitious the first version should be.", "Used to scope the first release and to choose managed vs self-run components."),
    options: [
      { id: "low", label: "Tight: prove it cheaply first" },
      { id: "medium", label: "Reasonable for a proper pilot" },
      { id: "high", label: "Funded for a full programme" },
    ],
  },
  {
    id: "timeline", group: "Team", fallback: "quarter",
    text: d("When do you need it working?", "What is the delivery timeline?"),
    help: d("A first useful version can usually be much faster than the complete vision.", "Shapes phase length and what is deferred beyond the first release."),
    options: [
      { id: "weeks", label: "In weeks" },
      { id: "quarter", label: "Within about three to six months" },
      { id: "year", label: "Over a year is fine" },
    ],
  },
];

export const DEFAULT_PROFILE: Profile = {
  name: "My AI project",
  summary: "",
  industry: "general",
  goals: ["qa"], users: "staff", volume: "small", knowledge: ["docs"], dataSize: "medium", freshness: "daily", stakes: "medium",
  sensitivity: "internal", hosting: "any", latency: "interactive", integration: "readonly", team: "devs", budget: "medium", timeline: "quarter",
  oversight: "sampled", languages: "one",
};

/** Fills gaps with defaults and drops anything that is not a real option, so old or hand-edited data cannot break the plan. */
export function normalizeProfile(raw: Partial<Profile> | null | undefined): Profile {
  const p: Profile = { ...DEFAULT_PROFILE };
  const r = (raw ?? {}) as Record<string, unknown>;
  if (typeof r.name === "string" && r.name.trim()) p.name = r.name.trim().slice(0, 80);
  if (typeof r.summary === "string") p.summary = r.summary.trim().slice(0, 600);
  const ind = industryById(typeof r.industry === "string" ? r.industry : "general");
  for (const q of QUESTIONS) {
    const ids = new Set(q.options.map((o) => o.id));
    const v = r[q.id];
    const fb = ind.defaults[q.id] ?? q.fallback;
    if (q.multi) {
      const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && ids.has(x)) : [];
      (p as unknown as Record<string, unknown>)[q.id] = list.length ? list : fb;
    } else {
      (p as unknown as Record<string, unknown>)[q.id] = typeof v === "string" && ids.has(v) ? v : fb;
    }
  }
  return p;
}

export const optionLabel = (qid: keyof Profile, id: string): string => QUESTIONS.find((q) => q.id === qid)?.options.find((o) => o.id === id)?.label ?? id;
