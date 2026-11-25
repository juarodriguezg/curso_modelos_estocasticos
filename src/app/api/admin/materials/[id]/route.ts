import { type NextRequest, NextResponse } from "next/server";
import { parseMaterialInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// GET - Libro con sus capítulos y los cursos que lo usan.
export async function GET(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const material = await prisma.material.findUnique({
    where: { id },
    include: {
      chapters: {
        orderBy: [{ order: "asc" }, { startPage: "asc" }],
        include: { _count: { select: { processes: true } } },
      },
      courseReadings: {
        include: {
          course: {
            include: {
              subject: { select: { code: true } },
              period: { select: { name: true } },
            },
          },
        },
      },
    },
  });
  if (!material) {
    return NextResponse.json({ error: "Libro no encontrado" }, { status: 404 });
  }
  return NextResponse.json({
    material: {
      id: material.id,
      name: material.name,
      url: material.url,
      chapters: material.chapters.map(({ _count, ...c }) => ({
        ...c,
        processCount: _count.processes,
      })),
      courses: material.courseReadings.map((r) => ({
        id: r.course.id,
        label: `${r.course.subject.code} · ${r.course.period.name} · Grupo ${r.course.group}`,
      })),
    },
  });
}

// PUT - Edita nombre y enlace.
export async function PUT(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    const parsed = parseMaterialInput(await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const material = await prisma.material.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ material });
  } catch (error) {
    console.error("Error editando libro:", error);
    return NextResponse.json(
      { error: "Error editando libro" },
      { status: 500 },
    );
  }
}

// DELETE - Solo si ningún curso lo usa ni tiene sorteos.
export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const [courses, processes] = await Promise.all([
    prisma.courseReading.count({ where: { materialId: id } }),
    prisma.chapterProcess.count({ where: { chapter: { materialId: id } } }),
  ]);
  if (courses > 0 || processes > 0) {
    return NextResponse.json(
      {
        error:
          "El libro está asignado a cursos o tiene sorteos; no se puede eliminar",
      },
      { status: 409 },
    );
  }
  await prisma.material.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
