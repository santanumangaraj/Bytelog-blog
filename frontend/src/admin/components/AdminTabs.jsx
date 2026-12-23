/* Filter tabs with counts ("All 9 · In review 1 · Published 7"), pink underline
   on the active one like the blog's menu. tabs: [{ value, label, count }] */
const AdminTabs = ({ tabs, value, onChange, label = "Filter" }) => (
  <div role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-base-300">
    {tabs.map((t) => {
      const active = t.value === value;
      return (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(t.value)}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 text-[15px] whitespace-nowrap transition-colors ${
            active
              ? "border-[#FF2DAA] font-semibold text-[#C8157F] dark:text-[#FF6CC4]"
              : "border-transparent text-base-content/60 hover:text-base-content"
          }`}
        >
          {t.label}
          {t.count != null && (
            <span className={`rounded-full px-2 text-xs font-semibold ${active ? "bg-[#FF2DAA]/12" : "bg-base-300"}`}>
              {t.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export default AdminTabs;
