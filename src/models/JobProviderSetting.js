import mongoose from "mongoose";

const JobProviderSettingSchema = new mongoose.Schema({
  provider: { type: String, required: true, unique: true },
  enabled: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });

export default mongoose.models.JobProviderSetting || mongoose.model("JobProviderSetting", JobProviderSettingSchema);
