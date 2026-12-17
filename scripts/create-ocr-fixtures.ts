import { mkdir, writeFile } from 'node:fs/promises';
import { scannedPdfFixture } from '../tests/scanned-pdf-fixture.js';
await mkdir('tmp', { recursive: true });
for (const pages of [1, 3]) await writeFile(`tmp/ocr-${pages}.pdf`, scannedPdfFixture(['Demo Candidate', 'Backend Developer', 'Skills: TypeScript, Node.js, PostgreSQL', 'Built a task queue with retries.'], pages));
