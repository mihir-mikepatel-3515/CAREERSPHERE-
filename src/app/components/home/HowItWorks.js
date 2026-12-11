const steps = [
  { number: "01", title: "Create your profile", text: "Add your personal details, education, work experience and skills." },
  { number: "02", title: "Review your information", text: "Check every detail and approve the information you want to use." },
  { number: "03", title: "Build your career assets", text: "Create a resume and portfolio from your approved profile details." },
  { number: "04", title: "Find and track jobs", text: "Explore opportunities and organize your applications in one place." },
];

export default function HowItWorks() {
  return (
    <section className="px-5 py-16 sm:px-8 lg:py-20"><div className="mx-auto max-w-7xl"><div className="mx-auto mb-10 max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Simple process</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">How CareerSphere works</h2></div><ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{steps.map((step) => <li key={step.number} className="rounded-2xl border border-slate-200 p-6"><span className="text-sm font-extrabold tracking-widest text-blue-700">{step.number}</span><h3 className="mt-4 font-bold text-slate-900">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p></li>)}</ol></div></section>
  );
}
