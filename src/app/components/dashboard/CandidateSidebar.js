"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["Overview", "/candidate/dashboard", "⌂"],
  ["My Profile", "/candidate/profile", "◉"],
  ["Resume / CV Builder", "/candidate/resume", "▤"],
  ["Portfolio", "/candidate/portfolio", "▧"],
  ["Find Jobs", "/candidate/jobs", "⌕"],
  ["Saved Jobs", "/candidate/saved-jobs", "☆"],
  ["Saved Searches & Alerts", "/candidate/saved-searches", "✉"],
  ["Applications", "/candidate/applications", "✓"],
  ["Settings", "/candidate/settings", "⚙"],
];

export default function CandidateSidebar({ onNavigate, className = "" }) {
  const pathname = usePathname();
  return (
    <aside className={`flex h-full flex-col bg-slate-950 px-4 py-6 text-white ${className}`}>
      <Link href="/candidate/dashboard" className="mb-8 flex items-center gap-3 px-2" onClick={onNavigate}>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-black">C</span>
        <span className="text-lg font-bold">CareerSphere</span>
      </Link>
      <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Candidate workspace</p>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Candidate navigation">
        {links.map(([label, href, icon]) => {
          const active = pathname === href || (href !== "/candidate/dashboard" && pathname.startsWith(`${href}/`));
          return <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}><span className="w-5 text-center text-base" aria-hidden="true">{icon}</span>{label}</Link>;
        })}
      </nav>
      <Link href="/" className="mt-6 rounded-xl border border-white/15 px-3 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white">← Back to website</Link>
    </aside>
  );
}
