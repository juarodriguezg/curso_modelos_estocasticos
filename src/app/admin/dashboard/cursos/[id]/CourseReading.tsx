"use client";

import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Pencil,
  Plus,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/Toast";
import { type ConfirmOptions, useConfirm } from "@/components/ui/ConfirmDialog";
import HelpTip from "@/components/ui/HelpTip";
import { CANDIDATES_PER_DRAW } from "@/lib/lecturas/config";
import { CSV_TEMPLATE } from "@/lib/lecturas/plantilla";
import {
  parseBogotaLocal,
  suggestDeadlines,
  toBogotaLocal,
} from "@/lib/lecturas/plazos";
import { inputClass, inputStyle, labelClass } from "../../AdminShell";
import { adminFetch } from "../../adminApi";

type Status =
  | "SCHEDULED"
  | "ACTIVE"
  | "OPEN"
  | "ASSIGNED"
  | "CLOSED"
  | "CANCELLED"
  | "SKIPPED";

interface Candidate {
  id: string;
  name: string;
  email?: string;
  position: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  deadline: string;
  respondedVia: string | null;
}

interface ReadingRow {
  id: string;
  name: string;
  status: Status;
  drawAt: string;
  winnerDeadline: string;
  eligible1Deadline: string;
  eligible2Deadline: string;
  deliveryAt: string;
  guideSubject: string | null;
  guideDocUrl: string | null;
  openUntil: string | null;
  currentCandidateId: string | null;
  candidates: Candidate[];
  assignedTo: { name: string } | null;
  outcome: "PENDING" | "COMPLETED" | "FAILED" | null;
}

interface Settings {
  bookName: string;
  bookUrl: string;
  passagesUrl: string | null;
  guidelinesUrl: string | null;
  groupEmail: string | null;
}

interface View {
  status: "ACTIVE" | "FINALIZED";
  settings: Settings | null;
  readings: ReadingRow[];
  participants: {
    userId: string;
    name: string;
    weight: number;
    rejectedCount: number;
    completedCount: number;
    failedCount: number;
  }[];
  events: {
    id: string;
    at: string;
    reading: string | null;
    type: string;
    detail: string;
    actor: string;
  }[];
  emails: Partial<Record<"PENDING" | "SENDING" | "SENT" | "ERROR", number>>;
}

const STATUS_LABEL: Record<Status, string> = {
  SCHEDULED: "Programada",
  ACTIVE: "En sorteo",
  OPEN: "Abierta al curso",
  ASSIGNED: "Asignada",
  CLOSED: "Cerrada sin asignar",
  CANCELLED: "Cancelada",
  SKIPPED: "No se lanzó",
};

const CANDIDATE_LABEL: Record<Candidate["status"], string> = {
  PENDING: "pendiente",
  ACCEPTED: "aceptó",
  REJECTED: "rechazó",
  EXPIRED: "venció",
};

const POSITION_LABEL = ["Elegido", "1.er elegible", "2.º elegible"];

// "2026-11-24T23:59" → "lun 24 nov, 11:59 p. m." (hora de Bogotá).
const fmt = (local: string) => {
  const d = parseBogotaLocal(local);
  return d
    ? new Intl.DateTimeFormat("es-CO", {
        timeZone: "America/Bogota",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }).format(d)
    : local;
};

const EMPTY_SETTINGS = {
  bookName: "",
  bookUrl: "",
  passagesUrl: "",
  guidelinesUrl: "",
  groupEmail: "",
};

const EMPTY_READING = {
  name: "",
  drawAt: "",
  winnerDeadline: "",
  eligible1Deadline: "",
  eligible2Deadline: "",
  deliveryAt: "",
  guideSubject: "",
  guideDocUrl: "",
};

type ReadingForm = typeof EMPTY_READING;

const DATE_FIELDS: [keyof ReadingForm, string][] = [
  ["drawAt", "Fecha del sorteo"],
  ["winnerDeadline", "Límite del elegido"],
  ["eligible1Deadline", "Límite 1.er elegible"],
  ["eligible2Deadline", "Límite 2.º elegible"],
  ["deliveryAt", "Entrega de la lectura"],
];

interface ImportPreview {
  rows: {
    line: number;
    name: string;
    input: Record<string, string>;
    status: "ok" | "error" | "duplicate";
    messages: string[];
  }[];
  ignoredColumns: string[];
  warnings?: string[];
  valid: number;
}

// "1 lectura", "3 lecturas".
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const IMPORT_LABEL = {
  ok: "Se programará",
  error: "Con errores",
  duplicate: "Ya existe",
} as const;

// Lectura del curso (módulo 4.5): datos del libro, cronograma de sorteos con
// plazos propios (antes la hoja "Planificación"), pesos y registro de eventos.
export default function CourseReading({
  courseId,
  readOnly,
  onGoToStudents,
}: {
  courseId: string;
  readOnly: boolean;
  onGoToStudents?: () => void;
}) {
  const { toast } = useToast();
  const { confirm, dialog } = useConfirm();
  const [view, setView] = useState<View | null>(null);
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [form, setForm] = useState<ReadingForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "weights" | "events">("none");
  const [importCsv, setImportCsv] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const base = `/api/admin/courses/${courseId}/reading`;

  const load = useCallback(async () => {
    const { ok, data } = await adminFetch<View>(base);
    if (!ok) {
      toast(data.error || "Error al cargar la lectura", "error");
      return;
    }
    setView(data);
    setSettings(
      data.settings
        ? {
            bookName: data.settings.bookName,
            bookUrl: data.settings.bookUrl,
            passagesUrl: data.settings.passagesUrl ?? "",
            guidelinesUrl: data.settings.guidelinesUrl ?? "",
            groupEmail: data.settings.groupEmail ?? "",
          }
        : EMPTY_SETTINGS,
    );
  }, [base, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const call = async (
    key: string,
    url: string,
    init: RequestInit,
    done: string,
  ): Promise<boolean> => {
    setBusy(key);
    const { ok, data } = await adminFetch(url, init);
    setBusy(null);
    if (!ok) {
      toast(data.error || "No se pudo completar la acción", "error");
      return false;
    }
    toast(done, "success");
    for (const w of data.warnings ?? []) toast(w, "warning");
    load();
    return true;
  };

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    call(
      "settings",
      base,
      { method: "PUT", body: JSON.stringify(settings) },
      "Datos de lectura guardados",
    );
  };

  // Al elegir la fecha del sorteo se proponen los plazos de Planificación
  // (23:59, 12:00 del día siguiente, 18:00, entrega a los 6 días).
  const setDrawAt = (value: string) => {
    if (!form) return;
    const draw = parseBogotaLocal(value);
    const next = { ...form, drawAt: value };
    if (draw) {
      const s = suggestDeadlines(draw);
      for (const k of [
        "winnerDeadline",
        "eligible1Deadline",
        "eligible2Deadline",
        "deliveryAt",
      ] as const) {
        if (!form[k] || !editingId) next[k] = toBogotaLocal(s[k]);
      }
    }
    setForm(next);
  };

  const saveReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const ok = await call(
      "reading",
      editingId ? `${base}/readings/${editingId}` : `${base}/readings`,
      { method: editingId ? "PUT" : "POST", body: JSON.stringify(form) },
      editingId ? "Lectura actualizada" : "Lectura programada",
    );
    if (ok) {
      setForm(null);
      setEditingId(null);
    }
  };

  const act = async (
    r: ReadingRow,
    action: string,
    done: string,
    ask?: ConfirmOptions,
  ) => {
    if (ask && !(await confirm(ask))) return;
    call(
      r.id,
      `${base}/readings/${r.id}/actions`,
      { method: "POST", body: JSON.stringify({ action }) },
      done,
    );
  };

  const remove = async (r: ReadingRow) => {
    const ok = await confirm({
      title: `¿Quitar «${r.name}» del cronograma?`,
      body: "Solo se puede quitar mientras nadie haya salido sorteado.",
      confirmLabel: "Quitar",
      tone: "danger",
    });
    if (!ok) return;
    call(
      r.id,
      `${base}/readings/${r.id}`,
      { method: "DELETE" },
      "Lectura eliminada",
    );
  };

  // Importar el cronograma desde un CSV: primero la vista previa, luego se
  // confirma y se programan las filas válidas.
  const previewCsv = async (file: File) => {
    const csv = await file.text();
    setBusy("import");
    const { ok, data } = await adminFetch<ImportPreview>(
      `${base}/readings/import`,
      { method: "POST", body: JSON.stringify({ csv, commit: false }) },
    );
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
    if (!ok) {
      toast(data.error || "No se pudo leer el CSV", "error");
      return;
    }
    setImportCsv(csv);
    setPreview(data);
  };

  const confirmImport = async () => {
    if (!importCsv) return;
    const done = await call(
      "import",
      `${base}/readings/import`,
      {
        method: "POST",
        body: JSON.stringify({ csv: importCsv, commit: true }),
      },
      plural(preview?.valid ?? 0, "lectura programada", "lecturas programadas"),
    );
    if (done) {
      setPreview(null);
      setImportCsv(null);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([`﻿${CSV_TEMPLATE}\n`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cronograma-lecturas.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!view) return null;

  return (
    <section className="card p-5 mb-6" aria-labelledby="reading-heading">
      <h2
        id="reading-heading"
        className="text-lg font-semibold mb-1"
        style={{ color: "var(--color-text-dark)" }}
      >
        <span className="inline-flex items-center gap-1.5">
          Lectura <HelpTip id="comoAvanza" />
        </span>
      </h2>
      <p className="text-xs mb-4" style={{ color: "var(--color-text-muted)" }}>
        Cada lectura del cronograma se sortea sola en su fecha: se elige un
        ganador y dos elegibles por peso, cada uno con su plazo. Si nadie
        acepta, se abre al curso hasta el inicio del siguiente sorteo. Máximo 2
        sorteos activos a la vez.
      </p>

      {!readOnly && (
        <SetupChecklist
          activeStudents={view.participants.length}
          hasBook={!!view.settings}
          scheduled={
            view.readings.filter((r) => r.status !== "CANCELLED").length
          }
          onStudents={onGoToStudents}
          onBook={() => document.getElementById("rs-book")?.focus()}
          onNewReading={() => {
            setEditingId(null);
            setForm(EMPTY_READING);
            // El formulario está más abajo: se lleva el foco (y la vista) a él.
            setTimeout(() => document.getElementById("rd-name")?.focus(), 0);
          }}
          onImport={() => fileRef.current?.click()}
        />
      )}

      {/* Datos del curso */}
      <form
        onSubmit={saveSettings}
        className="grid gap-3 sm:grid-cols-2 mb-6 p-4 border rounded-lg"
        style={{ borderColor: "var(--color-border)" }}
      >
        <div>
          <label htmlFor="rs-book" className={labelClass}>
            <span className="inline-flex items-center gap-1">
              Libro del curso <HelpTip id="lecturaDatos" />
            </span>
          </label>
          <input
            id="rs-book"
            required
            disabled={readOnly}
            className={inputClass}
            style={inputStyle}
            value={settings.bookName}
            onChange={(e) =>
              setSettings({ ...settings, bookName: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="rs-book-url" className={labelClass}>
            Enlace al PDF del libro
          </label>
          <input
            id="rs-book-url"
            required
            disabled={readOnly}
            className={inputClass}
            style={inputStyle}
            placeholder="https://..."
            value={settings.bookUrl}
            onChange={(e) =>
              setSettings({ ...settings, bookUrl: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="rs-passages" className={labelClass}>
            Archivo de pasajes
          </label>
          <input
            id="rs-passages"
            disabled={readOnly}
            className={inputClass}
            style={inputStyle}
            placeholder="https://drive.google.com/..."
            value={settings.passagesUrl}
            onChange={(e) =>
              setSettings({ ...settings, passagesUrl: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="rs-guidelines" className={labelClass}>
            Lineamientos operativos
          </label>
          <input
            id="rs-guidelines"
            disabled={readOnly}
            className={inputClass}
            style={inputStyle}
            placeholder="https://drive.google.com/..."
            value={settings.guidelinesUrl}
            onChange={(e) =>
              setSettings({ ...settings, guidelinesUrl: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="rs-group" className={labelClass}>
            <span className="inline-flex items-center gap-1">
              Correo del grupo (lista del curso) <HelpTip id="correoGrupo" />
            </span>
          </label>
          <input
            id="rs-group"
            type="email"
            disabled={readOnly}
            className={inputClass}
            style={inputStyle}
            placeholder="Sin lista: copia oculta a cada estudiante"
            value={settings.groupEmail}
            onChange={(e) =>
              setSettings({ ...settings, groupEmail: e.target.value })
            }
          />
        </div>
        {!readOnly && (
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={busy === "settings"}
              className="btn btn-primary text-sm disabled:opacity-50"
            >
              Guardar datos
            </button>
            {view.settings && (
              <a
                href={view.settings.bookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost text-sm"
              >
                <ExternalLink className="w-4 h-4" /> Abrir libro
              </a>
            )}
          </div>
        )}
      </form>

      {/* Cronograma */}
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <h3
          className="text-base font-semibold"
          style={{ color: "var(--color-text-dark)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            Cronograma de sorteos <HelpTip id="sortearAhora" />
          </span>
        </h3>
        {!readOnly && !form && !preview && (
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              className="btn btn-ghost text-sm"
              onClick={downloadTemplate}
            >
              Plantilla CSV
            </button>
            <button
              type="button"
              className="btn btn-ghost text-sm disabled:opacity-50"
              disabled={busy === "import"}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-4 h-4" /> Importar CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="Archivo CSV del cronograma"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) previewCsv(file);
              }}
            />
            <button
              type="button"
              className="btn btn-primary text-sm"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_READING);
              }}
            >
              <Plus className="w-4 h-4" /> Nueva lectura
            </button>
          </div>
        )}
      </div>

      {preview && (
        <div
          className="mb-4 p-4 border rounded-lg"
          style={{
            borderColor: "var(--color-accent)",
            background: "var(--color-accent-soft)",
          }}
        >
          <p
            className="text-sm font-medium mb-1"
            style={{ color: "var(--color-text-dark)" }}
          >
            <HelpTip id="cronogramaCsv" /> Vista previa del CSV: {preview.valid}{" "}
            de {preview.rows.length} lecturas se programarán
          </p>
          <p
            className="text-xs mb-3"
            style={{ color: "var(--color-text-medium)" }}
          >
            Fechas en hora de Bogotá. Los plazos vacíos toman los sugeridos.
            {preview.ignoredColumns.length > 0 &&
              ` Columnas ignoradas: ${preview.ignoredColumns.join(", ")}.`}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr
                  className="text-left"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  <th className="py-1 pr-2">Línea</th>
                  <th className="py-1 pr-2">Lectura</th>
                  <th className="py-1 pr-2">Sorteo</th>
                  <th className="py-1 pr-2">Elegido · 1.º · 2.º</th>
                  <th className="py-1 pr-2">Entrega</th>
                  <th className="py-1">Estado</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr
                    key={r.line}
                    className="border-t align-top"
                    style={{
                      borderColor: "var(--color-border)",
                      color: "var(--color-text-dark)",
                    }}
                  >
                    <td className="py-1 pr-2">{r.line}</td>
                    <td className="py-1 pr-2">{r.name || "—"}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">
                      {fmt(r.input.drawAt)}
                    </td>
                    <td className="py-1 pr-2">
                      {fmt(r.input.winnerDeadline)} ·{" "}
                      {fmt(r.input.eligible1Deadline)} ·{" "}
                      {fmt(r.input.eligible2Deadline)}
                    </td>
                    <td className="py-1 pr-2 whitespace-nowrap">
                      {fmt(r.input.deliveryAt)}
                    </td>
                    <td
                      className="py-1"
                      style={{
                        color:
                          r.status === "ok"
                            ? "var(--color-success)"
                            : r.status === "error"
                              ? "var(--color-error, #c62828)"
                              : "var(--color-text-muted)",
                      }}
                    >
                      <strong>{IMPORT_LABEL[r.status]}</strong>
                      {r.messages.length > 0 && (
                        <span style={{ color: "var(--color-text-medium)" }}>
                          {" "}
                          — {r.messages.join(" ")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              className="btn btn-primary text-sm disabled:opacity-50"
              disabled={preview.valid === 0 || busy === "import"}
              onClick={confirmImport}
            >
              Programar {plural(preview.valid, "lectura", "lecturas")}
            </button>
            <button
              type="button"
              className="btn btn-ghost text-sm"
              onClick={() => {
                setPreview(null);
                setImportCsv(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {form && (
        <form
          onSubmit={saveReading}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4 p-4 border rounded-lg"
          style={{
            borderColor: "var(--color-accent)",
            background: "var(--color-accent-soft)",
          }}
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="rd-name" className={labelClass}>
              Nombre de la lectura
            </label>
            <input
              id="rd-name"
              required
              className={inputClass}
              style={inputStyle}
              placeholder="Vigésima sexta lectura"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          {DATE_FIELDS.map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`rd-${key}`} className={labelClass}>
                <span className="inline-flex items-center gap-1">
                  {label}
                  {key === "drawAt" && <HelpTip id="plazos" />}
                </span>
              </label>
              <input
                id={`rd-${key}`}
                type="datetime-local"
                required
                className={inputClass}
                style={inputStyle}
                value={form[key]}
                onChange={(e) =>
                  key === "drawAt"
                    ? setDrawAt(e.target.value)
                    : setForm({ ...form, [key]: e.target.value })
                }
              />
            </div>
          ))}
          <div>
            <label htmlFor="rd-subject" className={labelClass}>
              <span className="inline-flex items-center gap-1">
                Asunto del correo guía <HelpTip id="correoGuia" />
              </span>
            </label>
            <input
              id="rd-subject"
              className={inputClass}
              style={inputStyle}
              value={form.guideSubject}
              onChange={(e) =>
                setForm({ ...form, guideSubject: e.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rd-doc" className={labelClass}>
              Correo guía (archivo de Google Drive)
            </label>
            <input
              id="rd-doc"
              className={inputClass}
              style={inputStyle}
              placeholder="https://drive.google.com/file/d/…"
              value={form.guideDocUrl}
              onChange={(e) =>
                setForm({ ...form, guideDocUrl: e.target.value })
              }
            />
          </div>
          <p
            className="text-xs sm:col-span-2 lg:col-span-3"
            style={{ color: "var(--color-text-medium)" }}
          >
            Horas de Bogotá. Orden obligatorio: sorteo &lt; límite del elegido
            &lt; 1.er elegible &lt; 2.º elegible &lt; entrega. Al elegir la
            fecha del sorteo se proponen 11:59 p. m., 12:00 m. y 6:00 p. m. del
            día siguiente y entrega a los 6 días.
          </p>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={busy === "reading"}
              className="btn btn-primary text-sm disabled:opacity-50"
            >
              {editingId ? "Guardar cambios" : "Programar lectura"}
            </button>
            <button
              type="button"
              className="btn btn-ghost text-sm"
              onClick={() => {
                setForm(null);
                setEditingId(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {view.readings.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          Aún no hay lecturas programadas.
        </p>
      ) : (
        <ul className="space-y-3">
          {view.readings.map((r) => (
            <li
              key={r.id}
              className="border rounded-lg p-3"
              style={{ borderColor: "var(--color-border)" }}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p
                    className="text-sm font-medium"
                    style={{ color: "var(--color-text-dark)" }}
                  >
                    {r.name}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    {STATUS_LABEL[r.status]}
                    {r.status === "OPEN" &&
                      r.openUntil &&
                      ` hasta ${fmt(r.openUntil)}`}
                    {r.assignedTo &&
                      ` · ${r.assignedTo.name}${
                        r.outcome === "COMPLETED"
                          ? " (cumplió)"
                          : r.outcome === "FAILED"
                            ? " (no cumplió)"
                            : ""
                      }`}
                  </p>
                  <p
                    className="text-xs mt-1"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Sorteo {fmt(r.drawAt)} · Entrega {fmt(r.deliveryAt)}
                    {!r.guideDocUrl && " · sin correo guía"}
                  </p>
                </div>
                {!readOnly && (
                  <div className="flex gap-2 flex-wrap">
                    {r.status === "SCHEDULED" && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost text-xs"
                          aria-label={`Editar ${r.name}`}
                          onClick={() => {
                            setEditingId(r.id);
                            setForm({
                              name: r.name,
                              drawAt: r.drawAt,
                              winnerDeadline: r.winnerDeadline,
                              eligible1Deadline: r.eligible1Deadline,
                              eligible2Deadline: r.eligible2Deadline,
                              deliveryAt: r.deliveryAt,
                              guideSubject: r.guideSubject ?? "",
                              guideDocUrl: r.guideDocUrl ?? "",
                            });
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary text-xs disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() =>
                            act(r, "launch", "Sorteo ejecutado", {
                              title: `¿Sortear «${r.name}» ahora?`,
                              body: "Se elige al ganador y a los dos elegibles con los plazos que tiene programados y se envían los correos.",
                              confirmLabel: "Sortear ahora",
                            })
                          }
                        >
                          Sortear ahora
                        </button>
                      </>
                    )}
                    {r.status === "ACTIVE" && (
                      <button
                        type="button"
                        className="btn btn-ghost text-xs disabled:opacity-50"
                        disabled={busy === r.id}
                        onClick={() =>
                          act(r, "open", "Lectura abierta al curso", {
                            title: `¿Abrir «${r.name}» a todo el curso?`,
                            body: "No se esperan las ventanas de los candidatos: la toma el primero que acepte.",
                            confirmLabel: "Abrir al curso",
                          })
                        }
                      >
                        Abrir al curso
                      </button>
                    )}
                    {["ACTIVE", "OPEN"].includes(r.status) && (
                      <button
                        type="button"
                        className="btn btn-ghost text-xs disabled:opacity-50"
                        disabled={busy === r.id}
                        onClick={() =>
                          act(r, "cancel", "Lectura cancelada", {
                            title: `¿Cancelar «${r.name}»?`,
                            body: "La lectura deja de estar en sorteo y no se puede reanudar.",
                            confirmLabel: "Cancelar lectura",
                            cancelLabel: "Volver",
                            tone: "danger",
                          })
                        }
                      >
                        Cancelar
                      </button>
                    )}
                    {r.status === "ASSIGNED" && r.outcome === "PENDING" && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost text-xs disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() =>
                            act(r, "completed", "Registrado: cumplió", {
                              title: `¿${r.assignedTo?.name ?? "El asignado"} cumplió con «${r.name}»?`,
                              body: "Queda en su historial como lectura cumplida. No se puede deshacer.",
                              confirmLabel: "Sí, cumplió",
                            })
                          }
                        >
                          Cumplió
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost text-xs disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() =>
                            act(r, "failed", "Registrado: no cumplió", {
                              title: `¿${r.assignedTo?.name ?? "El asignado"} no cumplió con «${r.name}»?`,
                              body: "Su peso en los sorteos bajará ×0,5 y queda en su historial. No se puede deshacer.",
                              confirmLabel: "No cumplió",
                              tone: "danger",
                            })
                          }
                        >
                          No cumplió
                        </button>
                      </>
                    )}
                    {["SCHEDULED", "CANCELLED", "SKIPPED"].includes(r.status) &&
                      r.candidates.length === 0 && (
                        <button
                          type="button"
                          className="btn btn-ghost text-xs disabled:opacity-50"
                          disabled={busy === r.id}
                          onClick={() => remove(r)}
                        >
                          Eliminar
                        </button>
                      )}
                  </div>
                )}
              </div>

              {r.status === "SCHEDULED" ? (
                <p
                  className="text-xs mt-2"
                  style={{ color: "var(--color-text-medium)" }}
                >
                  Plazos: elegido {fmt(r.winnerDeadline)} · 1.er elegible{" "}
                  {fmt(r.eligible1Deadline)} · 2.º elegible{" "}
                  {fmt(r.eligible2Deadline)}
                </p>
              ) : (
                r.candidates.length > 0 && (
                  <ol className="mt-2 space-y-1">
                    {r.candidates.map((c) => {
                      const current = c.id === r.currentCandidateId;
                      return (
                        <li
                          key={c.id}
                          className="text-xs"
                          style={{
                            color: current
                              ? "var(--color-accent)"
                              : "var(--color-text-medium)",
                            fontWeight: current ? 600 : 400,
                          }}
                        >
                          {POSITION_LABEL[c.position - 1]}: {c.name} ·{" "}
                          {c.status === "PENDING" && r.status !== "ACTIVE"
                            ? "sin turno"
                            : CANDIDATE_LABEL[c.status]}
                          {current && " (turno vigente)"} · plazo{" "}
                          {fmt(c.deadline)}
                          {c.respondedVia === "link" && " · por correo"}
                          {c.respondedVia === "session" && " · en la página"}
                        </li>
                      );
                    })}
                  </ol>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex items-center gap-2 flex-wrap text-xs">
        <button
          type="button"
          className="btn btn-ghost text-xs"
          aria-expanded={panel === "weights"}
          onClick={() => setPanel(panel === "weights" ? "none" : "weights")}
        >
          Pesos y faltas
        </button>
        <button
          type="button"
          className="btn btn-ghost text-xs"
          aria-expanded={panel === "events"}
          onClick={() => setPanel(panel === "events" ? "none" : "events")}
        >
          Registro de eventos
        </button>
        <span style={{ color: "var(--color-text-muted)" }}>
          Cola de correos (todos los cursos):{" "}
          {(view.emails.PENDING ?? 0) + (view.emails.SENDING ?? 0)} por enviar ·{" "}
          {view.emails.SENT ?? 0} enviados
          {(view.emails.ERROR ?? 0) > 0 && (
            <strong style={{ color: "var(--color-error, #c62828)" }}>
              {" "}
              · {view.emails.ERROR} con error
            </strong>
          )}
        </span>
      </div>

      {panel === "weights" && (
        <div className="overflow-x-auto mt-3">
          <p
            className="text-xs mb-2 inline-flex items-center gap-1"
            style={{ color: "var(--color-text-muted)" }}
          >
            A mayor peso, más probable salir en el sorteo.{" "}
            <HelpTip id="pesos" />
          </p>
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
            Mayor peso = más probabilidad de salir. Rechazar o dejar vencer
            ×0,5, aceptar ×0,7, no cumplir ×0,5; se recupera ×1,1 por día tras 3
            semanas sin participar (mínimo 0,1).
          </p>
        </div>
      )}

      {panel === "events" && (
        <ul className="mt-3 space-y-1 max-h-80 overflow-y-auto text-xs">
          {view.events.length === 0 ? (
            <li style={{ color: "var(--color-text-muted)" }}>Sin eventos.</li>
          ) : (
            view.events.map((e) => (
              <li key={e.id} style={{ color: "var(--color-text-dark)" }}>
                <span style={{ color: "var(--color-text-muted)" }}>
                  {fmt(e.at)}
                </span>{" "}
                [{e.type}] {e.reading && <strong>{e.reading}: </strong>}
                {e.detail}
                {e.actor !== "sistema" && (
                  <span style={{ color: "var(--color-text-muted)" }}>
                    {" "}
                    — {e.actor}
                  </span>
                )}
              </li>
            ))
          )}
        </ul>
      )}
      {dialog}
    </section>
  );
}

// Pasos para dejar listo el curso antes del primer sorteo. Desaparece cuando
// los tres están completos; el resto del semestre corre solo.
function SetupChecklist({
  activeStudents,
  hasBook,
  scheduled,
  onStudents,
  onBook,
  onNewReading,
  onImport,
}: {
  activeStudents: number;
  hasBook: boolean;
  scheduled: number;
  onStudents?: () => void;
  onBook: () => void;
  onNewReading: () => void;
  onImport: () => void;
}) {
  const enoughStudents = activeStudents >= CANDIDATES_PER_DRAW;
  if (enoughStudents && hasBook && scheduled > 0) return null;

  const steps = [
    {
      done: enoughStudents,
      title: "Estudiantes matriculados",
      detail: enoughStudents
        ? plural(activeStudents, "estudiante activo", "estudiantes activos")
        : `Hay ${activeStudents}; cada sorteo necesita al menos ${CANDIDATES_PER_DRAW} estudiantes activos. Si no los hay en la fecha, el sorteo se omite.`,
      actions: onStudents
        ? [{ label: "Ir a Estudiantes", run: onStudents }]
        : [],
    },
    {
      done: hasBook,
      title: "Datos del libro",
      detail: hasBook
        ? "Guardados"
        : "Nombre y enlace al PDF: salen en el anuncio de cada sorteo.",
      actions: [{ label: "Completar", run: onBook }],
    },
    {
      done: scheduled > 0,
      title: "Cronograma de sorteos",
      detail:
        scheduled > 0
          ? plural(scheduled, "lectura programada", "lecturas programadas")
          : "Una por lectura del semestre, o todas de una vez con un CSV.",
      actions: [
        { label: "Nueva lectura", run: onNewReading },
        { label: "Importar CSV", run: onImport },
      ],
    },
  ];

  return (
    <section
      aria-label="Preparar las lecturas de este curso"
      className="mb-6 p-4 rounded-lg border"
      style={{
        borderColor: "var(--color-accent)",
        background: "var(--color-accent-soft)",
      }}
    >
      <p
        className="text-sm font-semibold mb-3"
        style={{ color: "var(--color-text-dark)" }}
      >
        Preparar las lecturas de este curso
      </p>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-start gap-3">
            {step.done ? (
              <CheckCircle2
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: "var(--color-success)" }}
                aria-label="Hecho"
              />
            ) : (
              <Circle
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: "var(--color-text-muted)" }}
                aria-label="Pendiente"
              />
            )}
            {/* En móvil los botones van debajo del texto. */}
            <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-start gap-2">
              <div className="flex-1 min-w-0">
                <p
                  className="text-sm font-medium"
                  style={{ color: "var(--color-text-dark)" }}
                >
                  {i + 1}. {step.title}
                </p>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-text-medium)" }}
                >
                  {step.detail}
                </p>
              </div>
              {!step.done && (
                <div className="flex gap-2 flex-wrap sm:justify-end">
                  {step.actions.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      className="btn btn-ghost text-xs py-1 px-2"
                      style={{ background: "var(--color-surface)" }}
                      onClick={a.run}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p
        className="text-xs mt-3 inline-flex items-center gap-1"
        style={{ color: "var(--color-text-medium)" }}
      >
        Después todo es automático: cómo avanza una lectura{" "}
        <HelpTip id="comoAvanza" />
      </p>
    </section>
  );
}
