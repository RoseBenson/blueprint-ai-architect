import { LAYERS } from "../kb/components";
import type { Component, Layer } from "../kb/types";

export const NODE_W = 178;
export const NODE_H = 60;
const GAP_X = 70;
const GAP_Y = 22;
const PAD = 28;
const HEAD = 34;
const FLOW: Layer[] = ["users", "experience", "orchestration", "intelligence", "knowledge", "integration"];

export interface LNode { id: string; comp: Component; x: number; y: number; lines: string[] }
export interface LEdge { from: string; to: string; d: string }
export interface LBand { layer: Layer; label: string; x: number; w: number }
export interface Layout { nodes: LNode[]; edges: LEdge[]; bands: LBand[]; gov: { label: string; y: number; h: number } | null; width: number; height: number }

/** Splits a name into at most two short lines for the box. */
export function wrap(name: string, max = 23): string[] {
  const words = name.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

/** Flow runs left to right through the layers, with governance as a band underneath. Only links between present components are drawn. */
export function layoutDiagram(components: Component[]): Layout {
  const present = new Set(components.map((c) => c.id));
  const cols = FLOW.map((layer) => ({ layer, items: components.filter((c) => c.layer === layer) })).filter((c) => c.items.length);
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
    const perRow = Math.max(1, Math.floor((flowW - PAD * 2 + GAP_X) / (NODE_W + GAP_X / 2)));
    const rows = Math.ceil(gov.length / perRow);
    const gy = height - PAD + 18;
    const step = NODE_W + GAP_X / 2;
    gov.forEach((c, i) => nodes.push({ id: c.id, comp: c, x: PAD + (i % perRow) * step, y: gy + HEAD + Math.floor(i / perRow) * (NODE_H + GAP_Y), lines: wrap(c.name) }));
    const h = HEAD + rows * NODE_H + (rows - 1) * GAP_Y + 14;
    govBox = { label: "Runs across everything: governance and operations", y: gy, h };
    height = gy + h + PAD;
  }

  const pos = new Map(nodes.map((n) => [n.id, n]));
  const hasRouter = present.has("router");
  const edges: LEdge[] = [];
  const seen = new Set<string>();
  for (const c of components) {
    for (const t of c.to) {
      if (!present.has(t) || seen.has(c.id + ">" + t)) continue;
      // when a model chooser sits between them, the direct link would only be noise
      if (hasRouter && (c.id === "orchestrator" || c.id === "agent-runtime") && (t === "llm" || t === "llm-small")) continue;
      const a = pos.get(c.id)!, b = pos.get(t)!;
      if (c.layer === "governance" || b.comp.layer === "governance") continue;
      const ca = colIndex.get(a.comp.layer)!, cb = colIndex.get(b.comp.layer)!;
      if (ca === cb) continue;
      seen.add(c.id + ">" + t);
      const fwd = cb > ca;
      const x1 = fwd ? a.x + NODE_W : a.x, x2 = fwd ? b.x : b.x + NODE_W;
      const y1 = a.y + NODE_H / 2, y2 = b.y + NODE_H / 2;
      const dx = Math.max(36, Math.abs(x2 - x1) * 0.45) * (fwd ? 1 : -1);
      edges.push({ from: c.id, to: t, d: `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}` });
    }
  }
  return { nodes, edges, bands, gov: govBox, width: flowW, height };
}

/** The same design as Mermaid text, for people who keep diagrams in their own documents. */
export function toMermaid(components: Component[]): string {
  const present = new Set(components.map((c) => c.id));
  const safe = (id: string) => id.replace(/[^a-z0-9]/gi, "_");
  const lines = ["flowchart LR"];
  for (const layer of LAYERS) {
    const items = components.filter((c) => c.layer === layer.id && layer.id !== "governance");
    if (!items.length) continue;
    lines.push(`  subgraph ${safe(layer.id)}["${layer.label}"]`);
    for (const c of items) lines.push(`    ${safe(c.id)}["${c.name}"]`);
    lines.push("  end");
  }
  const hasRouter = present.has("router");
  for (const c of components) {
    if (c.layer === "governance") continue;
    for (const t of c.to) {
      if (!present.has(t)) continue;
      const target = components.find((x) => x.id === t)!;
      if (target.layer === "governance" || target.layer === c.layer) continue;
      if (hasRouter && (c.id === "orchestrator" || c.id === "agent-runtime") && (t === "llm" || t === "llm-small")) continue;
      lines.push(`  ${safe(c.id)} --> ${safe(t)}`);
    }
  }
  const gov = components.filter((c) => c.layer === "governance");
  if (gov.length) lines.push(`  subgraph governance["Governance and operations"]`, ...gov.map((c) => `    ${safe(c.id)}["${c.name}"]`), "  end");
  return lines.join("\n");
}
