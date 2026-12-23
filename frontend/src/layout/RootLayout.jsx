import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import usePublicSettings from "../hooks/usePublicSettings.js";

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

// Adds, updates or (for an empty value) removes one <meta> tag.
const setMeta = (attr, key, value) => {
    let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!value) return tag?.remove();
    if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
    }
    tag.content = value;
};

const RootLayout = () => {
    const { user } = useAuth();
    const { pathname } = useLocation();
    const site = usePublicSettings();
    const isAdmin = pathname.startsWith("/admin");

    // Title, description, Google verification and link-preview tags from the
    // admin settings. ponytail: set by script, so Google (which runs it) sees
    // them, but WhatsApp/X/LinkedIn previews read raw HTML and don't. Server-
    // rendered tags (e.g. a Vercel edge function) would fix that.
    useEffect(() => {
        if (!site) return;
        document.title = site.siteDescription ? `${site.siteName} | ${site.siteDescription}` : site.siteName;
        setMeta("name", "description", site.siteDescription);
        setMeta("name", "google-site-verification", site.googleVerification);
        setMeta("property", "og:site_name", site.siteName);
        setMeta("property", "og:title", site.siteName);
        setMeta("property", "og:description", site.siteDescription);
        setMeta("property", "og:image", site.shareImageUrl);
        setMeta("name", "twitter:card", site.shareImageUrl ? "summary_large_image" : "summary");
        setMeta("name", "twitter:site", site.twitterHandle);
    }, [site]);

    const blocked =
        site?.maintenanceMode &&
        user?.role !== "ADMIN" &&
        !OPEN_IN_MAINTENANCE.some((p) => pathname.startsWith(p));

    if (blocked) return <MaintenancePage siteName={site.siteName} />;

    return (
        <div>
            {site?.announcement && !isAdmin && (
                <p className="bg-[#FF2DAA] px-4 py-2 text-center text-sm font-semibold text-white">{site.announcement}</p>
            )}
            <Outlet/>
        </div>
    );
};

export default RootLayout
