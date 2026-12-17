# Real-model quality review

For the six-background evaluation of the **current** extractive protocol, see [current-ai-quality-review.md](current-ai-quality-review.md). The remainder of this file records the retired protocol.

> Historical record of the retired free-text protocol. The current extractive protocol selects exact evidence spans and a future-experiment action; this five-case run does not validate it. Current adversarial/API checks are in `tests/grounding-projects.test.ts`. One real-Groq end-to-end check of the extractive protocol passed on 17 December 2026 without fallback (844 ms generation); see `verification.json`. Broader writing-quality evaluation remains pending.

Checked: 2026-12-16T15:02:23.679Z

Model: GPT-OSS-20B through Groq. Five fictional candidate profiles; four researched companies. AI-only mode; no fallback templates and no emails sent.

| Company | Project | Generation time | Connection assessed |
| --- | --- | --- | --- |
| Razorpay | Webhook Replay | 0.69 s | Webhook replay/idempotency → payment workflow reliability. |
| Razorpay | SDK Playground | 0.96 s | Typed API client/playground → inspecting request failures for payment integrations. |
| Zepto | Inventory Simulator | 1.37 s | Inventory reservations/concurrent orders → quick-commerce fulfilment. |
| Juspay | Checkout Sandbox | 0.38 s | Retry states/accessibility → checkout product. |
| FamApp | Budget Notebook | 0.94 s | Spending categorisation/dashboard → consumer wallet transactions. |

All five outputs retained the supplied project text and made different, relevant contribution suggestions. I found no invented historical achievements, quantified results, prior relationships or job openings in these five outputs. The suggested work should still be read as a proposal, not proof of a company roadmap or hiring need.

The voice is deliberately structured and somewhat formulaic; users should edit it into their own voice. Statements such as “I enjoy building…” are model-inferred preferences and should be checked by the sender. Automated lexical connection checks are not semantic verification. Five examples do not establish general accuracy or production reliability.

The full API test passed profile → matches → real AI → edit/review → save/reopen and session isolation. The browser separately passed consent → AI-only draft → edit → save → refresh/reopen. The key was absent from the built browser assets.

The live Render API still returned the old llama.cpp/disabled status during this check. Deploying the current code and enabling the Groq environment configuration remain necessary.
