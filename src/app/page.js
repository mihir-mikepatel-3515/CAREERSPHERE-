import { existsSync } from "node:fs";
import { join } from "node:path";
import { Landing } from "./focus/Gallery";

export const metadata = {
  title: "CareerSphere | One Profile, Complete Career Kit",
  description:
    "Build your Master Profile once and create ATS-ready resumes, academic CVs, professional cover letters, a live online portfolio, and discover matching jobs.",
};

// Discover local clips during rendering so visitors never request missing media.
function demo(id, title, description) {
  const file = [id + ".mp4", id + ".webm"].find(name =>
    existsSync(join(process.cwd(), "public", "demos", name))
  );
  return { id, title, description, videoSrc: file ? "/demos/" + file : null };
}

export default function HomePage() {
  return <Landing demos={[
    demo("profile", "Build Your Master Profile Once",
      "Fill in your details or paste a quick summary to auto-populate your entire career profile."),
    demo("documents", "Create ATS Resumes & CVs",
      "Pick from ATS-ready Resume or Academic/Professional CV layouts, preview live, and export to PDF."),
    demo("portfolio", "Match Cover Letters & Live Portfolio",
      "Auto-generate tailored cover letters and publish your own live online portfolio website in one click."),
    demo("jobs", "Find & Apply to Jobs",
      "Search Gujarat, India, Global & Remote openings and apply faster with your ready-to-go profile."),
  ]} />;
}
