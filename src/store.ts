import { useMemo, useSyncExternalStore } from "react";
import { answer } from "./engine/ask";
import { buildPlan, type Plan } from "./engine/plan";
import { QUESTIONS, normalizeProfile } from "./kb/questions";
import type { CostAssumptions, Mode, Profile } from "./kb/types";

export type View = "plan" | "ask" | "library" | "plans";
export type Stage = "home" | "interview" | "results";
export type ResultTab = "overview" | "architecture" | "cost" | "risks" | "roadmap" | "document";
export const RESULT_TABS: { id: ResultTab; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "architecture", label: "Architecture" }, { id: "cost", label: "Cost" },
  { id: "risks", label: "Risks" }, { id: "roadmap", label: "Roadmap" }, { id: "document", label: "Document" },
];

export interface Saved { id: string; name: string; savedAt: number; profile: Partial<Profile>; overrides: Partial<CostAssumptions> }
export interface ChatMsg { id: number; role: "user" | "architect"; text: string; title?: string; project?: string; more?: string[] }

export interface State {
  mode: Mode;
  view: View;
  stage: Stage;
  step: number;
  profile: Partial<Profile>;
  overrides: Partial<CostAssumptions>;
  tab: ResultTab;
  chat: ChatMsg[];
  saved: Saved[];
  currentId: string | null;
  library: string | null;
}

const KEY = "ai-architect-v1";
export const STEPS = QUESTIONS.length + 1; // the project details come first

const fresh = (): State => ({ mode: "plain", view: "plan", stage: "home", step: 0, profile: {}, overrides: {}, tab: "overview", chat: [], saved: [], currentId: null, library: null });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Reads saved state defensively: anything odd is dropped rather than trusted. */
export function parseState(raw: string | null): State {
  const s = fresh();
  if (!raw) return s;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return s; }
  if (!isObj(o)) return s;
  if (o.mode === "plain" || o.mode === "tech") s.mode = o.mode;
  if (o.view === "plan" || o.view === "ask" || o.view === "library" || o.view === "plans") s.view = o.view;
  if (o.stage === "home" || o.stage === "interview" || o.stage === "results") s.stage = o.stage;
  if (typeof o.step === "number" && o.step >= 0 && o.step < STEPS) s.step = Math.floor(o.step);
  if (isObj(o.profile)) s.profile = o.profile as Partial<Profile>;
  if (isObj(o.overrides)) s.overrides = o.overrides as Partial<CostAssumptions>;
  if (RESULT_TABS.some((t) => t.id === o.tab)) s.tab = o.tab as ResultTab;
  if (Array.isArray(o.chat)) s.chat = o.chat.filter((m): m is ChatMsg => isObj(m) && typeof m.text === "string" && (m.role === "user" || m.role === "architect") && typeof m.id === "number").slice(-60);
  if (Array.isArray(o.saved)) s.saved = o.saved.filter((x): x is Saved => isObj(x) && typeof x.id === "string" && typeof x.name === "string" && isObj(x.profile)).slice(0, 100);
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

export const store = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  setMode: (mode: Mode) => upd({ mode }),
  go: (view: View) => upd({ view }),
  setTab: (tab: ResultTab) => upd({ tab }),

  /** Begins a new interview, optionally from a ready-made example. */
  start(profile: Partial<Profile> = {}) {
    upd({ view: "plan", stage: "interview", step: 0, profile, overrides: {}, tab: "overview", currentId: null });
  },
  /** Jumps straight to the results for a ready-made example. */
  showExample(profile: Partial<Profile>) {
    upd({ view: "plan", stage: "results", step: 0, profile: normalizeProfile(profile), overrides: {}, tab: "overview", currentId: null });
  },
  setField<K extends keyof Profile>(key: K, value: Profile[K]) { upd({ profile: { ...state.profile, [key]: value } }); },
  toggle(key: "goals" | "knowledge", id: string) {
    const cur = (state.profile[key] as string[] | undefined) ?? [];
    upd({ profile: { ...state.profile, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } });
  },
  step: (step: number) => upd({ step: Math.max(0, Math.min(STEPS - 1, step)) }),
  finish: () => upd({ stage: "results", tab: "overview", profile: normalizeProfile(state.profile) }),
  edit: () => upd({ view: "plan", stage: "interview", step: 1 }),
  home: () => upd({ view: "plan", stage: "home" }),
  setOverrides: (o: Partial<CostAssumptions>) => upd({ overrides: o }),

  save() {
    const profile = normalizeProfile(state.profile);
    const id = state.currentId ?? Math.random().toString(36).slice(2, 10);
    const entry: Saved = { id, name: profile.name, savedAt: Date.now(), profile, overrides: state.overrides };
    const saved = [entry, ...state.saved.filter((x) => x.id !== id)].slice(0, 100);
    upd({ saved, currentId: id });
  },
  open(id: string) {
    const x = state.saved.find((s) => s.id === id);
    if (x) upd({ view: "plan", stage: "results", profile: x.profile, overrides: x.overrides, currentId: x.id, tab: "overview" });
  },
  remove(id: string) { upd({ saved: state.saved.filter((x) => x.id !== id), currentId: state.currentId === id ? null : state.currentId }); },
  /** Replaces saved plans from a backup file. Returns how many were read. */
  importSaved(json: string): number {
    let data: unknown;
    try { data = JSON.parse(json); } catch { return 0; }
    const list = isObj(data) && Array.isArray(data.plans) ? data.plans : [];
    const ok = list.filter((x): x is Saved => isObj(x) && typeof x.name === "string" && isObj(x.profile)).map((x) => ({ id: typeof x.id === "string" ? x.id : Math.random().toString(36).slice(2, 10), name: String(x.name).slice(0, 80), savedAt: typeof x.savedAt === "number" ? x.savedAt : Date.now(), profile: normalizeProfile(x.profile as Partial<Profile>), overrides: isObj(x.overrides) ? (x.overrides as Partial<CostAssumptions>) : {} }));
    if (ok.length) upd({ saved: [...ok, ...state.saved.filter((s) => !ok.some((o) => o.id === s.id))].slice(0, 100) });
    return ok.length;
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

export function useStore(): State { return useSyncExternalStore(store.subscribe, store.get); }

/** The plan for the current answers. Recomputed only when they change. */
export function usePlan(): Plan {
  const s = useStore();
  return useMemo(() => buildPlan(s.profile, s.overrides), [s.profile, s.overrides]);
}
