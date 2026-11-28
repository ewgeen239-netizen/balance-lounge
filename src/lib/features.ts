// Build-time switches. NEXT_PUBLIC_* values are inlined when the site is built,
// so the same flag works in server and client components.
//
// The production site keeps them all off. The client preview
// (balance-client-preview) turns the video menu and loyalty on in the build
// command of its vercel.json.
export const FEATURES = {
  /** Video menu: the Reels view in /menu and the clip field in the admin item editor. */
  reels: process.env.NEXT_PUBLIC_FEATURE_REELS === "1",
  /** «Balans smaku» shisha mix finder (/smaki, home section, menu banner, admin tab). Off for now. */
  mixer: process.env.NEXT_PUBLIC_FEATURE_MIXER === "1",
  /** Loyalty points and coupons (account page, install bonus). Off on the main site for now. */
  loyalty: process.env.NEXT_PUBLIC_FEATURE_LOYALTY === "1",
};
