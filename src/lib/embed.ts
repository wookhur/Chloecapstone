/**
 * Phase 7: the landing page shows the real app inside phone frames — iframes
 * of the app's own pages with ?demo&frame. A framed copy is a
 * picture, not a session, so it must leave nothing behind in the visitor's tab:
 *
 *   - it does not remember ?demo (sessionStorage is shared with the landing
 *     page itself, and a remembered flag would turn the visitor's own Sign in
 *     click into the demo)
 *   - it does not read or save which demo account is chosen, so every phone
 *     shows the same student whatever the visitor last switched to
 *   - it always opens on the month, and does not save a change of view
 *   - it never sends a reminder notification about made-up work
 *
 * Unframed, this is false and nothing anywhere behaves differently.
 */
export const isEmbedded: boolean = (() => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    // A cross-origin parent throws on window.top: that is framed too.
    return true;
  }
})();

/**
 * Phase 7b: true only inside the landing's own phones (`?demo&frame`, framed by
 * a page of this site). The "Sample data" banner and the account picker are
 * left out there, because the landing says it's sample data itself. Opened as
 * a page of its own, or framed by another site, `frame` is ignored and the
 * banner shows, so nobody can be handed the demo without it.
 */
export const isLandingFrame: boolean = (() => {
  if (!isEmbedded || !new URLSearchParams(window.location.search).has('frame')) return false;
  try {
    return window.top!.location.origin === window.location.origin;
  } catch {
    return false;
  }
})();
