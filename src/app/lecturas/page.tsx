"use client";

import { BookOpen, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Sidebar from "@/components/Sidebar";
import { useToast } from "@/components/Toast";

type ProcessStatus = "PUBLISHED" | "OPEN" | "ASSIGNED" | "CLOSED";

interface Chapter {
  id: string;
  name: string;
  startPage: number;
  endPage: number;
  process: {
    id: string;
    status: ProcessStatus;
    openUntil: string | null;
    activeCandidateId: string | null;
    candidates: {
      id: string;
      name: string;
      position: number;
      status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
      turnExpiresAt: string | null;
    }[];
    assignment: { name: string } | null;
  } | null;
  me: {
    position: number;
    status: string;
    turnExpiresAt: string | null;
    canAccept: boolean;
    canReject: boolean;
  } | null;
  canTakeOpen: boolean;
  assignedToMe: boolean;
}

interface CourseReadings {
  id: string;
  label: string;
  subject: string;
  status: "ACTIVE" | "FINALIZED";
  material: { name: string; url: string };
  chapters: Chapter[];
}

interface Notice {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

const formatBogota = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

const STATUS_LABEL: Record<ProcessStatus, string> = {
  PUBLISHED: "En sorteo",
  OPEN: "Abierto al curso",
  ASSIGNED: "Asignado",
  CLOSED: "Cerrado",
};

async function api(url: string, init: RequestInit = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Lecturas del estudiante (módulo 4.5): responder su turno, tomar capítulos
// abiertos y ver las listas de sus cursos.
export default function LecturasPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<CourseReadings[] | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [r, n] = await Promise.all([
      api("/api/lecturas"),
      api("/api/notifications"),
    ]);
    if (r.status === 401) {
      window.location.href = "/login?redirect=/lecturas";
      return;
    }
    if (r.ok) setCourses(r.data.courses);
    else toast(r.data.error || "Error al cargar tus lecturas", "error");
    if (n.ok) setNotices(n.data.notifications);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (
    key: string,
    url: string,
    body: unknown,
    confirmText: string,
    done: string,
  ) => {
    if (!window.confirm(confirmText)) return;
    setBusy(key);
    const { ok, data } = await api(url, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    });
    setBusy(null);
    if (ok) toast(done, "success");
    else toast(data.error || "No se pudo registrar tu respuesta", "error");
    load();
  };

  const markRead = async () => {
    await api("/api/notifications", { method: "POST" });
    load();
  };

  const unread = notices.filter((n) => !n.readAt);
  const pending = (courses ?? []).flatMap((c) =>
    c.chapters
      .filter((ch) => ch.me?.canReject || ch.canTakeOpen)
      .map((ch) => ({ course: c, ch })),
  );

  return (
    <div
      className="flex min-h-screen"
      style={{ background: "var(--color-background)" }}
    >
      <Sidebar />
      <div className="flex flex-col flex-grow">
        <header
          className="flex justify-between items-center px-8 py-4 shadow-sm border-b"
          style={{
            background: "var(--color-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="flex-1" />
          <h1
            className="text-2xl font-bold text-center flex-1"
            style={{ color: "var(--color-header)" }}
          >
            Mis lecturas
          </h1>
          <div className="flex-1 text-right">
            <a href="/perfil" className="btn btn-ghost text-sm">
              Perfil
            </a>
          </div>
        </header>

        <main className="flex-grow max-w-4xl mx-auto p-4 sm:p-8 space-y-6 w-full">
          {unread.length > 0 && (
            <section className="card p-5" aria-labelledby="notices-heading">
              <div className="flex items-center justify-between gap-3 mb-2">
                <h2
                  id="notices-heading"
                  className="text-lg font-semibold"
                  style={{ color: "var(--color-text-dark)" }}
                >
                  Avisos nuevos ({unread.length})
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost text-xs"
                  onClick={markRead}
                >
                  Marcar como leídos
                </button>
              </div>
              <ul className="space-y-2">
                {unread.map((n) => (
                  <li
                    key={n.id}
                    className="text-sm"
                    style={{ color: "var(--color-text-dark)" }}
                  >
                    <strong>{n.title}</strong>
                    <span style={{ color: "var(--color-text-medium)" }}>
                      {" "}
                      — {n.body}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {pending.map(({ course, ch }) => {
            const p = ch.process;
            if (!p) return null;
            const myTurn = ch.me?.canAccept;
            return (
              <section
                key={`${course.id}-${ch.id}`}
                className="card p-5 border-2"
                style={{
                  borderColor:
                    myTurn || ch.canTakeOpen
                      ? "var(--color-accent)"
                      : "var(--color-border)",
                }}
              >
                <h2
                  className="text-lg font-semibold"
                  style={{ color: "var(--color-header)" }}
                >
                  {ch.canTakeOpen
                    ? "Capítulo disponible para el curso"
                    : myTurn
                      ? "Es tu turno"
                      : `Eres el candidato n.º ${ch.me?.position}`}
                </h2>
                <p
                  className="text-sm mt-1"
                  style={{ color: "var(--color-text-dark)" }}
                >
                  <strong>{ch.name}</strong> (pp. {ch.startPage}–{ch.endPage}) ·{" "}
                  {course.label}
                </p>
                <p
                  className="text-sm mt-1"
                  style={{ color: "var(--color-text-medium)" }}
                >
                  {ch.canTakeOpen && p.openUntil
                    ? `Cualquier estudiante puede tomarlo hasta el ${formatBogota(p.openUntil)}; lo obtiene el primero que acepte.`
                    : myTurn && ch.me?.turnExpiresAt
                      ? `Tienes hasta el ${formatBogota(ch.me.turnExpiresAt)} para responder.`
                      : ch.me?.turnExpiresAt
                        ? `Tu turno llega si los candidatos anteriores rechazan o vencen; tu plazo sería hasta el ${formatBogota(ch.me.turnExpiresAt)}. Puedes rechazar desde ya.`
                        : ""}
                </p>
                <div className="flex gap-2 mt-3 flex-wrap">
                  {ch.canTakeOpen && (
                    <button
                      type="button"
                      className="btn btn-primary text-sm disabled:opacity-50"
                      disabled={busy === p.id}
                      onClick={() =>
                        act(
                          p.id,
                          `/api/lecturas/${p.id}/accept-open`,
                          {},
                          `¿Tomar «${ch.name}»?`,
                          "El capítulo es tuyo",
                        )
                      }
                    >
                      Tomar el capítulo
                    </button>
                  )}
                  {myTurn && (
                    <button
                      type="button"
                      className="btn btn-primary text-sm disabled:opacity-50"
                      disabled={busy === p.id}
                      onClick={() =>
                        act(
                          p.id,
                          `/api/lecturas/${p.id}/respond`,
                          { accept: true },
                          `¿Aceptas la lectura «${ch.name}»?`,
                          "Lectura aceptada",
                        )
                      }
                    >
                      Acepto
                    </button>
                  )}
                  {ch.me?.canReject && (
                    <button
                      type="button"
                      className="btn btn-ghost text-sm disabled:opacity-50"
                      disabled={busy === p.id}
                      onClick={() =>
                        act(
                          p.id,
                          `/api/lecturas/${p.id}/respond`,
                          { accept: false },
                          `¿Rechazar «${ch.name}»? El turno pasará al siguiente candidato y tu peso en los sorteos bajará.`,
                          "Rechazo registrado",
                        )
                      }
                    >
                      No acepto
                    </button>
                  )}
                </div>
              </section>
            );
          })}

          {courses === null ? (
            <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
              Cargando...
            </p>
          ) : courses.length === 0 ? (
            <p
              className="text-sm text-center py-12"
              style={{ color: "var(--color-text-muted)" }}
            >
              Tus cursos aún no tienen una lectura asignada.
            </p>
          ) : (
            courses.map((c) => (
              <section
                key={c.id}
                className="card p-5"
                aria-labelledby={`course-${c.id}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                  <div>
                    <h2
                      id={`course-${c.id}`}
                      className="text-lg font-semibold"
                      style={{ color: "var(--color-text-dark)" }}
                    >
                      {c.subject}
                    </h2>
                    <p
                      className="text-xs"
                      style={{ color: "var(--color-text-muted)" }}
                    >
                      {c.label}
                      {c.status === "FINALIZED" && " · finalizado"}
                    </p>
                  </div>
                  <a
                    href={c.material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost text-sm"
                  >
                    <BookOpen className="w-4 h-4" /> {c.material.name}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <ul
                  className="divide-y"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  {c.chapters.map((ch) => (
                    <li
                      key={ch.id}
                      className="py-2 text-sm"
                      style={{ color: "var(--color-text-dark)" }}
                    >
                      <div className="flex justify-between gap-3 flex-wrap">
                        <span>
                          {ch.name}{" "}
                          <span
                            className="text-xs"
                            style={{ color: "var(--color-text-muted)" }}
                          >
                            pp. {ch.startPage}–{ch.endPage}
                          </span>
                        </span>
                        <span
                          className="text-xs"
                          style={{ color: "var(--color-text-medium)" }}
                        >
                          {ch.process
                            ? STATUS_LABEL[ch.process.status]
                            : "Sin sortear"}
                          {ch.process?.assignment &&
                            ` · ${ch.assignedToMe ? "tú" : ch.process.assignment.name}`}
                        </span>
                      </div>
                      {ch.process?.status === "PUBLISHED" && (
                        <ol
                          className="text-xs mt-1"
                          style={{ color: "var(--color-text-medium)" }}
                        >
                          {ch.process.candidates.map((x) => (
                            <li
                              key={x.id}
                              style={{
                                fontWeight:
                                  x.id === ch.process?.activeCandidateId
                                    ? 600
                                    : 400,
                              }}
                            >
                              {x.position}. {x.name}
                              {x.id === ch.process?.activeCandidateId &&
                                " — turno vigente"}
                              {x.status === "REJECTED" && " — rechazó"}
                              {x.status === "EXPIRED" && " — venció"}
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}
