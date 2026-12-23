import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faGear, faShieldHalved, faGavel, faBell } from "@fortawesome/free-solid-svg-icons";
import { api, errorMessage, unwrap } from "../data/apiBridge.js";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminEmptyState from "../components/AdminEmptyState.jsx";
import { AdminCardSkeleton } from "../components/AdminLoadingState.jsx";

const Field = ({ label, hint, children }) => (
  <label className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
    <span className="min-w-0">
      <span className="block text-sm font-medium text-base-content">{label}</span>
      {hint && <span className="block text-xs text-base-content/50">{hint}</span>}
    </span>
    <span className="shrink-0">{children}</span>
  </label>
);

const Toggle = ({ checked, onChange }) => (
  <input type="checkbox" className="toggle toggle-sm" checked={checked} onChange={(e) => onChange(e.target.checked)} />
);

const SettingsSection = ({ icon, title, description, children, onSave, saving, saved, error }) => (
  <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <FontAwesomeIcon icon={icon} className="text-sm" />
      </span>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-base-content">{title}</h2>
        <p className="text-xs text-base-content/50">{description}</p>
      </div>
    </div>

    <div className="mt-2 divide-y divide-base-300">{children}</div>

    <div className="mt-4 flex items-center justify-end gap-3">
      {error && <span className="text-xs font-medium text-error">{error}</span>}
      {saved && (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <FontAwesomeIcon icon={faCircleCheck} />
          Saved
        </span>
      )}
      <button type="button" onClick={onSave} disabled={saving} className="btn btn-sm rounded-full">
        {saving ? <span className="loading loading-spinner loading-xs" /> : null}
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  </div>
);

const useSavedFlash = () => {
  const [saved, setSaved] = useState(false);
  const flash = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  return [saved, flash];
};

const AdminSettings = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(null);
  const [savedGeneral, flashGeneral] = useSavedFlash();
  const [savedSecurity, flashSecurity] = useSavedFlash();
  const [savedModeration, flashModeration] = useSavedFlash();
  const [savedNotifications, flashNotifications] = useSavedFlash();

  const [errors, setErrors] = useState({});

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        setSettings(unwrap(await api.getAdminSettings()));
      } catch {
        setSettings(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const patch = (section, values) =>
    setSettings((prev) => ({ ...prev, [section]: { ...prev[section], ...values } }));

  const save = async (section, flash) => {
    setSavingSection(section);
    setErrors((prev) => ({ ...prev, [section]: "" }));
    try {
      // The server returns the section as saved (trimmed, defaults filled in).
      const saved = unwrap(await api.updateAdminSettings(section, settings[section]));
      if (saved) patch(section, saved);
      flash();
    } catch (err) {
      setErrors((prev) => ({ ...prev, [section]: errorMessage(err) }));
    } finally {
      setSavingSection(null);
    }
  };

  if (loading) {
    return (
      <div>
        <AdminPageHeader title="Settings" subtitle="Configure ByteLog platform behavior" />
        <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <AdminCardSkeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div>
        <AdminPageHeader title="Settings" subtitle="Configure ByteLog platform behavior" />
        <div className="mt-6">
          <AdminEmptyState
            title="Couldn't load settings"
            description="Something went wrong fetching the settings. Refresh the page to try again."
            icon={faGear}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader title="Settings" subtitle="Configure ByteLog platform behavior" />

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SettingsSection
          icon={faGear}
          title="General"
          description="Basic site identity and availability."
          onSave={() => save("general", flashGeneral)}
          saving={savingSection === "general"}
          saved={savedGeneral}
          error={errors.general}
        >
          <Field label="Site name">
            <input
              type="text"
              value={settings.general.siteName}
              onChange={(e) => patch("general", { siteName: e.target.value })}
              className="input input-sm input-bordered w-48 rounded-lg"
            />
          </Field>
          <Field label="Site description">
            <input
              type="text"
              value={settings.general.siteDescription}
              onChange={(e) => patch("general", { siteDescription: e.target.value })}
              className="input input-sm input-bordered w-48 rounded-lg"
            />
          </Field>
          <Field label="Maintenance mode" hint="Visitors see a maintenance page; only admins can make changes.">
            <Toggle checked={settings.general.maintenanceMode} onChange={(v) => patch("general", { maintenanceMode: v })} />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faShieldHalved}
          title="Security"
          description="Session and login protection."
          onSave={() => save("security", flashSecurity)}
          saving={savingSection === "security"}
          saved={savedSecurity}
          error={errors.security}
        >
          <Field label="Session timeout (minutes)" hint="Signed out after this long without visiting. 10080 = 7 days.">
            <input
              type="number"
              min={15}
              max={43200}
              value={settings.security.sessionTimeoutMinutes}
              onChange={(e) => patch("security", { sessionTimeoutMinutes: Number(e.target.value) })}
              className="input input-sm input-bordered w-24 rounded-lg text-right"
            />
          </Field>
          <Field label="Max login attempts" hint="Wrong passwords before the account locks for 15 minutes.">
            <input
              type="number"
              min={3}
              max={20}
              value={settings.security.maxLoginAttempts}
              onChange={(e) => patch("security", { maxLoginAttempts: Number(e.target.value) })}
              className="input input-sm input-bordered w-24 rounded-lg text-right"
            />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faGavel}
          title="Moderation"
          description="What happens when readers report content."
          onSave={() => save("moderation", flashModeration)}
          saving={savingSection === "moderation"}
          saved={savedModeration}
          error={errors.moderation}
        >
          <Field label="Auto-hide after N reports" hint="A blog with this many open reports is archived until you review it. 0 = off.">
            <input
              type="number"
              min={0}
              max={100}
              value={settings.moderation.autoHideAfterReports}
              onChange={(e) => patch("moderation", { autoHideAfterReports: Number(e.target.value) })}
              className="input input-sm input-bordered w-24 rounded-lg text-right"
            />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faBell}
          title="Notifications"
          description="Admin alerting preferences."
          onSave={() => save("notifications", flashNotifications)}
          saving={savingSection === "notifications"}
          saved={savedNotifications}
          error={errors.notifications}
        >
          <Field label="Email on new report" hint="Sent to every active admin.">

            <Toggle
              checked={settings.notifications.emailOnNewReport}
              onChange={(v) => patch("notifications", { emailOnNewReport: v })}
            />
          </Field>
          <Field label="Email on new user" hint="Sent to every active admin.">
            <Toggle
              checked={settings.notifications.emailOnNewUser}
              onChange={(v) => patch("notifications", { emailOnNewUser: v })}
            />
          </Field>
        </SettingsSection>
      </div>
    </div>
  );
};

export default AdminSettings;
