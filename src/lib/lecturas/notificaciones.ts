import type { Prisma } from "@prisma/client";
import type { Email } from "./correos";

type Tx = Prisma.TransactionClient;

export type NotificationType =
  | "READING_DRAW"
  | "READING_TURN"
  | "READING_OPEN"
  | "READING_ASSIGNED";

// Aviso dentro de la plataforma para varios usuarios (RNF-LEC-02).
export async function notify(
  tx: Tx,
  userIds: string[],
  n: { type: NotificationType; title: string; body: string; link?: string },
): Promise<void> {
  if (userIds.length === 0) return;
  await tx.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link ?? "/lecturas",
    })),
  });
}

// Encola un correo; lo envía el relé de Apps Script. `to` vacío = la propia
// cuenta del relé (avisos en copia oculta). Con `docUrl`, el cuerpo es ese
// archivo de Drive (correo guía) y el relé lo lee al enviar.
export async function enqueueEmail(
  tx: Tx,
  email: Email & { to: string; bcc?: string[]; docUrl?: string | null },
): Promise<void> {
  const bcc = [...new Set(email.bcc?.filter(Boolean) ?? [])];
  if (!email.to && bcc.length === 0) return;
  await tx.emailOutbox.create({
    data: {
      to: email.to,
      bcc: bcc.length > 0 ? bcc.join(",") : null,
      subject: email.subject,
      html: email.html,
      docUrl: email.docUrl ?? null,
    },
  });
}

// Destino de un aviso a todo el curso: la lista de correo del grupo (antes
// CORREO_GRUPO) con copia oculta a `alsoBcc`; sin lista, copia oculta a todos
// los estudiantes activos.
export function courseRecipients(
  groupEmail: string | null | undefined,
  studentEmails: string[],
  alsoBcc: string[] = [],
): { to: string; bcc: string[] } {
  return groupEmail
    ? { to: groupEmail, bcc: alsoBcc }
    : { to: "", bcc: [...studentEmails, ...alsoBcc] };
}
