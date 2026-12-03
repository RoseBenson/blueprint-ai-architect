import { CAUTION_TITLE } from "../kb/caution";
import { darken, darkEnough, DEFAULT_ACCENT, type Brand, type Img } from "./brand";
import { xmlText as x } from "./docx";
import type { Slide } from "./slides";
import { zip } from "./zip";

const W = 12192000, H = 6858000, MX = 560000;
const CW = W - 2 * MX;
const HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const A = `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`;
const hex = (c: string) => c.replace("#", "").toUpperCase();
const PT = 12700;
const FONT = "Calibri";

export interface PptxOptions { title: string; brand?: Brand; logo?: Img | null; diagram?: Img | null; date?: Date }

interface Ctx { id: number; shapes: string[]; rels: { id: string; target: string }[] }
const nid = (c: Ctx) => ++c.id;

const rpr = (sz: number, o: { b?: boolean; i?: boolean; color: string }) => `<a:rPr lang="en-GB" sz="${Math.round(sz * 100)}"${o.b ? ` b="1"` : ""}${o.i ? ` i="1"` : ""} dirty="0"><a:solidFill><a:srgbClr val="${o.color}"/></a:solidFill><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:rPr>`;
const para = (t: string, sz: number, o: { b?: boolean; i?: boolean; color: string; bullet?: boolean; after?: number; align?: string }) =>
  `<a:p><a:pPr${o.bullet ? ` marL="285750" indent="-285750"` : ` marL="0" indent="0"`}${o.align ? ` algn="${o.align}"` : ""}><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="${Math.round((o.after ?? 4) * 100)}"/></a:spcAft>${o.bullet ? `<a:buFont typeface="Arial"/><a:buChar char="•"/>` : `<a:buNone/>`}</a:pPr><a:r>${rpr(sz, o)}<a:t>${x(t)}</a:t></a:r></a:p>`;

function textBox(c: Ctx, name: string, px: number, py: number, w: number, h: number, paras: string, o: { fill?: string; line?: string; inset?: number; anchor?: string } = {}) {
  const ins = o.inset ?? 0;
  c.shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${nid(c)}" name="${x(name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${Math.round(px)}" y="${Math.round(py)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${o.fill ? `<a:solidFill><a:srgbClr val="${o.fill}"/></a:solidFill>` : `<a:noFill/>`}${o.line ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${o.line}"/></a:solidFill></a:ln>` : ""}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="${ins}" tIns="${ins}" rIns="${ins}" bIns="${ins}" anchor="${o.anchor ?? "t"}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paras || `<a:p><a:endParaRPr lang="en-GB"/></a:p>`}</p:txBody></p:sp>`);
}
function rect(c: Ctx, name: string, px: number, py: number, w: number, h: number, fill: string) {
  c.shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${nid(c)}" name="${x(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${Math.round(px)}" y="${Math.round(py)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-GB"/></a:p></p:txBody></p:sp>`);
}
function picture(c: Ctx, rid: string, name: string, descr: string, px: number, py: number, w: number, h: number) {
  c.shapes.push(`<p:pic><p:nvPicPr><p:cNvPr id="${nid(c)}" name="${x(name)}" descr="${x(descr)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${Math.round(px)}" y="${Math.round(py)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`);
}
const fit = (img: Img, mw: number, mh: number) => { const k = Math.min(mw / img.w, mh / img.h); return { w: img.w * k, h: img.h * k }; };

/** Rough line count for text of a given size in a box of a given width, used to stack content without overlap. */
const lines = (t: string, sz: number, wEmu: number) => t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil((l.length * sz * 0.5 * PT) / wEmu)), 0);
const hOf = (t: string, sz: number, wEmu: number, gap = 4) => lines(t, sz, wEmu) * sz * 1.22 * PT + gap * PT;

interface Theme { accent: string; dark: string; ink: string; muted: string; light: string }

/** Lays out one content slide at a font scale, and returns the bottom edge of what it placed. */
function layout(c: Ctx, s: Slide, th: Theme, scale: number, hasDiagram: boolean, diagramRid: string | null, diagram: Img | null): number {
  let y = 1380000;
  const sz = (n: number) => Math.max(8, Math.round(n * scale * 2) / 2);
  const flow = (t: string, size: number, o: { b?: boolean; i?: boolean; color?: string; bullet?: boolean; gap?: number; w?: number }) => {
    const w = o.w ?? CW;
    const h = hOf(t, size, w - (o.bullet ? 285750 : 0), o.gap ?? 6);
    textBox(c, "Text", MX, y, w, h, para(t, size, { b: o.b, i: o.i, color: o.color ?? th.ink, bullet: o.bullet, after: o.gap ?? 6 }));
    y += h;
  };
  if (s.lead) flow(s.lead, sz(20), { b: true, color: th.dark, gap: 8 });
  for (const t of s.paragraphs ?? []) flow(t, sz(16), {});
  if (s.stats) {
    y += 140000;
    const n = s.stats.length, gap = 220000, bw = (CW - gap * (n - 1)) / n, bh = 1250000;
    s.stats.forEach((st, i) => {
      const px = MX + i * (bw + gap);
      rect(c, "Stat accent", px, y, bw, 60000, th.accent);
      textBox(c, "Stat", px, y + 60000, bw, bh - 60000, para(st.value, sz(28), { b: true, color: th.ink, after: 2 }) + para(st.label, sz(13), { color: th.muted, after: 0 }), { fill: th.light, inset: 130000, anchor: "ctr" });
    });
    y += bh + 200000;
  }
  if (s.bullets) for (const b of s.bullets) flow(b, sz(16), { bullet: true, gap: 6 });
  if (s.table) {
    const t = s.table, cols = (t.head ?? t.rows[0]).length;
    const fs = sz(cols > 2 ? 11 : 12.5);
    let widths: number[];
    if (cols === 2) { const f = t.firstColHeader ? 0.3 : 0.62; widths = [CW * f, CW * (1 - f)]; }
    else { const wt = Array.from({ length: cols }, (_, ci) => Math.min(40, Math.max(8, ...t.rows.map((r) => (r[ci] ?? "").length)) ) ); const tot = wt.reduce((a, b) => a + b, 0); widths = wt.map((v) => (CW * v) / tot); }
    const rowH = (r: string[]) => Math.max(...r.map((cell, ci) => lines(cell, fs, widths[ci] - 180000) * fs * 1.22 * PT)) + 130000;
    const tc = (cell: string, ci: number, head: boolean, bold: boolean) => {
      const [first, ...rest] = cell.split("\n");
      const col = head ? "FFFFFF" : th.ink;
      const body = rest.length ? para(first, fs, { b: true, color: col, after: 2 }) + para(rest.join(" "), fs, { color: th.ink, after: 0 }) : para(first, fs, { b: head || bold, color: col, after: 0 });
      return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${body}</a:txBody><a:tcPr marL="90000" marR="90000" marT="50000" marB="50000" anchor="t"><a:lnL w="0"><a:noFill/></a:lnL><a:lnR w="0"><a:noFill/></a:lnR><a:lnT w="0"><a:noFill/></a:lnT><a:lnB w="6350"><a:solidFill><a:srgbClr val="C9D3DD"/></a:solidFill></a:lnB>${head ? `<a:solidFill><a:srgbClr val="${th.accent}"/></a:solidFill>` : `<a:noFill/>`}</a:tcPr></a:tc>`;
    };
    const trs: string[] = []; let total = 0;
    if (t.head) { const h = rowH(t.head); total += h; trs.push(`<a:tr h="${Math.round(h)}">${t.head.map((v, ci) => tc(v, ci, true, true)).join("")}</a:tr>`); }
    t.rows.forEach((r, ri) => { const h = rowH(r); total += h; const last = !!t.totalRow && ri === t.rows.length - 1; trs.push(`<a:tr h="${Math.round(h)}">${r.map((v, ci) => tc(v, ci, false, last || (ci === 0 && !!t.firstColHeader))).join("")}</a:tr>`); });
    c.shapes.push(`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${nid(c)}" name="Table"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${MX}" y="${Math.round(y)}"/><a:ext cx="${CW}" cy="${Math.round(total)}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="${t.head ? 1 : 0}"/><a:tblGrid>${widths.map((w) => `<a:gridCol w="${Math.round(w)}"/>`).join("")}</a:tblGrid>${trs.join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`);
    y += total + 120000;
  }
  if (hasDiagram) {
    if (diagram && diagramRid) {
      const f = fit(diagram, CW, 6150000 - y);
      picture(c, diagramRid, "Architecture diagram", "Architecture diagram of the recommended solution", MX + (CW - f.w) / 2, y, f.w, f.h);
      y += f.h + 100000;
    } else flow("The architecture diagram is in the HTML export.", sz(14), { i: true, color: th.muted });
  }
  for (const n of s.notes ?? []) {
    const caution = n.startsWith(CAUTION_TITLE + ".");
    const size = sz(11);
    const h = hOf(n, size, CW - 200000, 4) + 120000;
    const paras = caution
      ? `<a:p><a:pPr marL="0" indent="0"><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr><a:r>${rpr(size, { b: true, color: "7A5B00" })}<a:t>${x(CAUTION_TITLE + ".")}</a:t></a:r><a:r>${rpr(size, { color: "5A4600" })}<a:t>${x(n.slice(CAUTION_TITLE.length + 1))}</a:t></a:r></a:p>`
      : para(n, size, { i: true, color: th.muted, after: 0 });
    rect(c, "Note bar", MX, y, 50000, h, caution ? "C9A227" : "B6C4D4");
    textBox(c, "Note", MX + 50000, y, CW - 50000, h, paras, { inset: 80000, fill: caution ? "FBF6E3" : undefined, anchor: "ctr" });
    y += h + 90000;
  }
  return y;
}

/** A PowerPoint file, 16:9, built from the same slide content as the HTML deck. */
export function toPptx(slides: Slide[], o: PptxOptions): Uint8Array {
  const accent = hex(o.brand?.accent ?? DEFAULT_ACCENT);
  const th: Theme = { accent, dark: hex(darken("#" + accent, 0.3)), ink: "1B2635", muted: "5B6877", light: "EEF4F8" };
  const onAccent = darkEnough("#" + accent) ? "FFFFFF" : "17202E";
  const media: { name: string; data: Uint8Array }[] = [];
  const slideParts: { xml: string; rels: string }[] = [];
  const footerText = [o.brand?.org, o.brand?.footer].filter(Boolean).join(" · ");

  slides.forEach((s, idx) => {
    const c: Ctx = { id: 1, shapes: [], rels: [{ id: "rId1", target: "../slideLayouts/slideLayout1.xml" }] };
    const addImg = (img: Img, tag: string) => { const name = `${tag}${media.length + 1}.png`; media.push({ name, data: img.bytes }); const id = `rId${c.rels.length + 1}`; c.rels.push({ id, target: `../media/${name}` }); return id; };
    const logoRid = o.logo ? addImg(o.logo, "logo") : null;

    if (s.kind === "title") {
      rect(c, "Background", 0, 0, W, H, accent);
      let y = 900000;
      if (o.logo && logoRid) { const f = fit(o.logo, 2400000, 800000); rect(c, "Logo backing", MX, y, f.w + 240000, f.h + 240000, "FFFFFF"); picture(c, logoRid, "Logo", o.brand?.org || "Logo", MX + 120000, y + 120000, f.w, f.h); y += f.h + 520000; }
      else y = 1500000;
      textBox(c, "Eyebrow", MX, y, CW, 380000, para((s.eyebrow ?? "").toUpperCase(), 13, { b: true, color: onAccent, after: 0 })); y += 420000;
      const tsz = s.title.length > 60 ? 30 : s.title.length > 36 ? 38 : 46;
      const th1 = hOf(s.title, tsz, CW, 6);
      textBox(c, "Title", MX, y, CW, th1, para(s.title, tsz, { b: true, color: onAccent, after: 6 })); y += th1 + 120000;
      if (s.lead) { const lsz = s.lead.length > 220 ? 15 : 18; const lh = Math.min(1700000, hOf(s.lead, lsz, CW * 0.85, 6)); textBox(c, "Summary", MX, y, CW * 0.85, lh, para(s.lead, lsz, { color: onAccent, after: 6 })); y += lh + 120000; }
      const meta = [s.meta, o.brand?.org].filter(Boolean).join(" · ");
      textBox(c, "Date", MX, y, CW, 330000, para(meta, 13, { color: onAccent, after: 0 })); y += 450000;
      for (const n of s.notes ?? []) { const h = hOf(n, 11, CW, 4) + 160000; textBox(c, "Caution", MX, Math.min(y, H - h - 360000), CW, h, para(n, 11, { color: "17202E", after: 0 }), { fill: "FBF6E3", inset: 100000, anchor: "ctr" }); }
    } else {
      rect(c, "Accent bar", 0, 0, W, 110000, accent);
      let titleW = CW;
      if (o.logo && logoRid) { const f = fit(o.logo, 1500000, 480000); picture(c, logoRid, "Logo", o.brand?.org || "Logo", W - MX - f.w, 330000, f.w, f.h); titleW = CW - f.w - 200000; }
      textBox(c, "Title", MX, 330000, titleW, 800000, para(s.title, s.title.length > 40 ? 26 : 32, { b: true, color: th.dark, after: 0 }), { anchor: "ctr" });
      const dRid = s.diagram && o.diagram ? addImg(o.diagram, "diagram") : null;
      const limit = 6200000;
      let scale = 1, used = c.shapes.length, idUsed = c.id;
      for (const k of [1, 0.9, 0.8, 0.72, 0.65, 0.58]) {
        c.shapes.length = used; c.id = idUsed;
        scale = k;
        if (layout(c, s, th, scale, !!s.diagram, dRid, o.diagram ?? null) <= limit) break;
      }
    }
    if (s.kind !== "title" || footerText) {
      textBox(c, "Footer", MX, H - 330000, CW * 0.75, 260000, para(footerText, 10, { color: s.kind === "title" ? onAccent : "6B7785", after: 0 }));
    }
    textBox(c, "Slide number", W - MX - 1200000, H - 330000, 1200000, 260000, para(`${idx + 1} / ${slides.length}`, 10, { color: s.kind === "title" ? onAccent : "6B7785", after: 0, align: "r" }));

    slideParts.push({
      xml: `${HEAD}<p:sld ${A}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${c.shapes.join("")}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`,
      rels: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${c.rels.map((r) => `<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r.target.includes("media") ? "image" : "slideLayout"}" Target="${r.target}"/>`).join("")}</Relationships>`,
    });
  });

  const tree = `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree>`;
  const master = `${HEAD}<p:sldMaster ${A}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${tree}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
  const layoutXml = `${HEAD}<p:sldLayout ${A} type="blank" preserve="1"><p:cSld name="Blank">${tree}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  const fill3 = `<a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>`;
  const theme = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Blueprint"><a:themeElements><a:clrScheme name="Blueprint"><a:dk1><a:srgbClr val="1B2635"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="${th.dark}"/></a:dk2><a:lt2><a:srgbClr val="EEF4F8"/></a:lt2><a:accent1><a:srgbClr val="${accent}"/></a:accent1><a:accent2><a:srgbClr val="2F855A"/></a:accent2><a:accent3><a:srgbClr val="C9A227"/></a:accent3><a:accent4><a:srgbClr val="B45309"/></a:accent4><a:accent5><a:srgbClr val="7C3AED"/></a:accent5><a:accent6><a:srgbClr val="5B6877"/></a:accent6><a:hlink><a:srgbClr val="1D4ED8"/></a:hlink><a:folHlink><a:srgbClr val="6D28D9"/></a:folHlink></a:clrScheme><a:fontScheme name="Blueprint"><a:majorFont><a:latin typeface="${FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Blueprint">${fill3}</a:fmtScheme></a:themeElements></a:theme>`;

  const pres = `${HEAD}<p:presentation ${A}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const presRels = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="theme/theme1.xml"/>${slides.map((_, i) => `<Relationship Id="rId${i + 3}" Type="${REL}/slide" Target="slides/slide${i + 1}.xml"/>`).join("")}</Relationships>`;
  const when = (o.date ?? new Date()).toISOString();
  const core = `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(o.title)}</dc:title><dc:creator>${x(o.brand?.org || "Blueprint")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${when}</dcterms:created></cp:coreProperties>`;
  const P = "application/vnd.openxmlformats-officedocument.presentationml";
  const types = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="${P}.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${P}.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${P}.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${P}.slide+xml"/>`).join("")}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const relsOf = (items: [string, string, string][]) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, t, target]) => `<Relationship Id="${id}" Type="${REL}/${t}" Target="${target}"/>`).join("")}</Relationships>`;

  return zip([
    { name: "[Content_Types].xml", data: types },
    { name: "_rels/.rels", data: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { name: "docProps/core.xml", data: core },
    { name: "ppt/presentation.xml", data: pres },
    { name: "ppt/_rels/presentation.xml.rels", data: presRels },
    { name: "ppt/slideMasters/slideMaster1.xml", data: master },
    { name: "ppt/slideMasters/_rels/slideMaster1.xml.rels", data: relsOf([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]]) },
    { name: "ppt/slideLayouts/slideLayout1.xml", data: layoutXml },
    { name: "ppt/slideLayouts/_rels/slideLayout1.xml.rels", data: relsOf([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]]) },
    { name: "ppt/theme/theme1.xml", data: theme },
    ...slideParts.flatMap((s, i) => [{ name: `ppt/slides/slide${i + 1}.xml`, data: s.xml }, { name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, data: s.rels }]),
    ...media.map((m) => ({ name: `ppt/media/${m.name}`, data: m.data })),
  ], o.date);
}
