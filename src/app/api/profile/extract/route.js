
import { NextResponse } from "next/server";
import { inflateRawSync } from "node:zlib";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

const MAX_TEXT_LENGTH = 15000;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PROPOSALS = 100;



const MAX_GEMINI_ATTEMPTS = 3;
const GEMINI_TIMEOUT_MS = 45000;

class CareerSphereError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "CareerSphereError";
    this.status = status;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(response, attempt) {
  const retryAfter = response?.headers?.get("retry-after");

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 10000);
    }

    const retryDate = Date.parse(retryAfter);

    if (Number.isFinite(retryDate)) {
      return Math.min(Math.max(retryDate - Date.now(), 0), 10000);
    }
  }

  return Math.min(1000 * 2 ** attempt, 4000);
}



const ALLOWED_PATHS = new Set([
  "personalInfo.fullName",
  "personalInfo.email",
  "personalInfo.mobile",
  "personalInfo.location",
  "personalInfo.address",
  "personalInfo.dateOfBirth",
  "personalInfo.headline",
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
2. Only extract information explicitly stated or clearly supported by
   the user's text.
3. Do not turn career interests into work experience or proven skills.
4. Do not assume that studying a subject means the user has professional
   experience in that subject.
5. Preserve the user's original meaning.
6. If a date, qualification, employer, or other fact is unclear, do not
   guess. Explain the uncertainty in the proposal.
7. Do not create DELETE suggestions just because information is absent.
8. Do not create duplicate suggestions for the same fact.
9. Return only valid JSON. Do not include Markdown or explanations outside JSON.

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
personalInfo.location
personalInfo.address
personalInfo.dateOfBirth
personalInfo.headline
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

- personal information: one factual field per proposal. Allowed personal fields include fullName, email, mobile, location, address, dateOfBirth, and headline.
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

  const field = String(proposal.field || "").trim();
  const fieldLabel = String(proposal.fieldLabel || "").trim();

  let explanation = String(proposal.explanation || "").trim();
  let question = String(proposal.question || "").trim();
  let action = proposal.action;

  if (!field || !fieldLabel || !explanation) {
    return null;
  }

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

    const missingFields = isValidObject
      ? (requiredFields[proposal.path] || []).filter(
          (key) =>
            typeof value[key] !== "string" ||
            !value[key].trim()
        )
      : [];

    if (!isValidObject || missingFields.length > 0) {
      action = "NEEDS_CLARIFICATION";

      if (!isValidObject) {
        question =
          question ||
          "Please provide the missing details in this section before approving it.";
        explanation +=
          " The extracted information is text rather than a complete profile record.";
      } else {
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



async function analyzeCareerParts(userParts) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new CareerSphereError(
      "Gemini API is not configured. Please add GEMINI_API_KEY to your .env.local file.",
      500
    );
  }

  let lastError = null;

  for (let attempt = 0; attempt < MAX_GEMINI_ATTEMPTS; attempt++) {
    let response;

    try {
      response = await fetch(
        `${GEMINI_API_URL}/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "x-goog-api-key": apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_PROMPT }],
            },
            contents: [
              {
                role: "user",
                parts: userParts,
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
              maxOutputTokens: 8192,
            },
          }),
          signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        }
      );
    } catch (error) {
      lastError = error;

      console.error(
        `CareerSphere Gemini request failed (attempt ${attempt + 1}/${MAX_GEMINI_ATTEMPTS}):`,
        error.message
      );

      if (attempt < MAX_GEMINI_ATTEMPTS - 1) {
        await wait(1000 * 2 ** attempt);
        continue;
      }

      throw new CareerSphereError(
        "Gemini could not be reached after multiple attempts. Please try again shortly.",
        503
      );
    }

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      const providerMessage =
        result?.error?.message ||
        "The Gemini API could not process your request.";

      console.error(
        `CareerSphere Gemini provider error (attempt ${attempt + 1}/${MAX_GEMINI_ATTEMPTS}):`,
        response.status,
        providerMessage
      );

      const retryable =
        response.status === 429 ||
        response.status === 500 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504;

      if (retryable && attempt < MAX_GEMINI_ATTEMPTS - 1) {
        await wait(getRetryDelay(response, attempt));
        continue;
      }

      if (response.status === 400) {
        throw new CareerSphereError(
          "Gemini could not process this request. Check the model and request configuration.",
          502
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new CareerSphereError(
          "Gemini API authentication failed. Check your GEMINI_API_KEY and Google AI Studio project.",
          502
        );
      }

      if (response.status === 429) {
        throw new CareerSphereError(
          "Gemini usage limit reached. Please wait and try again later.",
          429
        );
      }

      if (response.status >= 500) {
        throw new CareerSphereError(
          "Gemini is temporarily unavailable after multiple attempts. Please try again shortly.",
          503
        );
      }

      throw new CareerSphereError(
        "Gemini could not analyze your information. Please try again.",
        502
      );
    }

    const candidate = result?.candidates?.[0];

    if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "RECITATION") {
      throw new CareerSphereError(
        "Gemini could not process this text because it triggered a content restriction.",
        400
      );
    }

    if (candidate?.finishReason === "MAX_TOKENS") {
      throw new CareerSphereError(
        "The uploaded CV was too detailed for one pass. Try uploading a shorter excerpt or text.",
        413
      );
    }

    const rawContent = candidate?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    const content = rawContent
      ?.replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    if (!content) {
      throw new CareerSphereError(
        "Gemini returned an empty response. Please try again.",
        502
      );
    }

    let parsed;

    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("Gemini returned invalid JSON:", content);

      throw new CareerSphereError(
        "Gemini returned an unreadable response. Please try again.",
        502
      );
    }

    if (!Array.isArray(parsed.proposals)) {
      throw new CareerSphereError(
        "The Gemini response did not contain a valid suggestions list.",
        502
      );
    }

    return parsed.proposals
      .map(cleanProposal)
      .filter(Boolean)
      .slice(0, MAX_PROPOSALS);
  }

  throw new CareerSphereError(
    lastError?.message ||
      "Gemini is temporarily unavailable. Please try again.",
    503
  );
}




async function analyzeCareerText(description) {
  return analyzeCareerParts([
    {
      text: `Extract career profile suggestions from this text:\n\n${description}`,
    },
  ]);
}

async function analyzeCareerPdf(buffer) {
  return analyzeCareerParts([
    {
      text: "Read the attached CV PDF and extract factual career profile suggestions. Follow the system rules exactly.",
    },
    {
      inlineData: {
        mimeType: "application/pdf",
        data: buffer.toString("base64"),
      },
    },
  ]);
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
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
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

      if (![".pdf", ".docx"].includes(extension)) {
        return NextResponse.json(
          {
            success: false,
            message:
              "This version supports PDF and DOCX files. Please save legacy DOC files as PDF or DOCX and upload again.",
          },
          { status: 415 }
        );
      }

      const fileBuffer = Buffer.from(await file.arrayBuffer());
      let proposals;

      if (extension === ".pdf") {
        if (fileBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
          return NextResponse.json(
            { success: false, message: "The selected file is not a valid PDF." },
            { status: 400 }
          );
        }

        proposals = await analyzeCareerPdf(fileBuffer);
      } else {
        const extractedText = extractDocxText(fileBuffer);

        if (extractedText.length > MAX_TEXT_LENGTH) {
          return NextResponse.json(
            {
              success: false,
              message: `The extracted CV text is longer than ${MAX_TEXT_LENGTH.toLocaleString()} characters. Please upload a shorter CV.`,
            },
            { status: 413 }
          );
        }

        proposals = await analyzeCareerText(extractedText);
      }

      return NextResponse.json({
        success: true,
        count: proposals.length,
        proposals,
      });
    }

    let body;

    try {
      body = await request.json();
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

    if (description.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          message: `Career information cannot exceed ${MAX_TEXT_LENGTH.toLocaleString()} characters.`,
        },
        { status: 400 }
      );
    }

    const proposals = await analyzeCareerText(description);

    return NextResponse.json({
      success: true,
      count: proposals.length,
      proposals,
    });

} catch (error) {
  console.error("CareerSphere profile extraction error:", error);

  return NextResponse.json(
    {
      success: false,
      message:
        error.message || "Unable to analyze your career information.",
    },
    {
      status:
        error instanceof CareerSphereError
          ? error.status
          : 500,
    }
  );
}
}
