# Product audit — 16 December 2026

## Assessment

The strongest part is the working, reviewable draft workflow and its basic security boundaries. The weakest part is the evidence pipeline that makes founder outreach useful: selecting relevant companies, finding current professional contacts, and explaining exactly what the contact checks establish. The landing page currently creates a more mature impression than the underlying catalog and discovery process support.

I would not submit the current public link yet. Its AI status still returned `provider: llama.cpp`, `available: false`, `reason: disabled` during this audit. The current local Groq implementation and the deployed app are different versions.

## Scope and evidence

Storage follow-up: the local code now supports external Turso libSQL storage, refuses local-only startup on Render, and includes migration plus restart/isolation tests. The hosted persistence finding remains pending activation and a real Turso/Render restart check; database credentials were not yet configured when this follow-up was written. See [deployment setup](../DEPLOYMENT.md#durable-storage-on-render-free). The findings below record the original audit state.

Matching follow-up: roles and locations now use any-option satisfaction, while skills and interests retain proportional coverage. The API exposes the scoring mode and fraction; the detail UI uses those values for its bars and labels. Regression tests cover the original penalties, aliases, mismatches, empty dimensions and strict filters. This correction is local until deployed; the original findings below are historical evidence.

17 December follow-up: the nine-section write-up and existing Google Doc were rewritten for Groq-only inference, Turso storage and the corrected matching rules. Drive confirmed saving, its exported text matches the local write-up after Markdown normalization, and sharing shows Anyone with the link: Viewer. Shared rolling inference request/token budgets and provider cooldowns now use the database, with bounded retries and explicit quota feedback. All 64 tests, type checks and production build passed. A metadata-only live Turso reservation survived client replacement. A new real-model check stopped at Groq readiness: the current local key is a placeholder and returns HTTP 401. No claim is made that these local code changes are deployed or that the placeholder credential works.

- Read the catalog, ranking, resume parsing, AI generation/validation, storage, authentication, quotas, upload limits, frontend flows, deployment files and submission material.
- Inspected the current local landing page and workspace at desktop size and a 390 × 844 CSS-pixel phone viewport. Reset the viewport after testing. This is responsive inspection, not testing on a physical phone.
- Compared Mapped's public background → ranked people → personal draft workflow. No signup or payment; a separate product video was not independently reviewed.
- Read current primary documentation from Render, Groq, Hunter and W3C.
- Ran controlled local probes with fake inference responses and in-memory storage. They made no external model requests and sent no emails. Reproduction results are in [audit-probes.json](audit-probes.json).
- Checked the public AI status and one anonymous browser-session request. Browser-session creation returned 201 and issued a cookie. That does not prove every proxy/cookie behavior or the private workflow works in production.
- Existing verification includes 44 passing tests and real Groq examples. Passing those tests does not establish complete product behavior, semantic accuracy, accessibility or public deployment readiness.

## Prioritised findings

Latest verification update: the Groq credential was restored and one real extractive-protocol workflow passed on 17 December 2026, without fallback, at 844 ms generation. Edit/save/reopen and workspace isolation checks passed; see `verification.json`. Earlier placeholder-key blockers below are historical. The public Render endpoints were checked separately and still reported the older AI-disabled build; production deployment remains pending.

Grounding/projects/research follow-up: the local generation protocol now permits only exact evidence excerpts and a bounded future-experiment action, with historical prose assembled on the server. The original Stripe injection and 53 further forged/altered outputs are rejected. Users can choose and preview an untagged saved project; the API checks its profile version and stores selected-project provenance. Ranking includes project tags and explicit technology mentions. The catalog now contains ten companies, twelve selected founders and five published addresses; refreshed syntax/MX outcomes and timed lookup scope are recorded under `research/`. Individual mailbox verification remains zero. The nine-section Google Doc was updated and its exported text matches the local write-up. All 69 tests, type checks and production build passed; a subsequent negation-context correction also passed all 16 targeted AI/project tests. These changes are not deployed, and the current placeholder Groq key blocks a new real-model quality check. See [verification evidence](grounding-project-verification.json).

| Priority | Area | Finding | Completion criterion |
| --- | --- | --- | --- |
| P0 | Deployment | Public product still runs the old AI-disabled configuration | Public AI status reports Groq; an incognito profile → AI-only generation → save/reopen flow succeeds |
| P0 | Storage | SQLite is on Render's ephemeral filesystem | Use durable external storage, or explicitly treat it as a disposable demo and provide export/recovery; never imply saved data survives a restart |
| P0 | Submission | Doc/metadata still contain retired implementation claims | Rewrite the nine required sections around Groq-only behavior; verify the actual shared Google Doc and product links |
| P1 | Research | Only four companies, six selected founders, two sectors, one catalog location | Curate roughly 10–15 genuinely desirable teams across several sectors and locations; retain source dates, selection rationale and unknown outcomes |
| P1 | Discovery | Contact discovery is manual; the script checks already-known addresses | Demonstrate a repeatable, permitted research process on a measured sample; record founder identity, sources, time spent and yield |
| P1 | Verification | Four published addresses, zero verified individual mailboxes | Show a verification report that separates syntax, DNS, evidence strength, mailbox result and unknown/catch-all; avoid calling MX a mailbox verification |
| P1 | Matching | Alternative roles/locations lower scores | Treat acceptable alternatives as OR choices; document and test score semantics |
| P1 | Matching | Projects do not affect startup ranking | Use evidence from projects in ranking, or explicitly explain that ranking is tag-only; test a project-led profile |
| P1 | AI retrieval | A project without skill tags is omitted from the AI input | Show the selected project before drafting and let the user choose it; support a useful project summary even when tags are empty |
| P1 | AI accuracy | Unsupported employment claims can pass the checks | Constrain historical statements to reviewed facts, separate future proposals, add adversarial evaluation and retain human review |
| P1 | AI validation | A short name can trigger a false rejection | Match actual names as entities/words rather than arbitrary substrings; test names such as Li |
| P1 | Quotas | No application-wide admission budget for the shared Groq account | Add global request/token/day limits, bounded retry/backoff and clear quota-exhausted feedback |
| P1 | Resume flow | Upload extracts only name/skills; projects/headline still manual | Extract project/background suggestions with source excerpts and explicit review, or clearly promise name/skill extraction only |
| P1 | Mobile | The first profile input is almost two screens down | Collapse the AI banner and show a useful onboarding action/field within the first viewport |
| P1 | Data control | No obvious full-workspace delete/export/recovery UI | Add export and a clear delete-workspace action; disclose cookie/session expiry and lack of cross-device recovery |
| P1 | Resource limits | Two PDF workers each allow 256 MiB V8 heaps on a 512 MB host | Measure the full process tree under a container memory cap; reduce parser concurrency/heap if needed |
| P2 | Founder relevance | Companies are scored; founder-specific fit is not ranked | Add sourced professional context and a reason for choosing a particular person, without inventing shared connections |
| P2 | Writing controls | Fixed phrasing and no in-editor regeneration/alternative project selection | Add concise/direct rewrites, alternate subjects and project selection while preserving the same evidence |
| P2 | Duplicate drafts | Repeated create/retry actions can create another draft and consume quota | Add idempotency for a generation intent and warn when a draft already exists for that founder |
| P2 | Draft browsing | Status filters apply only to already-loaded pages | Filter and count on the server, or clearly describe the limited scope |
| P2 | Latency | Workspace bootstrap waits for external AI status | Load the profile/catalog/drafts independently; update the AI badge in the background |
| P2 | Operations | No measured quota/latency/invalid-output dashboard or deployed-version marker | Record privacy-preserving counts, error reasons, latency and build version |
| P2 | Accessibility | Basic affordances exist; a complete audit is unperformed | Check keyboard journeys, screen-reader announcements, focus visibility, gradients/contrast, zoom and small-screen reflow |

## Reproduced logic problems

### Alternative preferences are penalised

`src/matching.ts` divides matched values by every supplied value in each dimension. On a controlled perfect-match fixture:

| Input change | Score |
| --- | --- |
| Bengaluru only | 100 |
| Bengaluru or Remote | 95 |
| Backend Engineer only | 100 |
| Backend Engineer or another acceptable role | 93 |

These preferences represent acceptable alternatives, so greater flexibility should not itself reduce fit. Skills may need a different interpretation from locations or roles; a single fraction is not appropriate for every dimension.

The scoring function never reads projects. A controlled profile with a relevant Node.js project but a non-overlapping top-level skill list returned no ranked company when its other preferences were empty. The UI should help reconcile extracted skills/projects rather than make relevance depend on duplicated tags.

### Project tags silently determine whether AI sees the project

`factsFor` only retains projects whose skill tags overlap company skill tags. The project-skill field is optional in the UI. A useful project summary with an empty tag list therefore disappears from the model input. The local probe confirmed that the Task Queue project was omitted when its tags were empty.

A small candidate-controlled contribution brief would improve both UX and truthfulness: select a real project, inspect the company fact, choose an outreach goal, then generate.

### The AI checks do not establish factual grounding

I submitted a fabricated model contribution containing “my leadership at Stripe” alongside the real Task Queue project. It passed the validator. This was an artificial local test of the guardrail, not a claim that Groq produced that sentence in the real examples.

The checks catch some numbers, phrases, names and formatting problems. Lexical overlap with a project/company does not establish that every claim is supported. The next design should keep historical credentials in immutable, reviewed fact slots and let AI propose only future work. A second grounding pass may help screen claims, but cannot replace human review or prove correctness.

The current single-name substring check also rejected an otherwise valid candidate named Li because “reliability” contains those letters. Entity-aware checks and a varied evaluation set are needed.

The real five-case examples show useful contribution ideas. They remain formulaic, and statements such as “I enjoy building…” may infer a preference that the user never supplied. Do not describe those five examples as a general factual-accuracy benchmark.

### Shared quota is not protected by workspace limits

Two controlled workspaces made six draft requests each. All twelve reached the fake model transport and returned 201. No Groq quota was consumed in this probe.

The per-workspace limit and single active generation cap do useful work, but they do not enforce the upstream account's shared minute/day/token budget. A user can create another workspace and continue. On a Free-plan account this risks demo availability, not an assertion of paid spending. Add a global budget and read provider retry/reset information.

## Product and UX critique

The landing page has a coherent, distinctive visual style. The form labels, manual-entry option, sample profile, skip link, source links, evidence panel and explicit template labels are useful. I would preserve these.

The headline is poetic but could state the job more clearly: finding Indian startup founders and drafting introductions from real projects. “A conversation only you could write” overstates what a largely fixed email structure currently does.

The workspace gives too much priority to its AI connection. On the inspected 390 px viewport, the main profile heading began around y=752 and the first name input around y=1,654. This was caused by navigation, the large AI banner, disclosure copy, heading and upload section. There was no horizontal overflow in that inspected view; vertical hierarchy was the problem. Put AI availability in a compact badge, keep detailed limitations in expandable help, and move the task itself upward.

The form is long, and uploading a resume does not remove its hardest work. For a first-time user, show a short path: extract → review a project/background → choose preferences → matches. For a returning user, show a saved-profile summary rather than leading again with PDF upload.

Four large match cards and low-variety filters make the catalog feel smaller. Once the catalog is broader, use compact cards or a list with a clear strongest connection, contact evidence status and one next action. Keep detailed stack caveats and historical source notes accessible without placing all of them in the main reading path.

The reference product ranks people using common connections. Outreach ranks companies by tags and then lists founders. An original startup-focused adaptation is valid, but a person's sourced expertise/role and the reason to contact them are still missing. A founder at an established large company may be less useful for this user's career goal than a founder personally hiring at a small team.

The editor should support choosing the project, shortening the draft and making the ask more direct. A compact default of roughly 70–110 words is a reasonable experiment, not a guaranteed reply-rate optimum. Keep the review step and show which text was quoted versus proposed. No automated sending should be added for this assignment.

## Data sourcing and verification critique

The current code is a curated catalog reader and drafting workflow. It is not an automated founder-email finder. That is an acceptable prototype trade-off only if stated plainly and demonstrated with a repeatable manual process.

One retained address has a strong self-published source; three rely on weaker historical/third-party material. Unknown contacts are correctly left unknown. Expand coverage through permitted founder/company pages and public professional sources, preserving evidence and dates. Do not satisfy a contact-count target by guessing or treating support inboxes as founder contacts.

The exported DNS report is dated 7 December and is not refreshed by the UI. Make freshness obvious and add a reproducible refresh procedure. Syntax and MX checks are valuable but do not establish individual mailbox existence or inbox placement. Hunter's documentation distinguishes MX, SMTP and accept-all outcomes, including blocked/unknown checks.

Render free blocks outbound SMTP ports. A self-hosted SMTP verifier is therefore not an appropriate next step inside this web service. Use a permitted HTTPS verifier within an available free allowance or perform controlled tests on suitable infrastructure, and keep unknown/catch-all results explicit. Do not send founder emails during the assignment.

Measure researcher time and discovery yield on the actual sample. The current 5–10 minutes/founder and ₹200/hour are labelled assumptions, not measured economics. Separate 1,000 founders researched, addresses discovered, and mailboxes verified. AI draft costs and daily quotas are separate from discovery cost.

## Backend, deployment and privacy critique

The app already has meaningful protections: HttpOnly cookies, CSRF/origin checks, workspace isolation, schema validation, output limits, a fixed Groq destination, upload deadlines, storage quotas and no sending endpoint. Forty-four passing tests are useful evidence for these behaviors. A single-instance Fastify/SQLite design is a reasonable prototype choice.

The deployment mismatch is nevertheless a blocker. Local success does not help a reviewer opening the older public app. Verify the actual deployed version, inference status, anonymous session, consent, AI-only result, evidence and reload persistence.

Render free sleeps after idle time and loses local filesystem changes on restart/redeploy/spin-down. A SQLite workspace can therefore vanish while its seven-day cookie is still present. For a reusable product, use durable external storage. For a deliberately disposable demo, disclose the behavior and offer export; do not promise seven-day data durability.

Two PDF parsers may each use up to 256 MiB of V8 heap, before counting the app, native memory and buffers. This does not prove an OOM occurs, but it does not establish safety inside a 512 MB container. A realistic memory-capped upload test remains necessary.

The application only trusts loopback proxies. Verify Render ingress/client-IP behavior before changing that boundary. The public anonymous session test passed during this audit; no production proxy exploit or cookie failure is asserted.

Consent is present, but the user cannot preview the exact outbound facts, and there is no obvious full-workspace delete/export UI. Redaction handles exact name text, emails and URLs, not arbitrary personal details such as phone numbers embedded in prose. Explain the actual data flow and avoid claims of full anonymisation. Groq documents data controls and a Zero Data Retention setting; the account's actual setting was not inspected or changed.

AI status should not delay the whole workspace. The bootstrap currently waits on the external status request along with profile/draft/catalog loading. Separate optional inference readiness from the essential app data.

## Submission and execution plan

The local write-up and metadata still have contradictions: retired model-compute/tunnel wording, a small-model description, and a Qwen reference in the document-update note. The public Google Doc's current contents and anonymous access were not independently reverified. Review every first-person statement and preserve the nine requested headings in order. Confirm whether the past deadline has been extended.

Recommended implementation order:

1. Deploy the tested Groq-only revision, resolve persistence/disposable-demo behavior, and rewrite the submission Doc accurately.
2. Fix OR-preference scoring, project retrieval and short-name validation; add the reproduced cases as regressions.
3. Add global quota admission and improve claim grounding/evaluation.
4. Build a stronger 10–15-company research sample and measured discovery/verification evidence.
5. Reduce mobile onboarding height, extract/review projects from resumes, and add a user-selected contribution brief.
6. Add concise rewrite controls, duplicate-generation protection, export/delete controls and observability.

Do not spend the next sprint on more landing animation, automated founder emailing, paid enrichment, campaign scheduling, a large scraped database or microservices. Those do not resolve the most important demonstrated gaps.

## External references

- [Mapped public workflow](https://mpped.com/): reviewed public workflow and positioning, not a paid account or independent video walkthrough.
- [Render storage documentation](https://render.com/docs/disks): filesystem persistence requirements.
- [Render free-service behavior](https://render.com/docs/free): idle spin-down, ephemeral files, lack of persistent disks, and outbound SMTP restrictions.
- [Groq rate limits](https://console.groq.com/docs/rate-limits): account-wide request/token limits and retry/reset headers; consult actual account limits.
- [Groq data controls](https://console.groq.com/docs/your-data): inference-data handling and Zero Data Retention controls.
- [Hunter verification checks](https://help.hunter.io/en/articles/1935168-what-checks-are-performed-on-an-email-with-the-email-verifier): format, MX, SMTP and accept-all distinctions.
- [W3C WCAG 2.2 additions](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/): accessibility targets to test. No complete WCAG conformance claim was made.

This was an audit. Application behavior was not changed; the new files are the report and local probe evidence. Production load, full accessibility, container memory and live Google Doc checks remain outside the verified scope.
