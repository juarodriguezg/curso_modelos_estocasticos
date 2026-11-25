import { requireAdminPage } from "@/lib/session";
import BooksClient from "./BooksClient";

// Server Component "portero": valida rol admin en el servidor antes de renderizar.
export default async function BooksPage() {
  await requireAdminPage();
  return <BooksClient />;
}
