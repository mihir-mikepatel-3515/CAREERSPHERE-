"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";

import {
  DEFAULT_ADMIN_SETTINGS,
  getAdminSettings,
  saveAdminSettings,
} from "@/lib/adminAuth";
import { useToast } from "@/context/ToastContext";

export default function AdminSettingsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState(DEFAULT_ADMIN_SETTINGS);
  const [message, setMessage] = useState("");

  useEffect(() => {
    queueMicrotask(() => setSettings(getAdminSettings()));
  }, []);

  function handleSave(event) {
    event.preventDefault();
    const ok = saveAdminSettings(settings);
    const msg = ok ? "Admin platform settings saved locally." : "Unable to save settings.";
    setMessage(msg);
    if (ok) toast.success(msg);
    else toast.error(msg);
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Platform Settings</h1>
          <p>Configure CareerSphere workspace defaults in this browser.</p>
        </div>
      </div>

      <div className="cs-admin-card">
        <form className="cs-admin-form" onSubmit={handleSave}>
          <div className="cs-admin-field">
            <label htmlFor="set-site">Site Name</label>
            <input
              id="set-site"
              value={settings.siteName}
              onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
            />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="set-email">Support Email</label>
            <input
              id="set-email"
              type="email"
              value={settings.supportEmail}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
            />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="set-resume-gate">Resume Builder Unlock (%)</label>
            <input
              id="set-resume-gate"
              type="number"
              min={0}
              max={100}
              value={settings.resumeUnlockThreshold}
              onChange={(e) => setSettings({ ...settings, resumeUnlockThreshold: Number(e.target.value) })}
            />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="set-portfolio-gate">Portfolio Studio Unlock (%)</label>
            <input
              id="set-portfolio-gate"
              type="number"
              min={0}
              max={100}
              value={settings.portfolioUnlockThreshold}
              onChange={(e) => setSettings({ ...settings, portfolioUnlockThreshold: Number(e.target.value) })}
            />
          </div>

          {message && (
            <p className="cs-admin-field is-full" style={{ color: "#047857", fontWeight: 600 }} role="status">
              {message}
            </p>
          )}

          <div className="cs-admin-field is-full">
            <button type="submit" className="cs-admin-btn">
              <Save size={16} /> Save Platform Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
