# Blueprint: a virtual AI solutions architect

**Open it now: https://rosebenson.github.io/blueprint-ai-architect/**

**Why it exists.** Teams that want to use AI often do not know where to begin: which kind of solution fits, what it would cost, what could go wrong and what rules apply. Blueprint holds that first meeting for you. It asks short questions in plain English or in technical language, then produces a design, a diagram, cost and effort estimates, risks, a compliance map and a business case you can share. It suits business leaders preparing a proposal and engineers sketching an architecture.

**Private and honest.** It runs in your browser, so nothing you type leaves your computer, and it is rule-based. Its figures are estimates built on assumptions you can edit, and the compliance section is guidance, not legal advice.

Blueprint interviews you the way an experienced architect would in a first meeting, then turns your answers into a
complete, shareable AI solution design. It runs entirely in the browser: no server, no account, and nothing you
type leaves your computer. (There is one optional exception, described under "Optional AI layer" below, which is off until you add your own key and click.)

## What you get

- **A guided interview.** Seventeen short questions about your sector, goal, data, constraints and team, each worded for business readers or for engineers.
- **Sector packs.** Healthcare, banking, insurance, retail, public sector and manufacturing each add their own starting answers, extra parts (for example a clinical safety case, a model risk register, an on-site model runtime), sector risks, typical measures and a list of the rules that may apply. Twenty-two starter examples, filterable by sector.
- **A recommended solution.** Seventeen solution patterns (knowledge assistant, document processing, workflow agent, writing assistant, classification and routing, forecasting, image analysis, voice, search and recommendation, code assistant, data questions in plain English, anomaly detection, translation, content moderation, research, coaching, meeting summaries) are scored against your goals. The best one leads, and up to two supporting patterns join it.
- **An architecture diagram.** Built from a library of 42 parts across six layers plus governance. Select any part to see what it does, what it connects to and how to get it. Export as SVG, PNG or Mermaid text.
- **Cost and effort estimates.** Monthly running cost (likely, low and high), build effort, first-year total and cost per request. Every assumption is editable and the figures recalculate live. Model prices are placeholders to replace with current supplier pricing.
- **Risks and decisions.** Twenty-one risks, each switched on or off and rated by your answers, with a plain fix. Key decisions (where it runs, model size, how it learns your information, autonomy, build or buy) come with the reasoning and an alternative. Contradictory answers are flagged.
- **Compliance mapper.** A likely EU AI Act category (high, limited or minimal risk) with its reasons and obligations, sector rules, and controls from NIST AI RMF, ISO/IEC 42001, GDPR and SOC 2 or ISO 27001 mapped onto your design, showing which are already covered by a part and which are organisational work. Guidance, not legal advice.
- **Business case.** Editable assumptions for tasks, time saved, adoption, realisation, mistakes avoided and other income produce benefit, payback, a three-year cash curve and cautious, likely and optimistic scenarios. The build comes first and benefits ramp up after launch.
- **Readiness check.** Twelve statements across data, skills, governance and change give a verdict (for example "fix the data first") and what to do first.
- **Security threat model.** The OWASP Top 10 for language-model applications and a STRIDE table, filtered to your design.
- **Build pack.** A request-flow (sequence) diagram, an evaluation plan with test-set sizes, targets and release gates, example products filtered by your hosting rules, and a starter Terraform skeleton for AWS, Azure or Google Cloud.
- **Deploy and hand over.** A Deploy tab recommends where the solution should run (Netlify, Vercel, Cloudflare, Render, Railway, Fly.io, managed containers or Terraform in your own cloud, your own hardware, n8n, Power Automate) from your answers, says why, and lists what to check. It compares every platform on fit, cost model, data terms and how a project moves to a company account, and gives three ways to hand the code over (transfer the repository, copy it across, or offer a template) with steps and a checklist. Platform facts were read from the providers' own pages on 7 December 2026; each platform lists what could not be confirmed, and the Power Automate and self-hosting entries come from general knowledge. A separate **Deploy** page in the main menu needs no plan: four quick questions give a suggested route straight away, followed by handover steps and fixes for common problems (blocked transfers, lost secrets, Render and Vercel account moves, n8n credentials). The facts are in `src/kb/deploy.ts` and are covered by the freshness check.
- **A phased roadmap.** Discover, prove it, pilot, harden, scale, with durations shaped by your timeline and team and an exit test for each phase.
- **A proposal to share.** One formatted document: download as Word (.docx), HTML or Markdown, or print to PDF. A slide deck for a steering committee downloads as PowerPoint (.pptx) or as one self-contained HTML file (arrow keys to move, print for a PDF). The Word and PowerPoint files are real files with proper headings, tables and the architecture diagram, written without any library.
- **Your branding.** Set an organisation name, accent colour, footer and logo once (My plans). They are applied to the HTML proposal, the HTML slides, and the Word and PowerPoint files. Branding stays in your browser and in the backup file, and is deliberately not put into share links.
- **AI system register.** One list of every saved plan with its owner, status, likely EU AI Act category, next review date and sign-off progress. Owner, status and review date can be edited in the list. Download it as Excel or CSV for an audit or a governance meeting. A team shares it without a server by passing backup files around: "Merge a teammate's backup" combines two backups, keeps the newer copy of each plan, keeps the older answers in its history and combines sign-offs per area.
- **Review and sign-off.** Each plan has a Sign-off tab where named people record a review for each area that applies (technical, security, legal, privacy, business owner, plus clinical, model risk or safety by sector): name, role, date, outcome and comment. A sign-off covers the plan as it was: if the answers or cost assumptions change afterwards, it is marked out of date. Sign-offs appear in the proposal and the slides.
- **Freshness checks.** The app warns when the regulatory and product content is more than 90 days old. A scheduled GitHub Action (`.github/workflows/freshness.yml`) also checks the review dates and every source link, and reports stale content and dead links.
- **Teamwork without a server.** Copy a share link that carries the whole plan in the address, keep version history for saved plans (restore or compare with current), start a project from a saved plan, and set organisation defaults that fill in every new project.
- **Ask the architect.** A library of 41 short guides on choosing, building and running AI, searchable, with a chat that answers from your own plan when the question is about it.
- **Plain English or Technical.** One switch changes the wording everywhere, including the exported document.

## How it works, honestly

Blueprint is a rule-based system, not a chatbot, and by default it makes no AI calls. Its intelligence is a hand-written knowledge base
(solution patterns, parts, risks, topics) plus scoring rules and cost formulas in `src/engine`. That makes it instant, private,
free to run and fully predictable. It does not know your organisation, so treat the output as a structured starting point,
check the estimates with your suppliers, and have legal, security and compliance specialists review anything that
handles personal or regulated data. It is not legal or financial advice.

## Optional AI layer

Two optional features use an AI service: describing your project in free text to pre-fill the interview, and getting a second opinion on a finished plan.
Both are off until you paste your own Anthropic API key. The key stays in your browser (this tab only, unless you choose to remember it) and is sent only to
`api.anthropic.com`. Nothing is sent until you click, the second-opinion card shows exactly what will be sent, and you are billed by Anthropic, not by Blueprint.
Everything else works without a key.

## Project layout

```
src/kb/        the knowledge: questions, sector packs, solution patterns, parts, risks, guide topics, examples, readiness statements, example products
src/engine/    the logic: scoring, decisions, cost, value, compliance, security, evaluation plan, request flow, infrastructure code, slide deck, share links, diagram layout, document builder, question answering
src/ai.ts      the optional AI layer (disabled until a key is added)
src/ui/        the screens
src/store.ts   app state, saved in the browser (localStorage)
scripts/       tests for the knowledge base and engine, and the freshness check (`npm run check:freshness`)
```

Adding knowledge does not need screen changes. Add a part to `components.ts`, a risk to `risks.ts`, a sector to `industries.ts` or a guide to `topics.ts`,
and the tests check that everything links up and reads well for both audiences.

## Accuracy, and how far to trust it

Blueprint is guidance, not advice. Every part of the plan that people might act on carries a visible "Take with caution" note, and so do the proposal and the slides.

On 3 December 2026 the regulatory text, standards, security references, evaluation guidance and product facts were checked against public sources, and several things were corrected (for example the EU AI Act's postponed dates, the US model-risk guidance that replaced SR 11-7, product renames and licence changes, and one Terraform argument that no longer exists). What that check could and could not do:

- Each sector rule shows where it applies, a "check this" note for anything recently changed or pending, how well it could be checked (official page, summaries only, or not re-checked), and its source links.
- Several legal texts (EUR-Lex, ISO standards) could not be read directly, so some wording rests on law-firm and news summaries. Those are marked "summaries only".
- Numeric targets in the evaluation plan, and the defaults in the business case (realisation, ramp-up, scenario ranges), are illustrative starting points, not standards.
- Not every product in the example list was individually re-checked. The Terraform was written from provider documentation and has not been run through `terraform validate`.
- A qualified person should still review the sector, legal, security and cost content before anyone relies on it.

Three things go stale and need an owner: the example products in `src/kb/vendors.ts`, the regulatory text in `src/kb/industries.ts` and `src/engine/compliance.ts` (the review dates are `VENDORS_REVIEWED` and `REGS_REVIEWED`), and the cautions in `src/kb/caution.ts`. When you re-check them, update the dates.

### What the register and sign-off are not

- Sign-offs are notes typed into the browser. There are no accounts, no login and no tamper protection, and anyone who holds a backup file or a share link can change them. Each record has an edit check (a non-secret hash) that flags a record edited by hand in a backup file, but anyone can recompute it, so it does not prove who made a record. They are a lightweight record, not an electronic signature or an audit trail. Use your own approval system where a formal record is required.
- The register covers only the plans saved in this browser (and anything restored from a backup). It does not collect plans from other people's browsers. Sharing it across a team means passing the backup file or the exported Excel file around; a shared register would need a server, which this app deliberately does not have.
- The sign-off fingerprint covers the answers and the cost assumptions. It does not cover wording changes made when the rules and product content are updated.
- The Word, PowerPoint and Excel files were opened and rendered in Microsoft Word, PowerPoint and Excel during development.
- Google Workspace: upload the files to Google Drive and open them with Docs, Slides or Sheets (they convert on upload). A test import of a sample slide deck and register converted cleanly: 11 slides with their text, real tables and images, and the register's cells as plain text. A sample Word file was also read back from Google Docs: the title and headings kept their heading styles (so the outline works), bullets and numbered lists, the accent-coloured table header, both images with their alt text, the A4 page size and the footer with its page-number field all came through. Table columns become equal widths in Google, where Word keeps the proportions. The visual layout in Google was not checked by eye, so look over a converted file before sending it. They have not been tried in LibreOffice or Keynote.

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

## More from this collection

- [Education technology solutions](https://github.com/RoseBenson/edtech-solutions): tools for teachers and young learners, covering lesson planning, marking, reading and quiz games.
- [App showcase](https://github.com/RoseBenson/app-showcase): web apps for planning, decisions, compliance, health information, creativity and play.
