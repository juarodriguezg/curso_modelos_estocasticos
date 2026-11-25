import { type NextRequest, NextResponse } from "next/server";
import { readingErrorResponse } from "@/lib/lecturas/http";
import {
  cancelReading,
  forceOpen,
  launchNow,
  markOutcome,
} from "@/lib/lecturas/proceso";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string; rid: string }> };

const ACTIONS = ["launch", "open", "cancel", "completed", "failed"] as const;
type Action = (typeof ACTIONS)[number];

// POST - Acción sobre una lectura: { action }
//   launch    sortear ahora (antes "Ejecutar sorteo")
//   open      abrir al curso sin esperar las ventanas ("Abrir lectura al curso")
//   cancel    cancelar
//   completed / failed   resultado del asignado (cumplió / no cumplió)
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, rid } = await params;
  try {
    const reading = await prisma.reading.findUnique({ where: { id: rid } });
    if (!reading || reading.courseId !== id) {
      return NextResponse.json(
        { error: "Lectura no encontrada" },
        { status: 404 },
      );
    }
    const body = await req.json().catch(() => ({}));
    const action = body.action as Action;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
    }
    if (action === "launch") await launchNow(rid);
    else if (action === "open") await forceOpen(rid);
    else if (action === "cancel") await cancelReading(rid);
    else
      await markOutcome(rid, action === "completed" ? "COMPLETED" : "FAILED");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error en la acción sobre la lectura");
  }
}
