import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { resendVerification } from "../../routes/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

// Shown to signed-in users who haven't clicked their verification link yet.
const VerifyEmailNotice = ({ className = "" }) => {
  const { user } = useAuth();
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");

  if (user?.emailVerified !== false) return null;

  const resend = async () => {
    setState("sending");
    setError("");
    try {
      await resendVerification();
      setState("sent");
    } catch (err) {
      setState("idle");
      setError(err.response?.data?.message || "Couldn't send the email. Try again in a few minutes.");
    }
  };

  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-2xl bg-info/10 px-4 py-3 text-sm text-info ${className}`}>
      <FontAwesomeIcon icon={faEnvelope} />
      <span className="flex-1">
        {state === "sent"
          ? `A new link is on its way to ${user.email}.`
          : `Please verify your email. We sent a link to ${user.email}.`}
        {error && <span className="block text-error">{error}</span>}
      </span>
      {state !== "sent" && (
        <button type="button" onClick={resend} disabled={state === "sending"} className="btn btn-xs rounded-full">
          {state === "sending" ? "Sending…" : "Resend link"}
        </button>
      )}
    </div>
  );
};

export default VerifyEmailNotice;
