import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { registerSchema, formatZodError } from "@/lib/authValidation";
import { jsonError } from "./authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export function demoEnabled() {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && !process.env.VERCEL_ENV &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321" &&
    process.env.DEMO_OTP_ENABLED === "true" && /^\d{5}$/.test(process.env.DEMO_OTP_CODE || "");
}

export function demoAddress(email) {
  return createHash("sha256").update(email).digest("hex") + "@demo.invalid";
}

const sessions = globalThis.csRegistrationSessions ??= new Map();
const cookie = "cs_demo_registration";
const ttl = 900;
const options = { httpOnly:true, sameSite:"strict", path:"/api/auth/register", maxAge:ttl };

export function registrationState(request) {
  const now = Date.now();
  for (const [key, value] of sessions) if (value.expires <= now) sessions.delete(key);
  const id = request.cookies.get(cookie)?.value;
  return { id, state:sessions.get(id) };
}

export function progress(state) {
  return NextResponse.json({ demo:true, step:state?.step, fields:state?.fields,
    retry:Math.max(0, Math.ceil(((state?.resend || 0)-Date.now())/1000)) },
    {headers:{"Cache-Control":"private, no-store"}});
}

export async function demoRegistration(request, body) {
  const {id,state} = registrationState(request);
  if (body.action === "start") {
    const result = registerSchema.safeParse(body);
    if (!result.success) return jsonError(formatZodError(result.error));
    const {name,email,username,mobile} = result.data;
    const db = createSupabaseAdminClient();
    const taken = await db.rpc("registration_taken",{candidate:email});
    if (taken.error) {
      console.error("Demo registration availability check failed:", {
        code: taken.error.code,
        message: taken.error.message,
      });
      return jsonError("Registration database unavailable.",503);
    }
    if (taken.data) return jsonError("This email is already registered.",409);
    if (sessions.size >= 1000) return jsonError("Please try later.",429);
    const key = randomBytes(32).toString("hex");
    const next = {fields:{name,email,username,mobile}, step:"email", expires:Date.now()+ttl*1000, resend:Date.now()+30000};
    sessions.delete(id);
    sessions.set(key,next);
    const response = progress(next);
    response.cookies.set(cookie,key,options);
    return response;
  }
  if (!state) return jsonError("Registration expired. Please start again.",410);
  if (body.action === "cancel") {
    sessions.delete(id);
    const response = progress();
    response.cookies.set(cookie,"",{...options,maxAge:0});
    return response;
  }
  if (body.action === "resend" && state.step !== "create") {
    if (Date.now()<state.resend) return jsonError("Please wait before requesting another code.",429);
    state.resend = Date.now()+30000;
    return progress(state);
  }
  if (body.action !== state.step) return jsonError("Complete the current verification step first.",409);
  if (state.step !== "create") {
    if (body.code !== process.env.DEMO_OTP_CODE) return jsonError("Incorrect code. Please try again.");
    state.step = state.step === "email" ? "mobile" : "create";
    state.resend = Date.now()+30000;
    return progress(state);
  }
  const result = registerSchema.safeParse({...state.fields,password:body.password,confirmPassword:body.confirmPassword});
  if (!result.success) return jsonError(formatZodError(result.error));
  if (state.busy) return jsonError("Registration in progress.",409);
  state.busy = true;
  try {
    const {name,email,mobile,username,password} = result.data;
    const {error} = await createSupabaseAdminClient().auth.admin.createUser({
      email:demoAddress(email), email_confirm:true, phone:mobile, phone_confirm:true, password,
      app_metadata:{demo_email:email,role:"member"}, user_metadata:{full_name:name,username,mobile}
    });
    if (error) return jsonError("Unable to create account. Check for a duplicate username, email or mobile.",409);
    sessions.delete(id);
    const response = NextResponse.json({success:true});
    response.cookies.set(cookie,"",{...options,maxAge:0});
    return response;
  } finally { state.busy=false; }
}
