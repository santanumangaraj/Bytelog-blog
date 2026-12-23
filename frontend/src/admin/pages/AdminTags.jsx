import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen, faTrash, faPlus, faMagnifyingGlass, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminTabs from "../components/AdminTabs.jsx";
import { TAG_GROUPS, OTHER_GROUP } from "../../components/blog/tagGroups.js";
import AdminConfirmModal from "../components/AdminConfirmModal.jsx";
import { AdminCardSkeleton } from "../components/AdminLoadingState.jsx";
import { api, errorMessage, unwrap } from "../data/apiBridge.js";

// Starter set: covers the owner's tech posts and what public writers post about.
const SUGGESTIONS = {
  tech: ["JavaScript", "TypeScript", "Node.js", "Python", "CSS", "Databases", "DevOps", "Cloud", "APIs", "Security", "AI & ML", "Mobile", "Open Source", "Web Development"],
  learning: ["Tutorials", "Beginners", "Productivity", "Freelancing", "Startups", "Interviews"],
  life: ["Lifestyle", "Travel", "Food", "Health & Fitness", "Books", "Movies & TV", "Music", "Photography", "Sports", "Gaming"],
  ideas: ["Business", "Finance", "Education", "Science", "Opinion", "News"],
};

const inputCls =
  "h-11 w-full min-w-0 rounded-full border border-base-300 bg-base-200 px-4 text-[15px] text-base-content outline-none focus:border-[#55DDE0]";
const cyanBtn =
  "btn h-11 min-h-11 rounded-full border-0 bg-[#55DDE0] px-5 font-semibold text-[#0f172a] hover:bg-[#55DDE0]/85";

const groupOf = (t) => (TAG_GROUPS.some((g) => g.key === t.groupName) ? t.groupName : "other");

export default function AdminTags() {
  const [tags, setTags] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [sortByUse, setSortByUse] = useState(true);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [editing, setEditing] = useState(null); // { id, name }
  const [deleting, setDeleting] = useState(null); // tag
  const [moveTo, setMoveTo] = useState("");
  const [tab, setTab] = useState("all");
  const [newGroup, setNewGroup] = useState("tech");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api
      .getAdminTags()
      .then((res) => setTags(unwrap(res) ?? []))
      .catch((err) => setLoadError(errorMessage(err)));
  }, [version]);

  const reload = () => setVersion((v) => v + 1);
  const say = (type, text) => setNotice({ type, text });

  const existing = useMemo(() => new Set((tags ?? []).map((t) => t.name.toLowerCase())), [tags]);
  const missing = Object.entries(SUGGESTIONS).flatMap(([group, names]) =>
    names.filter((n) => !existing.has(n.toLowerCase())).map((name) => ({ name, group })),
  );
  const tabs = [
    { value: "all", label: "All", count: tags?.length ?? 0 },
    ...[...TAG_GROUPS, OTHER_GROUP]
      .map((g) => ({ value: g.key, label: g.label, count: (tags ?? []).filter((t) => groupOf(t) === g.key).length }))
      .filter((t) => t.value !== "other" || t.count),
  ];

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (tags ?? []).filter((t) => (!q || t.name.toLowerCase().includes(q)) && (tab === "all" || groupOf(t) === tab));
    return sortByUse ? [...list].sort((a, b) => Number(b.blogCount) - Number(a.blogCount) || a.name.localeCompare(b.name)) : list;
  }, [tags, query, sortByUse, tab]);

  const add = async (items) => {
    setBusy(true);
    try {
      const res = unwrap(await api.addAdminTags(items));
      const n = res?.created?.length ?? 0;
      say("ok", n ? `Added ${n} tag${n === 1 ? "" : "s"}.` : "Those tags already exist.");
      setNewName("");
      reload();
    } catch (err) {
      say("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveRename = async () => {
    setBusy(true);
    try {
      await api.updateAdminTag(editing.id, { name: editing.name });
      say("ok", "Tag renamed. Its link stays the same.");
      setEditing(null);
      reload();
    } catch (err) {
      say("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changeGroup = async (t, group) => {
    setBusy(true);
    try {
      await api.updateAdminTag(t.id, { group: group === "other" ? null : group });
      say("ok", `"${t.name}" moved to ${[...TAG_GROUPS, OTHER_GROUP].find((g) => g.key === group).label}.`);
      reload();
    } catch (err) {
      say("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      const res = unwrap(await api.deleteAdminTag(deleting.id, moveTo || undefined));
      say("ok", res?.movedTo ? `Deleted. ${res.postsAffected} post(s) moved to ${res.movedTo}.` : "Tag deleted.");
      setDeleting(null);
      setMoveTo("");
      reload();
    } catch (err) {
      say("error", errorMessage(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader label="Content" title="Tags" subtitle="Writers pick from this list. Each post can have up to 5 tags." />

      {notice.text && (
        <p
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm ${notice.type === "error" ? "bg-error/10 text-error" : "bg-[#55DDE0]/15 text-base-content"}`}
        >
          {notice.text}
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        {/* Tag list */}
        <section className="min-w-0 rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
          <div className="mb-4"><AdminTabs label="Tag groups" tabs={tabs} value={tab} onChange={setTab} /></div>
          <div className="mb-4 flex flex-wrap gap-3">
            <label className="relative min-w-[200px] flex-1">
              <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute top-1/2 left-4 -translate-y-1/2 text-base-content/40" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tags…" aria-label="Search tags" className={`${inputCls} pl-10`} />
            </label>
            <button type="button" onClick={() => setSortByUse((v) => !v)} className="btn h-11 min-h-11 rounded-full border-base-300 bg-transparent font-semibold">
              {sortByUse ? "Most used" : "A–Z"}
            </button>
          </div>

          {loadError ? (
            <p className="text-sm text-error">{loadError}</p>
          ) : !tags ? (
            <AdminCardSkeleton className="h-64" />
          ) : !shown.length ? (
            <p className="py-10 text-center text-sm text-base-content/55">{query ? "No tags match that search." : "No tags yet. Add some on the right."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead>
                  <tr className="border-b border-base-300 text-left text-xs tracking-[0.12em] text-base-content/50 uppercase">
                    <th className="px-3 py-2.5 font-semibold">Tag</th>
                    <th className="px-3 py-2.5 font-semibold">Group</th>
                    <th className="hidden px-3 py-2.5 font-semibold md:table-cell">Link</th>
                    <th className="px-3 py-2.5 font-semibold">Posts</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t) =>
                    editing?.id === t.id ? (
                      <tr key={t.id} className="border-b border-base-300 bg-[#55DDE0]/10 last:border-0">
                        <td className="px-3 py-2" colSpan={4}>
                          <input
                            autoFocus
                            value={editing.name}
                            maxLength={30}
                            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveRename();
                              if (e.key === "Escape") setEditing(null);
                            }}
                            aria-label={`New name for ${t.name}`}
                            className={`${inputCls} max-w-xs`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button type="button" disabled={busy || editing.name.trim().length < 2} onClick={saveRename} className={`${cyanBtn} h-9 min-h-9 px-4`}>Save</button>
                          <button type="button" onClick={() => setEditing(null)} className="btn btn-ghost ml-1 h-9 min-h-9 rounded-full px-4">Cancel</button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={t.id} className="border-b border-base-300 last:border-0">
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-full bg-[#FF2DAA]/10 px-3 py-1 text-sm font-semibold text-[#C8157F] dark:text-[#FF6CC4]">{t.name}</span>
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={groupOf(t)}
                            disabled={busy}
                            onChange={(e) => changeGroup(t, e.target.value)}
                            aria-label={`Group for ${t.name}`}
                            className="select select-sm select-bordered rounded-full"
                          >
                            {[...TAG_GROUPS, OTHER_GROUP].map((g) => (
                              <option key={g.key} value={g.key}>{g.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className="hidden px-3 py-3 font-mono text-[13px] text-base-content/55 md:table-cell">/blogs?tag={t.slug}</td>
                        <td className={`px-3 py-3 ${Number(t.blogCount) ? "font-semibold" : "text-base-content/45"}`}>{t.blogCount ?? 0}</td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <button type="button" onClick={() => setEditing({ id: t.id, name: t.name })} title="Rename" aria-label={`Rename ${t.name}`} className="btn btn-ghost btn-sm btn-square rounded-xl text-base-content/60">
                            <FontAwesomeIcon icon={faPen} />
                          </button>
                          <button type="button" onClick={() => setDeleting(t)} title="Delete" aria-label={`Delete ${t.name}`} className="btn btn-ghost btn-sm btn-square rounded-xl text-base-content/60 hover:bg-error/10 hover:text-error">
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[13px] text-base-content/50">Renaming keeps the link the same, so shared links and Google results don't break.</p>
        </section>

        {/* Add */}
        <section className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
          <h2 className="font-barlow text-2xl font-bold text-base-content">Add a tag</h2>
          <p className="mt-1 mb-4 text-sm text-base-content/60">Short and general works best: "Node.js", not "Node.js tips for beginners".</p>
          <form
            className="grid grid-cols-[1fr_auto] gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim().length >= 2) add([{ name: newName.trim(), group: newGroup === "other" ? null : newGroup }]);
            }}
          >
            <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} placeholder="e.g. Node.js" aria-label="New tag name" className={`${inputCls} col-span-2`} />
            <select value={newGroup} onChange={(e) => setNewGroup(e.target.value)} aria-label="Group for the new tag" className="select select-bordered h-11 min-h-11 w-full rounded-full">
              {[...TAG_GROUPS, OTHER_GROUP].map((g) => (
                <option key={g.key} value={g.key}>{g.label}</option>
              ))}
            </select>
            <button type="submit" disabled={busy || newName.trim().length < 2} className={cyanBtn}>
              <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Add
            </button>
          </form>

          {tags && missing.length > 0 && (
            <>
              <p className="mt-5 text-sm text-base-content/60">
                <b className="text-base-content">Starter set:</b> covers your own posts and what the public writes about.
              </p>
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
                          onClick={() => add([{ name: n, group: g.key }])}
                          className="rounded-full border border-dashed border-base-300 px-3 py-1.5 text-sm text-base-content/80 transition-colors hover:border-[#FF2DAA] hover:text-[#C8157F] dark:hover:text-[#FF6CC4]"
                        >
                          + {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              <button type="button" disabled={busy} onClick={() => add(missing)} className="btn mt-5 h-11 min-h-11 w-full rounded-full border-base-300 bg-transparent font-semibold">
                Add all {missing.length} suggestions
              </button>
            </>
          )}
        </section>
      </div>

      <AdminConfirmModal
        open={!!deleting}
        title={`Delete "${deleting?.name ?? ""}"?`}
        description={
          Number(deleting?.blogCount)
            ? `${deleting.blogCount} post(s) use this tag. The posts stay; only the tag comes off them.`
            : "No posts use this tag."
        }
        confirmLabel="Delete tag"
        loading={busy}
        icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleting(null);
          setMoveTo("");
        }}
      >
        {Number(deleting?.blogCount) > 0 && (
          <label className="block">
            <span className="text-base-content/70">Move those posts to another tag first (optional):</span>
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="select select-bordered mt-2 w-full rounded-full">
              <option value="">Don't move, just remove</option>
              {(tags ?? [])
                .filter((t) => t.id !== deleting.id)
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
