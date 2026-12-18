import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(128, "Password cannot exceed 128 characters.");

export const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9_]{3,32}$/, "Use 3–32 letters, numbers or underscores for your username.")
  .refine(value => value !== "admin", "This username is reserved.");
export const mobileSchema = z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, "Enter 8–15 digits including your country code.").transform(value => "+" + value.replace(/^\+/, ""));

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name is too long."),
    email: emailSchema,
    password: passwordSchema,
    username: usernameSchema,
    mobile: mobileSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      path: ["confirmPassword"],
      message: "Password and confirm password do not match.",
    }
  );

export const loginSchema = z.object({
  email: z.union([emailSchema, usernameSchema]),
  password: z.string().min(1, "Password is required."),
  role: z.enum(["member", "admin"]).optional().default("member"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(10, "Reset token is missing or invalid."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "New password and confirm password do not match.",
  });

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, "Verification token is invalid."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from your current password.",
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "New password and confirm password do not match.",
  });

export const updateAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80)
    .optional(),
  email: emailSchema.optional(),
  mobile: z.union([mobileSchema, z.literal("")]).optional(),
});

export const deleteAccountSchema = z.object({
  confirmation: z
    .string()
    .trim()
    .refine((val) => val.toUpperCase() === "DELETE", {
      message: 'Type "DELETE" to confirm permanent account removal.',
    }),
});

export function formatZodError(error) {
  const first = error?.issues?.[0];
  return first?.message || "Invalid input provided.";
}
