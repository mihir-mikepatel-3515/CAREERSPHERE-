"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((type, message, durationMs = 4200) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);

    if (typeof window !== "undefined" && durationMs > 0) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    }
    return id;
  }, []);

  const api = useMemo(
    () => ({
      success: (msg, durationMs) => pushToast("success", msg, durationMs),
      error: (msg, durationMs) => pushToast("error", msg, durationMs),
      info: (msg, durationMs) => pushToast("info", msg, durationMs),
      dismiss: dismissToast,
    }),
    [pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      {toasts.length > 0 && (
        <div className="cs-toast-viewport" role="region" aria-label="Notifications">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`cs-toast-item is-${item.type}`}
              role={item.type === "error" ? "alert" : "status"}
            >
              <span className="cs-toast-icon" aria-hidden="true">
                {item.type === "success" ? (
                  <CheckCircle2 size={17} />
                ) : item.type === "error" ? (
                  <AlertCircle size={17} />
                ) : (
                  <Info size={17} />
                )}
              </span>
              <span className="cs-toast-text">{item.message}</span>
              <button
                type="button"
                className="cs-toast-close"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => {},
      error: () => {},
      info: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
}
