# Submission improvements, in priority order

## Finish before sharing

1. Deploy the normal Dockerfile to Render free with a server-only Free-plan GROQ_API_KEY, then test consent-gated GPT-OSS inference. Generate a real AI-only draft, edit it, and reopen it. A local build is not deployment evidence.
2. Use the fictional sample profile for a 2–3 minute walkthrough: save profile → explain a match score → inspect one founder's email source → check backend AI readiness → generate → inspect input evidence → edit and save. Never send an email to a real founder.
3. Update the separate Google Doc from `assignment-document.txt`. Confirm every first-person statement and research date. Open the document in a signed-out window to confirm link access. The old document and preview URL recorded in `links.json` need updating.
4. Validate the deadline with the hiring team before submitting: the supplied brief says Monday, 7 December, 6 PM IST, while this revision is being prepared on 16 December 2026. Do not silently assume an extension.

## Highest-value product work next

| Priority | Change | Why it improves the submission | Evidence to show |
| --- | --- | --- | --- |
| 1 | Expand to 12–20 carefully chosen Indian startups across AI, developer tools, SaaS and consumer products | Four mostly established companies demonstrate plumbing, but give weak coverage of the teams a founding engineer candidate would join | Source URL, review date, founder identity and specific personal selection reason for every company |
| 2 | Improve email discovery on a measured sample | The assignment explicitly asks for a working method, not just a database | A transparent table of founders researched, addresses found, source strength, syntax/MX outcomes and unknown mailboxes |
| 3 | Record AI success and failure cases | Shows that AI is real, and exposes the small model's limits | At least five fictional candidate/company cases; generation time, accepted/rejected output, unsupported claims found in review |
| 4 | Support a contribution brief before generation | Lets the user choose a truthful project and explain the work they want to do | The same candidate gets different drafts when choosing different genuine projects |
| 5 | Introduce source freshness and field-level evidence | Company identity, jobs and email addresses change | Dates per claim; old role listings never presented as current vacancies |
| 6 | Add multi-device accounts and durable storage after the experiment | Anonymous cookie workspaces are appropriate for a prototype but are fragile for returning users | Restore a workspace after changing devices; test retention and deletion |

## Claims to keep precise

- AI assists with one proposed contribution angle; the app assembles factual text from reviewed inputs. It does not autonomously research companies or prove factual accuracy.
- Matching is weighted overlap. Calling it semantic AI matching would be inaccurate.
- Published email + valid syntax + MX records does not mean a verified founder mailbox. Current verified-mailbox count: zero.
- Free inference means no per-request model API charge. Downloads, device memory, electricity, hosting and researcher time still cost resources.

## Walkthrough talking points

Explain why the AI task is narrow: let the model propose a connection while application code preserves sourced company and candidate statements. Demonstrate a rejected fabricated number, and explain why passing the automated checks still requires human review.

Explain the 1,000-founder cost model using researcher hours, domain deduplication and unknown outcomes. Separate the cost of researching 1,000 people from the cost of obtaining 1,000 deliverable addresses. Do not extrapolate the current 4/6 discovery result into a coverage promise.

For scale, propose asynchronous research jobs, cached domain checks, per-domain rate limits, dated evidence records, refresh queues, provider-independent model workers and a small quality evaluation set before introducing autonomous outreach.
