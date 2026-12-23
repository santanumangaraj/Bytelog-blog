import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faCircleExclamation } from "@fortawesome/free-solid-svg-icons";
import { updateMe } from "../../routes/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiErrorMessage } from "../addBlog/apiError.js";
import { formatDate } from "../blog/blogUi.jsx";

const FIELDS = [
  { key: "fullName", label: "Full name", type: "text", autoComplete: "name" },
  { key: "username", label: "Username", type: "text", autoComplete: "username", hint: "Letters and numbers, 3–30." },
  { key: "email", label: "Email", type: "email", autoComplete: "email", hint: "Changing it sends a new verification link." },
];

const pick = (u) => ({ fullName: u?.fullName ?? "", username: u?.username ?? "", email: u?.email ?? "" });

/* Edit name, username and email. Sends only what changed. */
const ProfileDetailsForm = ({ user, onUpdated, className = "" }) => {
  const { setUser } = useAuth();
  const [form, setForm] = useState(() => pick(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => setForm(pick(user)), [user]);

  const initial = pick(user);
  const changes = Object.fromEntries(
    Object.entries(form)
      .map(([k, v]) => [k, v.trim()])
      .filter(([k, v]) => v !== initial[k]),
  );
  const dirty = Object.keys(changes).length > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!dirty || saving) return;
    if (Object.values(form).some((v) => !v.trim())) return setError("Fill in every field.");
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await updateMe(changes);
      const updated = res?.data?.data;
      if (updated) {
        setUser((prev) => (prev ? { ...prev, ...updated } : prev));
        onUpdated?.(updated);
      }
      setSuccess(changes.email ? "Saved. Check your new email for a verification link." : "Your details are saved.");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`card h-full rounded-3xl bg-base-100 p-6 shadow-md sm:p-8 ${className}`}>
      <h2 className="font-barlow text-2xl font-bold text-base-content">Profile details</h2>
      <p className="mt-1 text-sm text-base-content/60">
        Joined {formatDate(user?.createdAt) || "—"}
        {user?.emailVerified === false && " · email not verified yet"}
      </p>

      <div className="mt-6 flex flex-col gap-4">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-base-content">{f.label}</span>
            <input
              type={f.type}
              autoComplete={f.autoComplete}
              value={form[f.key]}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, [f.key]: e.target.value }));
                setError("");
                setSuccess("");
              }}
              className="input input-bordered w-full rounded-2xl bg-base-100"
            />
            {f.hint && <span className="text-xs text-base-content/50">{f.hint}</span>}
          </label>
        ))}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-error/10 p-3 text-sm text-error">
          <FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-success/10 p-3 text-sm text-success">
          <FontAwesomeIcon icon={faCircleCheck} className="mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={!dirty || saving}
          className="btn rounded-full border-0 bg-[#55DDE0] px-8 font-semibold text-[#062D2E] hover:bg-[#3fcfd2] disabled:opacity-60"
        >
          {saving && <span className="loading loading-spinner loading-xs" />}
          {saving ? "Saving…" : "Save changes"}
        </button>
        {dirty && !saving && (
          <button type="button" onClick={() => setForm(pick(user))} className="btn btn-ghost rounded-full">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

export default ProfileDetailsForm;
