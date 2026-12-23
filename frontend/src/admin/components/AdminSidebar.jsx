import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faGaugeHigh,
  faFileLines,
  faUsers,
  faFlag,
  faGear,
  faArrowRightFromBracket,
} from "@fortawesome/free-solid-svg-icons";
import { useAdminAuth } from "../auth/useAdminAuth";
import { api, unwrap } from "../data/apiBridge.js";
import { CYAN, PINK } from "../../components/blog/blogUi.jsx";
import { initialsOf } from "../../components/profile/ProfileHeader.jsx";

const NAV = [
  { to: "/admin/dashboard", label: "Dashboard", icon: faGaugeHigh },
  { to: "/admin/blogs", label: "Blogs", icon: faFileLines, badge: "pending" },
  { to: "/admin/users", label: "Users", icon: faUsers },
  { to: "/admin/reports", label: "Reports", icon: faFlag },
  { to: "/admin/settings", label: "Settings", icon: faGear },
];

// Posts waiting for review, refreshed on every page change.
const usePendingCount = () => {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    api
      .getAdminBlogs({ status: "pending", limit: 1 })
      .then((res) => setCount(unwrap(res)?.stats?.pending ?? 0))
      .catch(() => {});
  }, [pathname]);
  return count;
};

function SidebarBody({ onNavigate }) {
  const navigate = useNavigate();
  const { user, logout } = useAdminAuth();
  const pending = usePendingCount();
  const name = user?.fullName ?? "Admin";

  const handleLogout = async () => {
    await logout?.();
    navigate("/login", { replace: true });
  };

  // Fills the screen height; the page scrolls, the sidebar never does.
  return (
    <div className="flex h-screen flex-col gap-6 border-r border-base-300 bg-base-100 px-3 py-5">
      <NavLink to="/admin/dashboard" onClick={onNavigate} className="flex flex-col gap-1 px-2">
        <img src="/ByteLog.webp" alt="ByteLog" className="h-11 w-fit" />
        <span className="pl-1 text-[11px] font-semibold tracking-[0.2em] text-base-content/50 uppercase">
          Admin panel
        </span>
      </NavLink>

      <nav aria-label="Admin" className="flex flex-col gap-1">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${
                isActive
                  ? "bg-[#FF2DAA]/10 font-semibold text-[#C8157F] dark:text-[#FF6CC4]"
                  : "text-base-content/75 hover:bg-base-200 hover:text-base-content"
              }`
            }
          >
            <FontAwesomeIcon icon={item.icon} className="w-4" aria-hidden="true" />
            <span className="flex-1">{item.label}</span>
            {item.badge === "pending" && pending > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: PINK }}
                aria-label={`${pending} waiting for review`}
              >
                {pending}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-2 border-t border-base-300 pt-4">
        <NavLink
          to="/admin/profile"
          onClick={onNavigate}
          title="Your profile"
          className={({ isActive }) =>
            `flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-base-200 ${
              isActive ? "bg-base-200" : ""
            }`
          }
        >
          {user?.avatarImageUrl ? (
            <img src={user.avatarImageUrl} alt="" className="size-9 shrink-0 rounded-full object-cover" />
          ) : (
            <span
              className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
              style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${PINK})` }}
            >
              {initialsOf(name, user?.email)}
            </span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-base-content">{name}</span>
            <span className="block truncate text-xs text-base-content/55">View profile</span>
          </span>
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
  );
}

export default function AdminSidebar({ mobileOpen = false, onCloseMobile }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarBody />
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
