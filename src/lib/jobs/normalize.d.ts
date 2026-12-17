import type { JobType, NormalizedJob } from "./types";

export function normalizeJob(input: Record<string, unknown>): NormalizedJob | null;
export function normalizeJobType(value: unknown): JobType;
export function stripMarkup(value: unknown): string;
