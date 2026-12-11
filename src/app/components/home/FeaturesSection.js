const features = [
  { icon: "✦", title: "AI-powered resumes", text: "Turn your experience into a clear, structured resume that you can review and improve." },
  { icon: "▧", title: "Personal portfolio", text: "Present your skills, projects and achievements in a professional online portfolio." },
  { icon: "⌕", title: "Job discovery", text: "Explore opportunities and keep useful job listings together in one workspace." },
  { icon: "✓", title: "Application tracking", text: "Keep track of the applications you submit and the status updates you record." },
];

export default function FeaturesSection() {
  return (
    <section className="bg-slate-50 px-5 py-16 sm:px-8 lg:py-20"><div className="mx-auto max-w-7xl"><div className="mx-auto mb-10 max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Everything in one place</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Tools to move your career forward</h2><p className="mt-3 text-slate-600">Build your professional presence and organize your job search with CareerSphere.</p></div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{features.map((feature) => <article key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl text-blue-700" aria-hidden="true">{feature.icon}</span><h3 className="mt-5 font-bold text-slate-900">{feature.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{feature.text}</p></article>)}</div></div></section>
  );
}
