import React, { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faXmark, faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { PINK } from "../blog/blogUi.jsx";
import { groupTags } from "../blog/tagGroups.js";
import FieldError from "./FieldError.jsx";
import { requestTag } from "../../routes/api.js";

const MAX_TAGS = 5;

/* Tags are an admin-managed list (Admin → Tags): this is a picker over
   `availableTags`, shown in topic groups, not a free-text field. */
const TagsInput = ({ value = [], onChange, availableTags = [], error }) => {
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(null); // { name, sent, error } while the request form is open
  const atLimit = value.length >= MAX_TAGS;

  const toggleTag = (slug) => {
    if (value.includes(slug)) return onChange(value.filter((s) => s !== slug));
    if (!atLimit) onChange([...value, slug]);
  };

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupTags(q ? availableTags.filter((t) => t.name.toLowerCase().includes(q)) : availableTags);
  }, [availableTags, query]);

  const picked = availableTags.filter((t) => value.includes(t.slug));

  const chip = (tag) => {
    const active = value.includes(tag.slug);
    const disabled = !active && atLimit;
    return (
      <button
        key={tag.slug}
        type="button"
        onClick={() => toggleTag(tag.slug)}
        disabled={disabled}
        aria-pressed={active}
        className={`btn btn-sm rounded-full font-semibold transition ${
          active ? "border-0 text-white shadow-md" : "btn-ghost border border-base-300 text-base-content/70"
        } ${disabled ? "opacity-40" : ""}`}
        style={active ? { backgroundColor: PINK } : undefined}
      >
        {tag.name}
      </button>
    );
  };

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-base-content">Tags</span>
        <span className="text-xs text-base-content/50">
          {value.length}/{MAX_TAGS}
        </span>
      </div>

      {availableTags.length === 0 ? (
        <p className="mt-2 text-xs text-base-content/50">No tags available yet.</p>
      ) : (
        <>
          {picked.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2 rounded-2xl bg-base-200 p-2.5">
              {picked.map((t) => (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => toggleTag(t.slug)}
                  aria-label={`Remove ${t.name}`}
                  className="btn btn-sm rounded-full border-0 font-semibold text-white"
                  style={{ backgroundColor: PINK }}
                >
                  {t.name} <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          <label className="relative mt-3 block">
            <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-base-content/40" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tags…"
              aria-label="Search tags"
              className="input input-sm input-bordered h-10 w-full rounded-full pl-10"
            />
          </label>

          {groups.length === 0 ? (
            <p className="mt-3 text-xs text-base-content/50">No tags match "{query}".</p>
          ) : (
            groups.map((g, i) => {
              const count = g.tags.filter((t) => value.includes(t.slug)).length;
              return (
                <details
                  key={g.key}
                  // Searching opens every group; otherwise the first group and any with picks.
                  open={!!query || i === 0 || count > 0}
                  className="group mt-3 border-t border-base-300 pt-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold tracking-[0.12em] text-base-content/55 uppercase [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-2">
                      <span className="size-2 rounded-full" style={{ backgroundColor: g.color }} aria-hidden="true" />
                      {g.label}
                    </span>
                    <span className="flex items-center gap-2 font-semibold tracking-normal normal-case">
                      {count ? `${count} picked` : `${g.tags.length} tag${g.tags.length === 1 ? "" : "s"}`}
                      <FontAwesomeIcon icon={faChevronDown} className="text-[10px] transition-transform group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </summary>
                  <div className="mt-2.5 flex flex-wrap gap-2">{g.tags.map(chip)}</div>
                </details>
              );
            })
          )}
        </>
      )}

      <p className="mt-3 text-xs text-base-content/55">
        Pick up to {MAX_TAGS} tags that fit your post.{" "}
        {!asking && (
          <button type="button" onClick={() => setAsking({ name: query.trim(), sent: "", error: "" })} className="font-semibold underline">
            Missing a tag? Request it
          </button>
        )}
      </p>

      {asking && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const name = asking.name.trim();
            if (name.length < 2) return setAsking({ ...asking, error: "Use 2 to 30 characters." });
            try {
              await requestTag({ name });
              setAsking({ name: "", sent: name, error: "" });
            } catch (err) {
              setAsking({ ...asking, error: err?.response?.data?.message || "Couldn't send the request. Try again." });
            }
          }}
          className="mt-2 rounded-2xl bg-base-200 p-3"
        >
          {asking.sent ? (
            <p className="text-xs text-base-content/70">
              Sent! An admin will review <b>{asking.sent}</b>. Once it&apos;s added you can pick it here.
            </p>
          ) : (
            <div className="flex gap-2">
              <input
                autoFocus
                value={asking.name}
                maxLength={30}
                onChange={(e) => setAsking({ ...asking, name: e.target.value, error: "" })}
                placeholder="Tag name, e.g. Rust"
                aria-label="Tag to request"
                className="input input-sm input-bordered h-9 min-w-0 flex-1 rounded-full"
              />
              <button type="submit" className="btn btn-sm h-9 rounded-full border-0 text-white" style={{ backgroundColor: PINK }}>
                Send
              </button>
            </div>
          )}
          {asking.error && <p className="mt-2 text-xs text-error">{asking.error}</p>}
          <button type="button" onClick={() => setAsking(null)} className="mt-2 text-xs text-base-content/55 underline">
            Close
          </button>
        </form>
      )}
      <FieldError message={error} />
    </div>
  );
};

export default TagsInput;
