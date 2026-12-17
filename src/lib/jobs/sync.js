import { connectMongo } from "@/lib/server/mongo";
import Job from "@/models/Job";
import JobSyncLog from "@/models/JobSyncLog";
import JobProviderSetting from "@/models/JobProviderSetting";
import { JOB_PROVIDERS } from "./providers";

const BATCH_SIZE = 750;

export async function syncJobs({ providerIds } = {}) {
  await connectMongo();
  const settings = await JobProviderSetting.find({}).lean();
  const enabled = new Map(settings.map((item) => [item.provider, item.enabled]));
  const selected = JOB_PROVIDERS.filter((provider) =>
    (!providerIds || providerIds.includes(provider.id)) && enabled.get(provider.id) !== false
  );
  const results = await Promise.all(selected.map(async (provider) => {
    const started = Date.now();
    let fetched = 0; let inserted = 0; let updated = 0; let failed = 0;
    const errors = [];
    try {
      const jobs = await provider.fetchJobs();
      fetched = jobs.length;
      for (let offset = 0; offset < jobs.length; offset += BATCH_SIZE) {
        const batch = jobs.slice(offset, offset + BATCH_SIZE);
        const ops = batch.map((job) => ({
          updateOne: {
            filter: { $or: [{ source: job.source, externalId: job.externalId }, { hash: job.hash }] },
            update: { $set: { ...job, status: "active" }, $setOnInsert: { createdAt: new Date() } },
            upsert: true,
          },
        }));
        try {
          const result = await Job.bulkWrite(ops, { ordered: false });
          inserted += result.upsertedCount || 0;
          updated += result.modifiedCount || 0;
        } catch (error) {
          failed += batch.length;
          errors.push(String(error?.message || error).slice(0, 500));
        }
      }
    } catch (error) {
      errors.push(String(error?.message || error).slice(0, 500));
      failed += 1;
    }
    const log = {
      provider: provider.id, providerName: provider.name, fetched, inserted, updated, failed,
      duration: Date.now() - started, errors,
      status: errors.length ? (fetched ? "partial" : "failed") : "success",
    };
    await JobSyncLog.create(log);
    return log;
  }));
  await Job.updateMany({ status: "active", updatedAt: { $lt: new Date(Date.now() - 30 * 86400000) } }, { $set: { status: "expired" } });
  return results;
}

export { JOB_PROVIDERS };
