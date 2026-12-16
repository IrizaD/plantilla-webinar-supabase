/**
 * Fotos de fondo opcionales para las secciones. Se inyectan como variables
 * CSS desde layout.tsx (así respetan el basePath) y globals.css las pinta
 * debajo de un velo del color de la sección, para que el texto se lea.
 *
 * Por defecto van vacías: la plantilla usa colores lisos de la paleta.
 * Para poner una foto, sube el archivo a /public/assets y escribe aquí su
 * ruta, por ejemplo '/assets/fondo-hero.webp'. Si con la foto el texto no se
 * lee bien, sube la opacidad del velo en la utilidad correspondiente de
 * globals.css (fondo-hero, fondo-banda, fondo-profundo, fondo-vision,
 * fondo-nebulosa).
 */
import { ruta } from './ruta';

export const FONDOS: Record<string, string> = {
  /** Hero de la landing, /gracias e /ingreso (utilidad fondo-hero). */
  '--f-hero': '',
  /** Bandas destacadas: detalles de la clase e inversión (fondo-banda). */
  '--f-banda': '',
  /** Secciones alternas (fondo-profundo). */
  '--f-profundo': '',
  /** Cierre de la landing (fondo-vision). */
  '--f-cierre': '',
  /** Hero de la oferta (fondo-nebulosa). */
  '--f-oferta': '',
};

/** `{ '--f-hero': 'url(/assets/…)' | 'none', … }` listo para `style` de <html>. */
export function variablesDeFondos(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(FONDOS).map(([k, v]) => [k, v ? `url(${ruta(v)})` : 'none']),
  );
}
