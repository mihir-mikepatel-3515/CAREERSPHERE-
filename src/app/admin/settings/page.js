"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";

import {
  DEFAULT_ADMIN_SETTINGS,
  getAdminSettings,

} from "@/lib/adminAuth";
import { useToast } from "@/context/ToastContext";
import AIHubPanel from "@/app/components/admin/AIHubPanel";
import SpeechSettingsPanel from "@/app/components/admin/SpeechSettingsPanel";

export default function AdminSettingsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState(DEFAULT_ADMIN_SETTINGS);
  const [message, setMessage] = useState("");

  const [ready,setReady] = useState(false);
  const [saving,setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/contact/settings",{cache:"no-store",signal:controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        setSettings(data.settings || getAdminSettings());
        setReady(true);
      }).catch(() => {
        if (!controller.signal.aborted) setMessage("Settings unavailable. Reload to retry.");
      });
    return () => controller.abort();
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    try {
      const {siteName,supportEmail,introduction = ""} = settings;
      const response = await fetch("/api/admin/settings", {
        method:"PUT", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({siteName,supportEmail,introduction}),
      });
      if (!response.ok) throw new Error();
      setMessage("Contact page updated.");
      toast.success("Contact page updated.");
    } catch {
      setMessage("Unable to publish. Check your details and try again.");
      toast.error("Unable to publish.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Platform Settings</h1>
          <p>Publish the name, support address and introduction shown on the public contact page.</p>
        </div>
      </div>

      <div className="cs-admin-card">
        <form className="cs-admin-form" onSubmit={handleSave}>
          <div className="cs-admin-field">
            <label htmlFor="set-site">Site Name</label>
            <input required disabled={!ready || saving}
              id="set-site"
              value={settings.siteName}
              onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
            />
          </div>

          <div className="cs-admin-field">
            <label htmlFor="set-email">Support Email</label>
            <input required disabled={!ready || saving}
              id="set-email"
              type="email"
              value={settings.supportEmail}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
            />
          </div>


          <div className="cs-admin-field is-full">
            <label htmlFor="contact-copy">Contact introduction</label>
            <textarea id="contact-copy" maxLength={600} rows={4} value={settings.introduction || ""}
              onChange={e => setSettings({...settings,introduction:e.target.value})} />
          </div>
          {message && (
            <p className="cs-admin-field is-full" style={{ color: "var(--text-primary)", fontWeight: 600 }} role="status">
              {message}
            </p>
          )}

          <div className="cs-admin-field is-full">
            <button disabled={!ready || saving} type="submit" className="cs-admin-btn">
              <Save size={16} /> Save Platform Settings
            </button>
          </div>
        </form>
      </div>

      <SpeechSettingsPanel />

      <AIHubPanel />
    </div>
  );
}
