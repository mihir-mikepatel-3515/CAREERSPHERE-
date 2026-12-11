function value(input) { return typeof input === "string" || typeof input === "number" ? String(input).trim() : ""; }
function rows(input) { return Array.isArray(input) ? input : []; }

export default function MinimalTemplate({ profile = {} }) {
  const info = profile.personalInfo || {};
  const name = value(info.fullName) || "Your Name";
  const sections = [
    { title: "Summary", content: value(profile.professionalSummary || profile.summary) },
    { title: "Experience", content: rows(profile.workExperience).map((item) => [item.jobTitle || item.position, item.companyName || item.company, item.description].map(value).filter(Boolean).join(" — ")).filter(Boolean) },
    { title: "Education", content: rows(profile.education).map((item) => [item.degree || item.qualification, item.institution || item.school, item.endDate].map(value).filter(Boolean).join(" · ")).filter(Boolean) },
    { title: "Skills", content: rows(profile.technicalSkills || profile.skills).map((item) => value(typeof item === "string" ? item : item.name || item.skillName)).filter(Boolean) },
  ];
  return <article className="mx-auto min-h-[1050px] max-w-[800px] bg-white px-12 py-14 text-slate-800 shadow-xl"><header className="border-b border-slate-300 pb-7"><h1 className="text-4xl font-light tracking-tight">{name}</h1><p className="mt-2 text-base text-slate-600">{value(profile.professionalHeadline)}</p><p className="mt-4 text-xs leading-6 text-slate-500">{[info.email, info.phone || info.mobile, info.location].map(value).filter(Boolean).join(" | ")}</p></header>{sections.map((section) => { const hasContent = Array.isArray(section.content) ? section.content.length : section.content; return hasContent ? <section key={section.title} className="border-b border-slate-200 py-6"><h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">{section.title}</h2>{Array.isArray(section.content) ? <ul className="mt-3 space-y-2 text-sm">{section.content.map((item, i) => <li key={i}>{item}</li>)}</ul> : <p className="mt-3 whitespace-pre-line text-sm leading-6">{section.content}</p>}</section> : null; })}</article>;
}
