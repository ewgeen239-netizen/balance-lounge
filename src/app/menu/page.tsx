import { getBar, getMenu, getPublicEvents } from "@/lib/data";
import { LinksScreen } from "@/components/links/LinksScreen";
import { parseJSON, type HoursRow } from "@/lib/utils";
import { MenuRulesModal } from "@/components/menu/MenuRulesModal";
import { MenuBrowser, type CategoryDTO } from "@/components/menu/MenuBrowser";
import { ServiceFeeNotice } from "@/components/menu/ServiceFeeNotice";
import { PageHeading } from "@/components/PageHeading";
import { getMixerSettings } from "@/lib/mixerConfig";
import { totalFlavours } from "@/lib/mixer";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const [categories, bar, mixer, events] = await Promise.all([getMenu(), getBar(), getMixerSettings(), getPublicEvents()]);
  const dto: CategoryDTO[] = categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    closed: c.closed,
    items: c.items.map((i) => ({
      id: i.id,
      name: i.name,
      description: i.description,
      price: i.price,
      photo: i.photo,
      video: i.video,
      available: i.available,
      alwaysOpen: i.alwaysOpen,
      badges: i.badges,
      options: i.options,
    })),
  }));

  return (
    <div className="pt-10">
      {/* Fixed service-fee notice — pinned above everything, auto-translated. */}
      <ServiceFeeNotice />

      <PageHeading titleKey="menu.title" />
      <MenuBrowser categories={dto} mixer={{ show: mixer.showInMenu, total: totalFlavours(mixer) }} />
      {/* The table QR codes point here: a fresh visit gets the choice screen first
          (once per visit); its "Menu" button just reveals this page. */}
      <LinksScreen
        here="/menu"
        events={events}
        bar={{ phone: bar?.phone ?? "", instagram: bar?.instagram ?? "", address: bar?.address ?? "" }}
      />
      {/* Ordering rules + today's hours, every time the menu opens. */}
      <MenuRulesModal hours={parseJSON<HoursRow[]>(bar?.hours, [])} />
    </div>
  );
}
