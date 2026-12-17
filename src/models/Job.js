import mongoose from "mongoose";

const JobSchema = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 200 },
  company: { type: String, default: "Company not listed", maxlength: 200 },
  companyLogo: { type: String, default: "", maxlength: 1000 },
  location: { type: String, default: "Location not specified", maxlength: 300, index: true },
  country: { type: String, default: "", maxlength: 100, index: true },
  remote: { type: Boolean, default: false, index: true },
  jobType: { type: String, enum: ["full-time", "part-time", "contract", "freelance", "internship"], default: "full-time", index: true },
  category: { type: String, default: "Other", maxlength: 100, index: true },
  skills: { type: [String], default: [] },
  description: { type: String, default: "", maxlength: 5000 },
  salaryMin: { type: Number, default: null },
  salaryMax: { type: Number, default: null },
  currency: { type: String, default: "", maxlength: 8 },
  postedAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, default: null },
  source: { type: String, required: true, maxlength: 60 },
  sourceName: { type: String, required: true, maxlength: 100 },
  sourceUrl: { type: String, required: true, maxlength: 2000 },
  externalId: { type: String, required: true, maxlength: 200 },
  hash: { type: String, required: true, maxlength: 64 },
  status: { type: String, enum: ["active", "expired"], default: "active", index: true },
}, { timestamps: true, versionKey: false });

JobSchema.index({ source: 1, externalId: 1 }, { unique: true });
JobSchema.index({ hash: 1 }, { unique: true });
JobSchema.index({ title: "text", company: "text", skills: "text" });
JobSchema.index({ location: 1, country: 1, category: 1, jobType: 1, remote: 1, postedAt: -1 });

export default mongoose.models.Job || mongoose.model("Job", JobSchema);
