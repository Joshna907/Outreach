import { useState } from 'react';
import type { Draft, DraftEdit, Startup } from '../model';
import { safeUrl } from '../model';
import { EmptyState, Notice, PageHeading, Pill } from './ui';
import { assessContact } from '../../../src/contact';

export function DraftList({ drafts, startups, onOpen, onFind, hasMore, loadingMore, onMore }: {
  drafts: Draft[]; startups: Startup[]; onOpen: (id: string) => void; onFind: () => void;
  hasMore: boolean; loadingMore: boolean; onMore: () => void;
}) {
  const [status, setStatus] = useState('all');
  const filtered = drafts.filter(d => status === 'all' || d.status === status);
  return <>
    <PageHeading eyebrow="Saved drafts" title="Your outreach, ready to review." action={<button className="button secondary" onClick={onFind}>Find a startup</button>}>Pick up where you left off. Edit your emails, check their sources, and copy them when you are ready.</PageHeading>
    <div className="results-heading"><strong>{drafts.length}{hasMore ? '+' : ''} saved {drafts.length === 1 ? 'draft' : 'drafts'}</strong><label className="inline-field">Show <select aria-label="Filter drafts by status" value={status} onChange={event => setStatus(event.target.value)}><option value="all">All drafts</option><option value="draft">Needs review</option><option value="reviewed">Reviewed</option><option value="archived">Archived</option></select></label></div>
    {!drafts.length ? <EmptyState title="Your first draft starts with a match." action={<button className="button primary" onClick={onFind}>Explore startup matches</button>}>Choose a startup and founder, then create a draft. Nothing will be sent.</EmptyState>
      : !filtered.length ? <EmptyState title="No drafts with this status.">Choose another status or load more saved drafts below.</EmptyState>
      : <div className="draft-list">{filtered.map(draft => {
        const startup = startups.find(s => s.id === draft.startupId);
        const founder = startup?.founders.find(f => f.id === draft.founderId);
        return <article className="panel saved-draft-card" key={draft.id}>
          <div className="draft-card-heading"><div><p className="small muted">{startup?.name ?? 'Startup outreach'}{founder && ` · ${founder.name}`}</p><h2>{draft.subject}</h2></div><Pill tone={draft.status === 'reviewed' ? 'positive' : ''}>{draft.status === 'reviewed' ? 'Reviewed' : draft.status === 'archived' ? 'Archived' : 'Needs review'}</Pill></div>
          <p className="draft-preview">{draft.body.replace(/\n/g, ' ')}</p>
          <div className="card-footer"><span className="small muted">{draft.generator === 'ai' ? 'AI-assisted' : 'Template'} · Updated {new Date(draft.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><button className="button secondary" onClick={() => onOpen(draft.id)}>Open draft</button></div>
        </article>;
      })}</div>}
    {hasMore && <div className="load-more"><button className="button secondary" disabled={loadingMore} onClick={onMore}>{loadingMore ? 'Loading drafts…' : 'Load more drafts'}</button></div>}
  </>;
}

export function DraftEditor({ draft, startup, edit, dirty, onEdit, onSave, saving, error, onBack, onArchive, onDelete }: {
  draft: Draft; startup?: Startup; edit: DraftEdit; dirty: boolean; onEdit: (edit: DraftEdit) => void;
  onSave: () => void; saving: boolean; error: string | null; onBack: () => void; onArchive: () => void; onDelete: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const founder = startup?.founders.find(f => f.id === draft.founderId);
  const archived = draft.status === 'archived';
  const fallback = draft.generation?.fallbackReason;
  const changeText = (field: 'subject' | 'body', value: string) => { setCopied(false); onEdit({ ...edit, [field]: value, reviewed: false }); };
  const copy = async () => {
    setCopyError(null);
    try { await navigator.clipboard.writeText(`Subject: ${edit.subject}\n\n${edit.body}`); setCopied(true); }
    catch { setCopyError('Automatic copying is not available. You can select and copy the subject and email text manually.'); }
  };
  const warnings = draft.warnings.filter(w => !w.startsWith('AI fallback') && !w.startsWith('Template draft') && !w.startsWith('AI generated'));
  return <>
    <button className="text-button back-link" onClick={onBack}>Back to saved drafts</button>
    <PageHeading eyebrow="Email draft" title="Make it sound like you.">Check every claim, edit the wording, and copy the email when you are happy with it. Nothing is sent from this app.</PageHeading>
    <div className="detail-grid editor-grid">
      <div className="stack">
        {fallback && <Notice>This is a template draft because {fallback === 'invalid_output' ? 'the AI output did not pass our checks' : fallback === 'timeout' ? 'AI generation timed out' : fallback === 'busy' ? 'AI was busy' : 'AI was unavailable'}. It is not AI-written.</Notice>}
        {archived && <Notice action={<button className="button secondary" disabled={saving} onClick={onArchive}>Restore draft</button>}>This draft is archived. Restore it to make changes.</Notice>}
        <form className="panel email-panel" onSubmit={event => { event.preventDefault(); onSave(); }}>
          <div className="email-meta"><div><span className="small muted">To</span><strong>{founder?.name ?? 'Selected founder'}</strong><span className="small muted">{startup?.name ?? 'Selected startup'}</span></div><Pill tone={edit.reviewed ? 'positive' : ''}>{archived ? 'Archived' : edit.reviewed ? 'Reviewed' : 'Needs review'}</Pill></div>
          <p className="help">{draft.recipientEmail ? `${draft.recipientEmail} · mailbox not checked` : 'No supported email address found in reviewed sources. You can still prepare a draft.'}</p>
          {founder && <p className="help"><strong>{assessContact(founder).label}.</strong> {assessContact(founder).guidance}</p>}
          <div className="draft-quality"><span>{edit.body.trim().split(/\s+/).filter(Boolean).length} words</span><span>{draft.generation?.provider === 'groq' ? 'GPT-OSS · Groq' : draft.generator === 'ai' ? 'AI-assisted' : 'Template'}</span><span>{draft.evidence.length} evidence inputs</span></div>
          <fieldset disabled={archived || saving} className="editor-fields">
            <label className="field"><span>Subject</span><input required maxLength={200} value={edit.subject} onChange={event => changeText('subject', event.target.value)} /></label>
            <label className="field"><span>Email</span><textarea className="email-body" required maxLength={10000} rows={16} value={edit.body} onChange={event => changeText('body', event.target.value)} /></label>
            <label className="checkbox-row"><input type="checkbox" checked={edit.reviewed} onChange={event => onEdit({ ...edit, reviewed: event.target.checked })} /><span>I have reviewed this draft for accuracy.</span></label>
            <div className="editor-save-row"><span className="small muted" role="status">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span><button className="button primary" type="submit" disabled={!dirty || saving}>{saving ? 'Saving…' : edit.reviewed ? 'Save reviewed draft' : 'Save changes'}</button></div>
          </fieldset>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="copy-row"><div><p className="small muted">Copies the current subject and text, including unsaved edits.</p>{copied && <span className="copy-confirmation" role="status">Email copied.</span>}</div><button className="button secondary" type="button" onClick={copy}>{copied ? 'Copied' : 'Copy email'}</button></div>
          {copyError && <Notice kind="error">{copyError}</Notice>}
        </form>
      </div>
      <aside className="stack detail-aside">
        <section className="panel"><h2>How this was written</h2><Pill>{draft.generator === 'ai' ? 'AI-assisted draft' : 'Template draft'}</Pill><p className="muted">{draft.generator === 'ai' ? draft.generation?.groundingMode === 'extractive-v2' ? 'AI selected exact source excerpts. The app chose a bounded future-work suggestion from reviewed rules. Review the connection and every claim.' : 'AI assisted this draft using the recorded inputs and an earlier writing method. Review every claim.' : 'This draft uses your profile and the startup details in a fixed structure.'}</p>{draft.selectedProject && <p className="help">Selected project: <strong>{draft.selectedProject.name}</strong></p>}<p className="help">Saved drafts keep the profile details used when they were created.</p></section>
        <section className="panel"><h2>Evidence used</h2><p className="help">Original inputs, not verification of any edits you make.</p><ul className="evidence-list">{draft.evidence.map((evidence, index) => <li key={index}><span className="small evidence-label">{evidence.kind === 'profile' ? 'Your profile' : 'Company context'}</span><p>{evidence.text}</p>{safeUrl(evidence.sourceUrl) && <a className="small" href={safeUrl(evidence.sourceUrl)} target="_blank" rel="noreferrer">View source</a>}</li>)}</ul></section>
        <section className="panel"><h2>Before you use it</h2><ul className="review-list">{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></section>
        {!archived && <button className="text-button archive-button" disabled={dirty || saving} onClick={onArchive}>Archive draft</button>}
        {confirmDelete ? <Notice kind="error" action={<><button className="button secondary" disabled={saving} onClick={onDelete}>Delete permanently</button><button className="text-button" disabled={saving} onClick={() => setConfirmDelete(false)}>Cancel</button></>}>Delete this draft and any unsaved edits? This cannot be undone.</Notice>
          : <button className="text-button" disabled={saving} onClick={() => setConfirmDelete(true)}>Delete draft</button>}
      </aside>
    </div>
  </>;
}
