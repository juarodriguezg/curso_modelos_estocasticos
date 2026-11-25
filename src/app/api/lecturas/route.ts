import { type NextRequest, NextResponse } from "next/server";
import { studentReadingsView } from "@/lib/lecturas/vistas";
import { requireUser } from "@/lib/session";

// GET - Lecturas de mis cursos: capítulos, listas publicadas, mi turno y los
// capítulos abiertos (RF-ACC-02: solo cursos donde estoy matriculado).
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json(await studentReadingsView(auth.user.id));
  } catch (error) {
    console.error("Error cargando lecturas:", error);
    return NextResponse.json(
      { error: "Error cargando lecturas" },
      { status: 500 },
    );
  }
}
