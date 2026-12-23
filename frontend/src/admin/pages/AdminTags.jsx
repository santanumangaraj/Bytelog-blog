import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTrash,
  faPlus,
  faMagnifyingGlass,
  faTriangleExclamation,
  faStar,
  faChevronDown,
  faXmark,
  faInbox,
  faSquareCheck,
  faGripVertical,
} from "@fortawesome/free-solid-svg-icons";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminConfirmModal from "../components/AdminConfirmModal.jsx";
import { AdminCardSkeleton } from "../components/AdminLoadingState.jsx";
import { TAG_GROUPS, OTHER_GROUP } from "../../components/blog/tagGroups.js";
import { api, errorMessage, unwrap } from "../data/apiBridge.js";

// Starter set: covers the owner's tech posts and what public writers post about.
const SUGGESTIONS = {
  tech: ["JavaScript", "TypeScript", "Node.js", "Python", "CSS", "Databases", "DevOps", "Cloud", "APIs", "Security", "AI & ML", "Mobile", "Open Source", "Web Development"],
  learning: ["Tutorials", "Beginners", "Productivity", "Freelancing", "Startups", "Interviews"],
  life: ["Lifestyle", "Travel", "Food", "Health & Fitness", "Books", "Movies & TV", "Music", "Photography", "Sports", "Gaming"],
  ideas: ["Business", "Finance", "Education", "Science", "Opinion", "News"],
};
const MAX_FEATURED = 6;
const ALL_GROUPS = [...TAG_GROUPS, OTHER_GROUP];

const inputCls =
  "h-11 w-full min-w-0 rounded-full border border-base-300 bg-base-200 px-4 text-[15px] text-base-content outline-none focus:border-[#55DDE0]";
const cyanBtn =
  "btn h-11 min-h-11 rounded-full border-0 bg-[#55DDE0] px-5 font-semibold text-[#0f172a] hover:bg-[#55DDE0]/85";
const smallBtn = "btn btn-sm h-9 min-h-9 rounded-full px-4 font-semibold";
const card = "rounded-2xl border border-base-300 bg-base-100 shadow-sm";

const groupOf = (t) => (TAG_GROUPS.some((g) => g.key === t.groupName) ? t.groupName : "other");
const groupLabel = (key) => ALL_GROUPS.find((g) => g.key === key)?.label ?? "Other";
const toGroupValue = (key) => (key === "other" ? null : key);
const count = (t) => Number(t.blogCount) || 0;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const byUse = (a, b) => b.featured - a.featured || count(b) - count(a) || a.name.localeCompare(b.name);

// Drop target props: highlights while a tag is dragged over it.
const dropZone = (key, overKey, setOverKey, onDropTag) => ({
  onDragOver: (e) => {
    e.preventDefault();
    if (overKey !== key) setOverKey(key);
  },
  onDragLeave: (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOverKey(null);
  },
  onDrop: (e) => {
    e.preventDefault();
    setOverKey(null);
    const id = Number(e.dataTransfer.getData("text/plain"));
    if (id) onDropTag(id);
  },
});

export default function AdminTags() {
  const [tags, setTags] = useState(null);
  const [requests, setRequests] = useState([]);
  const [requestGroups, setRequestGroups] = useState({}); // requestId -> group key
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(() => new Set(["tech"]));
  const [active, setActive] = useState(null); // { id, name } being edited
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [overKey, setOverKey] = useState(null);
  const [drafts, setDrafts] = useState({}); // group key -> "add tags" text
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "", undo: null });
  const [deleting, setDeleting] = useState(null); // [tag, ...]
  const [moveTo, setMoveTo] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api
      .getAdminTags()
      .then((res) => setTags(unwrap(res) ?? []))
      .catch((err) => setLoadError(errorMessage(err)));
    api
      .getAdminTagRequests()
      .then((res) => setRequests(unwrap(res) ?? []))
      .catch(() => setRequests([]));
  }, [version]);

  const reload = () => setVersion((v) => v + 1);
  const say = (type, text, undo = null) => setNotice({ type, text, undo });
  const byId = (id) => tags?.find((t) => t.id === id);

  const existing = useMemo(() => new Set((tags ?? []).map((t) => t.name.toLowerCase())), [tags]);
  const featured = useMemo(() => (tags ?? []).filter((t) => t.featured), [tags]);
  const q = query.trim().toLowerCase();
  const folders = ALL_GROUPS.map((g) => {
    const all = (tags ?? []).filter((t) => groupOf(t) === g.key).sort(byUse);
    return { ...g, all, tags: all.filter((t) => !q || t.name.toLowerCase().includes(q)) };
  }).filter((g) => g.key !== "other" || g.all.length);
  const missing = Object.entries(SUGGESTIONS).flatMap(([group, names]) =>
    names.filter((n) => !existing.has(n.toLowerCase())).map((name) => ({ name, group })),
  );

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      say("error", errorMessage(err));
      reload();
    } finally {
      setBusy(false);
    }
  };

  // Shows the change at once, then saves it.
  const patchTag = (tag, changes, message, undo) =>
    run(async () => {
      const local = { ...changes };
      if ("group" in local) {
        local.groupName = local.group;
        delete local.group;
      }
      setTags((list) => list.map((t) => (t.id === tag.id ? { ...t, ...local } : t)));
      await api.updateAdminTag(tag.id, changes);
      say("ok", message, undo);
    });

  const moveTag = (tag, key) => {
    const from = groupOf(tag);
    if (from === key) return;
    setOpen((s) => new Set(s).add(key));
    patchTag(tag, { group: toGroupValue(key) }, `Moved "${tag.name}" to ${groupLabel(key)}.`, () =>
      patchTag(tag, { group: toGroupValue(from) }, `"${tag.name}" is back in ${groupLabel(from)}.`),
    );
  };

  const setFeatured = (tag, on) => {
    if (!!tag.featured === on) return;
    if (on && featured.length >= MAX_FEATURED) {
      say("error", `You can feature up to ${MAX_FEATURED} tags. Unfeature one first.`);
      return;
    }
    patchTag(tag, { featured: on }, on ? `"${tag.name}" is featured. Writers see it first.` : `"${tag.name}" is no longer featured.`);
  };

  const addTags = (items) =>
    run(async () => {
      const res = unwrap(await api.addAdminTags(items));
      const n = res?.created?.length ?? 0;
      say("ok", n ? `Added ${n} tag${n === 1 ? "" : "s"}.` : "Those tags already exist.");
      reload();
    });

  const addToGroup = (key) => {
    const names = (drafts[key] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 30);
    if (!names.length) return say("error", "Tag names need 2 to 30 characters.");
    setDrafts((d) => ({ ...d, [key]: "" }));
    addTags(names.map((name) => ({ name, group: toGroupValue(key) })));
  };

  const saveName = () => {
    const tag = byId(active.id);
    const name = active.name.trim();
    setActive(null);
    if (!tag || name.length < 2 || name === tag.name) return;
    patchTag(tag, { name }, "Tag renamed. Its link stays the same.");
  };

  const requestGroup = (r) => requestGroups[r.id] ?? (TAG_GROUPS.some((g) => g.key === r.groupName) ? r.groupName : "other");

  const review = (r, action) =>
    run(async () => {
      const key = requestGroup(r);
      await api.reviewTagRequest(r.id, action, action === "approve" ? toGroupValue(key) : undefined);
      say("ok", action === "approve" ? `Added "${r.name}" to ${groupLabel(key)}.` : `Rejected "${r.name}".`);
      window.dispatchEvent(new Event("admin:settings-saved")); // refreshes the sidebar badge
      reload();
    });

  const toggleIn = (setter, value) =>
    setter((s) => {
      const next = new Set(s);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });

  const bulk = (fn, message) =>
    run(async () => {
      for (const id of selected) {
        const t = byId(id);
        if (t) await fn(t);
      }
      say("ok", message);
      setSelected(new Set());
      reload();
    });

  const bulkFeature = () => {
    const toAdd = [...selected].filter((id) => !byId(id)?.featured);
    if (featured.length + toAdd.length > MAX_FEATURED) return say("error", `You can feature up to ${MAX_FEATURED} tags.`);
    bulk((t) => (t.featured ? null : api.updateAdminTag(t.id, { featured: true })), `Featured ${toAdd.length} tag(s).`);
  };

  const confirmDelete = () =>
    run(async () => {
      if (deleting.length === 1) {
        const res = unwrap(await api.deleteAdminTag(deleting[0].id, moveTo || undefined));
        say("ok", res?.movedTo ? `Deleted. ${res.postsAffected} post(s) moved to ${res.movedTo}.` : "Tag deleted.");
      } else {
        for (const t of deleting) await api.deleteAdminTag(t.id);
        say("ok", `Deleted ${deleting.length} tags.`);
        setSelected(new Set());
      }
      setDeleting(null);
      setMoveTo("");
      setActive(null);
      reload();
    });

  const chipFor = (t) => {
    const isSel = selected.has(t.id);
    const isActive = active?.id === t.id;
    return (
      <button
        key={t.id}
        type="button"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", String(t.id));
          e.dataTransfer.effectAllowed = "move";
        }}
        onClick={() => (selecting ? toggleIn(setSelected, t.id) : setActive(isActive ? null : { id: t.id, name: t.name }))}
        aria-pressed={selecting ? isSel : isActive}
        title={selecting ? "Select" : "Click to edit, drag to move"}
        className={`inline-flex cursor-grab items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors active:cursor-grabbing ${
          isSel || isActive
            ? "border-[#FF2DAA] bg-[#FF2DAA]/10 text-[#C8157F] dark:text-[#FF6CC4]"
            : count(t)
              ? "border-base-300 bg-base-200 text-base-content hover:border-base-content/30"
              : "border-dashed border-base-300 text-base-content/55 hover:text-base-content"
        }`}
      >
        {selecting && <span className={`size-4 rounded border-2 ${isSel ? "border-[#FF2DAA] bg-[#FF2DAA]" : "border-base-300"}`} aria-hidden="true" />}
        {t.featured && <FontAwesomeIcon icon={faStar} className="text-[11px] text-amber-400" aria-label="Featured" />}
        {t.name}
        {count(t) > 0 && <span className="text-xs font-normal text-base-content/50">{count(t)}</span>}
      </button>
    );
  };

  const activeTag = active && byId(active.id);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        label="Content"
        title="Tags"
        subtitle="Writers pick from this list, up to 5 per post. Drag a tag onto another folder to move it."
      />

      {notice.text && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${notice.type === "error" ? "bg-error/10 text-error" : "bg-[#55DDE0]/15 text-base-content"}`}
        >
          <span className="flex-1">{notice.text}</span>
          {notice.undo && (
            <button type="button" onClick={() => notice.undo()} className="font-semibold underline">
              Undo
            </button>
          )}
          <button type="button" onClick={() => say("", "")} aria-label="Dismiss" className="text-base-content/50">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_320px]">
        {/* Folders */}
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap gap-3">
            <label className="relative min-w-[200px] flex-1">
              <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute top-1/2 left-4 -translate-y-1/2 text-base-content/40" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tags…" aria-label="Search tags" className={`${inputCls} pl-10`} />
            </label>
            <button
              type="button"
              onClick={() => {
                setSelecting((v) => !v);
                setSelected(new Set());
                setActive(null);
              }}
              className={`btn h-11 min-h-11 rounded-full font-semibold ${selecting ? "border-[#FF2DAA] bg-[#FF2DAA]/10 text-[#C8157F] dark:text-[#FF6CC4]" : "border-base-300 bg-transparent"}`}
            >
              <FontAwesomeIcon icon={faSquareCheck} aria-hidden="true" /> {selecting ? "Done" : "Select"}
            </button>
          </div>

          {selecting && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-base-content px-4 py-3 text-sm text-base-100">
              <b className="mr-auto">{selected.size ? `${selected.size} selected` : "Tap tags to select them"}</b>
              <select
                disabled={!selected.size || busy}
                value=""
                onChange={(e) => {
                  const key = e.target.value;
                  bulk((t) => api.updateAdminTag(t.id, { group: toGroupValue(key) }), `Moved ${selected.size} tag(s) to ${groupLabel(key)}.`);
                }}
                aria-label="Move selected tags to group"
                className="select select-sm h-9 min-h-9 rounded-full border-base-100/30 bg-transparent text-base-100"
              >
                <option value="" disabled>
                  Move to…
                </option>
                {ALL_GROUPS.map((g) => (
                  <option key={g.key} value={g.key} className="text-base-content">
                    {g.label}
                  </option>
                ))}
              </select>
              <button type="button" disabled={!selected.size || busy} onClick={bulkFeature} className={`${smallBtn} border-base-100/30 bg-transparent text-base-100`}>
                <FontAwesomeIcon icon={faStar} aria-hidden="true" /> Feature
              </button>
              <button
                type="button"
                disabled={!selected.size || busy}
                onClick={() => setDeleting([...selected].map(byId).filter(Boolean))}
                className={`${smallBtn} border-0 bg-error text-white`}
              >
                <FontAwesomeIcon icon={faTrash} aria-hidden="true" /> Delete
              </button>
            </div>
          )}

          {loadError ? (
            <p className="text-sm text-error">{loadError}</p>
          ) : !tags ? (
            <AdminCardSkeleton className="h-96" />
          ) : (
            <div className={`${card} overflow-hidden`}>
              {folders.map((g) => {
                const isOpen = !!q || open.has(g.key);
                const posts = g.all.reduce((s, t) => s + count(t), 0);
                return (
                  <div
                    key={g.key}
                    {...dropZone(g.key, overKey, setOverKey, (id) => byId(id) && moveTag(byId(id), g.key))}
                    className={`border-t border-base-300 first:border-t-0 ${overKey === g.key ? "bg-[#FF2DAA]/10" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleIn(setOpen, g.key)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center gap-3 px-5 py-4 text-left"
                    >
                      <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: g.color }} aria-hidden="true" />
                      <span className="text-[17px] font-semibold text-base-content">{g.label}</span>
                      <span className="text-sm text-base-content/55">
                        {plural(g.all.length, "tag")} · {plural(posts, "post")}
                      </span>
                      {!isOpen && (
                        <span className="ml-auto hidden gap-1.5 overflow-hidden md:flex">
                          {g.all.slice(0, 3).map((t) => (
                            <span key={t.id} className="rounded-full border border-base-300 px-2.5 py-0.5 text-xs text-base-content/70">
                              {t.name}
                            </span>
                          ))}
                        </span>
                      )}
                      <FontAwesomeIcon
                        icon={faChevronDown}
                        className={`text-base-content/50 transition-transform ${isOpen ? "ml-auto rotate-180" : "ml-auto md:ml-2"}`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 sm:pl-11">
                        {g.tags.length ? (
                          <div className="flex flex-wrap gap-2">{g.tags.map(chipFor)}</div>
                        ) : (
                          <p className="rounded-xl border border-dashed border-base-300 p-3 text-center text-sm text-base-content/50">
                            {q ? "No tags match." : "No tags yet. Drop one here or add below."}
                          </p>
                        )}

                        {activeTag && groupOf(activeTag) === g.key && !selecting && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-base-200 p-3">
                            <input
                              autoFocus
                              value={active.name}
                              maxLength={30}
                              onChange={(e) => setActive({ ...active, name: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveName();
                                if (e.key === "Escape") setActive(null);
                              }}
                              aria-label={`Name of ${activeTag.name}`}
                              className={`${inputCls} h-9 max-w-[200px] bg-base-100`}
                            />
                            <button type="button" disabled={busy} onClick={saveName} className={`${smallBtn} border-0 bg-[#55DDE0] text-[#0f172a]`}>
                              Save
                            </button>
                            <select
                              value={groupOf(activeTag)}
                              disabled={busy}
                              onChange={(e) => moveTag(activeTag, e.target.value)}
                              aria-label={`Group for ${activeTag.name}`}
                              className="select select-sm select-bordered h-9 min-h-9 rounded-full"
                            >
                              {ALL_GROUPS.map((x) => (
                                <option key={x.key} value={x.key}>
                                  {x.label}
                                </option>
                              ))}
                            </select>
                            <button type="button" disabled={busy} onClick={() => setFeatured(activeTag, !activeTag.featured)} className={`${smallBtn} border-base-300 bg-transparent`}>
                              <FontAwesomeIcon icon={faStar} className={activeTag.featured ? "text-amber-400" : "text-base-content/40"} aria-hidden="true" />
                              {activeTag.featured ? "Unfeature" : "Feature"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting([activeTag])}
                              aria-label={`Delete ${activeTag.name}`}
                              title="Delete"
                              className="btn btn-ghost btn-sm h-9 min-h-9 rounded-full text-error hover:bg-error/10"
                            >
                              <FontAwesomeIcon icon={faTrash} />
                            </button>
                            <span className="text-xs text-base-content/50">
                              {plural(count(activeTag), "post")} · /tags/{activeTag.slug}
                            </span>
                          </div>
                        )}

                        <form
                          className="mt-3 flex gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            addToGroup(g.key);
                          }}
                        >
                          <input
                            value={drafts[g.key] ?? ""}
                            onChange={(e) => setDrafts((d) => ({ ...d, [g.key]: e.target.value }))}
                            placeholder={`Add tags to ${g.label} (comma separated)`}
                            aria-label={`Add tags to ${g.label}`}
                            className={`${inputCls} h-9 border-dashed bg-transparent`}
                          />
                          <button type="submit" disabled={busy || !(drafts[g.key] ?? "").trim()} className={`${smallBtn} border-0 bg-[#55DDE0] text-[#0f172a]`}>
                            <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Add
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-[13px] text-base-content/50">
            <FontAwesomeIcon icon={faGripVertical} aria-hidden="true" /> Drag tags between folders, onto Featured or onto the bin. On a phone, tap a tag
            instead. Renaming keeps its link, so shared links don&apos;t break.
          </p>
        </section>

        {/* Side rail */}
        <aside className="flex flex-col gap-4 xl:sticky xl:top-6">
          <section className={`${card} p-4`}>
            <h2 className="mb-2 flex items-center gap-2 font-barlow text-2xl font-bold text-base-content">
              <FontAwesomeIcon icon={faInbox} className="text-lg text-[#C8157F] dark:text-[#FF6CC4]" aria-hidden="true" />
              Requests
              {requests.length > 0 && <span className="ml-auto rounded-full bg-[#FF2DAA] px-2 py-0.5 font-sans text-xs text-white">{requests.length}</span>}
            </h2>
            {!requests.length ? (
              <p className="text-sm text-base-content/55">No requests. Writers can ask for a missing tag from the post editor.</p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="border-t border-base-300 py-3 first-of-type:border-t-0">
                  <span className="inline-flex rounded-full bg-[#FF2DAA]/10 px-3 py-1 text-sm font-semibold text-[#C8157F] dark:text-[#FF6CC4]">{r.name}</span>
                  <p className="mt-1 text-xs text-base-content/55">
                    {r.requester?.fullName || r.requester?.username || "A writer"} · {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <select
                      value={requestGroup(r)}
                      onChange={(e) => setRequestGroups((m) => ({ ...m, [r.id]: e.target.value }))}
                      aria-label={`Group for ${r.name}`}
                      className="select select-sm select-bordered col-span-2 h-9 min-h-9 w-full rounded-full"
                    >
                      {ALL_GROUPS.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                    <button type="button" disabled={busy} onClick={() => review(r, "reject")} className={`${smallBtn} border-base-300 bg-transparent`}>
                      Reject
                    </button>
                    <button type="button" disabled={busy} onClick={() => review(r, "approve")} className={`${smallBtn} border-0 bg-[#55DDE0] text-[#0f172a]`}>
                      Approve
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          <section
            {...dropZone("featured", overKey, setOverKey, (id) => byId(id) && setFeatured(byId(id), true))}
            className={`${card} p-4 ${overKey === "featured" ? "outline-2 outline-offset-2 outline-dashed outline-[#FF2DAA]" : ""}`}
          >
            <h2 className="mb-1 flex items-center gap-2 font-barlow text-2xl font-bold text-base-content">
              <FontAwesomeIcon icon={faStar} className="text-lg text-amber-400" aria-hidden="true" />
              Featured
              <span className="ml-auto font-sans text-xs font-semibold text-base-content/50">
                {featured.length}/{MAX_FEATURED}
              </span>
            </h2>
            <p className="mb-3 text-xs text-base-content/55">Shown first to writers and in Browse by topic.</p>
            <div className="flex flex-col gap-2">
              {featured.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(t.id))}
                  className="flex h-10 cursor-grab items-center gap-2 rounded-xl border border-base-300 bg-base-200 px-3 text-sm font-semibold"
                >
                  <FontAwesomeIcon icon={faGripVertical} className="text-base-content/35" aria-hidden="true" />
                  {t.name}
                  <button type="button" onClick={() => setFeatured(t, false)} aria-label={`Unfeature ${t.name}`} className="ml-auto text-base-content/45 hover:text-base-content">
                    <FontAwesomeIcon icon={faXmark} />
                  </button>
                </div>
              ))}
              {Array.from({ length: Math.max(0, MAX_FEATURED - featured.length) }, (_, i) => (
                <div key={i} className="grid h-10 place-items-center rounded-xl border border-dashed border-base-300 text-xs text-base-content/45">
                  Drag a tag here
                </div>
              ))}
            </div>
          </section>

          <div
            {...dropZone("bin", overKey, setOverKey, (id) => byId(id) && setDeleting([byId(id)]))}
            className={`hidden rounded-2xl border-2 border-dashed p-4 text-center text-sm font-semibold transition-colors md:block ${
              overKey === "bin" ? "border-error bg-error/10 text-error" : "border-error/40 text-error/80"
            }`}
          >
            <FontAwesomeIcon icon={faTrash} aria-hidden="true" /> Drop a tag here to delete
          </div>

          {tags && missing.length > 0 && (
            <details className={`${card} p-4`}>
              <summary className="cursor-pointer text-sm font-semibold text-base-content">Starter set ({missing.length} ideas)</summary>
              {TAG_GROUPS.map((g) => {
                const left = (SUGGESTIONS[g.key] ?? []).filter((n) => !existing.has(n.toLowerCase()));
                if (!left.length) return null;
                return (
                  <div key={g.key}>
                    <p className="mt-4 mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-base-content/50 uppercase">
                      <span className="size-2 rounded-full" style={{ backgroundColor: g.color }} aria-hidden="true" />
                      {g.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {left.map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={busy}
                          onClick={() => addTags([{ name: n, group: g.key }])}
                          className="rounded-full border border-dashed border-base-300 px-3 py-1.5 text-sm text-base-content/80 hover:border-[#FF2DAA]"
                        >
                          + {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              <button type="button" disabled={busy} onClick={() => addTags(missing)} className={`${cyanBtn} mt-4 w-full`}>
                Add all {missing.length}
              </button>
            </details>
          )}
        </aside>
      </div>

      <AdminConfirmModal
        open={!!deleting}
        title={deleting?.length > 1 ? `Delete ${deleting.length} tags?` : `Delete "${deleting?.[0]?.name ?? ""}"?`}
        description={
          deleting?.length > 1
            ? "The posts stay; only these tags come off them."
            : count(deleting?.[0] ?? {})
              ? `${count(deleting[0])} post(s) use this tag. The posts stay; only the tag comes off them.`
              : "No posts use this tag."
        }
        confirmLabel="Delete"
        loading={busy}
        icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleting(null);
          setMoveTo("");
        }}
      >
        {deleting?.length === 1 && count(deleting[0]) > 0 && (
          <label className="block">
            <span className="text-base-content/70">Move those posts to another tag first (optional):</span>
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="select select-bordered mt-2 w-full rounded-full">
              <option value="">Don&apos;t move, just remove</option>
              {(tags ?? [])
                .filter((t) => t.id !== deleting[0].id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    Move to {t.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </AdminConfirmModal>
    </div>
  );
}
