import { useEffect, useRef, useState } from 'react';
import '../landing.css';
import ProductShowcase from './ProductShowcase';

const faqs = [
  { question: 'What does Outreach help me do?', answer: 'Add your background, explore relevant startup matches, and prepare a personal introduction. Review and edit every draft before copying it to your email app.' },
  { question: 'Do I need a résumé to get started?', answer: 'No. Upload a text PDF or an English scanned PDF (up to three scanned pages), or enter your background, skills, and projects manually. Review extracted details, especially OCR spellings, before saving.' },
  { question: 'Does this send emails for me?', answer: 'No. You can edit, save, review, and copy each email. Sending stays with you, and this assignment demo does not email founders.' },
  { question: 'Are the startups and founders in this demo real?', answer: 'The workspace contains ten researched companies with Indian operations or teams, source links and twelve selected founders. Five addresses have publication evidence; individual mailbox deliverability has not been verified. Landing-page previews use fictional examples.' },
  { question: 'Can I use AI without an API key?', answer: 'You do not need to provide a key as a visitor. The server connects to GPT-OSS through a Groq Free-plan account. Your browser downloads no model. You choose whether to share selected profile text, and rate limits apply.' },
  { question: 'What happens if AI drafting is unavailable?', answer: 'Automatic mode can create a template draft instead. The workspace clearly labels which method was used. You can also choose AI-only or template-only mode.' },
];

function SignalMark({ className = '' }: { className?: string }) {
  return <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M8 21V11m8 15V6m8 15V11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><circle cx="16" cy="6" r="3" fill="currentColor" /></svg>;
}

function WorkflowPreview({ kind }: { kind: 'profile' | 'match' | 'email' }) {
  return <div className={`workflow-visual workflow-visual-${kind}`} aria-hidden="true">
    {kind === 'profile' ? <div className="workflow-document">
      <div className="workflow-document-top"><span className="workflow-file-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M7 3h7l4 4v14H6V3h1Zm7 0v5h4M9 12h6m-6 4h4" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg></span><div><strong>Your proof of work</strong><span>More than a job title</span></div></div>
      <div className="workflow-field"><span>Skills you bring</span><div className="workflow-skill-tags"><b>Node.js</b><b>TypeScript</b></div></div>
      <div className="workflow-field"><span>Something you built</span><strong>A workflow automation project</strong><i className="workflow-line" /><i className="workflow-line workflow-line-short" /></div>
    </div> : kind === 'match' ? <div className="workflow-match-scene">
      <div className="workflow-match-source"><SignalMark /><span>Your background</span></div><div className="workflow-match-bridge" />
      <div className="workflow-company"><div className="workflow-company-top"><span className="workflow-company-icon">dp</span><div><strong>Demo Payments</strong><span>Illustrative startup</span></div></div><div className="workflow-fit"><span>Why you could fit</span><p><svg viewBox="0 0 16 16" fill="none"><path d="m4 8 3 3 5-6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>Node.js in common</p><p><svg viewBox="0 0 16 16" fill="none"><path d="m4 8 3 3 5-6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>Related work in automation</p></div></div>
    </div> : <div className="workflow-email"><div className="workflow-email-toolbar"><svg viewBox="0 0 20 16" fill="none"><rect x="1" y="1" width="18" height="14" rx="2" stroke="currentColor" /><path d="m2 3 8 6 8-6" stroke="currentColor" /></svg><span>A first introduction</span><span className="workflow-draft-label">Draft</span></div><div className="workflow-email-content"><strong>From what you have built.</strong><p>I built a workflow automation project using Node.js. Your work on payment workflows caught my interest.</p><div className="workflow-edit-line"><span>Make it sound like you.</span><i /></div></div><div className="workflow-review"><span>Review. Edit. Make it yours.</span><svg viewBox="0 0 16 16" fill="none"><path d="m4 8 3 3 5-6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></div></div>}
  </div>;
}

export default function LandingPage() {
  const [paused, setPaused] = useState(false);
  const journeyRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const revealRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const journey = journeyRef.current;
    const scene = sceneRef.current;
    if (!journey || !scene) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reveal = revealRef.current;
    const revealContent = reveal?.querySelector<HTMLElement>('.reveal-content');
    const product = reveal?.querySelector<HTMLElement>('.product-showcase');
    const productStage = reveal?.querySelector<HTMLElement>('.showcase-stage');
    let frame = 0;
    let renderedProgress: number | undefined;
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const ease = (value: number) => value * value * (3 - 2 * value);
    const update = () => {
      frame = 0;
      const inset = Number.parseFloat(window.getComputedStyle(scene).top) || 0;
      const travel = Math.max(1, journey.offsetHeight - scene.offsetHeight - inset * 2);
      const target = clamp(-journey.getBoundingClientRect().top / travel);
      const progress: number = paused || reduced.matches || renderedProgress === undefined
        ? target : renderedProgress + (target - renderedProgress) * .16;
      renderedProgress = progress;
      const departure = ease(clamp((progress - .15) / .40));
      const arrival = ease(clamp((progress - .35) / .43));
      // Give the disk its own full-length path: enter below the frame,
      // pass behind the workspace, then clear the top before unpinning.
      const orbitRise = ease(clamp((progress - .25) / .34));
      const orbitExit = ease(clamp((progress - .83) / .17));
      const orbitDiameter = scene.querySelector<HTMLElement>('.reveal-orbit')?.offsetWidth ?? scene.offsetWidth;
      const orbitStart = scene.offsetHeight * .95;
      const orbitHold = scene.offsetHeight * .16;
      const orbitEnd = -orbitDiameter - 80;
      const set = (key: string, value: string | number) => scene.style.setProperty(key, String(value));
      set('--journey-progress', progress);
      set('--hero-opacity', 1 - departure);
      set('--copy-y', `${-departure * 65}px`);
      set('--copy-blur', `${departure * 4}px`);
      set('--landscape-y', `${departure * 20}%`);
      set('--landscape-scale', 1.025 + departure * .10);
      set('--landscape-opacity', 1 - ease(clamp((progress - .32) / .48)) * .97);
      set('--signal-y', `${-departure * 165}px`);
      set('--signal-opacity', 1 - ease(clamp((progress - .25) / .35)));
      set('--reveal-opacity', arrival);
      set('--reveal-y', `${(1 - arrival) * 85}px`);
      set('--orbit-y', `${orbitStart + (orbitHold - orbitStart) * orbitRise + (orbitEnd - orbitHold) * orbitExit}px`);
      set('--product-tilt', `${(1 - arrival) * 6}deg`);
      journey.style.setProperty('--showcase-offset', `${travel * .72}px`);
      if (heroRef.current) heroRef.current.inert = !reduced.matches && departure > .85;
      if (revealRef.current) revealRef.current.inert = !reduced.matches && arrival < .5;
      if (Math.abs(target - progress) > .0002) frame = window.requestAnimationFrame(update);
    };
    const requestUpdate = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const fitReveal = () => {
      if (!reveal || !revealContent) return;
      const styles = window.getComputedStyle(reveal);
      const available = scene.clientHeight - Number.parseFloat(styles.paddingTop) - Number.parseFloat(styles.paddingBottom);
      if (!product || !productStage) return;
      const headerHeight = revealContent.offsetHeight - productStage.offsetHeight;
      const productSpace = Math.max(0, available - headerHeight - 80);
      const scale = reduced.matches ? 1 : Math.min(1, productSpace / Math.max(1, product.offsetHeight));
      scene.style.setProperty('--product-fit', String(scale));
      scene.style.setProperty('--showcase-height', `${product.offsetHeight * scale}px`);
    };
    const resized = () => { fitReveal(); requestUpdate(); };
    const observer = new ResizeObserver(fitReveal);
    observer.observe(scene);
    if (revealContent) observer.observe(revealContent);
    if (product) observer.observe(product);
    fitReveal();
    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', resized);
    reduced.addEventListener('change', resized);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', resized);
      reduced.removeEventListener('change', resized);
      observer.disconnect();
    };
  }, [paused]);

  return <div className={`landing-page cinematic-page${paused ? ' motion-paused' : ''}`}>
    <a className="skip-link" href="#landing-main" onClick={event => { event.preventDefault(); document.getElementById('landing-main')?.focus(); }}>Skip to main content</a>
    <main id="landing-main" tabIndex={-1}>
      <div className="hero-journey" ref={journeyRef}>
      <div className="journey-anchor" id="inside" aria-hidden="true" />
      <div className="scene-frame" ref={sceneRef}>
        <header className="landing-nav">
          <a className="landing-brand" href="#home" aria-label="Startup Outreach home"><SignalMark /><span>Outreach<span className="brand-period">.</span></span></a>
          <nav aria-label="Landing page navigation"><a href="#how-it-works">How it works</a><a href="#inside">The workspace</a><a href="#faq">FAQ</a></nav>
          <a className="landing-button landing-button-small" href="#profile">Open workspace</a>
        </header>
        <section ref={heroRef} className="landing-hero" aria-labelledby="landing-title">
          <div className="hero-environment" aria-hidden="true"><img className="hero-landscape" src="/images/outreach-valley-v1.png" alt="" fetchPriority="high" decoding="async" /><div className="hero-shade" /><div className="hero-ember-glow" /></div>
          <div className="hero-signal" aria-hidden="true"><span className="signal-aura" /><span className="signal-trail" /><span className="signal-core" /><span className="signal-tip" /></div>
          <div className="landing-hero-copy">
            <p className="hero-badge">Built for thoughtful career moves</p>
            <h1 id="landing-title" tabIndex={-1}>Your work.<br />The right people.<br />A better introduction.</h1>
            <p className="landing-lead">Find startup teams in India that fit your skills.<br /> Start a conversation only you could write.</p>
            <div className="landing-actions"><a className="landing-button" href="#profile">Find your next team</a></div>
          </div>
          <div className="hero-bottom"><span>SCROLL TO FIND YOUR NEXT CONNECTION</span><button type="button" className="motion-toggle" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Full motion' : 'Reduce motion'}</button></div>
        </section>
      <section ref={revealRef} className="landing-reveal" aria-labelledby="inside-title">
        <div className="reveal-horizon" aria-hidden="true" />
        <div className="reveal-orbit" aria-hidden="true" />
        <div className="landing-width reveal-content">
          <p className="landing-eyebrow">Thoughtful outreach, in one place</p>
          <h2 id="inside-title" tabIndex={-1}>Your work. The right people.<br /><em>A conversation worth starting.</em></h2>
          <div className="showcase-stage"><ProductShowcase /></div>
        </div>
        <div className="showcase-action"><a className="landing-button showcase-open" href="#profile">Explore the workspace</a></div>
      </section>
      </div>
      </div>

      <section className="landing-section landing-width workflow-section" id="how-it-works" aria-labelledby="how-title">
        <div className="workflow-heading"><div><p className="landing-eyebrow">A more intentional way to reach out</p><h2 id="how-title" tabIndex={-1}>Start with your work.<br /><em>Find your connection.</em></h2></div><p>A relevant team. A real reason to reach out. An introduction that sounds like you.</p></div>
        <div className="landing-steps">
          <article><WorkflowPreview kind="profile" /><div className="workflow-step-copy"><span className="landing-step-label">Your background</span><h3>Bring something real.</h3><p>Add your résumé, skills, and projects. Choose the work you want your next team to know you for.</p></div></article>
          <article><WorkflowPreview kind="match" /><div className="workflow-step-copy"><span className="landing-step-label">Your matches</span><h3>See the connection.</h3><p>Explore relevant startups and the reasons behind each match. Understand the fit before you write.</p></div></article>
          <article><WorkflowPreview kind="email" /><div className="workflow-step-copy"><span className="landing-step-label">Your introduction</span><h3>Keep it in your voice.</h3><p>Start with a draft grounded in your background. Review, edit, and copy it when you are ready.</p></div></article>
        </div>
        <div className="workflow-section-bottom"><p>Illustrative workflow. Every introduction stays in your hands.</p><a className="landing-button" href="#profile">Build your profile</a></div>
      </section>

      <section className="landing-section landing-width landing-faq" id="faq" aria-labelledby="faq-title">
        <div className="faq-intro"><h2 id="faq-title" tabIndex={-1}>Questions</h2><p>A few short answers before your next introduction.</p></div>
        <div className="landing-faq-list">{faqs.map(faq => <details name="outreach-faq" key={faq.question}><summary><span>{faq.question}</span><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg></summary><p>{faq.answer}</p></details>)}</div>
      </section>
      <section className="landing-closing"><div className="closing-halo" aria-hidden="true" /><div className="landing-width"><p className="landing-eyebrow">Make your next introduction count</p><h2>Let your work<br /><em>start the conversation.</em></h2><p>Add your background and prepare your first outreach draft.</p><a className="landing-button" href="#profile">Build your profile</a><p className="landing-prototype-note">No signup needed · Review and copy · No automatic sending</p></div></section>
    </main>
    <footer className="landing-footer" aria-label="Site footer">
      <div className="footer-art" aria-hidden="true"><img src="/images/outreach-footer-v1.png" alt="" loading="lazy" decoding="async" /></div>
      <div className="footer-content">
        <div className="footer-grid">
          <div className="footer-intro">
            <a className="landing-brand" href="#home" aria-label="Startup Outreach home"><SignalMark /><span>Outreach.</span></a>
            <p>Your work deserves the right audience. Find a relevant startup team and make an introduction with something real behind it.</p>
            <a className="footer-start" href="#profile">Start your next conversation</a>
          </div>
          <nav className="footer-column" aria-label="Your workspace"><h2>Your workspace</h2><a href="#profile">Your profile</a><a href="#matches">Startup matches</a><a href="#drafts">Saved drafts</a></nav>
          <nav className="footer-column" aria-label="Explore Outreach"><h2>Explore</h2><a href="#how-it-works">How it works</a><a href="#inside">The workspace</a><a href="#faq">Questions &amp; answers</a></nav>
          <div className="footer-column footer-principles"><h2>Our approach</h2><p>Your facts first.</p><p>Your own voice.</p><p>Your final say.</p></div>
        </div>
        <div className="footer-bottom"><span>An early prototype. Built for thoughtful outreach.</span><span>© {new Date().getFullYear()} Outreach.</span></div>
        <p className="footer-demo-note">A small, sourced Indian startup sample. Published addresses are not verified mailboxes. No emails are sent.</p>
      </div>
    </footer>
  </div>;
}
