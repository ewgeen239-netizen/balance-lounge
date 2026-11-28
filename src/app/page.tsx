import { NewsSection } from "@/components/home/NewsSection";
import { readMobileMetadata } from "@/lib/mobile-data";
import { emptyContent } from "@/lib/mobile-contract";
import { Hero } from "@/components/home/Hero";
import { AboutSection } from "@/components/home/AboutSection";
import { LocationReservation } from "@/components/home/LocationReservation";
import { getBar, getAbout, getPublicEvents } from "@/lib/data";
import { EventsStrip } from "@/components/home/EventsStrip";
import { HomeMixes } from "@/components/home/HomeMixes";
import { getMixerSettings } from "@/lib/mixerConfig";
import { featuredToMix, totalFlavours } from "@/lib/mixer";
import { LinksScreen } from "@/components/links/LinksScreen";
import { FEATURES } from "@/lib/features";
import { getDailyPhotos } from "@/lib/dailyPhoto";
import { DailyPhoto } from "@/components/home/DailyPhoto";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [bar, about, mobile, events, mixer, photos] = await Promise.all([getBar(), getAbout(), readMobileMetadata().catch(() => ({ data: { content: emptyContent } })), getPublicEvents(), getMixerSettings(), getDailyPhotos()]);

  const links = { phone: bar?.phone ?? "", instagram: bar?.instagram ?? "", address: bar?.address ?? "" };

  return (
    <>
      <Hero image={bar?.heroImage ?? "/hero.webp"} neon={bar?.heroNeon ?? "YOU'RE IN THE RIGHT PLACE"} />

      {/* Link-in-bio screen the intro dissolves into (once per visit; ?links shows it every time) */}
      <LinksScreen bar={links} events={events} />

      {/* Sent by staff to the Telegram bot; the newest one shows. */}
      {photos.length > 0 && <DailyPhoto photos={photos} />}

      <NewsSection content={mobile.data.content || emptyContent} />

      {about && (
        <AboutSection
          about={{
            heading: about.heading,
            subheading: about.subheading,
            body: about.body,
            images: about.images,
          }}
        />
      )}

      {/* After the story of the place, before what's on: what to smoke tonight. */}
      {FEATURES.mixer && mixer.showOnHome && <HomeMixes mixes={mixer.featured.map((f) => featuredToMix(mixer, f))} total={totalFlavours(mixer)} />}

      <EventsStrip events={events} serverNow={Date.now()} />

      {bar && (
        <LocationReservation
          bar={{
            address: bar.address,
            phone: bar.phone,
            hours: bar.hours,
            instagram: bar.instagram,
            facebook: bar.facebook,
            lat: bar.lat,
            lng: bar.lng,
          }}
        />
      )}
    </>
  );
}
