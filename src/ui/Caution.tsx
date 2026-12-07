import { CAUTION, CAUTION_TITLE, REVIEWED, type CautionArea } from "../kb/caution";
import { DEPLOY_REVIEWED } from "../kb/deploy";
import { staleSentence } from "../engine/freshness";
import type { Mode } from "../kb/types";

/** A visible "take this with caution" note. Shown on every part of the plan that people might act on. */
export default function Caution({ area, mode, dated = false }: { area: CautionArea; mode: Mode; dated?: boolean }) {
  const stale = staleSentence(new Date());
  return (
    <aside className="caution" role="note" aria-label={CAUTION_TITLE}>
      <strong>{CAUTION_TITLE}.</strong> {CAUTION[area][mode]}
      {stale && <strong className="stale"> {stale}</strong>}
      {dated && <span className="when"> {area === "deploy" ? `Platform facts last checked ${DEPLOY_REVIEWED}.` : `Rules and product facts last checked ${REVIEWED}.`}</span>}
    </aside>
  );
}
