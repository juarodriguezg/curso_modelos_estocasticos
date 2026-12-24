import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/session";
import { AdminFrame } from "./AdminShell";

// Marco común del panel de administración. Valida en el servidor que la
// sesión sea de un administrador antes de mostrar cualquier página del panel
// (cada página lo vuelve a validar por si se renderiza sola).
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireAdminPage();
  return <AdminFrame userName={user.name ?? user.email}>{children}</AdminFrame>;
}
