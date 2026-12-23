import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar.jsx";
import AdminNavbar from "../components/AdminNavbar.jsx";

const TITLES = {
  "/admin/dashboard": "Dashboard",
  "/admin/blogs": "Blogs",
  "/admin/users": "Users",
  "/admin/reports": "Reports",
  "/admin/settings": "Settings",
};

/**
 * Shell for every /admin/* page: a fixed, screen-high sidebar (never
 * scrolls) and a page area that scrolls on its own.
 */
const AdminLayout = () => {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-base-200">
      <AdminSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-h-screen flex-col lg:ml-64">
        <AdminNavbar title={TITLES[pathname]} onOpenSidebar={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1320px] flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
