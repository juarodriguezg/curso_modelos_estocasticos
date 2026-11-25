import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { EMAIL } from "./config";

// Cola de correos que vacía el relé de Apps Script (modelo pull): en cada tick
// el relé reclama un lote, lo envía con GmailApp y confirma cuáles salieron.

// Autenticación del relé: Authorization: Bearer $RELAY_SECRET.
export function isRelayRequest(req: NextRequest): boolean {
  const secret = process.env.RELAY_SECRET;
  const given = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface OutgoingEmail {
  id: string;
  to: string; // vacío = la cuenta del relé (avisos al curso en copia oculta)
  bcc: string | null;
  subject: string;
  html: string;
  docUrl: string | null; // correo guía: el relé lee este archivo de Drive
}

// Reclama hasta BATCH correos pendientes (o cuyo lease venció sin confirmar)
// y los marca SENDING por LEASE_MINUTES. FOR UPDATE SKIP LOCKED evita que dos
// ticks simultáneos tomen el mismo correo.
export function claimEmails(now = new Date()): Promise<OutgoingEmail[]> {
  return prisma.$transaction(async (tx) => {
    // Reservados que nunca se confirmaron y ya agotaron sus intentos.
    await tx.emailOutbox.updateMany({
      where: {
        status: "SENDING",
        leaseUntil: { lt: now },
        attempts: { gte: EMAIL.MAX_ATTEMPTS },
      },
      data: { status: "ERROR", lastError: "Sin confirmación del relé" },
    });
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "EmailOutbox"
      WHERE (status = 'PENDING' OR (status = 'SENDING' AND "leaseUntil" < ${now}))
        AND attempts < ${EMAIL.MAX_ATTEMPTS}
      ORDER BY "createdAt"
      LIMIT ${EMAIL.BATCH}
      FOR UPDATE SKIP LOCKED`;
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    await tx.emailOutbox.updateMany({
      where: { id: { in: ids } },
      data: {
        status: "SENDING",
        leaseUntil: new Date(now.getTime() + EMAIL.LEASE_MINUTES * 60_000),
        attempts: { increment: 1 },
      },
    });
    return tx.emailOutbox.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        to: true,
        bcc: true,
        subject: true,
        html: true,
        docUrl: true,
      },
      orderBy: { createdAt: "asc" },
    });
  });
}

// Resultado del envío: los enviados pasan a SENT; los fallidos vuelven a
// PENDING para reintentar, o a ERROR tras MAX_ATTEMPTS intentos.
export async function ackEmails(
  sent: string[],
  failed: { id: string; error: string }[],
  now = new Date(),
): Promise<void> {
  if (sent.length > 0) {
    await prisma.emailOutbox.updateMany({
      where: { id: { in: sent }, status: "SENDING" },
      data: { status: "SENT", sentAt: now, leaseUntil: null },
    });
  }
  for (const f of failed) {
    const email = await prisma.emailOutbox.findUnique({ where: { id: f.id } });
    if (!email || email.status !== "SENDING") continue;
    await prisma.emailOutbox.update({
      where: { id: f.id },
      data: {
        status: email.attempts >= EMAIL.MAX_ATTEMPTS ? "ERROR" : "PENDING",
        leaseUntil: null,
        lastError: String(f.error).slice(0, 500),
      },
    });
  }
}

// Borra los correos enviados hace más de PURGE_SENT_DAYS días.
export async function purgeSentEmails(now = new Date()): Promise<number> {
  const { count } = await prisma.emailOutbox.deleteMany({
    where: {
      status: "SENT",
      sentAt: {
        lt: new Date(now.getTime() - EMAIL.PURGE_SENT_DAYS * 86_400_000),
      },
    },
  });
  return count;
}
