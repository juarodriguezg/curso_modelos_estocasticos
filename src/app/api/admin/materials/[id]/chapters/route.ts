import { Prisma } from "@prisma/client";
import { type NextRequest, NextResponse } from "next/server";
import { parseChapterInput } from "@/lib/lecturas/validacion";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

// POST - Agrega un capítulo al libro.
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    const parsed = parseChapterInput(await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const chapter = await prisma.chapter.create({
      data: { ...parsed.data, materialId: id },
    });
    return NextResponse.json({ chapter }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe un capítulo con ese nombre en el libro" },
          { status: 409 },
        );
      }
      if (error.code === "P2003") {
        return NextResponse.json(
          { error: "Libro no encontrado" },
          { status: 404 },
        );
      }
    }
    console.error("Error creando capítulo:", error);
    return NextResponse.json(
      { error: "Error creando capítulo" },
      { status: 500 },
    );
  }
}
