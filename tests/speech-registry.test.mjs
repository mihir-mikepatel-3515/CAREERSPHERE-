import test from "node:test";
import assert from "node:assert/strict";
import {
  countSpeechEnabled,
  DEFAULT_SPEECH_TO_TEXT,
  inferSpeechFieldKey,
  isExcludedSpeechRoute,
  isSpeechToTextEnabled,
  normalizeSpeechToText,
  SPEECH_FIELD_REGISTRY,
} from "../src/lib/speech/registry.mjs";

test("contact.fullName defaults to OFF while long-text fields default to ON", () => {
  assert.equal(isSpeechToTextEnabled(DEFAULT_SPEECH_TO_TEXT, "contact.fullName", { isLongText: false }), false);
  assert.equal(isSpeechToTextEnabled(DEFAULT_SPEECH_TO_TEXT, "contact.message", { isLongText: true }), true);
  assert.equal(isSpeechToTextEnabled(DEFAULT_SPEECH_TO_TEXT, "dashboard.profileComposer", { isLongText: true }), true);
  assert.equal(isSpeechToTextEnabled(DEFAULT_SPEECH_TO_TEXT, "onboarding.aboutYourself", { isLongText: true }), true);
});

test("globalEnabled=false overrides all individual field toggles", () => {
  const off = { ...DEFAULT_SPEECH_TO_TEXT, globalEnabled: false };
  for (const entry of SPEECH_FIELD_REGISTRY) {
    assert.equal(isSpeechToTextEnabled(off, entry.fieldKey, { isLongText: entry.isLongText }), false);
  }
  assert.equal(countSpeechEnabled(off).enabled, 0);
});

test("autoEnableLongText fallback applies when field has no explicit override", () => {
  const sparse = { globalEnabled: true, autoEnableLongText: true, fields: {} };
  assert.equal(isSpeechToTextEnabled(sparse, "unknown.longField", { isLongText: true }), true);
  assert.equal(isSpeechToTextEnabled(sparse, "unknown.shortField", { isLongText: false }), false);
  assert.equal(isSpeechToTextEnabled({ ...sparse, autoEnableLongText: false }, "unknown.longField", { isLongText: true }), false);
});

test("normalizeSpeechToText merges defaults cleanly for legacy records", () => {
  const normalized = normalizeSpeechToText(undefined);
  assert.equal(normalized.globalEnabled, true);
  assert.equal(normalized.autoEnableLongText, true);
  assert.equal(normalized.fields["contact.fullName"].enabled, false);
  assert.equal(normalized.fields["contact.message"].enabled, true);
  const patched = normalizeSpeechToText({ globalEnabled: true, autoEnableLongText: true, fields: { "contact.fullName": { enabled: true } } });
  assert.equal(patched.fields["contact.fullName"].enabled, true);
  assert.equal(patched.fields["contact.message"].enabled, true);
});

test("excluded print/public portfolio/resume routes never show mic buttons", () => {
  assert.equal(isExcludedSpeechRoute("/document-print"), true);
  assert.equal(isExcludedSpeechRoute("/p/mihir-patel"), true);
  assert.equal(isExcludedSpeechRoute("/portfolio/mihir-patel"), true);
  assert.equal(isExcludedSpeechRoute("/resume/mihir-patel"), true);
  assert.equal(isExcludedSpeechRoute("/candidate/portfolio"), false);
  assert.equal(isExcludedSpeechRoute("/candidate/resume"), false);
});

test("inferSpeechFieldKey maps key routes cleanly", () => {
  assert.equal(inferSpeechFieldKey("/contact", "Voice Input for message", true), "contact.message");
  assert.equal(inferSpeechFieldKey("/", "Voice Input", false), "contact.fullName");
  assert.equal(inferSpeechFieldKey("/candidate/dashboard", "Voice Input", true), "dashboard.profileComposer");
  assert.equal(inferSpeechFieldKey("/candidate/profile", "Voice Input for professional summary", true), "profile.summary");
});
