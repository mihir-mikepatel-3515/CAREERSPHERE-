export type JobType = "full-time" | "part-time" | "contract" | "freelance" | "internship";
export type JobStatus = "active" | "expired" | "hidden";

export type NormalizedJob = {
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  country: string;
  remote: boolean;
  jobType: JobType;
  category: string;
  skills: string[];
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  postedAt: Date;
  originalLanguage?: string;
  originalPostedAt?: string | Date | null;
  applyUrl?: string;
  employerUrl?: string;
  requisitionId?: string;
  postalCode?: string;
  workplace?: "remote" | "hybrid" | "on-site";
  expiresAt: Date | null;
  source: string;
  sourceName: string;
  sourceUrl: string;
  externalId: string;
  dedupeKey: string;
  status: JobStatus;
};

export type JobSyncUnit = {
  params: Record<string, string>;
  cursor?: Record<string, unknown>;
};

export type JobSyncPage = {
  jobs: NormalizedJob[];
  cursor?: Record<string, unknown>;
  hasMore?: boolean;
};

export type JobProvider = {
  id: string;
  name: string;
  configured?: () => boolean;
  buildUnits?: () => Array<Record<string, string>>;
  fetchJobs: (unit?: JobSyncUnit) => Promise<NormalizedJob[] | JobSyncPage>;
};
