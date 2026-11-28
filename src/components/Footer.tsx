"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "./LangProvider";
import { Wordmark } from "./Wordmark";
import { SocialLinks } from "./SocialLinks";
import { openCookieSettings } from "@/lib/consent";
import { openPushSettings } from "@/lib/pushClient";
import { FEATURES } from "@/lib/features";

type FooterProps = {
  address: string;
  phone: string;
  instagram: string;
  facebook: string;
};

export function Footer(props: FooterProps) {
  const { t } = useLang();
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  return (
    <footer className="mt-24 border-t border-white/10 bg-ink-950/60">
      <div className="container-x grid gap-10 py-14 md:grid-cols-3">
        <div>
          <Wordmark className="h-5 w-auto text-neutral-50" />
          <p className="wordmark-sub mt-2 text-[10px] text-ember/70">COCTAILS &amp; SHISHA</p>
          <p className="mt-4 max-w-xs text-sm text-neutral-400">
            {props.address}
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="label">{t("home.contact")}</p>
          <a href={`tel:${props.phone.replace(/\s/g, "")}`} className="block text-neutral-200 hover:text-neon">
            {props.phone}
          </a>
          <SocialLinks instagram={props.instagram} facebook={props.facebook} size="sm" className="pt-3" />
        </div>

        <div className="space-y-2 text-sm md:text-right">
          <Link href="/menu" className="block text-neutral-300 hover:text-neon">{t("nav.menu")}</Link>
          <Link href="/booking" className="block text-neutral-300 hover:text-neon">{t("nav.booking")}</Link>
          <Link href="/about" className="block text-neutral-300 hover:text-neon">{t("nav.about")}</Link>
          <Link href="/account" className="block text-neutral-300 hover:text-neon">{t("nav.account")}</Link>
        </div>
      </div>
      <div className="border-t border-white/5 py-5 text-center text-xs text-neutral-500">
        <div className="mb-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <Link href="/polityka-prywatnosci" className="hover:text-neon">{t("footer.privacy")}</Link>
          <button onClick={openCookieSettings} className="hover:text-neon">{t("footer.cookies")}</button>
          <button onClick={openPushSettings} className="hover:text-neon">{t("push.settings")}</button>
        </div>
        © {new Date().getFullYear()} BALANCE — Szczecin. {t("footer.rights")}
        {/* CC-BY-4.0 requires crediting the 3D models used in the intro and in Balans smaku. */}
        <p className="mt-2 text-[10px] text-neutral-600">
          3D:{" "}
          <a href="https://sketchfab.com/3d-models/hookah-422820f79eed4502ac419b2fe9875696" target="_blank" rel="noopener noreferrer" className="hover:text-neon">„Hookah” — artyrey</a>
          {FEATURES.mixer && (
            <>
              {", "}
              <a href="https://sketchfab.com/3d-models/scales-918f62b9d3874fbb909b077b94a2d355" target="_blank" rel="noopener noreferrer" className="hover:text-neon">„Scales” — farooq.smurf</a>
              {", "}
              <a href="https://sketchfab.com/SNUS.TCHK" target="_blank" rel="noopener noreferrer" className="hover:text-neon">„FAFF premium hookah tobacco” — SNUS.TCHK</a>
            </>
          )}
          {" · "}
          <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="hover:text-neon">CC BY 4.0</a>
        </p>
      </div>
    </footer>
  );
}
