// The quick-choice (link-in-bio) screen behaves like its own page in the
// browser history: the entry it is shown on carries LINKS_STATE, so leaving it
// for any page of the site and pressing Back brings it up again.

/** history.state key: true on the entry that shows the quick-choice screen. */
export const LINKS_STATE = "balanceLinks";

/** Opens the screen on the current page (the header button on / and /menu). */
export const OPEN_LINKS_EVENT = "balance:open-links";

/** One-shot flag: the header button on another page → open it after going home. */
export const OPEN_LINKS_KEY = "balance_links_open";

/** Pages that render the quick-choice screen. */
export const LINKS_PAGES = ["/", "/menu"];

/** Header button: brings the quick-choice screen up from anywhere on the site. */
export function openQuickLinks(pathname: string, goHome: () => void) {
  if (LINKS_PAGES.includes(pathname)) {
    window.dispatchEvent(new Event(OPEN_LINKS_EVENT));
    return;
  }
  try {
    sessionStorage.setItem(OPEN_LINKS_KEY, "1");
  } catch {}
  goHome();
}
