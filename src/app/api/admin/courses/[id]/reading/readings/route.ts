import { type NextRequest, NextResponse } from "next/server";
import { assertCourseWritable } from "@/lib/courses";
import { parseReadingInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// POST - Agrega una lectura al cronograma (antes una fila de "Planificación"):
// { name, drawAt, winnerDeadline, eligible1Deadline, eligible2Deadline,
//   deliveryAt, guideSubject?, guideDocUrl? }, fechas "AAAA-MM-DDTHH:mm" en
// hora de Bogotá. El relé la lanza sola en su fecha.
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;

  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) {
    return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
  }
  const readOnly = assertCourseWritable(course);
  if (readOnly) return readOnly;

  const parsed = parseReadingInput(await req.json().catch(() => ({})));
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.errors.join(" ") },
      { status: 400 },
    );
  }
  const warnings: string[] = [];
  if (parsed.data.drawAt <= new Date()) {
    warnings.push(
      "La fecha del sorteo ya pasó: se lanzará en el próximo tick si sus plazos siguen vigentes.",
    );
  }
  if (!parsed.data.guideDocUrl || !parsed.data.guideSubject) {
    warnings.push(
      "Sin correo guía: al asignarse solo se enviará la confirmación.",
    );
  }
  const reading = await prisma.reading.create({
    data: { courseId: id, ...parsed.data },
  });
  return NextResponse.json({ id: reading.id, warnings }, { status: 201 });
}
