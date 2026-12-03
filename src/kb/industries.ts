import { d, type Dual } from "./types";

/** A rule, standard or law that may apply. Wording is deliberately cautious: scope depends on country and use. */
export interface Reg { id: string; name: string; scope: Dual; actions: Dual }

export interface Industry {
  id: string;
  label: string;
  blurb: Dual;
  /** Starting answers used when a question is skipped. Anything the person answers wins. */
  defaults: Record<string, string | string[]>;
  /** Extra parts this sector's plans always include. */
  parts: string[];
  /** Typical fully-loaded cost of an hour of staff time. A placeholder for the value estimate. */
  hourlyCost: number;
  /** Sector-specific measures people often care about. */
  outcomes: Dual[];
  regs: Reg[];
}

export const INDUSTRIES: Industry[] = [
  {
    id: "general", label: "Another sector, or not sure", hourlyCost: 40, parts: [], defaults: {},
    blurb: d("No sector-specific rules are added.", "No sector pack applied."),
    outcomes: [d("Hours saved per month", "Handling time per task"), d("Fewer mistakes and reworks", "Error and rework rate")],
    regs: [],
  },
  {
    id: "healthcare", label: "Healthcare and life sciences", hourlyCost: 55, parts: ["clinical-safety", "ehr-integration"],
    defaults: { sensitivity: "regulated", stakes: "high", oversight: "always", hosting: "private" },
    blurb: d("Hospitals, clinics, pharmacies, medical research. Strict privacy, and patient safety comes first.", "Providers, payers, pharma and medtech. Special-category data, clinical safety and device regulation."),
    outcomes: [d("Clinician time given back to patients", "Documentation minutes per encounter"), d("Fewer coding or admin errors", "Coding accuracy and claim denial rate"), d("Shorter waits for patients", "Time to appointment or triage")],
    regs: [
      { id: "hipaa-gdpr", name: "Health privacy law (for example HIPAA in the US, GDPR special-category data in Europe)", scope: d("Health records are among the most protected data there is, and there are strict rules on who may see them and where they may be processed.", "Protected health information and special-category data: lawful basis, minimum necessary, business associate or processor agreements, breach notification, residency."), actions: d("Sign the right data-protection contracts with every supplier, keep data inside approved regions, and log who accessed what.", "Execute BAAs or DPAs, restrict regions, enforce least privilege, log access, run a DPIA, and test de-identification.") },
      { id: "device", name: "Medical device rules (for example EU MDR, FDA software as a medical device)", scope: d("If the AI helps decide diagnosis or treatment, it may count as a medical device and need approval before use.", "Software intended for diagnosis, prognosis or treatment decisions can be regulated as a device, with classification, clinical evaluation and post-market duties."), actions: d("Decide early whether it is a device. If it only drafts admin text, say so clearly and keep it that way.", "Determine intended purpose and classification before design; keep scope to non-device functions or plan the regulatory pathway.") },
      { id: "clinical-safety", name: "Clinical safety standards (for example DCB0129 and DCB0160 in England)", scope: d("Health organisations are expected to show that new IT has been assessed for risk to patients.", "Manufacturer and deployer clinical risk management: hazard log, safety case and a named clinical safety officer."), actions: d("Name a clinical safety lead, keep a list of what could go wrong for patients, and have it reviewed.", "Appoint a CSO, maintain a hazard log and safety case, and re-assess on every material change.") },
      { id: "records", name: "Clinical records retention", scope: d("Notes and records must be kept, corrected and deleted according to health record rules.", "Statutory retention and amendment requirements for clinical records, including AI-generated content that enters them."), actions: d("Make sure AI-written text is clearly marked and is only added to the record after a clinician approves it.", "Label provenance of generated content and require clinician attestation before write-back.") },
    ],
  },
  {
    id: "finance", label: "Banking and financial services", hourlyCost: 65, parts: ["model-risk", "explainability"],
    defaults: { sensitivity: "regulated", stakes: "high", oversight: "sampled", hosting: "private" },
    blurb: d("Banks, lenders, payments, investment firms. Heavy regulation, and customers must be treated fairly.", "Retail and wholesale banking, lending, payments and asset management. Model risk, conduct and operational resilience."),
    outcomes: [d("Fraud caught earlier", "Fraud detection rate at fixed false-positive rate"), d("Faster customer checks and onboarding", "Onboarding and KYC turnaround time"), d("Fewer manual reviews", "Alert-to-case conversion rate")],
    regs: [
      { id: "model-risk", name: "Model risk management (for example SR 11-7 in the US, SS1/23 in the UK)", scope: d("Regulators expect banks to keep a register of their models, test them independently and show they are controlled.", "Supervisory expectations for model inventory, validation independent of development, ongoing monitoring and governance of model changes."), actions: d("Add every AI model to the model register, have someone independent test it, and set limits on where it can be used.", "Register in the model inventory, tier by materiality, obtain independent validation, define performance triggers and document limitations.") },
      { id: "automated-decisions", name: "Automated decisions and fair treatment (GDPR Article 22, fair lending, consumer duty)", scope: d("People have rights when a decision about them is made by a machine, and firms must show customers were treated fairly.", "Rights to human intervention and explanation for solely automated decisions with significant effect; conduct and anti-discrimination duties."), actions: d("Keep a person able to review and change decisions, and be able to explain a decision in plain words.", "Provide human review route, reason codes and adverse-action explanations; test outcomes for disparate impact.") },
      { id: "resilience", name: "Operational resilience (for example DORA in the EU)", scope: d("Financial firms must show they can keep working, and manage risk from outside suppliers such as AI providers.", "ICT risk management, incident reporting, testing and third-party risk, including concentration risk in cloud and model providers."), actions: d("Keep a list of suppliers, plan for them failing and test the plan.", "Register ICT third parties, define exit and substitution strategies, and include the AI stack in resilience testing.") },
      { id: "aml", name: "Anti-money-laundering and know-your-customer duties", scope: d("Checks on customers and suspicious activity are legal duties, and the records must be kept.", "KYC/CDD, transaction monitoring and suspicious activity reporting obligations; records retention."), actions: d("Use AI to help, but keep the compliance team accountable for the decision to report.", "Keep human accountability for SAR decisions; retain evidence; tune thresholds with documented rationale.") },
      { id: "pci", name: "Payment card data security (PCI DSS)", scope: d("Card numbers must never be exposed to systems that are not set up to protect them.", "Cardholder data must be kept out of prompts, logs and indexes unless the environment is in PCI scope."), actions: d("Keep card numbers out of the AI completely.", "Tokenise or redact PANs before any model call; exclude from retrieval and logs.") },
    ],
  },
  {
    id: "insurance", label: "Insurance", hourlyCost: 50, parts: ["model-risk", "explainability"],
    defaults: { sensitivity: "regulated", stakes: "high", oversight: "sampled", hosting: "private" },
    blurb: d("Insurers, brokers and claims handlers. Decisions about people's cover and claims must be fair and explainable.", "Underwriting, pricing, claims and distribution. Fairness, explainability and governance of models."),
    outcomes: [d("Claims settled faster", "Claim cycle time"), d("Better targeting of investigations", "Referral precision for investigation"), d("Underwriters' time freed for hard cases", "Straight-through-processing rate")],
    regs: [
      { id: "fair-treatment", name: "Fair treatment and anti-discrimination in pricing and claims", scope: d("Using AI to price cover or decide claims must not unfairly disadvantage groups of people.", "Pricing and claims models must avoid prohibited and proxy discrimination and support fair-value and fair-treatment obligations."), actions: d("Check results for different groups of customers and keep records of how decisions are reached.", "Test outcomes by protected group and proxies; document variables, rationale and approvals.") },
      { id: "model-governance", name: "Model and AI governance expectations (for example NAIC AI model bulletin, Solvency II governance)", scope: d("Insurance regulators expect clear accountability for AI used in decisions, including AI bought from suppliers.", "Governance programmes covering model inventory, validation, third-party oversight and board accountability."), actions: d("Name an accountable owner, keep a register of AI uses and review suppliers.", "Maintain an AI systems inventory with owners, validation evidence and vendor due diligence.") },
      { id: "automated-decisions", name: "Automated decisions (GDPR Article 22) and customer explanations", scope: d("Customers can ask for a person to review an automated decision and to understand it.", "Safeguards for significant automated decisions: human intervention, contestation and meaningful information."), actions: d("Provide a clear route to a human reviewer and keep the reasons for each decision.", "Implement reason codes, appeal workflow and records of logic involved.") },
      { id: "eu-ai-act-ins", name: "EU AI Act, for risk assessment and pricing in life and health insurance", scope: d("In the EU, AI used to assess risk and set prices for life and health cover is treated as high-risk.", "Annex III lists risk assessment and pricing for life and health insurance as high-risk use."), actions: d("If this applies, plan for extra testing, documentation and human oversight from the start.", "Plan for the high-risk obligations: risk management, data governance, logging, oversight and conformity assessment.") },
    ],
  },
  {
    id: "retail", label: "Retail and e-commerce", hourlyCost: 28, parts: ["catalogue"],
    defaults: { users: "customers", volume: "large", sensitivity: "personal", stakes: "low", languages: "few" },
    blurb: d("Shops, online stores and consumer brands. Lots of customers, and trust and convenience matter most.", "Merchandising, search, support and supply chain at consumer scale; personalisation and privacy."),
    outcomes: [d("More customers finding and buying what they want", "Search-to-purchase conversion and average order value"), d("Fewer support contacts", "Contact deflection and first-contact resolution"), d("Less stock wasted", "Forecast accuracy and stock-out rate")],
    regs: [
      { id: "privacy-profiling", name: "Consumer privacy and profiling (GDPR, ePrivacy, CCPA and similar)", scope: d("Personalising offers uses personal data, and people have rights to know about it, opt out and see what you hold.", "Lawful basis or consent for profiling and marketing, opt-out and data subject rights, cookie rules."), actions: d("Be clear what you use, get consent where needed and make opting out easy.", "Document lawful basis, honour consent signals, support access and deletion requests, and minimise data used for personalisation.") },
      { id: "consumer-protection", name: "Consumer protection and advertising rules", scope: d("What your assistant says about products, prices and returns counts as what you said.", "Claims, pricing and promotions generated by AI are the retailer's responsibility under consumer-protection and advertising law."), actions: d("Check that price and policy answers come from your real data, and keep records.", "Ground price, availability and policy answers in authoritative feeds; log outputs; prohibit unsupported claims.") },
      { id: "pci-retail", name: "Payment card data security (PCI DSS)", scope: d("Card details must never reach the AI.", "Keep cardholder data out of prompts, logs and indexes."), actions: d("Keep card numbers out of any chat or form that feeds the AI.", "Redact and tokenise PANs at the edge; scope the AI outside the cardholder data environment.") },
      { id: "accessibility", name: "Accessibility requirements", scope: d("Chat tools and voice assistants must be usable by disabled customers too.", "Accessibility law and standards (for example WCAG 2.2, European Accessibility Act) apply to digital services."), actions: d("Test with assistive technology and offer a human alternative.", "Test chat and voice interfaces against WCAG and offer a non-AI channel.") },
    ],
  },
  {
    id: "public", label: "Government and public sector", hourlyCost: 35, parts: ["transparency-record"],
    defaults: { users: "customers", sensitivity: "personal", stakes: "high", oversight: "always", hosting: "private", languages: "few", timeline: "year" },
    blurb: d("Councils, agencies and public bodies. Decisions affect people's rights, and the public expects openness.", "Central and local government and agencies: procurement, transparency, equality and records duties."),
    outcomes: [d("Faster, fairer service for residents", "Time to resolve a case or enquiry"), d("Staff time moved to complex cases", "Share of cases handled without rework"), d("Easier access to services", "Channel shift and completion rate")],
    regs: [
      { id: "transparency", name: "Algorithmic transparency and public-sector AI duties (for example the UK ATRS, EU AI Act for public bodies)", scope: d("Public bodies are expected to tell people when and how algorithms are used, and some must publish it.", "Transparency records, fundamental-rights impact assessment for certain deployers, and registration of high-risk systems."), actions: d("Publish a plain description of what the system does and who is accountable.", "Prepare a transparency record, an impact assessment and registration entries where required.") },
      { id: "equality", name: "Equality and non-discrimination duties", scope: d("Public bodies must be able to show that a new service does not unfairly disadvantage groups.", "Public-sector equality duties require impact assessment and monitoring across protected characteristics."), actions: d("Do an equality impact assessment and monitor results by group.", "Run an equality impact assessment; evaluate and monitor outcomes by protected characteristic.") },
      { id: "procurement", name: "Public procurement and supplier rules", scope: d("Buying AI services usually has to follow formal procurement rules.", "Procurement law and frameworks affect vendor selection, contract terms and lock-in."), actions: d("Involve procurement early and write exit and data-ownership terms into contracts.", "Use compliant frameworks; specify data ownership, audit rights, portability and exit in contracts.") },
      { id: "records-foi", name: "Records management and freedom of information", scope: d("What the AI says and decides may be requested by the public and must be kept properly.", "Outputs and logs can be public records or subject to disclosure requests; retention schedules apply."), actions: d("Keep logs in line with your records policy and assume they could be requested.", "Align log retention with records schedules and design for disclosure and redaction.") },
      { id: "accessibility-pub", name: "Public-sector accessibility regulations", scope: d("Public services must be accessible, including any chat or voice tool.", "Accessibility regulations (for example WCAG 2.2 AA) apply to public-sector digital services."), actions: d("Test with disabled users and keep a human alternative.", "Test against WCAG 2.2 AA and publish an accessibility statement.") },
    ],
  },
  {
    id: "manufacturing", label: "Manufacturing and logistics", hourlyCost: 38, parts: ["edge-runtime", "sensor-feed"],
    defaults: { users: "staff", sensitivity: "internal", stakes: "medium", hosting: "private", knowledge: ["db"] },
    blurb: d("Factories, warehouses and supply chains. Machines and sensors produce the data, and safety on the floor matters.", "Industrial operations: sensor and machine data, edge inference, quality and safety systems."),
    outcomes: [d("Less unplanned downtime", "Unplanned downtime hours and mean time between failures"), d("Fewer defects reaching customers", "Escape rate and scrap rate"), d("Better use of stock and transport", "Forecast error and on-time-in-full")],
    regs: [
      { id: "machinery-safety", name: "Machinery and functional safety (for example the EU Machinery Regulation, ISO 13849, IEC 61508)", scope: d("If an AI could affect how a machine behaves around people, it falls under safety rules and needs formal safety engineering.", "AI that influences safety functions needs functional-safety assurance; machine learning is difficult to certify, so keep it out of safety-critical loops."), actions: d("Keep the AI advisory only. Safety stops and limits stay in certified, conventional controls.", "Keep ML outside the safety function; use it for monitoring and recommendation; retain deterministic interlocks.") },
      { id: "ot-security", name: "Industrial cybersecurity (for example IEC 62443, NIS2)", scope: d("Connecting factory systems to AI widens the attack surface, and a breach can stop production.", "Segmentation, secure remote access and patching for OT networks; incident reporting duties for essential entities."), actions: d("Keep the factory network separate and send data out through a controlled gateway.", "Segment OT/IT, use one-way gateways or brokers, and apply zero-trust access to edge devices.") },
      { id: "product-liability", name: "Product liability and quality records", scope: d("If AI is used to inspect or release products, you must still be able to show the checks were sound.", "Quality management systems (for example ISO 9001, IATF 16949) and product-liability law require traceable inspection records."), actions: d("Keep traceable records and a person accountable for release decisions.", "Log inspection results with model versions; validate against golden samples; retain human release authority.") },
      { id: "worker", name: "Worker monitoring and consultation rules", scope: d("Using cameras or sensors that capture workers raises privacy and consultation duties.", "Employee monitoring and data-protection rules apply to cameras and wearables; works-council consultation may be required."), actions: d("Point cameras at the product, not the people, and talk to staff representatives early.", "Scope sensing to equipment, minimise personal data, run a DPIA and consult workforce representatives.") },
    ],
  },
];

export const industryById = (id: string): Industry => INDUSTRIES.find((i) => i.id === id) ?? INDUSTRIES[0];
