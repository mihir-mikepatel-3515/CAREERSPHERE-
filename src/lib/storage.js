
import { getCurrentMember } from "@/lib/memberAuth";

const SAVED_JOBS_KEY = "careersphere-saved-jobs";
const APPLICATIONS_KEY = "careersphere-applications";

function getMemberId() {
  if (typeof window === "undefined") return "guest";

  try {
    const member = getCurrentMember();
    return member?.id ? String(member.id) : "guest";
  } catch {
    return "guest";
  }
}

function getStorageKey(baseKey) {
  return `${baseKey}-${getMemberId()}`;
}

function readStorage(key) {
  if (typeof window === "undefined") return [];

  try {
    const value = localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Unable to read ${key}:`, error);
    return [];
  }
}

function writeStorage(key, value) {
  if (typeof window === "undefined") return false;

  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Unable to save ${key}:`, error);
    return false;
  }
}

function readMemberCollection(baseKey) {
  const memberKey = getStorageKey(baseKey);

  if (typeof window === "undefined") return [];

  const existing = localStorage.getItem(memberKey);

  if (existing) {
    return readStorage(memberKey);
  }

  // One-time migration from the previous shared browser keys.
  const legacy = readStorage(baseKey);

  if (legacy.length > 0) {
    writeStorage(memberKey, legacy);
  }

  return legacy;
}

export function getSavedJobs() {
  return readMemberCollection(SAVED_JOBS_KEY);
}

export function isJobSaved(jobId) {
  return getSavedJobs().some(
    (job) => String(job.id) === String(jobId)
  );
}

export function saveJob(job) {
  if (!job?.id) return getSavedJobs();

  const saved = getSavedJobs();

  if (
    saved.some(
      (item) => String(item.id) === String(job.id)
    )
  ) {
    return saved;
  }

  const updated = [job, ...saved];

  writeStorage(getStorageKey(SAVED_JOBS_KEY), updated);

  return updated;
}

export function removeSavedJob(jobId) {
  const updated = getSavedJobs().filter(
    (job) => String(job.id) !== String(jobId)
  );

  writeStorage(getStorageKey(SAVED_JOBS_KEY), updated);

  return updated;
}

export function toggleSavedJob(job) {
  if (isJobSaved(job.id)) {
    return {
      saved: false,
      jobs: removeSavedJob(job.id),
    };
  }

  return {
    saved: true,
    jobs: saveJob(job),
  };
}

export function getApplications() {
  return readMemberCollection(APPLICATIONS_KEY);
}

export function getApplicationById(applicationId) {
  return getApplications().find(
    (item) => String(item.id) === String(applicationId)
  ) || null;
}

export function hasAppliedToJob(jobId) {
  return getApplications().some(
    (item) => String(item.jobId) === String(jobId)
  );
}

export function saveApplication(application) {
  if (!application?.jobId) {
    return {
      success: false,
      message: "Job information is missing.",
      application: null,
      applications: getApplications(),
    };
  }

  const applications = getApplications();

  const existing = applications.find(
    (item) => String(item.jobId) === String(application.jobId)
  );

  if (existing) {
    return {
      success: false,
      message: "You have already recorded an application for this job.",
      application: existing,
      applications,
    };
  }

  const newApplication = {
    ...application,
    id: `APP-${Date.now()}`,
    status: "Submitted",
    appliedAt: new Date().toISOString(),
    source: "CAREERSPHERE_DEMO",
    timeline: [
      {
        status: "Submitted",
        date: new Date().toISOString(),
        note: "Application record created in CareerSphere.",
      },
    ],
  };

  const updated = [newApplication, ...applications];

  const success = writeStorage(
    getStorageKey(APPLICATIONS_KEY),
    updated
  );

  return {
    success,
    message: success
      ? "Your application record has been saved."
      : "Unable to save your application in this browser.",
    application: success ? newApplication : null,
    applications: success ? updated : applications,
  };
}
