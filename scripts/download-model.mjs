import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat, rename, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const target = fileURLToPath(new URL('../.runtime/qwen2.5-0.5b-instruct-q4_k_m.gguf', import.meta.url));
const url = 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf';
const expected = '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db';
const size = 491400032;
async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
if (await stat(target).catch(() => null) && await digest(target) === expected) {
  console.log('Model already downloaded and verified.');
  process.exit(0);
}

const chunkSize = 4 * 1024 * 1024;
const ranges = Array.from({ length: Math.ceil(size / chunkSize) }, (_, i) => {
  const start = chunkSize * i;
  const end = Math.min(size, chunkSize * (i + 1)) - 1;
  return { start, end, file: `${target}.chunk${i}` };
});
const children = new Set();
process.once('SIGINT', () => { for (const child of children) child.kill(); process.exit(130); });
let next = 0;
let done = 0;
async function download({ start, end, file }) {
  if ((await stat(file).catch(() => null))?.size === end - start + 1) { done++; return; }
  const child = spawn('curl.exe', [
    '--fail', '--location', '--retry', '2', '--connect-timeout', '20', '--max-time', '120',
    '--speed-limit', '1024', '--speed-time', '15',
    '--silent', '--show-error', '--range', `${start}-${end}`, '--max-filesize', String(end - start + 1),
    '--output', file, `${url}?download=true`,
  ], { stdio: 'inherit', windowsHide: true });
  children.add(child);
  const [code] = await once(child, 'exit');
  children.delete(child);
  if (code !== 0 || (await stat(file)).size !== end - start + 1) throw new Error('A model segment failed. Rerun setup to retry.');
  done++;
  if (done % 10 === 0 || done === ranges.length) console.log(`Downloaded ${done}/${ranges.length} model segments.`);
}
try {
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < ranges.length) { const part = ranges[next++]; await download(part); }
  }));
} catch (error) {
  for (const child of children) child.kill();
  throw error;
}
const combined = `${target}.assembled`;
const output = createWriteStream(combined);
for (const { file } of ranges) {
  for await (const chunk of createReadStream(file)) {
    if (!output.write(chunk)) await once(output, 'drain');
  }
}
output.end();
await once(output, 'finish');
if (await digest(combined) !== expected) throw new Error('Model checksum mismatch. The model will not be used.');
await rename(combined, target);
await Promise.all(ranges.map(({ file }) => unlink(file)));
// Remove only the known, incomplete file from the initial single-stream download.
await unlink(`${target}.partial`).catch(() => undefined);
console.log('Model downloaded and SHA-256 verified.');
