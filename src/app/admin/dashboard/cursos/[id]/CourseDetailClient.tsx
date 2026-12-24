"use client";

import { BookOpen, FileText, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import HelpTip from "@/components/ui/HelpTip";
import { AdminShell, EmptyState, StatusBadge } from "../../AdminShell";
import { adminFetch, type Course, type Period } from "../../adminApi";
import CourseReading from "./CourseReading";
import CourseStudents from "./CourseStudents";
import CourseTopics from "./CourseTopics";

const TABS = [
  { key: "estudiantes", label: "Estudiantes", icon: Users },
  { key: "temas", label: "Temas", icon: FileText },
  { key: "lecturas", label: "Lecturas", icon: BookOpen },
] as const;
type Tab = (typeof TABS)[number]["key"];

// Detalle de un curso: datos y estado (RF-CUR-05, 08, 09, 11) arriba y, en
// pestañas, estudiantes (RF-CUR-02, 04), temario heredado de la asignatura
// (RF-CUR-03) y lecturas (4.5). La pestaña queda en la URL (?tab=lecturas).
export default function CourseDetailClient({ courseId }: { courseId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [course, setCourse] = useState<Course | null>(null);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ group: "", periodId: "" });
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("estudiantes");
  const { confirm, dialog } = useConfirm();

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (TABS.some((x) => x.key === t)) setTab(t as Tab);
  }, []);

  const selectTab = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
  };

  const load = useCallback(async () => {
    const { ok, data } = await adminFetch<{ course: Course }>(
      `/api/admin/courses/${courseId}`,
    );
    if (ok) setCourse(data.course);
    else toast(data.error || "Error al cargar el curso", "error");
  }, [courseId, toast]);

  useEffect(() => {
    load();
    adminFetch<{ periods: Period[] }>("/api/admin/periods").then(
      ({ ok, data }) => ok && setPeriods(data.periods),
    );
  }, [load]);

  if (!course) {
    return (
      <AdminShell
        title="Curso"
        breadcrumbs={[{ label: "Cursos", href: "/admin/dashboard/cursos" }]}
      >
        <EmptyState>Cargando curso...</EmptyState>
      </AdminShell>
    );
  }

  const readOnly = course.status === "FINALIZED";

  const action = async (
    path: string,
    method: string,
    success: string,
    body?: unknown,
  ) => {
    setBusy(true);
    const { ok, data } = await adminFetch(
      `/api/admin/courses/${courseId}${path}`,
      { method, body: body ? JSON.stringify(body) : undefined },
    );
    setBusy(false);
    if (!ok) {
      toast(data.error || "No se pudo completar la acción", "error");
      return false;
    }
    toast(success, "success");
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await action("", "PUT", "Curso actualizado", form)) {
      setEditing(false);
      load();
    }
  };

  const handleFinalize = async () => {
    const ok = await confirm({
      title: "¿Finalizar el curso?",
      body: "Quedará en solo lectura (estudiantes, temas y lecturas) hasta que lo reactives.",
      confirmLabel: "Finalizar curso",
    });
    if (!ok) return;
    if (await action("/finalize", "POST", "Curso finalizado")) load();
  };

  const handleReactivate = async () => {
    const ok = await confirm({
      title: "¿Reactivar el curso?",
      body: "Volverá a permitir cambios y el sistema no lo finalizará automáticamente.",
      confirmLabel: "Reactivar",
    });
    if (!ok) return;
    if (await action("/reactivate", "POST", "Curso reactivado")) load();
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: `¿Eliminar el curso ${course.label}?`,
      body: "Se borran sus matrículas, su configuración del temario y sus lecturas.",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    if (await action("", "DELETE", "Curso eliminado")) {
      router.push("/admin/dashboard/cursos");
    }
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/export`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") ?? ""}`,
        },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast(data.error || "Error al exportar", "error");
        return;
      }
      const blob = await res.blob();
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ??
        "curso.xlsx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      toast("Curso exportado", "success");
      load();
    } finally {
      setBusy(false);
    }
  };

  const handlePurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      await action("/purge", "POST", "Datos del curso purgados", {
        confirmation,
      })
    ) {
      setConfirmation("");
      load();
    }
  };

  const actions = (
    <>
      <HelpTip id="cicloCurso" />
      {!readOnly && (
        <>
          <button
            type="button"
            className="btn btn-ghost text-sm"
            onClick={() => {
              setForm({ group: course.group, periodId: course.period.id });
              setEditing(true);
            }}
          >
            Editar
          </button>
          <button
            type="button"
            className="btn btn-primary text-sm"
            disabled={busy}
            onClick={handleFinalize}
          >
            Finalizar curso
          </button>
        </>
      )}
      {readOnly && !course.purgedAt && (
        <button
          type="button"
          className="btn btn-primary text-sm"
          disabled={busy}
          onClick={handleReactivate}
        >
          Reactivar
        </button>
      )}
      <button
        type="button"
        className="btn text-sm"
        style={{ background: "var(--color-error)", color: "white" }}
        disabled={busy}
        onClick={handleDelete}
      >
        Eliminar
      </button>
    </>
  );

  return (
    <AdminShell
      breadcrumbs={[
        { label: "Cursos", href: "/admin/dashboard/cursos" },
        { label: course.label },
      ]}
      title={
        <span className="flex items-center gap-2 flex-wrap">
          {course.subject.name} · Grupo {course.group}{" "}
          <StatusBadge status={course.status} />
        </span>
      }
      subtitle={
        <>
          {course.subject.code} · {course.period.name} ·{" "}
          {course.period.startDate} a {course.period.endDate} ·{" "}
          {course.activeStudents}{" "}
          {course.activeStudents === 1
            ? "estudiante activo"
            : "estudiantes activos"}
          {readOnly && (
            <span
              className="block mt-1"
              style={{ color: "var(--color-warning)" }}
            >
              Curso finalizado: solo lectura.
              {course.purgedAt ? " Sus datos fueron purgados." : ""}
            </span>
          )}
        </>
      }
      actions={actions}
    >
      {(editing || (readOnly && !course.purgedAt)) && (
        <section className="card p-5 mb-6" aria-label="Datos del curso">
          {editing && (
            <form
              onSubmit={handleSave}
              className="grid gap-3 sm:grid-cols-3 items-end"
            >
              <div>
                <label htmlFor="e-group" className="block text-sm mb-1">
                  Grupo
                </label>
                <input
                  id="e-group"
                  required
                  maxLength={20}
                  value={form.group}
                  onChange={(e) => setForm({ ...form, group: e.target.value })}
                  className="w-full p-2 border rounded text-sm"
                  style={{ borderColor: "var(--color-border)" }}
                />
              </div>
              <div>
                <label htmlFor="e-period" className="block text-sm mb-1">
                  Periodo
                </label>
                <select
                  id="e-period"
                  value={form.periodId}
                  onChange={(e) =>
                    setForm({ ...form, periodId: e.target.value })
                  }
                  className="w-full p-2 border rounded text-sm"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-ghost text-sm"
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary text-sm"
                  disabled={busy}
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          {readOnly && !course.purgedAt && (
            <div
              className="mt-4 pt-4 border-t grid gap-3"
              style={{ borderColor: "var(--color-border)" }}
            >
              <div className="flex items-center gap-3 flex-wrap">
                <HelpTip id="cicloCurso" />
                <button
                  type="button"
                  className="btn btn-primary text-sm"
                  disabled={busy}
                  onClick={handleExport}
                >
                  Exportar a Excel
                </button>
                <span
                  className="text-xs"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  {course.exportedAt
                    ? `Última exportación: ${new Date(course.exportedAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })}`
                    : "Debes exportar el curso antes de purgarlo."}
                </span>
              </div>
              {course.exportedAt && (
                <form
                  onSubmit={handlePurge}
                  className="grid gap-2"
                  aria-label="Purgar datos del curso"
                >
                  <label htmlFor="purge-confirm" className="text-sm">
                    Purgar borra las matrículas y la configuración del temario
                    de este curso (las cuentas se conservan). No se puede
                    deshacer. Para confirmar escribe{" "}
                    <strong>{course.label}</strong>
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    <input
                      id="purge-confirm"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                      className="p-2 border rounded text-sm flex-grow"
                      style={{ borderColor: "var(--color-border)" }}
                      autoComplete="off"
                    />
                    <button
                      type="submit"
                      className="btn text-sm"
                      style={{
                        background: "var(--color-error)",
                        color: "white",
                      }}
                      disabled={busy || confirmation !== course.label}
                    >
                      Purgar datos
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {!course.purgedAt && (
        <>
          <div
            role="tablist"
            aria-label="Secciones del curso"
            className="flex gap-1 border-b mb-6 overflow-x-auto"
            style={{ borderColor: "var(--color-border)" }}
          >
            {TABS.map((t) => {
              const active = tab === t.key;
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`tab-${t.key}`}
                  aria-selected={active}
                  aria-controls={`panel-${t.key}`}
                  onClick={() => selectTab(t.key)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap"
                  style={{
                    borderColor: active ? "var(--color-accent)" : "transparent",
                    color: active
                      ? "var(--color-accent)"
                      : "var(--color-text-muted)",
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {t.label}
                  {t.key === "estudiantes" && (
                    <span className="text-xs">({course.activeStudents})</span>
                  )}
                </button>
              );
            })}
          </div>
          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "estudiantes" && (
              <CourseStudents
                courseId={courseId}
                readOnly={readOnly}
                onChanged={load}
              />
            )}
            {tab === "temas" && (
              <CourseTopics courseId={courseId} readOnly={readOnly} />
            )}
            {tab === "lecturas" && (
              <CourseReading
                courseId={courseId}
                readOnly={readOnly}
                onGoToStudents={() => selectTab("estudiantes")}
              />
            )}
          </div>
        </>
      )}
      {dialog}
    </AdminShell>
  );
}
