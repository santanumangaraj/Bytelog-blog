import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faSun, faMoon, faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import { useTheme } from "../../context/ThemeContext.jsx";

/**
 * Top bar: page name, a link back to the blog, and the light/dark switch.
 * The theme is the blog's own (cupcake / night), so switching here switches
 * the site too.
 */
const AdminNavbar = ({ title, onOpenSidebar }) => {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "night";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-base-300 bg-base-100/95 px-4 backdrop-blur sm:px-8">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label="Open menu"
        className="btn btn-ghost btn-circle lg:hidden"
      >
        <FontAwesomeIcon icon={faBars} />
      </button>

      <p className="min-w-0 flex-1 truncate text-sm text-base-content/60">
        {title && (
          <>
            Admin / <span className="font-semibold text-base-content">{title}</span>
          </>
        )}
      </p>

      <Link
        to="/"
        className="hidden min-h-11 items-center gap-2 px-2 text-sm font-semibold text-[#C8157F] hover:underline sm:flex dark:text-[#FF6CC4]"
      >
        View site
        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" />
      </Link>

      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label="Dark theme"
        onClick={() => setTheme(isDark ? "cupcake" : "night")}
        className="flex min-h-11 items-center gap-2 rounded-full border border-base-300 bg-base-100 py-1 pr-1.5 pl-3 text-sm"
      >
        <span className="hidden sm:inline">{isDark ? "Dark" : "Light"}</span>
        <span className="relative h-6 w-11 rounded-full bg-base-300">
          <span
            className={`absolute top-0.5 grid size-5 place-items-center rounded-full transition-[left] duration-200 ${
              isDark ? "left-[22px] bg-[#FF2DAA] text-[#2A0A1E]" : "left-0.5 bg-[#55DDE0] text-[#062D2E]"
            }`}
          >
            <FontAwesomeIcon icon={isDark ? faMoon : faSun} className="text-[10px]" />
          </span>
        </span>
      </button>
    </header>
  );
};

export default AdminNavbar;
