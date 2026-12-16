/**
 * Los cuatro formularios del embudo y lo que significa cada uno.
 *
 *  - `registro`   se apuntó a la clase (landing).
 *  - `ingreso`    entró a la sala por /ingreso (pasa lista).
 *  - `interesado` dejó sus datos en /oferta porque hoy no puede pagar.
 *  - `oferta`     dio clic en «Comprar»: llegó al pago.
 *
 * Cada uno marca su columna en la inscripción de esa clase (`registrado_en`,
 * `asistio_en`, `interesado_en`, `carrito_en`) y avanza la etapa del contacto.
 */
export type TipoFormulario = 'registro' | 'ingreso' | 'interesado' | 'oferta';

export const TIPOS: readonly TipoFormulario[] = [
  'registro',
  'ingreso',
  'interesado',
  'oferta',
] as const;

export function esTipoValido(valor: unknown): valor is TipoFormulario {
  return typeof valor === 'string' && (TIPOS as readonly string[]).includes(valor);
}
