"use client";

import { useMemo, useState } from "react";
import {
  buildDefaultSpeechToText,
  countSpeechEnabled,
  isSpeechToTextEnabled,
  normalizeSpeechToText,
  SPEECH_FIELD_REGISTRY,
  SPEECH_SECTIONS,
} from "@/lib/speech/registry.mjs";
import s from "./SpeechToTextTab.module.css";

function Switch({ checked, disabled, label, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled}
      className={s.toggle}
      onClick={() => onToggle(!checked)}
    >
      <span className={s.knob} aria-hidden="true" />
    </button>
  );
}

export function SpeechToTextPreview({ draftConfig, liveConfig }) {
  const draft = normalizeSpeechToText(draftConfig);
  const live = normalizeSpeechToText(liveConfig);

  const changes = [];
  if (draft.globalEnabled !== live.globalEnabled) {
    changes.push({
      key: "global",
      label: "Master Speech-to-Text switch",
      draftState: draft.globalEnabled ? "Visible (draft)" : "Hidden (draft)",
      liveState: live.globalEnabled ? "Visible (live)" : "Hidden (live)",
      on: draft.globalEnabled,
    });
  }
  if (draft.autoEnableLongText !== live.autoEnableLongText) {
    changes.push({
      key: "autoLong",
      label: "Default for large text boxes",
      draftState: draft.autoEnableLongText ? "ON (draft)" : "OFF (draft)",
      liveState: live.autoEnableLongText ? "ON (live)" : "OFF (live)",
      on: draft.autoEnableLongText,
    });
  }
  for (const entry of SPEECH_FIELD_REGISTRY) {
    const dVal = Boolean(draft.fields[entry.fieldKey]?.enabled);
    const lVal = Boolean(live.fields[entry.fieldKey]?.enabled);
    if (dVal !== lVal) {
      changes.push({
        key: entry.fieldKey,
        label: entry.label,
        draftState: dVal ? "Visible (draft)" : "Hidden (draft)",
        liveState: lVal ? "Visible (live)" : "Hidden (live)",
        on: dVal,
      });
    }
  }

  const { enabled, total } = countSpeechEnabled(draft);

  return (
    <div>
      <p>
        Draft active: <strong>{enabled} / {total}</strong> registered fields.
        {draft.globalEnabled ? "" : " Master switch is OFF (all mics hidden)."}
      </p>
      {changes.length === 0 ? (
        <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 8 }}>
          Draft matches the live published Speech-to-Text configuration.
        </p>
      ) : (
        <div className={s.diffList}>
          {changes.slice(0, 12).map((item) => (
            <div key={item.key} className={s.diffItem}>
              <span>{item.label}</span>
              <span className={item.on ? s.diffStateOn : s.diffStateOff}>
                {item.draftState} · {item.liveState}
              </span>
            </div>
          ))}
          {changes.length > 12 && (
            <small style={{ color: "var(--text-secondary)" }}>
              +{changes.length - 12} more pending change(s)
            </small>
          )}
        </div>
      )}
    </div>
  );
}

export default function SpeechToTextTab({ value, onChange, disabled = false }) {
  const config = useMemo(() => normalizeSpeechToText(value), [value]);
  const [query, setQuery] = useState("");
  const [sectionFilter, setSectionFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");

  function updateConfig(next) {
    onChange(normalizeSpeechToText(next));
  }

  function handleBulkLongText() {
    const nextFields = { ...config.fields };
    for (const entry of SPEECH_FIELD_REGISTRY) {
      if (entry.isLongText) nextFields[entry.fieldKey] = { enabled: true };
    }
    updateConfig({ ...config, autoEnableLongText: true, fields: nextFields });
  }

  function handleDisableShort() {
    const nextFields = { ...config.fields };
    for (const entry of SPEECH_FIELD_REGISTRY) {
      if (!entry.isLongText) nextFields[entry.fieldKey] = { enabled: false };
    }
    updateConfig({ ...config, fields: nextFields });
  }

  function handleResetDefaults() {
    updateConfig(buildDefaultSpeechToText());
  }

  const filtered = SPEECH_FIELD_REGISTRY.filter((entry) => {
    if (sectionFilter !== "All" && entry.section !== sectionFilter) return false;
    if (typeFilter === "Long Text" && !entry.isLongText) return false;
    if (typeFilter === "Single-Line" && entry.isLongText) return false;
    const q = query.trim().toLowerCase();
    if (q) {
      const hay = `${entry.label} ${entry.fieldKey} ${entry.route} ${entry.section}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const grouped = SPEECH_SECTIONS.map((sectionName) => ({
    sectionName,
    entries: filtered.filter((e) => e.section === sectionName),
  })).filter((g) => g.entries.length > 0);

  const { enabled, total } = countSpeechEnabled(config);

  return (
    <div className={s.wrap}>
      <div className={s.globalCard}>
        <div className={s.switchRow}>
          <div className={s.switchRowText}>
            <strong>Enable Speech-to-Text across website</strong>
            <span>Master kill switch. When OFF, all microphone buttons are unmounted globally.</span>
          </div>
          <Switch
            checked={config.globalEnabled}
            disabled={disabled}
            label="Enable Speech-to-Text across website"
            onToggle={(globalEnabled) => updateConfig({ ...config, globalEnabled })}
          />
        </div>

        <div className={s.switchRow}>
          <div className={s.switchRowText}>
            <strong>Enable by default on all large / high word-limit text boxes</strong>
            <span>Applies automatically when a long-text field has no explicit override.</span>
          </div>
          <Switch
            checked={config.autoEnableLongText}
            disabled={disabled}
            label="Enable by default on all large text boxes"
            onToggle={(autoEnableLongText) => updateConfig({ ...config, autoEnableLongText })}
          />
        </div>

        <div className={s.metaRow}>
          <span className={s.counter} role="status">
            {enabled} enabled / {total} registered fields
          </span>
          <div className={s.bulkBtns}>
            <button type="button" className={s.bulkBtn} disabled={disabled} onClick={handleBulkLongText}>
              Enable All Long Text
            </button>
            <button type="button" className={s.bulkBtn} disabled={disabled} onClick={handleDisableShort}>
              Disable All Short Inputs
            </button>
            <button type="button" className={s.bulkBtn} disabled={disabled} onClick={handleResetDefaults}>
              Reset to Defaults
            </button>
          </div>
        </div>
      </div>

      {!config.globalEnabled && (
        <div className={s.banner} role="alert">
          Master Speech-to-Text switch is OFF — all mic buttons are hidden on the website. Individual toggle values are preserved and will restore when turned back ON.
        </div>
      )}

      <div className={s.controlsBar}>
        <input
          type="search"
          className={s.searchInput}
          placeholder="Search fields, routes, or keys (e.g. Full Name, contact, resume)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={s.pillRow} role="group" aria-label="Filter by section">
          {["All", ...SPEECH_SECTIONS].map((sec) => (
            <button
              key={sec}
              type="button"
              className={`${s.pill} ${sectionFilter === sec ? s.pillActive : ""}`}
              onClick={() => setSectionFilter(sec)}
            >
              {sec}
            </button>
          ))}
        </div>
        <div className={s.pillRow} role="group" aria-label="Filter by field type">
          {["All", "Long Text", "Single-Line"].map((t) => (
            <button
              key={t}
              type="button"
              className={`${s.pill} ${typeFilter === t ? s.pillActive : ""}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {grouped.length === 0 ? (
        <p className={s.empty}>No matching fields found.</p>
      ) : (
        grouped.map(({ sectionName, entries }) => (
          <div
            key={sectionName}
            className={`${s.groupCard} ${!config.globalEnabled ? s.groupCardDim : ""}`}
          >
            <div className={s.groupHead}>{sectionName}</div>
            {entries.map((entry) => {
              const storedValue = Boolean(config.fields[entry.fieldKey]?.enabled);
              const effectivelyOn = isSpeechToTextEnabled(config, entry.fieldKey, {
                isLongText: entry.isLongText,
              });
              return (
                <div key={entry.fieldKey} className={s.fieldRow}>
                  <div className={s.fieldInfo}>
                    <div className={s.fieldTitleLine}>
                      <strong>{entry.label}</strong>
                      <span className={entry.isLongText ? s.badgeLong : s.badgeShort}>
                        {entry.isLongText ? "Long Text" : "Single-Line"}
                      </span>
                      {entry.limit && <span className={s.badgeLimit}>{entry.limit}</span>}
                    </div>
                    <span className={s.routeHint}>
                      {entry.route} · <code>{entry.fieldKey}</code>
                      {!config.globalEnabled && storedValue ? " (saved ON)" : ""}
                    </span>
                  </div>
                  <Switch
                    checked={storedValue}
                    disabled={disabled}
                    label={`${entry.label} (${entry.route}) speech-to-text ${effectivelyOn ? "enabled" : "disabled"}`}
                    onToggle={(nextVal) =>
                      updateConfig({
                        ...config,
                        fields: {
                          ...config.fields,
                          [entry.fieldKey]: { enabled: nextVal },
                        },
                      })
                    }
                  />
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
