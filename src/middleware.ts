import { NextResponse, type NextRequest } from "next/server";

// CSRF protection for the API. Sessions are cookies, so a request that changes
// data must come from this site's own pages: a browser always sends Origin on
// such requests (and Sec-Fetch-Site), and a foreign one is refused here.
// Server-to-server callers (Telegram webhook, Vercel cron and Blob callbacks)
// send neither header and carry their own secrets instead.
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

export function middleware(req: NextRequest) {
  // Images are served as-is (images.unoptimized), so the optimizer endpoint is
  // unused; closing it removes the attack surface of its Next 14 advisories.
  if (req.nextUrl.pathname.startsWith("/_next/image")) return new NextResponse(null, { status: 404 });
  if (SAFE.has(req.method)) return NextResponse.next();

  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && origin !== "null") {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {}
    if (!host || originHost !== host) return NextResponse.json({ error: "cross_origin" }, { status: 403 });
  } else if (origin === "null" || req.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "cross_origin" }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/_next/image"] };
