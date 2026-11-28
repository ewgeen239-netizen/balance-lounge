const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy. Next.js and the intro loader use inline scripts, so
// scripts stay 'self' + 'unsafe-inline' (no third-party script hosts);
// 'wasm-unsafe-eval' lets the 3D intro decode its meshopt-compressed model.
// Everything else is pinned to the hosts the site really uses: Vercel Blob
// (uploads), Google Maps (contact map) and Vercel Analytics.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  // blob:/data: — the 3D model's embedded textures are read through fetch().
  `connect-src 'self' blob: data: https://vercel.com https://*.public.blob.vercel-storage.com https://va.vercel-scripts.com${isDev ? " ws: http://localhost:*" : ""}`,
  "frame-src https://maps.google.com https://www.google.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // HTTPS only for two years (Vercel redirects http → https already).
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Serve images as-is (no Vercel Image Optimization). Our menu photos are
    // pre-downscaled to web size, and the optimizer hit the plan quota (HTTP 402).
    // No remotePatterns: the optimizer never fetches foreign URLs (its known
    // SSRF / RCE advisories need that), and /_next/image is closed in middleware.
    unoptimized: true,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must never be served stale, or app updates and
      // notification fixes would reach phones only days later.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
