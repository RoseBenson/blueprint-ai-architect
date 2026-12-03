import { industryById, type Reg } from "../kb/industries";
import { d, type Dual } from "../kb/types";
import type { Plan } from "./plan";

export type AiActTier = "high" | "limited" | "minimal";
export interface Reason { text: Dual; certainty: "likely" | "possible" }
export interface Obligation { title: string; text: Dual }
/** "design" means a part of the plan already covers it, "add" means a part should be added, "org" is work outside the system. */
export interface Control { ref: string; text: Dual; part?: string; status: "design" | "add" | "org" }
export interface Framework { id: string; name: string; why: Dual; need: "likely" | "recommended" | "if applicable"; controls: Control[] }
export interface CheckItem { title: string; text: Dual; status: "in design" | "to do" }
export interface Compliance {
  tier: AiActTier;
  reasons: Reason[];
  obligations: Obligation[];
  prohibited: Dual;
  roles: Dual;
  frameworks: Framework[];
  regs: Reg[];
  checklist: CheckItem[];
}

const any = (xs: string[], ys: string[]) => ys.some((y) => xs.includes(y));

const HIGH: Obligation[] = [
  { title: "Risk management system", text: d("Keep an up-to-date record of the risks to people, and how each one is reduced, for the whole life of the system.", "A documented, iterative risk management process across the lifecycle, covering foreseeable misuse.") },
  { title: "Good data governance", text: d("Show that the data used to build and test it is suitable, representative and checked for bias.", "Data governance for training, validation and testing sets: relevance, representativeness, bias examination.") },
  { title: "Technical documentation", text: d("Write down how it works, what it is for and its limits, before it goes live.", "Technical documentation demonstrating compliance, kept up to date and available to authorities.") },
  { title: "Automatic logging", text: d("Record what the system does so that problems can be investigated afterwards.", "Automatic event logging enabling traceability, with retention appropriate to purpose.") },
  { title: "Clear instructions for users", text: d("Give the people who use it clear information about what it can and cannot do.", "Instructions for use covering capabilities, limitations, accuracy levels and human-oversight measures.") },
  { title: "Human oversight", text: d("Design it so a trained person can understand its output, question it and stop it.", "Oversight measures built in, with competent, authorised people able to interpret, override and halt the system.") },
  { title: "Accuracy, robustness and cybersecurity", text: d("Test that it is accurate, copes with errors and is protected from attack.", "Declared accuracy metrics, resilience to errors and faults, and protection against adversarial manipulation.") },
  { title: "Conformity assessment and registration", text: d("Complete the required checks before launch, and register the system where the law asks.", "Conformity assessment, declaration and CE marking where applicable, and registration in the EU database.") },
  { title: "Monitoring after launch and incident reporting", text: d("Keep watching how it performs in real use, and report serious incidents to the authorities.", "Post-market monitoring plan and reporting of serious incidents to market surveillance authorities.") },
  { title: "Duties as the organisation using it", text: d("Use it as instructed, keep a person in charge, tell people affected, and for some organisations assess the impact on people's rights first.", "Deployer duties: use per instructions, assign oversight, retain logs, inform affected persons, and a fundamental-rights impact assessment where required.") },
];
const LIMITED: Obligation[] = [
  { title: "Tell people it is AI", text: d("People must be told when they are talking to an AI rather than a person, unless it is obvious.", "Transparency duty: disclose AI interaction to natural persons unless obvious from context.") },
  { title: "Label AI-generated content", text: d("Content made by AI, such as synthetic images, audio or text published to inform the public, must be labelled as such.", "Mark synthetic audio, image, video and certain text as machine-generated; disclose deepfakes.") },
];
const MINIMAL: Obligation[] = [
  { title: "AI literacy", text: d("Make sure the people who run and use the system understand it well enough to do so responsibly.", "A general duty to ensure sufficient AI literacy of staff and others operating or using AI systems.") },
  { title: "Voluntary good practice", text: d("No special approvals are needed, but following a code of conduct is wise and may be requested by customers.", "Voluntary codes of conduct and good practice are encouraged for lower-risk systems.") },
];

/** Works out the likely EU AI Act risk tier and what follows from it. The result is guidance, not legal advice. */
export function assessCompliance(plan: Plan): Compliance {
  const p = plan.profile;
  const ids = new Set(plan.components.map((c) => c.id));
  const goals = p.goals;
  const people = p.users !== "systems";
  const reasons: Reason[] = [];

  if (p.industry === "healthcare" && p.stakes !== "low" && any(goals, ["classify", "predict", "vision", "automate", "extract", "analyse"])) {
    reasons.push({ certainty: any(goals, ["classify", "predict", "vision"]) ? "likely" : "possible", text: d("AI that supports diagnosis, triage or treatment choices is usually regulated as a medical device, which places it in the Act's high-risk group.", "Software intended for diagnosis, triage or treatment decisions is typically a regulated medical device, making it a high-risk AI system under the product-safety route.") });
  }
  if ((p.industry === "finance" || p.industry === "insurance") && people && p.stakes !== "low" && any(goals, ["predict", "classify"])) {
    reasons.push({ certainty: "likely", text: p.industry === "insurance"
      ? d("Assessing risk and setting prices for life and health cover, or deciding who gets credit, are named high-risk uses.", "Annex III lists risk assessment and pricing for life and health insurance, and creditworthiness evaluation, as high-risk.")
      : d("Scoring people's creditworthiness or deciding who gets credit is a named high-risk use. Fraud detection on its own is treated differently.", "Annex III lists creditworthiness evaluation and credit scoring as high-risk; fraud detection is expressly carved out.") });
  }
  if (p.industry === "public" && p.stakes !== "low" && any(goals, ["classify", "predict", "automate", "extract"])) {
    reasons.push({ certainty: p.stakes === "high" ? "likely" : "possible", text: d("Systems that help decide who gets public benefits, services or support are named high-risk uses.", "Annex III covers evaluation of eligibility for essential public benefits and services; public bodies also have fundamental-rights impact duties.") });
  }
  if (p.industry === "manufacturing" && (p.integration === "actions" || plan.archetypes.some((a) => a.id === "agent")) && any(goals, ["vision", "predict", "detect", "automate"])) {
    reasons.push({ certainty: "possible", text: d("If the AI forms part of a machine's safety function, the machine's own safety law makes it high-risk.", "AI as a safety component of machinery or other regulated products is high-risk via the product-legislation route.") });
  }
  if (!["healthcare", "finance", "insurance", "public"].includes(p.industry) && p.stakes === "high" && people && any(goals, ["classify", "predict", "detect", "extract"])) {
    reasons.push({ certainty: "possible", text: d("Decisions about people in areas like hiring, education, essential services or credit are high-risk. Check whether yours falls into one of them.", "Check Annex III categories (employment, education, essential services, credit, law enforcement, migration, justice) against the intended purpose.") });
  }
  if (goals.includes("coach") && p.users !== "staff" && p.stakes !== "low") {
    reasons.push({ certainty: "possible", text: d("Tools that assess learners, or decide who gets access to education or training, are high-risk. Tutoring that only helps people learn is usually not.", "Education and vocational training uses that evaluate learning outcomes or steer admission are high-risk; pure tutoring support generally is not.") });
  }

  let tier: AiActTier = "minimal";
  const limited: Reason[] = [];
  if (plan.llm && (p.users === "customers" || p.users === "both")) limited.push({ certainty: "likely", text: d("People will be dealing with an AI directly, so they must be told.", "Natural persons interact with an AI system, triggering the disclosure duty.") });
  if (goals.includes("voice")) limited.push({ certainty: "likely", text: d("Callers must be told they are speaking to an AI, and synthetic voices should be labelled.", "Voice interaction triggers disclosure; synthetic audio requires machine-readable marking.") });
  if (goals.includes("generate") || goals.includes("translate")) limited.push({ certainty: "possible", text: d("Content the AI creates may need to be labelled, especially if published to inform the public.", "Generated text published to inform the public, and any synthetic media, may require labelling.") });
  if (reasons.length) tier = "high";
  else if (limited.length) tier = "limited";
  const shown = tier === "high" ? reasons : tier === "limited" ? limited : [{ certainty: "likely" as const, text: d("Nothing in your answers points to a regulated use, and people are not interacting with it directly.", "No Annex III use case or transparency trigger is evident from the stated purpose.") }];
  const obligations = tier === "high" ? [...HIGH, ...LIMITED.slice(0, plan.llm && people ? 1 : 0), ...MINIMAL.slice(0, 1)] : tier === "limited" ? [...LIMITED.filter((_, i) => i === 0 || goals.some((g) => ["generate", "translate"].includes(g))), ...MINIMAL.slice(0, 1)] : MINIMAL;

  const part = (id: string): Control["status"] => (ids.has(id) ? "design" : "add");
  const personal = p.sensitivity !== "public" && p.sensitivity !== "internal";
  const frameworks: Framework[] = [];
  frameworks.push({
    id: "nist", name: "NIST AI Risk Management Framework", need: "recommended",
    why: d("A widely used, free checklist of good practice for managing AI risk, organised as Govern, Map, Measure and Manage.", "Voluntary US framework, widely referenced internationally: Govern, Map, Measure, Manage functions."),
    controls: [
      { ref: "Govern", status: "org", text: d("Name an accountable owner and agree an AI policy.", "Assign accountability, roles and an AI risk policy.") },
      { ref: "Map", status: "org", text: d("Write down the purpose, the people affected and the possible harms before building.", "Document context, intended use, stakeholders and potential impacts (the Discover phase).") },
      { ref: "Measure", part: "eval", status: part("eval"), text: d("Test it against real examples, including bias and failure cases.", "Evaluate against a golden set including robustness, bias and safety slices.") },
      { ref: "Measure", part: "observability", status: part("observability"), text: d("Monitor quality and cost in live use.", "Continuous production monitoring of quality, drift and cost.") },
      { ref: "Manage", part: "feedback", status: p.users === "systems" ? "org" : part("feedback"), text: d("Collect problems from users and act on them.", "Feedback and incident loop feeding risk treatment.") },
    ],
  });
  frameworks.push({
    id: "iso42001", name: "ISO/IEC 42001 (AI management system)", need: p.users === "customers" || p.users === "both" || p.stakes === "high" ? "recommended" : "if applicable",
    why: d("A certifiable standard for running AI responsibly across an organisation. Customers and regulators may ask whether you meet it.", "Certifiable management-system standard for AI, analogous to ISO 27001; useful where assurance is requested."),
    controls: [
      { ref: "Policy and roles", status: "org", text: d("An AI policy, with named people responsible.", "AI policy, roles and responsibilities.") },
      { ref: "Risk and impact assessment", part: "model-risk", status: ids.has("model-risk") ? "design" : "org", text: d("A recorded assessment of risks and of impact on people, repeated when things change.", "AI risk assessment and AI system impact assessment, revisited on change.") },
      { ref: "Data", part: "pii", status: personal ? part("pii") : "org", text: d("Control what data goes in, and keep personal data protected.", "Data management and quality controls, including privacy.") },
      { ref: "Records", part: "audit", status: part("audit"), text: d("Keep records of what the system did.", "Event logs and records for traceability.") },
      { ref: "Suppliers", status: "org", text: d("Check the AI suppliers you rely on.", "Third-party and supplier management.") },
    ],
  });
  if (personal || p.users === "customers" || p.users === "both") {
    frameworks.push({
      id: "gdpr", name: "Data protection law (for example GDPR, UK GDPR)", need: personal ? "likely" : "if applicable",
      why: d("Applies whenever the system handles information about identifiable people.", "Applies to processing of personal data; special-category data and automated decisions carry extra duties."),
      controls: [
        { ref: "Impact assessment", status: "org", text: d("Do a data protection impact assessment before launch.", "Complete a DPIA for high-risk processing before launch.") },
        { ref: "Minimise and protect", part: "pii", status: part("pii"), text: d("Collect only what is needed, hide personal details and set retention limits.", "Data minimisation, redaction, retention limits and purpose limitation.") },
        { ref: "Suppliers", status: "org", text: d("Sign data-processing contracts that forbid training on your data.", "Processor agreements with no-training terms, sub-processor review and transfer safeguards.") },
        { ref: "Automated decisions", part: "ui-review", status: part("ui-review"), text: d("Let people ask for a human to review decisions that affect them.", "Human intervention and contestation route for solely automated significant decisions.") },
        { ref: "People's rights", part: "audit", status: part("audit"), text: d("Be able to find, correct and delete a person's data when asked.", "Support access, rectification and erasure requests, including in logs and indexes.") },
      ],
    });
  }
  frameworks.push({
    id: "soc2", name: "SOC 2 or ISO 27001 security assurance", need: p.users === "customers" || p.users === "both" ? "recommended" : "if applicable",
    why: d("Business customers often ask for independent proof that your security is sound before they will use a service.", "Independent attestation of security controls, frequently a procurement requirement."),
    controls: [
      { ref: "Access control", part: "identity", status: ids.has("identity") ? "design" : "add", text: d("Only the right people can get in and see the right things.", "SSO, least privilege and access reviews.") },
      { ref: "Monitoring", part: "observability", status: part("observability"), text: d("Watch for problems and unusual activity.", "Centralised logging, alerting and anomaly detection.") },
      { ref: "Change control", part: "eval", status: part("eval"), text: d("Test every change before release.", "Tested, approved and reversible changes.") },
      { ref: "Incidents and suppliers", status: "org", text: d("Know what to do when something goes wrong, and check your suppliers.", "Incident response plan and vendor risk management.") },
    ],
  });

  const ind = industryById(p.industry);
  const checklist: CheckItem[] = [
    { title: "Name an accountable owner", status: "to do", text: d("One named person is responsible for the system after launch.", "A named accountable owner with authority over scope, risk acceptance and shutdown.") },
    ...(personal ? [{ title: "Data protection impact assessment", status: "to do" as const, text: d("Assess the privacy risks before you start, and again when things change.", "Complete a DPIA; involve the data protection officer; record mitigations.") }] : []),
    { title: "Human oversight", status: ids.has("ui-review") ? "in design" : p.stakes === "low" ? "in design" : "to do", text: d("A trained person can review, correct and stop the system.", "Defined oversight roles with the ability to override, pause and escalate.") },
    { title: "Logging and audit trail", status: ids.has("audit") || ids.has("observability") ? "in design" : "to do", text: d("What the system did can be reconstructed afterwards.", "Traceable logs of inputs, outputs, model and prompt versions.") },
    { title: "Evaluation set and release gates", status: ids.has("eval") ? "in design" : "to do", text: d("A fixed test set decides whether a change can be released.", "Golden set and regression thresholds gating every release.") },
    ...(plan.llm ? [{ title: "Supplier terms and due diligence", status: "to do" as const, text: d("Contracts say your data is not used for training, and say where it is processed.", "DPAs, no-training and residency terms, sub-processor list, exit plan.") }] : []),
    ...(tier !== "minimal" && plan.llm && people ? [{ title: "Tell people they are dealing with AI", status: "to do" as const, text: d("Say so clearly in the interface or at the start of a call.", "Disclosure in UI and call scripts; label generated content.") }] : []),
    { title: "Staff training", status: "to do", text: d("The people running and using it understand what it can and cannot do.", "AI literacy training for operators and reviewers.") },
    { title: "Incident process", status: "to do", text: d("Everyone knows how to report a problem and who acts on it.", "Incident classification, escalation, regulator notification and rollback procedure.") },
    ...(ind.regs[0] ? [{ title: `Sector: ${ind.regs[0].name.split(" (")[0]}`, status: "to do" as const, text: ind.regs[0].actions }] : []),
  ];

  return {
    tier, reasons: shown, obligations, regs: ind.regs, frameworks, checklist,
    prohibited: d("Check that your use does not fall into a banned practice, such as scoring people's social behaviour, manipulating them, or recognising emotions at work or school.", "Screen against the prohibited practices (social scoring, manipulative or exploitative techniques, emotion recognition in workplace and education, untargeted facial-image scraping, biometric categorisation by sensitive traits)."),
    roles: d("You will most likely count as the organisation 'using' the system. If you build and release it under your own name you may count as its 'provider', with heavier duties. Your AI supplier has its own duties too.", "You are probably a deployer; if you place a system on the market or put it into service under your name you are a provider. General-purpose model providers carry separate obligations."),
  };
}
