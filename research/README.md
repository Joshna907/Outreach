# Research sample and contact evidence

Reviewed additions on **17 December 2026 (IST)**; the original four company research records retain their 7 December review dates. The latest syntax/DNS check timestamp is in [email-checks.json](email-checks.json).

The sample now contains **10 companies, 12 selected founders and 5 published professional addresses**. It spans fintech, commerce, developer tools, AI, customer support and B2B SaaS. Bengaluru, Chennai and distributed Indian teams are represented. Global companies with Indian operations are not labelled as exclusively India-headquartered; company notes explain the geographic evidence. This remains a curated sample, not a complete directory or jobs feed.

| Added company | Why a candidate might investigate it | Selected founder / contact outcome |
| --- | --- | --- |
| SigNoz | Public observability code; instrumentation and reliability projects | Pranay Prateek; company-published address retained, individual mailbox unverified |
| Appsmith | Internal apps, dashboards and API integrations | Abhishek Nayak; no supported address retained |
| ToolJet | Application builders, integrations and AI workflows | Navaneeth Padanna Kalathil; no supported founder address retained |
| Chatwoot | Support conversations, inboxes and collaboration | Pranav Raj; no supported address retained |
| Sarvam AI | Indian-language speech, translation and developer interfaces | Pratyush Kumar; no supported address retained |
| Rocketlane | Customer onboarding and delivery workflows | Srikrishnan Ganesan; no supported address retained |

Each catalog record includes a selection reason, dated source notes, identity/product/technical sources and limits on what its skill tags establish. Public repository topics and SDK languages do not prove a company's entire internal stack or an open role. The canonical data is in `src/catalog.ts` and `src/catalog-expansion.ts`; [startups.json](startups.json) is the portable export.

The original four addresses retain their publication caveats: Shashank Kumar's founder-owned website, a historical named WHOIS contact for Harshil Mathur, and a May 2025 third-party letter for Aadit Palicha and Kaivalya Vohra. New SigNoz evidence is an explicit professional contact beside Pranay's name on its [company-owned About page](https://signoz.io/about-us/). The second founder's visible contact text and link disagree; it was excluded. A conference presentation endpoint was unavailable, so no speculative second SigNoz contact was added. Plane was screened but excluded from this pass because India/location corroboration was incomplete.

No guessed pattern, support address, masked broker record, inaccessible document or vendor 'verified' badge is counted as a confirmed founder address. No paid lookups, signups, scraping jobs, SMTP probing or founder emails were used.

Run `npm.cmd run research:check` to refresh syntax and DNS MX evidence, with DNS-over-HTTPS fallback and per-domain caching. The latest run found five syntax passes and mail-routing records for all five addresses across three distinct domains. **Zero individual mailboxes are verified.** Domain routing does not establish mailbox existence, ownership, catch-all behavior or inbox placement. Lookup failures remain failures rather than invalid-address verdicts.

The report now records run start/end, automated wall time, actual distinct-domain lookups, reused address checks, and zero SMTP probes/emails/paid verification calls. Read its `effort` object for the latest measured runtime. That measures syntax/DNS runtime including network waits, **not discovery or human effort**. Each record separately leaves ownership unverified and catch-all status unknown, with a reason for the missing mailbox check. A published source is evidence of an address's attribution at publication time; it does not establish present ownership. A missing MX is inconclusive because SMTP can fall back to A/AAAA records; an explicit null MX declares no mail service ([RFC 7505](https://www.rfc-editor.org/info/rfc7505/)).

[research-session.json](research-session.json) records timed source-lookup batches, inspected URLs, exclusions and scope. These timings measure the recorded automated lookup requests only. They exclude exploratory searches before instrumentation, reading/decision time and implementation. They are **not** measured human minutes per founder and must not be extrapolated as discovery throughput. This limitation is deliberate: inventing a manual-effort benchmark would weaken the submission.

Paid discovery/verification API charges for this sample were $0; existing hardware, internet, electricity and coding-tool subscriptions are excluded. For 1,000 researched founders, the earlier 5–10 minute assumption means about 83–167 human hours or ₹16,700–₹33,300 at an assumed ₹200/hour. This is a planning scenario, not measured yield or the cost of delivering 1,000 verified mailboxes. Discovery yield, researcher time and permitted verifier coverage still need a larger measured experiment. An HTTPS verification service within a permitted free allowance is a possible extension; it has not been represented as implemented.
