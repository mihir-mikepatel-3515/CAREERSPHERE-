import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { JOB_PROVIDERS } from "./providers";
import { indexVacancyEmbeddings } from "./job-embeddings";
import { recheckCorroboratedVacancy } from "./job-corroboration.mjs";
import { verifyNextVacancy } from "./job-verification.mjs";
import { recalculateNextPreview } from "./job-matching-admin";
import { translateNextJob } from "./job-translation";
import { upsertProviderJobs } from "./sync-core.mjs";

const DEFAULT_BATCH_UNITS = 2;
const MAX_ATTEMPTS = 6;

const SOURCE_INTERVALS = { jobicy: 60, remotive: 360, weworkremotely: 60, remoteok: 60 };

export function syncMinimumMinutes(providerId) {
  return SOURCE_INTERVALS[providerId] ?? 15;
}

function configuredProviders(providerIds) {
  return JOB_PROVIDERS.filter(provider =>
    (!providerIds || providerIds.includes(provider.id)) && provider.configured?.() !== false
  );
}

export async function enqueueSyncQueue({ providerIds, automatic = false } = {}) {
  const providers = configuredProviders(providerIds);
  const units = providers.flatMap(provider => (provider.buildUnits?.() || [{}]).map(params => ({
    provider: provider.id,
    params,
    minimumMinutes: syncMinimumMinutes(provider.id),
  })));
  const { data, error } = await createSupabaseAdminClient().rpc("enqueue_job_sync", {
    p_units: units,
    p_automatic: automatic,
  });
  if (error) throw error;
  return { ...data, providers: providers.map(({ id }) => id) };
}

async function writeSyncLog(supabase, entry) {
  const { error } = await supabase.from("sync_logs").insert({
    provider: entry.provider,
    fetched: entry.fetched,
    inserted: entry.inserted,
    updated: entry.updated,
    failed: entry.failed,
    duration_ms: entry.durationMs,
    status: entry.status,
    error_messages: entry.errorMessages,
  });
  if (error) console.error("Unable to save job sync log.", error.message);
}

async function processUnit(supabase, queueItem, provider) {
  const started = Date.now();
  let fetched = 0;
  let inserted = 0;
  let updated = 0;
  let failed = 0;
  const errors = [];
  try {
    const response = await provider.fetchJobs({ params: queueItem.params || {}, cursor: queueItem.cursor || {} });
    const jobs = Array.isArray(response) ? response : response.jobs || [];
    fetched = jobs.length;
    const persisted = await upsertProviderJobs(supabase, [...new Map(jobs.filter(job => !job.expiresAt || new Date(job.expiresAt) > new Date()).map(job => [job.externalId, job])).values()]);
    inserted = persisted.inserted;
    updated = persisted.updated;
    const hasMore = !Array.isArray(response) && Boolean(response.hasMore);
    const { error } = await supabase.from("sync_queue").update({
      // A successful page starts a fresh retry budget for the next cursor.
      ...(hasMore ? { attempts: 0 } : {}),
      status: hasMore ? "queued" : "complete",
      cursor: hasMore ? response.cursor || {} : queueItem.cursor || {},
      last_error: null,
      run_after: new Date(Date.now() + (hasMore ? provider.pageDelayMs || 0 : 0)).toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", queueItem.id);
    if (error) throw error;
  } catch (error) {
    failed = 1;
    errors.push(String(error?.message || error).slice(0, 1000));
    const attempts = Number(queueItem.attempts) || 1;
    const terminal = attempts >= MAX_ATTEMPTS;
    const retrySeconds = Math.max(
      Math.min(1800, 30 * (2 ** Math.max(0, attempts - 1))),
      Math.ceil((error?.retryAfterMs || 0) / 1000),
      error?.status === 429 ? syncMinimumMinutes(provider.id) * 60 : 0,
    );
    await supabase.from("sync_queue").update({
      status: terminal ? "failed" : "queued",
      last_error: errors[0],
      run_after: new Date(Date.now() + retrySeconds * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", queueItem.id);
  }
  const entry = {
    provider: queueItem.provider,
    fetched,
    inserted,
    updated,
    failed,
    durationMs: Date.now() - started,
    status: failed ? (fetched ? "partial" : "failed") : "success",
    errorMessages: errors,
  };
  await writeSyncLog(supabase, entry);
  return entry;
}

async function expireStaleJobs(supabase) {
  const now = Date.now();
  const expiredAt = new Date(now - 30 * 86400000).toISOString();
  const archivedAt = new Date(now - 90 * 86400000).toISOString();
  const [{ error: expireError }, { error: archiveError }] = await Promise.all([
    supabase.from("jobs").update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("status", "active").neq("source", "careersphere").or(`updated_at.lt.${expiredAt},expires_at.lte.${new Date(now).toISOString()}`),
    supabase.from("jobs").update({ status: "hidden", updated_at: new Date().toISOString() })
      .eq("status", "expired").neq("source", "careersphere").lt("updated_at", archivedAt),
  ]);
  if (expireError) throw expireError;
  if (archiveError) throw archiveError;
}

export async function processSyncQueue({ maxItems = DEFAULT_BATCH_UNITS, budgetMs = 50000, automatic = false, providerIds } = {}) {
  const supabase = createSupabaseAdminClient();
  const deadline = Date.now() + Math.max(1000, Math.min(budgetMs, 50000));
  const byId = new Map(configuredProviders(providerIds).map(provider => [provider.id, provider]));
  const providers = [...byId.keys()];
  const results = [];
  for (let i = 0; i < maxItems && Date.now() < deadline - 22000; i += 1) {
    const { data: claimed, error } = await supabase.rpc("claim_job_sync_work", {
      p_providers: providers,
      p_automatic: automatic,
    });
    if (error) throw error;
    const queueItem = claimed?.[0];
    if (!queueItem) break;
    results.push(await processUnit(supabase, queueItem, byId.get(queueItem.provider)));
  }
  if (results.length) await expireStaleJobs(supabase);
  if (automatic && Date.now() < deadline - 16000) {
    await Promise.allSettled([
      recheckCorroboratedVacancy(supabase).then(claimed => claimed || verifyNextVacancy(supabase)),
      translateNextJob(supabase),
      indexVacancyEmbeddings(supabase),
      recalculateNextPreview(supabase,AbortSignal.timeout(Math.max(1,deadline-Date.now()-1000))),
    ]).then(outcomes => outcomes.forEach(result => {
      if (result.status === "rejected") console.warn("Job enrichment unavailable.", result.reason?.code || result.reason?.name);
    }));
  }
  return { results, claimed: results.length, processed: results.length, completedAt: new Date().toISOString() };
}

export async function syncJobs({ providerIds, enqueue = true, maxItems = DEFAULT_BATCH_UNITS } = {}) {
  const queued = enqueue ? await enqueueSyncQueue({ providerIds }) : null;
  const batch = await processSyncQueue({ maxItems, budgetMs: 50000, providerIds });
  return { queued, ...batch };
}

export { JOB_PROVIDERS };
