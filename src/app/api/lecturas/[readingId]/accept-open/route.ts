import { type NextRequest, NextResponse } from "next/server";
import { readingErrorResponse } from "@/lib/lecturas/http";
import { acceptOpen } from "@/lib/lecturas/proceso";
import { requireUser } from "@/lib/session";

type Params = { params: Promise<{ readingId: string }> };

// POST - Toma una lectura abierta al curso; gana el primero (RF-LEC-06).
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const { readingId } = await params;
  try {
    await acceptOpen(readingId, auth.user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error tomando la lectura");
  }
}
