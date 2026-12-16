const steps = [
  {
    number: "01",
    title: "Build your Master Profile",
    text: "Start manually, paste career notes, or upload an existing PDF/DOCX CV.",
  },
  {
    number: "02",
    title: "Review & approve AI suggestions",
    text: "Check every extracted field and approve only accurate career history.",
  },
  {
    number: "03",
    title: "Customize resumes & letters",
    text: "Pick from all templates, reorder sections live, and create job-specific versions.",
  },
  {
    number: "04",
    title: "Export, publish & track",
    text: "Download PDF or Word (.doc), publish a live portfolio website, and track job applications.",
  },
];

export default function HowItWorks() {
  return (
    <section className="cs-home-band">
      <div className="cs-home-inner">
        <div className="section-heading">
          <span className="section-eyebrow">SIMPLE WORKFLOW</span>
          <h2>How CareerSphere works</h2>
          <p>One approved source of truth powering every career asset.</p>
        </div>

        <ol className="cs-home-grid-4 cs-home-steps">
          {steps.map((step) => (
            <li key={step.number} className="cs-home-card">
              <span className="cs-home-step-num">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
