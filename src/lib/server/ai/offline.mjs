import { z } from "zod";

const line = z.string().trim().min(1).max(2000);
const list = z.array(line).min(1).max(4);
const formats = {
  ats: z.object({
    summary: line,
    keywordGuidance: line,
    recommendations: z
      .array(
        z.object({
          priority: z.enum(["High", "Medium", "Low"]),
          issue: line,
          action: line,
        }),
      )
      .min(1)
      .max(5),
  }),
  "job-match": z.object({
    summary: line,
    strengths: list,
    gaps: list,
    nextSteps: list,
  }),
  "cover-letter": z.object({ opening: line, body: line, closing: line }),
  portfolio: z.object({ text: line }),
  "resume-assist": z.object({
    summary: line,
    skills: z.array(line),
    experienceBullets: z.array(
      z.object({
        index: z.number().int().nonnegative(),
        bullets: z.array(line),
      }),
    ),
  }),
};

export function stripSecrets(value) {
  return value
    .replace(
      /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi,
      "[removed]",
    )
    .replace(
      /(?:password|passcode|authorization|api[_ -]?key|access[_ -]?token|secret)["']?\s*[:=]\s*["']?(?:bearer\s+)?[^",\n]+/gi,
      "[removed]",
    )
    .replace(
      /\b(?:Bearer\s+\S+|sk-[\w-]{10,}|AIza[\w-]{20,}|gh[pousr]_\w{16,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/gi,
      "[removed]",
    );
}

export function validateGenerated(request, text) {
  if (request.responseFormat !== "json") {
    if (!text?.trim() || text.length > 6000) throw Error("Invalid response");
    return text;
  }
  const format = formats[request.feature];
  if (!format) throw Error("Unsupported format");
  const result = format.parse(JSON.parse(text));
  if (request.feature === "resume-assist") {
    const candidate = inputData(request).candidate;
    result.skills = result.skills.filter((skill) =>
      candidate?.skills?.includes(skill),
    );
    result.experienceBullets = result.experienceBullets.filter((item) =>
      candidate?.workExperience?.some(
        (work) =>
          work.index === item.index &&
          item.bullets.every((bullet) => work.details.includes(bullet)),
      ),
    );
  }
  return JSON.stringify(result);
}

function inputData(request) {
  const raw = request.messages.at(-1).content;
  try {
    return JSON.parse(raw.slice(raw.indexOf("{"))) || {};
  } catch {
    return {};
  }
}

export function offline(request) {
  const data = inputData(request);
  const candidate = data.candidate || data.profile || data;
  const job = data.job || {};
  const text = (v) => (typeof v === "string" ? v.trim().slice(0, 700) : "");
  const strings = (v) =>
    Array.isArray(v)
      ? v.filter((i) => typeof i === "string" && i.trim()).slice(0, 25)
      : [];
  const skills = strings(candidate.skills);
  const summary =
    text(candidate.summary) ||
    [text(candidate.headline), skills.slice(0, 6).join(", ")]
      .filter(Boolean)
      .join(" · ") ||
    text(candidate.experience) ||
    "Add your current role and one example of your work.";
  const role = text(job.title || data.targetRole) || "this position";
  const company = text(job.company || data.company);
  const keywords = [
    ...new Set([
      ...strings(job.skills),
      ...strings(data.heuristicMissingKeywords),
      ...(
        text(job.description || data.jobDescription).match(
          /\b[A-Za-z][\w+#.-]{3,}/g,
        ) || []
      ).filter(
        (w) =>
          !/^(with|from|your|this|that|will|have|work|team|years|experience|they|their|about|skills)$/i.test(
            w,
          ),
      ),
    ]),
  ];
  const evidence = [summary, ...skills, text(data.resumeText)]
    .join(" ")
    .toLowerCase();
  const found = keywords
    .filter((s) => evidence.includes(s.toLowerCase()))
    .slice(0, 4);
  const missing = keywords
    .filter((s) => !evidence.includes(s.toLowerCase()))
    .slice(0, 4);
  const json = JSON.stringify;
  switch (request.feature) {
    case "resume-assist":
      if (request.responseFormat !== "json") {
        const rawSummary = typeof candidate.summary==="string" && candidate.summary.trim()?candidate.summary.trim():summary;
        const cleaned = rawSummary.split(/\r?\n/).map(line=>line
          .replace(/^\s*i\s+make\b/i, "Develop and maintain")
          .replace(/\bi\b/g, "I")
          .replace(/\band\s+work\s+with\b/gi, "using")
          .replace(/\band\s+fix\s+bugs\b/gi, "and troubleshoot technical issues")
          .replace(/\s+/g, " ")
          .trim()).join("\n");
        const formatted = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : summary;
        return formatted.includes(" ") && !/[.!?]$/.test(formatted) ? `${formatted}.` : formatted;
      }
      return json({
        summary,
        skills: skills.sort(
          (a, b) => Number(found.includes(b)) - Number(found.includes(a)),
        ),
        experienceBullets: [],
      });
    case "cover-letter": {
      const letter = {
        opening:
          "I am applying for " + role + (company ? " at " + company : "") + ".",
        body: summary,
        closing:
          "Thank you for considering my application. I welcome the opportunity to discuss the role.",
      };
      return request.responseFormat === "json"
        ? json(letter)
        : Object.values(letter).join("\n\n");
    }
    case "portfolio":
      return json({
        text: /tagline/i.test(request.system)
          ? (text(candidate.headline) || summary).slice(0, 140)
          : /case.study/i.test(request.system)
            ? text(data.projects?.[0]?.description) ||
              text(data.projects?.[0]?.name) ||
              summary
            : summary,
      });
    case "job-match":
      return json({
        summary: "Keyword comparison for " + role,
        strengths: found.length
          ? found
          : ["No explicit keyword matches found."],
        gaps: missing.length
          ? missing
          : ["Review the full requirements manually."],
        nextSteps: [
          "Add an example for each matching skill you can demonstrate.",
        ],
      });
    case "ats":
      return json({
        summary: "Basic keyword and formatting review for " + role,
        keywordGuidance: missing.length
          ? "Review these terms and include only supported skills: " +
            missing.join(", ")
          : "Compare the role requirements with your experience.",
        recommendations: [
          {
            priority: "High",
            issue: "Evidence for target skills",
            action: "Use a specific example for each relevant skill.",
          },
          {
            priority: "Medium",
            issue: "Readability",
            action: "Use standard section names and short bullet points.",
          },
        ],
      });
    default: {
      const query = request.messages.at(-1).content;
      if (/interview/i.test(request.system + " " + query))
        return "Practice questions\n1. Which project best illustrates your fit for this role?\n2. Describe a difficult trade-off and the outcome.\n3. How did you measure success?";
      if (/headline/i.test(query))
        return "Headline template: [Current role] | [Two relevant skills] | [Specialty]";
      return "Career planning checklist\n1. Choose a target role and compare three recent postings.\n2. Identify a recurring skill gap.\n3. Build one small project that demonstrates that skill and record the outcome.";
    }
  }
}
