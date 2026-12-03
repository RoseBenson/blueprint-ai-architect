# Blueprint: a virtual AI solutions architect

Blueprint interviews you the way an experienced architect would in a first meeting, then turns your answers into a
complete, shareable AI solution design. It runs entirely in the browser: no server, no account, no API key, and nothing you
type leaves your computer.

## What you get

- **A guided interview.** Sixteen short questions about your goal, data, constraints and team, each worded for business readers or for engineers.
- **A recommended solution.** Seventeen solution patterns (knowledge assistant, document processing, workflow agent, writing assistant, classification and routing, forecasting, image analysis, voice, search and recommendation, code assistant, data questions in plain English, anomaly detection, translation, content moderation, research, coaching, meeting summaries) are scored against your goals. The best one leads, and up to two supporting patterns join it.
- **An architecture diagram.** Built from a library of 42 parts across six layers plus governance. Select any part to see what it does, what it connects to and how to get it. Export as SVG, PNG or Mermaid text.
- **Cost and effort estimates.** Monthly running cost (likely, low and high), build effort, first-year total and cost per request. Every assumption is editable and the figures recalculate live. Model prices are placeholders to replace with current supplier pricing.
- **Risks and decisions.** Twenty-one risks, each switched on or off and rated by your answers, with a plain fix. Key decisions (where it runs, model size, how it learns your information, autonomy, build or buy) come with the reasoning and an alternative. Contradictory answers are flagged.
- **A phased roadmap.** Discover, prove it, pilot, harden, scale, with durations shaped by your timeline and team and an exit test for each phase.
- **A proposal to share.** One formatted document: download as HTML or Markdown, or print to PDF.
- **Ask the architect.** A library of 41 short guides on choosing, building and running AI, searchable, with a chat that answers from your own plan when the question is about it.
- **Plain English or Technical.** One switch changes the wording everywhere, including the exported document.

## How it works, honestly

Blueprint is a rule-based system, not a chatbot, and it makes no AI calls. Its intelligence is a hand-written knowledge base
(solution patterns, parts, risks, topics) plus scoring rules and cost formulas in `src/engine`. That makes it instant, private,
free to run and fully predictable. It does not know your organisation, so treat the output as a structured starting point,
check the estimates with your suppliers, and have legal, security and compliance specialists review anything that
handles personal or regulated data. It is not legal or financial advice.

## Project layout

```
src/kb/        the knowledge: questions, solution patterns, parts, risks, guide topics, examples
src/engine/    the logic: scoring, decisions, cost, diagram layout, document builder, question answering
src/ui/        the screens
src/store.ts   app state, saved in the browser (localStorage)
scripts/       tests for the knowledge base and engine
```

Adding knowledge does not need screen changes. Add a part to `components.ts`, a risk to `risks.ts` or a guide to `topics.ts`,
and the tests check that everything links up and reads well for both audiences.

## Run it

```
npm install
npm run dev      # development server
npm test         # tests for the knowledge base and engine
npm run build    # type-check and build to dist/
```

Plans are saved in this browser only. Use "My plans" to download a backup file and restore it elsewhere.

Deployed to GitHub Pages by the workflow in `.github/workflows/deploy.yml`, which runs the tests before building.

## Install and offline use

Blueprint is a progressive web app. After the first visit it works without a connection, and browsers that support it
offer "Install app" (a button in the header and a card on the home screen). On iPhone or iPad use Share, then "Add to Home Screen".
The service worker only runs in production builds, and saved plans stay in the browser either way.
