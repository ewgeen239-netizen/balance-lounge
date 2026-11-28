import type { Metadata, Viewport } from "next";
import { Montserrat, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/components/LangProvider";

// latin-ext carries Polish letters (ą ę ł ś ż …) and cyrillic the RU/UA text;
// without them those characters fall back to a different system font.
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["300", "400", "700", "800"],
  variable: "--font-mont",
  display: "swap",
});

// Premium serif used only for the header brand logotype.
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ReservationProvider } from "@/components/booking/ReservationModal";
import { ScrollReset } from "@/components/ScrollReset";
import { CookieConsent } from "@/components/consent/CookieConsent";
import { PwaRoot } from "@/components/pwa/PwaRoot";
import { SiteIntro } from "@/components/intro/SiteIntro";
import { kickPushQueue } from "@/lib/push";
import { getBar } from "@/lib/data";
import { getGuestSession } from "@/lib/auth";
import { parseJSON, type HoursRow } from "@/lib/utils";

export const metadata: Metadata = {
  metadataBase: new URL("https://balancecocktails.pl"),
  title: "BALANCE — Coctails & Shisha | Szczecin",
  description:
    "Balance to nowoczesna przestrzeń lounge w Szczecinie z dopracowaną kartą koktajli i szerokim wyborem shishy premium.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon.png", type: "image/png", sizes: "256x256" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
  // Home-screen app on iPhone: own window, dark status bar, short name under the icon.
  appleWebApp: { capable: true, title: "BALANCE", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

// Dark browser UI (Android address bar, iOS status bar area) to match the site.
export const viewport: Viewport = {
  themeColor: "#000000",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [bar, guest] = await Promise.all([getBar(), getGuestSession()]);
  // Announce queued menu/event changes in the background once editing has gone quiet.
  kickPushQueue();
  const hours = parseJSON<HoursRow[]>(bar?.hours, []);

  return (
    // suppressHydrationWarning: the intro boot script tags <html> before React hydrates.
    <html lang="pl" className={`${montserrat.variable} ${cormorant.variable}`} suppressHydrationWarning>
      <body>
        <LangProvider>
          {/* First-visit motion loader: the hookah assembles while the page loads. */}
          <SiteIntro />
          <ReservationProvider hours={hours} loggedIn={!!guest}>
            <ScrollReset />
            <Header />
            <main className="min-h-[60vh]">{children}</main>
            <Footer
              address={bar?.address ?? ""}
              phone={bar?.phone ?? ""}
              instagram={bar?.instagram ?? ""}
              facebook={bar?.facebook ?? ""}
            />
          </ReservationProvider>
          {/* Cookie banner/settings; also loads Vercel Analytics only after consent. */}
          <CookieConsent />
          {/* Installed app: "add to home screen" card, notification consent and settings. */}
          <PwaRoot />
        </LangProvider>
      </body>
    </html>
  );
}
