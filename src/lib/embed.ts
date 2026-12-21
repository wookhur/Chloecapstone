/**
 * Phase 7: the landing page shows the real app inside phone frames — iframes
 * of /calendar?demo, /courses?demo and /market?demo. A framed copy is a
 * picture, not a session, so it must leave nothing behind in the visitor's tab:
 *
 *   - it does not remember ?demo (sessionStorage is shared with the landing
 *     page itself, and a remembered flag would turn the visitor's own Sign in
 *     click into the demo)
 *   - it does not read or save which demo account is chosen, so every phone
 *     shows the same student whatever the visitor last switched to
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
