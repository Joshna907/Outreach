import { Resolver } from 'node:dns/promises';
import { mkdir, writeFile } from 'node:fs/promises';
import { researchedStartups } from '../src/catalog.js';
import { assessContact } from '../src/contact.js';
import { classifyMx } from '../src/mail-routing.js';

// DNS only. Never opens SMTP, sends mail, or claims a particular mailbox exists.
const resolver = new Resolver({ timeout: 4000, tries: 2 });
const startedAt = new Date().toISOString();
const runStarted = performance.now();
let domainLookups = 0;
let directDnsQueries = 0;
let httpsDnsQueries = 0;
const cache = new Map<string, Promise<{ status: string; records: { exchange: string; priority: number }[]; error?: string }>>();
function checkDomain(domain: string) {
  if (!cache.has(domain)) cache.set(domain, (async () => {
    domainLookups++;
    try {
      directDnsQueries++;
      const records = await resolver.resolveMx(domain);
      return { status: classifyMx(records), records, transport: 'DNS' };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? 'UNKNOWN';
      if (['ENODATA', 'ENOTFOUND'].includes(code)) return { status: 'no_mx', records: [], error: code };
      // Some local networks block direct DNS. Use a public DNS-over-HTTPS resolver.
      try {
        const url = `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`;
        httpsDnsQueries++;
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const answer = await response.json() as { Status: number; Answer?: { type: number; data: string }[] };
        if (![0, 3].includes(answer.Status)) throw new Error(`DNS status ${answer.Status}`);
        const records = (answer.Answer ?? []).filter(a => a.type === 15).map(a => {
          const [priority, exchange = ''] = a.data.split(/\s+/);
          return { priority: Number(priority), exchange };
        });
        return { status: classifyMx(records), records, transport: 'DNS-over-HTTPS', resolver: url, directDnsError: code };
      } catch (fallbackError) {
        return { status: 'lookup_error', records: [], error: `${code}; HTTPS fallback: ${(fallbackError as Error).message}` };
      }
    }
  })());
  return cache.get(domain)!;
}

const checkedAt = new Date().toISOString();
const results = await Promise.all(researchedStartups.flatMap(company => company.founders.map(async founder => {
  const email = founder.email;
  const syntaxValid = email ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) : null;
  return {
    companyId: company.id, founderId: founder.id, founder: founder.name, email,
    addressEvidence: founder.emailStatus, source: founder.emailSource,
    publicationAssessment: assessContact(founder),
    catalogReviewedAt: company.researchedAt ?? null,
    sourceNote: founder.emailNote ?? null,
    syntaxValid, domain: email ? email.split('@')[1]! : null,
    domainCheck: email && syntaxValid ? await checkDomain(email.split('@')[1]!) : null,
    mailboxStatus: 'not_checked',
    mailboxReason: email ? 'No permitted individual-mailbox verifier configured. Syntax and MX do not establish existence, ownership, catch-all status or delivery.' : 'No attributable address retained; no guessed address submitted for checking.',
    catchAllStatus: 'unknown',
    ownershipStatus: 'unverified',
  };
})));
const report = {
  checkedAt,
  completedAt: new Date().toISOString(),
  effort: { startedAt, automatedCheckElapsedMs: Math.round(performance.now() - runStarted), addressRecordsProcessed: results.length,
    actualDomainLookups: domainLookups, cachedAddressChecks: results.filter(r => r.email && r.syntaxValid).length - domainLookups,
    directDnsQueries, httpsDnsQueries,
    scope: 'Wall-clock time for this syntax/DNS run only, including network waits. Discovery, source reading, human decisions and implementation excluded. Not a per-founder discovery benchmark.',
    humanResearchMinutes: null, paidVerificationApiCalls: 0, smtpProbes: 0, emailsSent: 0 },
  method: 'Basic syntax check and DNS MX lookup only. MX proves domain mail routing, not mailbox existence, ownership or deliverability. No MX is inconclusive because SMTP can fall back to A/AAAA records; null MX explicitly declares no mail service. DNS errors are inconclusive. No SMTP probing and no emails sent.',
  summary: { companies: researchedStartups.length, founders: results.length, publishedAddresses: results.filter(r => r.email).length,
    mxFoundAddresses: results.filter(r => r.domainCheck?.status === 'mx_found').length, historicalAddressesNeedingReconfirmation: results.filter(r => r.publicationAssessment.level === 'historical').length,
    mailboxVerified: 0, uniqueMailDomains: cache.size, paidApiCostUsd: 0 },
  results,
};
await mkdir(new URL('../research/', import.meta.url), { recursive: true });
await writeFile(new URL('../research/email-checks.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
await writeFile(new URL('../research/startups.json', import.meta.url), JSON.stringify(researchedStartups, null, 2) + '\n');
console.log(JSON.stringify(report.summary, null, 2));
if (results.some(r => r.domainCheck?.status === 'lookup_error')) process.exitCode = 1;
