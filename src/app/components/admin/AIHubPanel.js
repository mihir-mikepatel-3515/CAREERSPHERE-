"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import ui from "../ai/LocalAI.module.css";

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
  const [defaultProvider, setDefaultProvider] = useState("rules");
  const [usage, setUsage] = useState(EMPTY_USAGE);
  const [modelsByProvider, setModelsByProvider] = useState({});
  const [expandedProvider, setExpandedProvider] = useState("");
  const [modelTab, setModelTab] = useState("compatible"); // "compatible" | "free" | "all"
  const [modelQuery, setModelQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingAction, setLoadingAction] = useState("");
  const [error, setError] = useState("");
  const [actionMessages, setActionMessages] = useState({});
  const [bulkSummary, setBulkSummary] = useState("");
  const [keyModalProvider, setKeyModalProvider] = useState(null);
  const [keyInput, setKeyInput] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyError, setKeyError] = useState("");
  const [savingKey, setSavingKey] = useState(false);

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
        setRouting(providerResult);
        setProviders(Array.isArray(providerResult.providers) ? providerResult.providers : []);
        setDefaultProvider(providerResult.defaultProvider || "rules");
      }
      if (usageResponse.ok) {
        setUsage(usageResult);
      }
    } catch {
      setError("Unable to reach AI settings right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  function patchSettings(values) {
    setNotice("");
    setRouting((prev) => ({
      ...(prev || {}),
      settings: { ...(prev?.settings || {}), ...values },
    }));
  }

  async function saveSettings(event) {
    if (event) event.preventDefault();
    if (!routing?.settings) return;
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/ai/providers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(routing.settings),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save configuration.");
      await loadHub();
      setNotice("AI configuration saved.");
    } catch (err) {
      setNotice(err.message || "Could not save configuration.");
    } finally {
      setSaving(false);
    }
  }

  async function runProviderConnection(providerId) {
    setLoadingAction(`conn:${providerId}`);
    setActionMessages((cur) => ({ ...cur, [providerId]: null }));
    try {
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId, mode: "connection" }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Connection test failed.");

      const mRes = await fetch(
        `/api/ai/models?provider=${encodeURIComponent(providerId)}`,
        { cache: "no-store" }
      );
      const mJson = await mRes.json().catch(() => ({}));
      if (!mRes.ok) throw new Error(mJson.error || "Model catalog could not be loaded.");

      setModelsByProvider((cur) => ({ ...cur, [providerId]: mJson.models || [] }));
      setActionMessages((cur) => ({
        ...cur,
        [providerId]: {
          success: true,
          text: `Connected (${result.durationMs} ms) · ${result.compatibleModels ?? result.availableModels} compatible / ${result.availableModels} total models.`,
          testedAt: result.testedAt,
        },
      }));
    } catch (err) {
      setActionMessages((cur) => ({
        ...cur,
        [providerId]: { success: false, text: err.message },
      }));
    } finally {
      await loadHub();
      setLoadingAction("");
    }
  }

  async function runProviderInference(provider) {
    const providerId = provider.id;
    if (!provider.configured) return;
    setLoadingAction(`inf:${providerId}`);
    try {
      const selectedModel =
        routing?.settings?.modelOverrides?.[providerId] ||
        (providerId === "ollama" ? routing?.settings?.model : "") ||
        "";
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: providerId,
          mode: "inference",
          model: selectedModel,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Inference test failed.");

      setActionMessages((cur) => ({
        ...cur,
        [providerId]: {
          success: true,
          text: `Inference verified (${result.durationMs} ms, model: ${result.model}): "${result.replyPreview}"`,
          testedAt: result.testedAt,
        },
      }));
    } catch (err) {
      setActionMessages((cur) => ({
        ...cur,
        [providerId]: { success: false, text: err.message },
      }));
    } finally {
      await loadHub();
      setLoadingAction("");
    }
  }

  async function runBounded(items, limit, worker) {
    const queue = [...items];
    const results = [];
    async function next() {
      while (queue.length) {
        const item = queue.shift();
        results.push(await worker(item));
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
    return results;
  }

  async function testAllConfigured() {
    setLoadingAction("bulk:conn");
    setBulkSummary("");
    const targets = providers.filter((p) => p.hasCredential);
    const skipped = providers.length - targets.length;
    let okCount = 0;
    let failCount = 0;
    await runBounded(targets, 2, async (p) => {
      try {
        const res = await fetch("/api/ai/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: p.id, mode: "connection" }),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || "Connection test failed.");
        const mRes = await fetch(
          `/api/ai/models?provider=${encodeURIComponent(p.id)}`,
          { cache: "no-store" }
        );
        const mJson = await mRes.json().catch(() => ({}));
        if (mRes.ok) {
          setModelsByProvider((cur) => ({ ...cur, [p.id]: mJson.models || [] }));
        }
        setActionMessages((cur) => ({
          ...cur,
          [p.id]: {
            success: true,
            text: `Connected (${result.durationMs} ms) · ${result.compatibleModels ?? result.availableModels} compatible / ${result.availableModels} total models.`,
            testedAt: result.testedAt,
          },
        }));
        okCount += 1;
      } catch (err) {
        failCount += 1;
        setActionMessages((cur) => ({
          ...cur,
          [p.id]: { success: false, text: err.message },
        }));
      }
    });
    await loadHub();
    setBulkSummary(
      `Connection check complete: ${okCount} connected, ${failCount} failed, ${skipped} skipped (missing credentials).`
    );
    setLoadingAction("");
  }

  async function verifyAllEligible() {
    setLoadingAction("bulk:inf");
    setBulkSummary("");
    const targets = providers.filter(
      (p) => p.configured && p.enabled
    );
    const skipped = providers.length - targets.length;
    let okCount = 0;
    let failCount = 0;
    await runBounded(targets, 2, async (p) => {
      try {
        const selectedModel =
          routing?.settings?.modelOverrides?.[p.id] ||
          (p.id === "ollama" ? routing?.settings?.model : "") ||
          "";
        const res = await fetch("/api/ai/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: p.id,
            mode: "inference",
            model: selectedModel,
          }),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || "Inference test failed.");
        setActionMessages((cur) => ({
          ...cur,
          [p.id]: {
            success: true,
            text: `Inference verified (${result.durationMs} ms, model: ${result.model}): "${result.replyPreview}"`,
            testedAt: result.testedAt,
          },
        }));
        okCount += 1;
      } catch (err) {
        failCount += 1;
        setActionMessages((cur) => ({
          ...cur,
          [p.id]: { success: false, text: err.message },
        }));
      }
    });
    await loadHub();
    setBulkSummary(
      `Inference verification complete: ${okCount} verified, ${failCount} failed, ${skipped} skipped (missing key, disabled, or paid).`
    );
    setLoadingAction("");
  }

  function openKeyModal(provider) {
    setKeyModalProvider(provider);
    setKeyInput("");
    setShowKeyInput(false);
    setKeyError("");
  }

  async function saveProviderKey(event) {
    event.preventDefault();
    if (!keyModalProvider || savingKey) return;
    setSavingKey(true);
    setKeyError("");
    try {
      const res = await fetch("/api/ai/credentials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: keyModalProvider.id,
          apiKey: keyInput,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not verify API key.");
      if (Array.isArray(json.models)) {
        setModelsByProvider((cur) => ({ ...cur, [keyModalProvider.id]: json.models }));
      }
      setActionMessages((cur) => ({
        ...cur,
        [keyModalProvider.id]: {
          success: true,
          text: `Saved & connected (${json.durationMs} ms) · ${json.compatibleModels ?? json.availableModels} compatible / ${json.availableModels} total models.`,
          testedAt: json.testedAt,
        },
      }));
      setKeyModalProvider(null);
      setKeyInput("");
      await loadHub();
    } catch (err) {
      setKeyError(err.message || "Could not save API key.");
    } finally {
      setSavingKey(false);
    }
  }

  async function removeProviderKey(provider) {
    const ok = window.confirm(
      `Remove the configured ${provider.credentialVariable} for ${provider.name}?`
    );
    if (!ok) return;
    setLoadingAction(`del:${provider.id}`);
    try {
      const res = await fetch(
        `/api/ai/credentials?provider=${encodeURIComponent(provider.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not remove API key.");
      setModelsByProvider((cur) => {
        const next = { ...cur };
        delete next[provider.id];
        return next;
      });
      setActionMessages((cur) => ({
        ...cur,
        [provider.id]: { success: true, text: `${provider.credentialVariable} removed.` },
      }));
    } catch (err) {
      setActionMessages((cur) => ({
        ...cur,
        [provider.id]: { success: false, text: err.message },
      }));
    } finally {
      setLoadingAction("");
    }
  }

  function toggleProviderEnabled(providerId) {
    const disabled = new Set(routing?.settings?.disabledProviders || []);
    if (providerId === "ollama") {
      patchSettings({ enabled: !routing?.settings?.enabled });
      return;
    }
    if (disabled.has(providerId)) disabled.delete(providerId);
    else disabled.add(providerId);
    patchSettings({ disabledProviders: Array.from(disabled) });
  }

  function selectDefaultModel(providerId, modelId) {
    if (providerId === "ollama") {
      patchSettings({ model: modelId });
    } else {
      patchSettings({
        modelOverrides: { ...(routing?.settings?.modelOverrides || {}), [providerId]: modelId },
      });
    }
    setNotice(`Selected ${modelId} for ${providerId}. Click Save AI Configuration to persist.`);
  }

  function getStatusMeta(provider) {
    if (!provider.hasCredential && provider.credentialVariable) {
      return { label: "Missing API Key", bg: "rgba(180,83,9,0.12)", color: "var(--warning)" };
    }
    if (!provider.enabled) {
      return { label: "Disabled", bg: "rgba(100,116,139,0.14)", color: "var(--text-muted)" };
    }
    const st = provider.lastTest?.status;
    const localStatus = {bg:"var(--accent-tint)",color:"var(--text-secondary)"};
    if(provider.id==="rules")return {...localStatus,label:"Local rules · no AI"};
    if(provider.lastTest?.code==="timeout")return {...localStatus,label:"Timed out"};
    if(provider.id==="ollama" && st==="connection_failed")return {...localStatus,label:"Ollama unavailable"};
    if(provider.id==="ollama" && st==="models_loaded" && !provider.lastTest.availableModels)return {...localStatus,label:"No model installed"};
    if(st==="inference_failed")return {...localStatus,label:"Inference Failed",color:"var(--danger)"};
    if(st==="connection_failed")return {...localStatus,label:"Connection Failed",color:"var(--danger)"};
    if(provider.id==="ollama" && !provider.configured)return {...localStatus,label:"Ollama unavailable"};
    if(provider.id!=="ollama" && routing?.settings?.routingMode==="local")return {...localStatus,label:"Local only"};
    if(!provider.configured && !provider.freeTierEligible)return {...localStatus,label:"Blocked by Free-Only Policy"};
    if(!provider.configured)return {...localStatus,label:"Confirm free account"};
    if(st==="policy_blocked")return {...localStatus,label:"Model blocked by policy"};
    if (st === "auth_failed") {
      return { label: "Authentication Failed", bg: "rgba(220,38,38,0.12)", color: "var(--danger)" };
    }
    if (st === "model_unavailable") {
      return { label: "Model Unavailable", bg: "rgba(220,38,38,0.12)", color: "var(--danger)" };
    }
    if (st === "rate_limited") {
      return { label: "Rate Limited", bg: "rgba(180,83,9,0.12)", color: "var(--warning)" };
    }
    if (st === "quota_exhausted" || st === "billing") {
      return { label: "Quota Exhausted", bg: "rgba(220,38,38,0.12)", color: "var(--danger)" };
    }
    if (provider.lastTest?.inferenceVerified || st === "inference_verified") {
      return { label: "Inference Verified", bg: "rgba(21,128,61,0.14)", color: "var(--success)" };
    }
    if (st === "models_loaded" || provider.catalogMeta?.totalCount > 0) {
      return { label: "Models Loaded", bg: "rgba(29,78,216,0.12)", color: "var(--accent-primary)" };
    }
    if (provider.lastTest?.success) {
      return { label: "Connected", bg: "rgba(21,128,61,0.12)", color: "var(--success)" };
    }
    return { label: "Configured", bg: "rgba(21,128,61,0.12)", color: "var(--success)" };
  }

  const overview = useMemo(() => {
    const configured = providers.filter((p) => p.hasCredential).length;
    const connected = providers.filter((p) => p.lastTest?.success).length;
    const verified = providers.filter((p) => p.lastTest?.inferenceVerified).length;
    const totalCompatible = Object.values(modelsByProvider).reduce(
      (acc, list) => acc + list.filter((m) => m.compatible !== false).length,
      0
    );
    return { configured, connected, verified, totalCompatible };
  }, [providers, modelsByProvider]);

  const settings = routing?.settings;

  return (
    <section className="cs-ai-hub" style={{ display: "grid", gap: 20 }}>
      <div className="cs-ai-hub-heading">
        <div>
          <span className="cs-ai-hub-eyebrow">CENTRALIZED SERVER-SIDE AI ROUTING</span>
          <h2>AI Provider Management</h2>
          <p>
            Configure, verify, and route CareerSphere AI features across local Ollama, offline rules, and authorized cloud providers. API keys remain server-only.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cs-ai-hub-refresh"
            onClick={testAllConfigured}
            disabled={loading || Boolean(loadingAction)}
          >
            {loadingAction === "bulk:conn" ? <LoaderCircle size={14} /> : <Play size={14} />}
            Test All Providers
          </button>
          <button
            type="button"
            className="cs-ai-hub-refresh"
            onClick={verifyAllEligible}
            disabled={loading || Boolean(loadingAction)}
          >
            {loadingAction === "bulk:inf" ? <LoaderCircle size={14} /> : <ShieldCheck size={14} />}
            Verify All Eligible AI Providers
          </button>
          <button
            type="button"
            className="cs-ai-hub-refresh"
            onClick={loadHub}
            disabled={loading}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {bulkSummary && (
        <p role="status" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--accent-primary)" }}>
          {bulkSummary}
        </p>
      )}

      {/* Overview Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        <div className={ui.panel} style={{ padding: 14 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Configured Providers</span>
          <strong style={{ fontSize: 20 }}>{overview.configured} / {providers.length || 10}</strong>
        </div>
        <div className={ui.panel} style={{ padding: 14 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Connected / Verified</span>
          <strong style={{ fontSize: 20 }}>{overview.connected} / {overview.verified}</strong>
        </div>
        <div className={ui.panel} style={{ padding: 14 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Default Provider</span>
          <strong style={{ fontSize: 16 }}>{defaultProvider}</strong>
        </div>
        <div className={ui.panel} style={{ padding: 14 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Routing Mode</span>
          <strong style={{ fontSize: 16 }}>{settings?.routingMode || "auto"} {settings?.freeOnly ? "· Free-Only" : ""}</strong>
        </div>
      </div>

      {error && <p className="cs-ai-hub-error" role="alert">{error}</p>}

      {/* Global Routing & Cost Configuration */}
      {settings && (
        <form className={ui.panel} onSubmit={saveSettings} style={{ display: "grid", gap: 12, padding: 18 }}>
          <strong style={{ fontSize: 15 }}>Global AI Configuration &amp; Cost Controls</strong>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
              Default Provider
              <select
                value={settings.preferred}
                onChange={(e) => patchSettings({ preferred: e.target.value })}
                style={{ height: 38, borderRadius: 8, padding: "0 10px", border: "1px solid var(--border-subtle)" }}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id} disabled={!(["rules","gemini","groq"].includes(p.id))}>
                    {p.name} {p.hasCredential ? "" : "(Missing Config)"}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
              Routing Mode
              <select
                value={settings.routingMode || "auto"}
                onChange={(e) => patchSettings({ routingMode: e.target.value })}
                style={{ height: 38, borderRadius: 8, padding: "0 10px", border: "1px solid var(--border-subtle)" }}
              >
                <option value="auto">Automatic — Recommended</option>
                <option value="preferred">Preferred Provider (with fallback)</option>
                <option value="strict">Strict Provider (no fallback)</option>
                <option value="local">Local / Offline Only</option>
                <option value="free-only">Free-Only Tier</option>
              </select>
            </label>
          </div>

          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
            <label>
              <input
                type="checkbox"
                disabled title="Locked by the free-only policy" checked={Boolean(settings.enabled)}
                onChange={(e) => patchSettings({ enabled: e.target.checked })}
              />{" "}
              Enable Local Ollama
            </label>
            <label>
              <input
                type="checkbox"
                disabled title="Locked by the free-only policy" checked={settings.freeOnly !== false}
                onChange={(e) => patchSettings({ freeOnly: e.target.checked })}
              />{" "}
              Free-Only Policy ($0 protection)
            </label>
            <label>
              <input
                type="checkbox"
                disabled title="Locked by the free-only policy" checked={Boolean(settings.allowPaid)}
                onChange={(e) => patchSettings({ allowPaid: e.target.checked })}
              />{" "}
              Allow Paid API Usage
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.fallback !== false}
                onChange={(e) => patchSettings({ fallback: e.target.checked })}
              />{" "}
              Automatic Fallback
            </label>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button type="submit" className="cs-btn-royal" disabled={saving}>
              {saving ? "Saving…" : "Save AI Configuration"}
            </button>
            {notice && <span role="status" style={{ fontSize: 13, color: "var(--success)" }}>{notice}</span>}
          </div>
        </form>
      )}

      {/* 10 Provider Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))", gap: 16 }}>
        {providers.map((provider) => {
          const catalog = modelsByProvider[provider.id] || [];
          const compatibleList = catalog.filter((m) => m.compatible !== false && m.textGeneration !== false);
          const freeList = compatibleList.filter((m) => m.free === true);
          const isExpanded = expandedProvider === provider.id;
          const baseList =
            modelTab === "compatible"
              ? compatibleList
              : modelTab === "free"
                ? freeList
                : catalog;
          const visibleModels = baseList.filter((m) =>
            !modelQuery.trim()
              ? true
              : `${m.id} ${m.name}`.toLowerCase().includes(modelQuery.trim().toLowerCase())
          );
          const msg = actionMessages[provider.id];
          const statusMeta = getStatusMeta(provider);
          const isCloudWithKey = Boolean(provider.credentialVariable && provider.id !== "ollama" && provider.id !== "rules");
          const totalDiscovered = provider.lastTest?.status === "connection_failed" ? 0 : catalog.length || provider.catalogMeta?.totalCount || provider.lastTest?.availableModels || 0;
          const compatDiscovered = catalog.length ? compatibleList.length : provider.catalogMeta?.compatibleCount || provider.lastTest?.compatibleModels || 0;

          return (
            <article
              key={provider.id}
              className={ui.panel}
              style={{ padding: 18, display: "grid", gap: 12, alignContent: "start" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 16, display: "flex", alignItems: "center", gap: 6 }}>
                    <Sparkles size={15} /> {provider.name}
                    {provider.isDefault && (
                      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 9999, background: "rgba(29,78,216,0.12)", color: "var(--accent-primary)" }}>
                        Default
                      </span>
                    )}
                  </strong>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                    {provider.description}
                  </p>
                </div>
                <label style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                  <input
                    type="checkbox"
                    disabled={!["gemini","groq","openrouter","rules"].includes(provider.id)}
                    checked={provider.enabled}
                    onChange={() => toggleProviderEnabled(provider.id)}
                  />{" "}
                  Enabled
                </label>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 12, alignItems: "center" }}>
                <span style={{ padding: "2px 8px", borderRadius: 9999, background: provider.hasCredential ? "rgba(21,128,61,0.12)" : "rgba(180,83,9,0.12)", color: provider.hasCredential ? "var(--success)" : "var(--warning)", fontWeight: 600 }}>
                  {provider.hasCredential ? "SET" : "MISSING"}
                </span>
                <span style={{ padding: "2px 8px", borderRadius: 9999, background: statusMeta.bg, color: statusMeta.color, fontWeight: 600 }}>
                  {statusMeta.label}
                </span>
                {!provider.freeTierEligible && provider.enabled && !provider.configured &&
                  statusMeta.label === "Connection Failed" && (
                  <span style={{color:"var(--text-secondary)"}}>Blocked by Free-Only Policy</span>
                )}
                {provider.credentialVariable && (
                  <code style={{ fontSize: 11.5, padding: "2px 6px", borderRadius: 6, background: "var(--bg-surface-muted)" }}>
                    {provider.activeEnvKey || provider.credentialVariable}
                  </code>
                )}
                {provider.freeTierLabel && (
                  <span style={{ color: "var(--text-muted)" }}>{provider.freeTierLabel}</span>
                )}
              </div>

              {!provider.hasCredential && provider.credentialVariable && (
                <div style={{ fontSize: 12.5, padding: 10, borderRadius: 10, background: "var(--bg-surface-muted)", display: "grid", gap: 6 }}>
                  <strong>{provider.name} is not configured.</strong>
                  <span>
                    Configure <code>{provider.credentialVariable}</code> to enable connectivity and model discovery.
                  </span>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    {isCloudWithKey && (
                      <button
                        type="button"
                        className="cs-ai-hub-refresh"
                        onClick={() => openKeyModal(provider)}
                      >
                        <KeyRound size={13} /> Configure API Key
                      </button>
                    )}
                    {provider.setupUrl && (
                      <a href={provider.setupUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent-primary)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                        Get API Key <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", display: "grid", gap: 2 }}>
                <div><strong>Selected Model:</strong> {provider.defaultModel || (provider.lastTest?.model ? "Auto · " + provider.lastTest.model : "Auto (first compatible)")}</div>
                <div><strong>Discovered Models:</strong> {totalDiscovered ? `${compatDiscovered} compatible / ${totalDiscovered} total` : "Not loaded yet"}</div>
                {provider.lastTest?.lastConnectedAt && (
                  <div><strong>Last Connection Test:</strong> {new Date(provider.lastTest.lastConnectedAt).toLocaleString()}</div>
                )}
                {provider.lastTest?.lastInferenceAt && (
                  <div><strong>Last Inference Test:</strong> {new Date(provider.lastTest.lastInferenceAt).toLocaleString()}</div>
                )}
                {Number.isFinite(provider.lastTest?.durationMs) && (
                  <div><strong>Response Latency:</strong> {provider.lastTest.durationMs} ms</div>
                )}
                {provider.lastTest?.replyPreview && (
                  <div><strong>Last Response:</strong> &ldquo;{provider.lastTest.replyPreview}&rdquo;</div>
                )}
                {provider.lastTest?.error && (!msg || msg.text !== provider.lastTest.error) && (
                  <div style={{ color: "var(--danger)" }}><strong>Error:</strong> {provider.lastTest.error}</div>
                )}
              </div>

              {msg && (
                <p
                  role="status"
                  style={{
                    margin: 0,
                    fontSize: 12.5,
                    color: msg.success ? "var(--success)" : "var(--danger)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {msg.success ? <CheckCircle2 size={14} /> : null}
                  <span>{msg.text}</span>
                </p>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="cs-ai-hub-refresh"
                  disabled={Boolean(loadingAction)}
                  onClick={() => runProviderConnection(provider.id)}
                >
                  {loadingAction === `conn:${provider.id}` ? <LoaderCircle size={13} /> : <RefreshCw size={13} />}
                  Test Connection &amp; Load Models
                </button>
                <button
                  type="button"
                  className="cs-ai-hub-refresh"
                  disabled={Boolean(loadingAction) || !provider.configured}
                  onClick={() => runProviderInference(provider)}
                >
                  {loadingAction === `inf:${provider.id}` ? <LoaderCircle size={13} /> : <ShieldCheck size={13} />}
                  Test AI Response
                </button>
                {isCloudWithKey && provider.hasCredential && (
                  <>
                    <button
                      type="button"
                      className="cs-ai-hub-refresh"
                      disabled={Boolean(loadingAction)}
                      onClick={() => openKeyModal(provider)}
                    >
                      <KeyRound size={13} /> Replace API Key
                    </button>
                    <button
                      type="button"
                      className="cs-ai-hub-refresh"
                      disabled={Boolean(loadingAction)}
                      onClick={() => removeProviderKey(provider)}
                    >
                      <Trash2 size={13} /> Remove API Key
                    </button>
                  </>
                )}
                {catalog.length > 0 && (
                  <button
                    type="button"
                    className="cs-ai-hub-refresh"
                    onClick={() => setExpandedProvider(isExpanded ? "" : provider.id)}
                  >
                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    Models ({catalog.length})
                  </button>
                )}
              </div>

              {isExpanded && catalog.length > 0 && (
                <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10, display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="cs-ai-hub-refresh"
                      onClick={() => setModelTab("compatible")}
                      style={{ fontWeight: modelTab === "compatible" ? 700 : 500 }}
                    >
                      Compatible ({compatibleList.length})
                    </button>
                    {freeList.length > 0 && (
                      <button
                        type="button"
                        className="cs-ai-hub-refresh"
                        onClick={() => setModelTab("free")}
                        style={{ fontWeight: modelTab === "free" ? 700 : 500 }}
                      >
                        Free Models ({freeList.length})
                      </button>
                    )}
                    <button
                      type="button"
                      className="cs-ai-hub-refresh"
                      onClick={() => setModelTab("all")}
                      style={{ fontWeight: modelTab === "all" ? 700 : 500 }}
                    >
                      All Discovered ({catalog.length})
                    </button>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1, minWidth: 140 }}>
                      <Search size={13} />
                      <input
                        type="search"
                        placeholder="Filter models..."
                        value={modelQuery}
                        onChange={(e) => setModelQuery(e.target.value)}
                        style={{ width: "100%", height: 30, fontSize: 12.5, padding: "0 8px", borderRadius: 6, border: "1px solid var(--border-subtle)" }}
                      />
                    </div>
                  </div>
                  <div style={{ maxHeight: 200, overflow: "auto", display: "grid", gap: 6 }}>
                    {visibleModels.slice(0, 60).map((m) => (
                      <div
                        key={m.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12,
                          padding: "6px 8px",
                          borderRadius: 8,
                          background: "var(--bg-app)",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{m.id}</strong>
                          <span style={{ color: "var(--text-muted)" }}>
                            {m.category}
                            {m.structuredOutput ? " · JSON" : ""}
                            {m.reasoning ? " · Reasoning" : ""}
                            {m.free === true ? " · Free" : m.free === false ? " · Paid" : ""}
                            {m.contextWindow ? ` · ${m.contextWindow.toLocaleString()} ctx` : ""}
                            {m.quantization ? ` · ${m.quantization}` : ""}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="cs-ai-hub-refresh"
                            title="Copy Model ID"
                            onClick={() => navigator.clipboard?.writeText(m.id)}
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            className="cs-ai-hub-refresh"
                            disabled={m.compatible === false || m.eligible === false}
                            onClick={() => selectDefaultModel(provider.id, m.id)}
                          >
                            {m.compatible === false ? "Incompatible" : m.eligible === false ? "Blocked" : "Use"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Diagnostics */}
      <div className={ui.panel} style={{ padding: 16, display: "grid", gap: 6 }}>
        <strong style={{ fontSize: 14 }}>AI Usage &amp; Diagnostics</strong>
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          Total requests: {usage.total} · Successful: {usage.successful} · Failed: {usage.failed} · Average: {usage.averageMs || 0} ms
          {usage.lastFailure && <span style={{display:"block"}}>Last failure · {usage.lastFailure.provider} · {usage.lastFailure.feature} · {usage.lastFailure.httpStatus || ""} {usage.lastFailure.errorCategory}</span>}
        </span>
      </div>

      {/* Secure API Key Configuration Dialog */}
      {keyModalProvider && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-key-dialog-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 1200,
          }}
        >
          <form
            onSubmit={saveProviderKey}
            className={ui.panel}
            style={{
              width: "min(460px, 100%)",
              padding: 22,
              display: "grid",
              gap: 14,
              background: "var(--bg-surface)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h3 id="ai-key-dialog-title" style={{ margin: 0, fontSize: 17 }}>
                {keyModalProvider.hasCredential ? "Replace" : "Configure"} {keyModalProvider.name} API Key
              </h3>
              <button
                type="button"
                className="cs-ai-hub-refresh"
                aria-label="Close API key dialog"
                onClick={() => !savingKey && setKeyModalProvider(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ fontSize: 13, color: "var(--text-secondary)", display: "grid", gap: 6 }}>
              <div>
                <strong>Environment Variable:</strong>{" "}
                <code>{keyModalProvider.credentialVariable}</code>
              </div>
              <div>
                <strong>Status:</strong>{" "}
                {keyModalProvider.hasCredential
                  ? "Configured (key is stored server-side and never shown in the browser)"
                  : "Not configured"}
              </div>
              {keyModalProvider.setupUrl && (
                <div>
                  <a
                    href={keyModalProvider.setupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "var(--accent-primary)", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    Get {keyModalProvider.name} API Key <ExternalLink size={12} />
                  </a>
                </div>
              )}
            </div>

            <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <span>API Key</span>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type={showKeyInput ? "text" : "password"}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={`Paste ${keyModalProvider.credentialVariable} here`}
                  value={keyInput}
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    setKeyError("");
                  }}
                  style={{
                    flex: 1,
                    height: 38,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border-subtle)",
                    background: "var(--input-bg)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  className="cs-ai-hub-refresh"
                  aria-label={showKeyInput ? "Hide API key" : "Show API key"}
                  onClick={() => setShowKeyInput((v) => !v)}
                >
                  {showKeyInput ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {keyError && (
              <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "var(--danger)" }}>
                {keyError}
              </p>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="cs-ai-hub-refresh"
                disabled={savingKey}
                onClick={() => setKeyModalProvider(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cs-btn-royal"
                disabled={savingKey || !keyInput.trim()}
              >
                {savingKey ? "Testing & Saving…" : "Save & Test Connection"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
