import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

const inter = Inter({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Curso de Modelos Estocásticos",
  description:
    "Modelos estocásticos y simulación en computación y comunicaciones - Universidad Nacional de Colombia",
  keywords: [
    "modelos estocásticos",
    "simulación",
    "probabilidad",
    "telecomunicaciones",
    "universidad nacional",
  ],
};

const THEME_SCRIPT =
  "try{if(localStorage.getItem('theme')==='dark')document.documentElement.setAttribute('data-theme','dark')}catch(e){}";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Aplica el tema guardado antes de pintar, en todas las páginas
            (antes solo lo aplicaba el menú lateral). */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script fijo, sin datos del usuario
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
      </head>
      <body className={`${inter.variable} antialiased`}>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
