import { Prisma } from "@prisma/client";
import { type NextRequest, NextResponse } from "next/server";
import { parseChapterInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string; chapterId: string }> };

async function findChapter(id: string, chapterId: string) {
  const chapter = await prisma.chapter.findUnique({ where: { id: chapterId } });
  return chapter && chapter.materialId === id ? chapter : null;
}

// PUT - Edita el capítulo.
export async function PUT(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, chapterId } = await params;
  if (!(await findChapter(id, chapterId))) {
    return NextResponse.json(
      { error: "Capítulo no encontrado" },
      { status: 404 },
    );
  }
  try {
    const parsed = parseChapterInput(await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const chapter = await prisma.chapter.update({
      where: { id: chapterId },
      data: parsed.data,
    });
    return NextResponse.json({ chapter });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe un capítulo con ese nombre en el libro" },
        { status: 409 },
      );
    }
    console.error("Error editando capítulo:", error);
    return NextResponse.json(
      { error: "Error editando capítulo" },
      { status: 500 },
    );
  }
}

// DELETE - Solo si el capítulo no tiene sorteos.
export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, chapterId } = await params;
  if (!(await findChapter(id, chapterId))) {
    return NextResponse.json(
      { error: "Capítulo no encontrado" },
      { status: 404 },
    );
  }
  const processes = await prisma.chapterProcess.count({ where: { chapterId } });
  if (processes > 0) {
    return NextResponse.json(
      { error: "El capítulo tiene sorteos; no se puede eliminar" },
      { status: 409 },
    );
  }
  await prisma.chapter.delete({ where: { id: chapterId } });
  return NextResponse.json({ ok: true });
}
