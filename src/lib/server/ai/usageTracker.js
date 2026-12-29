import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { localDevelopment } from "./localPolicy";
import { AI_PROVIDERS } from "./providerCatalog.mjs";

const directory = join(process.cwd(), ".env.ai-state");
const journal = join(directory, "usage.jsonl");

// Shared by the two local Next processes. No prompts, replies, user IDs or credentials.
export function testHistory() {
  if (!localDevelopment) return globalThis.__careerSphereAITests || {};
  const tests = {};
  for (const { id } of AI_PROVIDERS) {
    try { tests[id] = JSON.parse(readFileSync(join(directory, id + ".json"), "utf8")); }
    catch { /* No completed test yet. */ }
  }
  return tests;
}

export function saveTest(id, result) {
  if (!AI_PROVIDERS.some(provider => provider.id === id)) return;
  if (!localDevelopment) {
    globalThis.__careerSphereAITests = { ...globalThis.__careerSphereAITests, [id]: result };
    return;
  }
  try {
    mkdirSync(directory, {recursive:true, mode:0o700});
    const tmp = join(directory, randomUUID());
    writeFileSync(tmp, JSON.stringify(result), {mode:0o600, flag:"wx"});
    renameSync(tmp, join(directory,id + ".json"));
  } catch { console.warn("Unable to persist AI test status."); }
}

function usageRecords() {
  if (!localDevelopment) return getUsageStore();
  try {
    return readFileSync(journal,"utf8").trim().split("\n").slice(-MAX_USAGE_RECORDS).flatMap(line => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
  } catch { return getUsageStore(); }
}

const MAX_USAGE_RECORDS = 2000;

function getUsageStore() {
  if (!globalThis.__careerSphereAIUsage) {
    globalThis.__careerSphereAIUsage = [];
  }
  return globalThis.__careerSphereAIUsage;
}

export function recordAIUsage(entry) {
  const store = getUsageStore();
  const row = {
    httpStatus: Number.isInteger(entry.httpStatus) ? entry.httpStatus : null,
    provider: entry.provider,
    model: entry.model || "auto",
    feature: entry.feature,
    occurredAt: new Date().toISOString(),
    inputTokens: Number.isFinite(entry.inputTokens) ? entry.inputTokens : null,
    outputTokens: Number.isFinite(entry.outputTokens) ? entry.outputTokens : null,
    durationMs: Number.isFinite(entry.durationMs) ? entry.durationMs : null,
    status: entry.status,
    errorCategory: entry.errorCategory || null,
  };
  if (localDevelopment) {
    try {
      mkdirSync(directory, {recursive:true, mode:0o700});
      if ((statSync(journal, {throwIfNoEntry:false})?.size || 0) > 2000000) renameSync(journal, journal+".previous");
      appendFileSync(journal, JSON.stringify(row)+"\n", {mode:0o600});
      return;
    } catch { console.warn("Local AI usage storage unavailable."); }
  }
  store.push(row);
  if (store.length > MAX_USAGE_RECORDS) {
    store.splice(0, store.length - MAX_USAGE_RECORDS);
  }
}

export function getAIUsageSummary() {
  const records = usageRecords();
  const byProvider = {};
  const byFeature = {};
  const byModel = {};
  let successful = 0;
  let failed = 0;

  for (const record of records) {
    byProvider[record.provider] = (byProvider[record.provider] || 0) + 1;
    byFeature[record.feature] = (byFeature[record.feature] || 0) + 1;
    byModel[`${record.provider}/${record.model}`] =
      (byModel[`${record.provider}/${record.model}`] || 0) + 1;
    if (record.status === "success") successful += 1;
    else failed += 1;
  }

  return {
    retention: localDevelopment ? "Latest 2,000 local attempts" : "Current server process only",
    averageMs: records.length ? Math.round(records.reduce((sum, row) => sum + (row.durationMs || 0),0) / records.length) : 0,
    lastFailure: records.findLast(row => row.status === "error") || null,
    total: records.length,
    successful,
    failed,
    byProvider,
    byFeature,
    byModel,
    inputTokens: records.reduce(
      (total, record) => total + (record.inputTokens || 0),
      0
    ),
    outputTokens: records.reduce(
      (total, record) => total + (record.outputTokens || 0),
      0
    ),
    tokenCountsAvailable: records.some(
      (record) => record.inputTokens !== null || record.outputTokens !== null
    ),
    estimatedCost: null,
  };
}
