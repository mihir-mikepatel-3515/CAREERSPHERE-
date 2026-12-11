export default function ProfileProgress({ value = 0, title = "Profile completion", description, showValue = true }) {
  const progress = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-slate-900">{title}</h3>{showValue ? <span className="text-sm font-bold tabular-nums text-blue-700">{progress}%</span> : null}</div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${progress}%` }} /></div>
      {description ? <p className="mt-3 text-sm text-slate-500">{description}</p> : null}
    </section>
  );
}
