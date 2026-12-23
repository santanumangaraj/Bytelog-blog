import React, { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faScrewdriverWrench, faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { faXTwitter } from "@fortawesome/free-brands-svg-icons";
import { useAuth } from "../context/AuthContext.jsx";
import usePublicSettings from "../hooks/usePublicSettings.js";

// Pages that stay reachable in maintenance mode, so an admin can sign in
// and switch it off.
const OPEN_IN_MAINTENANCE = ["/login", "/admin"];

const MaintenancePage = ({ site, signedIn }) => {
    const email = site.contactEmail || "support@bytelog.com";
    const handle = site.twitterHandle?.replace(/^@/, "");
    return (
        <main className="relative grid min-h-screen place-items-center overflow-hidden bg-base-200 px-6 py-16">
            {/* soft brand glows */}
            <div aria-hidden="true" className="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-[#55DDE0]/25 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-32 -bottom-32 size-96 rounded-full bg-[#FF2DAA]/20 blur-3xl" />

            <div className="relative w-full max-w-xl rounded-3xl border border-base-300 bg-base-100/80 p-8 text-center shadow-xl backdrop-blur sm:p-12">
                <img src="/ByteLog.webp" alt={site.siteName} className="mx-auto h-12" />

                <div className="mx-auto mt-8 grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-[#55DDE0] to-[#FF2DAA] text-2xl text-white shadow-lg">
                    <FontAwesomeIcon icon={faScrewdriverWrench} aria-hidden="true" />
                </div>

                <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#C8157F] uppercase dark:text-[#FF6CC4]">Scheduled maintenance</p>
                <h1 className="font-barlow mt-2 text-4xl font-bold text-base-content sm:text-5xl">We'll be right back</h1>
                <p className="mx-auto mt-4 max-w-md text-base-content/70">
                    {site.siteName} is getting a few improvements. Your posts and account are safe. Please check back in a little while.
                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-base-300 px-5 text-sm font-semibold text-base-content transition-colors hover:bg-base-200">
                        <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" /> {email}
                    </a>
                    {handle && (
                        <a href={`https://x.com/${handle}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-base-300 px-5 text-sm font-semibold text-base-content transition-colors hover:bg-base-200">
                            <FontAwesomeIcon icon={faXTwitter} aria-hidden="true" /> Updates on X
                        </a>
                    )}
                </div>

                {!signedIn && (
                    <p className="mt-8 text-sm text-base-content/55">
                        Admin? <Link to="/login" className="font-semibold text-[#C8157F] hover:underline dark:text-[#FF6CC4]">Sign in</Link>
                    </p>
                )}
            </div>
        </main>
    );
};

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

    if (blocked) return <MaintenancePage site={site} signedIn={!!user} />;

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
