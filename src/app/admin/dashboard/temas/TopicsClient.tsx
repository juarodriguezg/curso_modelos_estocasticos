"use client";

import { ChevronDown, ChevronRight, Plus, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/Toast";
import HelpTip from "@/components/ui/HelpTip";
import { generarSlug } from "@/lib/slug";
import {
  AdminShell,
  EmptyState,
  inputClass,
  inputStyle,
  labelClass,
} from "../AdminShell";
import { adminFetch } from "../adminApi";

interface Topic {
  id: string;
  slug: string;
  title: string;
  parte: string | null;
  parentSlug: string | null;
  subjectId: string | null;
  subject: { code: string; name: string } | null;
  hiddenInCourses: string[];
  visibleGroup1: boolean;
  visibleGroup2: boolean;
}

interface CourseOption {
  id: string;
  subjectId: string;
  group: string;
  label: string;
}

const GROUP_COLORS = ["#3b82f6", "#22c55e", "#a855f7", "#f97316", "#14b8a6"];
const NO_SUBJECT = "__none__";

// Todos los temas del sitio (antes la pestaña "Visibilidad" de /perfil):
// visibilidad por curso, temas sin asignatura (regla anterior por grupo),
// sincronización desde los archivos y acceso al editor de contenido. Para
// armar el temario de una asignatura conviene hacerlo desde la asignatura.
export default function TopicsClient() {
  const { toast } = useToast();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [subjectFilter, setSubjectFilter] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: "",
    slug: "",
    parte: "",
    newParte: "",
    parent: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { ok, data } = await adminFetch<{
      topics: Topic[];
      courses: CourseOption[];
    }>("/api/admin/topics");
    if (ok) {
      setTopics(data.topics);
      setCourses(data.courses);
    } else toast(data.error || "Error al cargar temas", "error");
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const sync = async () => {
    const { ok, data } = await adminFetch<{ message: string }>(
      "/api/admin/topics/sync",
      { method: "POST" },
    );
    if (ok) {
      toast(data.message, "success");
      load();
    } else toast(data.error || "Error sincronizando", "error");
  };

  const setVisibility = async (
    topic: Topic,
    target: { courseId: string } | { group: 1 | 2 },
    visible: boolean,
  ) => {
    const { ok, data } = await adminFetch("/api/admin/topics", {
      method: "POST",
      body: JSON.stringify({ topicId: topic.id, ...target, visible }),
    });
    if (!ok) {
      toast(data.error || "Error actualizando visibilidad", "error");
      return;
    }
    setTopics(
      (prev) =>
        prev?.map((t) => {
          if (t.id !== topic.id) return t;
          if ("courseId" in target) {
            return {
              ...t,
              hiddenInCourses: visible
                ? t.hiddenInCourses.filter((id) => id !== target.courseId)
                : [...t.hiddenInCourses, target.courseId],
            };
          }
          return target.group === 1
            ? { ...t, visibleGroup1: visible }
            : { ...t, visibleGroup2: visible };
        }) ?? null,
    );
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const parte = form.parte === "__new__" ? form.newParte : form.parte;
    setSaving(true);
    const { ok, data } = await adminFetch("/api/admin/topics/create", {
      method: "POST",
      body: JSON.stringify({
        title: form.title,
        slug: form.slug,
        parte: parte || null,
        parentSlug: form.parent || null,
      }),
    });
    setSaving(false);
    if (!ok) {
      toast(data.error || "Error al crear el tema", "error");
      return;
    }
    toast("Tema creado", "success");
    setForm({ title: "", slug: "", parte: "", newParte: "", parent: "" });
    setShowCreate(false);
    load();
  };

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of topics ?? []) {
      if (t.subjectId && t.subject) map.set(t.subjectId, t.subject.name);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [topics]);

  const filtered = (topics ?? []).filter((t) =>
    !subjectFilter
      ? true
      : subjectFilter === NO_SUBJECT
        ? !t.subjectId
        : t.subjectId === subjectFilter,
  );
  const partes = [...new Set(filtered.map((t) => t.parte || "Sin parte"))];
  const roots = (parte: string) =>
    filtered.filter((t) => (t.parte || "Sin parte") === parte && !t.parentSlug);
  const children = (slug: string) =>
    filtered.filter((t) => t.parentSlug === slug);
  const toggle = (p: string) =>
    setOpen((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );

  return (
    <AdminShell
      title="Temas"
      subtitle="Todos los temas del sitio y en qué cursos se ven. Para armar el temario de una asignatura, ábrela desde Asignaturas."
      actions={
        <>
          <button
            type="button"
            onClick={sync}
            className="btn btn-ghost text-sm"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" /> Sincronizar
          </button>
          <HelpTip id="sincronizarTemas" />
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn btn-primary text-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Tema sin asignatura
          </button>
        </>
      }
    >
      {showCreate && (
        <form
          onSubmit={create}
          className="card p-4 mb-6 grid gap-3 sm:grid-cols-2"
          aria-label="Nuevo tema sin asignatura"
        >
          <div>
            <label htmlFor="t-title" className={labelClass}>
              Título
            </label>
            <input
              id="t-title"
              required
              value={form.title}
              onChange={(e) =>
                setForm({
                  ...form,
                  title: e.target.value,
                  slug: generarSlug(e.target.value),
                })
              }
              className={inputClass}
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="t-slug" className={labelClass}>
              <span className="inline-flex items-center gap-1">
                Ruta (/temas/…) <HelpTip id="rutaTema" />
              </span>
            </label>
            <input
              id="t-slug"
              required
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={inputClass}
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="t-parte" className={labelClass}>
              <span className="inline-flex items-center gap-1">
                Parte (opcional) <HelpTip id="jerarquiaTemas" />
              </span>
            </label>
            <select
              id="t-parte"
              value={form.parte}
              onChange={(e) => setForm({ ...form, parte: e.target.value })}
              className={inputClass}
              style={inputStyle}
            >
              <option value="">Sin parte</option>
              {[
                ...new Set((topics ?? []).map((t) => t.parte).filter(Boolean)),
              ].map((p) => (
                <option key={p} value={p as string}>
                  {p}
                </option>
              ))}
              <option value="__new__">+ Nueva parte...</option>
            </select>
            {form.parte === "__new__" && (
              <input
                aria-label="Nombre de la nueva parte"
                value={form.newParte}
                onChange={(e) => setForm({ ...form, newParte: e.target.value })}
                className={`${inputClass} mt-2`}
                style={inputStyle}
              />
            )}
          </div>
          <div>
            <label htmlFor="t-parent" className={labelClass}>
              Tema padre (opcional)
            </label>
            <select
              id="t-parent"
              value={form.parent}
              onChange={(e) => setForm({ ...form, parent: e.target.value })}
              className={inputClass}
              style={inputStyle}
            >
              <option value="">Ninguno</option>
              {(topics ?? [])
                .filter((t) => !t.parentSlug)
                .map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.title} — {t.subject?.name ?? "Sin asignatura"}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary text-sm disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Crear tema"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="btn btn-ghost text-sm"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-3 flex-wrap items-center mb-4">
        <select
          aria-label="Filtrar por asignatura"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="p-2 border rounded text-sm"
          style={inputStyle}
        >
          <option value="">Todas las asignaturas</option>
          {subjects.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          <option value={NO_SUBJECT}>Sin asignatura</option>
        </select>
        <button
          type="button"
          className="btn btn-ghost text-xs"
          onClick={() => setOpen(open.length === partes.length ? [] : partes)}
        >
          {open.length === partes.length ? "Contraer todo" : "Expandir todo"}
        </button>
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          Los botones de color muestran en qué cursos se ve cada tema; un clic
          lo oculta o lo muestra.
        </span>
        <HelpTip id="visibilidadTemas" />
      </div>

      {topics === null ? (
        <EmptyState>Cargando temas...</EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState>
          No hay temas. Pulsa «Sincronizar» para traerlos desde los archivos.
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {partes.map((parte) => (
            <div
              key={parte}
              className="card overflow-hidden"
              style={{ borderColor: "var(--color-border)" }}
            >
              <button
                type="button"
                onClick={() => toggle(parte)}
                aria-expanded={open.includes(parte)}
                className="flex w-full items-center justify-between p-3 text-left"
              >
                <span
                  className="text-sm font-semibold"
                  style={{ color: "var(--color-text-dark)" }}
                >
                  {parte}
                </span>
                {open.includes(parte) ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              {open.includes(parte) &&
                roots(parte).map((t) => (
                  <div
                    key={t.id}
                    className="border-t"
                    style={{ borderColor: "var(--color-border-soft)" }}
                  >
                    <TopicRow
                      topic={t}
                      courses={courses}
                      onToggle={setVisibility}
                    />
                    {children(t.slug).map((c) => (
                      <div
                        key={c.id}
                        className="pl-6 border-t"
                        style={{ borderColor: "var(--color-border-soft)" }}
                      >
                        <TopicRow
                          topic={c}
                          courses={courses}
                          onToggle={setVisibility}
                          small
                        />
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}

function TopicRow({
  topic,
  courses,
  onToggle,
  small,
}: {
  topic: Topic;
  courses: CourseOption[];
  onToggle: (
    t: Topic,
    target: { courseId: string } | { group: 1 | 2 },
    visible: boolean,
  ) => void;
  small?: boolean;
}) {
  const topicCourses = courses
    .map((c, i) => ({ ...c, color: GROUP_COLORS[i % GROUP_COLORS.length] }))
    .filter((c) => c.subjectId === topic.subjectId);
  const pill = (
    key: string,
    label: string,
    title: string,
    visible: boolean,
    color: string,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={visible}
      aria-label={`Visible en ${title}`}
      title={`${title}: ${visible ? "visible" : "oculto"}`}
      className="px-2.5 py-1 rounded text-xs font-medium"
      style={
        visible
          ? { background: color, color: "white" }
          : {
              background: "var(--color-background)",
              color: "var(--color-text-muted)",
              textDecoration: "line-through",
            }
      }
    >
      {label}
    </button>
  );

  return (
    <div className="flex items-center justify-between gap-3 p-3 flex-wrap">
      <span
        className={`flex-1 min-w-48 ${small ? "text-xs" : "text-sm"}`}
        style={{ color: "var(--color-text-dark)" }}
      >
        {topic.title}{" "}
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          /temas/{topic.slug}
        </span>{" "}
        <span
          className="px-1.5 py-0.5 rounded text-[0.7rem] whitespace-nowrap"
          style={{
            background: "var(--color-background)",
            color: "var(--color-text-medium)",
          }}
        >
          {topic.subject ? topic.subject.name : "Sin asignatura"}
        </span>
      </span>
      <div className="flex gap-2 items-center flex-wrap">
        <Link
          href={`/admin/dashboard/temas/${topic.id}`}
          className="px-2 py-1 rounded text-xs"
          style={{
            background: "var(--color-accent-soft)",
            color: "var(--color-accent)",
          }}
        >
          Contenido
        </Link>
        {topic.subjectId ? (
          topicCourses.length > 0 ? (
            topicCourses.map((c) => {
              const visible = !topic.hiddenInCourses.includes(c.id);
              return pill(c.id, `G${c.group}`, c.label, visible, c.color, () =>
                onToggle(topic, { courseId: c.id }, !visible),
              );
            })
          ) : (
            <span
              className="text-xs"
              style={{ color: "var(--color-text-muted)" }}
            >
              Sin cursos activos
            </span>
          )
        ) : (
          <>
            {pill("g1", "G1", "Grupo 1", topic.visibleGroup1, "#3b82f6", () =>
              onToggle(topic, { group: 1 }, !topic.visibleGroup1),
            )}
            {pill("g2", "G2", "Grupo 2", topic.visibleGroup2, "#22c55e", () =>
              onToggle(topic, { group: 2 }, !topic.visibleGroup2),
            )}
          </>
        )}
      </div>
    </div>
  );
}
