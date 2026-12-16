/**
 * El dominio del sitio, para armar enlaces absolutos (correos, calendario).
 *
 * Orden: la variable SITIO_URL si la pusiste (tu dominio propio); si no, el
 * dominio de producción que Vercel da solo (VERCEL_PROJECT_PRODUCTION_URL,
 * que ya es tu dominio propio cuando lo conectas); y en local, `MARCA.sitio`.
 */
import 'server-only';
import { MARCA } from '@/contenido/marca';

export function urlSitio(): string {
  const propia = (process.env.SITIO_URL ?? '').trim().replace(/\/$/, '');
  if (propia) return propia;
  const vercel = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? '').trim();
  if (vercel) return `https://${vercel}`;
  return MARCA.sitio.replace(/\/$/, '');
}
