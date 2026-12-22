"use client";

import ui from "../ai/LocalAI.module.css";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const EMPTY_USAGE = {
  total: 0,
  successful: 0,
  failed: 0,
  byProvider: {},
  estimatedCost: null,
};

export default function AIHubPanel() {
  const [routing, setRouting] = useState(null);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [providers, setProviders] = useState([]);
  const [usage, setUsage] = useState(EMPTY_USAGE);
  const [modelsByProvider, setModelsByProvider] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingProvider, setLoadingProvider] = useState("");
  const [error, setError] = useState("");
  const [usageError, setUsageError] = useState("");
  const [actionMessages, setActionMessages] = useState({});

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [providerResponse, usageResponse] = await Promise.all([
        fetch("/api/ai/providers", { cache: "no-store" }),
        fetch("/api/ai/usage", { cache: "no-store" }),
      ]);
      const providerResult = await providerResponse.json().catch(() => ({}));
      const usageResult = await usageResponse.json().catch(() => ({}));

      if (!providerResponse.ok) {
        setError(
          providerResult.error || "Unable to load AI provider settings.",
        );
      } else {
        if (providerResult.localDevelopment) setRouting(providerResult);
        setProviders(
          Array.isArray(providerResult.providers)
            ? providerResult.providers
            : [],
        );
      }

      if (!usageResponse.ok) {
        setUsageError(usageResult.error || "Usage data is unavailable.");
      } else {
        setUsage(usageResult);
        setUsageError("");
      }
    } catch {
      setError("Unable to reach AI settings right now.");
      setUsageError("Usage data is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  function patch(values) {
    setNotice("");
    setRouting((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...values },
    }));
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/ai/providers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(routing.settings),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await loadHub();
      setNotice("Saved locally. Refresh open editors to update their choices.");
    } catch (error) {
      setNotice(error.message || "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function testProvider(providerId) {
    setLoadingProvider(providerId);
    setActionMessages((current) => ({ ...current, [providerId]: null }));

    try {
      const response = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.error || "Connection test failed.");

      const modelsResponse = await fetch(
        `/api/ai/models?provider=${encodeURIComponent(providerId)}`,
        { cache: "no-store" },
      );
      const modelsResult = await modelsResponse.json().catch(() => ({}));
      if (!modelsResponse.ok) {
        throw new Error(
          modelsResult.error || "The model catalogue could not be loaded.",
        );
      }

      setModelsByProvider((current) => ({
        ...current,
        [providerId]: modelsResult.models || [],
      }));
      setActionMessages((current) => ({
        ...current,
        [providerId]: {
          success: true,
          text: `Verified in ${result.durationMs} ms. ${result.availableModels} available models.`,
          testedAt: result.testedAt,
        },
      }));
      await loadHub();
    } catch (testError) {
      setActionMessages((current) => ({
        ...current,
        [providerId]: { success: false, text: testError.message },
      }));
      await loadHub();
    } finally {
      setLoadingProvider("");
    }
  }

  return (
    <section className="cs-ai-hub">
      <div className="cs-ai-hub-heading">
        <div>
          <span className="cs-ai-hub-eyebrow">SERVER-SIDE AI ROUTING</span>
          <h2>AI Hub</h2>
          <p>
            Only local models and templates are allowed. Cloud providers are
            blocked. Secrets are never displayed or saved in this browser.
          </p>
        </div>
        <button
          type="button"
          className="cs-ai-hub-refresh"
          onClick={loadHub}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="cs-ai-hub-error" role="alert">
          {error}
        </p>
      )}

      {routing && (
        <form className={ui.panel} onSubmit={save}>
          <strong>
            Local routing · {routing.limit} requests per user per minute
          </strong>
          <label>
            <input
              type="checkbox"
              checked={routing.settings.enabled}
              onChange={(e) =>
                patch({
                  enabled: e.target.checked,
                  preferred: e.target.checked ? "ollama" : "rules",
                })
              }
            />{" "}
            Enable Ollama
          </label>
          <label>
            First choice
            <select
              value={routing.settings.preferred}
              onChange={(e) => patch({ preferred: e.target.value })}
            >
              <option value="ollama" disabled={!routing.settings.enabled}>
                On-device AI
              </option>
              <option value="rules">Templates only</option>
            </select>
          </label>
          <label>
            Preferred model
            <select
              value={routing.settings.model}
              disabled={!routing.installed.length}
              onChange={(e) => patch({ model: e.target.value })}
            >
              {!routing.installed.some(
                (m) => m.id === routing.settings.model,
              ) && (
                <option value={routing.settings.model}>
                  Model unavailable
                </option>
              )}
              {routing.installed.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={routing.settings.fallback}
              onChange={(e) => patch({ fallback: e.target.checked })}
            />{" "}
            Try another installed model, then templates
          </label>
          <button disabled={saving}>
            {saving ? "Saving…" : "Save routing"}
          </button>
          <span role="status">{notice}</span>
        </form>
      )}
      <div className="cs-ai-provider-grid">
        {loading && providers.length === 0 ? (
          <p className="cs-ai-hub-loading">
            <LoaderCircle size={16} /> Loading providers…
          </p>
        ) : (
          providers.map((provider) => {
            const action = actionMessages[provider.id];
            const models = modelsByProvider[provider.id] || [];

            return (
              <article className="cs-ai-provider-card" key={provider.id}>
                <header>
                  <div>
                    <h3>{provider.name}</h3>
                    <span
                      className={`cs-ai-provider-status${provider.configured ? " is-configured" : ""}`}
                    >
                      {provider.configured ? "Configured" : "Not configured"}
                    </span>
                    {provider.freeTierLabel && (
                      <small className="cs-ai-free-tier-label">
                        {provider.freeTierLabel}
                      </small>
                    )}
                  </div>
                  {provider.isDefault && (
                    <span className="cs-ai-default-badge">Default</span>
                  )}
                </header>

                <div className="cs-ai-provider-config">
                  <span>
                    {provider.credentialVariable
                      ? provider.hasCredential
                        ? "Key present · blocked"
                        : "No key · blocked"
                      : "Local · no key needed"}
                  </span>
                  <code>{usage.byProvider?.[provider.id] || 0} attempts</code>
                </div>

                {provider.lastTest && (
                  <p
                    className={`cs-ai-last-test${provider.lastTest.success ? " is-success" : " is-error"}`}
                  >
                    {provider.lastTest.success ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <CircleAlert size={14} />
                    )}
                    {provider.lastTest.success
                      ? "Last test succeeded"
                      : "Last test failed"}
                    {provider.lastTest.testedAt
                      ? ` · ${new Date(provider.lastTest.testedAt).toLocaleString()}`
                      : ""}
                  </p>
                )}

                {action && (
                  <p
                    className={`cs-ai-provider-feedback${action.success ? " is-success" : " is-error"}`}
                    role={action.success ? "status" : "alert"}
                  >
                    {action.success ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <CircleAlert size={14} />
                    )}
                    {action.text}
                  </p>
                )}

                {models.length > 0 && (
                  <details className="cs-ai-model-list">
                    <summary>Available models ({models.length})</summary>
                    <ul>
                      {models.map((model) => (
                        <li key={model.id}>{model.name}</li>
                      ))}
                    </ul>
                  </details>
                )}

                <button
                  type="button"
                  className="cs-ai-provider-test"
                  onClick={() => testProvider(provider.id)}
                  disabled={
                    !provider.configured || loadingProvider === provider.id
                  }
                >
                  {loadingProvider === provider.id ? (
                    <>
                      <LoaderCircle size={15} className="cs-spin" /> Testing…
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={15} /> Test Connection &amp; Load
                      Models
                    </>
                  )}
                </button>
                {!provider.configured && (
                  <small className="cs-ai-config-hint">
                    Set this variable on the server and restart the application.
                  </small>
                )}
              </article>
            );
          })
        )}
      </div>

      <div className="cs-ai-usage-card">
        <div>
          <span className="cs-ai-hub-eyebrow">USAGE OVERVIEW</span>
          <h3>AI request activity</h3>
          {usageError && (
            <p className="cs-ai-hub-error" role="status">
              {usageError}
            </p>
          )}
          {!usageError && (
            <p>
              {usage.successful} successful · {usage.failed} failed ·{" "}
              {usage.total} total requests
            </p>
          )}
          {usage.tokenCountsAvailable && (
            <small>
              Returned tokens: {usage.inputTokens ?? 0} input ·{" "}
              {usage.outputTokens ?? 0} output
            </small>
          )}
          <small>
            {usage.retention || "No provider usage data has been returned yet."}
          </small>
          <small>
            Estimated cost: unavailable; no verified pricing is configured.
          </small>
          {Object.keys(usage.byProvider || {}).length > 0 && (
            <small>
              By provider:{" "}
              {Object.entries(usage.byProvider)
                .map(([name, count]) => `${name} ${count}`)
                .join(" · ")}
            </small>
          )}
        </div>
        <div className="cs-ai-usage-metrics">
          <strong>{usage.total}</strong>
          <span>Requests</span>
        </div>
      </div>

      <p className="cs-ai-hub-note">
        Usage covers this server process. Saved user choices take priority when
        enabled.
      </p>
    </section>
  );
}
