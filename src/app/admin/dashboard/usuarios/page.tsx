import { requireAdminPage } from "@/lib/session";
import UsersClient from "./UsersClient";

// Server Component "portero": valida rol admin en el servidor antes de renderizar.
export default async function UsersPage() {
  const user = await requireAdminPage();
  return <UsersClient currentUserId={user.id} />;
}
