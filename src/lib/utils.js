export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(date) {
  if (!date) return "";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function safeExternalHref(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";

  const lower = value.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return "";
  }

  if (
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:")
  ) {
    return value;
  }

  if (value.startsWith("/") || value.startsWith("#")) {
    return "";
  }

  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(value)) {
    return `https://${value}`;
  }

  return "";
}

const CURRENCY_INR_FACTOR = {
  USD: 84,
  EUR: 91,
  GBP: 106,
  CAD: 61,
  AUD: 55,
  SGD: 62,
  INR: 1,
};

export function getNormalizedSalaryInr(job) {
  const max = Number(job?.salaryMax) || Number(job?.salaryMin) || 0;
  if (max <= 0) return 0;

  const salaryText = String(job?.salary || "").toUpperCase();
  for (const [currency, factor] of Object.entries(CURRENCY_INR_FACTOR)) {
    if (currency !== "INR" && salaryText.includes(currency)) {
      return max * factor;
    }
  }

  return max;
}

export function isTenPlusLpaJob(job) {
  const salaryText = String(job?.salary || "").toUpperCase();
  const isLpa = salaryText.includes("LPA");

  if (isLpa) {
    return (Number(job.salaryMin) || 0) >= 1000000 || (Number(job.salaryMax) || 0) >= 1000000;
  }

  // International/remote roles paying >= $25k / €25k / £25k equivalent also exceed 10 LPA.
  if (
    salaryText.includes("USD") ||
    salaryText.includes("CAD") ||
    salaryText.includes("EUR") ||
    salaryText.includes("GBP")
  ) {
    return (Number(job.salaryMin) || 0) >= 25000;
  }

  return false;
}

export function filterJobs(jobs, filters = {}) {
  const safeJobs = Array.isArray(jobs) ? jobs : [];
  const search = String(filters?.search || "").trim().toLowerCase();

  return safeJobs.filter((job) => {
    const searchableText = [
      job.title,
      job.company,
      job.location,
      job.city,
      job.state,
      job.category,
      ...(job.skills || []),
    ]
      .join(" ")
      .toLowerCase();

    if (search && !searchableText.includes(search)) return false;

    if (filters.country && filters.country !== "All") {
      if (filters.country === "International") {
        if (job.country === "India") return false;
      } else if (job.country !== filters.country) {
        return false;
      }
    }

    if (filters.workMode && filters.workMode !== "All" && job.workMode !== filters.workMode) {
      return false;
    }

    if (
      filters.employmentType &&
      filters.employmentType !== "All" &&
      job.employmentType !== filters.employmentType
    ) {
      return false;
    }

    if (filters.category && filters.category !== "All" && job.category !== filters.category) {
      return false;
    }

    if (filters.salaryRange && filters.salaryRange !== "All") {
      const salaryText = String(job.salary || "").toUpperCase();
      const isLpa = salaryText.includes("LPA");
      const isStipend = salaryText.includes("STIPEND");
      const min = Number(job.salaryMin) || 0;
      const max = Number(job.salaryMax) || min;

      if (filters.salaryRange === "10-plus" && !isTenPlusLpaJob(job)) {
        return false;
      }
      if (filters.salaryRange === "5-10") {
        if (!isLpa || max < 500000 || min >= 1000000) return false;
      }
      if (filters.salaryRange === "0-5") {
        if (isTenPlusLpaJob(job)) return false;
        if (!isLpa && !isStipend && getNormalizedSalaryInr(job) > 500000) return false;
        if (isLpa && min >= 500000) return false;
      }
    }

    if (filters.experience && filters.experience !== "All") {
      const expStr = String(filters.experience).trim();
      if (expStr.endsWith("+")) {
        const minExp = Number(expStr.slice(0, -1));
        if (Number.isFinite(minExp) && (Number(job.maxExperience) || 0) < minExp) {
          return false;
        }
      } else {
        const parts = expStr.split("-").map(Number);
        const min = Number.isFinite(parts[0]) ? parts[0] : 0;
        const max = Number.isFinite(parts[1]) ? parts[1] : Infinity;
        if ((Number(job.maxExperience) || 0) < min || (Number(job.minExperience) || 0) > max) {
          return false;
        }
      }
    }

    return true;
  });
}

export function computeJobCompatibility(job, profile) {
  if (!job) {
    return {
      score: 0,
      matchedSkills: [],
      missingSkills: [],
      qualifications: [],
      transferable: [],
      gaps: [],
    };
  }

  const profileSkills = [
    ...(Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : []),
    ...(Array.isArray(profile?.softSkills) ? profile.softSkills : []),
    ...(Array.isArray(profile?.skills) ? profile.skills : []),
  ]
    .map((item) =>
      typeof item === "string"
        ? item.trim()
        : String(item?.skillName || item?.name || item?.title || "").trim()
    )
    .filter(Boolean);

  const profileBlob = [
    profile?.professionalHeadline,
    profile?.professionalSummary,
    ...(Array.isArray(profile?.workExperience)
      ? profile.workExperience.map((w) =>
          [w?.jobTitle, w?.company, w?.description, w?.responsibilities, w?.technologies]
            .filter(Boolean)
            .join(" ")
        )
      : []),
    ...(Array.isArray(profile?.projects)
      ? profile.projects.map((p) =>
          [p?.projectName, p?.description, p?.technologies].filter(Boolean).join(" ")
        )
      : []),
    ...(Array.isArray(profile?.education)
      ? profile.education.map((e) =>
          [e?.degree, e?.fieldOfStudy, e?.institution].filter(Boolean).join(" ")
        )
      : []),
    ...profileSkills,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const requiredSkills = Array.isArray(job.skills) ? job.skills : [];
  const matchedSkills = [];
  const missingSkills = [];

  for (const skill of requiredSkills) {
    const normalized = String(skill || "").trim();
    if (!normalized) continue;
    const token = normalized.toLowerCase();
    const hasSkill =
      profileSkills.some((s) => s.toLowerCase() === token || s.toLowerCase().includes(token)) ||
      profileBlob.includes(token);

    if (hasSkill) {
      matchedSkills.push(normalized);
    } else {
      missingSkills.push(normalized);
    }
  }

  const hasEducation = Array.isArray(profile?.education) && profile.education.length > 0;
  const hasExperience = Array.isArray(profile?.workExperience) && profile.workExperience.length > 0;
  const hasSummary = Boolean(String(profile?.professionalSummary || "").trim());

  const qualifications = [];
  if (hasEducation) {
    qualifications.push("Approved academic background present in your Master Profile.");
  }
  if (matchedSkills.length > 0) {
    qualifications.push(`Direct skill alignment: ${matchedSkills.join(", ")}.`);
  }

  const transferable = [];
  if (hasExperience) {
    transferable.push(
      `Experience across ${profile.workExperience.length} documented role${
        profile.workExperience.length === 1 ? "" : "s"
      }.`
    );
  }
  if (hasSummary) {
    transferable.push("Approved professional summary ready for role tailoring.");
  }

  const gaps = [];
  if (missingSkills.length > 0) {
    gaps.push(`Add or confirm experience with: ${missingSkills.join(", ")}.`);
  }
  if (!hasExperience && (Number(job.minExperience) || 0) > 0) {
    gaps.push(`Role requests ${job.experience || `${job.minExperience}+ years`} of experience.`);
  }
  if (!hasEducation) {
    gaps.push("Education details have not been added to your Master Profile yet.");
  }

  const skillWeight =
    requiredSkills.length > 0
      ? Math.round((matchedSkills.length / requiredSkills.length) * 65)
      : 45;
  const profileBase = (hasExperience ? 15 : 0) + (hasEducation ? 12 : 0) + (hasSummary ? 8 : 0);
  const score = Math.min(98, Math.max(profile ? 20 : 0, skillWeight + profileBase));

  return {
    score,
    matchedSkills,
    missingSkills,
    qualifications,
    transferable,
    gaps,
  };
}
