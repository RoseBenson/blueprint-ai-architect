import { platformById, type Platform, type PlatformId } from "../kb/deploy";
import type { Dual } from "../kb/types";
import { assessCompliance } from "./compliance";
import type { Plan } from "./plan";

export interface Route {
  platform: Platform;
  /** Why this one suits this plan. */
  why: Dual;
  /** What to check before choosing it for this plan. */
  checks: Dual[];
}
export interface Passed { platform: Platform; why: Dual }

export interface DeployAdvice {
  /** What kind of thing is being deployed, in a sentence. */
  shape: Dual;
  primary: Route;
  alternatives: Route[];
  passed: Passed[];
  /** Whether the answers rule out ordinary shared hosting platforms until someone has checked terms and regions. */
  restricted: boolean;
}

const d = (plain: string, tech: string): Dual => ({ plain, tech });

/** Picks a deployment route from the plan's answers. A starting recommendation, not a rule. */
export function adviseDeployment(plan: Plan): DeployAdvice {
  const p = plan.profile;
  const ids = new Set(plan.archetypes.map((a) => a.id));
  const comp = assessCompliance(plan);
  const sensitive = p.sensitivity === "regulated" || p.sensitivity === "secret";
  const personal = sensitive || p.sensitivity === "personal";
  const onprem = p.hosting === "onprem";
  const ownCloud = p.hosting === "private";
  const restricted = onprem || ownCloud || sensitive || comp.tier === "high";
  const automation = ids.has("agent") && (p.integration === "actions" || p.integration === "readonly");
  const noTeam = p.team === "none";
  const lowVolume = p.volume === "tiny" || p.volume === "small";
  const heavy = ids.has("ml") || ids.has("vision") || ids.has("voice") || ids.has("anomaly") || p.volume === "large" || p.volume === "huge";
  const frontEndOnly = p.users === "customers" && !heavy && !automation && !sensitive;

  const shape: Dual = automation
    ? d("A set of steps that connects your tools and runs on its own.", "An integration workflow with triggers, API calls and approvals.")
    : heavy
      ? d("A service that does heavy work behind the scenes, with a small screen on top.", "A compute-heavy backend service with a thin client.")
      : d("A web application with a back end that talks to AI services and your data.", "A web application and API that call model endpoints and a knowledge store.");

  const route = (id: PlatformId, why: Dual, checks: Dual[] = []): Route => ({ platform: platformById(id), why, checks });
  const passed: Passed[] = [];
  const pass = (id: PlatformId, why: Dual) => passed.push({ platform: platformById(id), why });

  const regCheck = d("Confirm where it stores and processes data, and that the provider's terms allow personal or regulated data on your plan.", "Confirm data regions, subprocessor terms and whether a data processing agreement or BAA is available on the plan you would use.");

  let primary: Route;
  const alternatives: Route[] = [];

  if (onprem) {
    primary = route("selfhost", d("Your rules say it must stay on your own hardware. Package it as containers so the same build runs anywhere.", "Hosting is restricted to your own hardware. Ship containers and a Compose file or Kubernetes manifests."), [d("Plan who patches servers, backs up data and watches it overnight.", "Define patching, backup, monitoring and on-call ownership before go-live.")]);
    pass("netlify", d("Hosted by a provider, so it breaks your hardware-only rule.", "Third-party hosted: conflicts with the on-premises constraint."));
    pass("render", d("Hosted by a provider, so it breaks your hardware-only rule.", "Third-party hosted: conflicts with the on-premises constraint."));
  } else if (ownCloud || sensitive || comp.tier === "high") {
    primary = route("cloud", d("Your data or rules point to your own cloud account, where your security team already sets the controls.", "Sensitivity or the likely regulatory category points to a cloud account you control, with private networking and your identity provider."), [d("Use the Terraform starter in the Build tab as the base.", "Start from the Terraform skeleton in the Build tab and add your landing-zone policies.")]);
    alternatives.push(route("cloudrun", d("A managed way to run a container inside a company cloud account without running servers.", "Managed container runtime (Cloud Run, Azure Container Apps or an AWS equivalent) inside your own account."), [regCheck]));
    if (!sensitive) alternatives.push(route("render", d("Quicker, but check data terms and regions first.", "Faster path, but verify regions and data-processing terms before using it for this data."), [regCheck]));
    else pass("render", d("Shared hosting platforms need a data and terms review first; with this data, start in your own cloud.", "Review required before regulated data goes to a shared PaaS; default to your own cloud."));
    pass("netlify", d("Fine for a public front end, not for where the data lives.", "Suitable for a public front end only, not for the data tier."));
  } else if (automation && (noTeam || lowVolume)) {
    primary = route("n8n", d("It is mostly steps that connect tools. A visual workflow lets the people who own the process change it without a developer.", "The solution is an integration workflow. n8n gives a visual builder with AI nodes, a large connector set and low operational overhead at this volume."), [d("Check the licence if this is for a client, and plan who owns the credentials.", "Check the Sustainable Use Licence terms for client work, and plan credential ownership and backups of workflows.")]);
    alternatives.push(route("render", d("Choose this if the AI logic needs real code and tests.", "Choose when the logic needs proper code, tests and version control rather than a visual workflow.")));
    alternatives.push(route("powerautomate", d("Choose this if the company already lives in Microsoft 365.", "Choose when identity, connectors and governance already sit in Microsoft 365.")));
  } else if (frontEndOnly) {
    primary = route("netlify", d("A public-facing site with a few server functions is what it is built for. Every change gets a preview link.", "A front end with a few serverless functions: git-driven deploys and per-change preview URLs."), [d("Keep model keys on the server side only.", "Keep API keys in server-side functions; never in client code.")]);
    alternatives.push(route("vercel", d("Very similar. Choose it if the team already uses Next.js.", "Comparable; the natural choice for Next.js.")));
    alternatives.push(route("render", d("Choose this if you need a long-running back end or a database.", "Choose when you need long-lived services, workers or Postgres.")));
  } else if (heavy) {
    primary = route("cloudrun", d("Heavy work needs more compute and longer run times than simple hosting gives. A managed container service scales it and costs nothing when idle.", "Compute-heavy or long-running work fits container services that scale to zero and allow bigger instances and longer timeouts."), [regCheck]);
    alternatives.push(route("cloud", d("Choose a full cloud setup if you need GPUs, queues and private networks.", "Choose the full cloud path for GPUs, queues, private networking and tighter controls.")));
    alternatives.push(route("flyio", d("Choose this for global low-latency services.", "Choose for multi-region, low-latency services and GPU options.")));
    pass("netlify", d("Serverless function limits make it a poor fit for heavy or long jobs.", "Function time and memory limits make it a poor fit for heavy or long-running jobs."));
  } else {
    primary = route("render", d("It runs a web service, a background worker and a database from one place with little set-up, and deploys from git.", "Runs a web service, background workers, cron and Postgres from git with minimal operations work."), personal ? [regCheck] : []);
    alternatives.push(route("railway", d("Faster for a first version. Check it suits a long-lived production service.", "Fastest for prototypes; evaluate suitability and support for long-lived production.")));
    alternatives.push(route("netlify", d("Use it just for the public front end if there is one.", "Use for the front end only, with the API on a service platform.")));
    if (!personal) alternatives.push(route("cloudrun", d("Choose this if the company already uses a big cloud.", "Choose when the organisation already standardises on a major cloud.")));
  }

  if (!passed.some((x) => x.platform.id === "n8n") && primary.platform.id !== "n8n" && !alternatives.some((x) => x.platform.id === "n8n")) {
    pass("n8n", automation ? d("Possible, but the team can write code, so keep the logic in tested code.", "Possible, but prefer tested code where the logic is complex.") : d("Not a fit: this is an application, not a chain of tool-to-tool steps.", "Not a fit: an application, not a trigger-and-action workflow."));
  }
  return { shape, primary, alternatives: alternatives.slice(0, 3), passed, restricted };
}
