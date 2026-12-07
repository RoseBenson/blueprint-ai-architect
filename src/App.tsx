import { lazy, Suspense } from "react";
import { store, useStore, type View } from "./store";
import Home from "./ui/Home";
import Interview from "./ui/Interview";

// screens that are not needed to start the interview load when first opened
const Ask = lazy(() => import("./ui/Ask"));
const Library = lazy(() => import("./ui/Library"));
const DeployGuide = lazy(() => import("./ui/DeployGuide"));
const Plans = lazy(() => import("./ui/Plans"));
const RegisterView = lazy(() => import("./ui/RegisterView"));
const Results = lazy(() => import("./ui/Results"));
import { InstallButton } from "./ui/Install";

const NAV: { id: View; label: string }[] = [
  { id: "plan", label: "Plan" },
  { id: "ask", label: "Ask" },
  { id: "library", label: "Library" },
  { id: "deploy", label: "Deploy" },
  { id: "register", label: "Register" },
  { id: "plans", label: "My plans" },
];

export default function App() {
  const s = useStore();
  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={() => store.home()} aria-label="Blueprint home">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect x="2" y="2" width="28" height="28" rx="6" fill="#0e2a47" stroke="#38bdf8" strokeWidth="2" /><path d="M8 22V10h5a4 4 0 0 1 0 8H8m5 0h2a4 4 0 0 1 0 4H8" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Blueprint<small>AI solutions architect</small></span>
        </button>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <button key={n.id} className={s.view === n.id ? "on" : ""} aria-current={s.view === n.id ? "page" : undefined} onClick={() => store.go(n.id)}>
              {n.label}{n.id === "plans" && s.saved.length > 0 && <i className="badge">{s.saved.length}</i>}
            </button>
          ))}
        </nav>
        <InstallButton />
        <div className="seg-toggle" role="group" aria-label="Audience">
          <button className={s.mode === "plain" ? "on" : ""} aria-pressed={s.mode === "plain"} onClick={() => store.setMode("plain")}>Plain English</button>
          <button className={s.mode === "tech" ? "on" : ""} aria-pressed={s.mode === "tech"} onClick={() => store.setMode("tech")}>Technical</button>
        </div>
      </header>
      <main className="main">
        <Suspense fallback={<p className="fine" role="status">Loading…</p>}>
        {s.view === "plan" && (s.stage === "home" ? <Home /> : s.stage === "interview" ? <Interview /> : <Results />)}
        {s.view === "ask" && <Ask />}
        {s.view === "library" && <Library />}
        {s.view === "deploy" && <DeployGuide />}
        {s.view === "register" && <RegisterView />}
        {s.view === "plans" && <Plans />}
        </Suspense>
      </main>
      <footer className="foot">Blueprint is a rule-based planning aid that runs in your browser. Estimates are indicative and prices are placeholders. Not legal or financial advice.</footer>
    </div>
  );
}
