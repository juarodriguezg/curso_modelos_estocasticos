import { type NextRequest, NextResponse } from "next/server";
import { readingErrorResponse } from "@/lib/lecturas/http";
import { respond } from "@/lib/lecturas/proceso";
import { requireUser } from "@/lib/session";

type Params = { params: Promise<{ processId: string }> };

// POST - Respuesta del candidato con su sesión: { accept: boolean }.
// Aceptar exige el turno vigente (RF-LEC-04); rechazar, ser candidato pendiente
// (RF-LEC-05). La identidad sale de la sesión.
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const { processId } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body.accept !== "boolean") {
      return NextResponse.json(
        { error: "Falta la respuesta" },
        { status: 400 },
      );
    }
    await respond(processId, auth.user.id, body.accept, "session");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error registrando la respuesta");
  }
}
