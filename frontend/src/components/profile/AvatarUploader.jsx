import React, { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCamera } from "@fortawesome/free-solid-svg-icons";
import { updateMyAvatar } from "../../routes/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiErrorMessage } from "../addBlog/apiError.js";
import { CYAN, PINK } from "../blog/blogUi.jsx";
import { initialsOf } from "./ProfileHeader.jsx";

const MAX_BYTES = 5 * 1024 * 1024; // same limit as the server
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/* Round photo with a camera button. Click or drop a picture to replace it.
   `size` is the circle in px. Calls onUpdated(user) after a successful upload
   and refreshes the signed-in user, so the navbar/sidebar photo changes too. */
const AvatarUploader = ({ user, size = 128, onUpdated, showHint = true, className = "" }) => {
  const { setUser } = useAuth();
  const input = useRef(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const name = user?.fullName || user?.username || "";
  const src = preview || user?.avatarImageUrl;

  const upload = async (file) => {
    setError("");
    setDone(false);
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError("Use a JPG, PNG, WebP or GIF image.");
    if (file.size > MAX_BYTES) return setError("That photo is over 5 MB.");

    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const data = new FormData();
      data.append("avatar", file);
      const res = await updateMyAvatar(data);
      const updated = res?.data?.data;
      if (updated) {
        setUser((prev) => (prev ? { ...prev, avatarImageUrl: updated.avatarImageUrl } : prev));
        onUpdated?.(updated);
      }
      setDone(true);
    } catch (err) {
      setPreview("");
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={`flex flex-col items-center gap-3 text-center ${className}`}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files?.[0]);
        }}
        disabled={busy}
        aria-label="Change profile photo"
        className="group relative shrink-0 rounded-full"
        style={{ width: size, height: size }}
      >
        {src ? (
          <img src={src} alt="" className="h-full w-full rounded-full object-cover shadow-md" />
        ) : (
          <span
            className="font-barlow grid h-full w-full place-items-center rounded-full text-4xl font-bold text-white shadow-md"
            style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${PINK})` }}
          >
            {initialsOf(name, user?.email)}
          </span>
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40">
            <span className="loading loading-spinner text-white" />
          </span>
        )}
        <span
          className="absolute right-1 bottom-1 grid size-10 place-items-center rounded-full border-[3px] border-base-100 text-[#062D2E] shadow transition group-hover:scale-105"
          style={{ backgroundColor: CYAN }}
        >
          <FontAwesomeIcon icon={faCamera} className="text-sm" />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {showHint && (
        <p className="max-w-xs text-xs text-base-content/60">
          Click or drop a photo. JPG, PNG, WebP or GIF, up to 5 MB. Square photos look best.
        </p>
      )}
      {error && <p className="text-xs font-medium text-error">{error}</p>}
      {done && !error && <p className="text-xs font-medium text-success">Photo updated.</p>}
    </div>
  );
};

export default AvatarUploader;
