import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowTrendUp, faArrowTrendDown } from "@fortawesome/free-solid-svg-icons";

// `highlight` paints the number pink (used for "In review").
const AdminStatCard = ({ icon, label, value, change, hint, accent = "#55DDE0", highlight = false, loading }) => {
  if (loading) {
    return (
      <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton mt-3 h-9 w-16" />
        <div className="skeleton mt-3 h-3 w-32" />
      </div>
    );
  }

  const positive = Number(change) >= 0;
  const tone = highlight ? "text-[#C8157F] dark:text-[#FF6CC4]" : "text-base-content";

  return (
    <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className={`text-xs font-semibold tracking-[0.12em] uppercase ${highlight ? tone : "text-base-content/60"}`}>
          {label}
        </p>
        {icon && (
          <span
            className="grid size-8 shrink-0 place-items-center rounded-xl text-xs"
            style={{ backgroundColor: `${accent}22`, color: accent }}
          >
            <FontAwesomeIcon icon={icon} />
          </span>
        )}
      </div>
      <p className={`font-barlow mt-1 text-[42px] leading-none font-bold ${tone}`}>
        {typeof value === "number" ? value.toLocaleString("en-US") : value}
      </p>
      <div className="mt-2 flex items-center gap-2 text-xs text-base-content/55">
        {change != null && (
          <span className={`inline-flex items-center gap-1 font-semibold ${positive ? "text-success" : "text-error"}`}>
            <FontAwesomeIcon icon={positive ? faArrowTrendUp : faArrowTrendDown} className="text-[10px]" />
            {positive ? "+" : ""}
            {change}%
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
};

export default AdminStatCard;
