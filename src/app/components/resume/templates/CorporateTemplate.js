function str(value) { return typeof value === "string" || typeof value === "number" ? String(value).trim() : ""; }
function arr(value) { return Array.isArray(value) ? value : []; }

export default function CorporateTemplate({ profile = {} }) {
  const info = profile.personalInfo || {};
  const sections = [
    { title: "Professional Summary", entries: [str(profile.professionalSummary || profile.summary)].filter(Boolean) },
    { title: "Professional Experience", entries: arr(profile.workExperience).map((item) => ({ heading: str(item.jobTitle || item.position || item.title), sub: [item.companyName || item.company, item.startDate, item.endDate].map(str).filter(Boolean).join(" | "), body: str(item.description || item.responsibilities) })) },
    { title: "Education", entries: arr(profile.education).map((item) => ({ heading: str(item.degree || item.qualification), sub: [item.institution || item.school, item.endDate || item.year].map(str).filter(Boolean).join(" | ") })) },
  ];
  return <article className="mx-auto min-h-[1050px] max-w-[800px] bg-white p-12 text-slate-900 shadow-xl"><header className="border-b-2 border-slate-800 pb-5 text-center"><h1 className="text-3xl font-bold uppercase tracking-wide">{str(info.fullName) || "Your Name"}</h1><p className="mt-2 font-semibold text-slate-700">{str(profile.professionalHeadline)}</p><p className="mt-3 text-xs text-slate-600">{[info.email, info.phone || info.mobile, info.location].map(str).filter(Boolean).join(" | ")}</p></header>{sections.map((section) => section.entries.length ? <section key={section.title} className="py-5"><h2 className="border-b border-slate-400 pb-2 text-sm font-bold uppercase tracking-wider">{section.title}</h2>{section.entries.map((entry, i) => typeof entry === "string" ? <p key={i} className="mt-3 whitespace-pre-line text-sm leading-6">{entry}</p> : <div key={i} className="mt-4"><h3 className="text-sm font-bold">{entry.heading}</h3>{entry.sub ? <p className="mt-1 text-xs text-slate-600">{entry.sub}</p> : null}{entry.body ? <p className="mt-2 whitespace-pre-line text-sm leading-6">{entry.body}</p> : null}</div>)}</section> : null)}</article>;
}
