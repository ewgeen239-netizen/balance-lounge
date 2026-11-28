import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SERVABLE_MIME } from "@/lib/storage";

// Serves images stored in the database (see /api/admin/upload). Content is
// immutable — the id is unique per upload — so it can be cached hard. Only
// media types are served, with sniffing off, so a stored file can never run as
// a page or a script on this origin.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!/^[\w-]{1,64}$/.test(params.id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const row = await prisma.upload.findUnique({ where: { id: params.id } });
  if (!row || !SERVABLE_MIME.has(row.mime)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  return new NextResponse(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
