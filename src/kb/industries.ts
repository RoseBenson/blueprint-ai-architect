import { d, type Dual } from "./types";

/** When the sector rules below were last checked against public sources. Rules change, so this date matters. */
export const REGS_REVIEWED = "3 December 2026";

/** How well a rule's wording could be checked: "primary" means an official page or legal text was read, "secondary" means law-firm or news summaries only, "memory" means not re-checked. */
export type Confidence = "primary" | "secondary" | "memory";

/** A rule, standard or law that may apply. Wording is deliberately cautious: scope depends on country and use. */
export interface Reg {
  id: string;
  name: string;
  scope: Dual;
  actions: Dual;
  /** Where it applies. Most rules here are tied to a country or region. */
  where: string;
  /** Something recently changed or still pending that a reader should check. */
  watch?: string;
  verified: Confidence;
  /** Public sources used when the wording was checked. */
  sources: string[];
}

export interface Industry {
  id: string;
  label: string;
  blurb: Dual;
  /** Starting answers used when a question is skipped. Anything the person answers wins. */
  defaults: Record<string, string | string[]>;
  /** Extra parts this sector's plans always include. */
  parts: string[];
  /** Typical fully-loaded cost of an hour of staff time. A placeholder for the value estimate, not a statistic. */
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
      {
        id: "hipaa-gdpr", name: "Health privacy law (for example HIPAA in the US, GDPR special-category data in Europe and the UK)",
        scope: d("Health records are among the most protected data there is. There are strict rules on who may see them, why, and where they are processed. The rules differ by country and by your role.", "Health data is protected health information under HIPAA and special-category data under GDPR and UK GDPR: lawful basis plus an Article 9 condition, minimum necessary use (with exceptions), business associate or processor agreements, breach notification, and residency."),
        actions: d("Sign the right data-protection contract with every supplier, keep data in approved regions, limit who can see it, log access, and check your national or state rules on reporting a breach.", "Where HIPAA applies, execute BAAs; where GDPR applies, execute Article 28 processor agreements. Restrict regions, enforce least privilege, log access, run a DPIA, test de-identification, and check state or national breach-notice rules (contracts and laws can be stricter than HIPAA's 60-day outer limit)."),
        where: "US (HIPAA), EU and UK (GDPR)", verified: "primary",
        watch: "The US HIPAA Security Rule overhaul proposed in January 2025 is not final. The current rule still applies.",
        sources: ["https://www.law.cornell.edu/cfr/text/45/164.502", "https://www.law.cornell.edu/cfr/text/45/164.410"],
      },
      {
        id: "device", name: "Medical device rules (for example EU MDR, UK MDR 2002, FDA software rules)",
        scope: d("If the AI helps decide diagnosis or treatment, it may count as a medical device and need approval before use. Tools that only handle admin or drafting are normally outside these rules.", "Software intended to diagnose, predict or guide treatment may be regulated as a device. What counts depends on the manufacturer's stated intended purpose and on local exemptions. In the US, clinician-facing decision support can fall outside the device definition only if all four statutory criteria are met, including that the clinician can independently review the basis for the advice."),
        actions: d("Decide early what the tool is for. If it only drafts admin text, say so clearly and keep it that way. Get regulatory advice before building anything that interprets patient data.", "Fix the intended purpose and classification before design. Keep scope to non-device functions, or plan the regulatory pathway with specialist advice. Check automation-bias risk where users may over-rely on output."),
        where: "EU, UK and US (each differs)", verified: "primary",
        watch: "FDA clinical decision support guidance was reissued in January 2026. A European Commission proposal to change the EU software classification rule (Rule 11) is still being negotiated. Do not treat it as law.",
        sources: ["https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software", "https://health.ec.europa.eu/latest-updates/update-mdcg-2019-11-rev1-qualification-and-classification-software-regulation-eu-2017745-and-2025-06-17_en"],
      },
      {
        id: "clinical-safety", name: "Clinical safety standards (DCB0129 and DCB0160, England)",
        scope: d("In England, suppliers of health IT and the organisations that use it must show the system has been assessed for risk to patients. The standards are being reviewed. Other countries and UK nations have different rules.", "In England, DCB0129 applies to manufacturers and DCB0160 to deploying organisations: clinical risk management, a named clinical safety officer, a hazard log and a safety case. NHS England ran a national review consultation that closed in September 2026. No replacement has been published that we could find."),
        actions: d("Name a clinical safety lead, keep a list of what could go wrong for patients, and have it reviewed.", "Appoint a CSO, maintain a hazard log and safety case, and re-assess on every material change. Check the outcome of the national review before relying on current wording."),
        where: "England", verified: "primary",
        watch: "Under national review (consultation closed 11 September 2026). The outcome may change who must comply.",
        sources: ["https://www.engage.england.nhs.uk/patient-safety/national-review-of-clinical-risk-management-standa/"],
      },
      {
        id: "records", name: "Clinical records retention",
        scope: d("Notes and records must be kept, corrected and sometimes deleted according to the rules of your country or state. They differ widely.", "Retention, amendment and deletion of clinical records follow national or state law and guidance, which varies widely. HIPAA's six-year rule covers HIPAA documentation such as policies and training records. It is not a medical-record retention period. Health records often cannot simply be erased on request."),
        actions: d("Make sure AI-written text is clearly marked and is only added to the record after a clinician approves it. Check the retention rule for your country and record type before deciding how long outputs and logs are kept.", "Label provenance of generated content and require clinician attestation before write-back. Look up the retention schedule for your jurisdiction and record type before setting log and output retention."),
        where: "Varies by country and state", verified: "secondary",
        sources: ["https://digital.nhs.uk/data-and-information/information-governance/guidance/records-management-code-of-practice", "https://www.law.cornell.edu/cfr/text/45/164.530"],
      },
    ],
  },
  {
    id: "finance", label: "Banking and financial services", hourlyCost: 65, parts: ["model-risk", "explainability"],
    defaults: { sensitivity: "regulated", stakes: "high", oversight: "sampled", hosting: "private" },
    blurb: d("Banks, lenders, payments, investment firms. Heavy regulation, and customers must be treated fairly.", "Retail and wholesale banking, lending, payments and asset management. Model risk, conduct and operational resilience."),
    outcomes: [d("Fraud caught earlier", "Fraud detection rate at fixed false-positive rate"), d("Faster customer checks and onboarding", "Onboarding and KYC turnaround time"), d("Fewer manual reviews", "Alert-to-case conversion rate")],
    regs: [
      {
        id: "model-risk", name: "Model risk management (for example SR 26-2 in the US, which replaced SR 11-7 in April 2026; SS1/23 in the UK)",
        scope: d("Banking supervisors expect firms to keep a register of their models, test them in proportion to their risk and show they are controlled. The detail differs by country, and newer US guidance leaves the latest kinds of AI outside its scope.", "Supervisory expectations for model inventory, risk-tiered validation independent of development, ongoing monitoring and change governance. The April 2026 US guidance is risk-based, is described as non-enforceable, and states that generative and agentic AI are outside its scope. UK SS1/23 applies mainly to firms with internal-model approval. Apply your own governance to LLMs either way."),
        actions: d("Add every AI model to the model register, have someone independent test it in proportion to its risk, and set limits on where it can be used.", "Register in the model inventory, tier by materiality, obtain independent validation proportionate to tier, define performance triggers and document limitations. Treat LLM use as in scope of your own policy."),
        where: "US (SR 26-2, OCC 2026-13), UK (PRA SS1/23)", verified: "primary",
        watch: "SR 11-7 was superseded in April 2026. UK SS1/23 was amended with effect from 23 April 2026.",
        sources: ["https://www.federalreserve.gov/supervisionreg/srletters/SR2602.htm", "https://www.occ.gov/news-issuances/bulletins/2026/bulletin-2026-13.html", "https://www.bankofengland.co.uk/prudential-regulation/publication/2023/may/model-risk-management-principles-for-banks-ss"],
      },
      {
        id: "automated-decisions", name: "Automated decisions and fair treatment (EU GDPR Article 22, US fair lending rules, UK Consumer Duty)",
        scope: d("People have rights when a decision about them is made by a machine, and firms must show customers were treated fairly. What those rights are depends on where you operate.", "EU GDPR Article 22 restricts solely automated decisions with significant effect, with safeguards of human intervention, expressing a view and contesting. The CJEU (SCHUFA, 2023) held a credit score can itself be such a decision when a lender relies heavily on it. In the US, ECOA and Regulation B require specific reasons for adverse action. The UK reformed its rules in 2026 and is now more permissive, with safeguards."),
        actions: d("Keep a real person able to review and change decisions, and be able to explain a decision in plain words. A person who just rubber-stamps the score does not count.", "Provide a genuine human review route, reason codes and adverse-action explanations. Testing outcomes for disparate impact is good practice; note that a reported 2026 US rule change removed federal disparate-impact liability under ECOA, while other regimes still matter."),
        where: "EU, US, UK (all differ)", verified: "secondary",
        watch: "The reported April 2026 Regulation B change has not been read from the rule itself. CFPB circulars on complex-model explanations were withdrawn in May 2025.",
        sources: ["https://gdpr-info.eu/art-22-gdpr/", "https://www.consumerfinance.gov/compliance/guidance/withdrawn-guidance/"],
      },
      {
        id: "resilience", name: "Operational resilience (for example DORA in the EU)",
        scope: d("In the EU, financial firms must show they can keep working and manage risk from outside suppliers, which includes AI providers.", "DORA has applied since 17 January 2025: ICT risk management, major-incident reporting, resilience testing and third-party risk. Every contract for an ICT service, including an AI API, falls under the register of information and contract rules."),
        actions: d("Keep a list of suppliers, plan for them failing and test the plan.", "Register ICT third parties, define exit strategies for services supporting critical or important functions, and include the AI stack in resilience testing. Check current incident-reporting deadlines in the technical standards."),
        where: "EU", verified: "primary",
        sources: ["https://eba.europa.eu/activities/direct-supervision-and-oversight/digital-operational-resilience-act/preparation-dora-application"],
      },
      {
        id: "aml", name: "Anti-money-laundering and know-your-customer duties",
        scope: d("Checks on customers and suspicious activity are legal duties, and the records must be kept. The rules differ by country.", "KYC/CDD, transaction monitoring and suspicious-activity or transaction reporting (SAR or STR) obligations, with records retention. The EU's new AML Regulation applies from 10 July 2027."),
        actions: d("Use AI to help, but keep the compliance team accountable for the decision to report.", "Keep a person accountable for the decision to report suspicious activity; retain evidence; tune thresholds with documented rationale."),
        where: "Varies (EU, UK, US)", verified: "secondary",
        sources: ["https://www.arendt.com/news-insights/ifm-regulatory-calendar/regulation-on-the-prevention-of-the-use-of-the-financial-system-for-the-purposes-of-ml-tf-amlr/"],
      },
      {
        id: "pci", name: "Payment card data security (PCI DSS v4.0.1)",
        scope: d("Any system that stores, handles or passes on card numbers, or can affect their security, falls under card-industry rules. Keeping card numbers away from the AI avoids that.", "Systems that store, process or transmit cardholder data, or can affect its security, are in PCI scope. Keep PANs out of prompts, logs and indexes, or treat those systems as in scope. Sensitive authentication data must not be stored after authorisation."),
        actions: d("Keep card numbers out of the AI completely.", "Tokenise or redact PANs before any model call; exclude them from retrieval and logs."),
        where: "Global (contractual)", verified: "primary",
        sources: ["https://blog.pcisecuritystandards.org/just-published-pci-dss-v4-0-1"],
      },
    ],
  },
  {
    id: "insurance", label: "Insurance", hourlyCost: 50, parts: ["model-risk", "explainability"],
    defaults: { sensitivity: "regulated", stakes: "high", oversight: "sampled", hosting: "private" },
    blurb: d("Insurers, brokers and claims handlers. Decisions about people's cover and claims must be fair and explainable.", "Underwriting, pricing, claims and distribution. Fairness, explainability and governance of models."),
    outcomes: [d("Claims settled faster", "Claim cycle time"), d("Better targeting of investigations", "Referral precision for investigation"), d("Underwriters' time freed for hard cases", "Straight-through-processing rate")],
    regs: [
      {
        id: "fair-treatment", name: "Fair treatment and anti-discrimination in pricing and claims (for example the UK Consumer Duty, EU insurance distribution rules)",
        scope: d("Using AI to price cover or decide claims must not unfairly disadvantage groups of people. The exact duties depend on your country.", "Pricing and claims models must avoid prohibited and proxy discrimination. UK-authorised firms have the FCA Consumer Duty; EU distributors must act honestly, fairly and in customers' best interests. US states restrict unfair discrimination."),
        actions: d("Check results for different groups of customers and keep records of how decisions are reached.", "Test outcomes by protected group and proxies; document variables, rationale and approvals."),
        where: "UK, EU, US states", verified: "secondary",
        sources: ["https://www.fca.org.uk/publication/correspondence/consumer-duty-letter-life-insurance.pdf"],
      },
      {
        id: "model-governance", name: "Model and AI governance expectations (for example the US NAIC model bulletin, EIOPA's 2025 opinion, Solvency II governance)",
        scope: d("Insurance supervisors expect clear accountability for AI used in decisions, including AI bought from suppliers. Many are guidance, not law, and they differ by country.", "The NAIC model bulletin (December 2023) is US guidance adopted by roughly half of US states; check the NAIC tracker for current numbers. EIOPA's August 2025 opinion guides EU supervisors on AI that is not high-risk under the AI Act and creates no new rules. Solvency II governance and outsourcing rules apply in the EU."),
        actions: d("Name an accountable owner, keep a register of AI uses and review suppliers.", "Maintain an AI systems inventory with owners, validation evidence and vendor due diligence, proportionate to risk."),
        where: "US states, EU", verified: "secondary",
        sources: ["https://www.eiopa.europa.eu/eiopa-publishes-opinion-ai-governance-and-risk-management-2025-08-06_en", "https://content.naic.org/sites/default/files/legal-adoption-map-ai-model-bulletin.pdf"],
      },
      {
        id: "automated-decisions", name: "Automated decisions (EU GDPR Article 22, UK reforms) and customer explanations",
        scope: d("Customers have rights about significant decisions made only by a machine. In the EU they can ask for a person to review and to contest it. The UK relaxed its rules in 2026, with safeguards.", "EU GDPR Article 22: a restriction on solely automated decisions with significant effect, with safeguards (human intervention, expressing a view, contesting). The UK replaced it with Articles 22A to 22D under the Data (Use and Access) Act 2025, which allows such decisions with safeguards and is stricter for special-category data."),
        actions: d("Provide a clear route to a human reviewer and keep the reasons for each decision.", "Implement reason codes, an appeal workflow and records of the logic involved. Check which regime applies to each market."),
        where: "EU, UK (differ)", verified: "secondary",
        watch: "UK commencement dates come from law-firm summaries. Check the legislation.",
        sources: ["https://gdpr-info.eu/art-22-gdpr/", "https://privacymatters.dlapiper.com/2026/02/uk-commencement-of-the-data-protection-provisions-in-the-data-use-and-access-act/"],
      },
      {
        id: "eu-ai-act-ins", name: "EU AI Act, for risk assessment and pricing in life and health insurance",
        scope: d("In the EU, AI used to assess risk and set prices for life and health cover for individuals is treated as high-risk. Other kinds of insurance, and uses such as claims or fraud, are not automatically high-risk. The rules are currently due to apply from December 2027.", "Annex III point 5(c) lists risk assessment and pricing for natural persons in life and health insurance as high-risk. Motor, property and other lines are not listed. Annex III obligations currently apply from 2 December 2027 after the 2026 AI Omnibus. Deployers must also carry out a fundamental rights impact assessment before use."),
        actions: d("If this applies, plan for extra testing, documentation and human oversight from the start, and an assessment of the effect on people's rights before use.", "Plan for risk management, data governance, logging, human oversight, a fundamental rights impact assessment (Article 27) and conformity assessment."),
        where: "EU (also non-EU firms selling into the EU)", verified: "secondary",
        watch: "Dates were moved by the 2026 AI Omnibus. Confirm the current dates on the European Commission AI Act page.",
        sources: ["https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai", "https://artificialintelligenceact.eu/annex/3/", "https://artificialintelligenceact.eu/article/27/"],
      },
    ],
  },
  {
    id: "retail", label: "Retail and e-commerce", hourlyCost: 28, parts: ["catalogue"],
    defaults: { users: "customers", volume: "large", sensitivity: "personal", stakes: "low", languages: "few" },
    blurb: d("Shops, online stores and consumer brands. Lots of customers, and trust and convenience matter most.", "Merchandising, search, support and supply chain at consumer scale; personalisation and privacy."),
    outcomes: [d("More customers finding and buying what they want", "Search-to-purchase conversion and average order value"), d("Fewer support contacts", "Contact deflection and first-contact resolution"), d("Less stock wasted", "Forecast accuracy and stock-out rate")],
    regs: [
      {
        id: "privacy-profiling", name: "Consumer privacy and profiling (GDPR, ePrivacy, California CCPA/CPRA and similar)",
        scope: d("Personalising offers uses personal data, and people have rights to know about it, opt out and see what you hold. The rules differ by country and state.", "Lawful basis or consent for profiling and marketing, cookie and similar-technology rules, data subject rights, and an absolute right under GDPR Article 21 to object to direct marketing. California's CCPA/CPRA adds opt-out of sale or sharing and, for significant decisions, automated decision-making rules with a compliance date of 1 January 2027."),
        actions: d("Be clear what you use, get consent where needed and make opting out easy.", "Document lawful basis, honour consent and objection signals, support access and deletion requests, and minimise data used for personalisation."),
        where: "EU, UK, California", verified: "secondary",
        sources: ["https://cppa.ca.gov/regulations/ccpa_updates.html"],
      },
      {
        id: "consumer-protection", name: "Consumer protection and advertising rules",
        scope: d("What your assistant says about products, prices and returns can be treated as what you said. A 2024 Canadian tribunal case held an airline responsible for wrong advice from its chatbot.", "Claims, pricing and promotions generated by AI are the retailer's responsibility under consumer-protection and misrepresentation law, which varies by country. Moffatt v Air Canada (2024, a small-claims tribunal) is persuasive, not binding."),
        actions: d("Check that price and policy answers come from your real data, and keep records.", "Ground price, availability and policy answers in authoritative feeds; log outputs; prohibit unsupported claims."),
        where: "Varies (Canada case, UK/EU consumer law)", verified: "secondary",
        sources: ["https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do"],
      },
      {
        id: "pci-retail", name: "Payment card data security (PCI DSS v4.0.1)",
        scope: d("Systems that handle card numbers fall under card-industry rules. Keeping card details away from the AI avoids that.", "Systems that store, process or transmit cardholder data are in PCI scope. Keeping PANs out of prompts, logs and indexes is a design choice that avoids bringing the AI into scope."),
        actions: d("Keep card numbers out of any chat or form that feeds the AI.", "Redact and tokenise PANs at the edge; scope the AI outside the cardholder data environment."),
        where: "Global (contractual)", verified: "primary",
        sources: ["https://blog.pcisecuritystandards.org/just-published-pci-dss-v4-0-1"],
      },
      {
        id: "accessibility", name: "Accessibility requirements (for example the European Accessibility Act)",
        scope: d("Chat tools and voice assistants must be usable by disabled customers too. In the EU this has applied to many online shops since June 2025, with an exemption for very small businesses.", "The European Accessibility Act applies from 28 June 2025 to consumer e-commerce, with a microenterprise exemption. Via EN 301 549 the benchmark is currently WCAG 2.1 AA. WCAG 2.2 AA is the sensible target. Other countries have their own laws."),
        actions: d("Test with assistive technology and offer a human alternative.", "Test chat and voice interfaces against WCAG 2.2 AA and offer a non-AI channel."),
        where: "EU (and others)", verified: "secondary",
        watch: "An updated EU standard based on WCAG 2.2 was published in 2026 but formal citation status could not be confirmed.",
        sources: ["https://www.dwt.com/insights/2026/09/european-accessibility-act-ict-standards-update"],
      },
    ],
  },
  {
    id: "public", label: "Government and public sector", hourlyCost: 35, parts: ["transparency-record"],
    defaults: { users: "customers", sensitivity: "personal", stakes: "high", oversight: "always", hosting: "private", languages: "few", timeline: "year" },
    blurb: d("Councils, agencies and public bodies. Decisions affect people's rights, and the public expects openness.", "Central and local government and agencies: procurement, transparency, equality and records duties."),
    outcomes: [d("Faster, fairer service for residents", "Time to resolve a case or enquiry"), d("Staff time moved to complex cases", "Share of cases handled without rework"), d("Easier access to services", "Channel shift and completion rate")],
    regs: [
      {
        id: "transparency", name: "Algorithmic transparency and public-sector AI duties (for example the UK ATRS, EU AI Act for public bodies)",
        scope: d("In UK central government, departments and similar bodies must publish a record of algorithmic tools that affect the public. Other public bodies are encouraged to. In the EU, public bodies using listed high-risk AI must register it and assess the effect on people's rights.", "UK ATRS is mandatory for ministerial and non-ministerial departments and in-scope arm's-length bodies, and recommended elsewhere in the public sector. Under the EU AI Act, public bodies deploying Annex III high-risk systems must register them and (with exceptions) complete a fundamental rights impact assessment, with Annex III dates currently set for 2 December 2027."),
        actions: d("Publish a plain description of what the system does and who is accountable.", "Prepare a transparency record, an impact assessment and registration entries where required."),
        where: "UK central government; EU", verified: "primary",
        sources: ["https://www.gov.uk/government/collections/algorithmic-transparency-recording-standard-hub", "https://artificialintelligenceact.eu/article/27/", "https://artificialintelligenceact.eu/article/49/"],
      },
      {
        id: "equality", name: "Equality and non-discrimination duties (for example the UK Public Sector Equality Duty)",
        scope: d("Public bodies must be able to show that a new service does not unfairly disadvantage groups. In the UK the law asks for due regard to equality. An impact assessment is the usual way to show it, though the law does not demand one by name.", "UK Equality Act 2010 s149 requires due regard to eliminating discrimination, advancing equality of opportunity and fostering good relations. It does not itself require an equality impact assessment. Elsewhere, check the equivalent duty (for example Section 75 in Northern Ireland, or equal-protection and civil-rights law in the US)."),
        actions: d("Show you considered equality, usually with an equality impact assessment, and monitor results by group.", "Run an equality impact assessment; evaluate and monitor outcomes by protected characteristic."),
        where: "UK (Great Britain), others differ", verified: "primary",
        sources: ["https://www.legislation.gov.uk/ukpga/2010/15/section/149"],
      },
      {
        id: "procurement", name: "Public procurement and supplier rules",
        scope: d("Buying AI services usually has to follow formal procurement rules, and they differ by country.", "Procurement law and frameworks affect vendor selection, contract terms and lock-in. In England, Wales and Northern Ireland the Procurement Act 2023 applies to procedures started from 24 February 2025."),
        actions: d("Involve procurement early and write exit and data-ownership terms into contracts.", "Use compliant frameworks; specify data ownership, audit rights, portability and exit in contracts."),
        where: "Varies (UK, EU, US)", verified: "secondary",
        sources: ["https://www.gov.uk/government/publications/procurement-act-2023-short-guides/the-procurement-act-2023-a-short-guide-for-senior-leaders-html"],
      },
      {
        id: "records-foi", name: "Records management and freedom of information",
        scope: d("What the AI says and decides may be requested by the public and must be kept properly.", "Outputs, prompts and logs can be public records or subject to disclosure requests; retention schedules apply. The law differs by country."),
        actions: d("Keep logs in line with your records policy and assume they could be requested.", "Align log retention with records schedules and design for disclosure and redaction."),
        where: "Varies", verified: "memory",
        sources: [],
      },
      {
        id: "accessibility-pub", name: "Public-sector accessibility regulations",
        scope: d("Public services must be accessible, including any chat or voice tool, and must publish an accessibility statement. UK government guidance points to the 2.2 standard. EU law currently rests on the earlier 2.1 version.", "UK guidance for public bodies is WCAG 2.2 AA. The EU Web Accessibility Directive currently presumes conformity through EN 301 549 v3.2.1 (WCAG 2.1 AA), with an update to 2.2 pending formal citation."),
        actions: d("Test with disabled users and keep a human alternative.", "Test against WCAG 2.2 AA and publish an accessibility statement."),
        where: "UK, EU", verified: "primary",
        watch: "Check whether the updated EU standard has been formally cited.",
        sources: ["https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps"],
      },
    ],
  },
  {
    id: "manufacturing", label: "Manufacturing and logistics", hourlyCost: 38, parts: ["edge-runtime", "sensor-feed"],
    defaults: { users: "staff", sensitivity: "internal", stakes: "medium", hosting: "private", knowledge: ["db"] },
    blurb: d("Factories, warehouses and supply chains. Machines and sensors produce the data, and safety on the floor matters.", "Industrial operations: sensor and machine data, edge inference, quality and safety systems."),
    outcomes: [d("Less unplanned downtime", "Unplanned downtime hours and mean time between failures"), d("Fewer defects reaching customers", "Escape rate and scrap rate"), d("Better use of stock and transport", "Forecast error and on-time-in-full")],
    regs: [
      {
        id: "machinery-safety", name: "Machinery and functional safety (for example the EU Machinery Regulation, ISO 13849, IEC 61508)",
        scope: d("If an AI could affect how a machine behaves around people, it falls under safety rules and needs formal safety engineering. In the EU a new Machinery Regulation applies from 20 January 2027.", "The EU Machinery Regulation 2023/1230 applies from 20 January 2027. It treats safety components with self-evolving, machine-learning behaviour as a category needing third-party assessment. It does not ban them. ISO/IEC TR 5469:2024 is informative guidance on AI and functional safety. No mainstream standard gives a ready route to claim high safety integrity for machine learning."),
        actions: d("Keep the AI advisory only. Safety stops and limits stay in certified, conventional controls.", "Keeping ML outside the safety function is a design choice that avoids the harder assessment route. Use ML for monitoring and recommendation, and keep deterministic interlocks."),
        where: "EU (and similar elsewhere)", verified: "secondary",
        watch: "The 2026 AI Omnibus moved machinery out of the AI Act's direct high-risk list. Machinery-specific AI requirements are expected through the Machinery Regulation.",
        sources: ["https://single-market-economy.ec.europa.eu/sectors/mechanical-engineering/machinery_en", "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai"],
      },
      {
        id: "ot-security", name: "Industrial cybersecurity (for example IEC 62443, NIS2)",
        scope: d("Connecting factory systems to AI widens the attack surface, and a breach can stop production.", "Segmentation, secure remote access and patching for OT networks. Under NIS2 most manufacturers are \"important\" rather than \"essential\" entities, but incident reporting applies to both. Transposition into national law is uneven."),
        actions: d("Keep the factory network separate and send data out through a controlled gateway.", "Segment OT/IT, use one-way gateways or brokers, and apply zero-trust access to edge devices."),
        where: "Global standard (IEC 62443); EU (NIS2)", verified: "secondary",
        sources: ["https://digital-strategy.ec.europa.eu/en/news/commission-refers-ireland-spain-france-and-netherlands-court-justice-failing-transpose-rules"],
      },
      {
        id: "product-liability", name: "Product liability and quality records (for example the revised EU Product Liability Directive)",
        scope: d("If AI is used to inspect or release products, you must still be able to show the checks were sound. In the EU, software and AI now count as products for liability claims.", "Quality standards such as ISO 9001 and IATF 16949 are voluntary or contractual, and they expect traceable inspection records. Those records also help defend a product-liability claim. EU Directive 2024/2853 treats software, including AI, as a product, for products placed on the market after 9 December 2026."),
        actions: d("Keep traceable records and a person accountable for release decisions.", "Log inspection results with model versions; validate against golden samples; retain human release authority."),
        where: "EU (liability); global standards", verified: "secondary",
        watch: "The Directive needs national laws to take effect, so details differ by member state.",
        sources: ["https://cms.law/en/int/publication/the-new-eu-product-liability-directive-eu-2024-2853"],
      },
      {
        id: "worker", name: "Worker monitoring and consultation rules",
        scope: d("Using cameras or sensors that capture workers raises privacy and consultation duties. In the EU, using AI to infer workers' emotions at work is banned, with narrow medical and safety exceptions.", "Employee monitoring and data-protection rules apply to cameras and wearables, usually with a DPIA. Works-council consultation may be required in some countries. EU AI Act Article 5 bans emotion recognition in the workplace, with medical and safety exceptions."),
        actions: d("Point cameras at the product, not the people, and talk to staff representatives early.", "Scope sensing to equipment, minimise personal data, run a DPIA and consult workforce representatives."),
        where: "EU and others (varies)", verified: "secondary",
        sources: ["https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/"],
      },
    ],
  },
];

export const industryById = (id: string): Industry => INDUSTRIES.find((i) => i.id === id) ?? INDUSTRIES[0];
