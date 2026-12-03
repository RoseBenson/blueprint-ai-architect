/** Saves text or a blob as a file. Works without a server. */
export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Turns an SVG string into a PNG at twice the size, so it stays sharp in slides. */
export function svgToPng(svg: string, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => {
      const scale = 2;
      const c = document.createElement("canvas");
      c.width = width * scale;
      c.height = height * scale;
      const ctx = c.getContext("2d");
      if (!ctx) { reject(new Error("Canvas not available")); return; }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the image"))), "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not draw the diagram")); };
    img.src = url;
  });
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement("textarea");
    t.value = text;
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

/** The diagram as a PNG for Word and PowerPoint. The size comes from the SVG's own viewBox. */
export async function svgToImg(svg: string): Promise<{ bytes: Uint8Array; w: number; h: number } | null> {
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!m) return null;
  const w = Math.round(Number(m[1])), h = Math.round(Number(m[2]));
  if (!(w > 0 && h > 0)) return null;
  try {
    const blob = await svgToPng(svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'), w, h);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const dv = new DataView(bytes.buffer);
    return { bytes, w: dv.getUint32(16), h: dv.getUint32(20) };
  } catch { return null; }
}

/** Reads an image file and shrinks it to a PNG small enough to keep with the branding. */
export function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let max = 360;
      for (;;) {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL("image/png");
        if (out.length <= 300_000 || max <= 60) { resolve(out); return; }
        max = Math.round(max * 0.7);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file could not be read as an image.")); };
    img.src = url;
  });
}
