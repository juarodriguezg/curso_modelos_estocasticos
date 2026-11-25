import { type NextRequest, NextResponse } from "next/server";
import { assertCourseWritable } from "@/lib/courses";
import { adminReadingView } from "@/lib/lecturas/vistas";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// GET - Lectura del curso: libro, capítulos con su sorteo, pesos y correos.
export async function GET(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    const view = await adminReadingView(id);
    if (!view) {
      return NextResponse.json(
        { error: "Curso no encontrado" },
        { status: 404 },
      );
    }
    return NextResponse.json(view);
  } catch (error) {
    console.error("Error cargando la lectura del curso:", error);
    return NextResponse.json(
      { error: "Error cargando la lectura del curso" },
      { status: 500 },
    );
  }
}

// PUT - Asigna el libro del curso (RF-LEC-01): { materialId } o
// { materialId: null } para quitarlo. No se puede cambiar si ya hubo sorteos.
export async function PUT(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;

  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) {
    return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
  }
  const readOnly = assertCourseWritable(course);
  if (readOnly) return readOnly;

  const body = await req.json().catch(() => ({}));
  const materialId =
    typeof body.materialId === "string" && body.materialId
      ? body.materialId
      : null;

  const processes = await prisma.chapterProcess.count({
    where: { courseId: id },
  });
  if (processes > 0) {
    return NextResponse.json(
      {
        error:
          "El curso ya tiene sorteos de capítulos; no se puede cambiar el libro",
      },
      { status: 409 },
    );
  }

  if (!materialId) {
    await prisma.courseReading.deleteMany({ where: { courseId: id } });
    return NextResponse.json({ ok: true });
  }
  const material = await prisma.material.findUnique({
    where: { id: materialId },
  });
  if (!material) {
    return NextResponse.json({ error: "Libro no encontrado" }, { status: 404 });
  }
  await prisma.courseReading.upsert({
    where: { courseId: id },
    create: { courseId: id, materialId },
    update: { materialId },
  });
  return NextResponse.json({ ok: true });
}
