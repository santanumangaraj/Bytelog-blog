import React from "react";

// `label` is the small pink line above the title, like the blog's section headings.
const AdminPageHeader = ({ label, title, subtitle, actions }) => (
  <header className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      {label && (
        <p className="mb-1.5 text-xs font-semibold tracking-[0.2em] text-[#C8157F] uppercase dark:text-[#FF6CC4]">
          {label}
        </p>
      )}
      <h1 className="font-barlow text-3xl leading-none font-bold text-base-content sm:text-[44px]">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-base-content/60">{subtitle}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export default AdminPageHeader;
