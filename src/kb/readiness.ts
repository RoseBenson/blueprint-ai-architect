import { d, type Dual } from "./types";

export type DimId = "data" | "skills" | "governance" | "change";
export interface Statement { id: string; dim: DimId; text: Dual }
export interface Dimension { id: DimId; label: string; blurb: Dual; fix: Dual; cost: Dual }

export const SCALE: { value: number; label: string }[] = [
  { value: 0, label: "Not at all" },
  { value: 1, label: "A little" },
  { value: 2, label: "Mostly" },
  { value: 3, label: "Fully" },
];

export const DIMENSIONS: Dimension[] = [
  { id: "data", label: "Data", blurb: d("Whether the information the AI needs exists, is findable and is clean.", "Availability, quality, access and ownership of the data the system depends on."),
    fix: d("Before building anything, find the data, name an owner for each source and clean a sample. This is the best money you will spend.", "Run a data inventory and profiling sprint; assign owners, fix access, and measure parse quality before model work."),
    cost: d("Skipping this is the most common reason AI projects stall.", "Poor data caps quality regardless of model choice.") },
  { id: "skills", label: "Skills and capacity", blurb: d("Whether you have people who can build, run and improve it.", "Engineering, data and product capacity to build and operate the system."),
    fix: d("Choose a managed product or a partner, and make sure someone inside is trained to own it afterwards.", "Prefer managed services and a partner for the first release, with an explicit knowledge-transfer plan."),
    cost: d("AI systems need ongoing care, not a one-off build.", "Production LLM and ML systems need continuous evaluation and maintenance.") },
  { id: "governance", label: "Governance and risk", blurb: d("Whether there are clear owners, rules and sign-off for using AI.", "Policies, accountability, risk acceptance and review routes for AI use."),
    fix: d("Agree who is accountable, what AI may and may not be used for, and who signs off. A one-page policy is a fine start.", "Establish an AI policy, an accountable owner, a lightweight review board and a register of AI systems."),
    cost: d("Without this, projects stall at the last hurdle when legal or security sees them.", "Late-stage compliance and security review is the commonest cause of delayed launches.") },
  { id: "change", label: "People and change", blurb: d("Whether the people who will use it want it and have time to adopt it.", "Sponsorship, user involvement and capacity to change working practices."),
    fix: d("Involve the real users now, find a sponsor with budget and authority, and plan time for training.", "Secure an executive sponsor, recruit pilot users as co-designers, and budget for training and process change."),
    cost: d("A technically good tool that nobody uses delivers nothing.", "Adoption, not accuracy, is often the binding constraint on value.") },
];

export const STATEMENTS: Statement[] = [
  { id: "d1", dim: "data", text: d("We know where the information we need is kept and who owns it.", "The required data sources are inventoried and have named owners.") },
  { id: "d2", dim: "data", text: d("The information is reasonably accurate, current and consistent.", "Data quality (accuracy, freshness, duplication) is measured and acceptable.") },
  { id: "d3", dim: "data", text: d("We are allowed to use it for this purpose, and can actually get to it.", "Lawful basis, permissions and technical access are in place.") },
  { id: "s1", dim: "skills", text: d("We have people who can build and connect software like this.", "Engineers are available with integration and cloud experience.") },
  { id: "s2", dim: "skills", text: d("Someone can test AI output properly and keep an eye on it after launch.", "Capacity exists for evaluation, monitoring and prompt or model maintenance.") },
  { id: "s3", dim: "skills", text: d("We have budget for the first release and for running it afterwards.", "Funding covers build and at least a year of run costs.") },
  { id: "g1", dim: "governance", text: d("There is a named person accountable for how AI is used here.", "An accountable AI owner or board exists.") },
  { id: "g2", dim: "governance", text: d("We have rules, or a clear route to get sign-off, for privacy, security and legal review.", "Privacy, security and legal review routes are defined and resourced.") },
  { id: "g3", dim: "governance", text: d("We can say what happens if the AI gets something wrong.", "Incident, escalation and rollback processes are defined.") },
  { id: "c1", dim: "change", text: d("A senior person wants this to succeed and will protect time for it.", "An executive sponsor with authority and budget is committed.") },
  { id: "c2", dim: "change", text: d("The people who will use it have been consulted and are keen.", "End users are engaged and supportive of the change.") },
  { id: "c3", dim: "change", text: d("There is time and a plan to train people and change how they work.", "Training and process-change capacity is planned.") },
];
