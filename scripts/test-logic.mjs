// Tests for the pure architect logic (no screen needed). Run with: npm test
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "architect-"));
const out = join(dir, "logic.mjs");
await build({
  stdin: {
    contents: 'export * from "./src/ai";' + ["plan", "cost", "diagram", "doc", "ask", "format", "compare", "compliance", "value", "readiness", "security", "evalplan", "vendors", "sequence", "iac", "deck", "share", "zip", "brand", "governance", "register", "slides", "docx", "pptx", "merge", "deploy", "freshness"].map((m) => `export * from "./src/engine/${m}";`).join("") +
      ["archetypes", "components", "questions", "risks", "topics", "examples", "types", "industries", "readiness", "vendors", "caution", "deploy"].map((m) => `export * from "./src/kb/${m}";`).join(""),
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error",
});
const g = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log("  ok   ", name); } catch (e) { console.error("  FAIL ", name, "\n       ", e.message); process.exitCode = 1; } };
const atest = async (name, fn) => { try { await fn(); passed++; console.log("  ok   ", name); } catch (e) { console.error("  FAIL ", name, "\n       ", e.message); process.exitCode = 1; } };

// a small seeded random generator so the fuzz tests are repeatable
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const randomProfile = (r) => {
  const p = {};
  for (const q of g.QUESTIONS) {
    if (q.multi) p[q.id] = q.options.filter(() => r() < 0.3).map((o) => o.id);
    else p[q.id] = q.options[Math.floor(r() * q.options.length)].id;
  }
  return p;
};

console.log("knowledge base");
test("component ids are unique and every link and archetype part points at a real component", () => {
  const ids = g.COMPONENTS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of g.COMPONENTS) for (const t of c.to) assert.ok(ids.includes(t), `${c.id} links to unknown ${t}`);
  const r = rng(7);
  for (let i = 0; i < 80; i++) { const p = g.normalizeProfile(randomProfile(r)); for (const a of g.ARCHETYPES) for (const id of a.components(p)) assert.ok(ids.includes(id), `${a.id} uses unknown ${id}`); }
});
test("every component, archetype, risk and topic has text for both audiences", () => {
  const dual = (x, where) => { assert.ok(x.plain && x.plain.length > 8, where + " plain"); assert.ok(x.tech && x.tech.length > 8, where + " tech"); };
  for (const c of g.COMPONENTS) { dual(c.desc, c.id); dual(c.options, c.id); }
  for (const a of g.ARCHETYPES) { dual(a.tagline, a.id); dual(a.summary, a.id); dual(a.eval, a.id); a.kpis.forEach((k) => dual(k, a.id)); a.pitfalls.forEach((k) => dual(k, a.id)); }
  for (const r of g.RISKS) { dual(r.why, r.id); dual(r.fix, r.id); }
  for (const t of g.TOPICS) dual(t.answer, t.id);
  for (const q of g.QUESTIONS) { dual(q.text, q.id); dual(q.help, q.id); }
});
test("questions have unique options, valid fallbacks, and cover every profile field", () => {
  const fields = Object.keys(g.DEFAULT_PROFILE).filter((k) => k !== "name" && k !== "summary");
  assert.deepEqual(g.QUESTIONS.map((q) => q.id).sort(), fields.sort());
  for (const q of g.QUESTIONS) {
    const ids = q.options.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, q.id);
    for (const f of [].concat(q.fallback)) assert.ok(ids.includes(f), `${q.id} fallback ${f}`);
    assert.equal(!!q.multi, Array.isArray(q.fallback), q.id + " multi matches fallback shape");
  }
});
test("every goal an interview offers is claimed by a pattern, and every pattern weight names a real goal", () => {
  const goals = g.QUESTIONS.find((q) => q.id === "goals").options.map((o) => o.id);
  for (const id of goals) assert.ok(g.ARCHETYPES.some((a) => a.weights[id] === 3), `no pattern headlines ${id}`);
  for (const a of g.ARCHETYPES) for (const k of Object.keys(a.weights)) assert.ok(goals.includes(k), `${a.id} weight ${k}`);
});
test("topics are unique, related links resolve, and keywords are lower case", () => {
  const ids = g.TOPICS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(g.TOPICS.length >= 35);
  for (const t of g.TOPICS) { for (const r of t.related) assert.ok(ids.includes(r), `${t.id} related ${r}`); for (const k of t.keywords) assert.equal(k, k.toLowerCase()); assert.ok(g.CATEGORIES.includes(t.category)); }
  assert.equal(new Set(g.RISKS.map((r) => r.id)).size, g.RISKS.length);
});

console.log("profiles");
test("a partial, wrong or hostile profile is repaired into a full valid one", () => {
  const p = g.normalizeProfile({ goals: ["nope", "extract"], volume: "enormous", users: 5, name: "  x  ", summary: 7, knowledge: [] });
  assert.deepEqual(p.goals, ["extract"]);
  assert.equal(p.volume, "small");
  assert.equal(p.users, "staff");
  assert.equal(p.name, "x");
  assert.equal(p.summary, "");
  assert.deepEqual(p.knowledge, ["docs"]);
  assert.deepEqual(g.normalizeProfile(null), g.DEFAULT_PROFILE);
  assert.equal(g.normalizeProfile({ name: "a".repeat(500) }).name.length, 80);
});

console.log("recommendation");
test("each single goal leads to its own pattern", () => {
  const want = { qa: "rag", extract: "docproc", automate: "agent", generate: "copilot", classify: "classifier", predict: "ml", vision: "vision", voice: "voice", search: "recsys", code: "codeassist", analyse: "bi", detect: "anomaly", translate: "translate", moderate: "moderation", research: "research", coach: "coach", summarise: "summarise" };
  for (const [goal, id] of Object.entries(want)) assert.equal(g.buildPlan({ goals: [goal] }).archetypes[0].id, id, goal);
});
test("several goals give a main pattern plus up to two supporting ones, and no repeats", () => {
  const plan = g.buildPlan({ goals: ["qa", "extract", "automate", "generate"] });
  assert.ok(plan.archetypes.length >= 2 && plan.archetypes.length <= 3);
  assert.equal(new Set(plan.archetypes.map((a) => a.id)).size, plan.archetypes.length);
  assert.ok(plan.later.every((a) => !plan.archetypes.includes(a)));
});
test("the data you have nudges the choice: database data favours prediction over documents", () => {
  const onDocs = g.buildPlan({ goals: ["predict", "qa"], knowledge: ["docs"] }).archetypes[0].id;
  const onDb = g.buildPlan({ goals: ["predict", "qa"], knowledge: ["db"], team: "ml" }).archetypes[0].id;
  assert.equal(onDb, "ml");
  assert.ok(onDocs === "rag" || onDocs === "ml");
});
test("model tier follows stakes, task and volume", () => {
  assert.equal(g.buildPlan({ goals: ["classify"] }).tier, "small");
  assert.equal(g.buildPlan({ goals: ["automate"], stakes: "medium" }).tier, "frontier");
  assert.equal(g.buildPlan({ goals: ["qa"], stakes: "high" }).tier, "frontier");
  assert.equal(g.buildPlan({ goals: ["qa"], stakes: "low", volume: "small" }).tier, "mid");
  assert.equal(g.buildPlan({ goals: ["qa"], stakes: "low", volume: "huge" }).tier, "small");
});

console.log("architecture");
test("answers change the design: privacy, scale, actions and review add the right parts", () => {
  const ids = (p) => new Set(g.buildPlan(p).components.map((c) => c.id));
  assert.ok(ids({ goals: ["qa"], sensitivity: "personal" }).has("pii"));
  assert.ok(!ids({ goals: ["qa"], sensitivity: "public" }).has("pii"));
  assert.ok(ids({ goals: ["qa"], sensitivity: "regulated" }).has("audit"));
  assert.ok(ids({ goals: ["qa"], volume: "large" }).has("router") && ids({ goals: ["qa"], volume: "large" }).has("cache"));
  assert.ok(!ids({ goals: ["qa"], volume: "tiny" }).has("router"));
  assert.ok(ids({ goals: ["qa"], users: "customers" }).has("guardrails"));
  assert.ok(ids({ goals: ["automate"], integration: "actions" }).has("audit"));
  assert.ok(ids({ goals: ["automate"] }).has("agent-runtime") && !ids({ goals: ["automate"] }).has("orchestrator"));
  assert.ok(!ids({ goals: ["qa"], users: "systems" }).has("ui-chat"));
  assert.ok(ids({ goals: ["qa"], stakes: "high", oversight: "always" }).has("ui-review"));
  assert.ok(!ids({ goals: ["predict"] }).has("llm"));
});
test("the diagram places every part once, with no overlaps, and links only real parts", () => {
  const r = rng(11);
  for (let i = 0; i < 120; i++) {
    const plan = g.buildPlan(randomProfile(r));
    const lay = g.layoutDiagram(plan.components);
    assert.equal(lay.nodes.length, plan.components.length);
    assert.equal(new Set(lay.nodes.map((n) => n.id)).size, lay.nodes.length);
    for (const a of lay.nodes) { assert.ok(a.x >= 0 && a.y >= 0 && a.x + g.NODE_W <= lay.width + 1 && a.y + g.NODE_H <= lay.height + 1, `${a.id} inside canvas`); }
    for (let x = 0; x < lay.nodes.length; x++) for (let y = x + 1; y < lay.nodes.length; y++) {
      const a = lay.nodes[x], b = lay.nodes[y];
      assert.ok(a.x + g.NODE_W <= b.x || b.x + g.NODE_W <= a.x || a.y + g.NODE_H <= b.y || b.y + g.NODE_H <= a.y, `${a.id} overlaps ${b.id}`);
    }
    const ids = new Set(lay.nodes.map((n) => n.id));
    for (const e of lay.edges) assert.ok(ids.has(e.from) && ids.has(e.to));
    assert.ok(lay.edges.length >= 1, "something is connected");
  }
});
test("every part name fits its box on at most two lines without losing a word", () => {
  for (const c of g.COMPONENTS) {
    const lines = g.wrap(c.name);
    assert.ok(lines.length <= 2, c.name);
    assert.equal(lines.join(" "), c.name, "no words dropped: " + c.name);
    for (const l of lines) assert.ok(l.length <= 24, `${c.name}: "${l}" too long for the box`);
  }
});
test("a model chooser replaces the direct links to the models", () => {
  const lay = g.layoutDiagram(g.buildPlan({ goals: ["qa"], volume: "large" }).components);
  assert.ok(lay.edges.some((e) => e.from === "router" && e.to === "llm"));
  assert.ok(!lay.edges.some((e) => e.from === "orchestrator" && e.to === "llm"));
});
test("the Mermaid text mentions every non-governance part and parses as lines", () => {
  const plan = g.buildPlan({ goals: ["qa"], sensitivity: "personal" });
  const m = g.toMermaid(plan.components);
  assert.ok(m.startsWith("flowchart LR"));
  for (const c of plan.components) assert.ok(m.includes(c.name), c.name);
  assert.equal((m.match(/subgraph/g) ?? []).length, (m.match(/\n\s*end/g) ?? []).length);
});

console.log("cost");
test("cost rises with volume and every figure is a sane number", () => {
  const monthly = (volume) => g.buildPlan({ goals: ["qa"], volume }).cost.monthlyLikely;
  const series = ["tiny", "small", "medium", "large", "huge"].map(monthly);
  for (let i = 1; i < series.length; i++) assert.ok(series[i] > series[i - 1], "monotonic " + series.join(","));
  const c = g.buildPlan({ goals: ["qa"] }).cost;
  assert.ok(c.monthlyLow < c.monthlyLikely && c.monthlyLikely < c.monthlyHigh);
  assert.ok(Math.abs(c.lines.reduce((s, l) => s + l.monthly, 0) - c.monthlyLikely) < 1e-6);
  assert.ok(c.firstYear > c.buildCost);
});
test("editing a price or a volume changes the estimate in the right direction", () => {
  const base = g.buildPlan({ goals: ["qa"], volume: "medium" });
  const dearer = g.buildPlan({ goals: ["qa"], volume: "medium" }, { price: { ...base.assumptions.price, mid: { in: 30, out: 150 } } });
  assert.ok(dearer.cost.monthlyLikely > base.cost.monthlyLikely);
  const busier = g.buildPlan({ goals: ["qa"], volume: "medium" }, { requestsPerDay: base.assumptions.requestsPerDay * 4 });
  assert.ok(busier.cost.monthlyLikely > base.cost.monthlyLikely);
  const cached = g.buildPlan({ goals: ["qa"], volume: "medium" }, { cacheHitPct: 60 });
  assert.ok(cached.cost.monthlyLikely < base.cost.monthlyLikely);
});
test("self-hosting swaps usage charges for server costs, and human review shows up as a cost", () => {
  const hosted = g.buildPlan({ goals: ["qa"], hosting: "any", sensitivity: "internal" }).cost.lines.map((l) => l.label);
  const own = g.buildPlan({ goals: ["qa"], hosting: "onprem" }).cost.lines.map((l) => l.label);
  assert.ok(hosted.includes("Language model usage") && !hosted.includes("Self-hosted model servers"));
  assert.ok(own.includes("Self-hosted model servers") && !own.includes("Language model usage"));
  const approve = g.buildPlan({ goals: ["qa"], oversight: "always", volume: "medium" }).cost.lines.find((l) => l.label === "People reviewing results");
  const none = g.buildPlan({ goals: ["qa"], oversight: "none", volume: "medium" }).cost.lines.find((l) => l.label === "People reviewing results");
  assert.ok(approve && approve.monthly > 0 && !none);
});
test("non-language projects cost nothing in tokens, and agents cost more than answer bots", () => {
  assert.ok(!g.buildPlan({ goals: ["predict"] }).cost.lines.some((l) => l.label === "Language model usage"));
  const agent = g.buildPlan({ goals: ["automate"], volume: "medium", oversight: "none" }).cost.lines.find((l) => l.label === "Language model usage").monthly;
  const bot = g.buildPlan({ goals: ["qa"], volume: "medium", oversight: "none" }).cost.lines.find((l) => l.label === "Language model usage").monthly;
  assert.ok(agent > bot);
});
test("difficulty raises the effort estimate", () => {
  const w = (p) => g.buildPlan({ goals: ["qa"], ...p }).cost.buildWeeks;
  assert.ok(w({ integration: "actions" }) > w({ integration: "readonly" }));
  assert.ok(w({ sensitivity: "regulated" }) > w({ sensitivity: "internal" }));
  assert.ok(w({ team: "none" }) > w({ team: "ml" }));
  assert.ok(w({ languages: "many" }) > w({ languages: "one" }));
});
test("money reads well", () => {
  assert.equal(g.money(0), "$0");
  assert.equal(g.money(950), "$950");
  assert.equal(g.money(2400), "$2.4k");
  assert.equal(g.money(48_000), "$48k");
  assert.equal(g.money(1_300_000), "$1.3M");
  assert.equal(g.range(1000, 5000), "$1.0k to $5.0k");
});

console.log("decisions, flags, risks and roadmap");
test("where it runs follows sensitivity and hosting rules", () => {
  const dep = (p) => g.buildPlan({ goals: ["qa"], ...p }).decisions.find((x) => x.id === "deployment").choice;
  assert.equal(dep({ hosting: "onprem" }), "Self-hosted");
  assert.equal(dep({ sensitivity: "secret" }), "Self-hosted");
  assert.equal(dep({ sensitivity: "regulated" }), "Private cloud endpoints");
  assert.equal(dep({ hosting: "private" }), "Private cloud endpoints");
  assert.equal(dep({ sensitivity: "internal" }), "Managed cloud service");
});
test("build or buy follows the team and the budget", () => {
  const bb = (p) => g.buildPlan({ goals: ["qa"], ...p }).decisions.find((x) => x.id === "buildbuy").choice;
  assert.equal(bb({ team: "none" }), "Buy or use a partner");
  assert.equal(bb({ team: "devs", budget: "medium" }), "Assemble from managed services");
  assert.equal(bb({ team: "ml", budget: "high" }), "Build the core, buy the commodity parts");
});
test("contradictory answers are called out", () => {
  const titles = (p) => g.buildPlan({ goals: ["qa"], ...p }).flags.map((f) => f.title);
  assert.ok(titles({ stakes: "high", oversight: "none" }).includes("High stakes with no human checking"));
  assert.ok(titles({ sensitivity: "secret", hosting: "any" }).includes("Confidential data, but any cloud allowed"));
  assert.ok(g.buildPlan({ goals: ["automate"], integration: "actions", oversight: "none" }).flags.some((f) => f.title.startsWith("It can change things")));
  assert.ok(g.buildPlan({ goals: ["automate"], latency: "instant" }).flags.some((f) => f.title.startsWith("Instant answers")));
  assert.deepEqual(g.buildPlan({ goals: ["qa"], stakes: "low", sensitivity: "public", volume: "tiny", languages: "one" }).flags, []);
});
test("risks are sorted worst first and respond to the answers", () => {
  const plan = g.buildPlan({ goals: ["automate"], integration: "actions", oversight: "none", sensitivity: "regulated", stakes: "high" });
  const order = { high: 0, medium: 1, low: 2 };
  for (let i = 1; i < plan.risks.length; i++) assert.ok(order[plan.risks[i - 1].level] <= order[plan.risks[i].level]);
  const ids = plan.risks.map((r) => r.id);
  for (const id of ["injection", "privacy", "irreversible", "regulation", "hallucination"]) assert.ok(ids.includes(id), id);
  assert.equal(plan.risks.find((r) => r.id === "irreversible").level, "high");
  assert.ok(!g.buildPlan({ goals: ["predict"], sensitivity: "public" }).risks.some((r) => r.id === "hallucination"));
  assert.ok(g.buildPlan({ goals: ["generate"], users: "customers" }).risks.some((r) => r.id === "ip" && r.level === "high"));
});
test("the roadmap has five phases that stretch with the timeline and shrink with a capable team", () => {
  const weeks = (p) => g.buildPlan({ goals: ["qa"], ...p }).roadmap.slice(0, 4).reduce((s, ph) => s + ph.weeks, 0);
  assert.equal(g.buildPlan({ goals: ["qa"] }).roadmap.length, 5);
  assert.ok(weeks({ timeline: "weeks" }) < weeks({ timeline: "quarter" }) && weeks({ timeline: "quarter" }) < weeks({ timeline: "year" }));
  assert.ok(weeks({ team: "none" }) > weeks({ team: "devs" }));
  const risky = g.buildPlan({ goals: ["qa"], sensitivity: "regulated" }).roadmap[0].steps.length;
  assert.ok(risky > g.buildPlan({ goals: ["qa"], sensitivity: "internal", stakes: "low" }).roadmap[0].steps.length, "compliance step added");
});
test("the two audiences read differently but say the same thing", () => {
  const plan = g.buildPlan({ goals: ["qa", "automate"] });
  const a = g.buildDoc(plan, "plain", new Date(2026, 0, 1)), b = g.buildDoc(plan, "tech", new Date(2026, 0, 1));
  assert.notDeepEqual(a, b);
  assert.equal(a.length, b.length);
  assert.deepEqual(a.map((x) => x.t), b.map((x) => x.t));
});

console.log("document");
test("the proposal has every section, no gaps, and exports to Markdown and HTML", () => {
  const plan = g.buildPlan({ goals: ["qa", "classify"], name: "Help desk <bot> & more", summary: "Faster answers." });
  const blocks = g.buildDoc(plan, "plain", new Date(2026, 0, 15));
  const heads = blocks.filter((b) => b.t === "h2").map((b) => b.text);
  for (const h of ["Summary", "What we heard", "Recommended approach", "Architecture", "Key decisions", "Cost estimate", "Risks and how to handle them", "Roadmap", "How to measure success", "Common pitfalls", "About this document"]) assert.ok(heads.includes(h), h);
  const md = g.toMarkdown(blocks);
  assert.ok(md.startsWith("# Help desk <bot> & more") && md.includes("```mermaid") && md.includes("2026-01-15"));
  for (const bad of ["undefined", "NaN", "[object"]) assert.ok(!md.includes(bad), bad);
  const html = g.toHtml(blocks, "<svg></svg>", "T");
  assert.ok(html.includes("&lt;bot&gt;") && !html.includes("<bot>"), "HTML is escaped");
  assert.ok(html.includes("<svg></svg>") && html.includes("</html>"));
  assert.ok(!html.includes("mermaid"));
});
test("a table cell with a pipe cannot break the Markdown table", () => {
  const md = g.toMarkdown([{ t: "table", head: ["a|b", "c"], rows: [["x|y", "z\nw"]] }]);
  assert.equal(md.split("\n").filter((l) => l.startsWith("|")).length, 3);
  assert.ok(md.includes("x\\|y") && md.includes("z w"));
});

console.log("ask the architect");
test("each suggested question lands on the right topic", () => {
  const want = { "Should I fine-tune a model or use RAG?": "rag-vs-finetune", "What drives the cost?": "cost-drivers", "How do I reduce hallucinations?": "hallucination", "Do I need a vector database?": "vector-db", "Agent or fixed workflow?": "agent-vs-workflow", "How do I test an AI system?": "evals" };
  assert.deepEqual(Object.keys(want), g.SUGGESTIONS);
  for (const [q, id] of Object.entries(want)) assert.equal(g.answer(q, null, "plain").title, g.TOPICS.find((t) => t.id === id).title, q);
});
test("plain-spoken questions find topics", () => {
  const t = (q) => g.answer(q, null, "plain").title;
  assert.match(t("what is a context window"), /context window/i);
  assert.match(t("is my data safe with openai?"), /data safe/i);
  assert.match(t("can I run llama on our own servers"), /open-weights/i);
  assert.match(t("what is prompt injection"), /prompt injection/i);
  assert.match(t("do I need a team of data scientists"), /team/i);
});
test("nonsense gets an honest answer with ways forward, never an invention", () => {
  for (const q of ["", "asdf qwerty", "what is the weather", "tell me a joke"]) {
    const a = g.answer(q, null, "plain");
    assert.equal(a.kind, "none", q);
    assert.ok(a.more.length >= 1 || !q);
  }
  assert.match(g.answer("zzz", null, "plain").text, /rule-based|Try/);
});
test("with a project loaded, questions about it are answered from the plan", () => {
  const plan = g.buildPlan({ goals: ["qa"], name: "Help bot", volume: "medium" });
  const cost = g.answer("how much will my project cost?", plan, "plain");
  assert.equal(cost.kind, "plan");
  assert.ok(cost.text.includes(g.money(plan.cost.monthlyLikely)));
  assert.equal(g.answer("what are the risks in my plan", plan, "plain").kind, "plan");
  assert.equal(g.answer("how long will this take", plan, "plain").kind, "plan");
  assert.equal(g.answer("what is in my architecture", plan, "tech").kind, "plan");
  const general = g.answer("What drives the cost?", plan, "plain");
  assert.equal(general.kind, "topic");
  assert.ok(general.project && general.project.includes("Help bot"));
  assert.equal(g.answer("What drives the cost?", null, "plain").project, undefined);
});
test("related topics offered next are real and exclude the answer itself", () => {
  for (const t of g.TOPICS) { const a = g.answer(t.title, null, "plain"); for (const id of a.more) assert.ok(g.TOPICS.some((x) => x.id === id), id); }
});

console.log("robustness");
test("the new patterns bring their own parts, risks and costs", () => {
  const ids = (goal, p = {}) => new Set(g.buildPlan({ goals: [goal], ...p }).components.map((c) => c.id));
  assert.ok(ids("coach").has("memory") && ids("coach").has("vector-db"));
  assert.ok(ids("research").has("agent-runtime") && ids("research").has("search-index"));
  assert.ok(ids("summarise").has("speech") && ids("summarise").has("workflow-engine"));
  assert.ok(ids("translate").has("ui-review") && ids("moderate").has("audit"));
  const risk = (goal, p = {}) => g.buildPlan({ goals: [goal], ...p }).risks.map((r) => r.id);
  assert.ok(risk("translate", { languages: "many" }).includes("language"));
  assert.ok(risk("summarise").includes("consent"));
  assert.ok(risk("research").includes("injection"));
  assert.ok(risk("moderate", { stakes: "high" }).includes("bias"));
  assert.ok(g.buildPlan({ goals: ["summarise"] }).cost.lines.some((l) => l.label === "Per-use engines"), "transcription is a per-use cost");
  assert.ok(g.buildPlan({ goals: ["research"], volume: "medium" }).cost.monthlyLikely > g.buildPlan({ goals: ["coach"], volume: "medium" }).cost.monthlyLikely, "multi-step research costs more than coaching");
});
test("spot-check labour shrinks as volume grows and moderation uses a small model", () => {
  const share = (volume) => g.buildPlan({ goals: ["moderate"], volume, oversight: "sampled" }).assumptions.reviewShare;
  assert.ok(share("large") < share("medium") && share("medium") < share("small"));
  assert.equal(g.buildPlan({ goals: ["moderate"] }).tier, "small");
});
test("comparing two plans lists what differs", () => {
  const a = g.buildPlan({ goals: ["qa"], volume: "small" });
  const b = g.buildPlan({ goals: ["qa", "automate"], volume: "large", integration: "actions" });
  const same = g.comparePlans(a, a);
  assert.equal(same.onlyA.length + same.onlyB.length + same.risksA.length + same.risksB.length + same.decisionChanges.length, 0);
  const x = g.comparePlans(a, b);
  assert.ok(x.onlyB.length > 0, "the bigger plan has parts the smaller one lacks");
  assert.ok(x.shared.length > 0 && x.sharedRisks.length > 0);
  const y = g.comparePlans(b, a);
  assert.deepEqual(x.onlyA, y.onlyB);
  assert.deepEqual(x.risksB, y.risksA);
});
test("sector packs are consistent and change the plan", () => {
  assert.equal(g.INDUSTRIES[0].id, "general");
  assert.ok(g.INDUSTRIES.length >= 7);
  const q = (id) => g.QUESTIONS.find((x) => x.id === id);
  for (const ind of g.INDUSTRIES) {
    assert.ok(ind.hourlyCost > 0 && ind.outcomes.length >= 2, ind.id);
    for (const part of ind.parts) assert.ok(g.COMPONENTS.some((c) => c.id === part), ind.id + " part " + part);
    for (const [k, v] of Object.entries(ind.defaults)) {
      const ids = q(k).options.map((o) => o.id);
      for (const one of [].concat(v)) assert.ok(ids.includes(one), ind.id + " default " + k + "=" + one);
    }
    if (ind.id !== "general") assert.ok(ind.regs.length >= 3, ind.id + " needs rules");
    for (const r of ind.regs) assert.ok(r.name && r.scope.plain.length > 20 && r.actions.tech.length > 20, r.id);
  }
  // defaults apply to skipped questions, and never override an answer
  assert.equal(g.normalizeProfile({ industry: "healthcare" }).sensitivity, "regulated");
  assert.equal(g.normalizeProfile({ industry: "healthcare", sensitivity: "public" }).sensitivity, "public");
  assert.equal(g.normalizeProfile({ industry: "nonsense" }).industry, "general");
  const parts = (industry, goals) => new Set(g.buildPlan({ industry, goals }).components.map((c) => c.id));
  assert.ok(parts("healthcare", ["extract"]).has("clinical-safety") && parts("healthcare", ["extract"]).has("ehr-integration"));
  assert.ok(parts("finance", ["detect"]).has("model-risk") && parts("finance", ["detect"]).has("explainability"));
  assert.ok(parts("manufacturing", ["predict"]).has("edge-runtime") && parts("public", ["qa"]).has("transparency-record") && parts("retail", ["qa"]).has("catalogue"));
  assert.ok(!parts("general", ["qa"]).has("clinical-safety"));
  const risks = (industry, goals, extra = {}) => g.buildPlan({ industry, goals, ...extra }).risks.map((r) => r.id);
  assert.ok(risks("healthcare", ["extract"]).includes("clinical"));
  assert.ok(risks("finance", ["predict"]).includes("modelrisk") && risks("finance", ["predict"]).includes("autodecision"));
  assert.ok(risks("manufacturing", ["automate"], { integration: "actions" }).includes("safetyfunction"));
  assert.ok(!risks("general", ["qa"]).includes("clinical"));
  for (const e of g.EXAMPLES.filter((x) => x.industry && x.industry !== "general")) {
    const plan = g.buildPlan(e.profile);
    assert.equal(plan.profile.industry, e.industry, e.id);
    for (const part of g.INDUSTRIES.find((i) => i.id === e.industry).parts) assert.ok(plan.components.some((c) => c.id === part), e.id + " has " + part);
  }
  assert.equal(g.buildPlan(g.EXAMPLES.find((e) => e.id === "fraud").profile).archetypes[0].id, "anomaly");
  assert.equal(g.buildPlan(g.EXAMPLES.find((e) => e.id === "inspection").profile).archetypes[0].id, "vision");
  assert.equal(g.buildPlan(g.EXAMPLES.find((e) => e.id === "recommend").profile).archetypes[0].id, "recsys");
});
const ex = (id) => g.EXAMPLES.find((e) => e.id === id).profile;
const planOf = (id) => g.buildPlan(ex(id));

test("EU AI Act tier follows the use, and controls map onto the plan", () => {
  assert.equal(g.assessCompliance(planOf("coding")).tier, "high");
  assert.equal(g.assessCompliance(planOf("claims")).tier, "high");
  assert.equal(g.assessCompliance(planOf("shopping")).tier, "limited");
  assert.equal(g.assessCompliance(planOf("knowledge")).tier, "minimal");
  assert.equal(g.assessCompliance(planOf("fraud")).tier, "minimal", "fraud detection alone is not a credit-scoring use");
  const c = g.assessCompliance(planOf("coding"));
  assert.ok(c.obligations.length >= 8 && c.reasons.length >= 1 && c.regs.length >= 3 && c.checklist.length >= 6);
  assert.ok(c.frameworks.some((f) => f.id === "gdpr") && c.frameworks.some((f) => f.id === "nist"));
  const pii = c.frameworks.find((f) => f.id === "gdpr").controls.find((x) => x.part === "pii");
  assert.equal(pii.status, "design", "a part that is in the plan counts as covered");
  const lone = g.assessCompliance(g.buildPlan({ goals: ["qa"], sensitivity: "public", users: "staff" }));
  assert.ok(!lone.frameworks.some((f) => f.id === "gdpr"));
  for (const f of c.frameworks) for (const k of f.controls) assert.ok(["design", "add", "org"].includes(k.status));
});

test("business case maths is consistent and honest about weak cases", () => {
  const plan = planOf("support");
  const v0 = g.defaultValueInputs(plan);
  const r = g.computeValue(plan, v0);
  assert.ok(Number.isFinite(r.monthlyBenefit) && r.monthlyBenefit > 0);
  assert.equal(r.curve.length, 36);
  assert.ok(Math.abs(r.threeYearNet - r.curve[35]) < 1e-6);
  const [low, mid, high] = r.scenarios;
  assert.ok(low.net < mid.net && mid.net < high.net);
  const none = g.computeValue(plan, { ...v0, minutesSaved: 0, errorsAvoided: 0, otherMonthly: 0 });
  assert.equal(none.payback, null);
  assert.ok(none.netMonthly < 0);
  assert.ok(g.computeValue(plan, { ...v0, hourlyCost: v0.hourlyCost * 2 }).monthlyBenefit > r.monthlyBenefit);
  assert.ok(g.computeValue(plan, { ...v0, adoptionPct: 200 }).monthlyBenefit <= g.computeValue(plan, { ...v0, adoptionPct: 100 }).monthlyBenefit + 1e-6, "adoption is capped at 100%");
  assert.ok(g.computeValue(planOf("fraud"), g.defaultValueInputs(planOf("fraud"))).lossDriven);
  assert.ok(r.launchMonth >= 1 && r.payback > r.launchMonth, "nothing pays back before it goes live");
  assert.ok(r.curve[0] < 0 && r.curve[r.launchMonth - 1] < 0, "the build is paid for first");
  assert.ok(g.computeValue(plan, { ...v0, realisationPct: 100 }).monthlyBenefit > g.computeValue(plan, { ...v0, realisationPct: 25 }).monthlyBenefit);
  assert.ok(r.monthlyBenefit < g.computeValue(plan, { ...v0, realisationPct: 100 }).monthlyBenefit, "default assumes only part of saved time is banked");
  const be = r.breakEvenAdoption;
  assert.ok(be === null || (be >= 0 && be <= 100));
  assert.ok(g.defaultValueInputs(planOf("coding")).hourlyCost > g.defaultValueInputs(planOf("shopping")).hourlyCost, "sector sets the hourly cost");
});

test("readiness scoring and verdicts", () => {
  assert.equal(g.assessReadiness({}).verdict, null);
  const all = (n) => Object.fromEntries(g.STATEMENTS.map((s) => [s.id, n]));
  assert.equal(g.assessReadiness(all(3)).overall, 100);
  assert.equal(g.assessReadiness(all(3)).verdict.title, "Ready to start");
  assert.equal(g.assessReadiness(all(0)).verdict.level, "high");
  const dataBad = { ...all(3), d1: 0, d2: 0, d3: 0 };
  const r = g.assessReadiness(dataBad);
  assert.equal(r.verdict.title, "Fix the data first");
  assert.equal(r.actions[0].dim, "Data");
  assert.deepEqual(g.assessReadiness({ ...all(2), s1: 9, g1: -1 }).answered, 10, "out-of-range answers are ignored");
  const mid = g.assessReadiness(all(2));
  assert.equal(mid.verdict.level, "medium", "67% overall means start small and close the gaps");
});

test("threat model reflects the design", () => {
  const llm = g.buildThreatModel(planOf("shopping"));
  assert.ok(llm.owasp.some((t) => t.code === "LLM01") && llm.owasp.some((t) => t.code === "LLM10"));
  const ml = g.buildThreatModel(planOf("forecast"));
  assert.ok(!ml.owasp.some((t) => ["LLM01", "LLM06", "LLM09"].includes(t.code)), "no language-model threats without a language model");
  const act = g.buildThreatModel(g.buildPlan({ goals: ["automate"], integration: "actions", oversight: "none" }));
  assert.equal(act.owasp.find((t) => t.code === "LLM06").level, "high");
  const order = { high: 0, medium: 1, low: 2 };
  for (const list of [llm.owasp, llm.stride]) for (let i = 1; i < list.length; i++) assert.ok(order[list[i - 1].level] <= order[list[i].level]);
  assert.ok(llm.stride.length >= 5 && llm.notes.length >= 1);
});

test("evaluation plan scales with the stakes", () => {
  const lo = g.buildEvalPlan(g.buildPlan({ goals: ["qa"], stakes: "low" }));
  const hi = g.buildEvalPlan(g.buildPlan({ goals: ["qa"], stakes: "high" }));
  assert.ok(hi.testSetSize > lo.testSetSize && hi.perSlice > lo.perSlice);
  assert.ok(hi.metrics.some((m) => m.name === "Faithfulness" && m.target === "98%") && lo.metrics.some((m) => m.name === "Faithfulness" && m.target === "90%"));
  assert.ok(hi.metrics.some((m) => m.name === "Response time") && hi.metrics.some((m) => m.name === "Cost per request"));
  const multi = g.buildEvalPlan(g.buildPlan({ goals: ["qa"], languages: "many", industry: "healthcare" }));
  assert.ok(multi.slices.some((s) => /language/i.test(s)) && multi.slices.some((s) => /Clinically/.test(s)));
  for (const a of g.ARCHETYPES) assert.ok(g.buildEvalPlan(g.buildPlan({ goals: [Object.keys(a.weights).find((k) => a.weights[k] === 3)] })).metrics.length >= 3, a.id);
});

test("vendor shortlist respects hosting rules", () => {
  const onprem = g.buildShortlist(g.buildPlan({ goals: ["qa"], hosting: "onprem" }));
  assert.ok(onprem.length > 5);
  for (const s of onprem) for (const p of s.products) assert.ok(p.where.includes("o"), s.part + " " + p.name);
  const secret = g.buildShortlist(g.buildPlan({ goals: ["qa"], sensitivity: "secret" }));
  for (const s of secret) for (const p of s.products) assert.ok(p.where.includes("o"));
  const priv = g.buildShortlist(g.buildPlan({ goals: ["qa"], hosting: "private" }));
  for (const s of priv) for (const p of s.products) assert.ok(/[po]/.test(p.where));
  const managed = g.buildShortlist(g.buildPlan({ goals: ["qa"], team: "none", budget: "low" })).find((s) => s.part === "vector-db");
  assert.notEqual(managed.products[0].kind, "open source", "small teams see managed options first");
  for (const c of g.VENDOR_CATEGORIES) assert.ok(g.COMPONENTS.some((x) => x.id === c.part), "unknown part " + c.part);
  assert.ok(g.VENDORS_REVIEWED.length > 4);
});

test("request-flow diagram only uses parts of the plan", () => {
  for (const e of g.EXAMPLES) {
    const plan = g.buildPlan(e.profile);
    const seq = g.buildSequence(plan);
    const ids = new Set([...plan.components.map((c) => c.id), "user"]);
    assert.ok(seq.steps.length >= 4, e.id);
    const used = new Set(seq.participants.map((x) => x.id));
    for (const p of seq.participants) assert.ok(ids.has(p.id), e.id + " " + p.id);
    for (const st of seq.steps) assert.ok(used.has(st.from) && used.has(st.to), e.id + " step endpoints are participants");
    const m = g.toMermaidSequence(seq);
    assert.ok(m.startsWith("sequenceDiagram") && !m.includes("undefined"));
  }
  assert.equal(g.buildSequence(planOf("fraud")).participants[0].name, "Your software");
});

test("infrastructure templates are sensible for each cloud", () => {
  const plan = planOf("support");
  const balanced = (t) => (t.match(/{/g) ?? []).length === (t.match(/}/g) ?? []).length;
  for (const cloud of ["aws", "azure", "gcp"]) {
    const t = g.toTerraform(plan, cloud);
    assert.ok(balanced(t), cloud + " braces balance");
    assert.ok(!t.includes("undefined") && !t.includes("[object"), cloud);
    assert.ok(t.includes("terraform validate") && t.includes("required_providers"), cloud);
  }
  assert.ok(g.toTerraform(plan, "aws").includes("bedrock:InvokeModel"));
  assert.ok(g.toTerraform(plan, "azure").includes('kind                          = "OpenAI"'));
  assert.ok(g.toTerraform(plan, "gcp").includes("roles/aiplatform.user"));
  const noLlm = g.toTerraform(planOf("forecast"), "aws");
  assert.ok(!noLlm.includes("bedrock"), "no model access without a language model");
  const tricky = g.toTerraform(g.buildPlan({ name: 'Quote " and ${x} %{y}', goals: ["qa"] }), "gcp");
  const code = tricky.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
  assert.ok(code.includes("$${x}") && code.includes("%%{y}") && !/[^$]\$\{x\}/.test(code), "names cannot inject Terraform interpolation");
  assert.ok(g.toTerraform(g.buildPlan({ goals: ["qa"], hosting: "onprem" }), "aws").includes("self-hosted"));
});

test("slide deck is self-contained and escapes content", () => {
  const plan = g.buildPlan({ ...ex("support"), name: "<img src=x onerror=alert(1)> Deck", summary: "A & B <script>x</script>" });
  const html = g.toDeckHtml(plan, "plain", "<svg></svg>", {}, new Date("2026-12-01"));
  assert.ok(html.includes("2026-12-01") && !html.includes("undefined"));
  assert.equal((html.match(/<script/g) ?? []).length, 1, "only the page's own key handler runs");
  assert.ok(!html.includes("<img src=x") && html.includes("&lt;img"));
  assert.ok((html.match(/class="slide/g) ?? []).length >= 9);
  assert.ok(!/https?:\/\//.test(html.replace(/<svg[\s\S]*?<\/svg>/g, "")), "no external links or assets");
  for (const e of g.EXAMPLES) assert.ok(g.toDeckHtml(g.buildPlan(e.profile), "tech", "<svg></svg>").length > 2000, e.id);
});

test("share links round-trip and reject rubbish", () => {
  const plan = g.buildPlan({ ...ex("clinical"), name: "Café – 患者 \u{1F600}" });
  const x = { profile: plan.profile, overrides: { requestsPerDay: 1234 }, extras: { value: { hourlyCost: 77 }, ready: { d1: 3, s1: 2 }, cloud: "gcp" } };
  const back = g.decodeShare(g.encodeShare(x));
  assert.equal(back.profile.name, "Café – 患者 \u{1F600}");
  assert.deepEqual(back.profile, plan.profile);
  assert.equal(back.overrides.requestsPerDay, 1234);
  assert.equal(back.extras.cloud, "gcp");
  assert.equal(back.extras.value.hourlyCost, 77);
  assert.equal(g.decodeShare("not base64 at all!!"), null);
  assert.equal(g.decodeShare(""), null);
  const evil = btoa(JSON.stringify({ v: 1, p: { goals: ["<script>"], sensitivity: "bogus" }, o: { price: "x", calls: "y", requestsPerDay: 5 }, e: { value: { hourlyCost: "1e999", x: 3 }, ready: { d1: 99, d2: 2 }, cloud: "evil" } }));
  const ok = g.decodeShare(evil);
  assert.deepEqual(ok.profile.goals, ["qa"]);
  assert.equal(ok.profile.sensitivity, "internal");
  assert.deepEqual(Object.keys(ok.overrides), ["requestsPerDay"]);
  assert.equal(ok.extras.cloud, "aws");
  assert.deepEqual(ok.extras.ready, { d2: 2 });
  assert.equal(g.codeFromHash("#plan=abc_DEF-1"), "abc_DEF-1");
  assert.equal(g.codeFromHash("#other"), null);
  assert.ok(g.encodeShare(x).length < 3000, "links stay a reasonable length");
});

test("every new engine survives random interviews", () => {
  const r = rng(2024);
  for (let i = 0; i < 300; i++) {
    const plan = g.buildPlan(randomProfile(r));
    const v = g.computeValue(plan, g.defaultValueInputs(plan));
    for (const k of ["monthlyBenefit", "netMonthly", "threeYearNet", "roi3"]) assert.ok(Number.isFinite(v[k]), k);
    const c = g.assessCompliance(plan);
    assert.ok(["high", "limited", "minimal"].includes(c.tier) && c.obligations.length && c.reasons.length);
    assert.ok(g.buildThreatModel(plan).stride.length >= 1);
    assert.ok(g.buildEvalPlan(plan).metrics.length >= 3);
    assert.ok(g.buildSequence(plan).steps.length >= 3);
    for (const cloud of ["aws", "azure", "gcp"]) assert.ok(!g.toTerraform(plan, cloud).includes("undefined"));
    assert.ok(g.buildShortlist(plan).length >= 3);
    assert.ok(g.toDeckHtml(plan, "plain", "").length > 1000);
  }
});

await atest("optional AI layer only calls out when asked, and validates what comes back", async () => {
  const calls = [];
  const fake = (reply, status = 200) => async (url, init) => { calls.push({ url, init }); return { ok: status === 200, status, json: async () => ({ content: [{ type: "text", text: reply }] }) }; };
  // nothing is sent without a key
  await assert.rejects(() => g.callModel("", "s", "u", 100, fake("x")), /API key/);
  assert.equal(calls.length, 0);
  // the request goes only to the model API, with the key in a header and not in the body
  const out = await g.callModel("sk-test", "SYS", "USER", 100, fake("hello"));
  assert.equal(out, "hello");
  assert.equal(calls[0].url, g.AI_ENDPOINT);
  assert.ok(calls[0].url.startsWith("https://api.anthropic.com/"));
  assert.equal(calls[0].init.headers["x-api-key"], "sk-test");
  assert.ok(!calls[0].init.body.includes("sk-test"));
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, g.AI_MODEL);
  assert.equal(body.system, "SYS");
  // errors become readable messages
  await assert.rejects(() => g.callModel("k", "s", "u", 10, fake("", 401)), /rejected that key/);
  await assert.rejects(() => g.callModel("k", "s", "u", 10, fake("", 429)), /rate limiting/);
  await assert.rejects(() => g.callModel("k", "s", "u", 10, async () => { throw new Error("offline"); }), /Could not reach/);
  await assert.rejects(() => g.callModel("k", "s", "u", 10, async () => ({ ok: true, status: 200, json: async () => ({ content: [] }) })), /empty reply/);
  // intake keeps only real option ids, even if the reply is wrapped in prose or hostile
  const good = '```json\n{"name":"Claims bot","summary":"Speed up claims.","goals":["classify","bogus","extract"],"industry":"insurance","stakes":"high","volume":"nonsense","knowledge":"docs","__proto__":{"x":1}}\n```';
  const parsed = g.parseIntake(good);
  assert.deepEqual(parsed.goals, ["classify", "extract"]);
  assert.equal(parsed.industry, "insurance");
  assert.equal(parsed.stakes, "high");
  assert.ok(!("volume" in parsed) && !("knowledge" in parsed), "invalid answers are dropped");
  assert.equal(g.parseIntake("no json here"), null);
  assert.equal(g.parseIntake("{}"), null);
  assert.equal(g.parseIntake("[1,2]"), null);
  const filled = await g.intake("We are an insurer processing motor claims every day.", "k", fake('{"goals":["classify"],"industry":"insurance"}'));
  assert.deepEqual(filled.goals, ["classify"]);
  await assert.rejects(() => g.intake("x", "k", fake("sorry, I cannot")), /could not be turned/);
  // the critique sends a compact summary of the plan and nothing like the stored plans or notes
  const plan = planOf("claims");
  const prompt = g.critiquePrompt(plan);
  assert.ok(prompt.includes(plan.profile.name) && prompt.includes("Estimated cost") && prompt.length < 3000);
  const before = calls.length;
  const text = await g.critique(plan, "k", fake("Strengths: fine."));
  assert.equal(text, "Strengths: fine.");
  assert.equal(calls.length, before + 1);
  assert.ok(JSON.parse(calls[calls.length - 1].init.body).messages[0].content === prompt);
});

test("the proposal document carries every new section and stays safe to open", () => {
  const plan = planOf("coding");
  const extras = { ...g.emptyExtras(), value: { hourlyCost: 88 }, ready: Object.fromEntries(g.STATEMENTS.map((s) => [s.id, 2])), cloud: "aws" };
  const blocks = g.buildDoc(plan, "plain", new Date("2026-12-01"), extras);
  const heads = blocks.filter((b) => b.t === "h2").map((b) => b.text);
  for (const h of ["Business case", "Regulation and compliance", "Security threat model", "Evaluation plan", "How one request moves through the system", "Example products to evaluate", "Readiness", "Roadmap"]) assert.ok(heads.includes(h), h);
  const noReady = g.buildDoc(plan, "plain", new Date(), { ...g.emptyExtras(), value: {}, ready: {}, cloud: "aws" }).filter((b) => b.t === "h2").map((b) => b.text);
  assert.ok(!noReady.includes("Readiness"), "readiness appears only once answered");
  const md = g.toMarkdown(blocks);
  assert.ok(md.includes("sequenceDiagram") && md.includes("LLM01"));
  assert.ok(!md.includes("undefined") && !md.includes("NaN"));
  const html = g.toHtml(g.buildDoc(g.buildPlan({ ...ex("coding"), name: "<script>x</script>" }), "tech", new Date(), extras), "<svg></svg>", "T");
  assert.ok(!html.includes("<script>x"), "names are escaped");
  assert.ok(!/<script/i.test(html), "the proposal page has no scripts");
  for (const e of g.EXAMPLES) { const m = g.toMarkdown(g.buildDoc(g.buildPlan(e.profile), "plain")); assert.ok(!m.includes("undefined") && !m.includes("NaN"), e.id); }
});

test("sector rules say where they apply and how well they were checked", () => {
  const both = (x, w) => { assert.ok(x.plain && x.plain.length > 20, w + " plain"); assert.ok(x.tech && x.tech.length > 20, w + " tech"); };
  let count = 0;
  for (const ind of g.INDUSTRIES) for (const r of ind.regs) {
    count++;
    both(r.scope, r.id); both(r.actions, r.id);
    assert.ok(r.where.length >= 2, r.id + " says where it applies");
    assert.ok(["primary", "secondary", "memory"].includes(r.verified), r.id + " confidence");
    assert.ok(r.sources.every((u) => /^https:\/\//.test(u)), r.id + " sources are links");
    if (r.verified !== "memory") assert.ok(r.sources.length > 0, r.id + " claims a check but cites nothing");
    if (r.watch) assert.ok(r.watch.length > 20, r.id);
  }
  assert.ok(count >= 20);
  const all = JSON.stringify(g.INDUSTRIES) + JSON.stringify(g.RISKS.map((x) => [x.why, x.fix]));
  assert.ok(!all.includes("usually regulated as a medical device"), "device wording is hedged");
  assert.ok(!all.includes("Regulators expect every model"), "model-risk wording is proportionate");
  const mr = g.INDUSTRIES.find((i) => i.id === "finance").regs.find((r) => r.id === "model-risk");
  assert.ok(mr.name.includes("SR 26-2") && mr.name.includes("SR 11-7"), "the US model-risk guidance replacement is named");
  assert.ok(/^\d+ \w+ \d{4}$/.test(g.REGS_REVIEWED), "a review date is shown");
});

test("EU AI Act text reflects the 2026 changes and keeps provider and deployer duties apart", () => {
  const plan = g.buildPlan({ ...ex("coding"), industry: "finance", goals: ["predict"], users: "customers", stakes: "high" });
  const c = g.assessCompliance(plan);
  assert.ok(c.timing.plain.includes("2027") && c.timing.tech.includes("2 Dec 2027") && c.timing.tech.includes("2 Aug 2028"));
  assert.ok(c.roles.plain.includes("provider") && c.roles.plain.includes("Check this with a lawyer"));
  const text = JSON.stringify(c.obligations);
  assert.ok(text.includes("take measures") || text.includes("Take steps"), "AI literacy is the softened duty");
  assert.ok(text.includes("Article 27") && text.includes("public bodies"), "rights assessment is not for everyone");
  assert.ok(text.includes("Article 26") && text.includes("Articles 72 and 73"), "provider and deployer duties are named");
  const gen = g.assessCompliance(g.buildPlan({ ...ex("coding"), industry: "general", goals: ["generate"], users: "customers", stakes: "low" }));
  const genText = JSON.stringify(gen.obligations);
  assert.ok(genText.includes("Article 50(2)") && genText.includes("Article 50(4)"), "marking and disclosure are separate duties");
  assert.ok(c.prohibited.tech.includes("2 December 2026"), "the new ban is listed");
  const mach = g.assessCompliance(g.buildPlan({ ...ex("coding"), industry: "manufacturing", goals: ["vision"], integration: "actions", stakes: "high" }));
  assert.ok(JSON.stringify(mach.reasons).includes("Machinery Regulation"), "machinery goes through its own regulation");
  assert.ok(!JSON.stringify(mach.reasons).includes("high-risk via the product-legislation route"));
});

test("every part of the plan and every export carries a caution", () => {
  for (const area of ["overview", "cost", "value", "compliance", "security", "readiness", "build", "ai"]) { assert.ok(g.CAUTION[area].plain.length > 40 && g.CAUTION[area].tech.length > 40, area); }
  assert.equal(g.CAUTION_TITLE, "Take with caution");
  const plan = planOf("coding");
  const md = g.toMarkdown(g.buildDoc(plan, "plain", new Date("2026-12-01"), { ...g.emptyExtras(), value: {}, ready: Object.fromEntries(g.STATEMENTS.map((s) => [s.id, 2])), cloud: "aws" }));
  assert.ok((md.match(/Take with caution/g) || []).length >= 6, "the proposal repeats the caution where people act on it");
  assert.ok(md.includes("Rules last checked") && md.includes("Rules and product facts were last checked"));
  const deck = g.toDeckHtml(plan, "plain", "<svg></svg>", {}, new Date("2026-12-01"));
  assert.ok((deck.match(/Take with caution/g) || []).length >= 3, "slides carry it too");
  assert.ok(g.CAUTION.value.plain.includes("illustrative") && g.CAUTION.build.tech.includes("illustrative"));
});

test("evaluation plan is honest about small samples and the OWASP edition is labelled", () => {
  assert.equal(g.marginOfError(100), 9.8);
  assert.ok(g.marginOfError(400) < g.marginOfError(100));
  const ep = g.buildEvalPlan(planOf("coding"));
  assert.ok(ep.caution.plain.includes(String(ep.marginPoints)) && ep.caution.tech.includes("not standards"));
  assert.ok(ep.note.plain.includes("illustrative") && ep.note.tech.includes("not industry standards"));
  assert.ok(ep.labelling.tech.includes("rule of thumb"));
  assert.ok(g.OWASP_EDITION.includes("2025") && g.OWASP_EDITION.includes("2026"));
  const tm = g.buildThreatModel(g.buildPlan({ ...ex("coding"), integration: "actions" }));
  assert.ok(tm.notes.some((n) => n.tech.includes("2025")), "the edition is noted in the model");
  assert.ok(tm.notes.some((n) => n.tech.includes("Agentic")), "agent designs are pointed at the agentic list");
});

test("vendor list flags changes and the Azure container uses the current argument", () => {
  const all = g.VENDOR_CATEGORIES.flatMap((c) => c.products);
  assert.ok(all.filter((p) => p.caveat).length >= 15, "changed products carry a caveat");
  assert.ok(!all.some((p) => p.name.includes("Azure AI Foundry")), "the old Foundry name is gone");
  assert.equal(all.find((p) => p.name.startsWith("Arize Phoenix")).kind, "source available");
  assert.ok(all.find((p) => p.name === "MinIO").caveat.includes("archived"));
  assert.ok(g.VENDORS_NOTE.includes("Confirm each one yourself"));
  const az = g.toTerraform(planOf("invoices"), "azure");
  assert.ok(az.includes("storage_account_id") && !az.includes("storage_account_name"), "removed argument is not used");
  assert.ok(az.includes('version = "~> 5.0"') && az.includes("subscription_id"));
  assert.ok(g.toTerraform(planOf("invoices"), "gcp").includes("trimsuffix"), "service account names cannot end in a hyphen");
});

test("hundreds of random interviews all produce a complete, finite plan", () => {
  const r = rng(2026);
  for (let i = 0; i < 400; i++) {
    const plan = g.buildPlan(randomProfile(r));
    assert.ok(plan.archetypes.length >= 1 && plan.components.length >= 4 && plan.roadmap.length === 5 && plan.decisions.length >= 3);
    assert.ok(Number.isFinite(plan.cost.monthlyLikely) && plan.cost.monthlyLikely > 0, "monthly cost");
    assert.ok(Number.isFinite(plan.cost.buildCost) && plan.cost.buildWeeks > 0);
    const md = g.toMarkdown(g.buildDoc(plan, i % 2 ? "plain" : "tech"));
    assert.ok(!/undefined|NaN|\[object/.test(md), "clean document");
  }
});
test("every starter example builds a plan that matches its description", () => {
  assert.equal(g.EXAMPLES.length, 22);
  const first = (id) => g.buildPlan(g.EXAMPLES.find((e) => e.id === id).profile).archetypes[0].id;
  assert.equal(first("support"), "rag");
  assert.equal(first("invoices"), "docproc");
  assert.equal(first("forecast"), "ml");
  assert.equal(first("analytics"), "bi");
  assert.equal(g.buildPlan(g.EXAMPLES.find((e) => e.id === "clinical").profile).decisions.find((x) => x.id === "deployment").choice, "Private cloud endpoints");
  assert.ok(g.buildPlan(g.EXAMPLES.find((e) => e.id === "voice").profile).archetypes.some((a) => a.id === "voice"));
  assert.equal(first("meetings"), "summarise");
  assert.equal(first("moderation"), "moderation");
});

console.log("governance, register, branding and office files");
const PNG1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const dec = new TextDecoder();
// minimal well-formedness check: tags balance, attributes are quoted, no stray ampersands or angle brackets
const wellFormed = (xml, label) => {
  const body = xml.replace(/^<\?xml[^>]*\?>/, "");
  const stack = [];
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
  let last = 0, m;
  const text = (s) => assert.ok(!/[<>]/.test(s) && !/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(s), label + ": bad text " + s.slice(0, 40));
  while ((m = re.exec(body))) {
    text(body.slice(last, m.index)); last = re.lastIndex;
    if (m[1]) assert.equal(stack.pop(), m[2], label + ": mismatched </" + m[2] + ">");
    else if (!m[4]) stack.push(m[2]);
  }
  text(body.slice(last));
  assert.equal(stack.length, 0, label + ": unclosed " + stack.join(","));
};
const txt = (d) => (typeof d === "string" ? d : dec.decode(d));
const parts = (bytes) => Object.fromEntries(g.unzip(bytes).map((f) => [f.name, f.data]));
const check = (bytes, label) => {
  const p = parts(bytes);
  for (const [n, d] of Object.entries(p)) if (/\.(xml|rels)$/.test(n)) wellFormed(txt(d), label + " " + n);
  const types = txt(p["[Content_Types].xml"]);
  for (const n of Object.keys(p)) if (/\.xml$/.test(n) && !n.startsWith("[") && !/_rels|\.rels/.test(n) && n !== "docProps/core.xml") assert.ok(types.includes('PartName="/' + n + '"'), label + ": no content type for " + n);
  return p;
};
const ex2 = (id) => g.EXAMPLES.find((e) => e.id === id).profile;
const evil = { ...ex2("support"), name: 'Bad <name> & "quotes" \u0007' };
const brand = { org: "Acme & Sons", accent: "#b45309", footer: "Confidential <draft>", logo: PNG1 };

test("zip stores files, round-trips them and checks the CRC", () => {
  assert.equal(g.crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const z = g.zip([{ name: "a.txt", data: "héllo" }, { name: "dir/b.bin", data: new Uint8Array([1, 2, 3]) }]);
  const back = g.unzip(z);
  assert.deepEqual(back.map((f) => f.name), ["a.txt", "dir/b.bin"]);
  assert.equal(txt(back[0].data), "héllo");
  const bad = z.slice(); bad[40] ^= 0xff;
  assert.throws(() => g.unzip(bad));
});
test("branding accepts a plain colour and a real PNG, and rejects everything else", () => {
  assert.equal(g.cleanBrand({ accent: "#ABCDEF" }).accent, "#abcdef");
  assert.equal(g.cleanBrand({ accent: "red; background:url(x)" }).accent, g.DEFAULT_ACCENT);
  assert.equal(g.cleanBrand({ logo: PNG1 }).logo, PNG1);
  assert.equal(g.cleanBrand({ logo: "data:image/svg+xml;base64,PHN2Zz4=" }).logo, "");
  assert.equal(g.cleanBrand({ logo: "data:image/png;base64,AAAA" }).logo, "");
  assert.equal(g.cleanBrand({ logo: "data:image/png;base64," + "A".repeat(g.MAX_LOGO_CHARS) }).logo, "");
  assert.equal(g.cleanBrand({ org: "x".repeat(500) }).org.length, 80);
  assert.equal(g.cleanBrand("nonsense").accent, g.DEFAULT_ACCENT);
  assert.equal(g.isBranded(g.emptyBrand()), false);
  assert.equal(g.isBranded(brand), true);
});
test("a sign-off is current only while the plan is unchanged, and changes make it out of date", () => {
  const plan = g.buildPlan(ex2("support"));
  const rev = (area, outcome = "approved", p = plan) => ({ area, name: "A", role: "B", date: "2026-12-01", outcome, comment: "", fingerprint: g.fingerprint(p) });
  assert.equal(g.fingerprint(plan), g.fingerprint(g.buildPlan(ex2("support"))));
  assert.notEqual(g.fingerprint(plan), g.fingerprint(g.buildPlan({ ...ex2("support"), users: "public" })));
  assert.notEqual(g.fingerprint(plan), g.fingerprint(g.buildPlan(ex2("support"), { requestsPerDay: 99999 })));
  assert.equal(g.reviewState(plan, []).status, "not reviewed");
  const req = g.requiredReviews(plan);
  assert.ok(req.includes("technical") && req.includes("security"));
  assert.equal(g.reviewState(plan, [rev("technical")]).status, "in review");
  assert.equal(g.reviewState(plan, req.map((a) => rev(a))).status, "approved");
  assert.equal(g.reviewState(plan, [rev("technical", "changes")]).status, "changes requested");
  const changed = g.buildPlan({ ...ex2("support"), users: "public" });
  const st = g.reviewState(changed, req.map((a) => rev(a)));
  assert.equal(st.status, "out of date");
  assert.equal(st.approved, 0);
  assert.equal(st.stale.length, req.length);
});
test("sector packs add the reviews that sector needs", () => {
  assert.ok(g.requiredReviews(g.buildPlan(ex2("clinical"))).includes("clinical"));
  assert.ok(!g.requiredReviews(g.buildPlan(ex2("support"))).includes("clinical"));
});
test("saved sign-offs and register details survive cleaning, and junk is dropped", () => {
  const e = g.cleanExtras({ gov: { owner: "  Sam  ", status: "live", nextReview: "2027-01-31", notes: "n" }, reviews: [{ area: "security", name: "Kim", role: "CISO", date: "2026-12-01", outcome: "approved", comment: "ok", fingerprint: "abc" }, { area: "nonsense", name: "x" }, "junk"] });
  assert.equal(e.gov.owner, "Sam");
  assert.equal(e.gov.status, "live");
  assert.equal(e.reviews.length, 1);
  assert.equal(g.cleanExtras({ gov: { status: "weird" } }).gov.status, "planned");
  assert.equal(g.cleanExtras({ gov: { nextReview: "tomorrow" } }).gov.nextReview, "");
  assert.deepEqual(g.cleanExtras(undefined).reviews, []);
});
test("the register lists every saved plan with its category, owner and overdue state", () => {
  const mk = (id, p, gov) => ({ id, name: p.name ?? id, savedAt: Date.parse("2026-11-01"), profile: p, overrides: {}, extras: { ...g.emptyExtras(), gov: { ...g.emptyGov(), ...gov } } });
  const rows = g.buildRegister([mk("a", ex2("support"), { owner: "Sam", status: "live", nextReview: "2026-01-01" }), mk("b", ex2("clinical"), {})], new Date("2026-12-03"));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].owner, "Sam");
  assert.equal(rows[0].overdue, true);
  assert.equal(rows[1].tier, "High-risk");
  assert.equal(rows[1].review, "not reviewed");
  assert.match(rows[0].signoffs, /^0 of \d+$/);
});
test("the register CSV has a byte-order mark, CRLF line ends, quoting and a formula guard", () => {
  const row = { id: "x", name: '=HYPERLINK("http://evil")', sector: "a, b", pattern: 'say "hi"', tier: "Minimal-risk", highRisks: 0, owner: "+cmd", status: "live", nextReview: "", overdue: false, review: "approved", signoffs: "1 of 1", monthlyCost: 5, updated: "2026-12-01" };
  const csv = g.registerToCsv([row]);
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes("\r\n") && !/[^\r]\n/.test(csv));
  assert.ok(csv.includes("\"'=HYPERLINK("));
  assert.ok(csv.includes("\"'+cmd\""));
  assert.ok(csv.includes('"say ""hi"""'));
  assert.equal(csv.split("\r\n").length, 3);
});
test("the register Excel file is a well-formed workbook with text-only cells", () => {
  const row = { id: "x", name: "=1+1 <b>&", sector: "s", pattern: "p", tier: "High-risk", highRisks: 2, owner: "o", status: "idea", nextReview: "2027-01-01", overdue: false, review: "not reviewed", signoffs: "0 of 4", monthlyCost: 100, updated: "2026-12-01" };
  const p = check(g.registerToXlsx([row]), "xlsx");
  assert.ok(p["xl/worksheets/sheet1.xml"] && p["xl/workbook.xml"] && p["xl/styles.xml"]);
  const sheet = txt(p["xl/worksheets/sheet1.xml"]);
  assert.ok(!/<f>/.test(sheet));
  assert.ok(sheet.includes("&lt;b&gt;&amp;"));
  assert.ok(sheet.includes('t="inlineStr"'));
  check(g.registerToXlsx([]), "empty xlsx");
});
test("slides carry the sign-off slide only when there is ownership or a review to show", () => {
  const plan = g.buildPlan(ex2("support"));
  assert.ok(!g.buildSlides(plan, "plain").some((s) => s.title === "Ownership and sign-off"));
  const e = { ...g.emptyExtras(), gov: { ...g.emptyGov(), owner: "Sam", nextReview: "2027-03-01" }, reviews: [{ area: "security", name: "Kim", role: "CISO", date: "2026-12-01", outcome: "approved", comment: "", fingerprint: "stale" }] };
  const s = g.buildSlides(plan, "plain", {}, new Date("2026-12-03"), e).find((x) => x.title === "Ownership and sign-off");
  assert.ok(s);
  assert.match(s.lead, /Sam/);
  assert.ok(JSON.stringify(s.table.rows).includes("plan changed since"));
});
test("the proposal gains a governance section only when there is something to show", () => {
  const plan = g.buildPlan(ex2("support"));
  assert.ok(!g.buildDoc(plan, "plain", new Date("2026-12-03")).some((b) => b.text === "Governance and sign-off"));
  const e = { ...g.emptyExtras(), gov: { ...g.emptyGov(), owner: "Sam" } };
  const b = g.buildDoc(plan, "tech", new Date("2026-12-03"), e);
  assert.ok(b.some((x) => x.t === "h2" && x.text === "Governance and sign-off"));
  assert.ok(b.some((x) => x.t === "note" && x.text.startsWith(g.CAUTION_TITLE) && /review records|sign-off/i.test(x.text)));
});
test("branded proposal and slides use the accent, name and footer and still escape everything", () => {
  const plan = g.buildPlan(evil);
  const e = g.emptyExtras();
  const html = g.toHtml(g.buildDoc(plan, "plain", new Date(), e), "<svg></svg>", "T", brand);
  assert.ok(html.includes("Acme &amp; Sons") && html.includes("#b45309") && html.includes("Confidential &lt;draft&gt;"));
  assert.ok(html.includes("data:image/png;base64,"));
  assert.ok(!html.includes("<draft>"));
  const deck = g.toDeckHtml(plan, "plain", "<svg></svg>", {}, new Date(), brand, e);
  assert.ok(deck.includes("Acme &amp; Sons") && deck.includes("#b45309"));
  assert.equal((deck.match(/<script>/g) ?? []).length, 1);
});
test("the Word file has the expected parts, real heading styles and escaped text, with and without a logo", () => {
  const plan = g.buildPlan(evil);
  const blocks = g.buildDoc(plan, "plain", new Date("2026-12-03"), g.emptyExtras());
  const logo = g.logoImage(brand);
  assert.deepEqual([logo.w, logo.h], [1, 1]);
  const img = { bytes: logo.bytes, w: 400, h: 200 };
  for (const [label, o] of [["plain", { title: plan.profile.name }], ["branded", { title: plan.profile.name, brand, logo, diagram: img }]]) {
    const p = check(g.toDocx(blocks, o), "docx " + label);
    for (const n of ["word/document.xml", "word/styles.xml", "word/numbering.xml", "word/footer1.xml", "word/_rels/document.xml.rels", "_rels/.rels", "[Content_Types].xml"]) assert.ok(p[n], "missing " + n);
    const doc = txt(p["word/document.xml"]);
    assert.ok(doc.includes('w:val="Heading1"') && doc.includes('w:val="Title"') && doc.includes("<w:tbl>"));
    assert.ok(doc.includes("Bad &lt;name&gt; &amp; &quot;quotes&quot; "));
    assert.ok(!doc.includes("\u0007"));
    assert.equal(!!p["word/media/image1.png"], label === "branded");
    if (label === "branded") { assert.ok(doc.includes("<w:drawing>")); assert.ok(txt(p["word/footer1.xml"]).includes("Acme &amp; Sons")); assert.ok(txt(p["word/styles.xml"]).includes("B45309")); }
  }
});
test("the PowerPoint file has a master, layout, theme and one slide per slide, with escaped text", () => {
  const plan = g.buildPlan(evil);
  const slides = g.buildSlides(plan, "plain", {}, new Date("2026-12-03"), { ...g.emptyExtras(), gov: { ...g.emptyGov(), owner: "Sam" } });
  const logo = g.logoImage(brand);
  for (const [label, o] of [["plain", { title: plan.profile.name }], ["branded", { title: plan.profile.name, brand, logo, diagram: { bytes: logo.bytes, w: 400, h: 200 } }]]) {
    const p = check(g.toPptx(slides, o), "pptx " + label);
    for (const n of ["ppt/presentation.xml", "ppt/slideMasters/slideMaster1.xml", "ppt/slideLayouts/slideLayout1.xml", "ppt/theme/theme1.xml"]) assert.ok(p[n], "missing " + n);
    for (let i = 1; i <= slides.length; i++) assert.ok(p["ppt/slides/slide" + i + ".xml"] && p["ppt/slides/_rels/slide" + i + ".xml.rels"], "slide " + i);
    assert.ok(!p["ppt/slides/slide" + (slides.length + 1) + ".xml"]);
    assert.ok(txt(p["ppt/slides/slide1.xml"]).includes("Bad &lt;name&gt; &amp; &quot;quotes&quot; "));
    assert.ok(txt(p["ppt/slides/slide4.xml"]).includes("<a:tbl>"));
    assert.equal(!!Object.keys(p).find((n) => n.startsWith("ppt/media/")), label === "branded");
    for (let i = 1; i <= slides.length; i++) { const ids = [...txt(p["ppt/slides/slide" + i + ".xml"]).matchAll(/<p:cNvPr id="(\d+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length, "shape ids unique on slide " + i); }
  }
});

console.log("merge and edit check");
test("a sign-off carries an edit check that reveals hand edits but is not a signature", () => {
  const body = { area: "security", name: "Kim", role: "CISO", date: "2026-12-01", outcome: "approved", comment: "ok", fingerprint: "abc" };
  const r = { ...body, seal: g.sealReview(body) };
  assert.equal(g.isAltered(r), false);
  assert.equal(g.isAltered({ ...r, outcome: "rejected" }), true);
  assert.equal(g.isAltered({ ...r, name: "Someone else" }), true);
  assert.equal(g.isAltered({ ...r, seal: "" }), false, "records from before the check existed are not flagged");
  assert.equal(g.cleanReviews([r])[0].seal, r.seal);
  const plan = g.buildPlan(ex2("support"));
  const good = { ...body, fingerprint: g.fingerprint(plan) };
  const st = g.reviewState(plan, [{ ...good, seal: g.sealReview(good) }, { ...r, area: "legal", outcome: "approved" }]);
  assert.deepEqual(st.altered, ["legal"]);
});
test("merging backups keeps the newer copy, keeps the older in history and combines sign-offs", () => {
  const rev = (area, date, name) => ({ area, name, role: "", date, outcome: "approved", comment: "", fingerprint: "f", seal: "" });
  const mk = (id, savedAt, users, reviews = [], history = []) => ({ id, savedAt, profile: { users }, overrides: {}, extras: { ...g.emptyExtras(), reviews }, history });
  const local = [mk("a", 200, "staff", [rev("security", "2026-12-02", "Local")]), mk("b", 100, "staff")];
  const incoming = [mk("a", 100, "public", [rev("security", "2026-11-01", "Old"), rev("legal", "2026-12-01", "Pat")]), mk("c", 300, "staff"), mk("b", 150, "staff")];
  const r = g.mergeSaved(local, incoming);
  assert.deepEqual([r.added, r.updated, r.kept], [1, 2, 0]);
  assert.deepEqual(r.saved.map((x) => x.id), ["c", "a", "b"].sort((x, y) => r.saved.find((s) => s.id === y).savedAt - r.saved.find((s) => s.id === x).savedAt));
  const a = r.saved.find((x) => x.id === "a");
  assert.equal(a.savedAt, 200, "the newer local copy wins");
  assert.equal(a.profile.users, "staff");
  assert.equal(a.history.length, 1, "the older answers are kept in the history");
  assert.equal(a.history[0].profile.users, "public");
  assert.equal(a.extras.reviews.find((x) => x.area === "security").name, "Local");
  assert.ok(a.extras.reviews.some((x) => x.area === "legal" && x.name === "Pat"));
  const b = r.saved.find((x) => x.id === "b");
  assert.equal(b.savedAt, 150);
  assert.equal(b.history.length, 0, "identical answers are not added to the history");
  const again = g.mergeSaved(r.saved, incoming);
  assert.deepEqual([again.added, again.updated], [0, 0], "merging the same file twice changes nothing");
  assert.equal(again.saved.length, 3);
});


const route = (p) => g.adviseDeployment(g.buildPlan(p)).primary.platform.id;
test("the deployment route follows the answers", () => {
  assert.equal(route({ goals: ["qa"], hosting: "onprem" }), "selfhost");
  assert.equal(route({ goals: ["qa"], sensitivity: "regulated" }), "cloud");
  assert.equal(route({ goals: ["qa"], hosting: "private" }), "cloud");
  assert.equal(route({ goals: ["automate"], integration: "actions", team: "none", users: "staff", sensitivity: "internal" }), "n8n");
  assert.equal(route({ goals: ["qa"], users: "customers", volume: "small", sensitivity: "public" }), "netlify");
  assert.equal(route({ goals: ["qa"], volume: "huge", users: "staff", sensitivity: "internal" }), "cloudrun");
  assert.equal(route({ goals: ["qa"], users: "staff", volume: "small", sensitivity: "internal" }), "render");
});
test("deployment advice is complete and never prints undefined, for every example", () => {
  const ex = g.EXAMPLES ?? [];
  for (const e of ex) {
    const plan = g.buildPlan(e.profile ?? e);
    const a = g.adviseDeployment(plan);
    assert.ok(a.alternatives.length <= 3);
    assert.ok(!a.alternatives.some((r) => r.platform.id === a.primary.platform.id));
    assert.ok(!JSON.stringify(a).includes("undefined"));
    const doc = g.buildDoc(plan, "plain");
    assert.ok(doc.some((b) => b.t === "h2" && b.text === "Deployment and handover"));
    assert.ok(!JSON.stringify(doc).includes("undefined"));
  }
});
test("the platform knowledge base is well formed", () => {
  const ids = ["netlify", "vercel", "cloudflare", "render", "railway", "flyio", "cloudrun", "cloud", "selfhost", "n8n", "powerautomate"];
  assert.deepEqual(g.PLATFORMS.map((p) => p.id).sort(), ids.sort());
  for (const p of g.PLATFORMS) {
    assert.ok(p.unchecked.length > 0, p.id + " lists what could not be confirmed");
    for (const u of p.sources) assert.ok(u.startsWith("https://"), u);
    for (const k of ["tagline", "bestFor", "notFor", "cost", "data", "moving"]) assert.ok(p[k].plain && p[k].tech, p.id + k);
  }
  assert.equal(g.METHODS.length, 3);
  assert.ok(g.METHODS.every((m) => m.steps.length > 2));
  assert.ok(g.HANDOVER_CHECKLIST.length >= 4);
  assert.ok(g.collectSources().some((x) => x.used.startsWith("Deploy:")));
});

test("the quick deploy guide inputs reach sensible routes", () => {
  const r = (p) => g.adviseDeployment(g.buildPlan(p)).primary.platform.id;
  assert.equal(r({ goals: ["qa"], users: "staff", volume: "small", sensitivity: "internal", hosting: "any", team: "devs" }), "render");
  assert.equal(r({ goals: ["automate"], integration: "actions", users: "staff", volume: "small", sensitivity: "internal", hosting: "any", team: "none" }), "n8n");
  assert.equal(r({ goals: ["predict"], users: "staff", volume: "large", sensitivity: "internal", hosting: "any", team: "devs" }), "cloudrun");
  assert.equal(r({ goals: ["qa"], users: "customers", volume: "small", sensitivity: "public", hosting: "any", team: "devs" }), "netlify");
});

test("the deck has a where-it-will-run slide with the recommended platform and the caution", () => {
  const plan = g.buildPlan({ goals: ["qa"], users: "staff", volume: "small", sensitivity: "internal", hosting: "any" });
  for (const mode of ["plain", "tech"]) {
    const sl = g.buildSlides(plan, mode).find((x) => x.title === "Where it will run");
    assert.ok(sl, "slide present");
    assert.ok(sl.lead.includes(g.adviseDeployment(plan).primary.platform.name));
    assert.ok(sl.notes.join(" ").includes(g.DEPLOY_REVIEWED));
    assert.ok(!JSON.stringify(sl).includes("undefined"));
  }
});

console.log(`\n${passed} tests passed${process.exitCode ? ", some FAILED" : ""}`);
