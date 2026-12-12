
const categories = [
  "IT & Software",
  "Engineering",
  "Manufacturing",
  "Banking & Finance",
  "Healthcare",
  "Pharmaceutical",
  "Sales & Marketing",
  "Hotel & Restaurant",
  "Education",
  "Construction & Real Estate",
  "Logistics & Transportation",
  "Other",
];

export default function JobSearch() {
  return (
    <section className="job-search-section">
      <div className="job-search-heading">
        <span className="section-eyebrow">FIND YOUR OPPORTUNITY</span>
        <h2>Find a job that moves you forward</h2>
        <p>Search opportunities by role, skills, location, and industry.</p>
      </div>

      <form className="job-search-box" action="/jobs" method="GET">
        <div className="search-field">
          <label htmlFor="keyword">What are you looking for?</label>
          <input
            id="keyword"
            type="search"
            name="keyword"
            placeholder="Job title, skills or company"
          />
        </div>

        <div className="search-field">
          <label htmlFor="location">Where?</label>
          <input
            id="location"
            type="text"
            name="location"
            placeholder="City, state or country"
          />
        </div>

        <div className="search-field">
          <label htmlFor="category">Industry</label>
          <select id="category" name="category" defaultValue="">
            <option value="">All categories</option>
            {categories.map((category) => (
              <option value={category} key={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="search-field">
          <label htmlFor="region">Job region</label>
          <select id="region" name="region" autoComplete="off" defaultValue="all">
            <option value="all">India & Worldwide</option>
            <option value="india">India</option>
            <option value="international">International</option>
            <option value="remote">Remote / Global</option>
          </select>
        </div>

        <button type="submit" className="search-submit">
          Search Jobs <span aria-hidden="true">→</span>
        </button>
      </form>
    </section>
  );
}
