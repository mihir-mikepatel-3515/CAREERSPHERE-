import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultSpeechSettings,
  countEnabledSpeechFields,
  DEFAULT_SPEECH_SETTINGS,
  inferSpeechTarget,
  isVoiceInputEnabled,
  normalizeSpeechSettings,
  SPEECH_MODULES,
} from "../src/lib/speech/speechSettings.mjs";

test("default settings enable all modules and fields", () => {
  const { active, total } = countEnabledSpeechFields(DEFAULT_SPEECH_SETTINGS);
  assert.ok(total > 0);
  assert.equal(active, total);
  assert.equal(isVoiceInputEnabled(DEFAULT_SPEECH_SETTINGS, { moduleId: "dashboard", fieldId: "composer" }), true);
});

test("global toggle overrides module and field toggles", () => {
  const disabled = { ...DEFAULT_SPEECH_SETTINGS, enabled: false };
  assert.equal(isVoiceInputEnabled(disabled, { moduleId: "dashboard", fieldId: "composer" }), false);
  assert.equal(isVoiceInputEnabled(disabled, { moduleId: "contact", fieldId: "message" }), false);
  assert.equal(countEnabledSpeechFields(disabled).active, 0);
});

test("module and field toggles control visibility independently", () => {
  const settings = normalizeSpeechSettings({
    enabled: true,
    modules: { contact: false, dashboard: true },
    fields: { "dashboard.composer": true, "profile.summary": false },
  });
  assert.equal(isVoiceInputEnabled(settings, { moduleId: "contact", fieldId: "message" }), false);
  assert.equal(isVoiceInputEnabled(settings, { moduleId: "contact", fieldId: "fullName" }), false);
  assert.equal(isVoiceInputEnabled(settings, { moduleId: "dashboard", fieldId: "composer" }), true);
  assert.equal(isVoiceInputEnabled(settings, { moduleId: "profile", fieldId: "summary" }), false);
  assert.equal(isVoiceInputEnabled(settings, { moduleId: "profile", fieldId: "headline" }), true);
});

test("buildDefaultSpeechSettings(false) disables all toggles cleanly", () => {
  const allOff = buildDefaultSpeechSettings(false);
  assert.equal(allOff.enabled, false);
  for (const mod of SPEECH_MODULES) {
    assert.equal(allOff.modules[mod.id], false);
  }
  assert.equal(countEnabledSpeechFields(allOff).active, 0);
});

test("inferSpeechTarget maps routes and aria labels to canonical settings", () => {
  assert.deepEqual(inferSpeechTarget("/candidate/dashboard", "Voice Input"), { moduleId: "dashboard", fieldId: "composer" });
  assert.deepEqual(inferSpeechTarget("/contact", "Voice Input for message"), { moduleId: "contact", fieldId: "message" });
  assert.deepEqual(inferSpeechTarget("/", "Voice Input"), { moduleId: "contact", fieldId: "fullName" });
  assert.deepEqual(inferSpeechTarget("/candidate/cover-letters", "Voice Input for cover letter body"), { moduleId: "builders", fieldId: "coverLetter" });
  assert.deepEqual(inferSpeechTarget("/candidate/profile", "Voice Input for professional summary"), { moduleId: "profile", fieldId: "summary" });
  assert.deepEqual(inferSpeechTarget("/candidate/portfolio", "Voice Input for portfolio biography"), { moduleId: "portfolio", fieldId: "editor" });
  assert.deepEqual(inferSpeechTarget("/candidate/applications", "Voice Input for application notes"), { moduleId: "jobs", fieldId: "applications" });
});
