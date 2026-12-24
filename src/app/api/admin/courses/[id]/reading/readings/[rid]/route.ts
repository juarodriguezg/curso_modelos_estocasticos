import { type NextRequest, NextResponse } from "next/server";
import { assertCourseWritable } from "@/lib/courses";
import { scheduleWarnings } from "@/lib/lecturas/advertencias";
import { scheduleContext } from "@/lib/lecturas/contexto";
import { parseReadingInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string; rid: string }> };

async function findReading(id: string, rid: string) {
  const reading = await prisma.reading.findUnique({
    where: { id: rid },
    include: { course: true, _count: { select: { candidates: true } } },
  });
  return reading && reading.courseId === id ? reading : null;
}

// PUT - Edita una lectura mientras siga programada (aún no sorteada).
export async function PUT(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, rid } = await params;
  const reading = await findReading(id, rid);
  if (!reading) {
    return NextResponse.json(
      { error: "Lectura no encontrada" },
      { status: 404 },
    );
  }
  const readOnly = assertCourseWritable(reading.course);
  if (readOnly) return readOnly;
  if (reading.status !== "SCHEDULED") {
    return NextResponse.json(
      { error: "Solo se puede editar una lectura que aún no se sorteó" },
      { status: 409 },
    );
  }
  const parsed = parseReadingInput(await req.json().catch(() => ({})));
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.errors.join(" ") },
      { status: 400 },
    );
  }
  // Condición en el WHERE: si el tick la lanzó mientras tanto, no se edita.
  const { count } = await prisma.reading.updateMany({
    where: { id: rid, status: "SCHEDULED" },
    data: parsed.data,
  });
  if (count === 0) {
    return NextResponse.json(
      { error: "La lectura ya se sorteó; recarga la página" },
      { status: 409 },
    );
  }
  const ctx = await scheduleContext(id);
  const warnings = [
    ...(ctx.period ? scheduleWarnings(parsed.data, ctx.period) : []),
    ...ctx.warnings,
  ];
  return NextResponse.json({ ok: true, warnings });
}

// DELETE - Quita una lectura del cronograma si nunca se sorteó.
export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, rid } = await params;
  const reading = await findReading(id, rid);
  if (!reading) {
    return NextResponse.json(
      { error: "Lectura no encontrada" },
      { status: 404 },
    );
  }
  const readOnly = assertCourseWritable(reading.course);
  if (readOnly) return readOnly;
  if (reading._count.candidates > 0) {
    return NextResponse.json(
      { error: "La lectura ya se sorteó; cancélala en vez de eliminarla" },
      { status: 409 },
    );
  }
  const { count } = await prisma.reading.deleteMany({
    where: { id: rid, status: { in: ["SCHEDULED", "SKIPPED", "CANCELLED"] } },
  });
  if (count === 0) {
    return NextResponse.json(
      { error: "La lectura ya se sorteó" },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true });
}
