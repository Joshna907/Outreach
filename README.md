<div align="center">

# Outreach

### A little context. A better conversation.

Find Indian startups that fit your work, understand the connection, and write a thoughtful first email.

**React · TypeScript · Node.js · Fastify · SQLite · Local AI**

[Quick start](#quick-start) · [How it works](#how-it-works) · [Architecture](#architecture) · [Research](research/README.md) · [Deployment](DEPLOYMENT.md)

</div>

![Original landscape artwork used in the Outreach landing page](web/public/images/outreach-valley-v1.png)

## Why Outreach?

Cold outreach starts with two difficult questions: **who should I contact, and what can I honestly say?** Outreach brings your background, company research, founder contact evidence, and an editable introduction into one workspace.

Built for the Proofr full-stack assignment, this is a working prototype with a small researched catalog. It runs locally without a paid model API or an API key. Emails stay as drafts for you to review and copy; the application has no sending endpoint.

## How it works

1. **Bring your background.** Upload a text-based PDF resume or enter your skills, projects, interests, and preferences. Review extracted suggestions before saving.
2. **Find a relevant team.** Browse ranked startup matches with a score breakdown and the specific reasons behind each match.
3. **Inspect the context.** Review company sources, selected founders, published email evidence, and the limits of each contact check.
4. **Write your introduction.** Generate a local AI draft or use the labelled template mode. Edit, review, save, archive, delete, or copy it.

The landing page includes an illustrative workspace with fictional records. The actual matching workflow uses the researched catalog described below.

## Quick start

### Prerequisites

- Git and npm.
- A supported patched Node.js version: **22.23.5+ within Node 22**, **24.22.3+ within Node 24**, or **26.13.1+ within Node 26**. Node 22.23.5 is the tested runtime.
- Windows x64 for the included AI download and launch scripts. Other platforms require their own compatible llama.cpp setup.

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

### 3. Enable local AI

```powershell
npm.cmd run ai:setup
npm.cmd run ai:serve
```

Keep the model terminal open alongside the app. Setup downloads the official **Qwen2.5-0.5B-Instruct Q4_K_M** model, approximately 491 MB, and a pinned llama.cpp CPU runtime. Files stay under `.runtime/`; downloads are checksum-verified.

The model listens at `http://127.0.0.1:8081` with the alias `proofr-local`. No external inference service receives your profile through this integration.

| Draft mode | Behavior |
| --- | --- |
| Automatic | Uses local AI when available; visibly falls back to a template on failure. |
| AI | Requires the model. Returns an error rather than silently substituting a template. |
| Template | Uses the deterministic draft without calling a model. |

### Development with live reload

Run these in separate terminals:

```powershell
npm.cmd run dev
```

```powershell
npm.cmd run dev:ui
```

Open **[127.0.0.1:5173](http://127.0.0.1:5173)**. Vite forwards API requests to port 3001. Keep `ai:serve` running in another terminal if you want AI drafting.

## Architecture

```mermaid
flowchart LR
    Browser[React workspace] --> API[Fastify API]
    API --> DB[(SQLite)]
    API --> Catalog[Sourced startup catalog]
    API --> PDF[PDF extraction worker]
    API --> AI[Local llama.cpp server]
    AI --> Model[Qwen2.5 model]
```

| Layer | Choice and purpose |
| --- | --- |
| Interface | React, TypeScript, and Vite; shared types, hash navigation, and custom CSS. |
| API | Fastify with TypeBox validation and generated OpenAPI documentation. |
| Storage | Node's built-in SQLite driver for profiles, sessions, and editable drafts. |
| Resume parsing | `pdf-parse` in a separate process with extraction and upload limits. |
| Matching | Deterministic weighted overlap with an inspectable score breakdown. |
| Drafting | Local llama.cpp inference with structured outputs and explicit template fallback. |

Matching weights are skills **50**, interests **25**, roles **15**, and location **10**, normalized across the preferences supplied. Aliases and duplicate values are normalized before scoring. Role tags indicate possible relevance, not confirmed vacancies; a score is not a hiring probability.

Drafts use supplied profile details and retained company context. Automated checks reject some invalid outputs, but they cannot guarantee every sentence is accurate. Human review remains part of the workflow.

## Research and contact evidence

The catalog contains **4 companies, 6 selected founders, and 4 published email addresses**: FamApp, Juspay, Razorpay, and Zepto. Research was reviewed on **7 December 2026**.

Each company carries source links and selection context. Contact records distinguish publication evidence from technical checks. **A published address with a working MX record is not a verified individual mailbox.** No messages were sent and no SMTP mailbox verification was performed.

See [research notes](research/README.md) for sourcing decisions, email discovery, actual checks, estimated costs per 1,000 founders, and limitations. The portable datasets are [startups.json](research/startups.json) and [email-checks.json](research/email-checks.json).

## Configuration

Defaults work for local use. To override them, copy `.env.example` to `.env`; never commit the latter.

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface the app binds to. |
| `PORT` | `3001` | HTTP port. |
| `DATABASE_PATH` | `./data/proofr.sqlite` | SQLite file location. |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed development frontend origin. |
| `AI_ENABLED` | `true` | Set `false` to disable inference. |
| `AI_BASE_URL` | `http://127.0.0.1:8081` | Local OpenAI-compatible inference origin; only HTTP loopback endpoints are accepted. |
| `AI_MODEL` | `proofr-local` | Expected model alias. |
| `AI_TIMEOUT_MS` | `60000` | Generation timeout in milliseconds. |
| `TRUST_LOCAL_PROXY` | `true` | Trust a single loopback proxy hop; remote proxies need explicit configuration. |

## Security and data handling

- Browser credentials use HttpOnly, SameSite=Strict cookies. Trusted HTTPS requests receive Secure cookies with the `__Host-` prefix. Cookie-authenticated writes require CSRF and origin checks.
- Profiles and drafts are isolated by workspace. Sessions expire after seven days; expired records are cleaned at startup and every minute. There is no account recovery or cross-device login.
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

The current suite has **38 passing tests** covering the API workflow, workspace isolation, persistence, validation, AI failure modes, PDF handling, upload deadlines, storage quotas, cookies, CSRF, proxy trust, and IPv6 rate limits.

Additional checks:

| Command | Purpose |
| --- | --- |
| `npm.cmd run demo` | Exercise an in-memory profile, match, and draft workflow. |
| `npm.cmd run ai:smoke` | Test strict generation against the running local model. |
| `npm.cmd run verify:product` | Check the real-model workflow with a fictional candidate and in-memory storage. |
| `npm.cmd run research:check` | Refresh exported catalog and syntax/DNS evidence; does not send email. |

Recorded checks are available in [submission/](submission/). They describe dated runs, not an ongoing uptime or security guarantee. Node 22 may print an experimental warning for its built-in SQLite API.

## Deployment and limitations

The frontend and backend run as one Node service. A durable deployment needs writable **persistent storage for SQLite**, the host's port/interface configuration, and narrowly configured proxy trust. A static-only deployment cannot run this backend.

Local AI must be packaged and provisioned separately on the host. The included Dockerfile defaults to **template drafting** and has not been build-tested. A temporary Cloudflare preview depends on the local machine staying online; it is not durable hosting. See [DEPLOYMENT.md](DEPLOYMENT.md) before publishing.

This prototype deliberately has a small, fintech-heavy catalog. It does not yet include continuous research refresh, confirmed vacancies, verified mailbox deliverability, OCR for scanned resumes, production account recovery, or automated sending. The small local model can produce awkward wording or unsupported claims, so every introduction needs review.

## Project structure

```text
src/          API, validation, storage, matching, security, and drafting
web/          React landing page and outreach workspace
scripts/      Runtime setup, local AI, research, and workflow checks
tests/        API, security, resource-limit, and parsing tests
research/     Source notes and portable company/contact evidence
submission/   Assignment write-up and dated verification results
```

Built by [Joshna Waikar](https://github.com/Joshna907) for the Proofr full-stack assignment.
