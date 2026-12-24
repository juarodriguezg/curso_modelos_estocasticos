import { requireAdminPage } from "@/lib/session";
import TopicsClient from "./TopicsClient";

// Server Component "portero": valida rol admin en el servidor antes de renderizar.
export default async function TopicsPage() {
  await requireAdminPage();
  return <TopicsClient />;
}
