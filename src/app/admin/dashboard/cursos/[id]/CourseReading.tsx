"use client";

import { ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { inputClass, inputStyle, labelClass } from "../../AdminShell";
import { adminFetch } from "../../adminApi";

type ProcessStatus = "DRAFT" | "PUBLISHED" | "OPEN" | "ASSIGNED" | "CLOSED";

interface Candidate {
  id: string;
  name: string;
  email?: string;
  position: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  turnExpiresAt: string | null;
  respondedVia: string | null;
}

interface Process {
  id: string;
  roundNumber: number;
  status: ProcessStatus;
  openUntil: string | null;
  activeCandidateId: string | null;
  candidates: Candidate[];
  assignment: {
    name: string;
    outcome: "PENDING" | "COMPLETED" | "FAILED";
  } | null;
}

interface ReadingView {
  status: "ACTIVE" | "FINALIZED";
  lateToPublish: boolean;
  material: { id: string; name: string; url: string } | null;
  chapters: {
    id: string;
    name: string;
    startPage: number;
    endPage: number;
    rounds: number;
    process: Process | null;
  }[];
  participants: {
    userId: string;
    name: string;
    weight: number;
    rejectedCount: number;
    completedCount: number;
    failedCount: number;
  }[];
  emails: Partial<Record<"PENDING" | "SENDING" | "SENT" | "ERROR", number>>;
}

const formatBogota = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

const PROCESS_LABEL: Record<ProcessStatus, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicada",
  OPEN: "Abierto al curso",
  ASSIGNED: "Asignado",
  CLOSED: "Cerrado sin asignar",
};

const CANDIDATE_LABEL: Record<Candidate["status"], string> = {
  PENDING: "pendiente",
  ACCEPTED: "aceptó",
  REJECTED: "rechazó",
  EXPIRED: "venció",
};

// Lectura del curso (módulo 4.5): libro asignado, sorteo de candidatos por
// capítulo (generar → publicar), resultado del asignado y pesos.
export default function CourseReading({
  courseId,
  readOnly,
}: {
  courseId: string;
  readOnly: boolean;
}) {
  const { toast } = useToast();
  const [view, setView] = useState<ReadingView | null>(null);
  const [books, setBooks] = useState<{ id: string; name: string }[]>([]);
  const [bookId, setBookId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [showWeights, setShowWeights] = useState(false);

  const base = `/api/admin/courses/${courseId}/reading`;

  const load = useCallback(async () => {
    const [r, b] = await Promise.all([
      adminFetch<ReadingView>(base),
      adminFetch<{ materials: { id: string; name: string }[] }>(
        "/api/admin/materials",
      ),
    ]);
    if (r.ok) {
      setView(r.data);
      setBookId(r.data.material?.id ?? "");
    } else toast(r.data.error || "Error al cargar la lectura", "error");
    if (b.ok) setBooks(b.data.materials);
  }, [base, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (
    key: string,
    url: string,
    init: RequestInit,
    done: string,
  ) => {
    setBusy(key);
    const { ok, data } = await adminFetch(url, init);
    setBusy(null);
    if (!ok) {
      toast(data.error || "No se pudo completar la acción", "error");
      return;
    }
    toast(done, "success");
    load();
  };

  const saveBook = () =>
    run(
      "book",
      base,
      { method: "PUT", body: JSON.stringify({ materialId: bookId || null }) },
      bookId ? "Libro asignado al curso" : "Libro quitado del curso",
    );

  const generate = (chapterId: string) =>
    run(
      chapterId,
      `${base}/processes`,
      { method: "POST", body: JSON.stringify({ chapterId }) },
      "Lista generada (borrador)",
    );

  const act = (p: Process, action: string, done: string) => {
    if (
      action === "publish" &&
      view?.lateToPublish &&
      !window.confirm(
        "Son más de las 8:00 p. m.: el primer candidato tendrá muy poco plazo (hasta las 11:59 p. m.). ¿Publicar de todas formas?",
      )
    ) {
      return;
    }
    if (
      action === "failed" &&
      !window.confirm(
        "Se registrará que el estudiante no cumplió: su peso baja ×0,5 y podrás abrir una nueva ronda. ¿Continuar?",
      )
    ) {
      return;
    }
    run(
      p.id,
      `${base}/processes/${p.id}`,
      { method: "PUT", body: JSON.stringify({ action }) },
      done,
    );
  };

  if (!view) return null;
  const canDraw = (p: Process | null) =>
    !p ||
    p.status === "CLOSED" ||
    (p.status === "ASSIGNED" && p.assignment?.outcome === "FAILED");

  return (
    <section className="card p-5 mb-6" aria-labelledby="reading-heading">
      <h2
        id="reading-heading"
        className="text-lg font-semibold mb-1"
        style={{ color: "var(--color-text-dark)" }}
      >
        Lectura
      </h2>
      <p className="text-xs mb-4" style={{ color: "var(--color-text-muted)" }}>
        Cada capítulo se sortea entre los estudiantes activos: se genera la
        lista, se revisa y se publica. Al publicar empiezan los plazos (1.º
        hasta las 11:59 p. m. del día, 2.º hasta el mediodía siguiente, 3.º
        hasta las 6:00 p. m. de ese día) y se avisa al curso por la plataforma y
        por correo.
      </p>

      <div className="flex items-end gap-2 flex-wrap mb-5">
        <div className="min-w-[16rem] flex-1 max-w-md">
          <label htmlFor="reading-book" className={labelClass}>
            Libro del curso
          </label>
          <select
            id="reading-book"
            className={inputClass}
            style={inputStyle}
            value={bookId}
            disabled={readOnly}
            onChange={(e) => setBookId(e.target.value)}
          >
            <option value="">— Sin libro —</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        {!readOnly && bookId !== (view.material?.id ?? "") && (
          <button
            type="button"
            className="btn btn-primary text-sm disabled:opacity-50"
            disabled={busy === "book"}
            onClick={saveBook}
          >
            Guardar libro
          </button>
        )}
        {view.material && (
          <a
            href={view.material.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-sm"
          >
            <ExternalLink className="w-4 h-4" /> Abrir libro
          </a>
        )}
      </div>

      {view.material && view.chapters.length === 0 && (
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          El libro no tiene capítulos. Agrégalos en la pestaña Libros.
        </p>
      )}

      {view.chapters.length > 0 && (
        <ul className="space-y-3">
          {view.chapters.map((ch) => {
            const p = ch.process;
            return (
              <li
                key={ch.id}
                className="border rounded-lg p-3"
                style={{ borderColor: "var(--color-border)" }}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p
                      className="text-sm font-medium"
                      style={{ color: "var(--color-text-dark)" }}
                    >
                      {ch.name}{" "}
                      <span
                        className="text-xs"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        pp. {ch.startPage}–{ch.endPage}
                        {ch.rounds > 1 && ` · ronda ${p?.roundNumber}`}
                      </span>
                    </p>
                    <p
                      className="text-xs"
                      style={{ color: "var(--color-text-medium)" }}
                    >
                      {p ? PROCESS_LABEL[p.status] : "Sin sortear"}
                      {p?.status === "OPEN" &&
                        p.openUntil &&
                        ` hasta ${formatBogota(p.openUntil)}`}
                      {p?.assignment &&
                        ` · ${p.assignment.name}${
                          p.assignment.outcome === "COMPLETED"
                            ? " (cumplió)"
                            : p.assignment.outcome === "FAILED"
                              ? " (no cumplió)"
                              : ""
                        }`}
                    </p>
                  </div>
                  {!readOnly && (
                    <div className="flex gap-2 flex-wrap">
                      {canDraw(p) && (
                        <button
                          type="button"
                          className="btn btn-primary text-xs disabled:opacity-50"
                          disabled={busy === ch.id}
                          onClick={() => generate(ch.id)}
                        >
                          {p ? "Nueva ronda" : "Generar lista"}
                        </button>
                      )}
                      {p?.status === "DRAFT" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary text-xs disabled:opacity-50"
                            disabled={busy === p.id}
                            onClick={() => act(p, "publish", "Lista publicada")}
                          >
                            Publicar
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost text-xs disabled:opacity-50"
                            disabled={busy === p.id}
                            onClick={() =>
                              act(p, "regenerate", "Lista sorteada de nuevo")
                            }
                          >
                            Volver a sortear
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost text-xs disabled:opacity-50"
                            disabled={busy === p.id}
                            onClick={() =>
                              act(p, "discard", "Borrador descartado")
                            }
                          >
                            Descartar
                          </button>
                        </>
                      )}
                      {p?.assignment?.outcome === "PENDING" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost text-xs disabled:opacity-50"
                            disabled={busy === p.id}
                            onClick={() =>
                              act(p, "completed", "Registrado: cumplió")
                            }
                          >
                            Cumplió
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost text-xs disabled:opacity-50"
                            disabled={busy === p.id}
                            onClick={() =>
                              act(p, "failed", "Registrado: no cumplió")
                            }
                          >
                            No cumplió
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {p && p.candidates.length > 0 && (
                  <ol className="mt-2 space-y-1">
                    {p.candidates.map((c) => (
                      <li
                        key={c.id}
                        className="text-xs flex flex-wrap gap-x-2"
                        style={{
                          color:
                            c.id === p.activeCandidateId
                              ? "var(--color-accent)"
                              : "var(--color-text-medium)",
                          fontWeight: c.id === p.activeCandidateId ? 600 : 400,
                        }}
                      >
                        <span>
                          {c.position}. {c.name}
                        </span>
                        {p.status !== "DRAFT" && (
                          <span>
                            ·{" "}
                            {c.status === "PENDING" && p.status !== "PUBLISHED"
                              ? "sin turno"
                              : CANDIDATE_LABEL[c.status]}
                            {c.id === p.activeCandidateId && " (turno vigente)"}
                            {c.turnExpiresAt &&
                              (c.status !== "PENDING" ||
                                p.status === "PUBLISHED") &&
                              ` · plazo ${formatBogota(c.turnExpiresAt)}`}
                            {c.respondedVia === "link" && " · por correo"}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 flex items-center gap-3 flex-wrap text-xs">
        <button
          type="button"
          className="btn btn-ghost text-xs"
          onClick={() => setShowWeights((v) => !v)}
          aria-expanded={showWeights}
        >
          {showWeights ? "Ocultar pesos" : "Ver pesos y faltas"}
        </button>
        <span style={{ color: "var(--color-text-muted)" }}>
          Correos: {(view.emails.PENDING ?? 0) + (view.emails.SENDING ?? 0)} por
          enviar · {view.emails.SENT ?? 0} enviados
          {(view.emails.ERROR ?? 0) > 0 && (
            <strong style={{ color: "var(--color-error, #c62828)" }}>
              {" "}
              · {view.emails.ERROR} con error
            </strong>
          )}
        </span>
      </div>

      {showWeights && (
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left"
                style={{ color: "var(--color-text-muted)" }}
              >
                <th className="py-2 pr-3">Estudiante</th>
                <th className="py-2 pr-3">Peso</th>
                <th className="py-2 pr-3">Rechazos/vencidos</th>
                <th className="py-2 pr-3">Cumplidas</th>
                <th className="py-2">No cumplidas</th>
              </tr>
            </thead>
            <tbody>
              {view.participants.map((x) => (
                <tr
                  key={x.userId}
                  className="border-t"
                  style={{
                    borderColor: "var(--color-border)",
                    color: "var(--color-text-dark)",
                  }}
                >
                  <td className="py-1.5 pr-3">{x.name}</td>
                  <td className="py-1.5 pr-3">{x.weight.toFixed(2)}</td>
                  <td className="py-1.5 pr-3">{x.rejectedCount}</td>
                  <td className="py-1.5 pr-3">{x.completedCount}</td>
                  <td className="py-1.5">{x.failedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p
            className="text-xs mt-2"
            style={{ color: "var(--color-text-muted)" }}
          >
            Un peso menor reduce la probabilidad de salir primero dentro del
            ciclo: rechazar o dejar vencer ×0,5, aceptar ×0,7, no cumplir ×0,5;
            se recupera ×1,1 por día tras 3 semanas sin participar.
          </p>
        </div>
      )}
    </section>
  );
}
