import { type NextRequest, NextResponse } from "next/server";
import { parseMaterialInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

// Libros de la biblioteca (versión mínima del módulo 4.2: nombre y enlace).

// GET - Libros con su número de capítulos y de cursos que los usan.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const materials = await prisma.material.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { chapters: true, courseReadings: true } } },
    });
    return NextResponse.json({
      materials: materials.map(({ _count, ...m }) => ({
        ...m,
        chapterCount: _count.chapters,
        courseCount: _count.courseReadings,
      })),
    });
  } catch (error) {
    console.error("Error listando libros:", error);
    return NextResponse.json(
      { error: "Error listando libros" },
      { status: 500 },
    );
  }
}

// POST - Crea un libro: { name, url }.
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const parsed = parseMaterialInput(await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const material = await prisma.material.create({ data: parsed.data });
    return NextResponse.json({ material }, { status: 201 });
  } catch (error) {
    console.error("Error creando libro:", error);
    return NextResponse.json({ error: "Error creando libro" }, { status: 500 });
  }
}
