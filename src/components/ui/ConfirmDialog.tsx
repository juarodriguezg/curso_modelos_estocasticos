"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

export interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  // "danger" para acciones destructivas o que penalizan (botón rojo).
  tone?: "default" | "danger";
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

// Diálogo de confirmación propio (reemplaza window.confirm): mismo estilo en
// todo el sitio, texto explicativo y botón rojo para acciones destructivas.
//
//   const { confirm, dialog } = useConfirm();
//   if (!(await confirm({ title: "¿Eliminar?", tone: "danger" }))) return;
//   ...
//   return <>{...}{dialog}</>;
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const dialog = pending ? (
    <ConfirmDialog options={pending} onClose={close} />
  ) : null;

  return { confirm, dialog };
}

function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions;
  onClose: (ok: boolean) => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const danger = options.tone === "danger";

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar"
        className="absolute inset-0 cursor-default"
        style={{ background: "rgba(0,0,0,0.45)" }}
        onClick={() => onClose(false)}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="card p-6 w-full max-w-md animate-fadeIn relative"
      >
        <h2
          id="confirm-title"
          className="text-lg font-semibold mb-2"
          style={{ color: "var(--color-text-dark)" }}
        >
          {options.title}
        </h2>
        {options.body && (
          <div
            className="text-sm mb-1"
            style={{ color: "var(--color-text-medium)" }}
          >
            {options.body}
          </div>
        )}
        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            className="btn btn-ghost text-sm"
            onClick={() => onClose(false)}
          >
            {options.cancelLabel ?? "Cancelar"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="btn btn-primary text-sm"
            style={
              danger
                ? { background: "var(--color-error, #c62828)", color: "white" }
                : undefined
            }
            onClick={() => onClose(true)}
          >
            {options.confirmLabel ?? "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}
