import { isSafeLinkUrl } from "@/lib/url";
import { parsePositiveInt } from "./http";

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

// Libro: nombre y enlace (versión mínima del módulo 4.2).
export function parseMaterialInput(
  body: Record<string, unknown>,
): Parsed<{ name: string; url: string }> {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!name) return { ok: false, error: "El nombre del libro es obligatorio" };
  if (!url || !isSafeLinkUrl(url)) {
    return {
      ok: false,
      error: "El enlace debe ser http(s) o una ruta del sitio",
    };
  }
  return { ok: true, data: { name, url } };
}

// Capítulo: nombre, página inicial y final, orden opcional (RF-LEC-02).
export function parseChapterInput(
  body: Record<string, unknown>,
): Parsed<{ name: string; startPage: number; endPage: number; order: number }> {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const startPage = parsePositiveInt(body.startPage);
  const endPage = parsePositiveInt(body.endPage);
  const order =
    body.order === undefined || body.order === "" || body.order === 0
      ? 0
      : parsePositiveInt(body.order);
  if (!name)
    return { ok: false, error: "El nombre del capítulo es obligatorio" };
  if (!startPage || !endPage) {
    return { ok: false, error: "Las páginas deben ser enteros positivos" };
  }
  if (startPage > endPage) {
    return {
      ok: false,
      error: "La página inicial no puede ser mayor que la final",
    };
  }
  if (order === null)
    return { ok: false, error: "El orden debe ser un entero positivo" };
  return { ok: true, data: { name, startPage, endPage, order } };
}
