"use client";

import { useEffect, useState } from "react";

interface LinkInfo {
  action: "accept" | "reject";
  student: string;
  reading: string;
  course: string;
  deadline: string | null;
  delivery: string | null;
  canAct: boolean;
  reason: string | null;
}

// Confirmación de la respuesta desde el correo (sin iniciar sesión). Mostrar la
// página no cambia nada: la respuesta se registra al pulsar "Confirmar".
export default function ResponderPage() {
  const [token, setToken] = useState<string | null>(null);
  const [info, setInfo] = useState<LinkInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    setToken(t);
    if (!t) {
      setError("El enlace no es válido o ya venció");
      return;
    }
    fetch(`/api/lecturas/link?t=${encodeURIComponent(t)}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (r.ok) setInfo(data);
        else setError(data.error || "El enlace no es válido o ya venció");
      })
      .catch(() => setError("Error de conexión"));
  }, []);

  const confirm = async () => {
    setSending(true);
    const r = await fetch("/api/lecturas/link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t: token }),
    });
    const data = await r.json().catch(() => ({}));
    setSending(false);
    if (r.ok) setDone(true);
    else setError(data.error || "No se pudo registrar tu respuesta");
  };

  const accept = info?.action === "accept";

  return (
    <main
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "var(--color-background)" }}
    >
      <div className="card p-6 w-full max-w-md">
        <h1
          className="text-xl font-semibold mb-3"
          style={{ color: "var(--color-header)" }}
        >
          {done
            ? "Respuesta registrada"
            : !info
              ? "Responder la lectura"
              : accept
                ? "Aceptar la lectura"
                : "Rechazar la lectura"}
        </h1>

        {error && (
          <p
            className="text-sm"
            role="alert"
            style={{ color: "var(--color-text-dark)" }}
          >
            {error}
          </p>
        )}

        {info && !error && (
          <>
            <p className="text-sm" style={{ color: "var(--color-text-dark)" }}>
              {info.student}
            </p>
            <p
              className="text-sm mt-2"
              style={{ color: "var(--color-text-dark)" }}
            >
              <strong>{info.reading}</strong>
              <br />
              <span style={{ color: "var(--color-text-medium)" }}>
                {info.course}
              </span>
            </p>
            {info.deadline && !done && (
              <p
                className="text-xs mt-2"
                style={{ color: "var(--color-text-muted)" }}
              >
                Plazo para responder: {info.deadline}
                {info.delivery && (
                  <>
                    <br />
                    Entrega de la lectura: {info.delivery}
                  </>
                )}
              </p>
            )}

            {done ? (
              <p
                className="text-sm mt-4"
                style={{ color: "var(--color-text-dark)" }}
              >
                {accept
                  ? "La lectura quedó asignada a ti. Te llegará un correo de confirmación."
                  : "Registramos tu rechazo; el turno pasa al siguiente candidato."}
              </p>
            ) : info.canAct ? (
              <>
                {!accept && (
                  <p
                    className="text-sm mt-4"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    Si rechazas, el turno pasa al siguiente candidato y tu peso
                    en los próximos sorteos de este curso baja a la mitad.
                  </p>
                )}
                <button
                  type="button"
                  className="btn btn-primary mt-4 disabled:opacity-50"
                  disabled={sending}
                  onClick={confirm}
                >
                  {sending
                    ? "Enviando..."
                    : accept
                      ? "Confirmar: acepto"
                      : "Confirmar: no acepto"}
                </button>
              </>
            ) : (
              <p
                className="text-sm mt-4"
                style={{ color: "var(--color-text-dark)" }}
              >
                {info.reason}
              </p>
            )}
          </>
        )}

        <p className="text-xs mt-6">
          <a
            href="/lecturas"
            className="hover:underline"
            style={{ color: "var(--color-accent)" }}
          >
            Ir a Mis lecturas
          </a>
        </p>
      </div>
    </main>
  );
}
