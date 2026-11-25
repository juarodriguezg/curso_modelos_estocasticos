import { createHmac, timingSafeEqual } from "node:crypto";

// Enlaces firmados de los correos de turno ("Acepto" / "No acepto"), que
// reemplazan al Google Form. El token lleva el candidato, la acción y el
// vencimiento; la firma (HMAC-SHA256 con READING_LINK_SECRET) impide alterarlos.
// Sin READING_LINK_SECRET los enlaces quedan desactivados y el estudiante
// responde solo con su sesión en /lecturas.

export type LinkAction = "accept" | "reject";

export interface LinkPayload {
  c: string; // ChapterCandidate.id
  a: LinkAction;
  e: number; // vencimiento (ms epoch) = turnExpiresAt del candidato
}

function secret(): string | null {
  return process.env.READING_LINK_SECRET || null;
}

export function linksEnabled(): boolean {
  return secret() !== null;
}

function sign(data: string, key: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

export function signLink(payload: LinkPayload): string | null {
  const key = secret();
  if (!key) return null;
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data, key)}`;
}

// Devuelve el contenido si la firma es válida y no venció; null en otro caso.
export function verifyLink(
  token: unknown,
  now: Date = new Date(),
): LinkPayload | null {
  const key = secret();
  if (!key || typeof token !== "string") return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expected = Buffer.from(sign(data, key));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString());
    if (
      typeof payload?.c !== "string" ||
      (payload.a !== "accept" && payload.a !== "reject") ||
      typeof payload.e !== "number" ||
      payload.e <= now.getTime()
    ) {
      return null;
    }
    return payload as LinkPayload;
  } catch {
    return null;
  }
}
