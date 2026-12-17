"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export default function AIProviderSelector({
  onChange,
  onStatusChange,
  disabled = false,
  freeTierOnly = false,
  variant = "default",
}) {
  const [providers, setProviders] = useState([]);
  const [provider, setProvider] = useState("");
  const [models, setModels] = useState([]);
  const [modelsProvider, setModelsProvider] = useState("");
  const [model, setModel] = useState("");
  const [savedPreference, setSavedPreference] = useState({ provider: "", model: "" });
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [error, setError] = useState("");
  const loadingModels = Boolean(provider && modelsProvider !== provider);
  const visibleModels = modelsProvider === provider ? models : [];
  const inline = variant === "composer";

  useEffect(() => {
    let active = true;

    async function loadProviders() {
      try {
        const [response, preferenceResponse] = await Promise.all([
          fetch("/api/ai/providers", { cache: "no-store" }),
          fetch("/api/ai/preferences", { cache: "no-store" }),
        ]);
        const result = await response.json().catch(() => ({}));
        const preferenceResult = await preferenceResponse.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Unable to load AI providers.");

        const allProviders = Array.isArray(result.providers) ? result.providers : [];
        const available = freeTierOnly
          ? allProviders.filter((item) => item.freeTierLabel)
          : allProviders;
        const preference = preferenceResponse.ok
          ? preferenceResult.preferences || { provider: "", model: "" }
          : { provider: "", model: "" };
        const selected =
          available.find(
            (item) => item.id === preference.provider && item.configured
          )?.id ||
          available.find(
            (item) => item.id === result.defaultProvider && item.configured
          )?.id ||
          "";

        if (!active) return;
        setProviders(available);
        setSavedPreference(preference);
        setProvider(selected);
        setLoadingProviders(false);
        setError(
          preferenceResponse.ok
            ? ""
            : preferenceResult.error || "AI preference storage is unavailable."
        );
        onChange?.({ provider: selected, model: "" });
      } catch (loadError) {
        if (!active) return;
        setLoadingProviders(false);
        setError(loadError.message || "Unable to load AI providers.");
      }
    }

    loadProviders();
    return () => {
      active = false;
    };
  }, [freeTierOnly, onChange]);

  useEffect(() => {
    if (!provider) return undefined;

    const controller = new AbortController();
    let active = true;

    async function loadModels() {
      try {
        const response = await fetch(
          `/api/ai/models?provider=${encodeURIComponent(provider)}`,
          { cache: "no-store", signal: controller.signal }
        );
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Unable to load models.");

        const available = Array.isArray(result.models) ? result.models : [];
        const preferred =
          (savedPreference.provider === provider && savedPreference.model) ||
          providers.find((item) => item.id === provider)?.defaultModel;
        const selected = available.find((item) => item.id === preferred)?.id ||
          available[0]?.id ||
          "";

        if (!active) return;
        setModels(available);
        setModelsProvider(provider);
        setModel(selected);
        setError("");
        onChange?.({ provider, model: selected });
      } catch (loadError) {
        if (!active || loadError.name === "AbortError") return;
        setModelsProvider(provider);
        setError(loadError.message || "Unable to load models.");
      }
    }

    loadModels();
    return () => {
      active = false;
      controller.abort();
    };
  }, [provider, providers, savedPreference, onChange]);

  async function savePreference(nextPreference) {
    try {
      const response = await fetch("/api/ai/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextPreference),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "AI preference could not be saved.");
      }
      setSavedPreference(result.preferences);
      setError("");
    } catch (saveError) {
      setError(saveError.message || "AI preference could not be saved.");
    }
  }

  function handleProviderChange(event) {
    const nextProvider = event.target.value;
    setProvider(nextProvider);
    setModels([]);
    setModelsProvider("");
    setModel("");
    setError("");
    onChange?.({ provider: nextProvider, model: "" });
    savePreference({ provider: nextProvider, model: "" });
  }

  function handleModelChange(event) {
    const nextModel = event.target.value;
    setModel(nextModel);
    onChange?.({ provider, model: nextModel });
    savePreference({ provider, model: nextModel });
  }

  const configuredCount = providers.filter((item) => item.configured).length;
  const statusMessage = error || (configuredCount
    ? "Provider credentials stay on the CareerSphere server."
    : "AI is unavailable until an administrator configures a provider API key.");

  useEffect(() => {
    onStatusChange?.({ message: statusMessage, error: Boolean(error) });
  }, [error, statusMessage, onStatusChange]);

  const providerControl = (
    <label className={inline ? "cs-ai-composer-picker" : undefined}>
      <span className={inline ? "cs-ai-sr-only" : undefined}>AI Provider</span>
      <span className={inline ? "cs-ai-composer-select-wrap" : undefined}>
        <select
          aria-label="AI Provider"
          value={provider}
          onChange={handleProviderChange}
          disabled={disabled || loadingProviders}
        >
          <option value="">
            {loadingProviders ? "Loading providers…" : "Automatic"}
          </option>
          {providers.map((item) => (
            <option key={item.id} value={item.id} disabled={!item.configured}>
              {item.name}
              {item.freeTierLabel ? ` · ${item.freeTierLabel}` : ""}
              {item.configured ? "" : " (not configured)"}
            </option>
          ))}
        </select>
        {inline && <ChevronDown size={15} aria-hidden="true" />}
      </span>
    </label>
  );

  const modelControl = (
    <label className={inline ? "cs-ai-composer-picker" : undefined}>
      <span className={inline ? "cs-ai-sr-only" : undefined}>AI Model</span>
      <span className={inline ? "cs-ai-composer-select-wrap" : undefined}>
        <select
          aria-label="AI Model"
          value={model}
          onChange={handleModelChange}
          disabled={disabled || !provider || loadingModels || visibleModels.length === 0}
        >
          <option value="">
            {!provider
              ? "Uses administrator default"
              : loadingModels
                ? "Loading available models…"
                : visibleModels.length
                  ? "Choose a model"
                  : "No models available"}
          </option>
          {visibleModels.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        {inline && <ChevronDown size={15} aria-hidden="true" />}
      </span>
    </label>
  );

  if (inline) {
    return <>
      {providerControl}
      {modelControl}
    </>;
  }

  return (
    <div className="cs-ai-provider-selector">
      {providerControl}
      {modelControl}

      <p className="cs-ai-provider-note" role={error ? "alert" : undefined}>
        {statusMessage}
      </p>
    </div>
  );
}
