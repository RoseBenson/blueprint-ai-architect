// Content freshness check. Writes freshness-report.md and, in CI, sets problems=true|false. Always exits 0.
// Usage: node scripts/check-freshness.mjs [--now YYYY-MM-DD] [--offline]
import { build } from "esbuild";
import { mkdtempSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const offline = args.includes("--offline");
const ni = args.indexOf("--now");
const now = ni >= 0 ? new Date(args[ni + 1] + "T12:00:00") : new Date();
if (isNaN(now.getTime())) { console.error("Bad --now value"); process.exit(0); }

const dir = mkdtempSync(join(tmpdir(), "freshness-"));
const out = join(dir, "fresh.mjs");
await build({
  stdin: {
    contents: 'export * from "./src/engine/freshness";export { REGS_REVIEWED } from "./src/kb/industries";export { VENDORS_REVIEWED } from "./src/kb/vendors";export { DEPLOY_REVIEWED } from "./src/kb/deploy";',
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error",
});
const f = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

async function probe(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: ctl.signal, headers: { "User-Agent": "content-freshness-check" } });
    try { await res.body?.cancel(); } catch { /* ignore */ }
    return res.status;
  } finally { clearTimeout(timer); }
}
async function check(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await probe(url); } catch { /* retry once */ }
  }
  return "error";
}

const sources = f.collectSources();
const links = new Array(sources.length);
if (offline) sources.forEach((s, i) => (links[i] = { ...s, status: "unchecked" }));
else {
  let next = 0;
  const worker = async () => {
    while (next < sources.length) {
      const i = next++;
      links[i] = { ...sources[i], status: await check(sources[i].url) };
      console.log(`${String(links[i].status).padEnd(6)} ${f.classifyStatus(links[i].status, sources[i].url).padEnd(8)} ${sources[i].url}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}

const { markdown, problems } = f.buildReport({ now, regsReviewed: f.REGS_REVIEWED, vendorsReviewed: f.VENDORS_REVIEWED, deployReviewed: f.DEPLOY_REVIEWED, links });
writeFileSync(join(root, "freshness-report.md"), markdown);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `problems=${problems}\n`);
console.log(`Report written to freshness-report.md (problems=${problems})`);
process.exit(0);
