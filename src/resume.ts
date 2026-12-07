import { fork } from 'node:child_process';
import { ApiError } from './errors.js';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_PAGES = 10;
export const MAX_RESUME_TEXT = 50_000;
export type PdfText = { text: string; pages: number };
export type WorkerReply = { ok: true; result: PdfText } | { ok: false; code: string };

const pdfErrors: Record<string, [number, string]> = {
  PDF_PASSWORD_REQUIRED: [422, 'This PDF is password protected. Upload an unlocked copy or enter your profile manually.'],
  PDF_PAGE_LIMIT: [422, `Upload a resume with no more than ${MAX_RESUME_PAGES} pages.`],
  PDF_TEXT_LIMIT: [422, 'This PDF contains too much text. Upload a shorter resume.'],
  PDF_NO_TEXT: [422, 'No usable text was found. Scanned/image-only PDFs need OCR, which is not supported yet. Use a text-based PDF or enter your profile manually.'],
  PDF_INVALID: [422, 'This PDF could not be read. Export a new PDF or enter your profile manually.'],
};

// A separate process lets the server stop slow parsers without blocking HTTP work.
export function extractPdf(buffer: Buffer): Promise<PdfText> {
  return new Promise((resolve, reject) => {
    const development = import.meta.url.endsWith('.ts');
    const worker = fork(new URL(`./resume-worker.${development ? 'ts' : 'js'}`, import.meta.url), {
      execArgv: [...(development ? ['--import', 'tsx'] : []), '--max-old-space-size=256'],
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    let settled = false;
    const finish = (error?: Error, result?: PdfText) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.kill();
      if (error) reject(error);
      else resolve(result!);
    };
    const timer = setTimeout(() => finish(new ApiError(422, 'PDF_TIMEOUT',
      'PDF extraction took too long. Upload a simpler PDF or enter your profile manually.')), 15_000);
    worker.once('message', (message: WorkerReply) => {
      if (message.ok) finish(undefined, message.result);
      else {
        const [status, explanation] = pdfErrors[message.code] ?? pdfErrors.PDF_INVALID!;
        finish(new ApiError(status, message.code in pdfErrors ? message.code : 'PDF_INVALID', explanation));
      }
    });
    worker.once('error', () => finish(new ApiError(503, 'PDF_UNAVAILABLE', 'PDF extraction is temporarily unavailable. Try again or enter your profile manually.')));
    worker.once('exit', () => finish(new ApiError(422, 'PDF_INVALID', pdfErrors.PDF_INVALID![1])));
    worker.send({ data: buffer.toString('base64') }, error => {
      if (error) finish(new ApiError(503, 'PDF_UNAVAILABLE', 'PDF extraction is temporarily unavailable.'));
    });
  });
}

const skillPatterns: [string, string][] = [
  ['TypeScript', 'typescript'], ['JavaScript', 'javascript'],
  ['Node.js', 'node\\.js|nodejs|node js'], ['React', 'react(?:\\.js|js)?'],
  ['Next.js', 'next\\.js|nextjs'], ['Python', 'python'], ['Go', 'go|golang'],
  ['Java', 'java'], ['C++', 'c\\+\\+'], ['C#', 'c#'],
  ['PostgreSQL', 'postgresql|postgres'], ['MySQL', 'mysql'], ['SQLite', 'sqlite'],
  ['MongoDB', 'mongodb'], ['Redis', 'redis'], ['SQL', 'sql'],
  ['Docker', 'docker'], ['Kubernetes', 'kubernetes|k8s'], ['AWS', 'aws|amazon web services'],
  ['Azure', 'azure'], ['Git', 'git'], ['Linux', 'linux'], ['Express', 'express(?:\\.js)?'],
  ['Fastify', 'fastify'], ['FastAPI', 'fastapi'], ['Django', 'django'],
  ['HTML', 'html(?:5)?'], ['CSS', 'css(?:3)?'], ['Tailwind CSS', 'tailwind(?: css)?'],
  ['TensorFlow', 'tensorflow'], ['PyTorch', 'pytorch'],
];

export function suggestProfile(text: string) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const fieldEvidence: { field: string; value: string; excerpt: string }[] = [];
  const skills: string[] = [];
  for (const [skill, pattern] of skillPatterns) {
    const regex = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`, 'iu');
    const line = lines.find(line => regex.test(line));
    if (line) {
      skills.push(skill);
      fieldEvidence.push({ field: 'skills', value: skill, excerpt: line.slice(0, 300) });
    }
  }
  // Name is a tentative first-line heuristic, not an identity assertion.
  const first = lines[0] ?? '';
  const resemblesName = /^[\p{L}][\p{L}\p{M}.'’-]*(?:\s+[\p{L}][\p{L}\p{M}.'’-]*){1,4}$/u.test(first)
    && !/resume|curriculum|engineer|developer|student|skills|experience|education|summary|profile/i.test(first)
    && first.length <= 100;
  if (resemblesName) fieldEvidence.unshift({ field: 'name', value: first, excerpt: first });
  return {
    suggestedProfile: {
      name: resemblesName ? first : null,
      headline: null,
      skills,
      interests: [],
      targetRoles: [],
      preferredLocations: [],
      projects: [],
    },
    fieldEvidence,
    fieldsToReview: ['name', 'headline', 'skills', 'interests', 'targetRoles', 'preferredLocations', 'projects'],
  };
}
