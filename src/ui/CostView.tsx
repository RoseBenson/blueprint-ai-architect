import { DEFAULT_PRICES, VOLUME_PER_DAY } from "../engine/cost";
import { money, range } from "../engine/format";
import type { Plan } from "../engine/plan";
import type { CostAssumptions, Mode } from "../kb/types";
import { store, useStore } from "../store";

interface NumProps { label: string; hint?: string; value: number; step?: number; min?: number; max?: number; prefix?: string; suffix?: string; onChange: (v: number) => void }
export function Num({ label, hint, value, step = 1, min = 0, max = 1e9, prefix, suffix, onChange }: NumProps) {
  return (
    <label className="num">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <span className="num-in">{prefix}<input type="number" inputMode="decimal" value={Number.isFinite(value) ? value : 0} step={step} min={min} max={max}
        onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v))); }} />{suffix}</span>
    </label>
  );
}

/** Cost of one request, with cents when it is under a dollar. */
function perRequest(monthly: number, perDay: number): string {
  if (perDay <= 0) return "n/a";
  const v = monthly / (perDay * 30.4);
  return v < 1 ? "$" + v.toFixed(v < 0.1 ? 3 : 2) : money(v);
}

export default function CostView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const s = useStore();
  const a = plan.assumptions;
  const c = plan.cost;
  const set = (patch: Partial<CostAssumptions>) => store.setOverrides({ ...s.overrides, ...patch });
  const setPrice = (tier: keyof CostAssumptions["price"], k: "in" | "out", v: number) => set({ price: { ...a.price, [tier]: { ...a.price[tier], [k]: v } } });
  const max = Math.max(...c.lines.map((l) => l.monthly), 1);
  const edited = Object.keys(s.overrides).length > 0;
  const tierName = { small: "small", mid: "mid-sized", frontier: "top-tier" }[c.tier];

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile"><span className="k">Per month, likely</span><strong>{money(c.monthlyLikely)}</strong><small>Range {range(c.monthlyLow, c.monthlyHigh)}</small></div>
        <div className="tile"><span className="k">One-off build</span><strong>{money(c.buildCost)}</strong><small>{c.buildWeeks} person-weeks at {money(a.weeklyRate)} a week</small></div>
        <div className="tile"><span className="k">First year</span><strong>{money(c.firstYear)}</strong><small>Build plus 12 months</small></div>
        <div className="tile"><span className="k">Per request</span><strong>{perRequest(c.monthlyLikely, a.requestsPerDay)}</strong><small>All-in, at {Math.round(a.requestsPerDay).toLocaleString()} a day</small></div>
      </section>

      <section className="card">
        <h2 className="h">Where the money goes each month</h2>
        <ul className="bars">
          {[...c.lines].sort((x, y) => y.monthly - x.monthly).map((l) => (
            <li key={l.label}>
              <div className="bar-head"><span>{l.label}</span><b>{money(l.monthly)}</b></div>
              <div className="bar"><i style={{ width: `${Math.max(2, (l.monthly / max) * 100)}%` }} /></div>
              <p className="fine">{l.note[mode]}</p>
            </li>
          ))}
        </ul>
        <p className="note">These are planning estimates from the assumptions below, not quotes. The likely figure is shown with a wide range because usage is the biggest unknown.</p>
      </section>

      <section className="card">
        <div className="between"><h2 className="h">Assumptions you can change</h2>{edited && <button className="btn quiet" onClick={() => store.setOverrides({})}>Reset to suggested</button>}</div>
        <p className="fine">Everything above recalculates as you edit. Start with how much it will be used.</p>
        <div className="grid2">
          <Num label="Requests per day" hint={`Your interview answer sets this to about ${(VOLUME_PER_DAY[plan.profile.volume] ?? 0).toLocaleString()}`} value={a.requestsPerDay} step={50} min={1} onChange={(v) => set({ requestsPerDay: v })} />
          <Num label="Model calls per request" hint="Agents make several" value={a.calls} step={0.5} min={1} max={50} onChange={(v) => set({ calls: v })} />
          <Num label="Input words per call (tokens)" hint="Your question and instructions" value={a.inTokens} step={50} onChange={(v) => set({ inTokens: v })} />
          <Num label="Retrieved text per call (tokens)" hint="Passages added from your documents" value={a.retrievalTokens} step={100} onChange={(v) => set({ retrievalTokens: v })} />
          <Num label="Output per call (tokens)" hint="The length of the reply" value={a.outTokens} step={50} onChange={(v) => set({ outTokens: v })} />
          <Num label="Answers served from cache" suffix="%" value={a.cacheHitPct} max={90} onChange={(v) => set({ cacheHitPct: v })} />
          <Num label="Share of results a person reviews" suffix="%" value={Math.round(a.reviewShare * 100)} max={100} onChange={(v) => set({ reviewShare: v / 100 })} />
          <Num label="Minutes per review" value={a.reviewMinutes} step={0.5} onChange={(v) => set({ reviewMinutes: v })} />
          <Num label="Cost of an hour of reviewer time" prefix="$" value={a.reviewRate} step={5} onChange={(v) => set({ reviewRate: v })} />
          <Num label="Cost of one person-week to build" prefix="$" value={a.weeklyRate} step={250} onChange={(v) => set({ weeklyRate: v })} />
          <Num label="People keeping it running (full-time equivalents)" value={a.maintainFte} step={0.1} onChange={(v) => set({ maintainFte: v })} />
          <Num label="Cost of one full-time person for a year" prefix="$" value={a.annualFteCost} step={5000} onChange={(v) => set({ annualFteCost: v })} />
          {a.callCost > 0 && <Num label="Cost per request of the non-language engines" hint="Image, speech or scoring services" prefix="$" value={a.callCost} step={0.001} onChange={(v) => set({ callCost: v })} />}
        </div>
      </section>

      {plan.llm && (
        <section className="card">
          <h2 className="h">Model prices (dollars per million tokens)</h2>
          <p className="note"><strong>These are placeholders, not quotes.</strong> Prices differ by supplier and change often. Check current pricing for the models you would use and enter it here. The plan uses a {tierName} model.</p>
          <div className="price-table" role="table" aria-label="Model prices">
            <div className="pt-head" role="row"><span /> <span>Reading (input)</span><span>Writing (output)</span></div>
            {(["small", "mid", "frontier"] as const).map((t) => (
              <div key={t} className={"pt-row" + (t === c.tier ? " on" : "")} role="row">
                <span>{{ small: "Small model", mid: "Mid-sized model", frontier: "Top-tier model" }[t]}{t === c.tier && <em> (used)</em>}</span>
                <span className="num-in">$<input type="number" step={0.1} min={0} value={a.price[t].in} onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v >= 0) setPrice(t, "in", v); }} aria-label={`${t} input price`} /></span>
                <span className="num-in">$<input type="number" step={0.1} min={0} value={a.price[t].out} onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v >= 0) setPrice(t, "out", v); }} aria-label={`${t} output price`} /></span>
              </div>
            ))}
          </div>
          {JSON.stringify(a.price) !== JSON.stringify(DEFAULT_PRICES) && <button className="btn quiet" onClick={() => set({ price: structuredClone(DEFAULT_PRICES) })}>Restore placeholder prices</button>}
        </section>
      )}
    </div>
  );
}
