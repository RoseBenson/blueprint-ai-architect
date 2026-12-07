import type { Dual } from "./types";

const d = (plain: string, tech: string): Dual => ({ plain, tech });

/** When the platform facts below were last read from the providers' own pages. Update when re-checked. */
export const DEPLOY_REVIEWED = "7 December 2026";

export type PlatformId = "netlify" | "vercel" | "cloudflare" | "render" | "railway" | "flyio" | "cloudrun" | "cloud" | "selfhost" | "n8n" | "powerautomate";
export type PlatformKind = "front end" | "services" | "workflow" | "your own cloud" | "your own hardware";

export interface Platform {
  id: PlatformId;
  name: string;
  kind: PlatformKind;
  /** One line on what it is for. */
  tagline: Dual;
  bestFor: Dual;
  notFor: Dual;
  /** How it is priced, in general terms. No figures: they change. */
  cost: Dual;
  /** Certifications, regions and data terms, as far as they could be read from official pages. */
  data: Dual;
  /** How a project moves to a company account or team. */
  moving: Dual;
  gotchas: Dual[];
  /** How much of the above was read from the provider's own pages. */
  verified: "mostly" | "partly" | "little";
  /** Specific things that could not be confirmed, so a person must check. */
  unchecked: string[];
  sources: string[];
}

export const PLATFORMS: Platform[] = [
  {
    id: "netlify", name: "Netlify", kind: "front end",
    tagline: d("Publishes websites and small server functions straight from git.", "Git-driven hosting for front ends and serverless functions."),
    bestFor: d("Public websites and web apps with a few server-side functions. Every change gets its own preview link.", "Static sites, framework SSR through adapters, serverless and background functions, per-change deploy previews."),
    notFor: d("Anything that must run for a long time or hold a live connection open. Functions stop after about a minute (background ones after 15 minutes).", "Long-running processes and WebSockets: sync functions are limited to 60 s and 6 MB payloads. A long-lived server option exists but was in early access when checked."),
    cost: d("Credit-based. A free plan, then paid plans that are not charged per team member.", "Credit-based plans; the Pro plan was flat-priced with unlimited members when read."),
    data: d("SOC 2 and ISO 27001 are stated. Health-data agreements are tied to the top plan. You can choose a European region for functions on paid plans, but where the files and builds are kept was not confirmed.", "SOC 2 Type 2 and ISO 27001 stated. HIPAA with a BAA appears tied to Enterprise. Function region selectable on Pro and Enterprise (incl. Dublin, Frankfurt, London); static asset and build data location not confirmed."),
    moving: d("An owner moves the project to another team from its settings. People who are not on the new team lose access, and settings the new plan lacks are lost.", "Project settings > Transfer project, by a team Owner; you must be Owner or Developer on the destination team. Members not on the destination lose access; unsupported settings are dropped. Self-hosted Git and legacy sites need support."),
    gotchas: [d("Keep AI keys in server functions, never in the page.", "Keep model API keys in server-side functions only."), d("Check secrets and the git link after a transfer, because the docs did not say they carry over.", "Re-check environment variables, deploy keys and the git link after transfer; the transfer page does not say they carry over.")],
    verified: "mostly",
    unchecked: ["Whether the free plan allows commercial use", "Whether environment variables carry over in a transfer", "Where static files and build data are stored"],
    sources: ["https://www.netlify.com/pricing/", "https://docs.netlify.com/manage/projects/transfer-project/", "https://docs.netlify.com/build/functions/configuration.md", "https://www.netlify.com/security/"],
  },
  {
    id: "vercel", name: "Vercel", kind: "front end",
    tagline: d("Like Netlify, and the natural home for Next.js apps.", "Front-end cloud with serverless functions; the home of Next.js."),
    bestFor: d("Web apps built with Next.js or similar, with server functions that call AI services. Longer function run times than most.", "Next.js and other front-end frameworks with SSR and serverless (Fluid) functions; 300 s default function duration on Pro."),
    notFor: d("Always-on programs, and anything needing its own database inside the platform (databases come from partners).", "Always-on processes; databases arrive via marketplace integrations; 4.5 MB request and response body limit."),
    cost: d("A free plan for personal, non-commercial use only. Company work needs a paid plan, which charges per developer plus usage.", "Hobby is personal and non-commercial per the terms. Pro is per developer seat plus usage with on-demand overage."),
    data: d("SOC 2, ISO 27001 and others are listed. A health-data agreement is available on the paid and enterprise plans (extra cost on Pro). You choose a function region, but data can still be handled in other countries under their data agreement.", "SOC 2 Type 2, ISO 27001, ISO 42001, PCI DSS, TISAX. BAA for eligible Pro (add-on) and Enterprise. Function region is selectable; the DPA permits transfers, so a compute region is not a residency guarantee."),
    moving: d("Settings > Transfer Project. It carries environment variables, domains, the git link and scheduled jobs, with no downtime. Integrations, logs and some storage do not move.", "Settings > General > Transfer Project; owner of the source team and member of the target. Moves deployments, env vars (not those defined in vercel.json), domains, git link, cron jobs, function region. Integrations, logs, log drains, Secure Compute and Blob need separate handling."),
    gotchas: [d("Do not run company work on the free plan: its terms forbid it.", "Hobby terms restrict use to personal, non-commercial purposes; use Pro for company work."), d("Watch usage-based overage on busy AI apps.", "Usage-based overage can surprise on busy AI endpoints; set spend limits.")],
    verified: "mostly",
    unchecked: ["Whether functions support WebSockets", "GitHub organisation connection steps"],
    sources: ["https://vercel.com/pricing", "https://vercel.com/docs/projects/transferring-projects", "https://vercel.com/docs/functions/limitations", "https://vercel.com/docs/security/compliance", "https://vercel.com/legal/terms"],
  },
  {
    id: "cloudflare", name: "Cloudflare Workers and Pages", kind: "front end",
    tagline: d("Runs small programs close to users, with built-in storage.", "Edge compute on V8 isolates with built-in storage."),
    bestFor: d("Fast, cheap, global APIs and sites, including live connections (WebSockets), with its own simple storage.", "Edge APIs, static sites and WebSockets through Durable Objects; D1, KV, R2 and Hyperdrive for data."),
    notFor: d("Existing apps written for a normal Node server, which usually need changes. Long-running programs.", "Drop-in Node/Express apps (Node compatibility not checked) and long-running processes: 128 MB per isolate and per-request CPU limits."),
    cost: d("A free plan, then a small monthly fee per account plus usage, not per person.", "Free plan; Paid is a monthly minimum per account plus usage; not per seat."),
    data: d("Compliance certifications could not be confirmed from official pages. Keeping data in one region is an enterprise add-on.", "Certifications not confirmable from public pages (documents are in the dashboard). Data Localization Suite is an Enterprise add-on."),
    moving: d("No official way to move a project between accounts was found. Plan to start in the company account.", "No documented account-to-account project transfer; community guidance is to recreate and redeploy. Start in the company account."),
    gotchas: [d("The free plan's tiny processing limit stops anything heavy.", "Free plan allows about 10 ms CPU per request."), d("Cloudflare now steers new projects to Workers rather than Pages.", "Pages remains available, but new projects are pointed to Workers.")],
    verified: "partly",
    unchecked: ["SOC 2, ISO 27001 and HIPAA status", "Free-plan commercial-use terms", "How secrets move between accounts", "EU data-location details"],
    sources: ["https://developers.cloudflare.com/workers/platform/limits/", "https://developers.cloudflare.com/workers/platform/pricing/", "https://developers.cloudflare.com/data-localization/"],
  },
  {
    id: "render", name: "Render", kind: "services",
    tagline: d("Runs web services, background workers, scheduled jobs and a database from one place.", "PaaS for web services, workers, cron and Postgres defined in one render.yaml."),
    bestFor: d("A typical AI back end: a web service, a worker for slow jobs, a database, all deployed from git or a Docker image.", "Web and private services, workers, cron, Postgres and Redis-compatible stores, git or Docker deploys, one Blueprint file."),
    notFor: d("Real work on the free tier: free services go to sleep, and the free database is deleted after about six weeks.", "Production on the free tier: web services spin down after 15 minutes idle and free Postgres expires after 30 days."),
    cost: d("A monthly fee for the team workspace plus pay-per-second for what runs.", "Workspace subscription plus per-second prorated compute and metered bandwidth."),
    data: d("SOC 2 and ISO 27001 are listed. A health-data agreement needs a higher plan with a surcharge. The only European region is Frankfurt.", "SOC 2 Type II and ISO 27001 listed; reports on Pro and above. HIPAA BAA on Scale and Enterprise with a compute premium. Regions: Oregon, Ohio, Virginia, Frankfurt, Singapore."),
    moving: d("Services cannot be moved between workspaces. Create the company workspace first and deploy there.", "Per the FAQ, services cannot be transferred between workspaces; invite teammates or rebuild in the target workspace."),
    gotchas: [d("Because it cannot be moved later, build in the company's workspace from the start.", "No service transfer, so create the company workspace first."), d("Keep the Blueprint file in the repository so the setup can be rebuilt.", "Commit render.yaml so the environment is reproducible.")],
    verified: "mostly",
    unchecked: ["A support-assisted way to bring an existing workspace into an organisation"],
    sources: ["https://render.com/pricing", "https://render.com/docs/faq", "https://render.com/docs/free", "https://render.com/docs/regions", "https://render.com/docs/blueprint-spec"],
  },
  {
    id: "railway", name: "Railway", kind: "services",
    tagline: d("The quickest way to get a service and a database running from git or Docker.", "Fast git and Docker deploys of services, workers, cron and databases."),
    bestFor: d("Prototypes and first versions, and small internal tools where speed matters more than formal controls.", "Quick deploys of services and databases with private networking inside a project environment."),
    notFor: d("Strict compliance or European-only data rules unless you have checked the plan. Idle services can sleep and the first request is slow.", "Strict compliance or EU-only residency without plan checks; app sleeping can slow the first request."),
    cost: d("A small subscription plus usage metered by memory, processing, network and storage.", "Subscription plus metered usage (RAM, vCPU, egress, volumes)."),
    data: d("SOC 2 Type II is stated and a data-processing agreement is offered. A health-data agreement is an add-on with a spending threshold. Regions include Amsterdam.", "SOC 2 Type II and SOC 3 stated, GDPR DPA offered; BAA is an add-on above a spend threshold. Regions: California, Virginia, Amsterdam, Singapore. ISO 27001 not mentioned."),
    moving: d("Project settings > Transfer Project to another workspace. You must be an admin of the project and a member of the destination, and both need a paid plan.", "Settings > Transfer Project; project Admin and destination member; both sides need an active Hobby or Pro subscription."),
    gotchas: [d("The older config file format is being retired: new setups should use the newer one.", "railway.json/railway.toml Config as Code is deprecated and stops being read in January 2027 per the docs; sources disagreed on the exact date. Use .railway/railway.ts."), d("Database connections can keep a service awake.", "Idle sleep is triggered by outbound traffic, so open database connections keep a service running.")],
    verified: "mostly",
    unchecked: ["ISO 27001", "Which compliance items come with which plan", "The exact config-format cutoff date"],
    sources: ["https://docs.railway.com/pricing/plans", "https://docs.railway.com/reference/projects", "https://docs.railway.com/enterprise/compliance", "https://docs.railway.com/reference/regions", "https://docs.railway.com/infrastructure-as-code"],
  },
  {
    id: "flyio", name: "Fly.io", kind: "services",
    tagline: d("Runs containers in many places at once, close to your users.", "Container platform with multi-region Machines and scale to zero."),
    bestFor: d("Services that need to be fast in several countries, or that need unusual hardware, for teams comfortable with containers.", "Multi-region, low-latency Docker workloads with autostop and autostart."),
    notFor: d("Teams who want a simple push-to-deploy with a bundled database. It asks for more operations skill.", "Teams wanting a fully managed git-push workflow; more operational work than Render or Railway."),
    cost: d("Pay for what runs, per second. No monthly platform fee.", "Usage-based per-second billing; no platform fee."),
    data: d("SOC 2 Type 2 is stated, with the report available to customers. A change log from November 2026 says the report and a health-data agreement are available on all plans, but older pages disagree. Several European regions.", "SOC 2 Type 2 stated; a 2026-11-18 changelog says the report and BAA are on all plans, older material says otherwise. EU regions: Amsterdam, Stockholm, Paris, Frankfurt, London."),
    moving: d("`fly apps move` to another organisation. You must belong to both, and the new one needs billing set up.", "`fly apps move <app> --org <org>`; member of both orgs; billing per org. Legacy Fly Postgres apps are excluded."),
    gotchas: [d("Storage volumes are charged even when the app is stopped.", "Volumes bill while Machines are stopped.")],
    verified: "partly",
    unchecked: ["Whether the health-data agreement covers Machines and the managed database", "Scheduled-job support", "Git-based deploy without the command-line tool"],
    sources: ["https://fly.io/docs/about/pricing/", "https://docs.fly.io/reference/regions", "https://fly.io/legal/security-questionnaire/", "https://docs.fly.io/launch/autostop-autostart/"],
  },
  {
    id: "cloudrun", name: "Managed containers in your own cloud (Cloud Run, Azure Container Apps)", kind: "your own cloud",
    tagline: d("Runs your container in the company's own cloud account, with no servers to manage.", "Serverless container runtimes inside an account you control."),
    bestFor: d("Heavier or longer jobs, and anything that must sit inside the company's cloud with its own security rules, while still avoiding servers.", "Compute-heavy or longer-running work, scale to zero, jobs, VNet or VPC access, inside your own subscription or project."),
    notFor: d("A built-in database (use the cloud's own database service). The first request after idle can be slow unless you keep an instance warm.", "No built-in Postgres; cold starts unless minimum instances are set. Amazon's equivalent, App Runner, closed to new customers in April 2026."),
    cost: d("Pay for what runs, with a monthly free allowance.", "Usage-based, request-based or instance-based; free monthly allowances exist."),
    data: d("Google lists Cloud Run under its health-data agreement. For Azure Container Apps the certifications and regions could not be confirmed from the pages read. Both offer European regions.", "Cloud Run is in the Google Cloud BAA product list; SOC 2 / ISO scope for Cloud Run and Container Apps not confirmed from pages read."),
    moving: d("In practice you redeploy into the company's project or subscription. Azure can move some resources between subscriptions, but support for Container Apps was not confirmed.", "Redeploy into the target project or subscription; ARM resource move support for Microsoft.App not confirmed. Resource IDs change on move."),
    gotchas: [d("Set up the container registry and the deployment login early: it is manual.", "Registry and CI service-principal setup is manual."), d("Amazon App Runner no longer accepts new customers; use Amazon's newer container option instead.", "AWS App Runner closed to new customers on 30 April 2026; AWS points to ECS Express Mode (not researched here).")],
    verified: "partly",
    unchecked: ["SOC 2 and ISO 27001 scope for Cloud Run and Container Apps", "Azure Container Apps regions and HIPAA status", "Moving Cloud Run services between projects", "Amazon ECS Express Mode"],
    sources: ["https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run", "https://docs.cloud.google.com/docs/security/compliance/hipaa", "https://learn.microsoft.com/en-us/azure/container-apps/overview", "https://learn.microsoft.com/en-us/azure/container-apps/billing", "https://aws.amazon.com/apprunner/"],
  },
  {
    id: "cloud", name: "Your company's cloud with infrastructure as code", kind: "your own cloud",
    tagline: d("The full set-up in the company's AWS, Azure or Google Cloud account, described in files so it can be rebuilt.", "Full cloud deployment in the organisation's own account, described in Terraform."),
    bestFor: d("Regulated or sensitive data, strict networks, or when the company's rules say it must run in its own account.", "Regulated or high-risk systems, private networking, company identity and policy controls, audit needs."),
    notFor: d("A quick first version by a small team: it takes more effort to set up and run.", "Prototypes and small teams without platform engineering capacity."),
    cost: d("Pay the cloud provider for what you use. The biggest cost is the people who set it up and run it.", "Cloud usage costs plus platform engineering time."),
    data: d("As strong as the company makes it, because the company controls the account, regions and keys.", "Controlled by your landing zone: regions, keys, network boundaries and logging are yours."),
    moving: d("The Terraform files and the repository move; the cloud accounts stay the company's. Rebuild environments from the files.", "Move the repository and state; rebuild environments from code in the target account. Start from the Terraform skeleton in the Build tab."),
    gotchas: [d("Keep the Terraform state somewhere the whole team can reach and protect.", "Store Terraform state in a shared, locked, access-controlled backend."), d("Name the person who owns each cloud account and who gets alerts.", "Assign owners for accounts, budgets and alert routing before go-live.")],
    verified: "partly",
    unchecked: ["Provider-specific details were not re-checked beyond the Terraform in the Build tab"],
    sources: [],
  },
  {
    id: "selfhost", name: "Your own hardware (containers)", kind: "your own hardware",
    tagline: d("Runs on machines the company owns, with no outside calls.", "Containers on organisation-owned servers, possibly air-gapped."),
    bestFor: d("Rules that forbid outside hosting, or classified or very sensitive data.", "On-premises or air-gapped requirements."),
    notFor: d("Anyone without a team to patch, back up and watch servers.", "Teams without operations capacity; model quality is limited to models you can run locally."),
    cost: d("Hardware and staff time, with no per-use platform fees.", "Capital and operations costs; no platform fees."),
    data: d("Entirely under the company's control, and entirely its responsibility.", "Fully under your control and responsibility."),
    moving: d("Hand over the container images, the Compose or Kubernetes files and a runbook.", "Hand over images, Compose or Kubernetes manifests and a runbook."),
    gotchas: [d("Plan updates and backups before launch, not after.", "Define patching, backup and restore tests before go-live.")],
    verified: "little",
    unchecked: ["General guidance; not tied to specific products"],
    sources: [],
  },
  {
    id: "n8n", name: "n8n", kind: "workflow",
    tagline: d("A visual builder that connects your tools and AI steps into automations.", "Workflow automation with a visual editor, AI nodes and many connectors."),
    bestFor: d("Automations across tools such as email, CRM and tickets, especially when the people who own the process want to change it themselves.", "Trigger-and-action workflows across SaaS tools with AI steps and human approvals, at low operational overhead."),
    notFor: d("A product with its own screens and users, or logic that needs proper tests. Letting clients build their own workflows in it is not allowed on the free licence.", "Application back ends; complex logic that needs code review and tests; offering n8n as a service to clients is restricted by the licence."),
    cost: d("Hosted plans are a monthly fee. You can also run it yourself for free, but the version with team environments and version control is paid.", "Cloud tiers (Starter, Pro) lack environments and Git; self-hosted Community is free; Business adds environments, Git and queue mode."),
    data: d("Hosted: n8n runs it. Self-hosted: you control where the data lives and you run the security and updates.", "Cloud is run by n8n; self-hosted puts hosting, security, backups and updates on you."),
    moving: d("Workflows export as files and import elsewhere, but passwords and keys must be set up again on the new system. Linking to git needs a paid plan.", "Export/import JSON or the CLI; credentials should be re-created on the target. Source-control environments need Cloud Enterprise or self-hosted Business and above."),
    gotchas: [d("Set the encryption key yourself and back it up, or every saved login is lost if it is.", "Set N8N_ENCRYPTION_KEY explicitly, back it up, and use a different key per environment."), d("Old run history is deleted automatically after two weeks by default.", "Execution data is pruned by default (14 days / 10,000 runs)."), d("Behind a proxy, set the public web address so webhooks work.", "Behind a reverse proxy set N8N_WEBHOOK_URL and proxy hops; callers must reach the public URL."), d("For many runs at once, use queue mode, which needs a shared database and Redis.", "Queue mode requires Redis and a shared Postgres.")],
    verified: "mostly",
    unchecked: ["The exact licence text (only the official FAQ was readable)", "Whether credential secrets are included in exports"],
    sources: ["https://docs.n8n.io/choose-how-to-use-n8n.md", "https://docs.n8n.io/n8n-community-license/community-license/license-faq.md", "https://docs.n8n.io/workflows/export-import/", "https://docs.n8n.io/source-control-environments/", "https://docs.n8n.io/hosting/scaling/queue-mode/", "https://docs.n8n.io/hosting/configuration/configuration-examples/encryption-key/", "https://n8n.io/pricing/"],
  },
  {
    id: "powerautomate", name: "Power Automate (or Make, Zapier)", kind: "workflow",
    tagline: d("Ready-made automation services for non-developers.", "Hosted no-code automation services."),
    bestFor: d("Simple automations owned by non-technical staff. Choose Power Automate when the company already runs on Microsoft 365, Zapier for the widest set of apps, Make for more complex scenarios at lower cost.", "Trigger-action automations by business users; Power Automate where Microsoft 365 governance and connectors already exist."),
    notFor: d("Heavy AI logic, strict data-location needs or anything that needs real software testing.", "Complex AI pipelines and strict residency or testing requirements."),
    cost: d("Per user or per run, depending on the service.", "Per-user or per-task pricing."),
    data: d("Depends on the service and plan: check before sending personal data through it.", "Varies by vendor and plan; verify regions and data terms."),
    moving: d("Flows usually live in the account that built them. Build them in the company's own account from the start.", "Flows typically belong to the creating tenant or account; build in the company account."),
    gotchas: [d("A flow built under a personal login can stop when that person leaves.", "Flows owned by an individual stop or lose connections when that account is removed; use service accounts.")],
    verified: "little",
    unchecked: ["All of it: written from general knowledge, no official pages were read"],
    sources: [],
  },
];

export const platformById = (id: PlatformId): Platform => PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];

/** Ways to give a team or client their own copy of the code. */
export interface Method { id: "transfer" | "mirror" | "template"; name: string; when: Dual; keeps: Dual; loses: Dual; steps: string[] }
export const METHODS: Method[] = [
  {
    id: "transfer", name: "Transfer the repository",
    when: d("The best choice when the team or client will own it from now on and you are handing over the original.", "Best when ownership passes to the organisation and the original repository should move."),
    keeps: d("History, issues, pull requests, the wiki, stars, and (per GitHub) webhooks, deploy keys and secrets stay with it. Old web and git links redirect.", "Git history, issues, PRs, wiki, stars, forks and, per GitHub, webhooks, deploy keys and secrets. Web and git URLs redirect."),
    loses: d("Check these afterwards: build secrets and variables, connected apps and integrations, branch protection, team permissions and any website address settings. GitHub's page does not say they all carry over.", "Verify Actions variables and environment secrets, OAuth/GitHub Apps, branch protection, team permissions and Pages domains; GitHub's documentation does not confirm all of these."),
    steps: [
      "Check you have admin rights on the repository and that the company allows creating repositories (organisation policies can block it).",
      "Ask the company's organisation owner to confirm no repository of the same name exists there.",
      "Repository Settings > General > Danger Zone > Transfer ownership, and name the company organisation.",
      "An organisation owner accepts. You stay on as a collaborator until removed.",
      "Everyone updates their copy: git remote set-url origin NEW_URL.",
      "Re-create or verify secrets, variables, integrations, branch protection and the deploy platform's git connection.",
      "Do not create a new repository at the old address: that deletes the redirects.",
    ],
  },
  {
    id: "mirror", name: "New repository, history copied across",
    when: d("Use it when you must keep your own copy, or the company's rules block transfers (for example managed accounts).", "Use when you keep the original, or transfers are blocked by enterprise policy."),
    keeps: d("The full code history.", "Complete commit history, branches and tags."),
    loses: d("Issues and pull requests are not copied, and neither are settings, secrets or website settings. Rebuild those.", "Issues, PRs, settings, secrets, Pages and protections are not copied; assume they must be redone."),
    steps: [
      "The company creates an empty repository in its organisation.",
      "git clone --bare OLD_URL, then in that folder: git push --mirror NEW_URL.",
      "If the project uses Git LFS: git lfs fetch --all before, and git lfs push --all after.",
      "Re-create secrets, variables, branch protection and the deploy platform connection in the new repository.",
      "Archive or delete the old repository once the new one is confirmed working.",
    ],
  },
  {
    id: "template", name: "Give them a template to start their own",
    when: d("Use it for a reusable solution that each client or team customises, rather than one shared copy.", "Use for a reusable solution each client or team forks away from."),
    keeps: d("The files, as a clean starting point.", "The files as a single initial commit (or all branches with unrelated histories)."),
    loses: d("The history. Each copy starts fresh and does not receive later fixes unless someone copies them across.", "Commit history; later upstream fixes do not flow automatically."),
    steps: [
      "Mark the repository as a template in its settings.",
      "Remove anything specific to one client first: names, keys, example data.",
      "Each client chooses Use this template, creating a repository in their own account.",
      "Document how to pull fixes from the template, or plan a re-release process.",
    ],
  },
];

/** A group of things to settle before and after handing over. */
export interface ChecklistGroup { title: string; items: Dual[] }
export const HANDOVER_CHECKLIST: ChecklistGroup[] = [
  { title: "Ownership", items: [
    d("The company's account, workspace or organisation exists and the right people are owners (at least two).", "Company org, cloud account or platform workspace exists; at least two named owners."),
    d("A named person owns the running solution, and a named person owns the budget.", "Named service owner and cost owner."),
    d("Nothing important sits in a personal login: code, deployments, accounts or automations.", "No production assets under personal accounts; use service accounts."),
  ] },
  { title: "Access and secrets", items: [
    d("All keys, passwords and tokens are listed, and the company has created its own.", "Inventory of secrets; rotate to company-owned credentials at handover."),
    d("Secrets live in the platform's secret store or a secrets manager, never in the code.", "Secrets in a manager or platform store; none in the repository or history."),
    d("Your own access is removed after the hand-over period.", "Contractor access revoked at the end of the handover window."),
  ] },
  { title: "Code and deployment", items: [
    d("The repository is in the company's organisation with branch protection and required reviews.", "Repository in the company org with branch protection and required reviews; CODEOWNERS set."),
    d("Pushing to the main branch deploys to a test version first, then production, and the company has run it once itself.", "CI/CD with staging then production; the receiving team has performed a deploy end to end."),
    d("The set-up is written down in files (for example Terraform or a render.yaml) so it can be rebuilt.", "Infrastructure defined as code and committed."),
  ] },
  { title: "Running it", items: [
    d("Alerts and bills go to the company, not to you.", "Alert routes and billing contacts belong to the company."),
    d("There is a short runbook: how to deploy, roll back, restart, and who to call.", "Runbook covering deploy, rollback, restart, backup/restore and escalation."),
    d("The test set from the Build tab can be re-run, and someone knows when to re-run it.", "Evaluation set and cadence handed over; owner named."),
    d("There is a plan for model or provider changes and for keeping the sign-offs up to date.", "Plan for model and provider version changes; sign-off review cadence set."),
  ] },
  { title: "The handover period", items: [
    d("Two weeks where the company deploys and you only watch and help.", "Shadow period: the receiving team operates, the builder observes."),
    d("A date when your responsibility ends is written down and agreed.", "Agreed end date for builder support."),
  ] },
];
