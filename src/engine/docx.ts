import { CAUTION_TITLE } from "../kb/caution";
import { darken, DEFAULT_ACCENT, type Brand, type Img } from "./brand";
import type { Block } from "./doc";
import { zip } from "./zip";

/** Text that is safe inside XML: no control characters and no markup. */
export const xmlText = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"`;
const HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const TWIP_EMU = 635;
const CONTENT_W = 9638; // A4 with 2 cm margins, in twentieths of a point
const hex = (c: string) => c.replace("#", "").toUpperCase();

const run = (t: string, o: { b?: boolean; i?: boolean; color?: string; sz?: number; font?: string } = {}) =>
  `<w:r><w:rPr>${o.font ? `<w:rFonts w:ascii="${o.font}" w:hAnsi="${o.font}" w:cs="${o.font}"/>` : ""}${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ""}</w:rPr><w:t xml:space="preserve">${xmlText(t)}</w:t></w:r>`;
const para = (inner: string, o: { style?: string; num?: number; shade?: string; keepNext?: boolean; align?: string; spacing?: string; ind?: string } = {}) =>
  `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ""}${o.keepNext ? "<w:keepNext/>" : ""}${o.num ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${o.num}"/></w:numPr>` : ""}${o.shade ? `<w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="${o.shade}"/></w:pBdr>` : ""}${o.spacing ?? ""}${o.ind ?? ""}${o.align ? `<w:jc w:val="${o.align}"/>` : ""}</w:pPr>${inner}</w:p>`;

function picture(id: number, rid: string, name: string, descr: string, wEmu: number, hEmu: number) {
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${wEmu}" cy="${hEmu}"/><wp:docPr id="${id}" name="${xmlText(name)}" descr="${xmlText(descr)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${xmlText(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${wEmu}" cy="${hEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

/** Fits an image inside a box, keeping its shape. */
function fit(img: Img, maxWEmu: number, maxHEmu: number) {
  const k = Math.min(maxWEmu / img.w, maxHEmu / img.h);
  return { w: Math.round(img.w * k), h: Math.round(img.h * k) };
}

function table(head: string[], rows: string[][], accent: string) {
  const weight = head.map((h, c) => Math.min(60, Math.max(8, Math.round([h, ...rows.map((r) => r[c] ?? "")].reduce((s, v) => s + v.length, 0) / (rows.length + 1)))));
  const total = weight.reduce((a, b) => a + b, 0);
  const widths = weight.map((w) => Math.max(900, Math.floor((CONTENT_W * w) / total)));
  const tc = (txt: string, w: number, header: boolean) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${header ? `<w:shd w:val="clear" w:color="auto" w:fill="${accent}"/>` : ""}</w:tcPr>${para(run(txt, { sz: 17, b: header, color: header ? "FFFFFF" : undefined }), { spacing: `<w:spacing w:before="40" w:after="40"/>` })}</w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="C9D3DD"/>`).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${head.map((h, c) => tc(h, widths[c], true)).join("")}</w:tr>${rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${head.map((_, c) => tc(r[c] ?? "", widths[c], false)).join("")}</w:tr>`).join("")}</w:tbl>${para("", { spacing: `<w:spacing w:before="0" w:after="60"/>` })}`;
}

export interface DocxOptions { title: string; brand?: Brand; logo?: Img | null; diagram?: Img | null; date?: Date }

/** A Word document built from the proposal blocks. Headings use real Word styles, so the navigation pane and a table of contents work. */
export function toDocx(blocks: Block[], o: DocxOptions): Uint8Array {
  const accent = hex(o.brand?.accent ?? DEFAULT_ACCENT);
  const dark = hex(darken("#" + accent, 0.3));
  const media: { name: string; data: Uint8Array }[] = [];
  const rels: string[] = [
    `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `<Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`,
    `<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`,
  ];
  let imgId = 0;
  const addImage = (img: Img) => { imgId++; media.push({ name: `image${imgId}.png`, data: img.bytes }); rels.push(`<Relationship Id="rIdImg${imgId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${imgId}.png"/>`); return `rIdImg${imgId}`; };

  const body: string[] = [];
  let listNums = 0;
  const orderedNums: number[] = [];
  if (o.logo) { const f = fit(o.logo, 1800000, 600000); body.push(para(picture(1, addImage(o.logo), "Logo", o.brand?.org || "Logo", f.w, f.h), { spacing: `<w:spacing w:after="160"/>` })); }
  if (o.brand?.org) body.push(para(run(o.brand.org, { b: true, color: dark, sz: 22 }), { spacing: `<w:spacing w:after="60"/>` }));

  for (const k of blocks) {
    switch (k.t) {
      case "h1": body.push(para(run(k.text), { style: "Title" })); break;
      case "h2": body.push(para(run(k.text), { style: "Heading1", keepNext: true })); break;
      case "h3": body.push(para(run(k.text), { style: "Heading2", keepNext: true })); break;
      case "p": body.push(para(run(k.text))); break;
      case "note": {
        const caution = k.text.startsWith(CAUTION_TITLE + ".");
        body.push(para(caution ? run(CAUTION_TITLE + ".", { b: true, sz: 19, color: "7A5B00" }) + run(k.text.slice(CAUTION_TITLE.length + 1), { sz: 19, color: "5A4600" }) : run(k.text, { i: true, sz: 19, color: "5B6877" }), { shade: caution ? "C9A227" : "B6C4D4", ind: `<w:ind w:left="160"/>`, spacing: `<w:spacing w:before="80" w:after="120"/>` }));
        break;
      }
      case "ul": for (const i of k.items) body.push(para(run(i), { num: 1, spacing: `<w:spacing w:after="40"/>` })); break;
      case "ol": { const id = 2 + listNums++; orderedNums.push(id); for (const i of k.items) body.push(para(run(i), { num: id, spacing: `<w:spacing w:after="40"/>` })); break; }
      case "table": body.push(table(k.head, k.rows, accent)); break;
      case "diagram":
        if (o.diagram) { const f = fit(o.diagram, CONTENT_W * TWIP_EMU, 5200000); body.push(para(picture(2, addImage(o.diagram), "Architecture diagram", "Architecture diagram of the recommended solution", f.w, f.h), { align: "center", spacing: `<w:spacing w:before="120" w:after="120"/>` })); }
        else body.push(para(run("The architecture diagram is in the HTML export.", { i: true, color: "5B6877", sz: 19 })));
        break;
      case "code": break; // the Mermaid source belongs to the Markdown export; the picture shows the same thing
    }
  }

  const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>`;
  const document = `${HEAD}<w:document ${NS}><w:body>${body.join("")}${sect}</w:body></w:document>`;

  const footerText = [o.brand?.org, o.brand?.footer].filter(Boolean).join(" · ");
  const footer = `${HEAD}<w:ftr ${NS}>${para(run(footerText ? footerText + "    " : "", { sz: 16, color: "6B7785" }) + run("Take with caution: guidance, not advice.    Page ", { sz: 16, color: "6B7785" }) + ["begin", "<w:instrText xml:space=\"preserve\"> PAGE </w:instrText>", "separate", "<w:t>1</w:t>", "end"].map((p) => `<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7785"/></w:rPr>${p.startsWith("<") ? p : `<w:fldChar w:fldCharType="${p}"/>`}</w:r>`).join(""), { align: "right" })}</w:ftr>`;

  const styles = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
    + `<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="120" w:after="120"/></w:pPr><w:rPr><w:b/><w:color w:val="${dark}"/><w:sz w:val="52"/><w:szCs w:val="52"/></w:rPr></w:style>`
    + `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="2" w:color="${accent}"/></w:pBdr><w:spacing w:before="420" w:after="140"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="${dark}"/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style>`
    + `<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="243447"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style></w:styles>`;

  const lvl = (fmt: string, text: string) => `<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="540" w:hanging="300"/></w:pPr></w:lvl>`;
  const numbering = `${HEAD}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/>${lvl("bullet", "•")}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="singleLevel"/>${lvl("decimal", "%1.")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${orderedNums.map((id) => `<w:num w:numId="${id}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`;

  const when = (o.date ?? new Date()).toISOString();
  const core = `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(o.title)}</dc:title><dc:creator>${xmlText(o.brand?.org || "Blueprint")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${when}</dcterms:created></cp:coreProperties>`;

  return zip([
    { name: "[Content_Types].xml", data: `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { name: "_rels/.rels", data: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { name: "docProps/core.xml", data: core },
    { name: "word/document.xml", data: document },
    { name: "word/_rels/document.xml.rels", data: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>` },
    { name: "word/styles.xml", data: styles },
    { name: "word/numbering.xml", data: numbering },
    { name: "word/footer1.xml", data: footer },
    ...media.map((m) => ({ name: `word/media/${m.name}`, data: m.data })),
  ], o.date);
}
