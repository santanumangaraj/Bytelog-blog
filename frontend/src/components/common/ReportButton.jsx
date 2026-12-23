import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFlag } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../context/AuthContext.jsx";
import { createReport } from "../../routes/api.js";

const REASONS = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment or hate" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "misinformation", label: "Misinformation" },
  { value: "copyright", label: "Copyright" },
  { value: "other", label: "Other" },
];

/* "Report" link + form. targetType: "blog" | "user". Hidden for the
   signed-in user's own blog or profile; asks anonymous readers to log in. */
const ReportButton = ({ targetType, targetId, ownerId, label = "Report" }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (!targetId || (user && user.id === ownerId)) return null;

  const start = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setError("");
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setDetails("");
    setReason("spam");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      await createReport({ targetType, targetId, reason, details: details.trim() });
      setDone(true);
      close();
    } catch (err) {
      setError(err?.response?.data?.message || "Couldn't send the report. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={done}
        className="btn btn-ghost btn-sm gap-2 rounded-full text-base-content/60"
      >
        <FontAwesomeIcon icon={faFlag} className="text-xs" />
        {done ? "Reported" : label}
      </button>

      {open && (
        <div className="modal modal-open" role="dialog" aria-modal="true" aria-labelledby="report-title">
          <div className="absolute inset-0 bg-black/50" onClick={close} aria-hidden="true" />
          <form onSubmit={submit} className="modal-box relative z-10 max-w-md">
            <h3 id="report-title" className="text-lg font-bold">
              {targetType === "blog" ? "Report this article" : "Report this author"}
            </h3>
            <p className="mt-1 text-sm text-base-content/60">Our team reviews every report.</p>

            <label className="form-control mt-4 w-full">
              <span className="label-text mb-1 font-medium">Reason</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="select select-bordered w-full rounded-xl"
              >
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control mt-3 w-full">
              <span className="label-text mb-1 font-medium">Details (optional)</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={1000}
                rows={3}
                className="textarea textarea-bordered w-full rounded-xl"
                placeholder="Anything that helps us understand the problem"
              />
            </label>

            {error && <p className="mt-3 text-sm text-error">{error}</p>}

            <div className="modal-action">
              <button type="button" onClick={close} className="btn btn-ghost rounded-full">
                Cancel
              </button>
              <button type="submit" disabled={sending} className="btn btn-error rounded-full text-white">
                {sending && <span className="loading loading-spinner loading-xs" />}
                Send report
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

export default ReportButton;
