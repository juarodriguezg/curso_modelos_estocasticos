import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { safeRedirectPath } from '@/lib/redirect';

const protectedPaths = ['/temas', '/perfil', '/admin', '/lecturas'];
// /lecturas/responder se abre desde el enlace firmado del correo, sin sesión.
const publicPaths = ['/lecturas/responder'];
const authPaths = ['/login'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get('token')?.value;

  const isPublic = publicPaths.some(path => pathname.startsWith(path));
  const isProtected = !isPublic && protectedPaths.some(path => pathname.startsWith(path));
  const isAuthPath = authPaths.some(path => pathname.startsWith(path));

  if (isAuthPath && token) {
    const target = safeRedirectPath(req.nextUrl.searchParams.get('redirect'));
    return NextResponse.redirect(new URL(target, req.url));
  }

  if (isProtected && !token) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/temas/:path*', '/perfil/:path*', '/admin/:path*', '/lecturas/:path*', '/lecturas', '/login']
};
