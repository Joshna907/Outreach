import type { ReactNode } from 'react';

export function WorkspaceIcon({ kind }: { kind: 'profile' | 'matches' | 'drafts' | 'brand' }) {
  return <svg className="workspace-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'profile' ? <><circle cx="12" cy="8" r="3" /><path d="M5 20v-2a7 7 0 0 1 14 0v2" /></> : kind === 'matches' ? <><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M8 8V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3M3 13a22 22 0 0 0 18 0m-9 0v3" /></> : kind === 'drafts' ? <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></> : <><path d="M6 16V8m6 12V4m6 12V8" strokeWidth="2" /><circle cx="12" cy="4" r="1.5" fill="currentColor" /></>}
  </svg>;
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><h2>{title}</h2><p>{children}</p>{action}</div>;
}
export function Notice({ children, kind = 'info', action }: { children: ReactNode; kind?: 'info' | 'error' | 'success'; action?: ReactNode }) {
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}><div>{children}</div>{action}</div>;
}
export function PageHeading({ eyebrow, title, children, action }: { eyebrow: string; title: string; children: ReactNode; action?: ReactNode }) {
  return <header className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1 tabIndex={-1}>{title}</h1><p className="muted">{children}</p></div>{action}</header>;
}
export function Pill({ children, tone = '' }: { children: ReactNode; tone?: string }) { return <span className={`pill ${tone}`}>{children}</span>; }
