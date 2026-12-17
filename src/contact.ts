import type { Startup } from './schemas.js';

export function assessContact(founder: Startup['founders'][number]) {
  if (!founder.email) return { level: 'missing', label: 'Address not found', guidance: 'Research a public professional contact before using this draft.' };
  if (founder.emailStatus === 'inferred') return { level: 'inferred', label: 'Guessed address — unconfirmed', guidance: 'Find attributable published evidence. Do not treat a guessed pattern as a working mailbox.' };
  if (/historical|third-party letter|old .*domain|WHOIS/i.test(founder.emailNote ?? '')) return {
    level: 'historical', label: 'Historical publication — reconfirm',
    guidance: 'Reconfirm this address against a current founder/company source before using it. Mailbox existence, ownership and catch-all behaviour remain unknown.',
  };
  return { level: 'published_unverified', label: 'Published address — mailbox unverified',
    guidance: 'Publication supports attribution at the time observed. It does not establish current ownership, mailbox existence or delivery.' };
}
