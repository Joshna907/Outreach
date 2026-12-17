import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

// The system Node only launches this bootstrap; the actual app uses the pinned,
// hash-verified project runtime on Windows. Linux/container hosts use their Node.
const runtime = process.platform === 'win32' ? resolve('.runtime/node-v22.23.5-win-x64/node.exe') : process.execPath;
if (!existsSync(runtime)) throw new Error('Run npm.cmd run security:setup to install the verified project runtime first.');
const version = process.versions.node.split('.').map(Number);
if (process.platform !== 'win32' && !(version[0] === 22 && (version[1] > 23 || version[1] === 23 && version[2] >= 5) || version[0] === 24 && (version[1] > 22 || version[1] === 22 && version[2] >= 3) || version[0] === 26 && (version[1] > 13 || version[1] === 13 && version[2] >= 1))) {
  throw new Error('Use a supported, security-patched Node release (22.23.5+ or 24.22.3+).');
}
const mode = process.argv[2];
const tsc = ['node_modules/typescript/bin/tsc'];
const vite = ['node_modules/vite/bin/vite.js'];
const scripts = {
  dev: [['--import', 'tsx', '--watch', 'src/server.ts']],
  start: [['--env-file-if-exists=.env', 'dist/server.js']],
  'dev:ui': [[...vite, '--config', 'web/vite.config.ts']],
  'build:api': [[...tsc, '-p', 'tsconfig.json']],
  'build:ui': [[...vite, 'build', '--config', 'web/vite.config.ts']],
  'verify:ocr': [[...tsc, '-p', 'tsconfig.json'], ['--import', 'tsx', 'scripts/create-ocr-fixtures.ts'], ['scripts/measure-ocr.mjs']],
  build: [[...tsc, '-p', 'tsconfig.json'], [...vite, 'build', '--config', 'web/vite.config.ts']],
  typecheck: [[...tsc, '--noEmit', '-p', 'tsconfig.json'], [...tsc, '-p', 'tsconfig.test.json'], [...tsc, '-p', 'web/tsconfig.json']],
  test: [['--import', 'tsx', '--test', ...(mode === 'test' ? readdirSync('tests').filter(name => name.endsWith('.test.ts')).map(name => `tests/${name}`) : [])]],
  ...Object.fromEntries(['demo', 'evaluate-ai', 'verify-product', 'verify-storage', 'verify-ai-budget', 'migrate-storage', 'check-founder-emails'].map(name => [name, [['--import', 'tsx', `scripts/${name}.ts`]]])),
};
const plans = scripts[mode];
if (!plans) throw new Error('Unknown runtime command.');
let child;
let interrupted = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { interrupted = true; child?.kill(signal); });
for (const args of plans) {
  const code = await new Promise((resolve, reject) => {
    child = spawn(runtime, args, { stdio: 'inherit', windowsHide: true, env: { ...process.env, PATH: dirname(runtime) + (process.platform === 'win32' ? ';' : ':') + process.env.PATH } });
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
  if (code !== 0 || interrupted) { process.exitCode = Number(code) || 1; break; }
}
