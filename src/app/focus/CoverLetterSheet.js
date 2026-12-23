export default function CoverLetterSheet({ letter, profile, todayStr }) {
  const personal = profile?.personalInfo || {};
  const fullName = personal.fullName || "Your Name";
  const contactLine = [personal.email, personal.mobile, personal.location||personal.city]
    .filter(Boolean)
    .join(" · ");
  const tplClass = `cs-letter-tpl-${letter.template || "classic"}`;

  return (
    <div
      className={`resume-paper resume-sheet cover-letter-sheet cs-letter-paper ${tplClass}`}
      style={{ "--letter-accent": letter.accentColor || "#2563eb" }}
    >
      <header className="cs-letter-header">
        <div>
          <h2>{fullName}</h2>
          <p>{profile?.professionalHeadline || letter.jobTitle || "Professional"}</p>
          {contactLine && <div className="resume-contact">{contactLine}</div>}
        </div>
        <span className="cs-letter-date">{todayStr}</span>
      </header>

      <div className="cs-letter-recipient">
        <strong>{letter.recipientName || letter.hiringManager || "Hiring Manager"}</strong>
        {letter.companyName && <p>{letter.companyName}</p>}
        {letter.jobTitle && <p className="cs-letter-subject">Re: Application for {letter.jobTitle}</p>}
      </div>

      <div className="cs-letter-body">
        <p>{letter.salutation || "Dear Hiring Manager,"}</p>
        {letter.opening && <p>{letter.opening}</p>}
        {letter.body && <p style={{ whiteSpace: "pre-line" }}>{letter.body}</p>}
        {letter.closing && <p>{letter.closing}</p>}
      </div>

      <footer className="cs-letter-signoff">
        <p>{letter.signOff || "Sincerely,"}</p>
        <strong>{fullName}</strong>
      </footer>
    </div>
  );
}

