<div align="center">

# Outreach

### A little context. A better conversation.

Find relevant Indian startup teams and write an introduction grounded in your actual work.

**React · TypeScript · Fastify · Groq · Turso · Tesseract.js**

[Live demo](https://outreach-or8o.onrender.com/) · [Methodology Doc](https://docs.google.com/document/d/1LUmD5SdbpM2maIzYY40wjRDOz6gaxEajnNMEp0tX2ow/edit) · [Architecture](#architecture) · [Quick start](#quick-start)

</div>

![Original Outreach landscape artwork](web/public/images/outreach-valley-v1.png)

Built for the Proofr full-stack assignment. Outreach connects a candidate's background with sourced company context, then helps prepare an editable email. **Nothing is sent from the app.**

## How it works

1. **Add your background:** upload a PDF résumé or enter skills, projects and preferences manually.
2. **Explore matches:** see ranked startups, score breakdowns and source evidence.
3. **Choose your project:** preview a relevant contribution and inspect founder contact evidence.
4. **Review your introduction:** generate an AI or template draft, then edit, save and copy it.

Text PDFs and English scans are supported. OCR suggestions require review before saving.

## Architecture

```mermaid
flowchart LR
    Browser[React workspace] --> API[Fastify API]
    API --> DB[(Turso libSQL)]
    API --> Match[Deterministic matching]
    Match --> Catalog[Sourced startup catalog]
    API --> Budget[Shared quota guard]
    Budget --> Groq[Groq: GPT-OSS-20B]
    API --> PDF[PDF extraction worker]
    PDF -->|Scanned pages, after renderer exits| OCR[Tesseract OCR worker]
```

| Component | Responsibility |
| --- | --- |
| React + Vite | Profile review, project selection, matches and editable drafts. |
| Fastify + TypeBox | Validated API, workspace isolation and OpenAPI docs. |
| Turso / SQLite | Durable hosted storage; local SQLite for development. |
| Groq | Selects exact evidence excerpts; the server validates them and assembles bounded contribution suggestions. |
| PDF + OCR workers | Read text and scanned pages in sequential, disposable processes to limit memory use. |

**Matching:** skills 50%, interests 25%, roles 15%, location 10%, normalized over supplied dimensions. Project evidence contributes to skills. Roles and locations are acceptable alternatives; scores describe relevance, not hiring probability or vacancies.

**Grounding:** selected projects work without skill tags. Weak connections stop AI generation before spending quota. AI failures produce explicit errors or labelled template fallbacks; every draft remains editable.

## Quick start

Use Node **22.23.5+ within Node 22**, or another version allowed by [package.json](package.json).

```powershell
git clone https://github.com/Joshna907/Outreach.git
cd Outreach
npm.cmd ci
npm.cmd run security:setup
```

`security:setup` installs the pinned project runtime on Windows. On Linux, use `npm` instead of `npm.cmd` and skip that step.

For AI drafting, copy [.env.example](.env.example) to `.env` and set `GROQ_API_KEY` from a Groq Free-plan account. Template mode works without a key. Never commit credentials; hosted visitors do not supply a key.

```powershell
npm.cmd run build
npm.cmd start
```

Open [localhost:3001](http://127.0.0.1:3001). API documentation: [/docs/](http://127.0.0.1:3001/docs/).

For development, run `npm.cmd run dev` and `npm.cmd run dev:ui` in separate terminals, then open [localhost:5173](http://127.0.0.1:5173).

## Research and contact evidence

The curated sample contains **10 companies, 12 selected founders and 5 published addresses**, with sources and selection reasons across six sectors. **Zero individual mailboxes are verified:** publication and DNS/MX checks do not prove inbox existence or delivery. Historical contacts are flagged for reconfirmation.

[Research notes](research/README.md) explain sourcing, measured check effort and the estimated cost per 1,000 founders. Portable data: [startups.json](research/startups.json) · [email-checks.json](research/email-checks.json).

## Verification

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Latest recorded suite: **78 tests passed**, covering grounding attacks, matching, storage, session isolation, quotas, uploads and real scanned-PDF recognition. Live Render checks also passed AI drafting, edit/save/reopen, weak-fit rejection and OCR.

Evidence: [final product check](submission/final-readiness.json) · [AI quality review](submission/current-ai-quality-review.md) · [live OCR check](submission/live-ocr-verification.json).

Additional commands: `npm.cmd run ai:evaluate`, `npm.cmd run verify:storage` and `npm.cmd run verify:ocr`. Real AI checks consume the shared free allowance.

## Deployment and limits

Deploy the [Dockerfile](Dockerfile) to Render with server-only `GROQ_API_KEY`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Hosted storage uses Turso, not Render's temporary filesystem. See [deployment instructions](DEPLOYMENT.md) and [.env.example](.env.example) for complete configuration.

- **Free-tier limits:** AI requests share application-wide budgets; template mode remains available.
- **PDF limits:** 5 MiB, 10 total pages and up to 3 scanned pages using English OCR. One extraction runs at a time; recognition can make mistakes.
- **Privacy:** raw PDFs and extracted text are not persisted. Only reviewed profile fields are saved. Selected text reaches Groq only with consent.
- **Workspace access:** HttpOnly cookies and CSRF checks protect isolated workspaces. Sessions expire after seven days; recovery is not implemented.
- **Scope:** no sending, confirmed job vacancies or guaranteed mailbox deliverability. AI suggestions and OCR text require human review.

Built by [Joshna Waikar](https://github.com/Joshna907) for the Proofr assignment.
