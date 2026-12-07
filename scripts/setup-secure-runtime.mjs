import { setDefaultResultOrder } from 'node:dns';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

setDefaultResultOrder('ipv4first');
const root = resolve('.runtime');
await mkdir(root, { recursive: true });
const artifacts = [
  { name: 'node-v22.23.5-win-x64.zip', url: 'https://nodejs.org/dist/v22.23.5/node-v22.23.5-win-x64.zip', hash: '4a191082e9706866830379d577d2cc8a50c776fcd9436a8d061b063ed0d9a0e3' },
  { name: 'cloudflared-2026.12.0.exe', url: 'https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/cloudflared-windows-amd64.exe', hash: 'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba' },
];
for (const artifact of artifacts) {
  const path = resolve(root, artifact.name);
  let data;
  try { data = await readFile(path); } catch { /* Download missing artifact. */ }
  if (!data || createHash('sha256').update(data).digest('hex') !== artifact.hash) {
    const response = await fetch(artifact.url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error(`${artifact.name}: HTTP ${response.status}`);
    data = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(data).digest('hex') !== artifact.hash) throw new Error(`${artifact.name}: checksum mismatch`);
    await writeFile(path, data);
  }
  console.log(`${artifact.name}: SHA-256 verified`);
}
// Literal, fixed relative paths; no user-supplied command text.
execFileSync('tar.exe', ['-xf', resolve(root, 'node-v22.23.5-win-x64.zip'), '-C', root], { stdio: 'inherit', windowsHide: true });
console.log('Project-local patched runtimes are ready; the system installation was not modified.');
