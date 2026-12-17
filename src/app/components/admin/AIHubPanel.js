"use client";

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
        setError(providerResult.error || "Unable to load AI provider settings.");
      } else {
        setProviders(Array.isArray(providerResult.providers) ? providerResult.providers : []);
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
      if (!response.ok) throw new Error(result.error || "Connection test failed.");

      const modelsResponse = await fetch(
        `/api/ai/models?provider=${encodeURIComponent(providerId)}`,
        { cache: "no-store" }
      );
      const modelsResult = await modelsResponse.json().catch(() => ({}));
      if (!modelsResponse.ok) {
        throw new Error(modelsResult.error || "The model catalogue could not be loaded.");
      }

      setModelsByProvider((current) => ({
        ...current,
        [providerId]: modelsResult.models || [],
      }));
      setActionMessages((current) => ({
        ...current,
        [providerId]: {
          success: true,
          text: `Connection verified. ${result.availableModels} available models.`,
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
            Provider credentials are read from server environment variables.
            Secrets are never displayed or saved in this browser.
          </p>
        </div>
        <button type="button" className="cs-ai-hub-refresh" onClick={loadHub} disabled={loading}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && <p className="cs-ai-hub-error" role="alert">{error}</p>}

      <div className="cs-ai-provider-grid">
        {loading && providers.length === 0 ? (
          <p className="cs-ai-hub-loading"><LoaderCircle size={16} /> Loading providers…</p>
        ) : providers.map((provider) => {
          const action = actionMessages[provider.id];
          const models = modelsByProvider[provider.id] || [];

          return (
            <article className="cs-ai-provider-card" key={provider.id}>
              <header>
                <div>
                  <h3>{provider.name}</h3>
                  <span className={`cs-ai-provider-status${provider.configured ? " is-configured" : ""}`}>
                    {provider.configured ? "Configured" : "Not configured"}
                  </span>
                  {provider.freeTierLabel && (
                    <small className="cs-ai-free-tier-label">{provider.freeTierLabel}</small>
                  )}
                </div>
                {provider.isDefault && <span className="cs-ai-default-badge">Default</span>}
              </header>

              <div className="cs-ai-provider-config">
                <span>Server variable</span>
                <code>{provider.credentialVariable}</code>
              </div>

              {provider.lastTest && (
                <p className={`cs-ai-last-test${provider.lastTest.success ? " is-success" : " is-error"}`}>
                  {provider.lastTest.success ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
                  {provider.lastTest.success ? "Last test succeeded" : "Last test failed"}
                  {provider.lastTest.testedAt
                    ? ` · ${new Date(provider.lastTest.testedAt).toLocaleString()}`
                    : ""}
                </p>
              )}

              {action && (
                <p className={`cs-ai-provider-feedback${action.success ? " is-success" : " is-error"}`} role={action.success ? "status" : "alert"}>
                  {action.success ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
                  {action.text}
                </p>
              )}

              {models.length > 0 && (
                <details className="cs-ai-model-list">
                  <summary>Available models ({models.length})</summary>
                  <ul>
                    {models.map((model) => <li key={model.id}>{model.name}</li>)}
                  </ul>
                </details>
              )}

              <button
                type="button"
                className="cs-ai-provider-test"
                onClick={() => testProvider(provider.id)}
                disabled={!provider.configured || loadingProvider === provider.id}
              >
                {loadingProvider === provider.id ? (
                  <><LoaderCircle size={15} className="cs-spin" /> Testing…</>
                ) : (
                  <><ShieldCheck size={15} /> Test Connection &amp; Load Models</>
                )}
              </button>
              {!provider.configured && (
                <small className="cs-ai-config-hint">
                  Set this variable on the server and restart the application.
                </small>
              )}
            </article>
          );
        })}
      </div>

      <div className="cs-ai-usage-card">
        <div>
          <span className="cs-ai-hub-eyebrow">USAGE OVERVIEW</span>
          <h3>AI request activity</h3>
          {usageError && <p className="cs-ai-hub-error" role="status">{usageError}</p>}
          {!usageError && (
            <p>
              {usage.successful} successful · {usage.failed} failed · {usage.total} total requests
            </p>
          )}
          {usage.tokenCountsAvailable && (
            <small>
              Returned tokens: {usage.inputTokens ?? 0} input · {usage.outputTokens ?? 0} output
            </small>
          )}
          <small>{usage.retention || "No provider usage data has been returned yet."}</small>
          <small>Estimated cost: unavailable; no verified pricing is configured.</small>
          {Object.keys(usage.byProvider || {}).length > 0 && (
            <small>
              By provider: {Object.entries(usage.byProvider).map(([name, count]) => `${name} ${count}`).join(" · ")}
            </small>
          )}
        </div>
        <div className="cs-ai-usage-metrics">
          <strong>{usage.total}</strong>
          <span>Requests</span>
        </div>
      </div>

      <p className="cs-ai-hub-note">
        Default provider/model and enablement are controlled by server environment
        settings. This panel intentionally does not store API keys or claim
        unsupported provider controls.
      </p>
    </section>
  );
}
