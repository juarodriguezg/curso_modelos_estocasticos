import { requireAdminPage } from "@/lib/session";
import TopicEditorClient from "./TopicEditorClient";

// Server Component "portero": valida rol admin en el servidor antes de renderizar.
export default async function TopicEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  return <TopicEditorClient id={id} />;
}
