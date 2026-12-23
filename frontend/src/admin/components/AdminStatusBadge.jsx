/**
 * AdminStatusBadge — status/role pill used across the admin tables.
 *   blogs:   published | pending ("In review") | draft | archived
 *   users:   active | suspended | trusted | unverified
 *   roles:   ADMIN | READER
 *   reports: pending (open) | resolved | dismissed
 * `label` overrides the text (Reports shows a pending report as "Open").
 * Unknown values get a neutral pill instead of disappearing.
 */
const OK = "bg-success/15 text-success";
const INFO = "bg-info/15 text-info";
const WARN = "bg-warning/20 text-warning-content dark:text-warning";
const MUTED = "bg-base-300 text-base-content/70";
const BAD = "bg-error/15 text-error";
const PINK = "bg-[#FF2DAA]/12 text-[#C8157F] dark:text-[#FF6CC4]";
const CYAN = "bg-[#55DDE0]/20 text-[#0B6467] dark:text-[#7FE7EA]";

const TONE = {
  published: OK,
  active: OK,
  resolved: OK,
  pending: INFO,
  trusted: CYAN,
  admin: PINK,
  draft: WARN,
  unverified: WARN,
  archived: MUTED,
  dismissed: MUTED,
  reader: MUTED,
  suspended: BAD,
};

const LABEL = { pending: "In review" };

const AdminStatusBadge = ({ status, label, className = "" }) => {
  const normalized = String(status ?? "").toLowerCase();
  if (!normalized) return null;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap uppercase ${
        TONE[normalized] ?? MUTED
      } ${className}`}
    >
      {label ?? LABEL[normalized] ?? status}
    </span>
  );
};

export default AdminStatusBadge;
