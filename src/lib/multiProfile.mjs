import { z } from "zod";

export const DEFAULT_MAX_PROFILES_PER_ACCOUNT = 10;

export const createProfileSchema = z.object({
  profileName: z.string().trim().min(1, "Enter a profile name.").max(120),
  professionalTitle: z.string().trim().max(160).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
  mode: z.enum(["blank", "duplicate"]).optional().default("blank"),
  sourceProfileId: z.string().uuid().optional().nullable(),
  activate: z.boolean().optional().default(true),
});

export const updateProfileMetaSchema = z.object({
  action: z.enum(["rename", "activate", "archive", "restore", "reset", "restore_version", "snapshot"]),
  profileName: z.string().trim().min(1).max(120).optional(),
  professionalTitle: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  versionId: z.string().uuid().optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const deleteProfileSchema = z.object({
  confirmName: z.string().trim().min(1, "Type the exact profile name to confirm permanent deletion."),
});

export function sanitizeProfileForExport(profileRow) {
  if (!profileRow || typeof profileRow !== "object") return null;
  const safeData =
    profileRow.profile_data && typeof profileRow.profile_data === "object"
      ? { ...profileRow.profile_data }
      : {};
  delete safeData.password;
  delete safeData.passwordHash;
  delete safeData.accessToken;
  delete safeData.refreshToken;
  delete safeData.token;
  return {
    exportedAt: new Date().toISOString(),
    profile: {
      id: profileRow.id,
      profileName: profileRow.profile_name,
      professionalTitle: profileRow.professional_title || "",
      description: profileRow.description || "",
      status: profileRow.status,
      completionPercentage: Number(profileRow.completion_percentage) || 0,
      createdAt: profileRow.created_at,
      updatedAt: profileRow.updated_at,
      data: safeData,
    },
  };
}
