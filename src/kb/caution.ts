import { d, type Dual } from "./types";
import { REGS_REVIEWED } from "./industries";

/** One place for the "take this with caution" wording, so every screen, the document and the slides say the same thing. */
export const REVIEWED = REGS_REVIEWED;

export type CautionArea = "overview" | "cost" | "value" | "compliance" | "security" | "readiness" | "build" | "deploy" | "ai" | "review";

export const CAUTION_TITLE = "Take with caution";

export const CAUTION: Record<CautionArea, Dual> = {
  overview: d(
    "This plan is a starting point built from your answers and a set of rules. It is not professional advice. Have the people who will build, run and be accountable for it check it before anyone relies on it.",
    "A rule-based starting point derived from the stated answers. It is not engineering, legal, security or financial advice. Validate against the real design, data and constraints with qualified people before relying on it."),
  cost: d(
    "Costs are planning estimates from stated assumptions, not quotes. Real prices, usage and effort will differ, so get quotes before committing money.",
    "Estimates use list-price and effort assumptions. Treat them as order-of-magnitude figures and replace them with vendor quotes and measured usage."),
  value: d(
    "The benefit figures are guesses until you replace them with your own measurements. The 50% realisation rate, the three-month ramp-up and the scenario ranges are illustrative starting points, not standards. Saved minutes only become real savings if the time is used for something, hours or headcount change, or output rises.",
    "All inputs are placeholders. The 50% realisation default, three-month ramp, adoption defaults, per-pattern minutes and the cautious, likely and optimistic multipliers have no standard basis. Replace them with pilot measurements before using the output in a business case."),
  compliance: d(
    "This is a plain-language guide to rules that may apply, not legal advice. Laws differ by country and change often, and we could not read every legal text directly. Have your legal and compliance people confirm what applies to you, especially for anything labelled likely high-risk.",
    "Guidance only, not legal advice and not a conformity determination. Jurisdiction, intended purpose and role (provider or deployer) decide what applies, and none of these can be known from the interview alone. Several sources were secondary summaries. Verify against primary texts and current regulator guidance."),
  security: d(
    "This is a starting list of common risks for designs like yours. A security specialist should review it against the real design before launch. It does not replace a proper security assessment or a test by someone trying to break it.",
    "Pattern-based threat model using the OWASP 2025 list for LLM applications and a STRIDE table. It is not a penetration test or a design review. Validate against actual data flows, trust boundaries and implementation."),
  readiness: d(
    "These four areas are a simplified summary of themes common to AI readiness guidance, not a published standard. Your own answers are the input, so the result is only as good as they are.",
    "A simplified synthesis (data, skills, governance, change) of themes common to AI readiness guidance such as the UK Government AI Playbook (2025). It is not a recognised standard or a validated scoring model."),
  build: d(
    "Everything here is a starting point to check. Targets are illustrative, not industry standards. Product names, owners, licences and hosting options change quickly. The infrastructure code was written from documentation and has not been run through terraform validate.",
    "Evaluation targets are illustrative defaults with no standard basis. Vendor facts were checked against public sources on the review date for many entries but not all. Terraform was written against current provider documentation and not validated by running it."),
  deploy: d(
    "Hosting platforms change their prices, limits, regions and terms often. These notes were read from the providers' own pages on the date shown, and each platform lists what we could not confirm. Check the current pages and your own contract before choosing, and have your security and legal people confirm where data will be held. The recommendation is a starting point from your answers, not a procurement decision.",
    "Platform facts (pricing model, limits, certifications, regions, transfer behaviour) were read from official documentation on the review date; unverified items are listed per platform and the workflow and self-hosting entries are partly from general knowledge. Routing is rule-based from the profile. Verify current terms, data-processing agreements and residency with the provider before committing."),
  review: d(
    "Sign-offs here are notes typed into this browser. They are not verified identities or legal signatures, and anyone with the file or link could edit them. A sign-off only covers the plan as it was when it was recorded, so it is marked out of date when the answers change. A built-in check can show that a record was edited by hand afterwards, but anyone can get round it, so it does not prove who made a record.",
    "Review records are self-entered text stored with the plan. There is no authentication, tamper protection or audit trail. Each record carries a fingerprint of the answers and cost assumptions it covered and is shown as out of date when they change. An edit check (a non-secret hash of the record) flags hand edits to a backup file, but anyone can recompute it. Use your own approval system where a formal record is required."),
  ai: d(
    "An AI second opinion can sound confident and still be wrong, especially about products and regulations. Treat it like any other input and check what matters.",
    "Model output is unverified and may hallucinate product or regulatory details. Use it to generate questions, not as evidence."),
};

export const SOURCES_NOTE = "Where this guide names a source, it is listed so you can read it yourself. Items marked \"checked against an official page\" were read from an official or primary source. Items marked \"summaries only\" rest on law-firm or news summaries. Items marked \"not re-checked\" are from general knowledge.";

/** Short labels for how well a regulation entry could be checked. */
export const CONFIDENCE_LABEL = { primary: "Checked against an official page", secondary: "Summaries only", memory: "Not re-checked" } as const;

/** Credible reading on why saved time is not always saved money. */
export const VALUE_READING: { label: string; url: string }[] = [
  { label: "Humlum and Vestergaard, Large Language Models, Small Labor Market Effects (2025)", url: "https://www.nber.org/papers/w33777" },
  { label: "UK Government, DWP evaluation of its Microsoft 365 Copilot trial (limitations listed)", url: "https://www.gov.uk/government/publications/an-evaluation-of-dwps-microsoft-copilot-365-trial/an-evaluation-of-dwps-microsoft-365-copilot-trial" },
  { label: "Brynjolfsson, Li and Raymond, Generative AI at Work (QJE 2025)", url: "https://www.nber.org/papers/w31161" },
  { label: "METR, early-2025 study of experienced developers, and its 2026 update", url: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/" },
];
