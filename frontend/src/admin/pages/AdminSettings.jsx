import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faGear, faShieldHalved, faGavel, faShareNodes, faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { api, errorMessage, unwrap } from "../data/apiBridge.js";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminEmptyState from "../components/AdminEmptyState.jsx";
import { AdminCardSkeleton } from "../components/AdminLoadingState.jsx";

const Field = ({ label, hint, children }) => (
  <label className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5 first:pt-0 last:pb-0">
    <span className="min-w-0">
      <span className="block text-[15px] font-medium text-base-content">{label}</span>
      {hint && <span className="block text-xs text-base-content/50">{hint}</span>}
    </span>
    <span className="shrink-0">{children}</span>
  </label>
);

const Toggle = ({ checked, onChange }) => (
  <input type="checkbox" className="toggle border-base-300 bg-base-300 [--tglbg:theme(colors.white)] checked:border-[#55DDE0] checked:bg-[#55DDE0]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
);

const SettingsSection = ({ icon, title, description, children, onSave, saving, saved, error }) => (
  <div className="flex flex-col rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <FontAwesomeIcon icon={icon} className="text-sm" />
      </span>
      <div className="min-w-0">
        <h2 className="font-barlow text-2xl leading-tight font-bold text-base-content">{title}</h2>
        <p className="text-xs text-base-content/50">{description}</p>
      </div>
    </div>

    <div className="mt-3 flex-1 divide-y divide-base-300">{children}</div>

    <div className="mt-4 flex items-center justify-end gap-3 border-t border-base-300 pt-4">
      {error && <span className="text-xs font-medium text-error">{error}</span>}
      {saved && (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <FontAwesomeIcon icon={faCircleCheck} />
          Saved
        </span>
      )}
      <button type="button" onClick={onSave} disabled={saving} className="btn rounded-full border-0 bg-[#55DDE0] px-6 font-semibold text-[#062D2E] hover:bg-[#3fcfd2]">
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
  const [savedSeo, flashSeo] = useSavedFlash();
  const [savedContact, flashContact] = useSavedFlash();
  const shareInput = useRef(null);
  const [shareBusy, setShareBusy] = useState(false);

  // The picture saves on its own, straight away.
  const changeShareImage = async (file) => {
    setErrors((prev) => ({ ...prev, seo: "" }));
    setShareBusy(true);
    try {
      const seo = file ? await api.uploadShareImage(file) : await api.deleteShareImage();
      setSettings((prev) => ({ ...prev, seo: { ...prev.seo, ...seo } }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, seo: errorMessage(err) }));
    } finally {
      setShareBusy(false);
      if (shareInput.current) shareInput.current.value = "";
    }
  };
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
      window.dispatchEvent(new Event("admin:settings-saved")); // sidebar refreshes its maintenance warning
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
        <AdminPageHeader label="Platform" title="Settings" subtitle="Each card saves on its own." />
        <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <AdminCardSkeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div>
        <AdminPageHeader label="Platform" title="Settings" subtitle="Each card saves on its own." />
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
      <AdminPageHeader label="Platform" title="Settings" subtitle="Each card saves on its own." />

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
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
            />
          </Field>
          <Field label="Site description">
            <input
              type="text"
              value={settings.general.siteDescription}
              onChange={(e) => patch("general", { siteDescription: e.target.value })}
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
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
          <Field label="Require email verification" hint="Readers must confirm their email before they can publish.">
            <Toggle
              checked={settings.security.requireEmailVerification}
              onChange={(v) => patch("security", { requireEmailVerification: v })}
            />
          </Field>
          <Field label="Session timeout (minutes)" hint="Signed out after this long without visiting. 10080 = 7 days.">
            <input
              type="number"
              min={15}
              max={43200}
              value={settings.security.sessionTimeoutMinutes}
              onChange={(e) => patch("security", { sessionTimeoutMinutes: Number(e.target.value) })}
              className="input input-bordered h-11 w-28 rounded-xl text-right"
            />
          </Field>
          <Field label="Max login attempts" hint="Wrong passwords before the account locks for 15 minutes.">
            <input
              type="number"
              min={3}
              max={20}
              value={settings.security.maxLoginAttempts}
              onChange={(e) => patch("security", { maxLoginAttempts: Number(e.target.value) })}
              className="input input-bordered h-11 w-28 rounded-xl text-right"
            />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faGavel}
          title="Moderation"
          description="Review of new authors and reported content."
          onSave={() => save("moderation", flashModeration)}
          saving={savingSection === "moderation"}
          saved={savedModeration}
          error={errors.moderation}
        >
          <Field label="Approve posts from new authors" hint="Posts from authors who aren't trusted wait in review until you approve them.">
            <Toggle
              checked={settings.moderation.requireApprovalForNewAuthors}
              onChange={(v) => patch("moderation", { requireApprovalForNewAuthors: v })}
            />
          </Field>
          <Field label="Trust author after first approval" hint="Once you approve a post, that author publishes straight away from then on.">
            <Toggle
              checked={settings.moderation.autoTrustAfterApproval}
              onChange={(v) => patch("moderation", { autoTrustAfterApproval: v })}
            />
          </Field>
          <Field label="Auto-hide after N reports" hint="A blog with this many open reports is archived until you review it. 0 = off.">
            <input
              type="number"
              min={0}
              max={100}
              value={settings.moderation.autoHideAfterReports}
              onChange={(e) => patch("moderation", { autoHideAfterReports: Number(e.target.value) })}
              className="input input-bordered h-11 w-28 rounded-xl text-right"
            />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faShareNodes}
          title="SEO & sharing"
          description="How ByteLog looks in Google and in shared links."
          onSave={() => save("seo", flashSeo)}
          saving={savingSection === "seo"}
          saved={savedSeo}
          error={errors.seo}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0">
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-base-content">Default share image</span>
              <span className="block text-xs text-base-content/50">
                Shown on WhatsApp, X and LinkedIn when a post has no cover. 1200×630 works best.
              </span>
            </span>
            <span className="flex items-center gap-2">
              {settings.seo.shareImageUrl && (
                <img src={settings.seo.shareImageUrl} alt="Current share image" className="h-12 w-[92px] rounded-lg object-cover" />
              )}
              <input
                ref={shareInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && changeShareImage(e.target.files[0])}
              />
              <button type="button" disabled={shareBusy} onClick={() => shareInput.current?.click()} className="btn btn-sm rounded-full">
                {shareBusy ? <span className="loading loading-spinner loading-xs" /> : null}
                {settings.seo.shareImageUrl ? "Replace" : "Upload"}
              </button>
              {settings.seo.shareImageUrl && (
                <button type="button" disabled={shareBusy} onClick={() => changeShareImage(null)} className="btn btn-ghost btn-sm rounded-full text-error">
                  Remove
                </button>
              )}
            </span>
          </div>
          <Field label="Google Search Console code" hint="Only the code from the HTML tag Google gives you. It proves the site is yours.">
            <input
              type="text"
              value={settings.seo.googleVerification}
              onChange={(e) => patch("seo", { googleVerification: e.target.value })}
              placeholder="e.g. a1B2c3D4…"
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
            />
          </Field>
          <Field label="X (Twitter) handle" hint="Credited on link previews.">
            <input
              type="text"
              value={settings.seo.twitterHandle}
              onChange={(e) => patch("seo", { twitterHandle: e.target.value })}
              placeholder="@bytelog"
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
            />
          </Field>
        </SettingsSection>

        <SettingsSection
          icon={faEnvelope}
          title="Contact page"
          description="How readers reach you, and an optional notice for everyone."
          onSave={() => save("contact", flashContact)}
          saving={savingSection === "contact"}
          saved={savedContact}
          error={errors.contact}
        >
          <Field label="Contact email" hint="Shown on the Contact page. Empty = support@bytelog.com.">
            <input
              type="email"
              value={settings.contact.contactEmail}
              onChange={(e) => patch("contact", { contactEmail: e.target.value })}
              placeholder="hello@yourdomain.com"
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
            />
          </Field>
          <Field label="Announcement bar" hint="One line across the top of every page, up to 160 characters. Empty = hidden.">
            <input
              type="text"
              maxLength={160}
              value={settings.contact.announcement}
              onChange={(e) => patch("contact", { announcement: e.target.value })}
              placeholder="e.g. New series starts Monday"
              className="input input-bordered h-11 w-full rounded-xl sm:w-60"
            />
          </Field>
        </SettingsSection>

      </div>
    </div>
  );
};

export default AdminSettings;
