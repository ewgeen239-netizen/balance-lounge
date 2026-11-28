import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/adminGuard";

const asJSON = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

const isHttps = (v: string) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

// Update Bar info and/or About content in one call.
export async function PATCH(req: Request) {
  const denied = await requireOwner();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));

  if (body.bar) {
    const b = body.bar;
    const bar = await prisma.bar.findFirst();
    if (bar) {
      const data: Record<string, unknown> = {};
      for (const k of ["name", "subtitle", "address", "phone", "email", "heroImage", "heroNeon"]) {
        if (b[k] !== undefined) data[k] = String(b[k]).slice(0, 500);
      }
      // Profile links end up in href attributes: only https:// (or empty), so a
      // javascript: or data: link can never be planted on the site.
      for (const k of ["instagram", "facebook"]) {
        if (b[k] === undefined) continue;
        const v = String(b[k]).trim().slice(0, 500);
        if (v && !isHttps(v)) return NextResponse.json({ error: "invalid_url", field: k }, { status: 400 });
        data[k] = v;
      }
      if (b.lat !== undefined) {
        const lat = Number(b.lat);
        if (!Number.isFinite(lat) || Math.abs(lat) > 90) return NextResponse.json({ error: "invalid_lat" }, { status: 400 });
        data.lat = lat;
      }
      if (b.lng !== undefined) {
        const lng = Number(b.lng);
        if (!Number.isFinite(lng) || Math.abs(lng) > 180) return NextResponse.json({ error: "invalid_lng" }, { status: 400 });
        data.lng = lng;
      }
      if (b.hours !== undefined) data.hours = asJSON(b.hours);
      if (b.gallery !== undefined) data.gallery = asJSON(b.gallery);
      await prisma.bar.update({ where: { id: bar.id }, data });
    }
  }

  if (body.about) {
    const a = body.about;
    const about = await prisma.aboutContent.findFirst();
    if (about) {
      const data: Record<string, unknown> = {};
      if (a.heading !== undefined) data.heading = asJSON(a.heading);
      if (a.subheading !== undefined) data.subheading = asJSON(a.subheading);
      if (a.body !== undefined) data.body = asJSON(a.body);
      if (a.images !== undefined) data.images = asJSON(a.images);
      await prisma.aboutContent.update({ where: { id: about.id }, data });
    }
  }

  return NextResponse.json({ ok: true });
}
