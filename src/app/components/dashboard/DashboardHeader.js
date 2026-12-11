"use client";

export default function DashboardHeader({ title = "Welcome back", subtitle = "Here is what is happening with your career today.", name = "Candidate", actions }) {
  const initial = String(name || "C").trim().charAt(0).toUpperCase();
  return (
    <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div><p className="text-sm font-medium text-blue-700">Candidate workspace</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}{title === "Welcome back" && name ? `, ${name}` : ""}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></div>
      <div className="flex items-center gap-3">{actions}<span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-800">{initial}</span></div>
    </header>
  );
}
