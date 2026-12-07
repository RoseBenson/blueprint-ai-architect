// Tests for the content freshness safety net. Run with: npm test
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync, rmSync, existsSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "freshness-test-"));
const out = join(dir, "fresh.mjs");
await build({
  stdin: {
    contents: 'export * from "./src/engine/freshness";export * from "./src/kb/industries";export * from "./src/kb/vendors";',
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error",
});
const g = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log("  ok   ", name); } catch (e) { console.error("  FAIL ", name, "\n       ", e.message); process.exitCode = 1; } };

console.log("content freshness");
const d = (y, m, day) => new Date(y, m - 1, day, 12);

test("parseReviewDate handles full dates, month-only and junk", () => {
  const a = g.parseReviewDate("3 December 2026");
  assert.equal(a.toISOString().slice(0, 10), "2026-12-03");
  assert.equal(g.parseReviewDate("December 2026").toISOString().slice(0, 10), "2026-12-01");
  for (const junk of ["", "soon", "31 Foo 2026", "31 February 2026", "2026-12-03", "December"]) assert.equal(g.parseReviewDate(junk), null, junk);
});

test("age and staleness at 89, 90 and 91 days", () => {
  const rev = "3 December 2026";
  const at = (n) => d(2026, 12, 3 + n);
  assert.equal(g.ageDays(rev, at(89)), 89);
  assert.equal(g.ageDays(rev, at(90)), 90);
  assert.equal(g.ageDays(rev, at(91)), 91);
  assert.equal(g.STALE_AFTER_DAYS, 90);
  assert.equal(g.isStale(rev, at(89)), false);
  assert.equal(g.isStale(rev, at(90)), false);
  assert.equal(g.isStale(rev, at(91)), true);
  assert.equal(g.ageDays("junk", at(1)), null);
});

test("a 404 from a check-by-hand host is not called dead, but a 404 elsewhere is", () => {
  assert.equal(g.classifyStatus(404, "https://www.fda.gov/x"), "blocked");
  assert.equal(g.classifyStatus(404, "https://example.com/x"), "dead");
  assert.equal(g.classifyStatus("error", "https://www.fda.gov/x"), "dead");
});
test("classifyStatus table", () => {
  const table = [[200, "ok"], [204, "ok"], [301, "ok"], [399, "ok"], [401, "blocked"], [403, "blocked"], [405, "blocked"], [429, "blocked"], [999, "blocked"], [500, "blocked"], [503, "blocked"], [404, "dead"], [410, "dead"], ["error", "dead"]];
  for (const [s, want] of table) assert.equal(g.classifyStatus(s), want, String(s));
});

test("collectSources returns unique https URLs including every Reg source", () => {
  const src = g.collectSources();
  const urls = src.map((s) => s.url);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(src.every((s) => s.url.startsWith("https://") && s.used.length > 0));
  for (const ind of g.INDUSTRIES) for (const r of ind.regs) for (const u of r.sources) assert.ok(urls.includes(u), u);
});

const base = { regsReviewed: "3 December 2026", vendorsReviewed: "3 December 2026", deployReviewed: "3 December 2026" };
const link = (status, url = "https://example.com/x") => ({ url, used: "Somewhere", status });

test("buildReport: current content with ok links has no problems", () => {
  const r = g.buildReport({ ...base, now: d(2026, 12, 10), links: [link(200)] });
  assert.equal(r.problems, false);
  assert.ok(!r.markdown.includes("STALE"));
});

test("buildReport: stale content is flagged", () => {
  const r = g.buildReport({ ...base, now: d(2027, 6, 1), links: [link(200)] });
  assert.equal(r.problems, true);
  assert.ok(r.markdown.includes("STALE"));
});

test("buildReport: dead links are listed with where used", () => {
  const r = g.buildReport({ ...base, now: d(2026, 12, 10), links: [link(404, "https://example.com/gone"), link("error", "https://example.com/dns")] });
  assert.equal(r.problems, true);
  assert.ok(r.markdown.includes("https://example.com/gone") && r.markdown.includes("Used in: Somewhere"));
  assert.ok(r.markdown.includes("Dead links (2)"));
});

test("buildReport: blocked links are listed separately and are not problems", () => {
  const r = g.buildReport({ ...base, now: d(2026, 12, 10), links: [link(403, "https://example.com/blocked"), link(429), link(503)] });
  assert.equal(r.problems, false);
  assert.ok(r.markdown.includes("Dead links (0)"));
  assert.ok(r.markdown.includes("Could not be checked automatically (3)"));
  assert.ok(r.markdown.includes("manual look"));
});

test("script --offline run reports staleness and cleans up", () => {
  const report = join(root, "freshness-report.md");
  if (existsSync(report)) unlinkSync(report);
  try {
    const res = spawnSync(process.execPath, [join(root, "scripts", "check-freshness.mjs"), "--offline", "--now", "2027-06-01"], { cwd: root, encoding: "utf8" });
    assert.equal(res.status, 0, res.stderr);
    assert.ok(existsSync(report), "report written");
    assert.ok(/STALE/.test(readFileSync(report, "utf8")));
  } finally { if (existsSync(report)) unlinkSync(report); }
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
