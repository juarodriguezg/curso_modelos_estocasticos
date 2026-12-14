import { type NextRequest, NextResponse } from "next/server";
import { assertCourseWritable } from "@/lib/courses";
import { parseScheduleCsv } from "@/lib/lecturas/importar";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

const MAX_BYTES = 200_000;

const key = (name: string, drawAt: Date) =>
  `${name.trim().toLowerCase()}|${drawAt.getTime()}`;

// POST - Programa el cronograma del semestre desde un CSV con las columnas de
// la hoja "Planificación": { csv, commit }. Con commit=false solo devuelve la
// vista previa (cada fila: ok, error o duplicada); con commit=true crea las
// lecturas válidas y no duplicadas. Una lectura es duplicada si el curso ya
// tiene una con el mismo nombre y fecha de sorteo, o si se repite en el CSV.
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

  const body = await req.json().catch(() => ({}));
  if (typeof body.csv !== "string" || !body.csv.trim()) {
    return NextResponse.json(
      { error: "Falta el archivo CSV" },
      { status: 400 },
    );
  }
  if (body.csv.length > MAX_BYTES) {
    return NextResponse.json(
      { error: "El CSV es demasiado grande (máximo 200 KB)" },
      { status: 400 },
    );
  }

  const parsed = parseScheduleCsv(body.csv);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.reading.findMany({
    where: { courseId: id, status: { not: "CANCELLED" } },
    select: { name: true, drawAt: true },
  });
  const seen = new Set(existing.map((r) => key(r.name, r.drawAt)));
  const now = new Date();

  const rows = parsed.rows.map((row) => {
    if (!row.result.ok) {
      return {
        line: row.line,
        name: row.name,
        input: row.input,
        status: "error" as const,
        messages: row.result.errors,
      };
    }
    const k = key(row.result.data.name, row.result.data.drawAt);
    if (seen.has(k)) {
      return {
        line: row.line,
        name: row.name,
        input: row.input,
        status: "duplicate" as const,
        messages: ["Ya existe una lectura con ese nombre y fecha de sorteo"],
      };
    }
    seen.add(k);
    const messages: string[] = [];
    if (row.result.data.drawAt <= now) {
      messages.push(
        "La fecha del sorteo ya pasó: se lanzará en el próximo tick si sus plazos siguen vigentes",
      );
    }
    if (!row.result.data.guideDocUrl || !row.result.data.guideSubject) {
      messages.push("Sin correo guía");
    }
    return {
      line: row.line,
      name: row.name,
      input: row.input,
      status: "ok" as const,
      messages,
      data: row.result.data,
    };
  });

  const valid = rows.filter((r) => r.status === "ok");
  let created = 0;
  if (body.commit === true && valid.length > 0) {
    const result = await prisma.reading.createMany({
      data: valid.map((r) => ({ courseId: id, ...r.data })),
    });
    created = result.count;
  }

  return NextResponse.json({
    rows: rows.map(({ data: _data, ...r }) => r),
    ignoredColumns: parsed.ignoredColumns,
    valid: valid.length,
    created,
  });
}
