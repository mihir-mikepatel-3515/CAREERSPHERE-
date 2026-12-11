export default function AdminHeader({ title = "Admin overview", description = "Manage your CareerSphere workspace.", actions, userName = "Administrator" }) {
  return (
    <header className="mb-7 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">CareerSphere / Admin</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <div className="flex items-center gap-3">
        {actions}
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white" aria-label={userName}>{userName.trim().charAt(0).toUpperCase()}</span>
      </div>
    </header>
  );
}
