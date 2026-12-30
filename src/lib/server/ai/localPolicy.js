import "server-only";
import { freePolicy } from "./costGuard.mjs";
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

export const DEFAULT_FALLBACK_ORDER = [
  "gemini",
  "groq",
  "openrouter",
  "mistral",
  "ollama",
  "openai",
  "anthropic",
  "xai",
  "deepseek",
  "rules",
];

export const policySchema = z
  .object({
    enabled: z.boolean().default(false),
    model: z.string().trim().min(1).max(120).default("qwen2.5:0.5b"),
    preferred: z.string().trim().min(1).max(40).default("rules"),
    fallback: z.boolean().default(true),
    routingMode: z.enum(["auto", "preferred", "strict", "local", "free-only"]).default("auto"),
    freeOnly: z.boolean().default(true),
    allowPaid: z.boolean().default(false),
    disabledProviders: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    modelOverrides: z.record(z.string().trim().min(1).max(40), z.string().trim().max(160)).default({}),
    fallbackOrder: z.array(z.string().trim().min(1).max(40)).max(20).default(DEFAULT_FALLBACK_ORDER),
  })
  .strict();

export function getDefaultPolicy() {
  return {
    enabled: false,
    model: "qwen2.5:0.5b",
    preferred: "rules",
    fallback: true,
    routingMode: "auto",
    freeOnly: true,
    allowPaid: false,
    disabledProviders: [],
    modelOverrides: {},
    fallbackOrder: [...DEFAULT_FALLBACK_ORDER],
  };
}

export function policy() {
  return freePolicy(readPolicy());
}

function readPolicy() {
  const defaults = getDefaultPolicy();
  if (!localDevelopment && !process.env.ALLOW_AI_POLICY_FILE) return defaults;
  try {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    return policySchema.parse({ ...defaults, ...(raw && typeof raw === "object" ? raw : {}) });
  } catch {
    return defaults;
  }
}

export function savePolicy(value) {
  if (!localDevelopment) throw new Error("Local settings only");
  const defaults = getDefaultPolicy();
  const checked = policySchema.parse({ ...defaults, ...(value && typeof value === "object" ? value : {}) });
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = join(dir, randomUUID());
  writeFileSync(tmp, JSON.stringify(checked), { mode: 0o600, flag: "wx" });
  renameSync(tmp, file);
  return checked;
}
