import { INDUSTRIES, REGS_REVIEWED } from "../kb/industries";
import { VENDORS_REVIEWED } from "../kb/vendors";
import { PLATFORMS } from "../kb/deploy";
import { VALUE_READING } from "../kb/caution";

/** Content freshness helpers. Pure: no network, no DOM. */
export const STALE_AFTER_DAYS = 90;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** Parses "3 December 2026" or "December 2026" (first of the month). Returns null if unparseable. */
export function parseReviewDate(s: string): Date | null {
  const m = /^\s*(?:(\d{1,2})\s+)?([A-Za-z]+)\s+(\d{4})\s*$/.exec(s ?? "");
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  const day = m[1] ? Number(m[1]) : 1;
  const year = Number(m[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (dt.getUTCMonth() !== month || dt.getUTCDate() !== day) return null;
  return dt;
}

const DAY = 86400000;
const localDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

/** Whole calendar days between the review date and now. Null if the date cannot be parsed. */
export function ageDays(reviewed: string, now: Date): number | null {
  const r = parseReviewDate(reviewed);
  if (!r) return null;
  return Math.round((localDay(now) - r.getTime()) / DAY);
}

/** Stale when more than STALE_AFTER_DAYS old. An unparseable date counts as stale. */
export function isStale(reviewed: string, now: Date): boolean {
  const a = ageDays(reviewed, now);
  return a === null ? true : a > STALE_AFTER_DAYS;
}

/** Days since the sector rules were reviewed. */
export const contentAgeDays = (now: Date = new Date()): number | null => ageDays(REGS_REVIEWED, now);

/** A visible sentence for the banner and proposal when content is stale, else an empty string. */
export function staleSentence(now: Date = new Date()): string {
  const a = contentAgeDays(now);
  if (a === null || a <= STALE_AFTER_DAYS) return "";
  return `This guidance was last checked ${a} days ago and may be out of date. Check the sources before relying on it.`;
}

export interface SourceRef { url: string; used: string }

/** Every distinct https URL used by the app, with a label of where it is used (all uses joined). */
export function collectSources(): SourceRef[] {
  const map = new Map<string, string[]>();
  const add = (url: string, used: string) => {
    if (!/^https:\/\//i.test(url)) return;
    const list = map.get(url) ?? [];
    if (!list.includes(used)) list.push(used);
    map.set(url, list);
  };
  for (const ind of INDUSTRIES) for (const r of ind.regs) for (const u of r.sources) add(u, `${ind.label}: ${r.name}`);
  for (const p of PLATFORMS) for (const u of p.sources) add(u, `Deploy: ${p.name}`);
  for (const v of VALUE_READING) add(v.url, `Value reading: ${v.label}`);
  return [...map.entries()].map(([url, used]) => ({ url, used: used.join("; ") }));
}

export type LinkClass = "ok" | "blocked" | "dead";

/** blocked means "could not be checked automatically", not proof the link is dead. */
/** Sites that answer 404 to automated requests from cloud servers although the page opens in a browser. A 404 here needs a manual look. */
export const CHECK_BY_HAND_HOSTS = ["www.fda.gov"];
const byHand = (url?: string) => { try { return !!url && CHECK_BY_HAND_HOSTS.includes(new URL(url).hostname); } catch { return false; } };

export function classifyStatus(status: number | "error", url?: string): LinkClass {
  if (status === "error") return "dead";
  if (status >= 200 && status < 400) return "ok";
  if ((status === 404 || status === 410) && byHand(url)) return "blocked";
  if (status === 404 || status === 410) return "dead";
  return "blocked";
}

export interface LinkResult { url: string; used: string; status: number | "error" | "unchecked" }
export interface ReportInput {
  now: Date;
  regsReviewed: string;
  vendorsReviewed: string;
  deployReviewed: string;
  links: LinkResult[];
}

export function buildReport(input: ReportInput): { markdown: string; problems: boolean } {
  const { now, regsReviewed, vendorsReviewed, deployReviewed, links } = input;
  const rows: [string, string, string][] = [
    ["Sector rules and standards", "REGS_REVIEWED", regsReviewed],
    ["Example products", "VENDORS_REVIEWED", vendorsReviewed],
    ["Deployment platforms", "DEPLOY_REVIEWED", deployReviewed],
  ];
  const stale = rows.map(([, , s]) => isStale(s, now));
  const dead = links.filter((l) => l.status !== "unchecked" && classifyStatus(l.status, l.url) === "dead");
  const blocked = links.filter((l) => l.status !== "unchecked" && classifyStatus(l.status, l.url) === "blocked");
  const unchecked = links.filter((l) => l.status === "unchecked");
  const problems = stale.some(Boolean) || dead.length > 0;
  const day = now.toISOString().slice(0, 10);
  const L: string[] = [];
  L.push(`# Content freshness report (${day})`, "");
  L.push(problems ? "**Something needs attention.**" : "Everything looks current.", "");
  L.push("## Review dates", "", "| Content | Constant | Last reviewed | Age | Status |", "| --- | --- | --- | --- | --- |");
  rows.forEach(([name, key, s], i) => {
    const a = ageDays(s, now);
    L.push(`| ${name} | \`${key}\` | ${s} | ${a === null ? "unknown" : `${a} days`} | ${stale[i] ? `STALE (over ${STALE_AFTER_DAYS} days)` : "current"} |`);
  });
  L.push("");
  L.push(`## Dead links (${dead.length})`, "");
  if (dead.length) for (const l of dead) L.push(`- ${l.url} (${l.status === "error" ? "network or DNS error" : `HTTP ${l.status}`}). Used in: ${l.used}`);
  else L.push("None found.");
  L.push("");
  L.push(`## Could not be checked automatically (${blocked.length + unchecked.length})`, "");
  if (blocked.length + unchecked.length) {
    L.push("These are NOT confirmed broken. The site refused or could not answer an automated request (for example 403, 429 or a server error). **Needs a manual look in a browser.**", "");
    for (const l of blocked) L.push(`- ${l.url} (HTTP ${l.status}). Used in: ${l.used}`);
    for (const l of unchecked) L.push(`- ${l.url} (not checked). Used in: ${l.used}`);
  } else L.push("None.");
  L.push("");
  L.push("## What to do", "",
    "- [ ] Re-read the sources for each sector rule and vendor fact, and correct any wording that has changed.",
    "- [ ] Replace or remove dead links in `src/kb/industries.ts`, `src/kb/deploy.ts` and `src/kb/caution.ts`.",
    "- [ ] Open each link listed as needing a manual look and confirm it still works.",
    "- [ ] Update `REGS_REVIEWED`, `VENDORS_REVIEWED` and `DEPLOY_REVIEWED` in code to today's date.",
    "- [ ] Run `npm test`.", "");
  L.push(`Checked ${links.length} links.`);
  return { markdown: L.join("\n") + "\n", problems };
}
