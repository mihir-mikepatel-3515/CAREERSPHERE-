
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { inflateRawSync } from "node:zlib";
import { generateAI } from "@/lib/server/ai/aiRouter";
import { localDevelopment } from "@/lib/server/ai/localPolicy";
import { execFile } from "node:child_process";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getRequestSessionUser } from "@/lib/server/authStore";

const MAX_WORDS = 5000;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_JSON_BODY_LENGTH = 512 * 1024;
const MAX_PROPOSALS = 100;
const SUPPORTED_PROVIDERS = new Set([
  "",
  "gemini",
  "groq",
  "openai",
  "anthropic",
  "openrouter",
  "xai",
  "deepseek",
  "mistral",
  "rules",
  "ollama",
]);

function countWords(text) {
  return typeof text === "string" && text.trim() ? text.trim().split(/\s+/).length : 0;
}



class CareerSphereError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "CareerSphereError";
    this.status = status;
  }
}



const ALLOWED_PATHS = new Set([
  "personalInfo.city", "personalInfo.state", "personalInfo.country", "personalInfo.countryCode",
  "personalInfo.nationality", "personalInfo.gender",
  "personalInfo.fullName",
  "personalInfo.email",
  "personalInfo.mobile",
  "personalInfo.location",
  "personalInfo.address",
  "personalInfo.dateOfBirth",
  "personalInfo.headline",
  "personalInfo.linkedin",
  "personalInfo.github",
  "personalInfo.portfolio",
  "personalInfo.website",
  "professionalHeadline",
  "professionalSummary",
  "workExperience",
  "education",
  "technicalSkills",
  "softSkills",
  "projects",
  "certifications",
  "languages",
  "internshipsTraining",
  "achievements",
  "volunteerExperience",
  "publicationsResearch",
  "professionalMemberships",
  "careerPreferences",
  "measurableAchievements",
  "managementLeadership",
  "industryExperience",
  "portfolioLinks",
  "careerGapsTransitions",
  "additionalInformation",
  "references",
  "customResumeSections",
  "supportingDocuments",
]);

const SYSTEM_PROMPT = `
You are CareerSphere's career profile extraction assistant.

Your task is to extract factual career information from the user's own text
and convert it into profile suggestions.

IMPORTANT RULES:
1. Never invent names, employers, dates, degrees, skills, achievements,
   certifications, job titles, or other facts.
2. Extract EVERY relevant detail explicitly stated or clearly supported by
   the user's text across ALL 7 Master Profile sections:
   - Personal Information (fullName, email, mobile, countryCode, city, state, country, location, headline, linkedin, github, portfolio, website)
   - Professional Summary (professionalHeadline, professionalSummary)
   - Work Experience (extract EVERY job separately; do not merge jobs; preserve full responsibilities and achievements)
   - Education (extract EVERY qualification separately)
   - Skills (technicalSkills and softSkills — extract every distinct skill)
   - Projects (extract EVERY project separately with full description and technologies)
   - Additional Information (certifications, languages, achievements, internshipsTraining, publicationsResearch, volunteerExperience, professionalMemberships, careerPreferences, additionalInformation, customResumeSections)
3. Preserve partially complete records (e.g. an experience missing company or an education missing institution) as separate proposals so the user can complete them during review. Do not drop partial records.
4. Do not unnecessarily summarize detailed responsibilities or project descriptions into one sentence.
5. If a date, qualification, employer, or other fact is unclear, do not guess. Leave unavailable fields empty or null.
6. Do not create DELETE suggestions just because information is absent.
7. Do not create duplicate suggestions for the same fact.
8. Return only valid JSON. Do not include Markdown or explanations outside JSON.

Return this structure:
{
  "proposals": [
    {
      "field": "company",
      "fieldLabel": "Company",
      "action": "ADD",
      "path": "workExperience",
      "oldValue": null,
      "proposedValue": {
        "company": "Example Company",
        "jobTitle": "Example Job Title"
      },
      "explanation": "The user explicitly mentioned this employment."
    }
  ]
}

Allowed action values:
ADD, UPDATE, UNCHANGED, NEEDS_CLARIFICATION.

For this first version, the existing approved profile is not supplied.
Therefore use ADD for new facts and NEEDS_CLARIFICATION when information
cannot safely be interpreted. Do not use UPDATE or UNCHANGED.

Allowed profile paths:
personalInfo.fullName
personalInfo.email
personalInfo.mobile
personalInfo.countryCode
personalInfo.city
personalInfo.state
personalInfo.country
personalInfo.location
personalInfo.address
personalInfo.dateOfBirth
personalInfo.headline
personalInfo.linkedin
personalInfo.github
personalInfo.portfolio
personalInfo.website
professionalHeadline
professionalSummary
workExperience
education
technicalSkills
softSkills
projects
certifications
languages
internshipsTraining
achievements
volunteerExperience
publicationsResearch
professionalMemberships
careerPreferences
measurableAchievements
managementLeadership
industryExperience
portfolioLinks
careerGapsTransitions
additionalInformation
references
customResumeSections
supportingDocuments

Use these exact data conventions from CareerSphere's profile forms:

- personal information: one factual field per proposal. Allowed personal fields include fullName, email, mobile, countryCode, city, state, country, location, address, dateOfBirth, headline, linkedin, github, portfolio, and website.
- professionalHeadline: a concise headline only when supported by the text.
- professionalSummary: a factual summary based only on supplied information.
- workExperience: one object per separate job. Use company, jobTitle, employmentType, industry, location, startDate, endDate, isCurrent, responsibilities, achievements, technologies, salary, and salaryCurrency only when explicitly provided. Do not infer salary.
- education: one object per qualification. Use degree, fieldOfStudy, institution, institutionLocation, country, startDate, endDate, isCurrentlyStudying, gradeType, grade, description, and achievements.
- internshipsTraining: one object per internship or training. Use title, organization, trainingType, fieldOfStudy, location, country, startDate, endDate, isOngoing, skillsLearned, description, certificateName, and certificateId.
- careerGapsTransitions: one object per explicitly stated gap or transition. Use recordType, reason, startDate, endDate, isOngoing, previousRole, nextRole, previousIndustry, nextIndustry, activities, skillsGained, and explanation.
- technicalSkills: one object per distinct skill. Use skillName, category, proficiency, yearsOfExperience, lastUsed, and description only when known.
- softSkills: one object per distinct soft skill. Use skillName, category, proficiency, yearsOfExperience, and example only when supported.
- industryExperience: one object per distinct industry role. Use industry, customIndustry, jobTitle, organization, employmentType, location, country, startDate, endDate, isCurrent, industrySkills, toolsAndTechnologies, responsibilities, achievements, and additionalNotes.
- managementLeadership: one object per distinct leadership role. Use leadershipTitle, organization, leadershipLevel, teamSize, directReports, location, startDate, endDate, isCurrent, responsibilities, mentoringAndCoaching, decisionMaking, budgetAndResources, projectsLed, achievements, and additionalNotes.
- projects: one object per distinct project. Use projectName, projectType, role, organization, industry, startDate, endDate, isOngoing, projectStatus, description, responsibilities, technologies, tools, keyFeatures, achievements, teamSize, projectUrl, repositoryUrl, and additionalNotes.
- certifications: one object per credential. Use certificateName, issuingOrganization, credentialId, credentialUrl, issueDate, expiryDate, doesNotExpire, credentialType, skillsCovered, description, and additionalNotes.
- achievements: one object per distinct award or achievement. Use title, issuingOrganization, achievementType, dateReceived, recognitionLevel, associatedProject, description, and supportingUrl.
- measurableAchievements: one object per measurable result explicitly stated. Use achievementTitle, organization, role, metric, beforeValue, afterValue, impact, startDate, endDate, and evidenceUrl. Never calculate or invent metrics.
- publicationsResearch: one object per publication or research item. Use title, publicationType, publisher, publicationDate, authors, doi, url, and description.
- volunteerExperience: one object per separate volunteer role. Use role, organization, cause, location, startDate, endDate, isCurrent, hoursContributed, responsibilities, and impact.
- languages: one object per language. Use language, speaking, reading, writing, overallProficiency, testName, and testScore only when stated. Do not use languageName.
- professionalMemberships: one object per membership. Use organization, membershipType, membershipId, startDate, endDate, isCurrent, website, and description.
- careerPreferences: use the object fields targetJobTitles, preferredIndustries, preferredLocations, employmentTypes, workMode, careerLevel, salaryExpectation, salaryCurrency, noticePeriod, availability, willingToRelocate, and additionalPreferences. Include only explicit preferences.
- portfolioLinks: one object per online profile. Use platform, customPlatform, url, and description. Only include URLs explicitly supplied.
- additionalInformation: one object per item. Use title, category, details, and relevantForResume.
- references: one object per reference explicitly provided. Use fullName, jobTitle, organization, relationship, email, phone, permission, and notes.
- customResumeSections: one object per requested custom section. Use sectionTitle, sectionType, content, displayOrder, and includeInResume.
- supportingDocuments: one object per document explicitly provided. Use documentTitle, documentType, issuer, issueDate, expiryDate, documentUrl, and description. Do not invent uploaded documents.

For array sections, proposedValue must be an object representing one record. For text or personal information fields, proposedValue must be a string. For careerPreferences, proposedValue must be an object using the exact fields above.

Keep each proposal focused on one field or one record.
Return an empty proposals array if no reliable career information can be extracted.
`;



function cleanProposal(proposal) {
  if (!proposal || typeof proposal !== "object") {
    return null;
  }

  const allowedActions = new Set([
    "ADD",
    "UPDATE",
    "UNCHANGED",
    "NEEDS_CLARIFICATION",
  ]);

  if (
    typeof proposal.path !== "string" ||
    !ALLOWED_PATHS.has(proposal.path)
  ) {
    return null;
  }

  if (!allowedActions.has(proposal.action)) {
    return null;
  }

  const field = String(proposal.field || proposal.path.split(".").pop() || "detail").trim();
  const fieldLabel = String(proposal.fieldLabel || field).trim();

  let explanation = String(proposal.explanation || "Extracted from the provided career information.").trim();
  let question = String(proposal.question || "").trim();
  let action = proposal.action;

  const arraySections = new Set([
    "workExperience",
    "education",
    "technicalSkills",
    "softSkills",
    "projects",
    "certifications",
    "languages",
    "internshipsTraining",
    "achievements",
    "volunteerExperience",
    "publicationsResearch",
    "professionalMemberships",
    "measurableAchievements",
    "managementLeadership",
    "industryExperience",
    "portfolioLinks",
    "careerGapsTransitions",
    "additionalInformation",
    "references",
    "customResumeSections",
    "supportingDocuments",
  ]);

  const requiredFields = {
    workExperience: ["company", "jobTitle"],
    education: ["degree", "institution"],
    internshipsTraining: ["title", "organization"],
    careerGapsTransitions: ["reason"],
    technicalSkills: ["skillName"],
    softSkills: ["skillName"],
    industryExperience: ["jobTitle", "organization"],
    managementLeadership: ["leadershipTitle", "organization"],
    projects: ["projectName", "description"],
    certifications: ["certificateName", "issuingOrganization"],
    achievements: ["title", "issuingOrganization"],
    measurableAchievements: ["achievementTitle", "impact"],
    publicationsResearch: ["title"],
    volunteerExperience: ["role", "organization"],
    languages: ["language"],
    professionalMemberships: ["organization"],
    portfolioLinks: ["platform", "url"],
    additionalInformation: ["title", "details"],
    references: ["fullName"],
    customResumeSections: ["sectionTitle", "content"],
    supportingDocuments: ["documentTitle"],
  };

  if (action === "ADD" && arraySections.has(proposal.path)) {
    const value = proposal.proposedValue;

    const isValidObject =
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value);

    const reqKeys = requiredFields[proposal.path] || [];
    const presentReqFields = isValidObject
      ? reqKeys.filter(
          (key) =>
            typeof value[key] === "string" &&
            value[key].trim().length > 0
        )
      : [];
    const hasAnyValue =
      isValidObject &&
      Object.values(value).some((v) =>
        typeof v === "string"
          ? v.trim().length > 0
          : Array.isArray(v)
            ? v.length > 0
            : Boolean(v)
      );

    // Allow partial records (e.g. degree without institution, jobTitle without company)
    // to remain approvable with action = "ADD" as long as at least one required/non-empty field exists.
    if (!isValidObject || (reqKeys.length > 0 ? presentReqFields.length === 0 : !hasAnyValue)) {
      action = "NEEDS_CLARIFICATION";

      if (!isValidObject) {
        question =
          question ||
          "Please provide the missing details in this section before approving it.";
        explanation +=
          " The extracted information is text rather than a complete profile record.";
      } else {
        const missingFields = reqKeys.filter((key) => !presentReqFields.includes(key));
        question =
          question ||
          `Please provide: ${missingFields.join(", ")}.`;
        explanation +=
          ` The extracted record is missing required information: ${missingFields.join(", ")}.`;
      }
    }
  }

  if (
    action === "ADD" &&
    (proposal.proposedValue === undefined ||
      proposal.proposedValue === null)
  ) {
    return null;
  }

  return {
    field: field.slice(0, 100),
    fieldLabel: fieldLabel.slice(0, 150),
    action,
    path: proposal.path,
    oldValue: null,
    proposedValue: proposal.proposedValue ?? null,
    explanation: explanation.slice(0, 1000),
    question: question.slice(0, 500),
  };
}



async function analyzeCareerParts(userParts, options) {
  const text = userParts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n");
  const provider = String(options.provider || "").toLowerCase();
  const hasInlineData = userParts.some((part) => part.inlineData);
  const response = await generateAI({
    signal: options.signal,
    userId: options.userId,
    feature: "profile-extract",
    provider,
    model: options.model,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: text || "Extract factual career profile suggestions from the attached CV.",
      },
    ],
    ...(hasInlineData ? { parts: userParts } : {}),
    maxOutputTokens: 8192,
    responseFormat: "json",
  });
  const content = response.text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new CareerSphereError(
      `${response.provider} returned an unreadable response. Please try again.`,
      502
    );
  }

  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.proposals)) {
    throw new CareerSphereError(
      "The AI response did not contain a valid suggestions list.",
      502
    );
  }

  return {
    proposals: parsed.proposals
      .map(cleanProposal)
      .filter(Boolean)
      .slice(0, MAX_PROPOSALS),
    provider: response.provider,
    model: response.model,
    fallbackUsed: response.fallbackUsed,
    requestedProvider: response.requestedProvider || provider || response.provider,
    fallbackReason: response.fallbackReason || "",
  };
}

async function analyzeCareerText(description, options) {
  const words = countWords(description);
  if (words <= 1400) {
    return analyzeCareerParts(
      [{ text: `Extract career profile suggestions from this text:\n\n${description}` }],
      options
    );
  }

  // Split long inputs on paragraph boundaries so large CVs/paragraphs don't truncate mid-JSON.
  const paragraphs = description.split(/\n{2,}/).filter((p) => p.trim());
  const chunks = [];
  let current = [];
  let currentWords = 0;
  for (const para of paragraphs) {
    const pw = countWords(para);
    if (current.length > 0 && currentWords + pw > 1100) {
      chunks.push(current.join("\n\n"));
      current = [para];
      currentWords = pw;
    } else {
      current.push(para);
      currentWords += pw;
    }
  }
  if (current.length > 0) chunks.push(current.join("\n\n"));

  const merged = [];
  const seen = new Set();
  let lastMeta = { provider: options.provider || "", model: options.model || "", fallbackUsed: false, requestedProvider: options.provider || "", fallbackReason: "" };

  for (const chunk of chunks) {
    const res = await analyzeCareerParts(
      [{ text: `Extract career profile suggestions from this text:\n\n${chunk}` }],
      options
    );
    lastMeta = res;
    for (const p of res.proposals) {
      const sig = `${p.path}:${typeof p.proposedValue === "object" ? JSON.stringify(p.proposedValue) : String(p.proposedValue || "").trim().toLowerCase()}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        merged.push(p);
      }
    }
  }

  return {
    ...lastMeta,
    proposals: merged.slice(0, MAX_PROPOSALS),
  };
}

async function analyzeCareerPdf(buffer, options) {
  const failure = new CareerSphereError("Unable to read this PDF locally. Paste its text or upload a DOCX file.", 422);
  if (!localDevelopment || process.platform !== "darwin") throw failure;
  // PDFKit reads bytes on stdin. No user-supplied paths or shell arguments.
  const program = `import PDFKit
import Foundation
let data = FileHandle.standardInput.readDataToEndOfFile()
guard let doc = PDFDocument(data: data), doc.pageCount <= 35 else { exit(1) }
for i in 0..<doc.pageCount { print(doc.page(at:i)?.string ?? "") }`;
  const text = await new Promise((resolve,reject) => {
    const child = execFile("/usr/bin/swift", ["-e",program],
      { timeout: 25000, maxBuffer: 100000, signal: options.signal },
      (error, stdout) => error ? reject(failure) : resolve(stdout.trim()));
    child.stdin.on("error", () => reject(failure));
    child.stdin.end(buffer);
  });
  if (!text || countWords(text) > MAX_WORDS) throw failure;
  return analyzeCareerText(text, options);
}

function extractDocxText(buffer) {
  // DOCX is a ZIP archive. Read word/document.xml plus header/footer XML parts
  // without adding a runtime dependency, then extract visible WordprocessingML text.
  const eocdSignature = 0x06054b50;
  const centralSignature = 0x02014b50;
  const localSignature = 0x04034b50;
  const minimumOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;

  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === eocdSignature) {
      eocdOffset = offset;
      break;
    }
  }

  if (eocdOffset < 0) {
    throw new CareerSphereError("This DOCX file is not a valid Word document.", 400);
  }

  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  let cursor = buffer.readUInt32LE(eocdOffset + 16);
  const xmlParts = [];

  for (let index = 0; index < entryCount; index += 1) {
    if (
      cursor < 0 ||
      cursor + 46 > buffer.length ||
      buffer.readUInt32LE(cursor) !== centralSignature
    ) {
      throw new CareerSphereError("The uploaded DOCX file could not be read.", 400);
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const fileNameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    if (cursor + 46 + fileNameLength > buffer.length) {
      throw new CareerSphereError("The uploaded DOCX directory is corrupted.", 400);
    }

    const fileName = buffer
      .subarray(cursor + 46, cursor + 46 + fileNameLength)
      .toString("utf8");

    const isReadableWordPart =
      fileName === "word/document.xml" ||
      /^word\/(header|footer)\d*\.xml$/i.test(fileName);

    if (isReadableWordPart) {
      if (
        localHeaderOffset < 0 ||
        localHeaderOffset + 30 > buffer.length ||
        buffer.readUInt32LE(localHeaderOffset) !== localSignature
      ) {
        throw new CareerSphereError("The main text in this DOCX file could not be read.", 400);
      }

      const localNameLength = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart =
        localHeaderOffset + 30 + localNameLength + localExtraLength;

      if (dataStart < 0 || dataStart + compressedSize > buffer.length) {
        throw new CareerSphereError("This DOCX entry is truncated or corrupted.", 400);
      }

      const compressed = buffer.subarray(
        dataStart,
        dataStart + compressedSize
      );

      let partXml = "";
      if (compressionMethod === 0) {
        partXml = compressed.toString("utf8");
      } else if (compressionMethod === 8) {
        try {
          partXml = inflateRawSync(compressed, {
            maxOutputLength: 2 * 1024 * 1024,
          }).toString("utf8");
        } catch {
          throw new CareerSphereError(
            "This DOCX file is too large or malformed to decompress.",
            413
          );
        }
      } else {
        throw new CareerSphereError("This DOCX file uses an unsupported compression method.", 415);
      }

      if (partXml) {
        xmlParts.push({ fileName, xml: partXml });
      }
    }

    cursor += 46 + fileNameLength + extraLength + commentLength;
  }

  const docPart = xmlParts.find((part) => part.fileName === "word/document.xml");
  if (!docPart) {
    throw new CareerSphereError("No readable document text was found in this DOCX file.", 400);
  }

  const orderedXml = [
    ...xmlParts.filter((part) => /^word\/header/i.test(part.fileName)),
    docPart,
    ...xmlParts.filter((part) => /^word\/footer/i.test(part.fileName)),
  ]
    .map((part) => part.xml)
    .join("\n");

  const text = orderedXml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16))
    )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  if (!text) {
    throw new CareerSphereError("No readable text was found in this DOCX file.", 400);
  }

  return text;
}

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "profile-extract", { limit: 10, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  try {
    const user = await getRequestSessionUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Please sign in to use profile extraction." },
        { status: 401 }
      );
    }

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const contentLength = Number(request.headers.get("content-length"));
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_FILE_SIZE + 1024 * 1024
      ) {
        return NextResponse.json(
          { success: false, message: "CV files must be 10 MB or smaller." },
          { status: 413 }
        );
      }

      let formData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          { success: false, message: "Malformed multipart form data." },
          { status: 400 }
        );
      }

      const file = formData.get("document");

      if (!file || typeof file.arrayBuffer !== "function") {
        return NextResponse.json(
          { success: false, message: "Please select a PDF or DOCX CV." },
          { status: 400 }
        );
      }

      if (file.size <= 0) {
        return NextResponse.json(
          { success: false, message: "The selected document is empty." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { success: false, message: "CV files must be 10 MB or smaller." },
          { status: 413 }
        );
      }

      const fileName = typeof file.name === "string" ? file.name : "";
      const lastDot = fileName.lastIndexOf(".");
      const extension = lastDot > 0 ? fileName.slice(lastDot).toLowerCase() : "";

      if (![".pdf", ".docx", ".txt"].includes(extension)) {
        return NextResponse.json(
          {
            success: false,
            message:
              "This version supports PDF, DOCX, and TXT files. Please upload a supported document.",
          },
          { status: 415 }
        );
      }

      const fileBuffer = Buffer.from(await file.arrayBuffer());
      const rawProvider =
        typeof (formData.get("provider") || formData.get("agent")) === "string"
          ? (formData.get("provider") || formData.get("agent")).trim().toLowerCase()
          : "";
      if (!SUPPORTED_PROVIDERS.has(rawProvider)) {
        return NextResponse.json(
          { success: false, message: "Choose a supported AI provider." },
          { status: 400 }
        );
      }
      const aiOptions = {
        signal: request.signal, userId: user.id,
        provider: rawProvider,
        model:
          typeof formData.get("model") === "string"
            ? formData.get("model")
            : "",
      };
      let aiResult;

      if (extension === ".pdf") {
        if (fileBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
          return NextResponse.json(
            { success: false, message: "The selected file is not a valid PDF." },
            { status: 400 }
          );
        }

        aiResult = await analyzeCareerPdf(fileBuffer, aiOptions);
      } else if (extension === ".txt") {
        const extractedText = fileBuffer.toString("utf8").trim();
        if (!extractedText) {
          return NextResponse.json(
            { success: false, message: "The selected text file is empty." },
            { status: 400 }
          );
        }
        if (countWords(extractedText) > MAX_WORDS) {
          return NextResponse.json(
            {
              success: false,
              message: "Your input exceeds the 5,000-word limit. Please shorten your text before continuing.",
            },
            { status: 413 }
          );
        }
        aiResult = await analyzeCareerText(extractedText, aiOptions);
      } else {
        const extractedText = extractDocxText(fileBuffer);

        if (countWords(extractedText) > MAX_WORDS) {
          return NextResponse.json(
            {
              success: false,
              message: "Your input exceeds the 5,000-word limit. Please shorten your text before continuing.",
            },
            { status: 413 }
          );
        }

        aiResult = await analyzeCareerText(extractedText, aiOptions);
      }

      return NextResponse.json({
        success: true,
        count: aiResult.proposals.length,
        ...aiResult,
      });
    }

    let body;

    try {
      const raw = await request.text();
      if (raw.length > MAX_JSON_BODY_LENGTH) {
        return NextResponse.json(
          { success: false, message: "Career information request is too large." },
          { status: 413 }
        );
      }
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request. Please submit valid career information.",
        },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request. Please submit a JSON object.",
        },
        { status: 400 }
      );
    }

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    if (!description) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter your career information.",
        },
        { status: 400 }
      );
    }

    if (countWords(description) > MAX_WORDS) {
      return NextResponse.json(
        {
          success: false,
          message: "Your input exceeds the 5,000-word limit. Please shorten your text before continuing.",
        },
        { status: 400 }
      );
    }

    const rawProvider =
      typeof (body.provider || body.agent) === "string"
        ? (body.provider || body.agent).trim().toLowerCase()
        : "";
    if (!SUPPORTED_PROVIDERS.has(rawProvider)) {
      return NextResponse.json(
        {
          success: false,
          message: "Choose a supported AI provider.",
        },
        { status: 400 }
      );
    }

    const aiResult = await analyzeCareerText(description, {
      signal: request.signal, userId: user.id,
      provider: rawProvider,
      model: typeof body.model === "string" ? body.model : "",
    });

    return NextResponse.json({
      success: true,
      count: aiResult.proposals.length,
      ...aiResult,
    });

} catch (error) {
  console.error("CareerSphere profile extraction request failed.", {
    code: error?.code || "unexpected",
  });

  return NextResponse.json(
    {
      success: false,
      message:
        error instanceof CareerSphereError || error instanceof AIServiceError
          ? error.message
          : "Unable to analyze your career information.",
    },
    {
      status:
        error instanceof CareerSphereError || error instanceof AIServiceError
          ? error.status
          : 500,
    }
  );
}
}
