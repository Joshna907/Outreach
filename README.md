<div align="center">

# Outreach

### A little context. A better conversation.

Find Indian startups that fit your work, understand the connection, and write a thoughtful first email.

**React · TypeScript · Node.js · Fastify · SQLite · Backend AI**

[Quick start](#quick-start) · [How it works](#how-it-works) · [Architecture](#architecture) · [Research](research/README.md) · [Deployment](DEPLOYMENT.md)

</div>

![Original landscape artwork used in the Outreach landing page](web/public/images/outreach-valley-v1.png)

## Why Outreach?

Cold outreach starts with two difficult questions: **who should I contact, and what can I honestly say?** Outreach brings your background, company research, founder contact evidence, and an editable introduction into one workspace.

Built for the Proofr full-stack assignment, this is a working prototype with a small researched catalog. It runs with Groq Free-plan inference and a server-only key, or without inference in template mode. Emails stay as drafts for you to review and copy; the application has no sending endpoint.

## How it works

1. **Bring your background.** Upload a text PDF or English scanned résumé, or enter your details manually. Up to three scanned pages use local OCR; review all recognised text and suggestions before saving.
2. **Find a relevant team.** Browse ranked startup matches with a score breakdown and the specific reasons behind each match.
3. **Inspect the context.** Review company sources, selected founders, published email evidence, and the limits of each contact check.
4. **Write your introduction.** Generate a Groq AI draft or use the labelled template mode. Edit, review, save, archive, delete, or copy it.

The landing page includes an illustrative workspace with fictional records. The actual matching workflow uses the researched catalog described below.

## Quick start

### Prerequisites

- Git and npm.
- A supported patched Node.js version: **22.23.5+ within Node 22**, **24.22.3+ within Node 24**, or **26.13.1+ within Node 26**. Node 22.23.5 is the tested runtime.
- A Groq Free-plan API key for AI drafting; template mode works without a key.

### 1. Install

```powershell
git clone https://github.com/Joshna907/Outreach.git
cd Outreach
npm.cmd ci
npm.cmd run security:setup
```

On Windows, `security:setup` downloads pinned, checksum-verified Node and Cloudflared binaries into the ignored `.runtime/` directory. The project scripts use that local Node runtime without replacing the system installation. On Linux, use `npm` in place of `npm.cmd`; the app scripts use the installed supported Node runtime and do not need the Windows runtime setup.

### 2. Run the app

```powershell
npm.cmd run build
npm.cmd start
```

Open **[127.0.0.1:3001](http://127.0.0.1:3001)**. The same server serves the frontend and API. Interactive API documentation is available at **[/docs/](http://127.0.0.1:3001/docs/)**.

You can explore profiles, matches, and template drafting immediately. To enable local AI drafting, complete the next step.

AI now runs through the backend, without browser downloads. On Render free, the backend calls GPT-OSS-20B using a server-only key from a Groq Free-plan account. Configure `GROQ_API_KEY` in the ignored `.env` or Render’s secret settings. Do not enable paid billing. Selected text is shared only after consent; rate limits apply. See [deployment notes](DEPLOYMENT.md#backend-ai-deployment).

### 3. Enable Groq AI

Copy `.env.example` to the ignored `.env` file and set `GROQ_API_KEY` using a Groq Free-plan account. Do not enable a paid plan for this assignment. The key stays on the backend; visitors do not provide a key. No model download, inference runtime or GPU is required.

| Draft mode | Behavior |
| --- | --- |
| Automatic | Calls Groq and visibly labels any template fallback. |
| AI | Requires a valid Groq result; errors are never disguised as successful AI output. |
| Template | Uses a deterministic draft without external inference. |

### Development with live reload

Run these in separate terminals:

```powershell
npm.cmd run dev
```

```powershell
npm.cmd run dev:ui
```

Open **[127.0.0.1:5173](http://127.0.0.1:5173)**. Vite forwards API requests to port 3001.

## Architecture

```mermaid
flowchart LR
    Browser[React workspace] --> API[Fastify API]
    API --> DB[(Turso libSQL: hosted storage)]
    API --> Catalog[Sourced startup catalog]
    API --> PDF[PDF extraction worker]
    API --> Cloud[Groq Free plan: GPT-OSS-20B]
```

| Layer | Choice and purpose |
| --- | --- |
| Interface | React, TypeScript, and Vite; shared types, hash navigation, and custom CSS. |
| API | Fastify with TypeBox validation and generated OpenAPI documentation. |
| Storage | Hosted Turso libSQL for durable profiles, sessions and editable drafts on Render; built-in SQLite for local development. |
| Resume parsing | `pdf-parse` in a separate process with extraction and upload limits. |
| Matching | Deterministic weighted overlap with an inspectable score breakdown. |
| Drafting | Server-side Groq API calls with validated JSON and explicit template fallback. |

Matching weights are skills **50**, interests **25**, roles **15**, and location **10**, normalized across the dimensions supplied. Skills and interests use proportional tag coverage. Roles and locations are acceptable alternatives: one match earns that dimension's full weight, so adding another acceptable option cannot lower its score. Empty dimensions are excluded. Aliases and duplicate values are normalized before scoring. Role tags indicate possible relevance, not confirmed vacancies; a score is not a hiring probability. Listing Remote as a preference does not establish that a city-based company offers remote work.

Users choose and preview a saved project before drafting; summaries remain usable without skill tags. With consent, Groq selects verbatim profile/company excerpts and a future-experiment action. The server assembles the subject and historical statements from reviewed inputs, rejects invented excerpts and arbitrary credential prose, and saves the selected project's provenance. User-provided facts and later edits still require human review. Skill matching includes project tags and explicit technology mentions in project summaries; these are relevance signals, not proof of proficiency.

## Research and contact evidence

The catalog contains **10 companies, 12 selected founders, and 5 published email addresses**. SigNoz, Appsmith, ToolJet, Chatwoot, Sarvam AI and Rocketlane were reviewed on **17 December 2026**, alongside the original FamApp, Juspay, Razorpay and Zepto records dated 7 December. The sample spans six sectors and includes Chennai and distributed India-team evidence. Source notes distinguish Indian operations from global headquarters.

Each company carries source links and selection context. Contact records distinguish publication evidence from technical checks. **A published address with a working MX record is not a verified individual mailbox.** No messages were sent and no SMTP mailbox verification was performed.

See [research notes](research/README.md) for sourcing decisions, email discovery, actual checks, estimated costs per 1,000 founders, and limitations. The portable datasets are [startups.json](research/startups.json) and [email-checks.json](research/email-checks.json).

## Configuration

Defaults work for local use. To override them, copy `.env.example` to `.env`; never commit the latter.

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface the app binds to. |
| `PORT` | `3001` | HTTP port. |
| `DATABASE_PATH` | `./data/proofr.sqlite` | SQLite file location. |
| `TURSO_DATABASE_URL` | unset | Hosted libSQL database URL; replaces local storage when configured. Required on Render. |
| `TURSO_AUTH_TOKEN` | unset | Server-only database auth token; required with the URL. |
| `REQUIRE_REMOTE_STORAGE` | `false` | Refuse local storage; automatically enforced when `RENDER=true`. |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed development frontend origin. |
| `AI_ENABLED` | `true` | Set `false` to disable inference. |
| `GROQ_API_KEY` | unset | Server-only credential from a Groq Free-plan account. |
| `AI_TIMEOUT_MS` | `120000` | Generation timeout in milliseconds. |
| `GROQ_BUDGET_RPM` / `GROQ_BUDGET_RPD` | `8` / `80` | Shared rolling minute/24-hour completion-attempt limits; can be lowered. |
| `GROQ_BUDGET_TPM` / `GROQ_BUDGET_TPD` | `6000` / `150000` | Shared rolling conservative token reservations; can be lowered. |
| `TRUST_LOCAL_PROXY` | `true` | Trust a single loopback proxy hop; remote proxies need explicit configuration. |

## Security and data handling

- Browser credentials use HttpOnly, SameSite=Strict cookies. Trusted HTTPS requests receive Secure cookies with the `__Host-` prefix. Cookie-authenticated writes require CSRF and origin checks.
- Profiles and drafts are isolated by workspace. Sessions expire after seven days; expired records are cleaned at startup and every minute. There is no account recovery or cross-device login.
- On Render, sessions, profiles and drafts use an external Turso libSQL database so service restarts and redeploys do not erase saved work. Missing remote credentials stop startup; outages do not fall back to a local file. Set up the Free-plan database and run `npm.cmd run verify:storage` as described in [deployment](DEPLOYMENT.md#durable-storage-on-render-free).
- PDF bytes and raw extracted resume text are not persisted by the app. Only the profile you deliberately save enters SQLite.
- Uploads are limited to 5 MiB, 10 pages, and 50,000 extracted characters, with two concurrent processing slots, upload deadlines, and a separate parser timeout.
- Each workspace is capped at 100 drafts and 2 MiB of combined profile/draft JSON. Rate limits use workspace identity or normalized client IPs.
- Responses include a Content Security Policy and other browser security headers. The PDF worker has resource limits, but it is not an OS security sandbox.

Local environment files, databases, runtime downloads, model binaries, dependencies, and build output are excluded from Git.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The current suite has **69 tests**, including 54 forged/altered-output cases inside the grounding regression, untagged-project ranking, explicit project selection and stale-profile rejection. It also covers API workflows, workspace isolation, persistence, uploads, quotas, cookies, CSRF and shared inference budgets/retries. Hosted connectivity is checked separately using real credentials. One real-Groq end-to-end check of the extractive protocol passed without fallback (844 ms generation); broader writing-quality evaluation remains pending. Historical free-text evaluations do not validate this protocol.

Additional checks:

| Command | Purpose |
| --- | --- |
| `npm.cmd run demo` | Exercise an in-memory profile, match, and draft workflow. |
| `npm.cmd run ai:evaluate` | Evaluate five fictional profiles against the real Groq model. |
| `npm.cmd run verify:product` | Check the real-model workflow with a fictional candidate and in-memory storage. |
| `npm.cmd run verify:storage` | Check a real Turso database across app replacement, then delete the fictional test workspaces; no model calls or sending. |
| `npm.cmd run storage:migrate` | Import active legacy SQLite workspaces into an empty Turso database, preserving session identity and edits. |
| `npm.cmd run research:check` | Refresh exported catalog and syntax/DNS evidence; does not send email. |

Recorded checks are available in [submission/](submission/). They describe dated runs, not an ongoing uptime or security guarantee. Node 22 may print an experimental warning for its built-in SQLite API.

## Deployment and limitations

The frontend and backend run as one Node service. On Render free, configure **Turso remote storage** using `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. This avoids Render's ephemeral filesystem; no paid disk is required. Render startup refuses local-only storage. Keep the host's port/interface configuration and proxy trust correct. A static-only deployment cannot run this backend.

The Dockerfile packages the web app, API and small English OCR language data. Set `GROQ_API_KEY` and `AI_ENABLED=true` in Render’s Environment settings and redeploy the current code. Groq runs LLM inference remotely; free-plan quotas and availability apply. No LLM weights are packaged. OCR requires no key or runtime download. The Docker image has not been build-tested because Docker’s daemon was unavailable. See [DEPLOYMENT.md](DEPLOYMENT.md) before publishing.

OCR supports English, up to three pages needing recognition inside a PDF of at most ten pages and 5 MiB. Text and scanned pages can be mixed. PDF rendering and OCR run in sequential disposable processes, with one active extraction per app process, bounded page images and a shared 60-second deadline. Language data is bundled through npm. Nothing is saved until the user reviews and saves a profile. OCR can misread names, numbers, columns and skill spellings; its confidence score is not a correctness guarantee. The compiled Windows measurement used approximately 199–209 MiB for the Fastify parent plus the largest sequential worker on synthetic one- and three-page scans; this is not a Linux/Render memory certification. See [OCR verification](submission/ocr-verification.json).

This prototype has a small curated catalog. It does not yet include continuous research refresh, confirmed vacancies, verified mailbox deliverability, production account recovery or automated sending. AI and OCR outputs both require review.

## Project structure

```text
src/          API, validation, storage, matching, security, and drafting
web/          React landing page and outreach workspace
scripts/      Runtime setup, Groq evaluation, research, and workflow checks
tests/        API, security, resource-limit, and parsing tests
research/     Source notes and portable company/contact evidence
submission/   Assignment write-up and dated verification results
```

Built by [Joshna Waikar](https://github.com/Joshna907) for the Proofr full-stack assignment.
