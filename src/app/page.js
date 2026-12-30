import { existsSync } from "node:fs";
import { join } from "node:path";
import { Landing } from "./focus/Gallery";

const title = "CareerSphere | One Profile, Complete Career Kit";
const description = "Build an ATS-ready resume, write tailored cover letters, publish a portfolio and find jobs with one CareerSphere Master Profile.";

export const metadata = {
  title: { absolute: title },
  description,
  openGraph: { title, description, type: "website", siteName: "CareerSphere" },
};

async function copyrightYear() {
  "use cache";
  return new Date().getFullYear();
}

// Discover local clips during rendering so visitors never request missing media.
function demo(id, title, description) {
  const file = [id + ".mp4", id + ".webm"].find(name =>
    existsSync(join(process.cwd(), "public", "demos", name))
  );
  return { id, title, description, videoSrc: file ? "/demos/" + file : null };
}

export default async function HomePage() {
  return <Landing year={await copyrightYear()} demos={[
    demo("profile", "Build your Master Profile",
      "Enter your details or import a resume, then review each suggestion."),
    demo("documents", "Create an ATS-ready resume",
      "Choose a template, preview your resume, and export it as PDF or Word."),
    demo("portfolio", "Write a cover letter and publish a portfolio",
      "Tailor your letter to a job and share your work with a single link."),
    demo("jobs", "Find and apply to jobs",
      "Explore local, international and remote roles with your profile ready."),
  ]} />;
}
