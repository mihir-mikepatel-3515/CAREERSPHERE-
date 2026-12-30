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

function hasMeaningfulProfileData(profile) {
  if (!profile || typeof profile !== "object") return false;
  const info = profile.personalInfo || {};
  const hasRichInfo = Boolean(
    String(profile.professionalSummary || profile.summary || profile.professionalHeadline || "").trim() ||
    String(info.headline || "").trim() ||
    String(info.linkedin || "").trim() ||
    String(info.github || "").trim() ||
    String(info.website || "").trim()
  );
  if (hasRichInfo) return true;
  return [
    "workExperience",
    "education",
    "technicalSkills",
    "softSkills",
    "skills",
    "projects",
    "certifications",
    "languages",
    "awards",
    "publications",
    "volunteer",
  ].some((key) => Array.isArray(profile[key]) && profile[key].length > 0);
}

export function Journey({
  previousLogin=false,
  progress,
  profile,
  docs = [],
  coverLetters = [],
  portfolios = [],
  onCompleteProfile,
  onCheckMissingInfo,
}) {
  const unlocked = Boolean(progress?.resumeUnlocked);
  const pct = Math.min(100, Math.max(0, Number(progress?.percentage) || 0));
  const showCheckMissing = (previousLogin || hasMeaningfulProfileData(profile)) && typeof onCheckMissingInfo === "function";
  const latestDoc = docs[0] || null;
  const savedLetters = coverLetters.filter((item) => item?.body?.trim() || item?.title?.trim());
  const latestLetter = savedLetters[0] || null;
  const publishedPortfolio = portfolios.find((item) => item?.publicSlug && item?.publishedAt) || null;
  const latestPortfolio = publishedPortfolio || portfolios[0] || null;
  const candidateName = profile?.personalInfo?.fullName || "";

  const nextAction = !unlocked
    ? {
        message: hasMeaningfulProfileData(profile)
          ? `Add ${Math.max(1, 20 - pct)}% more to unlock Resume Builder`
          : "Add your career information above to start your Master Profile",
        href: "/candidate/profile",
        action: "Edit Master Profile",
      }
    : !latestDoc
      ? { message: "Career Kit unlocked — create your first resume", href: "/candidate/resume", action: "Create your first Resume" }
      : !latestLetter
        ? {
            message: "Pair your resume with a tailored cover letter",
            href: `/candidate/cover-letters?resumeId=${encodeURIComponent(latestDoc.id)}`,
            action: "Create a Cover Letter",
          }
        : !publishedPortfolio
          ? { message: "Showcase your work with an Online Portfolio", href: "/candidate/portfolio", action: "Build Online Portfolio" }
          : { message: "Your Career Kit is ready — explore matching roles", href: "/candidate/jobs", action: "Explore Matching Jobs" };

  return (
    <section className={s.journeySection} aria-label="Career journey">
      <h2 className={s.journeyHeading}>Your Career Journey</h2>
      <NextStep message={nextAction.message} href={nextAction.href} action={nextAction.action} />

      {/* Stage 1 — Build Master Profile */}
      <div className={`${s.stageCard} ${s.stageCardRoyal}`} data-tour="master-profile">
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
          <div className={s.stageActions}>
            <span className={s.gateBadge}>{pct}% complete</span>
            <div className={s.stageActionStack}>
              {unlocked ? (
                <Link className={s.primary} href="/candidate/profile">
                  Edit Profile →
                </Link>
              ) : (
                <button
                  type="button"
                  className={s.primary}
                  onClick={() => {
                    if (onCompleteProfile) {
                      onCompleteProfile();
                    } else {
                      document.getElementById("ai-composer-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }
                  }}
                >
                  Edit Profile →
                </button>
              )}
              {showCheckMissing && (
                <button
                  type="button"
                  className={`${s.line} ${s.checkMissingBtn}`}
                  onClick={onCheckMissingInfo}
                >
                  Check Missing Info
                </button>
              )}
            </div>
          </div>
        </div>
        <div className={s.gateBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={`${s.gateFill} ${s.gateFillAnimated}`} style={{ width: `${pct}%` }} />
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
          {pct < 20
            ? `Add ${20 - pct}% more to your Master Profile to unlock Resume Builder.`
            : pct < 100
              ? "Career Kit unlocked — continue adding details to strengthen your profile."
              : "Master Profile complete — all core sections filled."}
        </p>
      </div>

      {/* Stage 2 — Your Career Kit */}
      <div style={{ display: "grid", gap: 12 }}>
        <small className={s.stageEyebrow}>STAGE 2 — CREATE YOUR CAREER KIT</small>
        <div className={s.kitGrid}>
          {/* Resume Card */}
          <article className={s.kitCard} data-tour="career-kit-resume" data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <FileText size={20} aria-hidden="true" />
                <span className={unlocked ? (latestDoc ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : latestDoc ? "Saved" : "Ready"}
                </span>
              </div>
              <strong>Resume</strong>
              <p>Create ATS-ready resumes from your Master Profile.</p>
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
                <Link className={s.line} href="/candidate/profile">Complete Master Profile · Unlock at 20%</Link>
              )}
            </div>
          </article>

          {/* Cover Letter Card */}
          <article className={s.kitCard} data-tour="career-kit-cover" data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <Mail size={20} aria-hidden="true" />
                <span className={unlocked ? (latestLetter ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : latestLetter ? "Saved" : "Ready"}
                </span>
              </div>
              <strong>Cover Letter</strong>
              <p>Write tailored cover letters for your target roles.</p>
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
                <Link className={s.line} href="/candidate/profile">Unlock at 20%</Link>
              )}
            </div>
          </article>

          {/* Online Portfolio Card */}
          <article className={s.kitCard} data-tour="career-kit-portfolio" data-disabled={!unlocked ? "true" : undefined}>
            <div className={s.kitBody}>
              <div className={s.kitTop}>
                <Globe size={20} aria-hidden="true" />
                <span className={unlocked ? (publishedPortfolio ? s.kitStatusDone : s.kitStatusReady) : s.kitStatusLocked}>
                  {!unlocked && <Lock size={12} aria-hidden="true" />}
                  {!unlocked ? "Locked" : publishedPortfolio ? "Published" : latestPortfolio ? "Draft" : "Ready"}
                </span>
              </div>
              <strong>Online Portfolio</strong>
              <p>Showcase your skills, projects, and professional experience.</p>
            </div>
            <div className={s.kitActions}>
              {unlocked ? (
                <>
                  <Link className={s.line} href="/candidate/portfolio">Open Portfolio</Link>
                  {latestPortfolio && (
                    <button
                      type="button"
                      className={s.line}
                      onClick={() => downloadPortfolioHtml(latestPortfolio, profile)}
                    >
                      Download Portfolio
                    </button>
                  )}
                  {publishedPortfolio?.publicSlug && (
                    <Link className={s.line} href={`/p/${encodeURIComponent(publishedPortfolio.publicSlug)}`} target="_blank">
                      View Live
                    </Link>
                  )}
                </>
              ) : (
                <Link className={s.line} href="/candidate/profile">Unlock at 20%</Link>
              )}
            </div>
          </article>
        </div>
      </div>

      {/* Stage 3 — Find & Apply */}
      <div className={s.jobStageRoyal} data-tour="career-kit-jobs">
        <div>
          <small className={s.stageEyebrow}>STAGE 3 — FIND &amp; APPLY TO JOBS</small>
          <strong style={{ display: "block", fontSize: 16, marginTop: 4 }}>Find your next opportunity</strong>
          <p style={{ margin: "2px 0 0", fontSize: 13.5, color: "var(--text-secondary)" }}>
            Discover job opportunities matched to your Master Profile.
          </p>
        </div>
        <Link className={s.primary} href="/candidate/jobs">
          Explore Matching Jobs →
        </Link>
      </div>
    </section>
  );
}
