/**
 * Las reglas de los correos: qué le toca a cada inscripción en este momento.
 *
 * Es lógica pura (sin red, sin `server-only`) para poder probarla sola:
 * `npm run probar:correos`. La usa `recordatorios.ts`, que corre cada 5
 * minutos.
 *
 * Cada correo tiene una VENTANA. Si el recordatorio no corrió justo a tiempo
 * (Supabase dormido, un despliegue), se manda en cuanto vuelva a correr,
 * mientras siga dentro de su ventana. Fuera de ella ya no se manda: un
 * «en una hora empezamos» que llega cuando la clase terminó es peor que nada.
 */

export type TipoEnvio = 'confirmacion' | 'dia_antes' | 'hora_antes' | 'sala_abierta' | 'post_clase';

export const TIPOS_ENVIO: readonly TipoEnvio[] = [
  'confirmacion',
  'dia_antes',
  'hora_antes',
  'sala_abierta',
  'post_clase',
] as const;

const MIN = 60_000;
const HORA = 60 * MIN;

export interface InscripcionParaCorreo {
  inicioMs: number;
  finMs: number;
  registradoMs: number;
  /** null si no entró a la sala. */
  asistioMs: number | null;
  /** null si no ha pagado. */
  pagoMs: number | null;
}

export interface Ventana {
  desde: number;
  hasta: number;
}

/** La ventana de cada correo para esa inscripción, en epoch ms. */
export function ventanaDe(tipo: TipoEnvio, i: InscripcionParaCorreo, antelacionMin: number): Ventana {
  switch (tipo) {
    case 'confirmacion':
      // Desde que se registra hasta que empieza la clase.
      return { desde: i.registradoMs, hasta: i.inicioMs };
    case 'dia_antes':
      return { desde: i.inicioMs - 24 * HORA, hasta: i.inicioMs - 3 * HORA };
    case 'hora_antes':
      return { desde: i.inicioMs - 60 * MIN, hasta: i.inicioMs - 20 * MIN };
    case 'sala_abierta': {
      const abre = i.inicioMs - Math.max(5, antelacionMin) * MIN;
      return { desde: abre, hasta: i.inicioMs + 20 * MIN };
    }
    case 'post_clase':
      return { desde: i.finMs + 1 * HORA, hasta: i.finMs + 24 * HORA };
  }
}

/**
 * ¿Le toca este correo a esta inscripción ahora mismo?
 *
 * Además de la ventana, cada uno tiene su condición para no sonar raro:
 *  - «mañana es la clase» no le llega a quien se registró hace un rato
 *    (ya recibió la confirmación con la misma información);
 *  - «en una hora empezamos», igual;
 *  - «la sala está abierta» no le llega a quien ya entró;
 *  - ninguno de los de después de la clase le llega a quien ya pagó.
 */
export function leToca(
  tipo: TipoEnvio,
  i: InscripcionParaCorreo,
  ahoraMs: number,
  antelacionMin: number,
): boolean {
  const v = ventanaDe(tipo, i, antelacionMin);
  if (ahoraMs < v.desde || ahoraMs >= v.hasta) return false;

  switch (tipo) {
    case 'confirmacion':
      return true;
    case 'dia_antes':
      return i.registradoMs < i.inicioMs - 20 * HORA;
    case 'hora_antes':
      return i.registradoMs < i.inicioMs - 60 * MIN && i.asistioMs === null;
    case 'sala_abierta':
      return i.asistioMs === null;
    case 'post_clase':
      return i.pagoMs === null;
  }
}

/** Qué versión del correo de después de la clase le toca, o null si ninguna. */
export function versionPostClase(
  i: InscripcionParaCorreo,
  hayRepeticion: boolean,
): 'ofertaAsistio' | 'repeticion' | null {
  if (i.asistioMs !== null) return 'ofertaAsistio';
  return hayRepeticion ? 'repeticion' : null;
}

/**
 * Qué inscripciones hay que mirar en cada vuelta, para no leer la tabla
 * entera:
 *  - las de clases que empiezan en las próximas 25 horas o que terminaron
 *    hace menos de un día (recordatorios y correo de después);
 *  - y las registradas en las últimas 2 horas, sea cual sea su clase (por si
 *    la confirmación falló al registrarse y hay que reintentarla).
 */
export function rangoDeBusqueda(ahoraMs: number): {
  inicioDesde: string;
  inicioHasta: string;
  registradoDesde: string;
} {
  return {
    // 24 h de ventana del correo de después + hasta 10 h de clase + margen.
    inicioDesde: new Date(ahoraMs - 36 * HORA).toISOString(),
    inicioHasta: new Date(ahoraMs + 25 * HORA).toISOString(),
    registradoDesde: new Date(ahoraMs - 2 * HORA).toISOString(),
  };
}
