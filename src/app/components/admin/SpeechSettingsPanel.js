"use client";

import { useEffect, useState } from "react";
import { Loader2, Mic, Save } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import {
  SPEECH_SETTINGS_UPDATED_EVENT,
  useSpeechSettings,
} from "@/context/SpeechSettingsContext";
import {
  buildDefaultSpeechSettings,
  countEnabledSpeechFields,
  DEFAULT_SPEECH_SETTINGS,
  fieldKey,
  normalizeSpeechSettings,
  SPEECH_MODULES,
} from "@/lib/speech/speechSettings.mjs";
import s from "./SpeechSettingsPanel.module.css";

function ToggleSwitch({ checked, disabled, onChange, ariaLabel }) {
  return (
    <label className={s.switch}>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={s.slider} aria-hidden="true" />
    </label>
  );
}

export default function SpeechSettingsPanel() {
  const toast = useToast();
  const { applySettings } = useSpeechSettings();
  const [settings, setSettings] = useState(DEFAULT_SPEECH_SETTINGS);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/speech-settings", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load speech-to-text settings.");
        }
        setSettings(normalizeSpeechSettings(data.settings));
        setReady(true);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setMessage(err?.message || "Speech-to-text settings unavailable.");
      });
    return () => controller.abort();
  }, []);

  function updateGlobal(enabled) {
    setMessage("");
    setSettings((prev) => ({ ...prev, enabled }));
  }

  function updateAll(enabled) {
    setMessage("");
    setSettings(buildDefaultSpeechSettings(enabled));
  }

  function updateModule(moduleId, enabled) {
    setMessage("");
    const mod = SPEECH_MODULES.find((item) => item.id === moduleId);
    setSettings((prev) => {
      const nextFields = { ...prev.fields };
      if (mod) {
        for (const field of mod.fields) {
          nextFields[fieldKey(moduleId, field.id)] = enabled;
        }
      }
      return {
        ...prev,
        modules: { ...prev.modules, [moduleId]: enabled },
        fields: nextFields,
      };
    });
  }

  function updateField(moduleId, fieldId, enabled) {
    setMessage("");
    setSettings((prev) => {
      const key = fieldKey(moduleId, fieldId);
      const nextFields = { ...prev.fields, [key]: enabled };
      const mod = SPEECH_MODULES.find((item) => item.id === moduleId);
      const anyFieldEnabled = mod
        ? mod.fields.some((f) => Boolean(nextFields[fieldKey(moduleId, f.id)]))
        : prev.modules[moduleId];
      return {
        ...prev,
        modules: {
          ...prev.modules,
          [moduleId]: enabled ? true : anyFieldEnabled,
        },
        fields: nextFields,
      };
    });
  }

  async function handleSave() {
    if (!ready || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/speech-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "Unable to save speech-to-text settings.");
      }
      const saved = normalizeSpeechSettings(data.settings || settings);
      setSettings(saved);
      applySettings(saved);
      window.dispatchEvent(
        new CustomEvent(SPEECH_SETTINGS_UPDATED_EVENT, {
          detail: { settings: saved },
        })
      );
      setMessage("Speech-to-text settings saved.");
      toast.success("Speech-to-text settings saved.");
    } catch (err) {
      const text = err?.message || "Unable to save speech-to-text settings.";
      setMessage(text);
      toast.error(text);
    } finally {
      setSaving(false);
    }
  }

  const { active, total } = countEnabledSpeechFields(settings);

  return (
    <section className={`cs-admin-card ${s.panel}`} aria-labelledby="speech-settings-title">
      <div className={s.header}>
        <div className={s.titleGroup}>
          <span className={s.iconBox} aria-hidden="true">
            <Mic size={20} />
          </span>
          <div>
            <h2 id="speech-settings-title">Speech-to-Text Management</h2>
            <p>
              Control microphone availability globally, per page/module, or per eligible text field.
              Manual typing and saved content are never affected.
            </p>
          </div>
        </div>

        <div className={s.bulkRow}>
          <span className={s.countBadge} role="status">
            {active} of {total} fields enabled
          </span>
          <button
            type="button"
            className={s.ghostBtn}
            disabled={!ready || saving}
            onClick={() => updateAll(true)}
          >
            Enable All
          </button>
          <button
            type="button"
            className={s.ghostBtn}
            disabled={!ready || saving}
            onClick={() => updateAll(false)}
          >
            Disable All
          </button>
        </div>
      </div>

      <div className={s.globalCard}>
        <div>
          <strong>Global Speech-to-Text</strong>
          <span>
            {settings.enabled
              ? "Enabled across CareerSphere according to the module and field toggles below."
              : "Disabled globally. All microphone buttons are hidden across the website."}
          </span>
        </div>
        <ToggleSwitch
          checked={settings.enabled}
          disabled={!ready || saving}
          onChange={updateGlobal}
          ariaLabel="Toggle global speech-to-text"
        />
      </div>

      <div className={s.moduleGrid}>
        {SPEECH_MODULES.map((mod) => {
          const modEnabled = Boolean(settings.modules[mod.id]);
          const effectiveDisabled = !ready || saving || !settings.enabled;
          return (
            <div
              key={mod.id}
              className={`${s.moduleCard} ${!settings.enabled || !modEnabled ? s.moduleDisabled : ""}`}
            >
              <div className={s.moduleHead}>
                <div>
                  <h3>{mod.label}</h3>
                  <p>{mod.description}</p>
                </div>
                <ToggleSwitch
                  checked={modEnabled}
                  disabled={effectiveDisabled}
                  onChange={(val) => updateModule(mod.id, val)}
                  ariaLabel={`Toggle ${mod.label} speech-to-text`}
                />
              </div>

              <div className={s.fieldList}>
                {mod.fields.map((field) => {
                  const key = fieldKey(mod.id, field.id);
                  const fieldEnabled = Boolean(settings.fields[key]);
                  return (
                    <div key={key} className={s.fieldRow}>
                      <span>{field.label}</span>
                      <ToggleSwitch
                        checked={fieldEnabled}
                        disabled={effectiveDisabled || !modEnabled}
                        onChange={(val) => updateField(mod.id, field.id, val)}
                        ariaLabel={`Toggle speech-to-text for ${field.label}`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className={s.footer}>
        <span className={s.statusMsg} role="status">
          {message}
        </span>
        <button
          type="button"
          className="cs-admin-btn"
          disabled={!ready || saving}
          onClick={handleSave}
        >
          {saving ? <Loader2 size={16} className="cs-spin" /> : <Save size={16} />}
          {saving ? "Saving…" : "Save Speech-to-Text Settings"}
        </button>
      </div>
    </section>
  );
}
