"use client";

import {
  BookOpen,
  CalendarRange,
  ChevronRight,
  ExternalLink,
  FileText,
  GraduationCap,
  LogOut,
  Moon,
  Sun,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout, useDarkMode } from "@/lib/client/session";

// Secciones del panel. "match" decide qué pestaña queda activa en las
// páginas de detalle (p. ej. una asignatura activa "Asignaturas").
const SECTIONS = [
  {
    href: "/admin/dashboard",
    label: "Asignaturas",
    icon: BookOpen,
    match: (p: string) =>
      p === "/admin/dashboard" || p.startsWith("/admin/dashboard/subjects"),
  },
  {
    href: "/admin/dashboard/temas",
    label: "Temas",
    icon: FileText,
    match: (p: string) => p.startsWith("/admin/dashboard/temas"),
  },
  {
    href: "/admin/dashboard/periodos",
    label: "Periodos",
    icon: CalendarRange,
    match: (p: string) => p.startsWith("/admin/dashboard/periodos"),
  },
  {
    href: "/admin/dashboard/cursos",
    label: "Cursos",
    icon: GraduationCap,
    match: (p: string) => p.startsWith("/admin/dashboard/cursos"),
  },
  {
    href: "/admin/dashboard/usuarios",
    label: "Usuarios",
    icon: Users,
    match: (p: string) => p.startsWith("/admin/dashboard/usuarios"),
  },
];

// Pestañas del panel de administración.
export function AdminNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Secciones del panel"
      className="flex gap-1 overflow-x-auto -mb-px"
    >
      {SECTIONS.map((s) => {
        const active = s.match(pathname);
        const Icon = s.icon;
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap"
            style={{
              borderColor: active ? "var(--color-accent)" : "transparent",
              color: active ? "var(--color-accent)" : "var(--color-text-muted)",
            }}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Marco común de todo el panel (lo pone el layout de /admin/dashboard): la
// misma cabecera, con el usuario, el modo oscuro y salir, y las pestañas.
export function AdminFrame({
  userName,
  children,
}: {
  userName: string;
  children: ReactNode;
}) {
  const [dark, toggleDark] = useDarkMode();
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--color-background)" }}
    >
      <header
        className="border-b shadow-sm"
        style={{
          background: "var(--color-surface)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 flex items-center justify-between gap-3">
          <Link
            href="/admin/dashboard"
            className="text-base sm:text-lg font-semibold whitespace-nowrap"
            style={{ color: "var(--color-header)" }}
          >
            <span className="sm:hidden">Panel</span>
            <span className="hidden sm:inline">Panel de administración</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Link
              href="/"
              className="btn btn-ghost btn-compact text-sm"
              title="Ver el sitio como estudiante"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span className="hidden md:inline">Ver sitio</span>
            </Link>
            <Link
              href="/perfil"
              className="btn btn-ghost btn-compact text-sm"
              title="Mi perfil"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span className="hidden md:inline max-w-40 truncate">
                {userName}
              </span>
            </Link>
            <button
              type="button"
              onClick={toggleDark}
              className="btn btn-ghost btn-compact"
              aria-label={dark ? "Activar modo claro" : "Activar modo oscuro"}
              title={dark ? "Modo claro" : "Modo oscuro"}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="btn btn-ghost btn-compact text-sm"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-2 sm:px-4 mt-2">
          <AdminNav />
        </div>
      </header>
      <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-6 w-full">
        {children}
      </main>
    </div>
  );
}

export interface Crumb {
  label: string;
  href?: string;
}

// Encabezado de cada página del panel: ruta de migas, título y acciones.
export function AdminShell({
  title,
  subtitle,
  breadcrumbs = [],
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  breadcrumbs?: Crumb[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="animate-fadeIn">
      {breadcrumbs.length > 0 && (
        <nav aria-label="Ruta" className="mb-2">
          <ol
            className="flex flex-wrap items-center gap-1 text-xs"
            style={{ color: "var(--color-text-muted)" }}
          >
            {breadcrumbs.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex items-center gap-1">
                {i > 0 && (
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                )}
                {c.href ? (
                  <Link
                    href={c.href}
                    className="hover:underline"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page">{c.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-6">
        <div className="min-w-0">
          <h1
            className="text-2xl font-semibold"
            style={{ color: "var(--color-text-dark)" }}
          >
            {title}
          </h1>
          {subtitle && (
            <div
              className="text-sm mt-1"
              style={{ color: "var(--color-text-medium)" }}
            >
              {subtitle}
            </div>
          )}
        </div>
        {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status: "ACTIVE" | "FINALIZED" }) {
  const active = status === "ACTIVE";
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-xs font-medium"
      style={{
        background: active ? "var(--color-success)" : "var(--color-text-muted)",
        color: "white",
      }}
    >
      {active ? "Activo" : "Finalizado"}
    </span>
  );
}

// Estado vacío o de carga, con el mismo aspecto en todas las páginas.
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p
      className="text-sm text-center py-10"
      style={{ color: "var(--color-text-muted)" }}
    >
      {children}
    </p>
  );
}

export const inputClass = "w-full p-2 border rounded text-sm";
export const inputStyle = {
  borderColor: "var(--color-border)",
  background: "var(--color-surface)",
  color: "var(--color-text-dark)",
};
export const labelClass = "block text-sm font-medium mb-1";
