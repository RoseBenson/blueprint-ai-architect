import type { Extras } from "./share";
import type { Review } from "./governance";

/** What merging needs to know about a saved plan. */
export interface Mergeable {
  id: string;
  savedAt: number;
  profile: unknown;
  overrides: unknown;
  extras: Extras;
  history: { at: number; profile: unknown; overrides: unknown; extras: Extras }[];
}

export interface MergeResult<T> { saved: T[]; added: number; updated: number; kept: number }

const sameBody = (a: Mergeable, b: Mergeable) => JSON.stringify([a.profile, a.overrides]) === JSON.stringify([b.profile, b.overrides]);

/** One review per area, the most recent date wins. Ties go to the local copy. */
function mergeReviews(local: Review[], incoming: Review[]): Review[] {
  const by = new Map<string, Review>();
  for (const r of [...incoming, ...local]) { const cur = by.get(r.area); if (!cur || r.date >= cur.date) by.set(r.area, r); }
  return [...by.values()];
}

/**
 * Combines plans from a teammate's backup with the ones already here, matching on id.
 * The more recently saved copy wins. The older copy is kept in the history when its answers differ, so nothing is lost.
 * Reviews are combined per area, newest first, so a teammate's sign-off is not dropped by a later edit of the owner's name.
 * A plan that arrives with an id that is not here is added.
 */
export function mergeSaved<T extends Mergeable>(local: T[], incoming: T[], maxHistory = 20, limit = 100): MergeResult<T> {
  const out = new Map<string, T>(local.map((x) => [x.id, x]));
  let added = 0, updated = 0, kept = 0;
  for (const inc of incoming) {
    const cur = out.get(inc.id);
    if (!cur) { out.set(inc.id, inc); added++; continue; }
    const incomingNewer = inc.savedAt > cur.savedAt;
    const win = incomingNewer ? inc : cur, lose = incomingNewer ? cur : inc;
    const history = [...win.history];
    if (!sameBody(win, lose)) history.unshift({ at: lose.savedAt, profile: lose.profile, overrides: lose.overrides, extras: lose.extras });
    const reviews = mergeReviews(cur.extras.reviews, inc.extras.reviews);
    const merged = { ...win, history: history.slice(0, maxHistory), extras: { ...win.extras, reviews } } as T;
    const changed = incomingNewer || JSON.stringify(reviews) !== JSON.stringify(cur.extras.reviews);
    out.set(inc.id, merged);
    if (changed) updated++; else kept++;
  }
  const saved = [...out.values()].sort((a, b) => b.savedAt - a.savedAt).slice(0, limit);
  return { saved, added, updated, kept };
}
