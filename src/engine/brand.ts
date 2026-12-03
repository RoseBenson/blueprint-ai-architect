/** Branding applied to the proposal, slides, Word and PowerPoint files. Kept in this browser only, never in share links. */
export interface Brand { org: string; accent: string; footer: string; /** A PNG as a data URL, or empty. */ logo: string }

export const DEFAULT_ACCENT = "#1f6f8b";
export const emptyBrand = (): Brand => ({ org: "", accent: DEFAULT_ACCENT, footer: "", logo: "" });
export const MAX_LOGO_CHARS = 400_000;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f]/g, "").trim().slice(0, n) : "");

/** Accepts only a plain six-digit colour, a short PNG data URL, and short text, so stored branding cannot inject anything. */
export function cleanBrand(raw: unknown): Brand {
  const b = emptyBrand();
  if (!isObj(raw)) return b;
  b.org = text(raw.org, 80);
  b.footer = text(raw.footer, 160);
  if (typeof raw.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accent)) b.accent = raw.accent.toLowerCase();
  if (typeof raw.logo === "string" && raw.logo.length <= MAX_LOGO_CHARS && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(raw.logo) && pngSize(dataUrlBytes(raw.logo))) b.logo = raw.logo;
  return b;
}

export const isBranded = (b: Brand | undefined): boolean => !!b && (!!b.org || !!b.logo || !!b.footer || b.accent !== DEFAULT_ACCENT);

export function dataUrlBytes(url: string): Uint8Array {
  const b64 = url.slice(url.indexOf(",") + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Width and height of a PNG, read from its header. Returns null if the bytes are not a PNG. */
export function pngSize(b: Uint8Array): { w: number; h: number } | null {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (b.length < 24 || sig.some((v, i) => b[i] !== v)) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const w = dv.getUint32(16), h = dv.getUint32(20);
  return w > 0 && h > 0 && w < 20000 && h < 20000 ? { w, h } : null;
}

export interface Img { bytes: Uint8Array; w: number; h: number }
export function logoImage(b: Brand | undefined): Img | null {
  if (!b?.logo) return null;
  const bytes = dataUrlBytes(b.logo);
  const s = pngSize(bytes);
  return s ? { bytes, w: s.w, h: s.h } : null;
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (n: number[]) => "#" + n.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
/** A darker shade for headings on white paper. */
export const darken = (c: string, f = 0.35) => toHex(hex(c).map((v) => v * (1 - f)));
/** A lighter shade, readable on a dark slide background. */
export const lighten = (c: string, f = 0.4) => toHex(hex(c).map((v) => v + (255 - v) * f));
/** Whether white text is readable on this colour. */
export const darkEnough = (c: string) => { const [r, g, b] = hex(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b < 150; };
