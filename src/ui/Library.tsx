import { useMemo, useState } from "react";
import { searchTopics } from "../engine/ask";
import { CATEGORIES, TOPICS, topicById } from "../kb/topics";
import { store, useStore } from "../store";

export default function Library() {
  const s = useStore();
  const [q, setQ] = useState("");
  const open = s.library ? topicById(s.library) : null;
  const results = useMemo(() => (q.trim() ? searchTopics(q, 12).filter((x) => x.score >= 1.5).map((x) => x.topic) : null), [q]);

  if (open) {
    return (
      <div className="stack article">
        <button className="btn quiet" onClick={() => store.openTopic(null)}>← All topics</button>
        <p className="eyebrow">{open.category}</p>
        <h1>{open.title}</h1>
        <div className="card"><p className="big-p">{open.answer[s.mode]}</p></div>
        <details className="card"><summary>Read the {s.mode === "plain" ? "technical" : "plain-English"} version</summary><p>{open.answer[s.mode === "plain" ? "tech" : "plain"]}</p></details>
        {open.related.length > 0 && (
          <section><h2 className="h">Related</h2><div className="chips">{open.related.map((id) => { const t = topicById(id); return t ? <button key={id} className="chip-btn" onClick={() => store.openTopic(id)}>{t.title}</button> : null; })}</div></section>
        )}
        <div><button className="btn" onClick={() => store.ask(open.title)}>Ask the architect about this</button></div>
      </div>
    );
  }

  const list = (items: typeof TOPICS) => <ul className="topic-list">{items.map((t) => <li key={t.id}><button onClick={() => store.openTopic(t.id)}><strong>{t.title}</strong><span>{t.answer[s.mode].slice(0, 120).replace(/\s+\S*$/, "")}…</span></button></li>)}</ul>;

  return (
    <div className="stack">
      <header>
        <p className="eyebrow">Library</p>
        <h1>The architect's notebook</h1>
        <p className="lead-sm">{TOPICS.length} short guides to the decisions that matter, in plain English or technical depth.</p>
      </header>
      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, for example: privacy, agents, cost" aria-label="Search the library" />
      {results ? (
        results.length ? list(results) : <p className="fine">Nothing matches. Try a shorter word, or ask the architect.</p>
      ) : (
        CATEGORIES.map((c) => <section key={c}><h2 className="h">{c}</h2>{list(TOPICS.filter((t) => t.category === c))}</section>)
      )}
    </div>
  );
}

