import type { Startup } from './schemas.js';
import { expandedStartups } from './catalog-expansion.js';

// Manually curated from public sources on 7 December 2026. Not a vacancies feed.
// Skills describe the linked public code/role evidence, not the entire internal stack.
export const researchedStartups: Startup[] = [
  ...expandedStartups,
  {
    id: 'famapp', name: 'FamApp', isDemo: false, researchedAt: '2026-12-07',
    description: 'FamApp, formerly FamPay, offers consumer payments through UPI and cards, including its FamX wallet.',
    sector: 'Fintech', location: 'Bengaluru', website: 'https://www.famapp.in/',
    skills: ['Python', 'Go', 'AWS', 'Linux', 'Kubernetes'],
    interests: ['payments', 'fintech', 'consumer products', 'infrastructure'],
    relevantRoles: ['Backend Engineer', 'Platform Engineer', 'Site Reliability Engineer'],
    selectionReason: 'Consumer payments make reliability and a clear user experience especially important. This is a useful company to explore for backend and infrastructure work.',
    skillEvidenceNote: 'Skills come from a public YC site-reliability role. The listing is historical/undated; neither a current opening nor the current company-wide stack is confirmed.',
    sources: [
      { url: 'https://www.famapp.in/', note: 'Official product website: current FamApp branding, UPI, cards and wallet offering. Reviewed 7 Dec 2026.' },
      { url: 'https://www.famapp.in/about/', note: 'Official team page identifies Sambhav Jain as a founder.' },
      { url: 'https://www.ycombinator.com/companies/fampay', note: 'YC founder profiles and Bengaluru location. Kush Taneja states he stepped down from day-to-day operations; he is excluded from this contact sample.' },
      { url: 'https://www.ycombinator.com/companies/fampay/jobs/N4ojybAAB-india-fampay-site-reliability-engineer', note: 'Public technical-role evidence for Python, Go, Linux, AWS and Kubernetes. Historical/undated listing; not confirmation of a current vacancy.' },
    ],
    founders: [{ id: 'sambhav-jain', name: 'Sambhav Jain', email: null, emailStatus: 'unknown', emailSource: null, mailboxStatus: 'not_checked',
      emailNote: 'Reviewed official company pages, YC profile and exact-name/domain searches. No sufficiently attributable founder address found. General support contacts are not substituted for a founder email.' }],
  },
  {
    id: 'juspay', name: 'Juspay', isDemo: false, researchedAt: '2026-12-07',
    description: 'Juspay builds payment infrastructure for businesses, including payment orchestration and checkout products.',
    sector: 'Fintech', location: 'Bengaluru', website: 'https://juspay.io/',
    skills: ['Rust', 'TypeScript', 'ReScript'], interests: ['payments', 'fintech', 'open source', 'infrastructure', 'automation'],
    relevantRoles: ['Backend Engineer', 'Full Stack Engineer', 'Platform Engineer'],
    selectionReason: 'Hyperswitch offers inspectable public code and concrete payment-routing problems. A candidate can show relevant work against an actual open-source project.',
    skillEvidenceNote: 'Rust, TypeScript and ReScript are documented across the Hyperswitch server and its ecosystem. These tags refer to that public project, not every Juspay team.',
    sources: [
      { url: 'https://juspay.io/about', note: 'Official company context: payment infrastructure and Bangalore headquarters. Reviewed 7 Dec 2026.' },
      { url: 'https://github.com/juspay/hyperswitch', note: 'Official open-source project: Rust payment server and ecosystem entries for TypeScript and ReScript.' },
      { url: 'https://www.accel.com/companies/juspay', note: 'Primary investor profile identifies Vimal Kumar and Sheetal Lalwani as founders. This sample selects Vimal; it is not an exhaustive founder roster.' },
    ],
    founders: [{ id: 'vimal-kumar', name: 'Vimal Kumar', email: null, emailStatus: 'unknown', emailSource: null, mailboxStatus: 'not_checked',
      emailNote: 'Reviewed official pages, founder profiles and exact-name/domain searches. Private-looking employment documents were excluded. No sufficiently supported public professional address retained.' }],
  },
  {
    id: 'razorpay', name: 'Razorpay', isDemo: false, researchedAt: '2026-12-07',
    description: 'Razorpay provides payment acceptance and business payment products for companies in India.',
    sector: 'Fintech', location: 'Bengaluru', website: 'https://razorpay.com/',
    skills: ['Node.js', 'JavaScript', 'REST APIs'], interests: ['payments', 'fintech', 'developer tools', 'automation'],
    relevantRoles: ['Backend Engineer', 'Full Stack Engineer'],
    selectionReason: 'Developer-facing payment APIs and SDKs are a concrete fit for backend integration projects. A small integration can serve as proof of work.',
    skillEvidenceNote: 'Node.js and JavaScript refer to the official integration SDK. They are not a claim that Razorpay runs its entire backend on Node.js.',
    sources: [
      { url: 'https://razorpay.com/', note: 'Official product website: business payment products. Reviewed 7 Dec 2026.' },
      { url: 'https://razorpay.com/newsroom/leadership-team/', note: 'Official leadership page identifies co-founders Harshil Mathur and Shashank Kumar.' },
      { url: 'https://www.ycombinator.com/companies/razorpay', note: 'YC company profile: India company context and Bengaluru location.' },
      { url: 'https://github.com/razorpay/razorpay-node', note: 'Official Node.js SDK: public evidence of developer integration skills.' },
    ],
    founders: [
      { id: 'shashank-kumar', name: 'Shashank Kumar', email: 'shashank@razorpay.com', emailStatus: 'published', emailSource: 'https://shashankkr.com/', mailboxStatus: 'not_checked',
        emailNote: 'Self-published on the founder’s personal website, which identifies him as Razorpay founder and managing director. Observed 7 Dec 2026. Publication does not establish mailbox deliverability.' },
      { id: 'harshil-mathur', name: 'Harshil Mathur', email: 'harshil@razorpay.com', emailStatus: 'published', emailSource: 'https://who.is/whois/razorpay.com', mailboxStatus: 'not_checked',
        emailNote: 'Published as the named administrative/technical domain contact in a WHOIS record last fetched 6 Nov 2026. This is historical domain-contact evidence, weaker than a current self-published contact page; the mailbox is unverified.' },
    ],
  },
  {
    id: 'zepto', name: 'Zepto', isDemo: false, researchedAt: '2026-12-07',
    description: 'Zepto is an Indian quick-commerce company delivering groceries and everyday products through a network of local fulfilment stores.',
    sector: 'Commerce', location: 'Bengaluru', website: 'https://www.zepto.com/',
    skills: ['Python', 'PostgreSQL', 'Redis', 'Kafka', 'Docker', 'Kubernetes'],
    interests: ['commerce', 'logistics', 'automation', 'infrastructure'],
    relevantRoles: ['Backend Engineer', 'Platform Engineer'],
    selectionReason: 'Quick commerce connects consumer experience with inventory, fulfilment and reliable backend systems. It adds a different operating domain to the payments-heavy shortlist.',
    skillEvidenceNote: 'Skills are listed in a historical founding-backend role on YC. They are useful research leads, not confirmation of the current stack or a current vacancy.',
    sources: [
      { url: 'https://www.ycombinator.com/companies/zepto', note: 'YC company profile: quick-commerce product and founders. Reviewed 7 Dec 2026.' },
      { url: 'https://investors.zepto.com/governance', note: 'Official governance page identifies Aadit Palicha and Kaivalya Vohra as co-founders.' },
      { url: 'https://investors.zepto.com/documents/Zepto%20Limited%20-%20UDRHP-I.pdf', note: 'Official prospectus lists a Bengaluru corporate office and Mumbai registered office. Location here is the corporate office, not a promise of job location.' },
      { url: 'https://www.ycombinator.com/companies/zepto/jobs/FCXWGTD-founding-senior-backend-engineer', note: 'Historical founding-backend role lists Python, PostgreSQL, Redis, Kafka, Docker and Kubernetes. Current vacancies and current stack are not confirmed.' },
    ],
    founders: [
      { id: 'aadit-palicha', name: 'Aadit Palicha', email: 'aadit@zeptonow.com', emailStatus: 'published', emailSource: 'https://www.medianama.com/wp-content/uploads/2025/05/300-Q-Commerce-Menace.pdf#page=4', mailboxStatus: 'not_checked',
        emailNote: 'Address appears beside his name in the recipients list of a May 2025 public third-party letter, page 4. PDF text checked 7 Dec 2026. This is historical third-party evidence, not founder confirmation or an endorsement of the letter’s claims.' },
      { id: 'kaivalya-vohra', name: 'Kaivalya Vohra', email: 'kaivalya@zeptonow.com', emailStatus: 'published', emailSource: 'https://www.medianama.com/wp-content/uploads/2025/05/300-Q-Commerce-Menace.pdf#page=4', mailboxStatus: 'not_checked',
        emailNote: 'Address appears beside his name in the recipients list of a May 2025 public third-party letter, page 4. PDF text checked 7 Dec 2026. The old zeptonow.com domain may differ from current contact preferences; mailbox unverified.' },
    ],
  },
];
