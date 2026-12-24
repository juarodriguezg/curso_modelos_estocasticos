"use client";

import { Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { AdminShell, EmptyState, inputClass, inputStyle } from "../AdminShell";
import { adminFetch } from "../adminApi";

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: string;
  courses: string[];
}

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  teacher: "Profesor",
  student: "Estudiante",
};

// Usuarios del sitio (antes en la pestaña "Usuarios" de /perfil). Los
// estudiantes se crean al matricularlos en un curso (pestaña Cursos).
export default function UsersClient({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const { toast } = useToast();
  const { confirm, dialog } = useConfirm();
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");

  const load = useCallback(async () => {
    const { ok, data } = await adminFetch<{ users: UserRow[] }>(
      "/api/admin/list-users",
    );
    if (ok) setUsers(data.users);
    else toast(data.error || "Error al cargar usuarios", "error");
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    return (users ?? []).filter((u) => {
      if (role && u.role !== role) return false;
      if (!q) return true;
      const text = `${u.name ?? ""} ${u.email} ${u.courses.join(" ")}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return text.includes(q);
    });
  }, [users, query, role]);

  const remove = async (u: UserRow) => {
    const ok = await confirm({
      title: `¿Eliminar a ${u.name || u.email}?`,
      body: (
        <>
          Se borra la cuenta <strong>{u.email}</strong>.
          {u.courses.length > 0 &&
            ` Está matriculado en ${u.courses.length} curso(s); para retirarlo de un curso basta con desactivar su matrícula.`}{" "}
          No se puede deshacer.
        </>
      ),
      confirmLabel: "Eliminar cuenta",
      tone: "danger",
    });
    if (!ok) return;
    const { ok: done, data } = await adminFetch(
      `/api/admin/delete-user?id=${u.id}`,
      { method: "DELETE" },
    );
    if (done) {
      toast("Usuario eliminado", "success");
      setUsers((prev) => prev?.filter((x) => x.id !== u.id) ?? null);
    } else toast(data.error || "Error al eliminar", "error");
  };

  return (
    <AdminShell
      title="Usuarios"
      subtitle={
        <>
          Cuentas del sitio. Los estudiantes se crean al matricularlos en un
          curso desde la pestaña{" "}
          <Link
            href="/admin/dashboard/cursos"
            className="underline"
            style={{ color: "var(--color-accent)" }}
          >
            Cursos
          </Link>
          .
        </>
      }
    >
      <div className="flex gap-3 flex-wrap mb-4">
        <label className="relative flex-grow max-w-md">
          <span className="sr-only">Buscar usuarios</span>
          <Search
            className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--color-text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nombre, correo o curso"
            className={`${inputClass} pl-8`}
            style={inputStyle}
          />
        </label>
        <select
          aria-label="Filtrar por rol"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="p-2 border rounded text-sm"
          style={inputStyle}
        >
          <option value="">Todos los roles</option>
          {Object.entries(ROLE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {users === null ? (
        <EmptyState>Cargando usuarios...</EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState>No hay usuarios con ese filtro.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-xs"
                style={{ color: "var(--color-text-muted)" }}
              >
                <th className="px-4 py-3 font-medium">Usuario</th>
                <th className="px-4 py-3 font-medium">Rol</th>
                <th className="px-4 py-3 font-medium">Cursos activos</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {visible.map((u) => (
                <tr
                  key={u.id}
                  className="border-t"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <td className="px-4 py-3">
                    <div style={{ color: "var(--color-text-dark)" }}>
                      {u.name || "(Sin nombre)"}
                    </div>
                    <div
                      className="text-xs"
                      style={{ color: "var(--color-text-muted)" }}
                    >
                      {u.email}
                    </div>
                  </td>
                  <td
                    className="px-4 py-3"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    {ROLE_LABEL[u.role] ?? u.role}
                  </td>
                  <td
                    className="px-4 py-3 text-xs"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    {u.courses.length > 0 ? u.courses.join(" · ") : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.id !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => remove(u)}
                        className="btn btn-ghost text-xs"
                        style={{ color: "var(--color-error)" }}
                        aria-label={`Eliminar a ${u.email}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Eliminar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p
            className="text-xs px-4 py-2 border-t"
            style={{
              color: "var(--color-text-muted)",
              borderColor: "var(--color-border)",
            }}
          >
            {visible.length} de {users.length} usuarios
          </p>
        </div>
      )}
      {dialog}
    </AdminShell>
  );
}
