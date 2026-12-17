import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyMx } from '../src/mail-routing.js';
import { assessContact } from '../src/contact.js';
import { researchedStartups } from '../src/catalog.js';

test('null MX, absent MX and malformed records cannot become positive routing evidence', () => {
  assert.equal(classifyMx([]), 'no_mx');
  assert.equal(classifyMx([{ priority: 0, exchange: '.' }]), 'null_mx');
  assert.equal(classifyMx([{ priority: 0, exchange: '' }]), 'null_mx');
  assert.equal(classifyMx([{ priority: 1, exchange: '.' }]), 'invalid_mx');
  assert.equal(classifyMx([{ priority: 0, exchange: '.' }, { priority: 10, exchange: 'mx.example.org.' }]), 'invalid_mx');
  assert.equal(classifyMx([{ priority: NaN, exchange: 'mx.example.org' }]), 'invalid_mx');
  assert.equal(classifyMx([{ priority: 10, exchange: 'mx..example.org' }]), 'invalid_mx');
  assert.equal(classifyMx([{ priority: 10, exchange: '-mx.example.org' }]), 'invalid_mx');
  assert.equal(classifyMx([{ priority: 10, exchange: 'mx.example.org.' }]), 'mx_found');
});

test('historical publication is separated from current publication and missing contact', () => {
  const razorpay = researchedStartups.find(s => s.id === 'razorpay')!;
  assert.equal(assessContact(razorpay.founders.find(f => f.id === 'harshil-mathur')!).level, 'historical');
  assert.equal(assessContact(razorpay.founders.find(f => f.id === 'shashank-kumar')!).level, 'published_unverified');
  assert.equal(assessContact(researchedStartups.find(s => s.id === 'appsmith')!.founders[0]!).level, 'missing');
  for (const company of researchedStartups) for (const founder of company.founders) assert.ok(!assessContact(founder).label.includes('mailbox verified'));
});
