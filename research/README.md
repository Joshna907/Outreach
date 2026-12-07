# Indian startup research sample

Researched on **7 December 2026**. This document supports the assignment's Data sourcing and Email-finding method sections. The application uses `src/catalog.ts`; `research/startups.json` is its portable export. This is a curated research sample, not a complete founder directory or a live jobs feed.

## Data sourcing

I started with four companies from the candidate's shortlist: FamApp, Juspay, Razorpay and Zepto. The selection favours consumer payments, developer-facing APIs, open-source infrastructure and operational backend problems. Three of four companies are in fintech; this is a deliberate small sample with selection bias, not a representative database of Indian startups. Company-specific selection reasons appear in the workspace and dataset. These are suggested reasons to review, rather than claims about the candidate's personal history.

| Company | Product and identity evidence | Technical evidence and selection rationale |
| --- | --- | --- |
| FamApp, formerly FamPay | [Official product site](https://www.famapp.in/), [team page](https://www.famapp.in/about/), [YC profile](https://www.ycombinator.com/companies/fampay) | Consumer UPI/card payments and reliability problems. A [public SRE listing](https://www.ycombinator.com/companies/fampay/jobs/N4ojybAAB-india-fampay-site-reliability-engineer) provides technical context. |
| Juspay | [Official about page](https://juspay.io/about), [Accel founder profile](https://www.accel.com/companies/juspay) | Payment orchestration and inspectable [Hyperswitch source code](https://github.com/juspay/hyperswitch) offer concrete opportunities for proof of work. |
| Razorpay | [Official product site](https://razorpay.com/), [leadership page](https://razorpay.com/newsroom/leadership-team/), [YC profile](https://www.ycombinator.com/companies/razorpay) | Payment APIs and the official [Node.js SDK](https://github.com/razorpay/razorpay-node) fit backend integration work. SDK language is not a claim about the entire internal stack. |
| Zepto | [YC profile](https://www.ycombinator.com/companies/zepto), [official governance](https://investors.zepto.com/governance), [official prospectus](https://investors.zepto.com/documents/Zepto%20Limited%20-%20UDRHP-I.pdf) | Inventory, fulfilment and backend reliability add a commerce domain. A [historical backend listing](https://www.ycombinator.com/companies/zepto/jobs/FCXWGTD-founding-senior-backend-engineer) supplies technical tags. |

Each record contains source URLs, review date, product description, city, technical tags, selection rationale and selected founder contacts. Functional role tags describe possible relevance, not open vacancies. FamApp and Zepto role listings contain older context; current hiring and stack were not revalidated. Zepto's Bengaluru location refers to its corporate office; its registered office is in Mumbai.

The founder list is selective. In particular, Kush Taneja's YC bio says he stepped down from day-to-day FamApp operations, so Sambhav Jain is selected for this sample. Juspay's primary investor profile identifies Vimal Kumar and Sheetal Lalwani; the sample selects Vimal and does not imply he is the only founder.

Public pages and repositories were reviewed through ordinary browsing and search. No LinkedIn scraping, bulk crawling, login bypass, purchased data, or private contact databases were used. Search snippets were treated as leads; retained address evidence was opened and inspected, including the Zepto PDF text.

## Email-finding method

The implemented process is: confirm the person and company, search official/personal contact pages, inspect attributable public professional sources, retain a source link and evidence note, check syntax, then query DNS MX records. The last two steps are reproducible with:

```powershell
npm.cmd run research:check
```

The command refreshes `research/startups.json` and `research/email-checks.json`. It does not modify profiles or drafts, open SMTP connections, or send messages. DNS requests are cached per domain for the run. Direct DNS was refused in this environment, so the successful run used Google's public DNS-over-HTTPS endpoint, without an API key.

| Selected founder | Result | Source strength / limitation |
| --- | --- | --- |
| Sambhav Jain, FamApp | No supported address retained | Reviewed official pages, YC and name/domain searches. A support inbox is not a founder inbox. |
| Vimal Kumar, Juspay | No supported address retained | Reviewed company pages, founder profiles and name/domain searches. Private-looking employee offer documents were excluded. |
| Shashank Kumar, Razorpay | `shashank@razorpay.com` | [Self-published personal website](https://shashankkr.com/), identifying him as Razorpay founder and MD. Strongest address evidence in this sample. |
| Harshil Mathur, Razorpay | `harshil@razorpay.com` | [Named WHOIS administrative/technical contact](https://who.is/whois/razorpay.com), record last fetched 6 Nov 2026. Historical domain-contact evidence; may be stale. |
| Aadit Palicha, Zepto | `aadit@zeptonow.com` | Page 4 of a [May 2025 public third-party letter](https://www.medianama.com/wp-content/uploads/2025/05/300-Q-Commerce-Menace.pdf#page=4). Not founder-confirmed; may be stale. |
| Kaivalya Vohra, Zepto | `kaivalya@zeptonow.com` | Same public letter. The older domain may differ from current contact preferences. |

The letter is used only as address-publication evidence; its allegations are not adopted or used in personalisation. No unrelated personal details from source documents are retained.

The successful check found **4 published addresses among 6 selected founders**, **4 syntax passes**, and **MX records on both distinct address domains**. **0 mailboxes are verified.** The exact timestamp, resolver URLs and MX answers are in `email-checks.json`. This is a small, nonrandom sample; 4/6 is not a forecast of discovery performance at scale.

### Going beyond public contact pages

For unresolved people, the next stage would inspect founder-owned GitHub profiles and public commit author addresses, conference biographies and interviews, then establish a company email pattern from multiple independent public business contacts. Only after confirming the domain and pattern would it generate a short candidate list such as first-name or first.last. Every candidate would remain `inferred` until attributable evidence was found. This candidate-generation stage has not been implemented or counted as a successful discovery.

Examples of searches used during this sample include exact founder name plus company plus “email”, exact domain restrictions, and exact candidate-address searches. Different third-party directory variants were not treated as confirmation. I did not turn a guessed address or a generic support address into a published founder contact.

### What verification can and cannot establish

Syntax checks rule out malformed input. MX establishes that a domain advertises mail routing; it does **not** establish the individual mailbox exists, belongs to the founder, accepts delivery, or will reach an inbox. A missing MX alone is also not a definitive invalid-mailbox verdict because SMTP can use address-record fallback. Lookup failures are reported as failures, not invalid addresses.

A future verification worker could use a permitted verifier or controlled SMTP checks without message delivery, with conservative concurrency, domain caching and separate catch-all/unknown results. SMTP acceptance can be misleading because of catch-all domains, greylisting and anti-enumeration. An actual “works” claim requires more than this DNS experiment. This assignment includes no SMTP verification and no emails to founders.

## Cost per 1,000 founders

| Item | This sample | 1,000-founder planning scenario |
| --- | --- | --- |
| Paid discovery APIs / purchased contacts | $0 | $0 for the same manual/public-source approach; completeness is not guaranteed. |
| Syntax and MX checks | $0 paid API charges on the existing machine | $0 paid API charges assuming existing equipment/network and public resolver permitted usage. Cache domains, throttle requests and respect service limits. |
| Human research | Not metered | Assuming 5–10 minutes per founder: about 83–167 hours. At an illustrative ₹200/hour: roughly ₹16,700–₹33,300. These are assumptions, not measured throughput or a vendor quote. |
| Mailbox verification | Not performed | No verified-mailbox cost is established. A paid verifier needs an actual quote and coverage evaluation; a self-hosted verifier still has compute/network and maintenance costs. |

For budgeting, distinguish **1,000 founders researched** from **1,000 verified addresses delivered**. The latter cannot be promised from this sample. No claim of a fully verified list for $0 is made. Existing laptop, internet and electricity are excluded from the $0 API figure. No API keys are used or stored.

## Integration and limitations

The production API now defaults to these four companies for browsing, ranking and draft creation. The old fictional fixtures remain injected into regression tests. The workspace displays source links, review dates, selection rationale, technical evidence caveats and individual address notes. Email provenance is also included in draft warnings. Unknown addresses remain null; users can still prepare a draft. The landing-page product illustrations remain explicitly fictional.

The dataset is a versioned code catalog rather than an ingestion service. JSON exports make it portable. It needs broader company coverage, scheduled source refresh, better evidence granularity per skill, unresolved-contact research, and a real mailbox-verification experiment before claiming discovery at scale. Founders at large companies may also be less suitable recipients than engineering managers; those contacts are outside this assignment's founder sample.
