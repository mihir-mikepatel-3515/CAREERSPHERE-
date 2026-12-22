import "server-only";
import { readFileSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { z } from "zod";

export const localDevelopment =
  process.env.NODE_ENV === "development" &&
  !process.env.VERCEL &&
  process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321";
const dir = join(process.cwd(), ".env.ai-state");
const file = join(dir, "policy.json");
export const policySchema = z
  .object({
    enabled: z.boolean(),
    model: z.enum(["qwen2.5:0.5b", "qwen2.5:1.5b"]),
    preferred: z.enum(["ollama", "rules"]),
    fallback: z.boolean(),
  })
  .strict();
export function policy() {
  const defaults = {
    enabled: false,
    model: "qwen2.5:0.5b",
    preferred: "rules",
    fallback: true,
  };
  if (!localDevelopment) return defaults;
  try {
    return policySchema.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return defaults;
  }
}
export function savePolicy(value) {
  if (!localDevelopment) throw new Error("Local settings only");
  const checked = policySchema.parse(value);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = join(dir, randomUUID());
  writeFileSync(tmp, JSON.stringify(checked), { mode: 0o600, flag: "wx" });
  renameSync(tmp, file);
}
