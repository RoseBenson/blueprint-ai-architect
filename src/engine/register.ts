import { industryById } from "../kb/industries";
import { assessCompliance } from "./compliance";
import { reviewState, STATUSES, type ReviewStatus, type Status } from "./governance";
import { buildPlan } from "./plan";
import type { Extras } from "./share";
import type { CostAssumptions, Profile } from "../kb/types";
import { zip } from "./zip";

/** The part of a saved plan the register needs. */
export interface RegisterSource { id: string; name: string; savedAt: number; profile: Partial<Profile>; overrides: Partial<CostAssumptions>; extras: Extras }

export interface RegisterRow {
  id: string;
  name: string;
  sector: string;
  pattern: string;
  tier: "High-risk" | "Limited-risk" | "Minimal-risk";
  highRisks: number;
  owner: string;
  status: Status;
  nextReview: string;
  overdue: boolean;
  review: ReviewStatus;
  /** For example "3 of 6". */
  signoffs: string;
  /** Sign-offs whose record no longer matches its edit check. */
  altered: number;
  monthlyCost: number;
  updated: string;
}

const TIER = { high: "High-risk", limited: "Limited-risk", minimal: "Minimal-risk" } as const;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function buildRegister(saved: RegisterSource[], now = new Date()): RegisterRow[] {
  const today = now.toISOString().slice(0, 10);
  return saved.map((x) => {
    const plan = buildPlan(x.profile, x.overrides);
    const rs = reviewState(plan, x.extras.reviews);
    const gov = x.extras.gov;
    return {
      id: x.id,
      name: x.name,
      sector: industryById(plan.profile.industry).label,
      pattern: plan.archetypes.map((a) => a.name).join(" + "),
      tier: TIER[assessCompliance(plan).tier],
      highRisks: plan.risks.filter((r) => r.level === "high").length,
      owner: gov.owner,
      status: gov.status,
      nextReview: gov.nextReview,
      overdue: !!gov.nextReview && gov.nextReview < today && gov.status !== "retired",
      review: rs.status,
      signoffs: `${rs.approved} of ${rs.required.length}`,
      altered: rs.altered.length,
      monthlyCost: Math.round(plan.cost.monthlyLikely),
      updated: iso(x.savedAt),
    };
  });
}

export const statusLabel = (s: Status) => STATUSES.find((x) => x.id === s)?.label ?? s;

export const REGISTER_COLUMNS = ["System", "Sector", "Pattern", "EU AI Act category (likely)", "High risks", "Owner", "Status", "Next review", "Review overdue", "Sign-off status", "Required sign-offs approved", "Sign-offs edited after recording", "Likely monthly running cost", "Last saved"] as const;

export const registerCells = (r: RegisterRow): string[] => [r.name, r.sector, r.pattern, r.tier, String(r.highRisks), r.owner, statusLabel(r.status), r.nextReview, r.overdue ? "Yes" : "No", r.review, r.signoffs, String(r.altered), String(r.monthlyCost), r.updated];

/** Spreadsheet programs run text that starts with these characters as a formula, so they are neutralised. */
const safe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? "'" + s : s);

/** CSV that opens correctly in Excel: byte-order mark, CRLF line ends, quoted fields. */
export function registerToCsv(rows: RegisterRow[]): string {
  const q = (s: string) => `"${safe(s).replace(/"/g, '""')}"`;
  return "﻿" + [REGISTER_COLUMNS.map(q).join(","), ...rows.map((r) => registerCells(r).map(q).join(","))].join("\r\n") + "\r\n";
}

const x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const col = (i: number) => String.fromCharCode(65 + i);

/** An Excel workbook with one sheet. Cells are plain text, so nothing in it can run as a formula. */
export function registerToXlsx(rows: RegisterRow[], now = new Date()): Uint8Array {
  const widths = [34, 26, 34, 24, 11, 22, 12, 13, 14, 18, 18, 18, 18, 13];
  const cell = (c: number, r: number, v: string, style: number) => `<c r="${col(c)}${r}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const header = `<row r="1">${REGISTER_COLUMNS.map((h, c) => cell(c, 1, h, 1)).join("")}</row>`;
  const body = rows.map((r, i) => `<row r="${i + 2}">${registerCells(r).map((v, c) => cell(c, i + 2, v, 0)).join("")}</row>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${header}${body}</sheetData><autoFilter ref="A1:${col(REGISTER_COLUMNS.length - 1)}${Math.max(1, rows.length + 1)}"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F6F8B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zip([
    { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="AI system register" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: styles },
    { name: "xl/worksheets/sheet1.xml", data: sheet },
  ], now);
}
