const numberFormat = new Intl.NumberFormat("en-IN");

export default function AdminStats({ items = [] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-slate-500">{item.label}</p>
            {item.icon ? <span className="text-xl text-blue-600" aria-hidden="true">{item.icon}</span> : null}
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{typeof item.value === "number" ? numberFormat.format(item.value) : item.value ?? "—"}</p>
          {item.note ? <p className="mt-2 text-xs text-slate-500">{item.note}</p> : null}
        </article>
      ))}
    </div>
  );
}
