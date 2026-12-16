/**
 * Prefija una ruta absoluta del sitio con el basePath (si lo hay).
 *
 * Next lo hace solo para <Link> y router.push, pero NO para fetch(),
 * <a href>, ni el src de next/image. Usa `ruta('/api/registro')` siempre que
 * escribas una ruta que empiece con "/". Con BASE_PATH vacío no cambia nada.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/**
 * La URL absoluta de una página del sitio, para lo que sale de él: el evento
 * de calendario y los correos. `sitio` sale de `urlSitio()` (src/lib/sitio.ts).
 */
export function urlAbsoluta(sitio: string, absoluta: string): string {
  return `${sitio.replace(/\/$/, '')}${BASE_PATH}${absoluta}`;
}

/**
 * La URL de la puerta (/ingreso). Nunca es el Zoom directo: entrar por
 * /ingreso es lo que pasa lista y decide qué correo llega después de la clase.
 */
export function urlPuerta(sitio: string): string {
  return urlAbsoluta(sitio, '/ingreso');
}

export function ruta(absoluta: string): string {
  if (!absoluta.startsWith('/')) return absoluta;
  return `${BASE_PATH}${absoluta}`;
}
