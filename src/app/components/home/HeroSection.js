import Link from "next/link";

export default function HeroSection() {
  return (
    <section className="hero">
      <div className="hero-content">
        <div className="hero-tag">
          <span className="hero-tag-dot" />
          CAREERSPHERE · AI CAREER PLATFORM
        </div>

        <h1>
          Build Your Career.
          <br />
          <span>Shape Your Future.</span>
        </h1>

        <p>
          Build one trusted Master Profile, craft tailored resumes and cover
          letters with live preview, publish your live portfolio website, and
          explore roles across India and worldwide.
        </p>

        <div className="hero-buttons">
          <Link href="/candidate/resume" className="primary-btn">
            Create Resume <span aria-hidden="true">→</span>
          </Link>

          <Link href="/candidate/profile" className="secondary-btn">
            Upload Existing Resume
          </Link>

          <Link href="/jobs" className="secondary-btn">
            Explore Jobs
          </Link>
        </div>

        <div className="hero-trust">
          <span>✓ Human-approved Master Profile</span>
          <span>✓ All ATS-aware templates</span>
          <span>✓ Cover letters &amp; online portfolios</span>
        </div>
      </div>

      <div className="hero-visual" aria-hidden="true">
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />

        <div className="hero-main-card">
          <div className="hero-card-top">
            <span className="hero-card-icon">✦</span>
            <span>CareerSphere Studio</span>
            <span className="hero-live-dot" />
          </div>

          <div className="hero-profile">
            <div className="hero-avatar">CS</div>
            <div>
              <strong>One Master Profile</strong>
              <p>Powers resumes, cover letters &amp; portfolios</p>
            </div>
          </div>

          <div className="hero-progress-label">
            <span>Profile approval</span>
            <strong>You stay in control</strong>
          </div>

          <div className="hero-progress-track">
            <div className="hero-progress-fill" />
          </div>

          <div className="hero-feature-list">
            <div><span>✦</span> Multi-Version Resume Studio</div>
            <div><span>✉</span> Matching Cover Letter Studio</div>
            <div><span>▣</span> 20 Portfolio Layouts</div>
          </div>
        </div>

        <div className="hero-floating-card floating-top">
          <span>✦</span>
          AI Review &amp; Approval
        </div>

        <div className="hero-floating-card floating-bottom">
          <span>↗</span>
          A4 &amp; Letter PDF Export
        </div>
      </div>
    </section>
  );
}
