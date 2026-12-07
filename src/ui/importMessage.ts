/** A plain sentence about what a backup merge did. */
export function importMessage(r: { read: number; added: number; updated: number; kept: number }): string {
  const n = (k: number, w: string) => `${k} ${w}${k === 1 ? "" : "s"}`;
  const parts = [r.added && `${n(r.added, "plan")} added`, r.updated && `${n(r.updated, "plan")} updated with newer changes`, r.kept && `${n(r.kept, "plan")} already up to date`].filter(Boolean);
  return `${parts.join(", ") || "Nothing new"}. Where both copies differed, the newer one was kept and the older one is in its history.`;
}
