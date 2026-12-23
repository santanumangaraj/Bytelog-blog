import React, { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { getPublicSettings } from "../routes/api.js";
import { useAuth } from "../context/AuthContext.jsx";

// Pages that stay reachable in maintenance mode, so an admin can sign in
// and switch it off.
const OPEN_IN_MAINTENANCE = ["/login", "/admin"];

const MaintenancePage = ({ siteName }) => (
    <main className="grid min-h-screen place-items-center bg-base-200 px-6 text-center">
        <div className="max-w-md">
            <h1 className="font-barlow text-3xl font-bold text-base-content">{siteName} is down for maintenance</h1>
            <p className="mt-3 text-base-content/70">We're making some improvements. Please check back soon.</p>
        </div>
    </main>
);

const RootLayout = () => {
    const { user } = useAuth();
    const { pathname } = useLocation();
    const [site, setSite] = useState(null);

    // Site name, description and maintenance flag from the admin settings.
    useEffect(() => {
        getPublicSettings()
            .then((res) => setSite(res.data?.data ?? null))
            .catch(() => setSite(null));
    }, []);

    useEffect(() => {
        if (!site) return;
        document.title = site.siteDescription ? `${site.siteName} | ${site.siteDescription}` : site.siteName;
        let meta = document.querySelector('meta[name="description"]');
        if (!meta) {
            meta = document.createElement("meta");
            meta.name = "description";
            document.head.appendChild(meta);
        }
        meta.content = site.siteDescription ?? "";
    }, [site]);

    const blocked =
        site?.maintenanceMode &&
        user?.role !== "ADMIN" &&
        !OPEN_IN_MAINTENANCE.some((p) => pathname.startsWith(p));

    if (blocked) return <MaintenancePage siteName={site.siteName} />;

    return (
        <div>
            <Outlet/>
        </div>
    );
};

export default RootLayout
