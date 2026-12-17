import { useRef, useState, type Dispatch, type SetStateAction, type FormEvent } from 'react';
import { splitTags, type Extraction, type ProfileFormData } from '../model';
import { Notice, PageHeading } from './ui';

type Props = {
  form: ProfileFormData; setForm: Dispatch<SetStateAction<ProfileFormData>>;
  extraction: Extraction | null; extracting: boolean; saving: boolean;
  reviewed: boolean; setReviewed: (value: boolean) => void;
  onUpload: (file: File) => void; onSave: (event: FormEvent<HTMLFormElement>) => void;
  onSample: () => void; canUseSample: boolean; saved: boolean; error: string | null; uploadError: string | null;
};

export default function ProfileForm(props: Props) {
  const { form, setForm, extraction, extracting, saving, reviewed, setReviewed } = props;
  const [method, setMethod] = useState<'upload' | 'manual'>('upload');
  const fileInput = useRef<HTMLInputElement>(null);
  const basicsAdded = [!!form.name.trim(), !!form.headline.trim(), splitTags(form.skills).length > 0].filter(Boolean).length;
  const field = (key: keyof Omit<ProfileFormData, 'projects'>, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const projectField = (key: string, fieldName: 'name' | 'summary' | 'skills', value: string) => setForm(previous => ({
    ...previous, projects: previous.projects.map(project => project.key === key ? { ...project, [fieldName]: value } : project),
  }));

  return <>
    <PageHeading eyebrow="Your profile" title={props.saved ? 'Keep your story up to date.' : 'Start with your background.'}
      action={props.canUseSample ? <button className="button secondary" type="button" onClick={() => { props.onSample(); setMethod('manual'); }}>Try a sample profile</button> : undefined}>
      Add what you have built and what you want to work on. We will use this to find relevant startups.
    </PageHeading>
    <form onSubmit={props.onSave} className="stack" aria-busy={saving || extracting}>
      <section className="panel">
        <div className="section-heading"><div><h2>Add your background</h2><p className="muted">Upload a PDF résumé or enter your details below. English OCR can read up to three scanned pages.</p></div></div>
        <div className="segmented" role="tablist" aria-label="Add your background" onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 'upload' : event.key === 'End' ? 'manual' : method === 'upload' ? 'manual' : 'upload';
          setMethod(next); document.getElementById(`${next}-tab`)?.focus();
        }}>
          <button type="button" role="tab" tabIndex={method === 'upload' ? 0 : -1} aria-selected={method === 'upload'} aria-controls="background-upload" id="upload-tab" onClick={() => setMethod('upload')}>Upload PDF</button>
          <button type="button" role="tab" tabIndex={method === 'manual' ? 0 : -1} aria-selected={method === 'manual'} aria-controls="background-manual" id="manual-tab" onClick={() => setMethod('manual')}>Enter details</button>
        </div>
        {method === 'upload' ? <div id="background-upload" role="tabpanel" aria-labelledby="upload-tab">
          <div className="upload-area" onDragOver={event => event.preventDefault()} onDrop={event => {
            event.preventDefault(); if (!extracting && event.dataTransfer.files[0]) props.onUpload(event.dataTransfer.files[0]);
          }}>
            <span className="file-symbol" aria-hidden="true"><svg viewBox="0 0 32 38" fill="none"><path d="M7 2h13l7 7v26H5V2h2Zm13 0v9h7M10 18h12m-12 5h12m-12 5h7" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg><span>PDF</span></span>
            <strong>{extracting ? 'Reading your résumé…' : extraction ? 'Résumé text extracted' : 'Choose a résumé or drop it here'}</strong>
            <p className="muted">PDF only, up to 5 MB and 10 pages. Up to 3 scanned pages can use English OCR. The uploaded file is not stored.</p>
            <input ref={fileInput} className="visually-hidden" type="file" id="resume-pdf" accept="application/pdf,.pdf" aria-label="Choose résumé PDF"
              tabIndex={-1} disabled={extracting || saving} onChange={event => { const file = event.target.files?.[0]; if (file) props.onUpload(file); event.target.value = ''; }} />
            <button className="button secondary" type="button" disabled={extracting || saving} onClick={() => fileInput.current?.click()}>{extracting ? 'Extracting text…' : extraction ? 'Choose another PDF' : 'Choose PDF'}</button>
          </div>
        </div> : <div id="background-manual" role="tabpanel" aria-labelledby="manual-tab"><p className="help">No résumé needed. Fill in the profile below; only your name, background, and skills are required.</p></div>}
        {props.uploadError && <div className="extraction-review"><Notice kind="error">{props.uploadError}</Notice></div>}
        {extraction && <div className="extraction-review">
          <Notice>We suggested a name and skills from {extraction.pages} {extraction.pages === 1 ? 'page' : 'pages'}. {extraction.method === 'pdf-ocr-and-rules' && `English OCR read ${extraction.ocrPages} scanned page(s); check recognition errors carefully. `}Review them below and add your background, preferences, and projects.</Notice>
          <details><summary>Review extracted text and suggestions</summary>
            <div className="extracted-text">{extraction.text}</div>
            {extraction.fieldEvidence.length > 0 && <ul className="evidence-list">{extraction.fieldEvidence.map((evidence, index) => <li key={index}><strong>{evidence.value}</strong><p>{evidence.excerpt}</p></li>)}</ul>}
          </details>
        </div>}
      </section>

      <section className="panel">
        <div className="section-heading"><div><h2>Your profile</h2><p className="muted">Use details you would be comfortable putting in an outreach email.</p></div><div className="profile-basics" role="status"><span>{basicsAdded} of 3 basics added</span><div aria-hidden="true">{[0, 1, 2].map(index => <i key={index} className={index < basicsAdded ? 'is-added' : ''} />)}</div></div></div>
        <div className="form-grid">
          <label className="field"><span>Your name *</span><input name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={event => field('name', event.target.value)} placeholder="e.g. Joshna Waikar" /></label>
          <label className="field full"><span>A little about your background *</span><textarea name="headline" required maxLength={240} rows={3} value={form.headline} onChange={event => field('headline', event.target.value)} placeholder="What do you build, and what experience would you like a founder to know about?" /><span className="help">Keep it factual. This introduction may appear in your email.</span></label>
          <label className="field full"><span>Your skills *</span><input name="skills" required maxLength={2500} value={form.skills} onChange={event => field('skills', event.target.value)} placeholder="e.g. TypeScript, Node.js, PostgreSQL" /><span className="help">Separate skills with commas. Add up to 30.</span></label>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading"><div><h2>What are you looking for?</h2><p className="muted">Optional preferences help us rank your matches.</p></div></div>
        <div className="form-grid">
          <label className="field"><span>Roles you are interested in</span><input name="targetRoles" maxLength={2500} value={form.targetRoles} onChange={event => field('targetRoles', event.target.value)} placeholder="e.g. Backend Engineer, Full Stack Engineer" /></label>
          <label className="field"><span>Preferred locations</span><input name="preferredLocations" maxLength={2500} value={form.preferredLocations} onChange={event => field('preferredLocations', event.target.value)} placeholder="e.g. Bengaluru, Remote" /></label>
          <label className="field full"><span>Interests or sectors</span><input name="interests" maxLength={2500} value={form.interests} onChange={event => field('interests', event.target.value)} placeholder="e.g. payments, AI, developer tools" /></label>
        </div><p className="help">Use commas to separate preferences. Roles and locations are alternatives: any one match satisfies that preference. These influence ranking; you can apply stricter filters on the matches page.</p>
      </section>

      <section className="panel">
        <div className="section-heading"><div><h2>Projects you can talk about</h2><p className="muted">Give your email a concrete example of what you have built.</p></div><span className="small muted">Optional</span></div>
        {form.projects.length === 0 && <p className="help project-empty">A project can make your outreach more specific. Add one now, or continue without it.</p>}
        <div className="stack">{form.projects.map((project, index) => <fieldset className="project-form" key={project.key}>
          <legend>Project {index + 1}</legend>
          <div className="project-heading"><strong>Project details</strong><button className="text-button" type="button" aria-label={`Remove project ${project.name || index + 1}`} onClick={() => setForm(previous => ({ ...previous, projects: previous.projects.filter(p => p.key !== project.key) }))}>Remove</button></div>
          <div className="form-grid">
            <label className="field"><span>Project name *</span><input required maxLength={120} value={project.name} onChange={event => projectField(project.key, 'name', event.target.value)} /></label>
            <label className="field"><span>Skills used</span><input maxLength={2500} value={project.skills} onChange={event => projectField(project.key, 'skills', event.target.value)} placeholder="e.g. Node.js, Redis" /></label>
            <label className="field full"><span>What did you build? *</span><textarea required rows={3} maxLength={1200} value={project.summary} onChange={event => projectField(project.key, 'summary', event.target.value)} placeholder="Describe your actual contribution. Include results only if you can support them." /></label>
          </div>
        </fieldset>)}</div>
        <button className="button secondary" type="button" disabled={form.projects.length >= 10 || saving} onClick={() => setForm(previous => ({ ...previous, projects: [...previous.projects, { key: crypto.randomUUID(), name: '', summary: '', skills: '' }] }))}>Add a project</button>
      </section>

      {extraction && <label className="checkbox-row"><input type="checkbox" required checked={reviewed} onChange={event => setReviewed(event.target.checked)} /><span>I have reviewed the extracted name and skills and checked the profile for accuracy.</span></label>}
      {props.error && <Notice kind="error">{props.error}</Notice>}
      <div className="form-footer"><p className="help">You can update your profile later. Saved emails keep their original details.</p><button className="button primary" type="submit" disabled={saving || extracting}>{saving ? 'Saving profile…' : 'Save profile & find matches'}</button></div>
    </form>
  </>;
}
