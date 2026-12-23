import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisVertical } from "@fortawesome/free-solid-svg-icons";

const GAP = 6;
const isPhone = () => window.matchMedia("(max-width: 639px)").matches;

// actions: [{ label, icon?: FontAwesome icon object, onClick, danger? }]
// The menu is drawn on top of the page (a portal), so a table's scroll box
// can't cut it off. It opens below the button, or above when there's no room;
// on phones it slides up from the bottom of the screen instead.
export default function AdminActionMenu({ actions, title }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [sheet, setSheet] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  // Place the menu once it's rendered and its height is known.
  useLayoutEffect(() => {
    if (!open || sheet || !menuRef.current) return;
    const b = buttonRef.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    const below = b.bottom + GAP + m.height <= window.innerHeight - 8;
    setPos({
      top: below ? b.bottom + GAP : Math.max(8, b.top - GAP - m.height),
      left: Math.min(Math.max(8, b.right - m.width), window.innerWidth - m.width - 8),
    });
  }, [open, sheet]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDoc = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    // A floating menu would drift away from its button on scroll, so close it.
    if (!sheet) window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, sheet]);

  const toggle = () => {
    if (open) return setOpen(false);
    setSheet(isPhone());
    setPos(null);
    setOpen(true);
  };

  const items = actions.map((a) => (
    <button
      key={a.label}
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        a.onClick();
      }}
      className={`flex w-full items-center gap-3 text-left transition-colors hover:bg-base-200 ${
        sheet ? "min-h-12 rounded-xl px-4 text-base" : "px-3 py-2 text-sm"
      } ${a.danger ? "text-error" : "text-base-content"}`}
    >
      {a.icon && <FontAwesomeIcon icon={a.icon} className="w-4 text-center" aria-hidden="true" />}
      {a.label}
    </button>
  ));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={title ? `Actions for ${title}` : "Row actions"}
        onClick={toggle}
        className="flex size-8 items-center justify-center rounded-lg text-base-content/60 transition-colors hover:bg-base-200 hover:text-base-content focus:outline-none focus:ring-2 focus:ring-[#55DDE0]/60"
      >
        <FontAwesomeIcon icon={faEllipsisVertical} className="text-sm" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          sheet ? (
            <div className="fixed inset-0 z-[60]">
              <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden="true" />
              <div
                ref={menuRef}
                role="menu"
                className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-base-300 bg-base-100 p-3 pb-6 shadow-2xl"
              >
                <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-base-300" aria-hidden="true" />
                {title && <p className="px-4 pb-2 text-sm font-semibold text-base-content/60">{title}</p>}
                {items}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="mt-2 min-h-12 w-full rounded-xl bg-base-200 font-semibold text-base-content"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div
              ref={menuRef}
              role="menu"
              style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
              className="fixed z-[60] w-48 overflow-hidden rounded-xl border border-base-300 bg-base-100 py-1 shadow-xl"
            >
              {items}
            </div>
          ),
          document.body,
        )}
    </>
  );
}
