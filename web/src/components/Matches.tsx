import { useState } from 'react';
import type { AiStatus, GenerationMode, Match, Startup, Profile } from '../model';
import { safeUrl } from '../model';
import { EmptyState, Notice, PageHeading, Pill } from './ui';
import { contributionFor } from '../../../src/contribution';
import { assessContact } from '../../../src/contact';

type Props = {
  matches: Match[]; startups: Startup[]; loading: boolean; error: string | null; onRetry: () => void;
  sector: string; location: string; setSector: (value: string) => void; setLocation: (value: string) => void;
  onOpen: (id: string) => void;
};
export function MatchesList(props: Props) {
  const [query, setQuery] = useState('');
  const shown = props.matches.filter(match => `${match.startup.name} ${match.startup.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <PageHeading eyebrow="Startup matches" title="Find a team you could contribute to.">Matches are ranked from your saved profile. Open a startup to explore its founders and prepare an email.</PageHeading>
    <section className="filter-bar" aria-label="Filter startup matches">
      <label className="field search-field"><span>Search matches</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Company name or product" /></label>
      <label className="field"><span>Sector</span><select value={props.sector} onChange={event => props.setSector(event.target.value)}><option value="">All sectors</option>{[...new Set(props.startups.map(s => s.sector))].sort().map(s => <option key={s}>{s}</option>)}</select></label>
      <label className="field"><span>Location</span><select value={props.location} onChange={event => props.setLocation(event.target.value)}><option value="">All locations</option>{[...new Set(props.startups.map(s => s.location))].sort().map(s => <option key={s}>{s}</option>)}</select></label>
      {(query || props.sector || props.location) && <button className="text-button" onClick={() => { setQuery(''); props.setSector(''); props.setLocation(''); }}>Clear filters</button>}
    </section>
    {props.error ? <Notice kind="error" action={<button className="button secondary" onClick={props.onRetry}>Try again</button>}>{props.error}</Notice>
      : props.loading ? <div className="loading-panel" role="status">Finding matches for your profile…</div>
      : <><div className="results-heading"><strong>{shown.length} {shown.length === 1 ? 'startup' : 'startups'}</strong><span className="small muted">Highest match score first</span></div>
        {shown.length === 0 ? <EmptyState title="No matches with these preferences.">Try clearing a filter, or update your profile with more relevant skills and interests.</EmptyState>
          : <div className="match-list">{shown.map(({ startup, score, reasons }) => <article className="panel match-card" key={startup.id}>
            <div className="match-card-top"><div className="company-heading"><div className="company-mark" aria-hidden="true">{startup.name.split(' ').map(s => s[0]).slice(0, 2).join('')}</div><div><h2>{startup.name}</h2><p className="small muted">{startup.sector} <span aria-hidden="true">·</span> {startup.location}</p></div></div><div className="match-score"><strong>{score}<span>/100</span></strong><span>Match score</span></div></div>
            <p>{startup.description}</p>
            <div className="tag-row">{startup.isDemo && <Pill tone="demo">Fictional sample</Pill>}{startup.skills.map(skill => <Pill key={skill}>{skill}</Pill>)}</div>
            <div className="match-reasons"><h3>Why this matches</h3><ul>{reasons.map(reason => <li key={reason}>{reason}</li>)}</ul></div>
            <div className="card-footer"><span className="small muted">{startup.founders.length} {startup.founders.length === 1 ? 'founder' : 'founders'} listed</span><button className="button secondary" onClick={() => props.onOpen(startup.id)}>View startup & founders</button></div>
          </article>)}</div>}
        <p className="help results-note">Scores combine skills and interests with your preferences, not the chance of being hired. Any one acceptable role or location satisfies that preference. Role relevance does not mean the company has an open vacancy.</p>
      </>}
  </>;
}

export function StartupDetail({ startup, match, ai, mode, setMode, onBack, onCreate, generating, generationError, profileDirty, profile }: {
  profile: Profile | null;
  startup: Startup; match?: Match; ai: AiStatus | null; mode: GenerationMode; setMode: (mode: GenerationMode) => void;
  onBack: () => void; onCreate: (founderId: string, override?: GenerationMode, consent?: boolean, projectIndex?: number) => void;
  generating: string | null; generationError: { founderId: string; message: string } | null; profileDirty: boolean;
}) {
  const [consent, setConsent] = useState(false);
  const [projectChoice, setProjectChoice] = useState(profile?.projects.length ? String(match?.projectEvidence[0]?.index ?? 0) : '');
  const selectedProject = projectChoice === '' ? undefined : profile?.projects[Number(projectChoice)];
  const contribution = profile ? contributionFor(profile, startup, selectedProject ? Number(projectChoice) : undefined) : null;
  const prepare = (founderId: string, override?: GenerationMode, allowAi?: boolean) => onCreate(founderId, override, allowAi, selectedProject ? Number(projectChoice) : undefined);
  const website = !startup.isDemo ? safeUrl(startup.website) : undefined;
  return <>
    <button className="text-button back-link" onClick={onBack}>Back to startup matches</button>
    <PageHeading eyebrow={`${startup.sector} · ${startup.location}`} title={startup.name} action={website && <a className="button secondary" href={website} target="_blank" rel="noreferrer">Visit company website</a>}>{startup.description}</PageHeading>
    <div className="detail-grid">
      <div className="stack">
        <section className="panel"><h2>Why you might be a fit</h2>{match ? <><p className="muted">Profile fit: <strong>{match.score}/100</strong></p><div className="score-breakdown">{match.breakdown.filter(item => item.requested > 0).map(item => <div className="score-dimension" key={item.dimension}><span>{item.label}</span><strong>{item.matchMode === 'any' ? (item.matched.length ? 'Acceptable option matched' : 'No acceptable option matched') : `${item.matched.length}/${item.requested} in common`}</strong><div className="score-track" aria-hidden="true"><div className="score-fill" style={{ width: `${item.fraction * 100}%` }} /></div></div>)}</div><ul className="reason-list">{match.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul></> : <p className="muted">This startup is outside your current filters. Clear the filters to see its matching reasons.</p>}<p className="help">These are potential connections to explore, not confirmed vacancies.</p></section>
        <section className="panel"><div className="section-heading"><div><h2>People to reach out to</h2><p className="muted">Choose a founder to prepare an editable email.</p></div></div>
          {profile && profile.projects.length > 0 ? <div className="stack"><label className="field"><span>Project to feature</span><select value={projectChoice} disabled={!!generating} onChange={event => setProjectChoice(event.target.value)}>{profile.projects.map((project, index) => <option key={index} value={index}>{project.name}</option>)}</select></label>{selectedProject && <div><p><strong>{selectedProject.name}</strong></p><p className="help">{selectedProject.summary}</p><p className="help">This project will be used even if it has no skill tags. Review its summary before sharing it with AI.</p></div>}</div> : <p className="help">No saved projects yet. This draft will use your reviewed background. Add a project to make the connection more concrete.</p>}
          <label className="field mode-field"><span>Drafting mode</span><select value={mode} disabled={!!generating} onChange={event => setMode(event.target.value as GenerationMode)}><option value="auto">Automatic — AI with template fallback</option><option value="ai">AI only</option><option value="template">Template only</option></select></label>
          {mode !== 'template' && !contribution && <Notice>There is not enough evidence for a useful project/company connection yet. Choose another project or add a factual example. You can explicitly choose Template only to prepare an introduction without a suggested contribution.</Notice>}
          {mode !== 'template' && contribution && <p className="help"><strong>Possible starting point:</strong> {contribution}. This is a proposal to review, not a confirmed company need.</p>}
          {mode !== 'template' && contribution && ai && !ai.available && <p className="help">AI is currently unavailable. Automatic mode can still create a clearly labelled template draft.</p>}
          {mode !== 'template' && <><label className="checkbox-row"><input type="checkbox" checked={consent} disabled={!!generating} onChange={event => setConsent(event.target.checked)} /><span>Allow selected headline and project text to be processed by Groq hosted AI. My name, contact details and PDF are not deliberately sent. I will remove private details from these fields. Free-plan rate limits apply.</span></label>{!consent && <p className="help">Allow AI processing above to enable generation, or choose Template only to continue without sharing text.</p>}</>}
          <div className="founder-list">{startup.founders.map(founder => <article className="founder-card" key={founder.id}>
            <div className="founder-heading"><div><h3>{founder.name}</h3><p className="small muted">Founder · {startup.name}</p></div>{startup.isDemo && <Pill tone="demo">Sample person</Pill>}</div>
            <dl className="contact-facts"><div><dt>Email</dt><dd>{founder.email ?? 'Not found in reviewed sources'}</dd></div><div><dt>Address evidence</dt><dd>{assessContact(founder).label}</dd></div><div><dt>Mailbox check</dt><dd>Not checked</dd></div></dl>
            <p className="help">{assessContact(founder).guidance}</p>
            {founder.emailNote && <p className="help">{founder.emailNote}</p>}
            {safeUrl(founder.emailSource) && <a href={safeUrl(founder.emailSource)} target="_blank" rel="noreferrer">View email source</a>}
            {generationError?.founderId === founder.id && <Notice kind="error" action={<button className="button secondary" disabled={!!generating || profileDirty} onClick={() => prepare(founder.id, 'template')}>Use a template instead</button>}>{generationError.message}</Notice>}
            <button className="button primary" disabled={!!generating || profileDirty || (mode !== 'template' && (!contribution || !consent))} onClick={() => prepare(founder.id, undefined, consent)} aria-label={`Create email draft for ${founder.name}`}>{generating === founder.id ? 'Preparing your draft…' : 'Create email draft'}</button>
          </article>)}</div>
          <p className="help">Nothing is sent. You will review the draft before copying it.</p>
        </section>
      </div>
      <aside className="stack detail-aside"><section className="panel"><h2>Company context</h2><dl className="contact-facts"><div><dt>Sector</dt><dd>{startup.sector}</dd></div><div><dt>Location</dt><dd>{startup.location}</dd></div></dl><h3>Relevant skills</h3><div className="tag-row">{startup.skills.map(skill => <Pill key={skill}>{skill}</Pill>)}</div>{startup.skillEvidenceNote && <p className="help">{startup.skillEvidenceNote}</p>}{startup.selectionReason && <><h3>Why this company</h3><p>{startup.selectionReason}</p></>}{startup.researchedAt && <p className="help">Sources reviewed {startup.researchedAt}</p>}</section>
        <section className="panel"><h2>Sources</h2>{startup.sources.length ? <ul className="source-list">{startup.sources.map((source, index) => <li key={index}>{safeUrl(source.url) ? <a href={safeUrl(source.url)} target="_blank" rel="noreferrer">{source.note}</a> : source.note}</li>)}</ul> : <p className="muted">Research sources have not been added to this fictional sample.</p>}{!startup.isDemo && <p className="help"><a href="/v1/research" target="_blank" rel="noreferrer">View dated syntax & domain-check report</a><br />Domain routing does not verify individual mailboxes.</p>}</section>
      </aside>
    </div>
  </>;
}
