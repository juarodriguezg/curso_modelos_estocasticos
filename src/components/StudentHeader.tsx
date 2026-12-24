"use client";

import {
  BookOpen,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout, NOTIFICATIONS_EVENT, useDarkMode } from "@/lib/client/session";

// Cabecera común de las páginas del estudiante fuera del temario (/perfil,
// /lecturas): mismas opciones y en el mismo orden en todas, con el contador de
// avisos sin leer y el acceso al panel si la cuenta es de administrador.
export default function StudentHeader({ title }: { title: string }) {
  const pathname = usePathname() ?? "";
  const [dark, toggleDark] = useDarkMode();
  const [role, setRole] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    try {
      setRole(JSON.parse(localStorage.getItem("user") ?? "null")?.role ?? null);
    } catch {
      setRole(null);
    }
  }, []);

  useEffect(() => {
    if (role !== "student") return;
    const refresh = () => {
      const token = localStorage.getItem("token");
      fetch("/api/notifications", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setUnread(d.unread))
        .catch(() => {});
    };
    refresh();
    window.addEventListener(NOTIFICATIONS_EVENT, refresh);
    return () => window.removeEventListener(NOTIFICATIONS_EVENT, refresh);
  }, [role]);

  const links = [
    { href: "/", label: "Inicio", icon: Home, show: true },
    {
      href: "/lecturas",
      label: "Mis lecturas",
      icon: BookOpen,
      show: role === "student",
      badge: unread,
    },
    { href: "/perfil", label: "Perfil", icon: User, show: true },
    {
      href: "/admin/dashboard",
      label: "Panel",
      icon: LayoutDashboard,
      show: role === "admin",
    },
  ].filter((l) => l.show);

  return (
    <header
      className="border-b shadow-sm"
      style={{
        background: "var(--color-surface)",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
        <h1
          className="text-lg sm:text-xl font-semibold"
          style={{ color: "var(--color-header)" }}
        >
          {title}
        </h1>
        <nav aria-label="Navegación" className="flex items-center gap-1">
          {links.map((l) => {
            const active = pathname === l.href;
            const Icon = l.icon;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className="btn btn-ghost btn-compact text-sm relative"
                style={active ? { color: "var(--color-accent)" } : undefined}
                title={l.label}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{l.label}</span>
                {!!l.badge && (
                  <span
                    className="ml-1 min-w-5 h-5 px-1 rounded-full text-[0.7rem] font-bold text-white inline-flex items-center justify-center"
                    style={{ background: "var(--color-error)" }}
                  >
                    {l.badge}
                    <span className="sr-only"> avisos sin leer</span>
                  </span>
                )}
              </Link>
            );
          })}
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
        </nav>
      </div>
    </header>
  );
}
