# Startup Outreach

Simple React + TypeScript frontend and Node.js backend for the Proofr assignment. Fastify handles API routes and validation; SQLite stores profiles and editable drafts. No paid services or API keys are needed.

**Current state:** a connected frontend for PDF resume extraction, profile review, explainable startup matches, founder context, and saved editable drafts. Local AI has explicit template fallback. The live catalog contains four researched Indian companies and six selected founders, with four published email addresses and reproducible syntax/MX checks. Mailbox verification and public deployment remain unfinished. See [research notes](research/README.md) for source evidence, limitations and costs. No email sending endpoint exists.

## Run locally

Use a security-patched Node release: **22.23.5+** (22.x) or **24.22.3+** (24.x). Node's built-in SQLite API may print an experimental-feature warning on Node 22; it works on the tested runtime, Node 22.23.5.

```powershell
npm.cmd install
npm.cmd run dev
```

In another terminal, start the live frontend:

```powershell
npm.cmd run dev:ui
```

Open [the app](http://127.0.0.1:5173/). For AI drafting, also keep `npm.cmd run ai:serve` running (see Local AI setup below). Without the model, automatic drafting uses an explicitly labelled template. The app works without paid services or account signup.

For a single-server production-style preview:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start
```

After building, `npm.cmd start` serves both the UI and API at [localhost:3001](http://127.0.0.1:3001/). The API docs remain at [localhost:3001/docs](http://127.0.0.1:3001/docs/). A backend started before the frontend build needs a restart to discover the built files. During UI development use port 5173 for live reload; it proxies API calls to port 3001.

For a complete in-memory profile → matches → draft demonstration:

```powershell
npm.cmd run demo
```

Optional: copy `.env.example` to `.env` to change host, port, database location, or frontend origin. Defaults bind to `127.0.0.1:3001` and allow a frontend at `http://localhost:5173`. Data lives in `data/proofr.sqlite`; database files, local environment files, and dependency folders are ignored by Git. The leftover `.venv` from the interrupted Python setup is unused.

## Frontend flow and restyling

The root URL now opens a simple landing page inspired by the hierarchy of the High Finance Residency reference: navigation, product headline and CTA, a three-step walkthrough, an illustrative workspace preview, FAQs, and a closing CTA. It uses a cinematic sepia landscape, ivory serif typography, coral light, and original generated imagery, without copied logos, testimonials, or outcome claims. Demo records are labelled as fictional. All profile/workspace CTAs enter `#profile`; visiting the landing page alone does not create a backend session. Section links (`#how-it-works`, `#inside`, `#faq`) support direct navigation and browser history. The workspace brand links back to `#home`, preserving in-memory edits.

Landing content is in `web/src/components/LandingPage.tsx`; its independent colours, serif typeface, and layout rules are in `web/src/landing.css`. Change these to redesign the public page without changing workspace styles.

1. **Your profile:** upload a PDF or type details. Extracted suggestions require a review confirmation before saving. Existing typed details are preserved when another PDF is uploaded. Optional projects give the email concrete evidence. A fictional sample profile is available for a fresh workspace.
2. **Startup matches:** ranked company cards show specific overlap reasons. Sector/location filters are strict; search narrows visible results. Company detail shows founders, email provenance, mailbox-check status, and research sources separately.
3. **Email draft:** choose automatic, strict AI, or template generation. Edit subject/body, mark reviewed, save, and copy. Original evidence and any template fallback remain visible. Saved drafts can be archived and restored. No sending or fictional send/reply metrics are included.

The workspace UX takes reference from the ConnectEd flow tested during this assignment and its [public product description](https://www.useconnected.com/). The [High Finance Residency reference](https://highfinanceresidency.com/) informed the landing page's hierarchy and obvious actions. The newer cinematic visual direction follows the user-supplied video, with an original outreach concept; see the asset prompt below.

The frontend lives under `web/src/`. Start with the CSS tokens at the top of `web/src/styles.css` to change colours, typography, spacing, radius, and sidebar width. Components are grouped into profile, matches/company detail, and drafts. There is no UI component library or external font dependency. Navigation uses hash URLs so deep links also work on the single Fastify server. Layouts stack at narrower widths and respect native keyboard controls.

The browser remembers only the anonymous session token and expiry in local storage. Saved profiles/drafts live in SQLite, associated with that token. Losing the token loses access; this is not account login or cross-device recovery. Unsaved profile/draft edits survive navigation within the app and trigger a browser warning before closing/reloading. Raw extracted resume text stays in page memory only. A session-expiry action opens a fresh workspace while preserving profile details still in memory. Production authentication, recovery, retention, and deployment remain separate work.

## Test from the docs

1. Expand `POST /v1/sessions`, select **Try it out**, then **Execute**. Copy `token` from the response.
2. Select **Authorize**, enter only the token, and confirm. The UI adds the `Bearer` prefix.
3. Execute `PUT /v1/profile` with the profile below.
4. Execute `GET /v1/matches` to see ranked companies and explanations.
5. Execute `POST /v1/drafts` using a startup and founder ID from the results.
6. Use `PATCH /v1/drafts/{id}` to edit the returned draft or mark it reviewed.

```json
{
  "name": "Demo Candidate",
  "headline": "Backend developer interested in payment systems.",
  "skills": ["TypeScript", "Node.js", "PostgreSQL"],
  "interests": ["payments"],
  "targetRoles": ["Backend Engineer"],
  "preferredLocations": ["Bengaluru"],
  "projects": [
    {
      "name": "Workflow demo",
      "summary": "Built a task queue for a personal project.",
      "skills": ["Node.js"]
    }
  ]
}
```

Draft request:

```json
{
  "startupId": "razorpay",
  "founderId": "shashank-kumar"
}
```

Example edit:

```json
{
  "subject": "My edited subject",
  "body": "My revised draft. Nothing is sent.",
  "status": "reviewed"
}
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Readiness and demo/template mode |
| GET | `/v1/ai/status` | Local model availability and failure reason |
| POST | `/v1/sessions` | Create private anonymous workspace, expires in seven days |
| DELETE | `/v1/session` | Delete workspace and all its stored data |
| POST | `/v1/resume/extract` | Upload a PDF and receive text and tentative profile suggestions for review |
| PUT / GET | `/v1/profile` | Replace or retrieve your profile |
| GET | `/v1/startups` | Browse researched companies; optional `sector`, `location`, `role`, `limit` |
| GET | `/v1/startups/:id` | Company and founder details |
| GET | `/v1/matches` | Rank companies using your profile; same filters as startups |
| POST / GET | `/v1/drafts` | Create AI/template drafts or list saved drafts; list supports `limit` and `offset` |
| GET / PATCH / DELETE | `/v1/drafts/:id` | Retrieve, edit, or remove one draft |

Profile, resume extraction, match, draft, and session-deletion routes require `Authorization: Bearer <token>`. Profiles and drafts are scoped to the session. A new anonymous session cannot read an earlier session's data. Losing the token loses access; this is a demo session mechanism, not account login. Browser authentication uses HttpOnly, SameSite=Strict cookies (Secure with a __Host- prefix on HTTPS), and mutation requests require a session-derived CSRF token plus origin checks. Legacy localStorage tokens migrate once and are removed. CLI bearer tokens remain supported. Tokens are stored only as SHA-256 hashes in SQLite. Deleting a session cascades to its data; expired sessions are purged at startup or when used.

Validation errors are HTTP 400, missing/expired sessions 401, absent records 404, and a missing profile 409. Errors use `{ "error": { "code": "...", "message": "..." } }`.

## Resume upload and review

After creating a session and authorizing in `/docs/`, expand `POST /v1/resume/extract`, select **Try it out**, choose a PDF in the file picker, and execute. The request must be `multipart/form-data` with exactly one file field named `file` and no extra fields. A `.pdf` extension and PDF signature are checked; the parser must also successfully read the document. The original filename is never used as a filesystem path.

The response contains:

- `text` and `pages`: extracted PDF text and page count.
- `suggestedProfile`: a tentative name from the first line and skills found through a small explicit dictionary. Unavailable name/headline values are `null`; preferences and projects remain empty rather than inferred.
- `fieldEvidence`: text excerpts behind each name or skill suggestion.
- `requiresReview: true` and `profileSaved: false`: this request never writes to the profile or database.

Read the extracted text, correct the name and skills, fill the headline and any desired preferences/projects, then submit a complete profile to `PUT /v1/profile`. The existing profile schema still applies: name, headline, and at least one skill must be present. You cannot save an incomplete suggestion with `null` fields. Nothing prevents a manual profile workflow; uploading a PDF is optional.

For a terminal test (replace the placeholders locally):

```powershell
curl.exe -X POST http://127.0.0.1:3001/v1/resume/extract -H "Authorization: Bearer YOUR_SESSION_TOKEN" -F "file=@C:/path/to/resume.pdf;type=application/pdf"
```

Limits: 5 MiB, 10 pages, 50,000 extracted characters, a 15-second extraction deadline, and at most two active uploads/extractions per application instance. The parser runs in a separate process with a 256 MiB V8 heap limit; this is not a total OS memory limit or a security sandbox. No PDF bytes or raw extracted text are persisted, sent to external services, or logged by the application. Only data deliberately submitted to `PUT /v1/profile` is saved. Uploads use in-memory buffers and are released after processing.

Non-PDF files return 415, oversized files 413, and unreadable/password-protected/too-long/image-only PDFs 422. Empty or scanned PDFs return `PDF_NO_TEXT` with guidance to use a text-based PDF or manual entry. OCR, layout reconstruction, and automatic project parsing are not implemented. Multi-column layouts can reorder text. The name heuristic can mistake a heading for a name, and skill mentions can be negated or refer to someone else; all suggestions require review. Career preferences are intentionally never inferred from resume mentions.

## Matching and drafting

### Local AI setup (Windows x64)

No paid model service, API key, or account is required. The setup downloads the official Qwen2.5-0.5B-Instruct Q4_K_M model (491 MB) and the official portable llama.cpp CPU runtime (26 MB) into the ignored `.runtime/` folder. It verifies SHA-256 hashes and pins both versions; it does not install a system-wide application. Leave the downloaded distribution's license files intact. Sources: [official model and license](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF), [runtime release](https://github.com/ggml-org/llama.cpp/releases/tag/b13041), and [server API](https://github.com/ggml-org/llama.cpp/tree/master/tools/server).

```powershell
npm.cmd run ai:setup
npm.cmd run ai:serve
```

Keep the model server running, then start the backend in another terminal:

```powershell
npm.cmd run dev
```

The model binds to `127.0.0.1:8081` with the alias `proofr-local`. The backend enables AI by default in `src/server.ts`, uses a 60-second generation timeout, and calls only the configured HTTP loopback origin. Requests cannot select an arbitrary endpoint or model. `AI_ENABLED=false` disables model calls. `.env.example` shows `AI_BASE_URL`, `AI_MODEL`, and `AI_TIMEOUT_MS`; alternate local OpenAI-compatible servers must implement `/v1/models` and `/v1/chat/completions` with JSON-schema outputs. The included setup/start scripts are Windows x64 specific; other systems need their own runtime build.

With the model running, `npm.cmd run ai:smoke` performs a strict real-model request on fictional candidate/company data and prints the accepted draft, source evidence, and generation time. It fails if AI is unavailable or falls back; no founder email is sent and no database file is written.

`GET /v1/ai/status` checks model availability; `/health` reports configuration without depending on model readiness. The application factory defaults to AI disabled so automated tests and the in-memory demo stay offline and deterministic. Tests use explicit mocked model transports; a live-model smoke test is performed separately.

To request a genuine AI draft in the API docs, submit:

```json
{
  "startupId": "razorpay",
  "founderId": "shashank-kumar",
  "generationMode": "ai"
}
```

Modes:

- `auto` (default): try local AI; on a timeout, unavailable/busy model, or invalid output, save a template draft with an explicit fallback warning.
- `ai`: require an accepted AI result. Failure returns an error and does not save a draft.
- `template`: skip the model entirely.

The response identifies `generator` as `local-ai` or `template`. New drafts include `generation` with provider, model, requested mode, fallback reason, and elapsed milliseconds. Older saved drafts may not have this additive metadata. Strict AI errors use `AI_*` codes: unavailable/disabled/busy/missing models return 503, timeouts 504, and rejected model output 422. At most one generation runs at once; there is no unbounded queue. Draft requests are limited to ten per minute per IP in this prototype. No raw model response is logged or returned on failure.

The model receives the company name, matching reasons, and a small set of source facts: candidate headline, company description, one skill-relevant project when present, and shared skills. It never receives the raw resume PDF or raw extracted resume text. It selects a relevant profile fact and writes a forward-looking contribution angle. The server quotes the selected factual statement and company description verbatim, then adds the subject, greeting, candidate introduction, exploratory question, and signature. This deliberately limits the small model's role: it suggests a potential contribution instead of rewriting historical facts or employment status. Generation uses JSON-schema output, low temperature, and a fixed seed, with no external tools or sending capability. Source facts used by the assembled draft are saved as provenance; they are not proof that every implication in the AI-written angle is supported.

Validation rejects malformed/truncated/oversized responses, invalid source IDs, missing recipient/candidate/company context, unsupported numbers, email addresses/URLs, hiring/offer claims, and several common invented-familiarity phrases. It also requires an outreach question. Body length is limited to 40–180 words. **These checks do not establish factual accuracy or fully prevent prompt injection or hallucination.** Profile and company text are treated as untrusted data in the prompt; human review remains required. The small model is a frugal local baseline, not a claim of high-end writing quality. A larger compatible local model can be substituted if hardware permits. Inference has no per-call vendor fee, but uses local CPU, RAM, disk, and electricity; a hosted deployment needs compute for the model too.

The live synthetic smoke test produced an accepted AI draft in roughly four seconds on this machine; this is one local observation, not a throughput promise. The generated angle can still sound repetitive or awkward and should be edited. Keeping factual statements verbatim is a deliberate trade-off for the limited reliability of a small CPU model.

Matching uses case-insensitive exact tags and a small alias map (for example `Node.js`/`node` and `Bangalore`/`Bengaluru`). Weights are skills 50, interests 25, role relevance 15, and preferred location 10. Each dimension measures the proportion of the user's unique requested tags present in the company data. Empty optional dimensions are excluded from the denominator. The final score is normalized to 0–100 and is **not a probability of being hired**. A score of 100 may reflect a small number of supplied preferences; the response includes the breakdown so this is inspectable. Zero-score companies are omitted. Ties use the company ID for deterministic ordering.

Query filters are strict: a location or sector query excludes nonmatching companies, even when they otherwise score well. Role relevance describes functional fit; it does not claim the company has a current vacancy. Profile preferences contribute to ranking; use query filters when a preference is mandatory.

Template drafts interpolate the user's headline, a skill-relevant project (or overlapping skills), and the company's description without adding model-generated claims. `generator: "template"` is explicit. AI drafts use the local generation flow above. Evidence records generation provenance; after manual edits it is not validation of the edited text. Editing text resets the draft to `draft` unless a status is supplied explicitly. Saved drafts are snapshots and do not change when the profile changes.

Production browsing and drafting use `src/catalog.ts`, containing sourced real companies with `isDemo: false`. `src/fixtures.ts` contains fictional companies used only through explicit test injection. Run `npm.cmd run research:check` to refresh the portable JSON catalog and syntax/MX evidence report in `research/`. All contacts retain `mailboxStatus: not_checked`; DNS routing is not individual mailbox verification. The contact schema separates `unknown`, `inferred`, and `published` email provenance from deliverability. Nothing is labelled as a verified mailbox.

## Before public deployment

This build defaults to local use. Add real account/session recovery and abuse controls appropriate to a public deployment, decide retention, and use HTTPS. Rate limits currently use per-process memory and client IP, not a shared production store. Body sizes and list lengths are capped. Authorization headers are redacted; request bodies and generated tokens are not logged by the application.

SQLite needs a persistent disk and this synchronous store is intended for a small single-process prototype. Use a managed PostgreSQL database and shared rate-limit storage for multiple instances. Keep database files and secrets out of the repository. The OpenAPI docs currently provide request schemas; response schemas and a generated frontend API client can follow when the interfaces settle.

## Next milestones

1. Replace the temporary public preview with durable hosting when an authenticated destination is available.
2. Extend the sourced company pool and resolve currently unknown founder contacts.
3. Measure mailbox verification separately from published evidence and DNS checks.
4. Evaluate AI drafts on real sourced examples and improve quality or model size based on results.
5. Improve resume extraction with layout-aware parsing and optional OCR after the core product works.

## Cinematic landing design

The landing hero now adapts the supplied video reference's rounded landscape frame, smoky sepia palette, centred serif headline, coral light, and product reveal. The concept and copy belong to Startup Outreach: a message signal represents finding a relevant team. The reference's rocket, designer frame, brand, and claims are not reproduced. The generated landscape is an original static image; A passive scroll listener starts a short, damped animation-frame update that settles and stops when the scroll position is reached. CSS variables drive a pinned two-scene sequence: landscape parallax, headline fade/blur, a luminous signal trail, and the rising coral disk/product reveal. There is no floating envelope or looping background zoom. Reduced-motion preferences use a normal stacked layout, and invisible scenes are inert so their controls cannot receive focus. A Reduce motion control disables decorative parallax and smoothing; system reduced-motion preferences use a normal stacked layout.

Asset: `web/public/images/outreach-valley-v1.png`. Generated with the built-in image-generation tool in generation mode (opaque background, no reference image). No paid API key is required by the application. Exact asset prompt:

> Use case: photorealistic-natural. Asset type: original cinematic website hero background, wide landscape 16:9. Create an atmospheric dark mountain valley beneath immense sculptural storm clouds, with layered distant ridgelines opening in the middle. Muted warm sepia, smoked bronze, charcoal brown, soft coral ember light grazing the lowest clouds and valley floor. A calm unobstructed middle-lower area for white serif website text. High-end photographic film still, tactile cloud detail, subtle grain, natural landscape, low contrast behind the intended text area, luminous edges on clouds. The sky is expansive with the most sculptural clouds on the upper right; dark ridges frame the bottom corners. This is an original background for a career outreach product, an idea of finding a path through uncertainty. No people, buildings, logos, text, typography, interface elements, spacecraft, rockets, or central beam. The thin signal light and interface will be built separately in CSS. Full-bleed composition, no border, no frame, no watermark.





## Footer artwork

The footer layout follows the user-supplied Collect UI reference (https://collectui.com/designs/footer-ui-design-inspiration/89d4623a-3534-4497-9329-0766408d1393). The attached image was edited with the built-in image-generation tool in edit mode to remove the reference branding and navigation and adapt its colours. Text and functional links are rendered in HTML, not baked into the image. No social, legal, or contact destinations were invented.

Saved asset: `web/public/images/outreach-footer-v1.png`.

Exact edit prompt:

> Use case: style-transfer. Asset type: full-width website footer background image, landscape 16:9. Input image is an edit target: the supplied red Solmara footer design. Remove ALL text, ALL typography, brand logo, social icons, navigation labels, divider lines, designer credit and copyright from the image. Preserve the cinematic scene composition: calm sea and distant low horizon, a small pale moon in the upper-left, tall weathered classical stone columns and a projecting rocky architectural platform on the far right, a tiny solitary dark figure standing on the platform. Recolour the bright red sky and sea to sophisticated muted smoked bronze, dark warm umber and dusty coral near the low horizon, matching a warm charcoal and ivory career-outreach website. Stone architecture stays charcoal-black with restrained bronze edge highlights. Sky behind the left 65 percent must be quiet and dark enough for readable ivory HTML text, with subtle natural texture rather than bright areas. Keep the architectural scene predominantly within the rightmost 30 percent and the sea low in the frame. Moon softly luminous ivory, not bright yellow. Premium atmospheric editorial art direction, subtle film grain, matte light, no neon. Background artwork only, no letters, words, logos, watermark, borders, or interface. Preserve original aspect ratio approximately.

## Workspace visual theme

`web/src/workspace.css` scopes the warm charcoal, bronze, and ivory palette to `.app-shell`, including forms, upload controls, notices, dropdowns, matches, and draft editors. The landing page remains visually independent. Shared navigation icons live in `components/ui.tsx`. The profile's basics indicator counts non-empty name, background, and at least one skill; it describes form completion, not saved state or validation of every field. Manual entry, counter updates, navigation, and mobile overflow were checked in the browser. No test profile was saved during the theme pass.

## Product showcase composition

The cinematic reveal now uses `web/src/components/ProductShowcase.tsx` and `web/src/showcase.css`. Its browser chrome, selected match, candidate context, and draft preview are illustrative HTML, with explicit fictional-data and no-sending labels. The disk rises into view, holds behind the product between the arrival and exit phases, then fully clears the top near the end of the pinned sequence. The workspace section link targets the showcase hold at 72% progress. Height fitting keeps the entire preview and its real workspace CTA inside the frame. Desktop/mobile fit, CTA navigation, and the disk's final exit were verified in the browser.


## Submission links and final verification

- [Product preview](https://kenneth-newsletter-fitness-recommendations.trycloudflare.com) � temporary Cloudflare tunnel. Keep the computer, app, model and tunnel running.
- [Assignment Google Doc](https://docs.google.com/document/d/1LUmD5SdbpM2maIzYY40wjRDOz6gaxEajnNMEp0tX2ow/edit) � all nine required headings, anyone with the link can view. Public access was checked without authentication.

See [deployment instructions](DEPLOYMENT.md). `npm.cmd run share` starts a new temporary URL; it does not preserve the URL above. The Google Doc has not been submitted through Tally.

The full 38-test suite passed, including upload/storage and browser-security regression tests. A separate `npm.cmd run verify:product` check used the actual local model, sourced company records and an in-memory fictional candidate to verify drafting, edits, review, saving and isolation. Its evidence is in `submission/verification.json`. No emails were sent. The complete Google Doc backup is `submission/google-doc-export.txt`; a longer local drafting version is `submission/assignment-document.txt`. Four addresses have published evidence and working domain routing; individual mailbox deliverability is unverified.


## Resource safeguards

Resume body acquisition has a 20-second absolute deadline and a 5-second idle deadline, separate from the parser's 15-second deadline. Timed-out uploads receive HTTP 408 and close their incomplete connection; concurrency slots are released. Normal HTTP requests also have a 60-second request deadline and a 120-second connection timeout.

Each workspace is limited to 100 saved drafts (including archived drafts) and 2 MiB of combined UTF-8 JSON profile/draft storage. Creation checks the draft limit before inference and rechecks it at persistence; edits replace their previous byte allocation. Count-limit failures return 409 and storage-limit failures return 413. The draft editor has an explicit two-step permanent-delete action to free storage.

Expired workspaces and their profiles/drafts are purged at startup and every minute while running; timers are stopped on shutdown. Session expiry is still enforced on every authenticated request. Focused regression tests cover both upload deadlines, slot recovery, count/byte limits, owner isolation, and scheduled deletion without restart.


## Patched runtimes and browser security

On Windows run `npm.cmd run security:setup` once. It downloads official Node 22.23.5 and Cloudflared 2026.12.0 artifacts, checks pinned SHA-256 values, and places them under ignored `.runtime/`. The npm app, test, build and development scripts launch the project-local Node runtime; the system Node installation is unchanged. The share script uses the verified project-local Cloudflared. Docker also pins Node 22.23.5. Linux hosts must supply a supported patched runtime.

`@fastify/rate-limit` is upgraded to a version containing the IPv6 normalization fix. Valid workspace tokens select workspace-specific buckets, while anonymous requests use normalized client IPs with a /64 IPv6 mask. The server trusts forwarded headers only from a single local proxy hop (127.0.0.1 or ::1), enabled by `TRUST_LOCAL_PROXY=true`; it never blindly trusts arbitrary forwarding headers. Remote/container proxies require an explicit deployment-specific trust configuration, not `trustProxy: true`.

Browser sessions use `/v1/browser-session`. Responses contain a CSRF token and expiry, never the authentication secret. The credential is host-only and HttpOnly; HTTPS uses a Secure `__Host-outreach_session` cookie, and local HTTP development uses `outreach_session`. CSRF tokens remain in memory, not localStorage. Cookie-authenticated POST/PUT/PATCH/DELETE requests require `x-csrf-token` and pass origin checks. The old `/v1/sessions` bearer workflow remains available for CLI/API clients. Cookie session deletion clears the browser cookie.

The app sends a Content Security Policy that allows same-origin executable scripts, forbids inline executable scripts/eval and framing, and restricts connections to the same origin. Inline styles remain allowed for the existing React/CSS-variable animation. HTTPS responses include HSTS, and camera, microphone and geolocation permissions are disabled. CSP and cookie behavior are verified separately from normal API checks.
