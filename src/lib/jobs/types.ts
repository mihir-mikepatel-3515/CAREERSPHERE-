export type JobType = "full-time" | "part-time" | "contract" | "freelance" | "internship";
export type JobStatus = "active" | "expired";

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
  expiresAt: Date | null;
  source: string;
  sourceName: string;
  sourceUrl: string;
  externalId: string;
  hash: string;
  status: JobStatus;
};

export type JobProvider = {
  id: string;
  name: string;
  fetchJobs: () => Promise<NormalizedJob[]>;
};
