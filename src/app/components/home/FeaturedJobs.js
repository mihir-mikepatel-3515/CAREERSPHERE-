import Link from "next/link";
import { jobsData } from "@/data/jobsData";

export default function FeaturedJobs() {
  const featured = jobsData.slice(0, 3);

  return (
    <section className="featured-section">
      <div className="section-heading">
        <span className="section-eyebrow">CAREER OPPORTUNITIES</span>
        <h2>Explore popular job roles</h2>
        <p>Featured opportunities from the CareerSphere demo job catalog.</p>
      </div>

      <div className="jobs-grid">
        {featured.map((job) => (
          <article className="job-card" key={job.id}>
            <div className="job-card-top">
              <span className="job-type">{job.employmentType}</span>
              <span className="sample-job-label">Demo</span>
            </div>

            <h3>{job.title}</h3>
            <p className="job-company">{job.company}</p>

            <div className="job-details">
              <span>📍 {job.location}</span>
              <span>💰 {job.salary}</span>
              <span>◉ {job.workMode}</span>
            </div>

            <Link href={`/jobs/${job.id}`} className="apply-btn">
              View Role →
            </Link>
          </article>
        ))}
      </div>

      <div className="featured-footer">
        <Link href="/jobs">Discover more opportunities →</Link>
      </div>
    </section>
  );
}
