"use client";

import { CircleHelp } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { AYUDA, type AyudaId } from "@/lib/ayuda";

// Ícono «?» con una explicación corta al pulsarlo. Los textos viven en
// src/lib/ayuda.ts para corregirlos sin tocar las páginas. Se cierra con
// Escape, al pulsar fuera o al volver a pulsar el ícono.
export default function HelpTip({ id }: { id: AyudaId }) {
  const entry = AYUDA[id];
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    // Cerca del borde derecho la burbuja se abre hacia la izquierda.
    const r = ref.current?.getBoundingClientRect();
    if (r) setAlignRight(r.left > window.innerWidth - 300);
    setOpen(!open);
  };

  return (
    <span ref={ref} className="relative inline-flex align-middle">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Ayuda: ${entry.title}`}
        className="inline-flex p-0.5 rounded-full transition-opacity opacity-60 hover:opacity-100"
        style={{ color: "var(--color-accent)" }}
      >
        <CircleHelp className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={panelId}
          role="note"
          className={`absolute z-50 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] p-3 rounded-lg border text-left text-xs font-normal leading-relaxed ${alignRight ? "right-0" : "left-0"}`}
          style={{
            background: "var(--color-surface)",
            borderColor: "var(--color-border)",
            color: "var(--color-text-medium)",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <span
            className="block text-sm font-semibold mb-1"
            style={{ color: "var(--color-text-dark)" }}
          >
            {entry.title}
          </span>
          {entry.body.map((p) => (
            <span key={p} className="block mt-1">
              {p}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
