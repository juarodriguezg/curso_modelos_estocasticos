import { type NextRequest, NextResponse } from "next/server";
import { readingErrorResponse } from "@/lib/lecturas/http";
import {
  discardDraft,
  markOutcome,
  publish,
  regenerateDraft,
} from "@/lib/lecturas/proceso";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string; pid: string }> };

const ACTIONS = [
  "regenerate",
  "publish",
  "discard",
  "completed",
  "failed",
] as const;
type Action = (typeof ACTIONS)[number];

// PUT - Acción sobre la lista de un capítulo:
// { action: "regenerate" | "publish" | "discard" | "completed" | "failed" }.
export async function PUT(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { id, pid } = await params;
  try {
    const process = await prisma.chapterProcess.findUnique({
      where: { id: pid },
    });
    if (!process || process.courseId !== id) {
      return NextResponse.json(
        { error: "Proceso no encontrado" },
        { status: 404 },
      );
    }
    const body = await req.json().catch(() => ({}));
    const action = body.action as Action;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
    }

    if (action === "regenerate") await regenerateDraft(pid);
    else if (action === "publish") await publish(pid);
    else if (action === "discard") await discardDraft(pid);
    else
      await markOutcome(pid, action === "completed" ? "COMPLETED" : "FAILED");

    return NextResponse.json({ ok: true });
  } catch (error) {
    return readingErrorResponse(error, "Error actualizando la lista");
  }
}
