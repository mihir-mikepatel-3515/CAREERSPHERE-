import test from "node:test";
import assert from "node:assert/strict";
import {
  capitalizeEntity,
  cleanExtractionArtifacts,
  formatResumeDate,
  normalizeBulletLines,
} from "../src/lib/resumeNormalizer.mjs";
import {
  buildCoverLetterDocxBytes,
  buildDocxFilename,
  buildResumeDocxBytes,
} from "../src/lib/exportDocx.mjs";
import { resumeDraftCustomization } from "../src/app/focus/document.mjs";
import { content } from "../src/app/focus/studio.mjs";

test("resumeNormalizer cleans artifacts, formats dates, capitalizes entities, and splits bullets", () => {
  assert.equal(cleanExtractionArtifacts("completed in 2024"), "2024");
  assert.equal(formatResumeDate("2023-01"), "Jan 2023");
  assert.equal(formatResumeDate("current"), "Present");
  assert.equal(capitalizeEntity("gujarat technological university"), "Gujarat Technological University");
  assert.equal(capitalizeEntity("tcs digital"), "Tcs Digital");
  assert.deepEqual(
    normalizeBulletLines("built REST APIs in Node.js, optimized PostgreSQL queries by 35%"),
    ["Built REST APIs in Node.js", "Optimized PostgreSQL queries by 35%"]
  );
});

test("exportDocx produces a valid OOXML ZIP archive with Content_Types and word/document.xml", () => {
  const bytes = buildResumeDocxBytes({
    title: "Software Engineer Resume",
    profile: {
      personalInfo: { fullName: "Neha Sharma", email: "neha@example.com", mobile: "+91 9876543210" },
      professionalHeadline: "Full Stack Developer",
      professionalSummary: "completed in 2024 Full stack developer with Next.js experience.",
      workExperience: [
        {
          jobTitle: "software engineer",
          company: "technova solutions",
          startDate: "2023-01",
          isCurrent: true,
          responsibilities: "built React dashboards, improved API latency",
        },
      ],
      education: [{ degree: "B.Tech", institution: "gujarat university", graduationYear: "completed in 2022", cgpa: "8.7" }],
      technicalSkills: [{ skillName: "React" }, { skillName: "Node.js" }],
    },
  });

  // Valid ZIP magic header: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes("[Content_Types].xml"));
  assert.ok(text.includes("word/document.xml"));
  assert.ok(text.includes("Neha Sharma"));
  assert.ok(text.includes("Jan 2023"));
  assert.ok(text.includes("CGPA: 8.7"));
  assert.equal(buildDocxFilename("Neha Sharma", "resume"), "Neha_Sharma_Resume.docx");

  const clBytes = buildCoverLetterDocxBytes({
    letter: { companyName: "Acme Corp", body: "I am excited to apply." },
    profile: { personalInfo: { fullName: "Neha Sharma" } },
  });
  assert.equal(clBytes[0], 0x50);
  assert.equal(clBytes[1], 0x4b);
  assert.equal(buildDocxFilename("Neha Sharma", "cover-letter"), "Neha_Sharma_Cover_Letter.docx");
});

test("snapshot resumes keep template styling and export edited or cleared summary text", () => {
  const customization = { summary: "Stale summary", skills: "Old skills", contactName: "Old name", accentColor: "#123456" };
  const draftOptions = resumeDraftCustomization(customization);
  assert.deepEqual(draftOptions, { accentColor: "#123456" });
  const profile = { professionalSummary: "I completed accessibility reviews.\nI test reliable release workflows." };
  assert.deepEqual(content(profile, "professionalSummary", draftOptions).map(row => row.text), [
    "I completed accessibility reviews.", "I test reliable release workflows.",
  ]);
  const decoded = new TextDecoder().decode(buildResumeDocxBytes({ profile, customization: draftOptions, useDraftSummary: true }));
  assert.ok(decoded.includes("I completed accessibility reviews."));
  assert.ok(!decoded.includes("Stale summary"));
  const empty = { professionalSummary: "" };
  assert.deepEqual(content(empty, "professionalSummary", draftOptions), []);
  const cleared = new TextDecoder().decode(buildResumeDocxBytes({ profile: empty, customization, useDraftSummary: true }));
  assert.ok(!cleared.includes("PROFESSIONAL SUMMARY"));
  assert.ok(!cleared.includes("Stale summary"));
});
