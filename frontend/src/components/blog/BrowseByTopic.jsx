import React from "react";
import { groupTags } from "./tagGroups.js";
import { SectionHeading } from "./blogUi.jsx";

const PER_GROUP = 5;

// Popular tags of each topic group (only tags with published posts).
// Clicking one filters the Blogs page by that tag.
const BrowseByTopic = ({ tags = [], activeTag, onPick }) => {
  const withPosts = tags.filter((t) => Number(t.publishedCount) > 0);
  const groups = groupTags(withPosts).map((g) => ({
    ...g,
    // Featured tags first, then the most-read topics.
    tags: [...g.tags]
      .sort((a, b) => !!b.featured - !!a.featured || Number(b.publishedCount) - Number(a.publishedCount))
      .slice(0, PER_GROUP),
  }));
  if (!groups.length) return null;

  return (
    <section className="mt-12" aria-labelledby="browse-topics">
      <SectionHeading label="Explore" title="Browse by topic" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((g) => (
          <div key={g.key} className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
            <h3 className="font-barlow flex items-center gap-2 text-xl font-bold text-base-content">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: g.color }} aria-hidden="true" />
              {g.label}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {g.tags.map((t) => {
                const active = activeTag === t.slug;
                return (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => onPick(active ? "" : t.slug)}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? "border-[#FF2DAA] bg-[#FF2DAA] text-white"
                        : "border-base-300 text-base-content/75 hover:border-[#FF2DAA] hover:text-[#C8157F] dark:hover:text-[#FF6CC4]"
                    }`}
                  >
                    {t.name} <span className="font-normal opacity-60">{t.publishedCount}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default BrowseByTopic;
