export default function StatsCard({ title, value = 0, description, icon, href, accent = "blue" }) {
  const accents = { blue: "bg-blue-50 text-blue-700", violet: "bg-violet-50 text-violet-700", emerald: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700" };
  const content = <><div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-slate-500">{title}</p>{icon ? <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${accents[accent] || accents.blue}`} aria-hidden="true">{icon}</span> : null}</div><p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{value}</p>{description ? <p className="mt-1 text-xs text-slate-500">{description}</p> : null}</>;
  const classes = "block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md";
  return href ? <a href={href} className={classes}>{content}</a> : <article className={classes}>{content}</article>;
}
