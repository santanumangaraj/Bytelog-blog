import { useEffect } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPersonRunning, faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { faXTwitter } from "@fortawesome/free-brands-svg-icons";
import "./maintenance.css";

const PIXEL_FONT = "https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap";

// Shown to visitors and readers while maintenance mode is on: a little
// "ByteBoy" handheld with a runner jogging across while the bar fills.
const MaintenancePage = ({ site, signedIn }) => {
  // The pixel font is only needed here, so it loads only when this page shows.
  useEffect(() => {
    if (document.querySelector(`link[href="${PIXEL_FONT}"]`)) return;
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: PIXEL_FONT });
    document.head.appendChild(link);
  }, []);

  const email = site.contactEmail || "support@bytelog.com";
  const handle = site.twitterHandle?.replace(/^@/, "");

  return (
    <main className="grid min-h-screen place-items-center bg-base-200 px-6 py-12">
      <div className="flex flex-col items-center gap-10 md:flex-row md:gap-14">
        <div className="bb-hand shrink-0" aria-hidden="true">
          <div className="bb-lcd">
            <div className="bb-screen bb-pixel">
              {(site.siteName || "ByteLog").toUpperCase()} v2
              <br />
              LOADING NEW WORLD
              <div className="bb-bar"><div /></div>
              <span className="bb-crate" style={{ left: 110 }}>▣</span>
              <span className="bb-crate" style={{ left: 170 }}>▣</span>
              <span className="bb-runner"><FontAwesomeIcon icon={faPersonRunning} /></span>
              <div className="bb-ground" />
            </div>
          </div>
          <div className="bb-brand">ByteBoy</div>
          <div className="bb-pad">
            <div className="bb-dpad" />
            <div className="bb-ab"><span /><span /></div>
          </div>
        </div>

        <div className="max-w-sm text-center md:text-left">
          <img src="/ByteLog.webp" alt={site.siteName || "ByteLog"} className="mx-auto h-9 md:mx-0" />
          <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#C8157F] uppercase dark:text-[#FF6CC4]">Maintenance</p>
          <h1 className="font-barlow mt-1 text-5xl leading-none font-bold text-base-content">Loading the next level</h1>
          <p className="mt-4 text-base-content/70">
            Your progress is saved: your posts and account are safe. We'll be back soon.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
            <a
              href={`mailto:${email}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-base-300 px-5 text-sm font-semibold text-base-content transition-colors hover:bg-base-100"
            >
              <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" /> {email}
            </a>
            {handle && (
              <a
                href={`https://x.com/${handle}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-base-300 px-5 text-sm font-semibold text-base-content transition-colors hover:bg-base-100"
              >
                <FontAwesomeIcon icon={faXTwitter} aria-hidden="true" /> Updates
              </a>
            )}
          </div>

          {!signedIn && (
            <p className="mt-6 text-sm text-base-content/55">
              Admin?{" "}
              <Link to="/login" className="font-semibold text-[#C8157F] hover:underline dark:text-[#FF6CC4]">
                Sign in
              </Link>
            </p>
          )}
        </div>
      </div>
    </main>
  );
};

export default MaintenancePage;
