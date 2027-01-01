"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, BriefcaseBusiness, Code2, LoaderCircle, MapPin, X } from "lucide-react";

const suggestionCache = new Map();
const MAX_CACHE_ENTRIES = 50;
const CACHE_TTL_MS = 5 * 60 * 1000;

const GROUP_ICONS = {
  "Job Titles": BriefcaseBusiness,
  Skills: Code2,
  Companies: Building2,
  "Remote & flexible": MapPin,
  Gujarat: MapPin,
  "Nearby hubs": MapPin,
  India: MapPin,
  International: MapPin,
};

function cacheSuggestions(key, groups) {
  if (suggestionCache.has(key)) suggestionCache.delete(key);
  suggestionCache.set(key, { ...groups, expiresAt: Date.now() + CACHE_TTL_MS });
  if (suggestionCache.size > MAX_CACHE_ENTRIES) {
    suggestionCache.delete(suggestionCache.keys().next().value);
  }
}

function getCachedSuggestions(key) {
  const entry = suggestionCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    suggestionCache.delete(key);
    return null;
  }
  return entry;
}

function highlight(label, query) {
  const term = query.trim();
  if (!term) return label;
  const start = label.toLowerCase().indexOf(term.toLowerCase());
  if (start < 0) return label;
  return (
    <>
      {label.slice(0, start)}
      <mark>{label.slice(start, start + term.length)}</mark>
      {label.slice(start + term.length)}
    </>
  );
}

export default function JobAutocompleteInput({
  type,
  value,
  onChange,
  icon,
  fieldClassName = "",
  id,
  label,
  placeholder,
  name,
  localGroups = null,
}) {
  const rootRef = useRef(null);
  const requestId = useRef(0);
  const [open, setOpen] = useState(false);
  const [response, setResponse] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = `${id}-suggestions`;
  const query = value.trim();
  const cacheKey = `${type}:${query.toLowerCase()}`;
  const responseForQuery = response?.key === cacheKey ? response : null;
  const cachedResult = getCachedSuggestions(cacheKey);
  const loading = Boolean(responseForQuery?.loading);
  const error = responseForQuery?.error || responseForQuery?.warning || cachedResult?.warning || "";
  const searchCompleted = Boolean(localGroups || responseForQuery || cachedResult);

  const groupedOptions = useMemo(() => {
    const groups = localGroups || responseForQuery?.groups || cachedResult?.groups || [];
    let index = 0;
    return groups.map((group) => ({
      ...group,
      suggestions: group.suggestions.map((suggestion) => ({
        ...suggestion,
        optionIndex: index++,
      })),
    }));
  }, [responseForQuery, cachedResult, localGroups]);
  const groups = groupedOptions;
  const options = useMemo(
    () => groupedOptions.flatMap((group) => group.suggestions.map((suggestion) => ({ group, suggestion }))),
    [groupedOptions]
  );

  useEffect(() => {
    function dismissOutside(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);

  useEffect(() => {
    if (!open || localGroups) return undefined;
    if (type === "keyword" && query.length < 2) {
      return undefined;
    }

    if (getCachedSuggestions(cacheKey)) return undefined;

    const controller = new AbortController();
    const currentRequestId = ++requestId.current;
    const timer = window.setTimeout(async () => {
      setResponse({ key: cacheKey, groups: [], loading: true });
      try {
        const params = new URLSearchParams({ type, q: query });
        const response = await fetch(`/api/jobs/suggest?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.message || "Suggestions are temporarily unavailable.");
        }
        if (controller.signal.aborted || currentRequestId !== requestId.current) return;
        const nextGroups = Array.isArray(payload.groups) ? payload.groups : [];
        const result = { groups: nextGroups, warning: payload.warning || "" };
        cacheSuggestions(cacheKey, result);
        setResponse({ key: cacheKey, ...result, loading: false });
      } catch (requestError) {
        if (requestError.name !== "AbortError" && currentRequestId === requestId.current) {
          setResponse({
            key: cacheKey,
            groups: [],
            loading: false,
            error: requestError.message || "Suggestions are temporarily unavailable.",
          });
        }
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [type, query, cacheKey, open, localGroups]);

  function chooseOption(suggestion) {
    onChange(suggestion.label);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (event.key === "ArrowDown" && options.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index + 1) % options.length);
    } else if (event.key === "ArrowUp" && options.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Enter" && open && activeIndex >= 0) {
      event.preventDefault();
      chooseOption(options[activeIndex].suggestion);
    }
  }

  return (
    <div className="cs-job-autocomplete" ref={rootRef}>
      <label className={`cs-job-autocomplete-field ${fieldClassName}`} htmlFor={id}>
        {icon}
        <input
          id={id}
          name={name}
          type="text"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={open && (loading || options.length > 0 || Boolean(error) || searchCompleted)}
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => {
            onChange("");
            setActiveIndex(-1);
            setOpen(true);
          }}>
            <X size={16} />
          </button>
        )}
      </label>

      {open && (loading || options.length > 0 || error || searchCompleted) && (
        <div className="cs-job-suggestion-list" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {loading && (
            <div className="cs-job-suggestion-status" role="status">
              <LoaderCircle size={14} className="cs-job-suggestion-spinner" />
              Finding suggestions…
            </div>
          )}
          {error && <div className="cs-job-suggestion-status" role="status">{error}</div>}
          {groupedOptions.map((group) => {
            const GroupIcon = GROUP_ICONS[group.label] || BriefcaseBusiness;
            return (
              <div key={group.id} role="group" aria-labelledby={`${listId}-group-${group.id}`}>
                <div className="cs-job-suggestion-heading" id={`${listId}-group-${group.id}`}>
                  <GroupIcon size={13} aria-hidden="true" />
                  {group.label}
                </div>
                {group.suggestions.map((suggestion) => {
                  const index = suggestion.optionIndex;
                  return (
                    <div
                      key={`${group.id}-${suggestion.label}`}
                      id={`${listId}-option-${index}`}
                      role="option"
                      aria-selected={activeIndex === index}
                      className={`cs-job-suggestion-option ${activeIndex === index ? "is-active" : ""}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseOption(suggestion)}
                    >
                      <span>{highlight(suggestion.label, value)}</span>
                      {suggestion.description && <small>{suggestion.description}</small>}
                    </div>
                  );
                })}
              </div>
            );
          })}
          {!loading && !options.length && !error && (
            <div className="cs-job-suggestion-status">No suggestions found. You can still search with this text.</div>
          )}
        </div>
      )}
    </div>
  );
}
