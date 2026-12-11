
import Link from "next/link";

const categories = [
  { icon: "💻", name: "IT & Software", description: "Development, testing and IT roles" },
  { icon: "⚙️", name: "Engineering", description: "Technical and engineering careers" },
  { icon: "🏭", name: "Manufacturing", description: "Production and operations" },
  { icon: "📊", name: "Banking & Finance", description: "Finance, accounting and banking" },
  { icon: "🏥", name: "Healthcare", description: "Medical and healthcare careers" },
  { icon: "💊", name: "Pharmaceutical", description: "Pharma and life sciences" },
  { icon: "📢", name: "Sales & Marketing", description: "Sales, branding and marketing" },
  { icon: "🏨", name: "Hospitality", description: "Hotels, restaurants and tourism" },
  { icon: "🎓", name: "Education", description: "Teaching and training roles" },
  { icon: "🚚", name: "Logistics", description: "Supply chain and transportation" },
  { icon: "🏗️", name: "Construction", description: "Infrastructure and real estate" },
  { icon: "✨", name: "Other Industries", description: "Explore more career fields" },
];

export default function CategoriesSection() {
  return (
    <section className="categories-section">
      <div className="section-heading">
        <span className="section-eyebrow">EXPLORE CAREER PATHS</span>
        <h2>Explore jobs by category</h2>
        <p>Find opportunities in industries that match your interests and skills.</p>
      </div>

      <div className="categories-grid">
        {categories.map((category) => (
          <Link
            className="category-card"
            href={`/jobs?category=${encodeURIComponent(category.name)}`}
            key={category.name}
          >
            <span className="category-icon">{category.icon}</span>
            <h3>{category.name}</h3>
            <p>{category.description}</p>
            <span className="category-arrow" aria-hidden="true">↗</span>
          </Link>
        ))}
      </div>

      <div className="categories-footer">
        <Link href="/jobs">Explore all job categories →</Link>
      </div>
    </section>
  );
}
