import { NextResponse } from "next/server";
import { ReadingError } from "./proceso";

// Respuesta JSON para un error de las rutas de lecturas: los ReadingError
// llevan su código (400/403/404/409); el resto es un 500 registrado.
export function readingErrorResponse(
  error: unknown,
  context: string,
): NextResponse {
  if (error instanceof ReadingError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }
  console.error(`${context}:`, error);
  return NextResponse.json({ error: context }, { status: 500 });
}

// Entero positivo de un campo de formulario (páginas, orden).
export function parsePositiveInt(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
}
