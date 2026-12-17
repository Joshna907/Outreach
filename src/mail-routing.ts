export type MxRecord = { exchange: string; priority: number };

/** DNS routing evidence only; no status here verifies a recipient mailbox. */
export function classifyMx(records: MxRecord[]) {
  if (!records.length) return 'no_mx' as const; // SMTP may use A/AAAA fallback.
  const nulls = records.filter(record => ['', '.'].includes(record.exchange));
  if (nulls.length) return records.length === 1 && nulls[0]!.priority === 0 ? 'null_mx' as const : 'invalid_mx' as const;
  return records.every(record => {
    const host = record.exchange.replace(/\.$/, '');
    return Number.isInteger(record.priority) && record.priority >= 0 && record.priority <= 65535
      && host.length <= 253 && host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
  }) ? 'mx_found' as const : 'invalid_mx' as const;
}
