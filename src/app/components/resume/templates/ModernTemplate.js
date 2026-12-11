function clean(value) { return typeof value === "string" || typeof value === "number" ? String(value).trim() : ""; }
function items(value) { return Array.isArray(value) ? value : []; }

export default function ModernTemplate({ profile = {} }) {
  const info = profile.personalInfo || {};
  const name = clean(info.fullName) || "Your Name";
  const headline = clean(profile.professionalHeadline) || "Professional headline";
  const summary = clean(profile.professionalSummary || profile.summary);
  const experience = items(profile.workExperience);
  const education = items(profile.education);
  const skills = items(profile.technicalSkills || profile.skills).map((item) => typeof item === "string" ? item : clean(item.name || item.skillName)).filter(Boolean);
  return <article className="mx-auto min-h-[1050px] max-w-[800px] bg-white p-10 text-slate-800 shadow-xl"><header className="border-b-4 border-blue-600 pb-6"><h1 className="text-4xl font-extrabold tracking-tight">{name}</h1><p className="mt-2 text-lg font-semibold text-blue-700">{headline}</p><p className="mt-3 text-sm text-slate-600">{[info.email, info.phone || info.mobile, info.location].map(clean).filter(Boolean).join(" · ")}</p></header>{summary ? <section className="py-6"><h2 className="text-sm font-bold uppercase tracking-widest text-blue-700">Profile</h2><p className="mt-2 whitespace-pre-line text-sm leading-6">{summary}</p></section> : null}<section className="py-4"><h2 className="text-sm font-bold uppercase tracking-widest text-blue-700">Experience</h2>{experience.map((job, i) => <div key={job.id || i} className="mt-4"><h3 className="font-bold">{clean(job.jobTitle || job.position || job.title)}</h3><p className="text-sm text-slate-600">{[job.companyName || job.company, job.startDate, job.endDate].map(clean).filter(Boolean).join(" · ")}</p><p className="mt-1 whitespace-pre-line text-sm">{clean(job.description || job.responsibilities)}</p></div>)}</section><section className="py-4"><h2 className="text-sm font-bold uppercase tracking-widest text-blue-700">Education</h2>{education.map((item, i) => <div key={item.id || i} className="mt-3"><h3 className="font-semibold">{clean(item.degree || item.qualification)}</h3><p className="text-sm text-slate-600">{[item.institution || item.school, item.endDate || item.year].map(clean).filter(Boolean).join(" · ")}</p></div>)}</section>{skills.length ? <section className="py-4"><h2 className="text-sm font-bold uppercase tracking-widest text-blue-700">Skills</h2><p className="mt-2 text-sm leading-7">{skills.join(" · ")}</p></section> : null}</article>;
}
