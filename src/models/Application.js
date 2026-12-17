import mongoose from "mongoose";
const ApplicationSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true }, jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
  resumeId: { type: String, default: "" }, resumeFile: { type: String, default: "" }, coverLetter: { type: String, default: "", maxlength: 12000 },
  status: { type: String, enum: ["applied", "interview", "rejected", "offer", "withdrawn"], default: "applied" }, appliedAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false });
ApplicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });
export default mongoose.models.Application || mongoose.model("Application", ApplicationSchema);
