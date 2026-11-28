// Build-time switches. NEXT_PUBLIC_* values are inlined when the site is built,
// so the same flag works in server and client components.
//
// The production site keeps both off. The client preview
// (balance-client-preview) turns the video menu on in its .env.production.
export const FEATURES = {
  /** Video menu: the Reels view in /menu and the clip field in the admin item editor. */
  reels: process.env.NEXT_PUBLIC_FEATURE_REELS === "1",
  /** «Balans smaku» shisha mix finder (/smaki, home section, menu banner, admin tab). Off for now. */
  mixer: process.env.NEXT_PUBLIC_FEATURE_MIXER === "1",
};
