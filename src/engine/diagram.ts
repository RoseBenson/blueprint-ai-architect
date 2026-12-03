import { LAYERS } from "../kb/components";
import type { Component, Layer } from "../kb/types";

export const NODE_W = 184;
export const NODE_H = 62;
const GAP_X = 66;
const GAP_Y = 22;
const PAD = 28;
const HEAD = 34;
const FLOW: Layer[] = ["users", "experience", "orchestration", "intelligence", "knowledge", "integration"];

export interface LNode { id: string; comp: Component; x: number; y: number; lines: string[] }
export interface LEdge { from: string; to: string; d: string }
export interface LBand { layer: Layer; label: string; x: number; w: number }
export interface Layout { nodes: LNode[]; edges: LEdge[]; bands: LBand[]; gov: { label: string; y: number; h: number } | null; width: number; height: number }

/** Splits a name into at most two short lines for the box. */
export function wrap(name: string, max = 21): string[] {
  const words = name.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

/** Which parts hand work to which. Governance parts sit outside the flow, so they have no links. */
export function linkPairs(components: Component[]): [string, string][] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const hasRouter = byId.has("router");
  const out: [string, string][] = [];
  const seen = new Set<string>();
  for (const c of components) {
    if (c.layer === "governance") continue;
    for (const t of c.to) {
      const target = byId.get(t);
      if (!target || target.layer === "governance" || seen.has(c.id + ">" + t)) continue;
      // when a model chooser sits between them, the direct link would only be noise
      if (hasRouter && (c.id === "orchestrator" || c.id === "agent-runtime") && (t === "llm" || t === "llm-small")) continue;
      seen.add(c.id + ">" + t);
      out.push([c.id, t]);
    }
  }
  return out;
}

/** Re-orders each column so connected parts sit near each other, which cuts down on crossing lines. */
function orderColumns(cols: { items: Component[] }[], pairs: [string, string][]) {
  const colOf = new Map<string, number>();
  cols.forEach((c, i) => c.items.forEach((x) => colOf.set(x.id, i)));
  const rank = new Map<string, number>();
  const rerank = (c: { items: Component[] }) => c.items.forEach((x, i) => rank.set(x.id, c.items.length > 1 ? i / (c.items.length - 1) : 0.5));
  cols.forEach(rerank);
  for (let pass = 0; pass < 6; pass++) {
    const order = cols.map((_, i) => i);
    if (pass % 2) order.reverse();
    for (const ci of order) {
      const col = cols[ci];
      const score = new Map<string, number>();
      for (const x of col.items) {
        const ns = pairs.flatMap(([a, b]) => (a === x.id ? [b] : b === x.id ? [a] : [])).filter((n) => colOf.has(n) && colOf.get(n) !== ci);
        score.set(x.id, ns.length ? ns.reduce((s, n) => s + rank.get(n)!, 0) / ns.length : rank.get(x.id)!);
      }
      col.items.sort((p, q) => score.get(p.id)! - score.get(q.id)!);
      rerank(col);
    }
  }
}

/** Flow runs left to right through the layers, with governance as a band underneath. Only links between present components are drawn. */
export function layoutDiagram(components: Component[]): Layout {
  const pairs = linkPairs(components);
  const cols = FLOW.map((layer) => ({ layer, items: components.filter((c) => c.layer === layer) })).filter((c) => c.items.length);
  orderColumns(cols, pairs);
  const colIndex = new Map(cols.map((c, i) => [c.layer, i]));
  const tallest = Math.max(1, ...cols.map((c) => c.items.length));
  const bodyH = tallest * NODE_H + (tallest - 1) * GAP_Y;
  const nodes: LNode[] = [];
  const bands: LBand[] = [];
  cols.forEach((col, ci) => {
    const x = PAD + ci * (NODE_W + GAP_X);
    const h = col.items.length * NODE_H + (col.items.length - 1) * GAP_Y;
    const top = PAD + HEAD + (bodyH - h) / 2; // centre short columns against the tallest
    col.items.forEach((c, i) => nodes.push({ id: c.id, comp: c, x, y: top + i * (NODE_H + GAP_Y), lines: wrap(c.name) }));
    bands.push({ layer: col.layer, label: LAYERS.find((l) => l.id === col.layer)!.label, x, w: NODE_W });
  });
  const flowW = PAD * 2 + cols.length * NODE_W + (cols.length - 1) * GAP_X;
  let height = PAD * 2 + HEAD + bodyH;

  // governance runs underneath, wrapped into rows
  const gov = components.filter((c) => c.layer === "governance");
  let govBox: Layout["gov"] = null;
  if (gov.length) {
    const step = NODE_W + GAP_X / 2;
    const perRow = Math.max(1, Math.floor((flowW - PAD * 2 + GAP_X / 2) / step));
    const rows = Math.ceil(gov.length / perRow);
    const gy = height - PAD + 18;
    gov.forEach((c, i) => nodes.push({ id: c.id, comp: c, x: PAD + (i % perRow) * step, y: gy + HEAD + Math.floor(i / perRow) * (NODE_H + GAP_Y), lines: wrap(c.name) }));
    const h = HEAD + rows * NODE_H + (rows - 1) * GAP_Y + 14;
    govBox = { label: "Runs across everything: governance and operations", y: gy, h };
    height = gy + h + PAD;
  }

  const pos = new Map(nodes.map((n) => [n.id, n]));
  const edges: LEdge[] = [];
  for (const [from, to] of pairs) {
    const a = pos.get(from)!, b = pos.get(to)!;
    const ca = colIndex.get(a.comp.layer)!, cb = colIndex.get(b.comp.layer)!;
    const y1 = a.y + NODE_H / 2, y2 = b.y + NODE_H / 2;
    if (ca === cb) {
      // two parts in the same column: a small arc out to the right-hand side
      const x = a.x + NODE_W;
      const bulge = 26 + Math.min(18, Math.abs(y2 - y1) / 8);
      edges.push({ from, to, d: `M${x} ${y1} C${x + bulge} ${y1}, ${x + bulge} ${y2}, ${x} ${y2}` });
      continue;
    }
    const fwd = cb > ca;
    const x1 = fwd ? a.x + NODE_W : a.x, x2 = fwd ? b.x : b.x + NODE_W;
    const dx = Math.max(34, Math.abs(x2 - x1) * 0.45) * (fwd ? 1 : -1);
    edges.push({ from, to, d: `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}` });
  }
  return { nodes, edges, bands, gov: govBox, width: flowW, height };
}

/** The same design as Mermaid text, for people who keep diagrams in their own documents. */
export function toMermaid(components: Component[]): string {
  const safe = (id: string) => id.replace(/[^a-z0-9]/gi, "_");
  const lines = ["flowchart LR"];
  for (const layer of LAYERS) {
    const items = components.filter((c) => c.layer === layer.id && layer.id !== "governance");
    if (!items.length) continue;
    lines.push(`  subgraph ${safe(layer.id)}["${layer.label}"]`);
    for (const c of items) lines.push(`    ${safe(c.id)}["${c.name}"]`);
    lines.push("  end");
  }
  for (const [a, b] of linkPairs(components)) lines.push(`  ${safe(a)} --> ${safe(b)}`);
  const gov = components.filter((c) => c.layer === "governance");
  if (gov.length) lines.push(`  subgraph governance["Governance and operations"]`, ...gov.map((c) => `    ${safe(c.id)}["${c.name}"]`), "  end");
  return lines.join("\n");
}
