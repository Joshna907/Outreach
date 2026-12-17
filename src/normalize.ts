const aliases: Record<string, string> = {
  node: 'nodejs', 'node.js': 'nodejs', 'node js': 'nodejs', nodejs: 'nodejs',
  ts: 'typescript', js: 'javascript', 'react.js': 'react', reactjs: 'react',
  postgres: 'postgresql', k8s: 'kubernetes', golang: 'go',
  bangalore: 'bengaluru', 'full-stack engineer': 'full stack engineer',
};
export function normalize(value: string): string {
  const clean = value.trim().toLowerCase().replace(/\s+/g, ' ');
  return aliases[clean] ?? clean;
}
