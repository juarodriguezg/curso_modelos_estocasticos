import { type NextRequest, NextResponse } from "next/server";
import { courseLabel } from "@/lib/courses";
import { verifyLink } from "@/lib/lecturas/enlaces";
import { readingErrorResponse } from "@/lib/lecturas/http";
import { formatDeadline } from "@/lib/lecturas/plazos";
import {
  currentCandidate,
  deadlineFor,
  displayName,
  refreshReading,
  respond,
} from "@/lib/lecturas/proceso";
import { prisma } from "@/lib/prisma";

// Enlaces "Acepto" / "No acepto" de los correos (reemplazan al Google Form).
// No requieren sesión: el token firmado identifica al candidato. El GET solo
// muestra la confirmación; el cambio se hace en el POST, para que los
// escáneres de enlaces de los correos no respondan por el estudiante.

const INVALID = "El enlace no es válido o ya venció";

async function candidateFor(token: unknown) {
  const payload = verifyLink(token);
  if (!payload) return null;
  const candidate = await prisma.readingCandidate.findUnique({
    where: { id: payload.c },
  });
  return candidate ? { payload, candidate } : null;
}

// GET ?t=… - Datos para la página de confirmación.
export async function GET(req: NextRequest) {
  try {
    const found = await candidateFor(req.nextUrl.searchParams.get("t"));
    if (!found) return NextResponse.json({ error: INVALID }, { status: 400 });
    const { payload, candidate } = found;

    const r = await refreshReading(candidate.readingId);
    const me = r.candidates.find((c) => c.id === candidate.id);
    if (!me) return NextResponse.json({ error: INVALID }, { status: 400 });

    const isTurn =
      r.status === "ACTIVE" && currentCandidate(r.candidates)?.id === me.id;
    const canAct =
      me.status === "PENDING" && isTurn && r.course.status === "ACTIVE";
    const reason = canAct
      ? null
      : me.status === "ACCEPTED"
        ? "Ya aceptaste esta lectura."
        : me.status === "REJECTED"
          ? "Ya rechazaste esta lectura."
          : me.status === "EXPIRED"
            ? "Tu turno venció."
            : r.status !== "ACTIVE"
              ? "La lectura ya no está en sorteo."
              : "Aún no es tu turno: te avisaremos por correo si llega.";

    return NextResponse.json({
      action: payload.a,
      student: displayName(me.student),
      reading: r.name,
      course: courseLabel(r.course),
      deadline: formatDeadline(deadlineFor(r, me.position)),
      delivery: formatDeadline(r.deliveryAt),
      canAct,
      reason,
    });
  } catch (error) {
    return readingErrorResponse(error, "Error leyendo el enlace");
  }
}

// POST { t } - Registra la respuesta del enlace.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const found = await candidateFor(body.t);
    if (!found) return NextResponse.json({ error: INVALID }, { status: 400 });
    const { payload, candidate } = found;
    await respond(
      candidate.readingId,
      candidate.studentId,
      payload.a === "accept",
      "link",
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error registrando la respuesta");
  }
}
