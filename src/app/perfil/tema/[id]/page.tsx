import { redirect } from "next/navigation";

// El editor de contenido se movió al panel de administración. Esta ruta se
// mantiene para que los enlaces guardados sigan funcionando.
export default async function LegacyTopicEditor({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/dashboard/temas/${id}`);
}
