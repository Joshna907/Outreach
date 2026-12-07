import '../showcase.css';

export default function ProductShowcase() {
  return <figure className="product-showcase" aria-label="Illustrative outreach workspace with fictional candidate and company">
    <div className="showcase-chrome"><div className="showcase-dots" aria-hidden="true"><i /><i /><i /></div><span>Outreach / Your workspace</span><span className="showcase-demo">Illustrative demo</span></div>
    <div className="showcase-nav" aria-hidden="true"><span className="showcase-wordmark">Outreach.</span><span>Your profile</span><span className="showcase-nav-active">Startup matches</span><span>Saved drafts</span><span className="showcase-user">DC</span></div>
    <div className="showcase-main">
      <div className="showcase-heading"><div><span className="showcase-kicker">A MORE PERSONAL STARTING POINT</span><h3>A reason to reach out.</h3></div><span className="showcase-context">Grounded in your background</span></div>
      <div className="showcase-grid">
        <div className="showcase-context-column">
          <div className="showcase-profile"><span className="showcase-avatar" aria-hidden="true">DC</span><div><strong>Demo Candidate</strong><p>Backend tools &amp; automation</p></div><div className="showcase-skills"><span>Node.js</span><span>TypeScript</span></div><p className="showcase-project"><span>PROOF OF WORK</span>Task Queue · A personal automation project</p></div>
          <div className="showcase-company"><div className="showcase-company-title"><span aria-hidden="true">dp</span><div><strong>Demo Payments</strong><p>Fintech · Bengaluru</p></div><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 8 3 3 5-6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg></div><p>Payment workflow tools for small businesses.</p><div className="showcase-reasons"><span>THE CONNECTION</span><p>Shared skill: Node.js</p><p>Related work: workflow automation</p></div></div>
        </div>
        <div className="showcase-email"><div className="showcase-email-heading"><span>Your introduction</span><span>Draft to review</span></div><div className="showcase-email-meta"><p><span>To</span>Demo Founder A <small>· Email not researched</small></p><p><span>Subject</span>Exploring opportunities at Demo Payments</p></div><div className="showcase-email-body"><p>Hi Demo Founder A,</p><p>I built a Node.js task queue. Your payment workflow tools caught my interest.</p><p>Could that experience be useful to your team?</p><p className="showcase-signature">Demo Candidate</p></div><div className="showcase-review"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 13 4v4c0 3-5 6-5 6S3 11 3 8V4l5-2.2Z" stroke="currentColor" /><path d="m5.5 7.5 1.7 1.7 3.3-3.4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg><span>Review the facts. Make it sound like you.</span></div></div>
      </div>
    </div>
    <figcaption className="showcase-footnote"><span>Fictional candidate and company</span><span>No emails are sent.</span></figcaption>
  </figure>;
}
