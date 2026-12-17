import mongoose from "mongoose";

const JobSyncLogSchema = new mongoose.Schema({
  provider: { type: String, required: true, index: true },
  providerName: { type: String, default: "" },
  fetched: { type: Number, default: 0 },
  inserted: { type: Number, default: 0 },
  updated: { type: Number, default: 0 },
  failed: { type: Number, default: 0 },
  duration: { type: Number, default: 0 },
  status: { type: String, enum: ["success", "partial", "failed", "skipped"], default: "success" },
  errors: { type: [String], default: [] },
}, { timestamps: true, versionKey: false });

JobSyncLogSchema.index({ provider: 1, createdAt: -1 });

export default mongoose.models.JobSyncLog || mongoose.model("JobSyncLog", JobSyncLogSchema);
