import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminApp } from "@/components/admin/AdminApp";
import { panelReservations, purgeOldReservations } from "@/lib/reservationCleanup";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  // Drop guest-less bookings whose evening is over (closing + 5h) before
  // rendering, so the list stays current even if the scheduled job didn't run;
  // account bookings stay as history but leave the panel all the same.
  await purgeOldReservations().catch(() => {});

  const [categories, reservations, bar, about, events] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } }),
    panelReservations(),
    prisma.bar.findFirst(),
    prisma.aboutContent.findFirst(),
    prisma.event.findMany({ orderBy: { startsAt: "desc" } }),
  ]);

  return (
    <AdminApp
      adminName={session.name ?? "admin"}
      role={session.adminRole === "staff" ? "staff" : "owner"}
      initialCategories={JSON.parse(JSON.stringify(categories))}
      initialReservations={JSON.parse(JSON.stringify(reservations))}
      bar={JSON.parse(JSON.stringify(bar))}
      about={JSON.parse(JSON.stringify(about))}
      initialEvents={JSON.parse(JSON.stringify(events))}
    />
  );
}
