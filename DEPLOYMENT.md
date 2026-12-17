# Running and deploying Outreach

The app uses **Groq API inference only**. No model files, llama.cpp/Ollama server, browser inference, GPU or model downloads are required. The default remote model is GPT-OSS-20B. Matching and template drafting remain deterministic application code.

## Local setup

Install dependencies and the supported Node runtime as described in README.md. Copy `.env.example` to the ignored `.env` and add a Groq Free-plan key under `GROQ_API_KEY`. Never commit the actual key or expose it in browser variables.

```powershell
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3001 . No second inference process is needed. Missing keys or `AI_ENABLED=false` leave AI offline; template mode remains usable.

## Render free deployment

Deploy the standard Dockerfile. The app runs on Render while the model runs at Groq, so there are no model weights in the 512 MB instance. Set these in Render’s Environment settings:

```text
AI_ENABLED=true
GROQ_API_KEY=<set securely in the dashboard>
AI_TIMEOUT_MS=120000
TURSO_DATABASE_URL=libsql://<your-database>.turso.io
TURSO_AUTH_TOKEN=<set securely in the dashboard>
REQUIRE_REMOTE_STORAGE=true
```

Remove obsolete `AI_PROVIDER`, `AI_BASE_URL` and `AI_MODEL` overrides. They are no longer read. Replace any old `AI_ENABLED=false` value, then deploy the latest code. The app uses the host’s `PORT`, `HOST=0.0.0.0` in the Dockerfile and same-origin API paths. A static-only deployment cannot run the API.

Keep the Groq account on its Free plan. Free quotas can change; exact account limits are visible in its console. Rate-limit failures do not trigger a paid-provider fallback. The application cannot determine whether a supplied key belongs to a paid account, so account configuration is your responsibility. References checked 16 Dec 2026: https://console.groq.com/docs/rate-limits and https://console.groq.com/docs/structured-outputs .

The backend sends requests only to fixed HTTPS Groq endpoints. The UI asks for consent before sending selected profile/project text. Name, email and URL redaction is limited and does not anonymise arbitrary prose; omit private details. Neither raw PDF bytes nor founder contact details are included. No API key is sent to the browser.

### Shared Groq allowance

Completion attempts reserve budget atomically in the configured database before calling Groq. All workspaces and app instances using that database share rolling limits of 8 requests/minute, 80 requests/24 hours, 6,000 reserved tokens/minute and 150,000 reserved tokens/24 hours. `GROQ_BUDGET_RPM`, `GROQ_BUDGET_RPD`, `GROQ_BUDGET_TPM` and `GROQ_BUDGET_TPD` can lower these defaults; higher/invalid values stop initialization. Keep the app's budget below your actual organization allowance, especially if other tools share it.

Input UTF-8 bytes plus framing and the maximum 1,200 output tokens are reserved conservatively; this is not an exact tokenizer or billing calculation. Failed, ambiguous and retried requests are not refunded. Large contexts return an explicit 413 before inference. A new workspace, instance restart or session deletion does not reset the shared ledger. No prompts or keys are stored in it.

Provider 429 responses write a shared cooldown from `Retry-After`. There is at most one retry for eligible transient 5xx errors or a one-second 429 wait; long waits return without blocking the handler. Each retry needs its own reservation. AI-only quota failures return 429, `AI_QUOTA_EXCEEDED`, a useful message and `Retry-After`; automatic mode visibly labels a template fallback. Template mode remains available. The server can also honor a long 5xx `Retry-After` without retrying immediately.

Run real verification/evaluation commands slowly enough for these limits: their model calls use the configured ledger too. Do not delete usage rows to make a demo pass or claim these limits control other applications' Groq usage. There is no paid fallback.

### Durable storage on Render free

Production sessions, profiles and drafts live in **Turso's remote libSQL database**, outside Render's ephemeral filesystem. There is no local replica or fallback. Local development without Turso credentials still uses `DATABASE_PATH`; that file is not production persistence.

1. Open https://app.turso.tech/ and stay on the Free plan (no paid plan or card is needed). Create a **libSQL** database named `outreach`, choosing a region near your Render service. If the dashboard offers different engines, select libSQL for this client.
2. Copy the database's `libsql://...` connection URL and generate a **database auth token**, not an account-management API token.
3. Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `REQUIRE_REMOTE_STORAGE=true` in Render's Environment settings. Keep the token server-only; never use a `VITE_` variable or commit it.
4. Deploy this revision. Tables and indexes are created automatically. On Render (`RENDER=true`), missing credentials stop startup rather than silently using an ephemeral file. Invalid credentials or unreachable storage also fail startup; request-time outages return 503 and never switch databases.
5. Save a profile and edit a draft, restart the Render service, then reopen it in the **same browser**. The same workspace and edited draft should remain accessible.

Turso's Free plan has storage and row-operation quotas; check https://turso.tech/pricing for current allowances. This removes dependence on Render's disk, not provider availability or quotas. Anonymous workspaces still deliberately expire after **seven days** and their data is deleted. Clearing the browser cookie loses access; account recovery is not implemented. Render idle wake-up delays also remain.

To verify the actual hosted database before deployment, add both credentials to the ignored `.env` and run:

```powershell
npm.cmd run verify:storage
```

This creates fictional test workspaces, saves a profile and reviewed template draft, replaces the entire application instance, restores the original browser cookie and checks the saved edits and isolation. It deletes its test workspaces and writes a credential-free `submission/storage-verification.json` only after success. It makes no inference requests and sends no emails.

If you have existing saved work in SQLite, migrate it **before letting users write to Turso**. Stop writes, keep a backup of the source file (including a consistent SQLite snapshot), set `DATABASE_PATH` to that file and configure the two Turso credentials in `.env`, then run:

```powershell
npm.cmd run storage:migrate
```

The importer requires an empty destination and copies only unexpired sessions, profiles and drafts. It preserves token hashes, expiry and edited draft payloads, leaves the source read-only, and commits the import atomically. It refuses imports larger than 3 MiB; those need a staged offline migration. Existing cookies work only on the same origin. A missing old Render file cannot be recovered by this migration; do not redeploy an ephemeral instance before exporting any legacy data you need to retain. Do not run migration automatically on every boot.

Proxy trust must match the actual hosting ingress before trusting forwarded scheme or address headers.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run ai:evaluate
npm.cmd run verify:product
```

The last two commands use the real Groq API with fictional candidates and no sending. Inspect `submission/backend-ai-evaluation.json`, `submission/ai-quality-review.md` and `submission/verification.json`. These are dated checks, not guarantees of semantic correctness, latency or uptime.

After deployment, confirm `/v1/ai/status` reports `provider: groq` and `available: true`. In a fresh browser, save a profile, choose a startup, allow selected text to go to Groq, generate in AI-only mode, inspect evidence, edit, save and reopen. The public Render app was still running its older AI-disabled version at the last check; local verification is not proof of deployment.

The Dockerfile is model-free and runs as the unprivileged node user. Docker’s daemon was unavailable during preparation, so the image has not been build-tested here.

## Temporary preview and submission

`npm.cmd run share` can expose the local web service using the verified Cloudflared runtime installed by `npm.cmd run security:setup`. Keep the app, tunnel and computer online. A temporary preview is not durable hosting.

Update the separate Google Doc from `submission/assignment-document.txt`, review all first-person statements, verify anyone-with-link viewing, and submit it separately from the product URL. No submission form or founder email is sent by these scripts.
