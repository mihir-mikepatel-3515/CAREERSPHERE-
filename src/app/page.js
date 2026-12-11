
import HeroSection from "./components/home/HeroSection";
import JobSearch from "./components/home/JobSearch";
import CategoriesSection from "./components/home/CategoriesSection";
import FeaturedJobs from "./components/home/FeaturedJobs";
import Footer from "./components/layout/Footer";

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <JobSearch />
      <CategoriesSection />
      <FeaturedJobs />
      <Footer />
    </main>
  );
}
