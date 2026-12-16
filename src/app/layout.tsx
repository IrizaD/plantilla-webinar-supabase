import type { Metadata, Viewport } from 'next';
import { Schibsted_Grotesk, Figtree } from 'next/font/google';
import { MARCA } from '@/contenido/marca';
import { variablesDeFondos } from '@/lib/fondos';
import './globals.css';

// Tipografías: Schibsted Grotesk para titulares (firme, de periódico moderno)
// y Figtree para todo lo demás (muy legible en celular). Cámbialas aquí por
// cualquier otra de Google Fonts: next/font las descarga solas al compilar.
const display = Schibsted_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--fuente-display',
  display: 'swap',
});

const sans = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--fuente-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(MARCA.sitio),
  title: MARCA.seo.titulo,
  description: MARCA.seo.descripcion,
  openGraph: {
    title: MARCA.seo.titulo,
    description: MARCA.seo.descripcion,
    type: 'website',
    locale: MARCA.seo.locale,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: MARCA.seo.color,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Las variables de next/font van en <html>, no en <body>: el bloque @theme
  // de Tailwind las resuelve desde :root, y si solo existen en body quedan
  // inválidas ahí arriba y todas las utilidades de fuente caen al sistema.
  return (
    <html
      lang="es"
      className={`${display.variable} ${sans.variable}`}
      style={variablesDeFondos() as React.CSSProperties}
    >
      <body>{children}</body>
    </html>
  );
}
