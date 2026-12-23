import Link from "next/link";
import { ArrowRight, Check, FileText, Globe, Lock, Mail, Sparkles } from "lucide-react";
import DownloadPdf from "./DownloadPdf";
import { downloadPortfolioHtml } from "@/lib/portfolioExport";
import s from "./Focus.module.css";

export function NextStep({ message, href, action }) {
  return <aside className={s.nextStep}>
    <Sparkles size={18} aria-hidden="true" />
    <span>{message}</span>
    <Link href={href}>{action} <ArrowRight size={15} /></Link>
  </aside>;
}

export function Empty({ icon: Icon, children, href, action }) {
  return <div className={s.empty}>
    <Icon size={28} aria-hidden="true" />
    <p>{children}</p>
    <Link href={href}>{action} →</Link>
  </div>;
}

export function Strength({ label, percent, hint, onHint }) {
  return <div className={s.strength}>
    <strong>{label} · {percent}%</strong>
    <progress aria-label={label} max="100" value={percent} />
    {hint && <button type="button" onClick={onHint}>{hint} →</button>}
  </div>;
}

export function Journey({
  progress,
  profile,
  docs = [],
  coverLetters = [],
  portfolios = [],
}) {
  const unlocked = Boolean(progress?.resumeUnlocked);
  const pct = Math.min(100, Math.max(0, Number(progress?.percentage) || 0));
  const latestDoc = docs[0] || null;
  const savedLetters = coverLetters.filter((item) => item?.body?.trim() || item?.title?.trim());
  const latestLetter = savedLetters[0] || null;
  const publishedPortfolio = portfolios.find((item) => item?.publicSlug && item?.publishedAt) || null;
  const latestPortfolio = publishedPortfolio || portfolios[0] || null;
  const candidateName = profile?.personalInfo?.fullName || "";

  return (
    <section className={s.box} aria-label="Career journey">
      <h2>Your Career Journey</h2>
      {unlocked&&<NextStep message="Continue your journey"
        href={!latestDoc?"/candidate/resume":!latestLetter?"/candidate/cover-letters?resumeId="+encodeURIComponent(latestDoc.id):!publishedPortfolio?"/candidate/portfolio":"/candidate/jobs"}
        action={!latestDoc?"Create a resume or CV":!latestLetter?"Match a cover letter":!publishedPortfolio?"Publish your portfolio":"Find jobs"}/>}

      {/* Stage 1 — Build Master Profile */}
      <div className={s.stageCard}>
        <div className={s.stageHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className={unlocked ? s.stageCheckDone : s.stageNum}>
              {unlocked ? <Check size={16} aria-label="Complete" /> : "1"}
            </span>
            <div>
              <small className={s.stageEyebrow}>STAGE 1 — BUILD MASTER PROFILE</small>
              <strong style={{ display: "block", fontSize: 16 }}>Master Profile</strong>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span className={s.gateBadge}>{pct}% complete</span>
            <Link className={s.primary} href="/candidate/profile">
              {unlocked ? "Edit Profile →" : "Complete Master Profile →"}
            </Link>
          </div>
        </div>
        <div className={s.gateBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={s.gateFill} style={{ width: `${pct}%` }} />
        </div>
        {!unlocked && (
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
            Reach 50% profile completion to unlock your Career Kit.
          </p>
        )}
      </div>

      {/* Stage 2 — Your Career Kit */}
      <div style={{ display: "grid", gap: 12 }}>
        <small className={s.stageEyebrow}>STAGE 2 — CREATE YOUR CAREER KIT</small>
        <div className={s.kitGrid}>
          {/* Resume / CV Card */}
          <article className={s.kitCard} data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <FileText size={20} aria-hidden="true" />
                <span className={unlocked ? (latestDoc ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : latestDoc ? "Saved" : "Ready"}
                </span>
              </div>
              <strong>Resume / CV</strong>
              <p>Create ATS-ready resumes and academic CVs from your Master Profile.</p>
            </div>
            <div className={s.kitActions}>
              {unlocked ? (
                <>
                  <Link className={s.line} href={latestDoc ? `/candidate/${latestDoc.kind === "cv" ? "cv" : "resume"}?id=${encodeURIComponent(latestDoc.id)}` : "/candidate/resume"}>
                    Open Builder
                  </Link>
                  {latestDoc && <DownloadPdf doc={latestDoc} candidateName={candidateName} className={s.line} />}
                </>
              ) : (
                <Link className={s.line} href="/candidate/profile">Unlock at 50%</Link>
              )}
            </div>
          </article>

          {/* Cover Letter Card */}
          <article className={s.kitCard} data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <Mail size={20} aria-hidden="true" />
                <span className={unlocked ? (latestLetter ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : latestLetter ? "Saved" : "Ready"}
                </span>
              </div>
              <strong>Cover Letter</strong>
              <p>Write tailored cover letters aligned with your target roles.</p>
            </div>
            <div className={s.kitActions}>
              {unlocked ? (
                <>
                  <Link className={s.line} href={latestDoc&&!latestLetter?"/candidate/cover-letters?resumeId="+encodeURIComponent(latestDoc.id):"/candidate/cover-letters"}>Open Builder</Link>
                  {latestLetter && (
                    <DownloadPdf
                      doc={latestLetter}
                      type="cover-letter"
                      candidateName={candidateName}
                      className={s.line}
                    />
                  )}
                </>
              ) : (
                <Link className={s.line} href="/candidate/profile">Unlock at 50%</Link>
              )}
            </div>
          </article>

          {/* Online Portfolio Card */}
          <article className={s.kitCard} data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <Globe size={20} aria-hidden="true" />
                <span className={unlocked ? (publishedPortfolio ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : publishedPortfolio ? "Live" : "Ready"}
                </span>
              </div>
              <strong>Online Portfolio</strong>
              <p>Showcase your projects, skills, and experience on a shareable site.</p>
            </div>
            <div className={s.kitActions}>
              {unlocked ? (
                <>
                  <Link className={s.line} href="/candidate/portfolio">Open Portfolio</Link>
                  <button
                    type="button"
                    className={s.line}
                    onClick={() => downloadPortfolioHtml(latestPortfolio, profile)}
                  >
                    Download Portfolio
                  </button>
                </>
              ) : (
                <Link className={s.line} href="/candidate/profile">Unlock at 50%</Link>
              )}
            </div>
          </article>
        </div>
      </div>

      {/* Stage 3 — Find & Apply */}
      <div className={s.stageBanner}>
        <div>
          <small className={s.stageEyebrow}>STAGE 3 — FIND &amp; APPLY TO JOBS</small>
          <p style={{ margin: "4px 0 0", fontWeight: 600 }}>Ready to apply? Explore matching jobs.</p>
        </div>
        <Link className={s.primary} href="/candidate/jobs">
          Explore Matching Jobs →
        </Link>
      </div>
    </section>
  );
}
