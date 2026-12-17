import type { NormalizedJob } from "../types";
import { normalizeJob, normalizeJobType } from "../normalize";

export { normalizeJobType };

export async function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJson(url: string, options: RequestInit = {}, provider = "Jobs API") {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
        headers: { accept: "application/json", ...(options.headers || {}) },
      });
      if (response.ok) return await response.json();
      const error = new Error(`${provider} returned HTTP ${response.status}`);
      if (response.status !== 429 && response.status < 500) throw error;
      lastError = error;
    } catch (error) {
      lastError = error as Error;
    }
    if (attempt < 2) await wait(400 * (2 ** attempt) + Math.floor(Math.random() * 150));
  }
  throw lastError || new Error(`${provider} could not be reached.`);
}

export async function fetchText(url: string, options: RequestInit = {}, provider = "Jobs feed") {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      if (attempt === 0) await wait(Number(process.env.JOB_PROVIDER_DELAY_MS || 150));
      const response = await fetch(url, {
        ...options, cache: "no-store", signal: AbortSignal.timeout(25000),
        headers: { accept: "application/rss+xml, application/xml, text/xml, */*", ...(options.headers || {}) },
      });
      if (response.ok) return await response.text();
      const error = new Error(`${provider} returned HTTP ${response.status}`);
      if (response.status !== 429 && response.status < 500) throw error;
      lastError = error;
    } catch (error) { lastError = error as Error; }
    if (attempt < 2) await wait(400 * (2 ** attempt) + Math.floor(Math.random() * 150));
  }
  throw lastError || new Error(`${provider} could not be reached.`);
}

export function asDate(value: unknown): Date {
  const parsed = new Date(String(value || ""));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function makeNormalizedJob(input: Record<string, unknown>): NormalizedJob | null {
  return normalizeJob(input) as NormalizedJob | null;
}

export function pageLimit() {
  const configured = Number(process.env.JOB_PROVIDER_MAX_PAGES || 8);
  return Number.isInteger(configured) ? Math.max(1, Math.min(configured, 30)) : 8;
}

export function skillsFrom(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean).slice(0, 40);
  if (typeof value === "string") return value.split(/[,|]/).map((item) => item.trim()).filter(Boolean).slice(0, 40);
  return [];
}

export function salaryValue(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function sourceUrl(value: unknown, fallback = ""): string {
  try {
    const url = new URL(String(value || fallback));
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}
