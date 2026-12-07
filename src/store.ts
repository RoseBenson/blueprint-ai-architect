import { useMemo, useSyncExternalStore } from "react";
import { answer } from "./engine/ask";
import { buildPlan, type Plan } from "./engine/plan";
import { cleanBrand, emptyBrand, isBranded, type Brand } from "./engine/brand";
import { cleanExtras, codeFromHash, decodeShare, emptyExtras, type Extras } from "./engine/share";
import { buildPlan as planFor } from "./engine/plan";
import { mergeSaved } from "./engine/merge";
import { cleanReviews, fingerprint, sealReview, today, type Gov, type Outcome, type Review, type ReviewArea } from "./engine/governance";
import type { Cloud } from "./engine/iac";
import type { ValueInputs } from "./engine/value";
import { QUESTIONS, normalizeProfile } from "./kb/questions";
import type { CostAssumptions, Mode, Profile } from "./kb/types";

export type View = "plan" | "ask" | "library" | "deploy" | "plans" | "register";
export type Stage = "home" | "interview" | "results";
export type ResultTab = "overview" | "architecture" | "cost" | "value" | "risks" | "compliance" | "security" | "readiness" | "review" | "roadmap" | "build" | "deploy" | "document";
export const RESULT_TABS: { id: ResultTab; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "architecture", label: "Architecture" }, { id: "cost", label: "Cost" }, { id: "value", label: "Value" },
  { id: "risks", label: "Risks" }, { id: "compliance", label: "Compliance" }, { id: "security", label: "Security" }, { id: "readiness", label: "Readiness" },
  { id: "review", label: "Sign-off" }, { id: "roadmap", label: "Roadmap" }, { id: "build", label: "Build" }, { id: "deploy", label: "Deploy" }, { id: "document", label: "Document" },
];

/** An earlier saved state of a plan, kept so changes can be undone or compared. */
export interface Version { at: number; profile: Partial<Profile>; overrides: Partial<CostAssumptions>; extras: Extras }
export interface Saved { id: string; name: string; savedAt: number; profile: Partial<Profile>; overrides: Partial<CostAssumptions>; extras: Extras; history: Version[] }
export interface ChatMsg { id: number; role: "user" | "architect"; text: string; title?: string; project?: string; more?: string[] }

export interface State {
  mode: Mode;
  view: View;
  stage: Stage;
  step: number;
  profile: Partial<Profile>;
  overrides: Partial<CostAssumptions>;
  extras: Extras;
  /** Answers filled in automatically for every new project, such as the sector or hosting rules of your organisation. */
  orgDefaults: Partial<Profile>;
  /** Branding for the proposal, slides and Word and PowerPoint files. */
  brand: Brand;
  tab: ResultTab;
  chat: ChatMsg[];
  saved: Saved[];
  currentId: string | null;
  library: string | null;
}

const KEY = "ai-architect-v1";
export const STEPS = QUESTIONS.length + 1; // the project details come first
const MAX_HISTORY = 10;

const fresh = (): State => ({ mode: "plain", view: "plan", stage: "home", step: 0, profile: {}, overrides: {}, extras: emptyExtras(), orgDefaults: {}, brand: emptyBrand(), tab: "overview", chat: [], saved: [], currentId: null, library: null });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const newId = () => Math.random().toString(36).slice(2, 10);

/** Keeps only answers that are real options, so stored defaults cannot break a new project. */
export function cleanDefaults(raw: unknown): Partial<Profile> {
  if (!isObj(raw)) return {};
  const full = normalizeProfile(raw as Partial<Profile>);
  const out: Record<string, unknown> = {};
  for (const q of QUESTIONS) {
    const v = raw[q.id];
    if (v === undefined) continue;
    if (q.multi ? Array.isArray(v) && v.length : typeof v === "string") out[q.id] = (full as unknown as Record<string, unknown>)[q.id];
  }
  return out as Partial<Profile>;
}

const cleanVersion = (x: unknown): Version | null => (isObj(x) && typeof x.at === "number" && isObj(x.profile) ? { at: x.at, profile: normalizeProfile(x.profile as Partial<Profile>), overrides: isObj(x.overrides) ? (x.overrides as Partial<CostAssumptions>) : {}, extras: cleanExtras(x.extras) } : null);

function cleanSaved(x: unknown): Saved | null {
  if (!isObj(x) || typeof x.name !== "string" || !isObj(x.profile)) return null;
  return {
    id: typeof x.id === "string" ? x.id : newId(),
    name: String(x.name).slice(0, 80),
    savedAt: typeof x.savedAt === "number" ? x.savedAt : Date.now(),
    profile: normalizeProfile(x.profile as Partial<Profile>),
    overrides: isObj(x.overrides) ? (x.overrides as Partial<CostAssumptions>) : {},
    extras: cleanExtras(x.extras),
    history: Array.isArray(x.history) ? x.history.map(cleanVersion).filter((v): v is Version => !!v).slice(0, MAX_HISTORY) : [],
  };
}

/** Reads saved state defensively: anything odd is dropped rather than trusted. */
export function parseState(raw: string | null): State {
  const s = fresh();
  if (!raw) return s;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return s; }
  if (!isObj(o)) return s;
  if (o.mode === "plain" || o.mode === "tech") s.mode = o.mode;
  if (o.view === "plan" || o.view === "ask" || o.view === "library" || o.view === "deploy" || o.view === "plans" || o.view === "register") s.view = o.view;
  if (o.stage === "home" || o.stage === "interview" || o.stage === "results") s.stage = o.stage;
  if (typeof o.step === "number" && o.step >= 0 && o.step < STEPS) s.step = Math.floor(o.step);
  if (isObj(o.profile)) s.profile = o.profile as Partial<Profile>;
  if (isObj(o.overrides)) s.overrides = o.overrides as Partial<CostAssumptions>;
  s.extras = cleanExtras(o.extras);
  s.orgDefaults = cleanDefaults(o.orgDefaults);
  s.brand = cleanBrand(o.brand);
  if (RESULT_TABS.some((t) => t.id === o.tab)) s.tab = o.tab as ResultTab;
  if (Array.isArray(o.chat)) s.chat = o.chat.filter((m): m is ChatMsg => isObj(m) && typeof m.text === "string" && (m.role === "user" || m.role === "architect") && typeof m.id === "number").slice(-60);
  if (Array.isArray(o.saved)) s.saved = o.saved.map(cleanSaved).filter((x): x is Saved => !!x).slice(0, 100);
  if (typeof o.currentId === "string") s.currentId = o.currentId;
  if (s.stage === "results" && !Object.keys(s.profile).length) s.stage = "home";
  return s;
}

let state: State = (() => { try { return parseState(localStorage.getItem(KEY)); } catch { return fresh(); } })();
const listeners = new Set<() => void>();
let nextMsg = Math.max(1, ...state.chat.map((m) => m.id + 1));

function commit(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: keep working in memory */ }
  listeners.forEach((l) => l());
}
const upd = (p: Partial<State>) => commit({ ...state, ...p });

const snapshot = (x: { profile: Partial<Profile>; overrides: Partial<CostAssumptions>; extras: Extras }) => JSON.stringify([normalizeProfile(x.profile), x.overrides, x.extras]);

export const store = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  setMode: (mode: Mode) => upd({ mode }),
  go: (view: View) => upd({ view }),
  setTab: (tab: ResultTab) => upd({ tab }),

  /** Begins a new interview, optionally from a ready-made example. Your organisation's defaults fill in first. */
  start(profile: Partial<Profile> = {}) {
    upd({ view: "plan", stage: "interview", step: 0, profile: { ...state.orgDefaults, ...profile }, overrides: {}, extras: emptyExtras(), tab: "overview", currentId: null });
  },
  /** Jumps straight to the results for a ready-made example. */
  showExample(profile: Partial<Profile>) {
    upd({ view: "plan", stage: "results", step: 0, profile: normalizeProfile(profile), overrides: {}, extras: emptyExtras(), tab: "overview", currentId: null });
  },
  setField<K extends keyof Profile>(key: K, value: Profile[K]) { upd({ profile: { ...state.profile, [key]: value } }); },
  toggle(key: "goals" | "knowledge", id: string) {
    const cur = (state.profile[key] as string[] | undefined) ?? [];
    upd({ profile: { ...state.profile, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } });
  },
  /** Replaces the answers wholesale, for example from the optional AI intake. */
  setProfile: (profile: Partial<Profile>) => upd({ profile }),
  step: (step: number) => upd({ step: Math.max(0, Math.min(STEPS - 1, step)) }),
  finish: () => upd({ stage: "results", tab: "overview", profile: normalizeProfile(state.profile) }),
  edit: () => upd({ view: "plan", stage: "interview", step: 1 }),
  home: () => upd({ view: "plan", stage: "home" }),
  setOverrides: (o: Partial<CostAssumptions>) => upd({ overrides: o }),
  setValue: (v: Partial<ValueInputs>) => upd({ extras: { ...state.extras, value: v } }),
  setReady: (id: string, n: number | null) => {
    const ready = { ...state.extras.ready };
    if (n === null) delete ready[id]; else ready[id] = n;
    upd({ extras: { ...state.extras, ready } });
  },
  clearReady: () => upd({ extras: { ...state.extras, ready: {} } }),
  setCloud: (cloud: Cloud) => upd({ extras: { ...state.extras, cloud } }),
  setOrgDefaults: (orgDefaults: Partial<Profile>) => upd({ orgDefaults: cleanDefaults(orgDefaults) }),
  setBrand: (brand: Partial<Brand>) => upd({ brand: cleanBrand({ ...state.brand, ...brand }) }),
  getBrand: () => state.brand,

  /** Register details and sign-offs are kept with a saved plan straight away, so the register is always up to date. */
  setGov(patch: Partial<Gov>) {
    const gov = { ...state.extras.gov, ...patch };
    const extras = { ...state.extras, gov };
    upd({ extras, saved: state.saved.map((x) => (x.id === state.currentId ? { ...x, extras: { ...x.extras, gov } } : x)) });
  },
  /** Records a review for the plan as it is now. Replaces the earlier record for that area. */
  addReview(r: { area: ReviewArea; name: string; role: string; outcome: Outcome; comment: string; date?: string }) {
    const fp = fingerprint(planFor(state.profile, state.overrides));
    const body = { area: r.area, name: r.name.trim().slice(0, 80), role: r.role.trim().slice(0, 80), date: r.date ?? today(), outcome: r.outcome, comment: r.comment.trim().slice(0, 500), fingerprint: fp };
    const clean = cleanReviews([{ ...body, seal: "" }])[0];
    if (!clean) return;
    const review: Review = { ...clean, seal: sealReview(clean) };
    const reviews = [review, ...state.extras.reviews.filter((x) => x.area !== r.area)];
    upd({ extras: { ...state.extras, reviews }, saved: state.saved.map((x) => (x.id === state.currentId ? { ...x, extras: { ...x.extras, reviews } } : x)) });
  },
  removeReview(area: ReviewArea) {
    const reviews = state.extras.reviews.filter((x) => x.area !== area);
    upd({ extras: { ...state.extras, reviews }, saved: state.saved.map((x) => (x.id === state.currentId ? { ...x, extras: { ...x.extras, reviews } } : x)) });
  },
  /** Edits the register entry of a saved plan from the register screen. */
  setSavedGov(id: string, patch: Partial<Gov>) {
    const next = state.saved.map((x) => (x.id === id ? { ...x, extras: { ...x.extras, gov: { ...x.extras.gov, ...patch } } } : x));
    const gov = next.find((x) => x.id === id)?.extras.gov;
    upd({ saved: next, extras: id === state.currentId && gov ? { ...state.extras, gov } : state.extras });
  },

  /** Saves the plan. If it changed since the last save, the earlier state is kept in its history. */
  save() {
    const profile = normalizeProfile(state.profile);
    const id = state.currentId ?? newId();
    const prev = state.saved.find((x) => x.id === id);
    const now = { profile, overrides: state.overrides, extras: state.extras };
    let history = prev?.history ?? [];
    if (prev && snapshot(prev) !== snapshot(now)) history = [{ at: prev.savedAt, profile: prev.profile, overrides: prev.overrides, extras: prev.extras }, ...history].slice(0, MAX_HISTORY);
    const entry: Saved = { id, name: profile.name, savedAt: Date.now(), ...now, history };
    upd({ saved: [entry, ...state.saved.filter((x) => x.id !== id)].slice(0, 100), currentId: id });
  },
  open(id: string) {
    const x = state.saved.find((s) => s.id === id);
    if (x) upd({ view: "plan", stage: "results", profile: x.profile, overrides: x.overrides, extras: x.extras, currentId: x.id, tab: "overview" });
  },
  /** Loads an earlier version into the editor. Saving afterwards keeps the version you replaced in the history. */
  restore(id: string, index: number) {
    const v = state.saved.find((s) => s.id === id)?.history[index];
    if (v) upd({ view: "plan", stage: "results", profile: v.profile, overrides: v.overrides, extras: v.extras, currentId: id, tab: "overview" });
  },
  /** Starts a new project that begins with the answers of a saved plan. */
  useAsTemplate(id: string) {
    const x = state.saved.find((s) => s.id === id);
    if (x) upd({ view: "plan", stage: "interview", step: 0, profile: { ...x.profile, name: `${x.name} (copy)` }, overrides: x.overrides, extras: x.extras, tab: "overview", currentId: null });
  },
  remove(id: string) { upd({ saved: state.saved.filter((x) => x.id !== id), currentId: state.currentId === id ? null : state.currentId }); },
  /** Merges plans from a backup file into the saved ones. The newer copy of a plan wins and the older one goes into its history. */
  importSaved(json: string): { read: number; added: number; updated: number; kept: number } {
    const none = { read: 0, added: 0, updated: 0, kept: 0 };
    let data: unknown;
    try { data = JSON.parse(json); } catch { return none; }
    const list = isObj(data) && Array.isArray(data.plans) ? data.plans : [];
    const ok = list.map(cleanSaved).filter((x): x is Saved => !!x);
    const defaults = isObj(data) ? cleanDefaults(data.orgDefaults) : {};
    const brand = isObj(data) && isObj(data.brand) ? cleanBrand(data.brand) : null;
    if (brand && !isBranded(state.brand)) upd({ brand });
    const m = mergeSaved(state.saved, ok, MAX_HISTORY);
    if (ok.length || Object.keys(defaults).length) upd({ saved: m.saved, orgDefaults: Object.keys(defaults).length && !Object.keys(state.orgDefaults).length ? defaults : state.orgDefaults, extras: state.currentId ? (m.saved.find((x) => x.id === state.currentId)?.extras ?? state.extras) : state.extras });
    return { read: ok.length, added: m.added, updated: m.updated, kept: m.kept };
  },
  /** Opens a plan from a share code. It is not saved until you choose to save it. */
  openShared(code: string): boolean {
    const x = decodeShare(code);
    if (!x) return false;
    upd({ view: "plan", stage: "results", step: 0, profile: x.profile, overrides: x.overrides, extras: x.extras, tab: "overview", currentId: null });
    return true;
  },

  ask(question: string) {
    const q = question.trim().slice(0, 400);
    if (!q) return;
    const plan = state.stage === "results" ? buildPlan(state.profile, state.overrides) : null;
    const a = answer(q, plan, state.mode);
    upd({ view: "ask", chat: [...state.chat, { id: nextMsg++, role: "user" as const, text: q }, { id: nextMsg++, role: "architect" as const, text: a.text, title: a.title, project: a.project, more: a.more }].slice(-60) });
  },
  clearChat: () => upd({ chat: [] }),
  openTopic: (id: string | null) => upd({ view: "library", library: id }),
};

// a plan arriving in the link opens straight away, then the code is removed from the address bar
try {
  const code = typeof location !== "undefined" ? codeFromHash(location.hash) : null;
  if (code) { store.openShared(code); history.replaceState(null, "", location.pathname + location.search); }
} catch { /* a malformed link just opens the normal start screen */ }

export function useStore(): State { return useSyncExternalStore(store.subscribe, store.get); }

/** The plan for the current answers. Recomputed only when they change. */
export function usePlan(): Plan {
  const s = useStore();
  return useMemo(() => buildPlan(s.profile, s.overrides), [s.profile, s.overrides]);
}
