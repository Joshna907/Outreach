import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage, RequestError } from './api';
import { emptyForm, fromProfile, readRoute, sampleProfile, splitTags, toProfile, type AiStatus, type Draft, type DraftEdit, type Extraction, type GenerationMode, type Match, type Profile, type ProfileFormData, type Startup } from './model';
import ProfileForm from './components/ProfileForm';
import { MatchesList, StartupDetail } from './components/Matches';
import { DraftEditor, DraftList } from './components/Drafts';
import { EmptyState, Notice, Pill, WorkspaceIcon } from './components/ui';
import LandingPage from './components/LandingPage';
import { aiPresentation } from './ai-presentation';
import { profileFormAfterSave } from './profile-save';

const initialEdit = (draft: Draft): DraftEdit => ({ subject: draft.subject, body: draft.body, reviewed: draft.status === 'reviewed' });

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const initialized = useRef(false);
  const bootstrapping = useRef(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState<ProfileFormData>(emptyForm);
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [startups, setStartups] = useState<Startup[]>([]);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [checkingAi, setCheckingAi] = useState(true);
  const aiInitialized = useRef(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [sector, setSector] = useState('');
  const [location, setLocation] = useState('');
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchRetry, setMatchRetry] = useState(0);
  const [mode, setMode] = useState<GenerationMode>('auto');
  const [generating, setGenerating] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<{ founderId: string; message: string } | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [hasMoreDrafts, setHasMoreDrafts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeDraft, setActiveDraft] = useState<Draft | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftRetry, setDraftRetry] = useState(0);
  const [draftEdits, setDraftEdits] = useState<Record<string, DraftEdit>>({});
  const [savingDraft, setSavingDraft] = useState(false);
  const [notice, setNotice] = useState<{ text: string; href?: string; kind?: 'success' | 'error' } | null>(null);

  const navigate = (page: 'profile' | 'matches' | 'drafts', id?: string) => {
    window.location.hash = `${page}${id ? `/${encodeURIComponent(id)}` : ''}`;
  };
  const report = useCallback((error: unknown) => {
    if (error instanceof RequestError && error.status === 401) setExpired(true);
    return errorMessage(error);
  }, []);

  const bootstrap = useCallback(async (newWorkspace = false) => {
    if (bootstrapping.current) return;
    bootstrapping.current = true;
    setBooting(true); setBootError(null);
    try {
      await api.connect();
      const [saved, savedDrafts, companies] = await Promise.all([api.profile(), api.drafts(), api.startups()]);
      setProfile(saved); setDrafts(savedDrafts.drafts); setHasMoreDrafts(savedDrafts.drafts.length === 20);
      setStartups(companies.startups); setExpired(false);
      if (!initialized.current && saved) setForm(fromProfile(saved));
      initialized.current = true;
      if (newWorkspace) {
        setDraftEdits({}); setActiveDraft(null); navigate('profile');
        setNotice({ text: 'Your new workspace is ready. Any profile details still on this page can be saved again.' });
      }
    } catch (error) { setBootError(report(error)); }
    finally { setBooting(false); bootstrapping.current = false; }
  }, [report]);
  useEffect(() => { if (route.page !== 'home' && !initialized.current) void bootstrap(); }, [bootstrap, route.page]);
  useEffect(() => {
    if (route.page === 'home' || aiInitialized.current) return;
    aiInitialized.current = true;
    void checkAi();
  }, [route.page]);
  useEffect(() => {
    const changed = () => { const next = readRoute(); setRoute(next); setGenerationError(null); setDraftError(null); if (next.page !== 'home' || !next.id) window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    if (route.page === 'home' && route.id) {
      const section = document.getElementById(route.id);
      const journey = document.querySelector<HTMLElement>('.hero-journey');
      const scene = document.querySelector<HTMLElement>('.scene-frame');
      if (route.id === 'inside' && journey && scene && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const inset = Number.parseFloat(window.getComputedStyle(scene).top) || 0;
        window.scrollTo({ top: window.scrollY + journey.getBoundingClientRect().top + (journey.offsetHeight - scene.offsetHeight - inset * 2) * .72 });
        document.getElementById('inside-title')?.focus({ preventScroll: true });
      } else {
        section?.scrollIntoView({ block: 'start' });
        section?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      }
      return;
    }
    const heading = document.querySelector<HTMLElement>('main h1');
    heading?.focus({ preventScroll: true });
  }, [route.page, route.id, booting]);

  const profileDirty = JSON.stringify(toProfile(form)) !== JSON.stringify(profile ? toProfile(fromProfile(profile)) : toProfile(emptyForm()));
  useEffect(() => {
    if (!profileDirty && !Object.keys(draftEdits).length) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [profileDirty, draftEdits]);

  useEffect(() => {
    if (!profile || booting || expired) return;
    const controller = new AbortController(); let current = true;
    setMatching(true); setMatchError(null);
    void api.matches({ sector, location }, controller.signal).then(result => { if (current) setMatches(result.matches); })
      .catch(error => { if (current) setMatchError(report(error)); }).finally(() => { if (current) setMatching(false); });
    return () => { current = false; controller.abort(); };
  }, [profile, booting, sector, location, matchRetry, expired, report]);
  useEffect(() => {
    if (route.page !== 'drafts' || !route.id || booting || expired) return;
    const controller = new AbortController(); let current = true;
    setDraftLoading(true); setDraftError(null); setActiveDraft(null);
    void api.draft(route.id, controller.signal).then(draft => { if (current) setActiveDraft(draft); })
      .catch(error => { if (current) setDraftError(report(error)); }).finally(() => { if (current) setDraftLoading(false); });
    return () => { current = false; controller.abort(); };
  }, [route.page, route.id, booting, expired, draftRetry, report]);

  async function upload(file: File) {
    setUploadError(null);
    if (!/\.pdf$/i.test(file.name)) { setUploadError('Choose a PDF résumé. Other file types are not supported.'); return; }
    if (file.size > 5 * 1024 * 1024) { setUploadError('Your PDF must be 5 MB or smaller.'); return; }
    setExtracting(true);
    try {
      const result = await api.extract(file);
      setExtraction(result); setReviewed(false);
      setForm(previous => ({ ...previous, name: previous.name || result.suggestedProfile.name || '', skills: splitTags(`${previous.skills},${result.suggestedProfile.skills.join(',')}`).slice(0, 30).join(', ') }));
    } catch (error) { setUploadError(report(error)); }
    finally { setExtracting(false); }
  }
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setProfileError(null);
    const submitted = form;
    const input = toProfile(submitted);
    if (!input.name || !input.headline || !input.skills.length) { setProfileError('Add your name, a short background, and at least one skill.'); return; }
    const groups = [input.skills, input.interests, input.targetRoles, input.preferredLocations, ...input.projects.map(p => p.skills)];
    if (groups.some(tags => tags.length > 30 || tags.some(tag => tag.length > 80))) { setProfileError('Use up to 30 items per field, with each item no longer than 80 characters.'); return; }
    if (extraction && !reviewed) { setProfileError('Review the extracted details and confirm their accuracy before continuing.'); return; }
    setSavingProfile(true);
    try {
      const saved = await api.saveProfile(input);
      setProfile(saved); setForm(current => profileFormAfterSave(current, submitted, saved));
      setNotice({ text: 'Profile saved. Matches use the saved version of your details.' }); navigate('matches');
    } catch (error) { setProfileError(report(error)); }
    finally { setSavingProfile(false); }
  }
  async function createDraft(startup: Startup, founderId: string, override?: GenerationMode, externalAiConsent = false, projectIndex?: number) {
    if (profileDirty || generating) return;
    const origin = window.location.hash;
    setGenerating(founderId); setGenerationError(null);
    try {
      const draft = await api.createDraft(startup.id, founderId, override ?? mode, externalAiConsent, projectIndex, profile?.updatedAt);
      setDrafts(previous => [draft, ...previous.filter(d => d.id !== draft.id)]);
      if (window.location.hash === origin) { setActiveDraft(draft); navigate('drafts', draft.id); }
      else setNotice({ text: 'Your new email draft is ready.', href: `#drafts/${draft.id}` });
    } catch (error) { setGenerationError({ founderId, message: report(error) }); }
    finally { setGenerating(null); }
  }
  function updateDraftEdit(draft: Draft, edit: DraftEdit) {
    setDraftEdits(previous => {
      const next = { ...previous };
      if (JSON.stringify(edit) === JSON.stringify(initialEdit(draft))) delete next[draft.id];
      else next[draft.id] = edit;
      return next;
    });
  }
  async function saveDraft(archiveToggle = false) {
    if (!activeDraft) return;
    const edit = draftEdits[activeDraft.id] ?? initialEdit(activeDraft);
    if (!archiveToggle && (!edit.subject.trim() || !edit.body.trim())) { setDraftError('Add a subject and email text before saving.'); return; }
    setSavingDraft(true); setDraftError(null);
    try {
      const updated = await api.saveDraft(activeDraft.id, archiveToggle ? { status: activeDraft.status === 'archived' ? 'draft' : 'archived' }
        : { subject: edit.subject, body: edit.body, status: edit.reviewed ? 'reviewed' : 'draft' });
      setActiveDraft(previous => previous?.id === updated.id ? updated : previous); setDrafts(previous => previous.map(d => d.id === updated.id ? updated : d));
      setDraftEdits(previous => { const next = { ...previous }; delete next[updated.id]; return next; });
      setNotice({ text: archiveToggle ? updated.status === 'archived' ? 'Draft archived. You can restore it from saved drafts.' : 'Draft restored.' : 'Your draft has been saved.' });
    } catch (error) { setDraftError(report(error)); }
    finally { setSavingDraft(false); }
  }
  async function deleteDraft() {
    if (!activeDraft) return;
    const id = activeDraft.id;
    setSavingDraft(true); setDraftError(null);
    try {
      await api.deleteDraft(id);
      setDrafts(previous => previous.filter(draft => draft.id !== id));
      setDraftEdits(previous => { const next = { ...previous }; delete next[id]; return next; });
      setActiveDraft(null); navigate('drafts'); setNotice({ text: 'Draft deleted. Workspace storage has been freed.' });
    } catch (error) { setDraftError(report(error)); }
    finally { setSavingDraft(false); }
  }
  async function loadMore() {
    setLoadingMore(true);
    try {
      const result = await api.drafts(drafts.length);
      setDrafts(previous => [...previous, ...result.drafts.filter(d => !previous.some(existing => existing.id === d.id))]);
      setHasMoreDrafts(result.drafts.length === 20);
    } catch (error) { setNotice({ text: report(error), kind: 'error' }); }
    finally { setLoadingMore(false); }
  }
  async function checkAi() {
    setCheckingAi(true);
    try { setAi(await api.aiStatus()); } catch { setAi(null); }
    finally { setCheckingAi(false); }
  }

  const startup = route.id && route.page === 'matches' ? startups.find(s => s.id === route.id) : undefined;
  const aiState = aiPresentation(ai, checkingAi);
  let content;
  if (booting) content = <div className="loading-panel" role="status">Opening your workspace…</div>;
  else if (bootError) content = <EmptyState title="We could not open your workspace." action={<button className="button primary" onClick={() => void bootstrap(expired)}>Try again</button>}>{bootError}</EmptyState>;
  else if (route.page === 'profile') content = <ProfileForm form={form} setForm={setForm} extraction={extraction} extracting={extracting} saving={savingProfile} reviewed={reviewed} setReviewed={setReviewed} onUpload={file => void upload(file)} onSave={event => void saveProfile(event)} canUseSample={!profile && !profileDirty} onSample={() => { setForm(fromProfile(sampleProfile)); setNotice({ text: 'Fictional sample details filled in. Review them, then save to try the flow.' }); }} saved={!!profile} error={profileError} uploadError={uploadError} />;
  else if (route.page === 'matches' && !profile) content = <EmptyState title="Tell us about yourself first." action={<button className="button primary" onClick={() => navigate('profile')}>Add your profile</button>}>Your skills and projects help us recommend relevant startups and explain each match.</EmptyState>;
  else if (route.page === 'matches' && route.id) content = startup ? <StartupDetail key={`${startup.id}:${profile?.updatedAt}`} profile={profile} startup={startup} match={matches.find(m => m.startup.id === startup.id)} ai={ai} mode={mode} setMode={setMode} onBack={() => navigate('matches')} onCreate={(founderId, override, consent, projectIndex) => void createDraft(startup, founderId, override, consent, projectIndex)} generating={generating} generationError={generationError} profileDirty={profileDirty} />
    : <EmptyState title="This startup is not available." action={<button className="button secondary" onClick={() => navigate('matches')}>View startup matches</button>}>Return to your matches to choose another startup.</EmptyState>;
  else if (route.page === 'matches') content = <MatchesList matches={matches} startups={startups} loading={matching} error={matchError} onRetry={() => setMatchRetry(n => n + 1)} sector={sector} location={location} setSector={setSector} setLocation={setLocation} onOpen={id => navigate('matches', id)} />;
  else if (route.id && draftLoading) content = <div className="loading-panel" role="status">Opening your email draft…</div>;
  else if (route.id && activeDraft?.id === route.id) content = <DraftEditor key={activeDraft.id} draft={activeDraft} startup={startups.find(s => s.id === activeDraft.startupId)} edit={draftEdits[activeDraft.id] ?? initialEdit(activeDraft)} dirty={!!draftEdits[activeDraft.id]} onEdit={edit => updateDraftEdit(activeDraft, edit)} onSave={() => void saveDraft()} saving={savingDraft} error={draftError} onBack={() => navigate('drafts')} onArchive={() => void saveDraft(true)} onDelete={() => void deleteDraft()} />;
  else if (route.id) content = <EmptyState title="We could not open this draft." action={<div className="button-row"><button className="button secondary" onClick={() => setDraftRetry(n => n + 1)}>Try again</button><button className="text-button" onClick={() => navigate('drafts')}>View saved drafts</button></div>}>{draftError ?? 'It may belong to another workspace or no longer be available.'}</EmptyState>;
  else content = <DraftList drafts={drafts} startups={startups} onOpen={id => navigate('drafts', id)} onFind={() => navigate(profile ? 'matches' : 'profile')} hasMore={hasMoreDrafts} loadingMore={loadingMore} onMore={() => void loadMore()} />;

  if (route.page === 'home') return <LandingPage />;

  return <div className="app-shell">
    <a href="#main-content" className="skip-link" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to main content</a>
    <aside className="sidebar"><a className="brand" href="#home" aria-label="Startup Outreach home"><WorkspaceIcon kind="brand" /><span>Outreach<span className="workspace-brand-period">.</span></span></a><p className="sidebar-intro">A little context.<br />A better conversation.</p>
      <nav aria-label="Main navigation"><a href="#profile" aria-current={route.page === 'profile' ? 'page' : undefined}><WorkspaceIcon kind="profile" /><span>Your profile</span>{profile && <span className="nav-meta">Saved</span>}</a><a href="#matches" aria-current={route.page === 'matches' ? 'page' : undefined}><WorkspaceIcon kind="matches" /><span>Startup matches</span></a><a href="#drafts" aria-current={route.page === 'drafts' ? 'page' : undefined}><WorkspaceIcon kind="drafts" /><span>Saved drafts</span><span className="nav-count">{drafts.length}{hasMoreDrafts ? '+' : ''}</span></a></nav>
      <div className="sidebar-footer"><strong>{profile?.name ?? 'Your workspace'}</strong><p>Build your profile. Find a relevant team. Start a thoughtful conversation.</p></div>
    </aside>
    <div className="workspace"><header className="topbar"><span className="small muted">Your outreach workspace</span><button className="ai-status" onClick={() => void checkAi()} disabled={booting || checkingAi} title="Check AI availability">{aiState.label}</button></header>
      <main id="main-content" tabIndex={-1}>
        {route.page !== 'drafts' && <section className="ai-studio" aria-labelledby="ai-studio-title"><div className="ai-studio-copy"><span className="eyebrow">An introduction grounded in your work</span><h2 id="ai-studio-title">Your experience. Their product. A specific introduction.</h2><p role="status">{aiState.message}</p><div className="tag-row"><Pill>Profile-based drafts</Pill><Pill>Review before copying</Pill><Pill>No emails sent</Pill></div></div><button className="button secondary" disabled={booting || checkingAi} onClick={() => void checkAi()}>{booting || checkingAi ? 'Checking…' : 'Check AI connection'}</button></section>}
        <div className="demo-banner"><Pill tone="demo">Research sample</Pill><span>{booting ? 'Loading company research…' : bootError ? 'Company research could not be loaded.' : `${startups.length} sourced companies with Indian operations or teams. Published addresses are not verified mailboxes. Nothing is sent.`}</span></div>
        {notice && <Notice kind={notice.kind ?? 'success'} action={<button className="text-button" onClick={() => setNotice(null)} aria-label="Dismiss notification">Dismiss</button>}>{notice.text}{notice.href && <> <a href={notice.href}>Open draft</a></>}</Notice>}
        {expired && <Notice kind="error" action={<button className="button secondary" onClick={() => void bootstrap(true)}>Start a new workspace</button>}>Your workspace session has expired. Your unsaved profile details remain on this page.</Notice>}
        {route.page === 'matches' && profile && profileDirty && <Notice action={<button className="button secondary" onClick={() => navigate('profile')}>Review profile changes</button>}>You have unsaved profile changes. Save them before creating a new draft.</Notice>}
        {content}
      </main>
      <footer className="workspace-footer"><span>Thoughtful outreach starts with accurate context.</span><span>Review, edit, copy. No emails are sent.</span></footer>
    </div>
  </div>;
}
