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
  /** When the EU AI Act's rules start to apply, as understood on the review date. */
  timing: Dual;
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
  { title: "Conformity assessment and registration", text: d("Complete the required checks before launch, and register the system where the law asks. This is mainly the builder's job.", "Provider duty: conformity assessment (mostly internal control for Annex III uses), declaration and CE marking where applicable, and registration in the EU database.") },
  { title: "Monitoring after launch and incident reporting", text: d("Keep watching how it performs in real use, and report serious incidents. The builder reports to the authorities, and users must pass problems on to the builder.", "Providers run post-market monitoring and report serious incidents to market surveillance authorities (Articles 72 and 73). Deployers inform the provider and authorities of serious incidents (Article 26).") },
  { title: "Duties as the organisation using it", text: d("Use it as instructed, keep a trained person in charge, keep logs, tell people affected, and for some organisations (public bodies, public-service providers, and lenders or life and health insurers using the listed systems) assess the impact on people's rights first.", "Deployer duties (Article 26): use per instructions, assign competent oversight, retain logs (at least six months), inform affected persons. A fundamental-rights impact assessment (Article 27) applies only to public bodies, private entities providing public services, and deployers of Annex III credit-scoring or life and health insurance systems.") },
];
const LIMITED: Obligation[] = [
  { title: "Tell people it is AI", text: d("If people chat or speak with your AI, tell them it is an AI unless that is obvious.", "Article 50(1), a provider duty: systems that interact directly with people must be designed so they are informed it is AI, unless obvious to a reasonably well-informed person. A business that builds its own chatbot is usually the provider.") },
  { title: "Mark and label AI-generated content", text: d("AI-made images, audio, video and text should be marked as AI-generated in a way machines can detect (the builder's job). If you publish deepfakes, or AI-written text to inform the public on matters of public interest, you must say so (the publisher's job), unless a person has reviewed it and takes editorial responsibility.", "Article 50(2), provider: mark synthetic audio, image, video and text outputs in a machine-readable, detectable way. Article 50(4), deployer: disclose deepfakes and AI-generated text published to inform the public on matters of public interest, unless human review or editorial control applies. Ordinary marketing copy, emails and chat replies are not covered by 50(4).") },
];
const MINIMAL: Obligation[] = [
  { title: "AI literacy", text: d("Take steps to help the people who build and use your AI understand it. This applies to everyone who builds or uses AI in the EU.", "Article 4 applies to all providers and deployers. Since the 2026 AI Omnibus it asks them to take measures to support AI literacy rather than to guarantee a specific level of it. Separately, people overseeing high-risk systems must be competent and trained.") },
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
    reasons.push({ certainty: any(goals, ["classify", "predict", "vision"]) ? "likely" : "possible", text: d("AI that supports diagnosis, triage or treatment choices is often regulated as a medical device, which can place it in the Act's high-risk group. That depends on its stated purpose and risk class.", "Software intended for diagnosis, triage or treatment is often a regulated medical device. If it needs third-party conformity assessment, it is high-risk through Annex I (Article 6(1)), currently applying from 2 August 2028. Emergency-call triage is separately listed in Annex III. Many software devices are lower class and may not qualify.") });
  }
  if ((p.industry === "finance" || p.industry === "insurance") && people && p.stakes !== "low" && any(goals, ["predict", "classify"])) {
    reasons.push({ certainty: "likely", text: p.industry === "insurance"
      ? d("Assessing risk and setting prices for life and health cover for individuals is a named high-risk use. Other kinds of insurance, and claims or fraud work, are not automatically high-risk.", "Annex III point 5(c) lists risk assessment and pricing for natural persons in life and health insurance. Motor, property and other lines are not listed. The result depends on the actual use.")
      : d("Scoring individuals' creditworthiness or deciding who gets credit is a named high-risk use. Fraud detection on its own is treated differently, and so is lending to businesses.", "Annex III point 5(b) lists creditworthiness evaluation and credit scoring of natural persons as high-risk; fraud detection is expressly carved out, and business credit is not covered.") });
  }
  if (p.industry === "public" && p.stakes !== "low" && any(goals, ["classify", "predict", "automate", "extract"])) {
    reasons.push({ certainty: p.stakes === "high" ? "likely" : "possible", text: d("Systems that help decide who gets public benefits, services or support are named high-risk uses, and public bodies must assess the impact on people's rights first.", "Annex III point 5(a) covers evaluation of eligibility for essential public benefits and services; public-body deployers also owe a fundamental-rights impact assessment (Article 27) and registration (Article 49).") });
  }
  if (p.industry === "manufacturing" && (p.integration === "actions" || plan.archetypes.some((a) => a.id === "agent")) && any(goals, ["vision", "predict", "detect", "automate"])) {
    reasons.push({ certainty: "possible", text: d("If the AI forms part of a machine's safety function, the machinery safety rules apply. In the EU these are handled through the Machinery Regulation, which applies from 20 January 2027, rather than directly through the AI Act's high-risk list.", "Following the 2026 AI Omnibus, machinery was moved out of the AI Act's direct Annex I high-risk list. AI safety requirements for machinery are to come through the Machinery Regulation (EU) 2023/1230. Other regulated products (for example toys, lifts, radio equipment) may still follow the Annex I route. Check the rules for your product.") });
  }
  if (!["healthcare", "finance", "insurance", "public"].includes(p.industry) && p.stakes === "high" && people && any(goals, ["classify", "predict", "detect", "extract"])) {
    reasons.push({ certainty: "possible", text: d("Decisions about people in areas like hiring, education, essential services or credit may be high-risk. Check whether yours falls into one of them. Profiling people always counts.", "Check Annex III categories (employment, education, essential services, credit, law enforcement, migration, justice) against the intended purpose. The Article 6(3) exemption for narrow procedural tasks does not apply where the system profiles people.") });
  }
  if (goals.includes("coach") && p.users !== "staff" && p.stakes !== "low") {
    reasons.push({ certainty: "possible", text: d("Tools that assess learners, or decide who gets access to education or training, are high-risk. Tutoring that only helps people learn is usually not.", "Education and vocational training uses that evaluate learning outcomes or steer admission are high-risk; pure tutoring support generally is not.") });
  }

  let tier: AiActTier = "minimal";
  const limited: Reason[] = [];
  if (plan.llm && (p.users === "customers" || p.users === "both")) limited.push({ certainty: "likely", text: d("People will be dealing with an AI directly, so they must be told.", "Natural persons interact with an AI system, triggering the disclosure duty.") });
  if (goals.includes("voice")) limited.push({ certainty: "likely", text: d("Callers should be told they are speaking to an AI, and synthetic voices should be marked as AI-generated.", "Voice interaction triggers the Article 50(1) disclosure; synthetic audio output requires machine-readable marking under Article 50(2) (a provider duty).") });
  if (goals.includes("generate") || goals.includes("translate")) limited.push({ certainty: "possible", text: d("Content the AI creates may need to be marked or labelled. The duty depends on whether you are building the tool or publishing its output.", "Providers must mark synthetic outputs (Article 50(2)). Deployers must disclose deepfakes and AI text published to inform the public on matters of public interest (Article 50(4)), unless there is human editorial control.") });
  if (reasons.length) tier = "high";
  else if (limited.length) tier = "limited";
  const shown = tier === "high" ? reasons : tier === "limited" ? limited : [{ certainty: "likely" as const, text: d("Nothing in your answers points to a regulated use, and people are not interacting with it directly.", "No Annex III use case or transparency trigger is evident from the stated purpose.") }];
  const obligations = tier === "high" ? [...HIGH, ...LIMITED.slice(0, plan.llm && people ? 1 : 0), ...MINIMAL.slice(0, 1)] : tier === "limited" ? [...LIMITED.filter((_, i) => i === 0 || goals.some((g) => ["generate", "translate"].includes(g))), ...MINIMAL.slice(0, 1)] : MINIMAL;

  const part = (id: string): Control["status"] => (ids.has(id) ? "design" : "add");
  const personal = p.sensitivity !== "public" && p.sensitivity !== "internal";
  const frameworks: Framework[] = [];
  frameworks.push({
    id: "nist", name: "NIST AI Risk Management Framework", need: "recommended",
    why: d("A widely used, voluntary framework of good practice for managing AI risk, organised as Govern, Map, Measure and Manage. NIST has said it is being revised.", "Voluntary US framework (AI RMF 1.0, January 2023, with a Generative AI Profile, NIST AI 600-1, July 2024), widely referenced internationally: Govern, Map, Measure, Manage functions. NIST has announced a revision."),
    controls: [
      { ref: "Govern", status: "org", text: d("Name an accountable owner and agree an AI policy. Governance runs through the whole lifecycle.", "Culture, accountability, policies and oversight across the whole lifecycle.") },
      { ref: "Map", status: "org", text: d("Write down the purpose, the people affected and the possible harms before building.", "Document context, intended use, stakeholders and potential impacts (the Discover phase).") },
      { ref: "Measure", part: "eval", status: part("eval"), text: d("Test it against real examples, including bias and failure cases.", "Evaluate against a golden set including robustness, bias and safety slices.") },
      { ref: "Measure", part: "observability", status: part("observability"), text: d("Monitor quality and cost in live use.", "Continuous production monitoring of quality, drift and cost.") },
      { ref: "Manage", part: "feedback", status: p.users === "systems" ? "org" : part("feedback"), text: d("Collect problems from users and act on them.", "Feedback and incident loop feeding risk treatment.") },
    ],
  });
  frameworks.push({
    id: "iso42001", name: "ISO/IEC 42001 (AI management system)", need: p.users === "customers" || p.users === "both" || p.stakes === "high" ? "recommended" : "if applicable",
    why: d("A certifiable standard for running AI responsibly across an organisation. Certification is optional and done by an accredited body. Customers may ask whether you meet it. It is not a legal requirement.", "ISO/IEC 42001:2023, a certifiable AI management-system standard, analogous to ISO 27001. Companion guidance exists for impact assessment (ISO/IEC 42005) and for certification bodies (ISO/IEC 42006). The rows below are plain-language themes, not clause numbers."),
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
      why: d("Applies whenever the system handles information about identifiable people. The detail differs between the EU and the UK.", "Applies to processing of personal data; special-category data and automated decisions carry extra duties. The UK reformed its automated-decision rules in 2026, so EU and UK requirements differ."),
      controls: [
        { ref: "Impact assessment", status: "org", text: d("Do a data protection impact assessment before launch. It is required where processing is likely to be high-risk, and good practice for most AI projects using personal data.", "A DPIA is mandatory where processing is likely to result in high risk (Article 35, for example large-scale special-category data or profiling with significant effects), and prudent for most AI projects using personal data.") },
        { ref: "Minimise and protect", part: "pii", status: part("pii"), text: d("Collect only what is needed, hide personal details and set retention limits.", "Data minimisation, redaction, retention limits and purpose limitation.") },
        { ref: "Suppliers", status: "org", text: d("Sign data-processing contracts that forbid training on your data.", "Processor agreements with no-training terms, sub-processor review and transfer safeguards.") },
        { ref: "Automated decisions", part: "ui-review", status: part("ui-review"), text: d("If a decision is made entirely by a machine and significantly affects someone, let them ask for a human to look at it, give their view and challenge it. A person who just rubber-stamps the result does not count.", "Human intervention, the right to express a view and to contest, for solely automated significant decisions (EU Article 22; UK Articles 22A to 22D). Token human review may not take a decision outside Article 22.") },
        { ref: "People's rights", part: "audit", status: part("audit"), text: d("Be able to find, correct and delete a person's data when asked.", "Support access, rectification and erasure requests, including in logs and indexes.") },
      ],
    });
  }
  frameworks.push({
    id: "soc2", name: "SOC 2 or ISO 27001 security assurance", need: p.users === "customers" || p.users === "both" ? "recommended" : "if applicable",
    why: d("Business customers often ask for independent proof that your security is sound. A SOC 2 report is an auditor's opinion, and ISO 27001 is a certification. Neither is specific to AI.", "Independent assurance of security: a SOC 2 report (an auditor's attestation against the AICPA Trust Services Criteria) or ISO/IEC 27001 certification. Neither is AI-specific; ISO/IEC 42001 is the AI-specific counterpart."),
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
    ...(personal ? [{ title: "Data protection impact assessment", status: "to do" as const, text: d("Assess the privacy risks before you start, and again when things change. Legally required where the risk is likely to be high; sensible otherwise.", "Complete a DPIA where processing is likely high-risk (and as good practice otherwise); involve the data protection officer; record mitigations.") }] : []),
    { title: "Human oversight", status: ids.has("ui-review") ? "in design" : p.stakes === "low" ? "in design" : "to do", text: d("A trained person can review, correct and stop the system.", "Defined oversight roles with the ability to override, pause and escalate.") },
    { title: "Logging and audit trail", status: ids.has("audit") || ids.has("observability") ? "in design" : "to do", text: d("What the system did can be reconstructed afterwards.", "Traceable logs of inputs, outputs, model and prompt versions.") },
    { title: "Evaluation set and release gates", status: ids.has("eval") ? "in design" : "to do", text: d("A fixed test set decides whether a change can be released.", "Golden set and regression thresholds gating every release.") },
    ...(plan.llm ? [{ title: "Supplier terms and due diligence", status: "to do" as const, text: d("Contracts say your data is not used for training, and say where it is processed.", "DPAs, no-training and residency terms, sub-processor list, exit plan.") }] : []),
    ...(tier !== "minimal" && plan.llm && people ? [{ title: "Tell people they are dealing with AI", status: "to do" as const, text: d("Say so clearly in the interface or at the start of a call, unless it is obvious.", "Disclosure in UI and call scripts; mark generated content where you are the provider.") }] : []),
    { title: "Staff training", status: "to do", text: d("The people running and using it understand what it can and cannot do.", "AI literacy measures for operators and reviewers (EU AI Act Article 4).") },
    { title: "Incident process", status: "to do", text: d("Everyone knows how to report a problem and who acts on it.", "Incident classification, escalation, regulator notification and rollback procedure.") },
    ...(ind.regs[0] ? [{ title: `Sector: ${ind.regs[0].name.split(" (")[0]}`, status: "to do" as const, text: ind.regs[0].actions }] : []),
  ];

  return {
    tier, reasons: shown, obligations, regs: ind.regs, frameworks, checklist,
    prohibited: d("Check that your use does not fall into a banned practice, such as scoring people's social behaviour or characteristics, manipulating or exploiting them, predicting crime from a person's profile alone, recognising emotions at work or school, or creating non-consensual sexual images (banned from 2 December 2026).", "Screen against Article 5 prohibited practices: manipulative or deceptive techniques, exploiting vulnerabilities, social scoring, predicting criminal offences solely from profiling, untargeted facial-image scraping, emotion inference in workplace and education (medical and safety exceptions), biometric categorisation by sensitive traits, real-time remote biometric identification for law enforcement, and, from 2 December 2026, generating non-consensual intimate imagery or child sexual abuse material."),
    roles: d("If you are building a system and will put it into use, you are probably its 'provider', even when only your own staff use it. If you buy and use someone else's system, you are probably a 'deployer'. Providers have the heavier duties. Check this with a lawyer.", "A business that builds an AI system and puts it into service under its own name, even for internal use, is likely a provider. One that uses another's system is a deployer. A deployer can become a provider (Article 25) by putting its name on a high-risk system, substantially modifying it or changing its purpose. General-purpose model providers carry separate obligations (Chapter V)."),
    timing: d("EU AI Act dates as we understand them: bans and AI literacy have applied since February 2025, and the transparency rules since August 2026. The rules for high-risk systems have been postponed to 2 December 2027 for the listed uses (such as credit, jobs and education) and 2 August 2028 for AI built into regulated products. Dates have already changed once, so check before planning around them.", "As amended by the 2026 AI Omnibus (reported as Regulation (EU) 2026/1744, in force 27 July 2026): Article 5 bans and Article 4 literacy from 2 Feb 2025; general-purpose model rules from 2 Aug 2025; Article 50 transparency from 2 Aug 2026 (legacy-system marking by 2 Dec 2026); Annex III high-risk obligations from 2 Dec 2027; Annex I product-embedded obligations from 2 Aug 2028. Confirm on the European Commission AI Act page."),
  };
}
