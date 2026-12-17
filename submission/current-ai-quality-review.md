# Extractive-v2 quality review

Reviewed 17 December 2026. GPT-OSS-20B through Groq Free, strict AI-only mode, five fictional positive candidates and one weak-fit negative control. Project tags were empty; the support candidate had no project. No emails sent. Full inputs, outputs and retained failures: [backend-ai-evaluation.json](backend-ai-evaluation.json). Earlier baseline: [backend-ai-evaluation-v1.json](backend-ai-evaluation-v1.json).

Five positive cases eventually generated without fallback; the negative case was rejected before inference. Accepted generation took 942–1,475 ms, excluding quota waits. The infrastructure case initially failed validation; a retry after clarifying the exact project-summary quote field passed. Its failure remains in the artifact. Quota waits are recorded; no ledger entries were removed or limits increased. This is a small quality sample, not a first-attempt reliability benchmark. Per-output generation time excludes the outer quota wait.

| Background / target | Evidence and relevance assessment | Writing assessment |
| --- | --- | --- |
| React frontend → Appsmith | Retains the untagged form-builder evidence. | Proposes a dummy-data form-flow demo with keyboard navigation, validation and a usability review. |
| Go/OpenTelemetry → SigNoz | Retains the instrumented service and latency dashboard. | Proposes comparing traces for successful and slow/failed demo requests. |
| Python speech evaluation → Sarvam AI | Retains the Hindi audio evaluation project. | Proposes a reproducible public-audio transcription notebook with error examples and a scoring method. |
| Volunteer operations → Rocketlane | Retains the spreadsheet onboarding tracker; no invented engineering credentials. | Proposes a task-and-owner checklist and a missed-handoff test. |
| Customer support, no project → Chatwoot | Uses the supplied support/learning headline; no invented project. | Proposes reviewing a fictional conversation and writing an agent handoff checklist. |
| Figma posters → SigNoz (negative control) | Returns AI_INSUFFICIENT_EVIDENCE before inference. | Automatic mode also stops; explicit labelled template mode remains available. |

The UI previews the proposed task before generation. Selected unrelated projects cannot borrow relevance from other projects or profile skills. A browser check used a profile that still ranked SigNoz through unrelated general skills: the selected poster project correctly disabled AI/automatic drafting and explained the next step. Choosing Template only restored the button.

I found no invented past employers, metrics, projects, relationships or open jobs in the five accepted outputs. User-entered facts can be false and later edits are unvalidated. Founder context is mostly company-level rather than specific to the individual's professional work.

Company excerpts now appear once. Groq selects exact excerpts; reviewed server rules supply concrete, hypothetical tasks. Rules and shared technology mentions remain relevance heuristics, not semantic proof; they can miss useful connections. Technology-only suggestions are broader than the domain rules, and stylistic variety remains limited. Human review is required. Contact checks separately retain five syntax/MX passes, three historical contacts needing reconfirmation and zero verified individual mailboxes.
