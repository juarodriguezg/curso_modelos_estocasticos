"use client";

import { useCallback, useEffect, useState } from "react";

// Utilidades de sesión y tema compartidas por las páginas del estudiante y del
// panel de administración (antes copiadas en cada página).

// Cierra la sesión: borra la cookie en el servidor y el token local.
export async function logout(redirectTo = "/"): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
  } catch {
    // Aunque falle la red, se limpia la sesión local.
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = redirectTo;
  }
}

// Modo claro/oscuro: atributo data-theme en <html> y preferencia en
// localStorage, el mismo mecanismo que usa el menú lateral.
export function useDarkMode(): [boolean, () => void] {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(localStorage.getItem("theme") === "dark");
  }, []);

  const toggle = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.setAttribute(
        "data-theme",
        next ? "dark" : "light",
      );
      localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  return [dark, toggle];
}

// Avisos de lecturas: las páginas que cambian avisos (responder, tomar una
// lectura, marcar como leídos) emiten este evento para que el contador del
// menú lateral se actualice sin recargar.
export const NOTIFICATIONS_EVENT = "notifications-changed";

export function notifyNotificationsChanged(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
}
