import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { JOB_PROVIDERS } from "./providers";
import { UPSERT_BATCH_SIZE, stableJson, upsertProviderJobs } from "./sync-core.mjs";

const DEFAULT_BATCH_UNITS = 2;
const MAX_ATTEMPTS = 6;

export async function enqueueSyncQueue({ providerIds } = {}) {
  const supabase = createSupabaseAdminClient();
  const [settingsResult, pendingResult] = await Promise.all([
    supabase.from("provider_settings").select("provider, enabled"),
    supabase.from("sync_queue").select("provider, params").in("status", ["queued", "processing"]).limit(10000),
  ]);
  if (settingsResult.error) throw settingsResult.error;
  if (pendingResult.error) throw pendingResult.error;
  const enabledByProvider = new Map((settingsResult.data || []).map((row) => [row.provider, row.enabled]));
  const pending = new Set((pendingResult.data || []).map((row) => `${row.provider}:${stableJson(row.params || {})}`));
  const selected = JOB_PROVIDERS.filter((provider) =>
    (!providerIds || providerIds.includes(provider.id)) &&
    enabledByProvider.get(provider.id) !== false &&
    provider.configured?.() !== false
  );
  const units = [];
  for (const provider of selected) {
    const paramsList = provider.buildUnits?.() || [{}];
    for (const params of paramsList) {
      const key = `${provider.id}:${stableJson(params)}`;
      if (pending.has(key)) continue;
      units.push({ provider: provider.id, params, status: "queued", cursor: {}, attempts: 0 });
      pending.add(key);
    }
  }
  let inserted = 0;
  for (let offset = 0; offset < units.length; offset += UPSERT_BATCH_SIZE) {
    const batch = units.slice(offset, offset + UPSERT_BATCH_SIZE);
    const { error } = await supabase.from("sync_queue").insert(batch);
    if (error) throw error;
    inserted += batch.length;
  }
  return { enqueued: inserted, providers: selected.map(({ id }) => id) };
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
    const retrySeconds = Math.min(1800, 30 * (2 ** Math.max(0, attempts - 1)));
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

export async function processSyncQueue({ maxItems = DEFAULT_BATCH_UNITS, budgetMs = 50000 } = {}) {
  const supabase = createSupabaseAdminClient();
  const { data: claimed, error } = await supabase.rpc("claim_sync_queue", { p_limit: maxItems });
  if (error) throw error;
  const deadline = Date.now() + Math.max(1000, Math.min(budgetMs, 50000));
  const byId = new Map(JOB_PROVIDERS.map((provider) => [provider.id, provider]));
  const results = [];
  for (const queueItem of claimed || []) {
    if (Date.now() >= deadline - 1000) {
      await supabase.from("sync_queue").update({ status: "queued", updated_at: new Date().toISOString() }).eq("id", queueItem.id);
      continue;
    }
    const provider = byId.get(queueItem.provider);
    if (!provider) {
      await supabase.from("sync_queue").update({ status: "failed", last_error: "Unknown job provider.", updated_at: new Date().toISOString() }).eq("id", queueItem.id);
      continue;
    }
    results.push(await processUnit(supabase, queueItem, provider));
  }
  await expireStaleJobs(supabase);
  return { results, claimed: (claimed || []).length, processed: results.length, completedAt: new Date().toISOString() };
}

export async function syncJobs({ providerIds, enqueue = true, maxItems = DEFAULT_BATCH_UNITS } = {}) {
  const queued = enqueue ? await enqueueSyncQueue({ providerIds }) : null;
  const batch = await processSyncQueue({ maxItems, budgetMs: 50000 });
  return { queued, ...batch };
}

export { JOB_PROVIDERS };
