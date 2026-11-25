import { type NextRequest, NextResponse } from "next/server";
import { readingErrorResponse } from "@/lib/lecturas/http";
import { generateDraft } from "@/lib/lecturas/proceso";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// POST - Genera la lista de candidatos de un capítulo como borrador
// (RF-LEC-03, RF-LEC-07): { chapterId }. También abre una ronda nueva si la
// anterior quedó cerrada o el asignado no cumplió.
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body.chapterId !== "string" || !body.chapterId) {
      return NextResponse.json({ error: "Falta el capítulo" }, { status: 400 });
    }
    const processId = await generateDraft(id, body.chapterId);
    return NextResponse.json({ processId }, { status: 201 });
  } catch (error) {
    return readingErrorResponse(error, "Error generando la lista");
  }
}
