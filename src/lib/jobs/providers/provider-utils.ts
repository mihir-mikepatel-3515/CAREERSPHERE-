import type { NormalizedJob } from "../types";
import { normalizeJob, normalizeJobType } from "../normalize.js";

export { normalizeJobType };

export async function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const providerNextAllowedAt = new Map<string, number>();

async function paceProvider(provider: string) {
  const configuredDelay = Number(process.env.JOB_PROVIDER_DELAY_MS || 800);
  const delay = Number.isFinite(configuredDelay) ? Math.max(250, Math.min(configuredDelay, 10000)) : 800;
  const now = Date.now();
  const waitMs = Math.max(0, (providerNextAllowedAt.get(provider) || 0) - now);
  if (waitMs) await wait(waitMs);
  providerNextAllowedAt.set(provider, Date.now() + delay);
}

function retryAfterMs(value: string | null) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

export async function fetchJson(url: string, options: RequestInit = {}, provider = "Jobs API") {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await paceProvider(provider);
      const response = await fetch(url, {
        ...options,
        cache: "no-store", redirect: "error",
        signal: AbortSignal.timeout(8500),
        headers: { accept: "application/json", ...(options.headers || {}) },
      });
      if (response.ok) return await response.json();
      lastError = Object.assign(new Error(`${provider} returned HTTP ${response.status}`), {
        status: response.status,
        retryAfterMs: retryAfterMs(response.headers.get("retry-after")),
      });
      if (response.status === 429) break;
      if (response.status !== 429 && response.status < 500) break;
      const serverWait = retryAfterMs(response.headers.get("retry-after"));
      if (serverWait > 2000) break;
      if (serverWait) await wait(serverWait);
    } catch (error) {
      lastError = error as Error;
    }
    if (attempt < 1) await wait(500 * (2 ** attempt) + Math.floor(Math.random() * 250));
  }
  throw lastError || new Error(`${provider} could not be reached.`);
}

export async function fetchText(url: string, options: RequestInit = {}, provider = "Jobs feed") {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await paceProvider(provider);
      const response = await fetch(url, {
        ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8500),
        headers: { accept: "application/rss+xml, application/xml, text/xml, */*", ...(options.headers || {}) },
      });
      if (response.ok) return await response.text();
      lastError = Object.assign(new Error(`${provider} returned HTTP ${response.status}`), {
        status: response.status,
        retryAfterMs: retryAfterMs(response.headers.get("retry-after")),
      });
      if (response.status === 429) break;
      if (response.status !== 429 && response.status < 500) break;
      const serverWait = retryAfterMs(response.headers.get("retry-after"));
      if (serverWait > 2000) break;
      if (serverWait) await wait(serverWait);
    } catch (error) { lastError = error as Error; }
    if (attempt < 1) await wait(500 * (2 ** attempt) + Math.floor(Math.random() * 250));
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
  const configured = Number(process.env.JOB_PROVIDER_MAX_PAGES || 1);
  return Number.isInteger(configured) ? Math.max(1, Math.min(configured, 30)) : 8;
}

export function skillsFrom(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean).slice(0, 40);
  if (typeof value === "string") return value.split(/[,|]/).map((item) => item.trim()).filter(Boolean).slice(0, 40);
  return [];
}

export function salaryValue(value: unknown): number | null {
  if (value == null || value === '') return null;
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
