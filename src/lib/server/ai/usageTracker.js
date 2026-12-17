const MAX_USAGE_RECORDS = 2000;

function getUsageStore() {
  if (!globalThis.__careerSphereAIUsage) {
    globalThis.__careerSphereAIUsage = [];
  }
  return globalThis.__careerSphereAIUsage;
}

export function recordAIUsage(entry) {
  const store = getUsageStore();
  store.push({
    userId: entry.userId,
    provider: entry.provider,
    model: entry.model,
    feature: entry.feature,
    occurredAt: new Date().toISOString(),
    inputTokens: Number.isFinite(entry.inputTokens) ? entry.inputTokens : null,
    outputTokens: Number.isFinite(entry.outputTokens) ? entry.outputTokens : null,
    estimatedCost: null,
    durationMs: Number.isFinite(entry.durationMs) ? entry.durationMs : null,
    status: entry.status,
    errorCategory: entry.errorCategory || null,
  });

  if (store.length > MAX_USAGE_RECORDS) {
    store.splice(0, store.length - MAX_USAGE_RECORDS);
  }
}

export function getAIUsageSummary() {
  const records = getUsageStore();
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
    retention: "Current server process only; configure durable storage for production reporting.",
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
