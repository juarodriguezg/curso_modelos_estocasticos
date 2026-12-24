"use client";

import {
  BookOpen,
  CalendarRange,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import StudentHeader from "@/components/StudentHeader";

interface Enrollment {
  courseId: string;
  group: string;
  status: string;
  isMonitor: boolean;
  subject: { code: string; name: string };
  period: { name: string };
}

interface UserData {
  id: string;
  email: string;
  name: string;
  role: string;
  grupo: number;
  enrollments?: Enrollment[];
}

const GROUP_COLORS = ["#3b82f6", "#22c55e", "#a855f7", "#f97316", "#14b8a6"];

const ROLE_BADGE: Record<string, { text: string; bg: string }> = {
  student: { text: "Estudiante", bg: "var(--color-section)" },
  teacher: { text: "Profesor", bg: "var(--color-accent)" },
  admin: { text: "Administrador", bg: "var(--color-header)" },
};

// Accesos del panel que se muestran en el perfil de un administrador. La
// gestión (usuarios, temas, visibilidad) vive en /admin/dashboard.
const ADMIN_SHORTCUTS = [
  { href: "/admin/dashboard", label: "Asignaturas", icon: BookOpen },
  { href: "/admin/dashboard/temas", label: "Temas", icon: FileText },
  { href: "/admin/dashboard/periodos", label: "Periodos", icon: CalendarRange },
  { href: "/admin/dashboard/cursos", label: "Cursos", icon: GraduationCap },
  { href: "/admin/dashboard/usuarios", label: "Usuarios", icon: Users },
];

export default function PerfilPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login?redirect=/perfil");
      return;
    }
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        if (!r.ok) throw new Error("No autorizado");
        return r.json();
      })
      .then((d) => setUser(d.user))
      .catch(() => {
        localStorage.removeItem("token");
        router.push("/login?redirect=/perfil");
      });
  }, [router]);

  const badge = ROLE_BADGE[user?.role ?? "student"] ?? ROLE_BADGE.student;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--color-background)" }}
    >
      <StudentHeader title="Perfil" />

      <main className="flex-grow max-w-5xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
        {!user ? (
          <div
            className="w-12 h-12 border-4 rounded-full animate-spin mx-auto mt-12"
            style={{
              borderColor: "var(--color-accent)",
              borderTopColor: "transparent",
            }}
            title="Cargando"
          />
        ) : (
          <>
            <section className="card p-6 animate-fadeIn">
              <div className="flex items-center gap-4 mb-3">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{ background: "var(--color-accent-soft)" }}
                >
                  <User
                    className="w-6 h-6"
                    style={{ color: "var(--color-accent)" }}
                  />
                </div>
                <div>
                  <h2
                    className="text-xl font-semibold"
                    style={{ color: "var(--color-text-dark)" }}
                  >
                    {user.name}
                  </h2>
                  <div className="flex gap-2 mt-1 flex-wrap">
                    <span
                      className="inline-block px-2 py-0.5 rounded text-xs font-medium text-white"
                      style={{ background: badge.bg }}
                    >
                      {badge.text}
                    </span>
                    {user.enrollments?.length ? (
                      user.enrollments.map((e, i) => (
                        <span
                          key={e.courseId}
                          className="inline-block px-2 py-0.5 rounded text-xs font-medium text-white"
                          style={{
                            background: GROUP_COLORS[i % GROUP_COLORS.length],
                          }}
                          title={`${e.subject.name} · ${e.period.name}`}
                        >
                          {e.subject.code} · Grupo {e.group}
                          {e.isMonitor ? " · Monitor" : ""}
                        </span>
                      ))
                    ) : user.grupo ? (
                      <span
                        className="inline-block px-2 py-0.5 rounded text-xs font-medium text-white"
                        style={{
                          background: user.grupo === 1 ? "#3b82f6" : "#22c55e",
                        }}
                      >
                        Grupo {user.grupo}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div
                className="text-sm flex items-center gap-2"
                style={{ color: "var(--color-text-medium)" }}
              >
                <Mail className="w-4 h-4" /> {user.email}
              </div>
            </section>

            {user.role === "student" && (
              <Link
                href="/lecturas"
                className="card card-interactive p-5 flex items-center gap-3"
              >
                <BookOpen
                  className="w-6 h-6"
                  style={{ color: "var(--color-accent)" }}
                />
                <div>
                  <div
                    className="font-semibold"
                    style={{ color: "var(--color-text-dark)" }}
                  >
                    Mis lecturas
                  </div>
                  <div
                    className="text-sm"
                    style={{ color: "var(--color-text-medium)" }}
                  >
                    Sorteos, tu turno para responder y los avisos de tus cursos.
                  </div>
                </div>
              </Link>
            )}

            {user.role === "admin" && (
              <section className="card p-6 animate-fadeIn">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <h2
                    className="text-lg font-semibold"
                    style={{ color: "var(--color-header)" }}
                  >
                    Administración
                  </h2>
                  <Link
                    href="/admin/dashboard"
                    className="btn btn-primary text-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" /> Ir al panel
                  </Link>
                </div>
                <ul className="grid gap-3 grid-cols-2 sm:grid-cols-5">
                  {ADMIN_SHORTCUTS.map((s) => {
                    const Icon = s.icon;
                    return (
                      <li key={s.href}>
                        <Link
                          href={s.href}
                          className="card card-interactive p-4 flex flex-col items-center gap-2 text-sm text-center h-full"
                          style={{ color: "var(--color-text-dark)" }}
                        >
                          <Icon
                            className="w-5 h-5"
                            style={{ color: "var(--color-accent)" }}
                          />
                          {s.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
