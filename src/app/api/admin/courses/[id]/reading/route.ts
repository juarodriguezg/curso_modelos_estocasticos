import { type NextRequest, NextResponse } from "next/server";
import { assertCourseWritable } from "@/lib/courses";
import { parseReadingSettings } from "@/lib/lecturas/validacion";
import { adminReadingView } from "@/lib/lecturas/vistas";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// GET - Lectura del curso: datos (libro, pasajes, lineamientos, correo del
// grupo), cronograma con su estado, pesos, registro de eventos y correos.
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

// PUT - Guarda los datos de lectura del curso: { bookName, bookUrl,
// passagesUrl?, guidelinesUrl?, groupEmail? } (un libro por curso).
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

  const parsed = parseReadingSettings(await req.json().catch(() => ({})));
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.errors.join(" ") },
      { status: 400 },
    );
  }
  await prisma.courseReading.upsert({
    where: { courseId: id },
    create: { courseId: id, ...parsed.data },
    update: parsed.data,
  });
  return NextResponse.json({ ok: true });
}
