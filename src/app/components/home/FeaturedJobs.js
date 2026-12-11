
import Link from "next/link";

const jobs = [
  {
    id: "sample-1",
    title: "Frontend Developer",
    company: "Sample Technology Company",
    location: "Ahmedabad, India",
    salary: "Salary not specified",
    type: "Full Time",
    mode: "On-site",
  },
  {
    id: "sample-2",
    title: "Backend Developer",
    company: "Sample Digital Company",
    location: "Remote",
    salary: "Salary not specified",
    type: "Full Time",
    mode: "Remote",
  },
  {
    id: "sample-3",
    title: "UI/UX Designer",
    company: "Sample Creative Studio",
    location: "Mumbai, India",
    salary: "Salary not specified",
    type: "Contract",
    mode: "Hybrid",
  },
];

export default function FeaturedJobs() {
  return (
    <section className="featured-section">
      <div className="section-heading">
        <span className="section-eyebrow">CAREER OPPORTUNITIES</span>
        <h2>Explore popular job roles</h2>
        <p>These are sample listings used for the initial frontend preview.</p>
      </div>

      <div className="jobs-grid">
        {jobs.map((job) => (
          <article className="job-card" key={job.id}>
            <div className="job-card-top">
              <span className="job-type">{job.type}</span>
              <span className="sample-job-label">Sample</span>
            </div>

            <h3>{job.title}</h3>
            <p className="job-company">{job.company}</p>

            <div className="job-details">
              <span>📍 {job.location}</span>
              <span>💰 {job.salary}</span>
              <span>◉ {job.mode}</span>
            </div>

            <Link href="/jobs" className="apply-btn">
              Explore Jobs →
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
