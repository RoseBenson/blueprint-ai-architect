import { useRef, useState } from "react";
import { DEFAULT_ACCENT, isBranded } from "../engine/brand";
import { readLogo } from "../export";
import { store, useStore } from "../store";

/** Branding for the proposal, slides, Word and PowerPoint files. Kept in this browser and in the backup file. */
export default function BrandCard() {
  const { brand } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setErr("");
    try { const logo = await readLogo(f); store.setBrand({ logo }); if (!store.getBrand().logo) setErr("That image is too large to keep. Try a smaller one."); }
    catch (e) { setErr(e instanceof Error ? e.message : "Could not read that file."); }
    if (file.current) file.current.value = "";
  };
  return (
    <section className="card">
      <div className="between"><h2 className="h">Branding</h2>{isBranded(brand) && <button className="btn quiet" onClick={() => store.setBrand({ org: "", footer: "", logo: "", accent: DEFAULT_ACCENT })}>Reset</button>}</div>
      <p className="fine">Applied to the proposal, the slides and the Word and PowerPoint files. Saved in this browser and included in the backup. It is not put into share links.</p>
      <div className="grid2">
        <label className="field">Organisation name<input value={brand.org} maxLength={80} onChange={(e) => store.setBrand({ org: e.target.value })} /></label>
        <label className="field">Footer text<input value={brand.footer} maxLength={160} placeholder="For example: Confidential" onChange={(e) => store.setBrand({ footer: e.target.value })} /></label>
        <label className="field">Accent colour<input type="color" value={brand.accent} onChange={(e) => store.setBrand({ accent: e.target.value })} /></label>
        <div className="field">Logo (PNG, JPEG or SVG)
          <div className="toolbar">
            <input ref={file} type="file" accept="image/png,image/jpeg,image/svg+xml,image/gif,image/webp" aria-label="Upload a logo" onChange={(e) => void upload(e.target.files?.[0])} />
            {brand.logo && <><img className="logo-prev" src={brand.logo} alt="Your logo" /><button className="btn quiet" onClick={() => store.setBrand({ logo: "" })}>Remove</button></>}
          </div>
        </div>
      </div>
      {err && <p className="note" role="alert">{err}</p>}
    </section>
  );
}
