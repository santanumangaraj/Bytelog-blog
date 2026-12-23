import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faGaugeHigh,
  faFileLines,
  faUsers,
  faFlag,
  faTags,
  faGear,
  faPen,
  faTriangleExclamation,
  faAnglesLeft,
  faAnglesRight,
  faArrowRightFromBracket,
} from "@fortawesome/free-solid-svg-icons";
import { useAdminAuth } from "../auth/useAdminAuth";
import { api, unwrap } from "../data/apiBridge.js";
import { getPublicSettings } from "../../routes/api.js";
import { CYAN, PINK } from "../../components/blog/blogUi.jsx";
import { initialsOf } from "../../components/profile/ProfileHeader.jsx";

const SECTIONS = [
  { items: [{ to: "/admin/dashboard", label: "Dashboard", icon: faGaugeHigh }] },
  {
    title: "Content",
    items: [
      { to: "/admin/blogs", label: "Blogs", icon: faFileLines, badge: "pending" },
      { to: "/admin/tags", label: "Tags", icon: faTags, badge: "tagRequests" },
      { to: "/admin/reports", label: "Reports", icon: faFlag, badge: "reports" },
    ],
  },
  { title: "People", items: [{ to: "/admin/users", label: "Users", icon: faUsers }] },
  { title: "Site", items: [{ to: "/admin/settings", label: "Settings", icon: faGear }] },
];

const BADGE_STYLE = { pending: PINK, reports: "#EF4444", tagRequests: PINK };
const BADGE_LABEL = { pending: "waiting for review", reports: "open reports", tagRequests: "tag requests" };

// Posts in review, open reports, tag requests and maintenance mode, refreshed on every page change.
const useSidebarStatus = () => {
  const { pathname } = useLocation();
  const [status, setStatus] = useState({ pending: 0, reports: 0, tagRequests: 0, maintenance: false });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    window.addEventListener("admin:settings-saved", refresh);
    return () => window.removeEventListener("admin:settings-saved", refresh);
  }, []);
  useEffect(() => {
    Promise.allSettled([
      api.getAdminBlogs({ status: "pending", limit: 1 }),
      api.getAdminReports({ status: "pending", limit: 1 }),
      getPublicSettings(),
      api.getAdminTagRequests(),
    ]).then(([blogs, reports, site, tagRequests]) =>
      setStatus((prev) => ({
        pending: blogs.status === "fulfilled" ? unwrap(blogs.value)?.stats?.pending ?? 0 : prev.pending,
        reports: reports.status === "fulfilled" ? unwrap(reports.value)?.counts?.pending ?? 0 : prev.reports,
        tagRequests: tagRequests.status === "fulfilled" ? (unwrap(tagRequests.value) ?? []).length : prev.tagRequests,
        maintenance: site.status === "fulfilled" ? !!site.value.data?.data?.maintenanceMode : prev.maintenance,
      })),
    );
  }, [pathname, tick]);
  return status;
};

function SidebarBody({ collapsed = false, onToggleCollapse, onNavigate }) {
  const navigate = useNavigate();
  const { user, logout } = useAdminAuth();
  const status = useSidebarStatus();
  const name = user?.fullName ?? "Admin";

  const handleLogout = async () => {
    await logout?.();
    navigate("/login", { replace: true });
  };

  const avatar = (
    <span className="relative shrink-0">
      {user?.avatarImageUrl ? (
        <img src={user.avatarImageUrl} alt="" className="size-9 rounded-full object-cover" />
      ) : (
        <span
          className="grid size-9 place-items-center rounded-full text-xs font-bold text-white"
          style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${PINK})` }}
        >
          {initialsOf(name, user?.email)}
        </span>
      )}
      {collapsed && status.maintenance && (
        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-base-100 bg-amber-400" title="Site is in maintenance" />
      )}
    </span>
  );

  // Fills the screen height; the page scrolls, the sidebar never does.
  return (
    <div className={`flex h-screen flex-col border-r border-base-300 bg-base-100 py-5 ${collapsed ? "items-center px-2" : "px-3"}`}>
      <NavLink to="/admin/dashboard" onClick={onNavigate} className={`flex flex-col gap-1 ${collapsed ? "" : "px-2"}`}>
        {collapsed ? (
          <img src="/WebLogo.webp" alt="ByteLog" className="size-10" />
        ) : (
          <>
            <img src="/ByteLog.webp" alt="ByteLog" className="h-11 w-fit" />
            <span className="pl-1 text-[11px] font-semibold tracking-[0.2em] text-base-content/50 uppercase">Admin panel</span>
          </>
        )}
      </NavLink>

      <Link
        to="/admin/write"
        onClick={onNavigate}
        title="Write a post"
        aria-label="Write a post"
        className={`mt-5 [@media(max-height:820px)]:mt-3 flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#55DDE0] to-[#FF2DAA] font-semibold text-white transition-opacity hover:opacity-90 ${
          collapsed ? "size-11" : "mx-1 min-h-11 [@media(max-height:820px)]:min-h-10"
        }`}
      >
        <FontAwesomeIcon icon={faPen} aria-hidden="true" />
        {!collapsed && "Write a post"}
      </Link>

      {/* ponytail: on very short screens only this list scrolls; name, warning and collapse stay pinned */}
      <nav aria-label="Admin" className="mt-5 [@media(max-height:820px)]:mt-3 flex min-h-0 w-full flex-1 flex-col gap-1 overflow-y-auto">
        {SECTIONS.map((section) => (
          <div key={section.title ?? "main"} className="flex flex-col gap-1">
            {section.title &&
              (collapsed ? (
                <hr className="mx-3 my-2 border-base-300 [@media(max-height:820px)]:my-1" />
              ) : (
                <p className="mt-3 mb-0.5 px-3 [@media(max-height:820px)]:mt-1.5 [@media(max-height:820px)]:mb-0 text-[10.5px] font-semibold tracking-[0.18em] text-base-content/45 uppercase">
                  {section.title}
                </p>
              ))}
            {section.items.map((item) => {
              const count = item.badge ? status[item.badge] : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `relative flex min-h-11 shrink-0 [@media(max-height:820px)]:min-h-9 items-center gap-3 rounded-xl text-[15px] transition-colors ${
                      collapsed ? "justify-center" : "px-3"
                    } ${
                      isActive
                        ? "bg-[#FF2DAA]/10 font-semibold text-[#C8157F] dark:text-[#FF6CC4]"
                        : "text-base-content/75 hover:bg-base-200 hover:text-base-content"
                    }`
                  }
                >
                  <FontAwesomeIcon icon={item.icon} className="w-4" aria-hidden="true" />
                  {collapsed ? <span className="sr-only">{item.label}</span> : <span className="flex-1">{item.label}</span>}
                  {count > 0 && (
                    <span
                      className={`rounded-full font-bold text-white ${
                        collapsed ? "absolute top-0.5 right-0.5 min-w-[18px] px-1 text-center text-[10px]" : "px-2 py-0.5 text-[11px]"
                      }`}
                      style={{ backgroundColor: BADGE_STYLE[item.badge] }}
                      aria-label={`${count} ${BADGE_LABEL[item.badge]}`}
                    >
                      {count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="flex w-full shrink-0 flex-col gap-2 pt-3">
        {status.maintenance && !collapsed && (
          <Link
            to="/admin/settings"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
            Site is in maintenance
          </Link>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex min-h-10 items-center gap-3 rounded-xl text-sm text-base-content/55 transition-colors hover:bg-base-200 hover:text-base-content ${
              collapsed ? "justify-center" : "px-3"
            }`}
          >
            <FontAwesomeIcon icon={collapsed ? faAnglesRight : faAnglesLeft} className="w-4" aria-hidden="true" />
            {!collapsed && "Collapse"}
          </button>
        )}

        <div className={`flex items-center gap-2 border-t border-base-300 pt-4 ${collapsed ? "flex-col" : ""}`}>
          <NavLink
            to="/admin/profile"
            onClick={onNavigate}
            title="Your profile"
            className={({ isActive }) =>
              `flex min-h-11 min-w-0 items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-base-200 ${
                collapsed ? "" : "flex-1"
              } ${isActive ? "bg-base-200" : ""}`
            }
          >
            {avatar}
            {!collapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-base-content">{name}</span>
                <span className="mt-0.5 inline-block rounded-full bg-[#FF2DAA]/10 px-2 py-px text-[10.5px] font-bold tracking-wider text-[#C8157F] dark:text-[#FF6CC4]">
                  ADMIN
                </span>
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-base-content/60 transition-colors hover:bg-error/10 hover:text-error"
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminSidebar({ collapsed = false, onToggleCollapse, mobileOpen = false, onCloseMobile }) {
  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block ${collapsed ? "w-[76px]" : "w-64"}`}>
        <SidebarBody collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </aside>

      <div className={`fixed inset-0 z-40 lg:hidden ${mobileOpen ? "" : "pointer-events-none"}`} aria-hidden={!mobileOpen}>
        <div
          className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${mobileOpen ? "opacity-100" : "opacity-0"}`}
          onClick={onCloseMobile}
        />
        <div
          className={`absolute inset-y-0 left-0 w-64 transition-transform duration-200 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <SidebarBody onNavigate={onCloseMobile} />
        </div>
      </div>
    </>
  );
}
