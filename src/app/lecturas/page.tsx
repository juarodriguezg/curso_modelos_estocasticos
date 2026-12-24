"use client";

import { BookOpen, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Footer from "@/components/Footer";
import StudentHeader from "@/components/StudentHeader";
import { useToast } from "@/components/Toast";
import { type ConfirmOptions, useConfirm } from "@/components/ui/ConfirmDialog";
import { notifyNotificationsChanged } from "@/lib/client/session";
import { parseBogotaLocal } from "@/lib/lecturas/plazos";

type Status =
  | "SCHEDULED"
  | "ACTIVE"
  | "OPEN"
  | "ASSIGNED"
  | "CLOSED"
  | "SKIPPED";

interface ReadingView {
  id: string;
  name: string;
  status: Status;
  drawAt: string;
  deliveryAt: string;
  openUntil: string | null;
  currentCandidateId: string | null;
  candidates: {
    id: string;
    name: string;
    position: number;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
    deadline: string;
  }[];
  assignedTo: { name: string } | null;
  me: {
    position: number;
    status: string;
    deadline: string;
    isTurn: boolean;
  } | null;
  canTakeOpen: boolean;
  assignedToMe: boolean;
}

interface CourseReadings {
  id: string;
  label: string;
  subject: string;
  status: "ACTIVE" | "FINALIZED";
  book: {
    name: string;
    url: string;
    passagesUrl: string | null;
    guidelinesUrl: string | null;
  };
  readings: ReadingView[];
}

interface Notice {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
}

// "2026-11-24T23:59" (hora de Bogotá) → "martes, 24 de noviembre, 11:59 p. m."
const fmt = (local: string) => {
  const d = parseBogotaLocal(local);
  return d
    ? new Intl.DateTimeFormat("es-CO", {
        timeZone: "America/Bogota",
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "numeric",
        minute: "2-digit",
      }).format(d)
    : local;
};

const STATUS_LABEL: Record<Status, string> = {
  SCHEDULED: "Sorteo programado",
  ACTIVE: "En sorteo",
  OPEN: "Abierta al curso",
  ASSIGNED: "Asignada",
  CLOSED: "Cerrada",
  SKIPPED: "No se sorteó",
};

const POSITION_LABEL = ["Elegido", "1.er elegible", "2.º elegible"];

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

// Lecturas del estudiante (módulo 4.5): responder su turno, tomar lecturas
// abiertas y ver el cronograma y los sorteos de sus cursos.
export default function LecturasPage() {
  const { toast } = useToast();
  const { confirm, dialog } = useConfirm();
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
    ask: ConfirmOptions,
    done: string,
  ) => {
    if (!(await confirm(ask))) return;
    setBusy(key);
    const { ok, data } = await api(url, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    });
    setBusy(null);
    if (ok) toast(done, "success");
    else toast(data.error || "No se pudo registrar tu respuesta", "error");
    await load();
    notifyNotificationsChanged();
  };

  const markRead = async () => {
    await api("/api/notifications", { method: "POST" });
    await load();
    notifyNotificationsChanged();
  };

  const unread = notices.filter((n) => !n.readAt);
  const actions = (courses ?? []).flatMap((c) =>
    c.readings
      .filter(
        (r) =>
          r.canTakeOpen ||
          (r.status === "ACTIVE" && r.me?.status === "PENDING"),
      )
      .map((r) => ({ course: c, r })),
  );

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--color-background)" }}
    >
      <StudentHeader title="Mis lecturas" />
      <div className="flex flex-col flex-grow">
        <main className="flex-grow max-w-4xl mx-auto p-4 sm:p-8 space-y-6 w-full">
          {actions.map(({ course, r }) => {
            const myTurn = !!r.me?.isTurn;
            return (
              <section
                key={r.id}
                className="card p-5 border-2"
                style={{
                  borderColor:
                    myTurn || r.canTakeOpen
                      ? "var(--color-accent)"
                      : "var(--color-border)",
                }}
              >
                <h2
                  className="text-lg font-semibold"
                  style={{ color: "var(--color-header)" }}
                >
                  {r.canTakeOpen
                    ? "Lectura abierta al curso"
                    : myTurn
                      ? r.me?.position === 1
                        ? "Fuiste seleccionado"
                        : "Ahora es tu turno"
                      : `Estás en lista de espera (${POSITION_LABEL[(r.me?.position ?? 1) - 1]})`}
                </h2>
                <p
                  className="text-sm mt-1"
                  style={{ color: "var(--color-text-dark)" }}
                >
                  <strong>{r.name}</strong> · {course.label}
                </p>
                <p
                  className="text-sm mt-1"
                  style={{ color: "var(--color-text-medium)" }}
                >
                  {r.canTakeOpen && r.openUntil
                    ? `La primera persona que la acepte queda asignada. Disponible hasta el ${fmt(r.openUntil)}`
                    : myTurn && r.me
                      ? `Tienes hasta el ${fmt(r.me.deadline)} para responder. Entrega: ${fmt(r.deliveryAt)}`
                      : r.me
                        ? `Si los anteriores no aceptan, te llegará tu turno; tu plazo sería hasta el ${fmt(r.me.deadline)}`
                        : ""}
                </p>
                {(myTurn || r.canTakeOpen) && (
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {r.canTakeOpen ? (
                      <button
                        type="button"
                        className="btn btn-primary text-sm disabled:opacity-50"
                        disabled={busy === r.id}
                        onClick={() =>
                          act(
                            r.id,
                            `/api/lecturas/${r.id}/accept-open`,
                            {},
                            {
                              title: `¿Tomar «${r.name}»?`,
                              body: `Quedarás asignado y deberás presentarla el ${fmt(r.deliveryAt)}.`,
                              confirmLabel: "Tomar la lectura",
                            },
                            "La lectura es tuya",
                          )
                        }
                      >
                        Tomar la lectura
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary text-sm disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() =>
                            act(
                              r.id,
                              `/api/lecturas/${r.id}/respond`,
                              { accept: true },
                              {
                                title: `¿Aceptas «${r.name}»?`,
                                body: `Quedarás asignado y deberás presentarla el ${fmt(r.deliveryAt)}. Aceptar baja un poco tu peso en los próximos sorteos.`,
                                confirmLabel: "Acepto",
                              },
                              "Lectura aceptada",
                            )
                          }
                        >
                          Acepto
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost text-sm disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() =>
                            act(
                              r.id,
                              `/api/lecturas/${r.id}/respond`,
                              { accept: false },
                              {
                                title: `¿Rechazar «${r.name}»?`,
                                body: "El turno pasa a la siguiente persona y tu peso en los próximos sorteos baja a la mitad.",
                                confirmLabel: "No acepto",
                                tone: "danger",
                              },
                              "Rechazo registrado",
                            )
                          }
                        >
                          No acepto
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>
            );
          })}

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

          {courses === null ? (
            <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
              Cargando...
            </p>
          ) : courses.length === 0 ? (
            <p
              className="text-sm text-center py-12"
              style={{ color: "var(--color-text-muted)" }}
            >
              Tus cursos aún no tienen lecturas.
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
                  <div className="flex gap-2 flex-wrap">
                    <a
                      href={c.book.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost text-sm"
                    >
                      <BookOpen className="w-4 h-4" /> {c.book.name}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {c.book.passagesUrl && (
                      <a
                        href={c.book.passagesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost text-sm"
                      >
                        Pasajes <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {c.book.guidelinesUrl && (
                      <a
                        href={c.book.guidelinesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost text-sm"
                      >
                        Lineamientos <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
                <ul>
                  {c.readings.map((r, i) => (
                    <li
                      key={r.id}
                      className={`py-2 text-sm ${i > 0 ? "border-t" : ""}`}
                      style={{
                        color: "var(--color-text-dark)",
                        borderColor: "var(--color-border)",
                      }}
                    >
                      <div className="flex justify-between gap-3 flex-wrap">
                        <span>{r.name}</span>
                        <span
                          className="text-xs"
                          style={{ color: "var(--color-text-medium)" }}
                        >
                          {r.status === "SCHEDULED"
                            ? `Sorteo el ${fmt(r.drawAt)}`
                            : STATUS_LABEL[r.status]}
                          {r.assignedTo &&
                            ` · ${r.assignedToMe ? "tú" : r.assignedTo.name}`}
                        </span>
                      </div>
                      {r.status === "ACTIVE" && (
                        <ol
                          className="text-xs mt-1"
                          style={{ color: "var(--color-text-medium)" }}
                        >
                          {r.candidates.map((x) => (
                            <li
                              key={x.id}
                              style={{
                                fontWeight:
                                  x.id === r.currentCandidateId ? 600 : 400,
                              }}
                            >
                              {POSITION_LABEL[x.position - 1]}: {x.name}
                              {x.id === r.currentCandidateId &&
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
      {dialog}
    </div>
  );
}
