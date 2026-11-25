// Destino seguro para ?redirect=: solo rutas internas del sitio. Rechaza
// "//otro.com" y "/\otro.com", que los navegadores tratan como otro dominio.
export function safeRedirectPath(target: string | null | undefined): string {
  return target &&
    target.startsWith("/") &&
    !target.startsWith("//") &&
    !target.startsWith("/\\")
    ? target
    : "/";
}
