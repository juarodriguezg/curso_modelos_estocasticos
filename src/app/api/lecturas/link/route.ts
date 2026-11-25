import { type NextRequest, NextResponse } from "next/server";
import { courseLabel } from "@/lib/courses";
import { verifyLink } from "@/lib/lecturas/enlaces";
import { readingErrorResponse } from "@/lib/lecturas/http";
import { formatDeadline } from "@/lib/lecturas/plazos";
import {
  activeCandidate,
  displayName,
  refreshProcess,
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
  const candidate = await prisma.chapterCandidate.findUnique({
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

    const p = await refreshProcess(candidate.processId);
    const me = p.candidates.find((c) => c.id === candidate.id);
    if (!me) return NextResponse.json({ error: INVALID }, { status: 400 });

    const isTurn =
      p.status === "PUBLISHED" && activeCandidate(p.candidates)?.id === me.id;
    const canAct =
      me.status === "PENDING" &&
      p.status === "PUBLISHED" &&
      p.course.status === "ACTIVE" &&
      (payload.a === "reject" || isTurn);

    const reason = canAct
      ? null
      : me.status === "ACCEPTED"
        ? "Ya aceptaste este capítulo."
        : me.status === "REJECTED"
          ? "Ya rechazaste este capítulo."
          : me.status === "EXPIRED"
            ? "Tu turno venció."
            : p.status !== "PUBLISHED"
              ? "El capítulo ya no está en sorteo."
              : "Aún no es tu turno: espera el correo que te avisa cuando llegue.";

    return NextResponse.json({
      action: payload.a,
      student: displayName(me.student),
      chapter: p.chapter.name,
      pages: `pp. ${p.chapter.startPage}–${p.chapter.endPage}`,
      course: courseLabel(p.course),
      deadline: me.turnExpiresAt ? formatDeadline(me.turnExpiresAt) : null,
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
      candidate.processId,
      candidate.studentId,
      payload.a === "accept",
      "link",
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error registrando la respuesta");
  }
}
