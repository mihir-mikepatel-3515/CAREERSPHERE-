
import Link from "next/link";

export default function HeroSection() {
  return (
    <section className="hero">
      <div className="hero-content">
        <div className="hero-tag">
          <span className="hero-tag-dot" />
          YOUR NEXT CHAPTER STARTS HERE
        </div>

        <h1>
          Build Your Career.
          <br />
          <span>Shape Your Future.</span>
        </h1>

        <p>
          Discover career opportunities across India and worldwide.
          Create an AI-assisted resume, build your personal portfolio,
          and take control of your professional journey.
        </p>

        <div className="hero-buttons">
          <Link href="/jobs" className="primary-btn">
            Explore Jobs <span aria-hidden="true">→</span>
          </Link>

          <Link href="/register" className="secondary-btn">
            Build Your Resume
          </Link>
        </div>

        <div className="hero-trust">
          <span>✓ AI-assisted resume building</span>
          <span>✓ Professional portfolios</span>
          <span>✓ India & global job search</span>
        </div>
      </div>

      <div className="hero-visual" aria-hidden="true">
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />

        <div className="hero-main-card">
          <div className="hero-card-top">
            <span className="hero-card-icon">✦</span>
            <span>Career Dashboard</span>
            <span className="hero-live-dot" />
          </div>

          <div className="hero-profile">
            <div className="hero-avatar">CS</div>
            <div>
              <strong>Your next opportunity</strong>
              <p>Start building your career profile</p>
            </div>
          </div>

          <div className="hero-progress-label">
            <span>Career profile</span>
            <strong>Get started</strong>
          </div>

          <div className="hero-progress-track">
            <div className="hero-progress-fill" />
          </div>

          <div className="hero-feature-list">
            <div><span>✦</span> AI Resume Builder</div>
            <div><span>▣</span> Portfolio Templates</div>
            <div><span>⌕</span> Global Job Discovery</div>
          </div>
        </div>

        <div className="hero-floating-card floating-top">
          <span>✦</span>
          AI Career Tools
        </div>

        <div className="hero-floating-card floating-bottom">
          <span>↗</span>
          Your career, your control
        </div>
      </div>
    </section>
  );
}
