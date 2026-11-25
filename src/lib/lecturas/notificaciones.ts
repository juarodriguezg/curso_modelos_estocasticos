import type { Prisma } from "@prisma/client";
import type { Email } from "./correos";

type Tx = Prisma.TransactionClient;

export type NotificationType =
  | "READING_LIST"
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

// Encola un correo ya renderizado; lo envía el relé de Apps Script.
// `to` vacío = el remitente (la cuenta del relé); se usa para los avisos a todo
// el curso, que van en copia oculta para no exponer los correos de los demás.
export async function enqueueEmail(
  tx: Tx,
  email: Email & { to: string; bcc?: string[] },
): Promise<void> {
  const bcc = email.bcc?.filter(Boolean) ?? [];
  if (!email.to && bcc.length === 0) return;
  await tx.emailOutbox.create({
    data: {
      to: email.to,
      bcc: bcc.length > 0 ? bcc.join(",") : null,
      subject: email.subject,
      html: email.html,
    },
  });
}
