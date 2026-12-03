import { useEffect, useRef, useState } from "react";
import { TOPICS, topicById, SUGGESTIONS } from "../kb/topics";
import { store, useStore } from "../store";

export default function Ask() {
  const s = useStore();
  const [q, setQ] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const hasPlan = s.stage === "results";
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [s.chat.length]);

  const send = (text: string) => { store.ask(text); setQ(""); };
  return (
    <div className="ask">
      <header>
        <p className="eyebrow">Ask the architect</p>
        <h1>Ask me about choosing, building and running AI</h1>
        <p className="lead-sm">
          {hasPlan ? "I will answer from your current plan where I can, for example your cost, risks or timeline." : "Build a plan first and I can answer questions about it too."} I am a rule-based
          architect with a library of {TOPICS.length} topics, so I answer what I know and say when I do not.
        </p>
      </header>

      <div className="chat" aria-live="polite">
        {!s.chat.length && (
          <div className="suggest">
            <p className="fine">Try one of these:</p>
            <div className="chips">{SUGGESTIONS.map((x) => <button key={x} className="chip-btn" onClick={() => send(x)}>{x}</button>)}</div>
            {hasPlan && <div className="chips">{["How much will my project cost?", "What are the risks in my plan?", "How long will this take?"].map((x) => <button key={x} className="chip-btn accent" onClick={() => send(x)}>{x}</button>)}</div>}
          </div>
        )}
        {s.chat.map((m) => (
          <div key={m.id} className={"msg " + m.role}>
            {m.role === "architect" && m.title && <h3>{m.title}</h3>}
            {m.text.split("\n\n").map((para, i) => <p key={i}>{para}</p>)}
            {m.project && <p className="for-you"><strong>For your project:</strong> {m.project}</p>}
            {m.more && m.more.length > 0 && (
              <div className="chips">
                {m.more.map((id) => { const t = topicById(id); return t ? <button key={id} className="chip-btn" onClick={() => send(t.title)}>{t.title}</button> : null; })}
              </div>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={400} placeholder="Ask a question, for example: should I fine-tune or use RAG?" aria-label="Your question" />
        <button className="btn primary" type="submit" disabled={!q.trim()}>Ask</button>
        {s.chat.length > 0 && <button className="btn quiet" type="button" onClick={() => store.clearChat()}>Clear</button>}
      </form>
    </div>
  );
}
