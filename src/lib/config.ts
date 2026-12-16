/**
 * La configuración del webinar, tal como se edita en /admin.
 *
 * Vive en la tabla `configuracion` de Supabase: una fila por campo, con la
 * `clave` de `campos.ts`. Las páginas la leen con caché de 5 minutos; el panel
 * la invalida al guardar, así que un cambio se ve al instante.
 *
 * Si Supabase no responde, Next sigue sirviendo la última lectura buena que
 * tenga en caché. Solo si nunca hubo una se usan los valores por defecto
 * (`degradado`), y las páginas que lo necesitan lo tratan aparte: la puerta
 * de la sala, por ejemplo, se abre.
 */
import 'server-only';
import { revalidateTag } from 'next/cache';
import { leerFilasConfig, guardarFilasConfig, rpc, hayCredenciales, CONFIG_CACHE_TAG } from './supabase';
import {
  parsearDia,
  parsearHora,
  parsearZona,
  parsearBooleano,
  parsearEntero,
  parsearUrl,
  parsearFecha,
  parsearModo,
  parsearPuerta,
} from './parseo';
import { calcularOcurrencia } from './schedule';
import { CAMPOS, POR_DEFECTO, type CampoConfig, type ConfigWebinar } from './campos';
export { CAMPOS, type CampoConfig, type ConfigWebinar };

function limpiar(valor: string | null | undefined): string {
  return (valor ?? '').trim();
}

/** Arma la configuración completa a partir de las filas de la tabla. */
function configDesdeFilas(filas: Array<{ clave: string; valor: string }>): ConfigWebinar {
  const config = { ...POR_DEFECTO };
  const claves = new Set<string>(CAMPOS.map((c) => c.clave));
  for (const fila of filas) {
    if (!claves.has(fila.clave)) continue;
    const valor = limpiar(fila.valor);
    if (valor) config[fila.clave as keyof ConfigWebinar] = valor;
  }
  return config;
}

/**
 * Devuelve los valores **crudos**, tal como están guardados, para que el
 * panel muestre exactamente lo que hay. La interpretación tolerante (aceptar
 * "jueves" en vez de "4") ocurre en `aPublica`.
 */
export async function leerConfig(opciones?: { fresco?: boolean }): Promise<ConfigWebinar> {
  return (await leerConfigSegura(opciones)).config;
}

/**
 * La configuración que usan las páginas. `degradado` = Supabase no respondió
 * y no había nada en caché: se anuncian los valores por defecto.
 */
export async function leerConfigSegura(opciones?: { fresco?: boolean }): Promise<{
  config: ConfigWebinar;
  degradado: boolean;
}> {
  try {
    const filas = await leerFilasConfig(opciones);
    return { config: configDesdeFilas(filas), degradado: false };
  } catch (error) {
    // Sin credenciales (una copia recién clonada, o el build) basta una línea.
    console.error(
      'Supabase no respondió al leer la configuración:',
      hayCredenciales() ? error : 'faltan SUPABASE_URL y SUPABASE_SECRET_KEY',
    );
    return { config: { ...POR_DEFECTO }, degradado: true };
  }
}

/**
 * Guarda solo los campos que llegaron en `cambios` y devuelve la
 * configuración resultante.
 *
 * Si cambió la fecha o la hora, quienes ya estaban inscritos a la próxima
 * clase se pasan a la nueva (`mover_clase`): sus recordatorios salen a la
 * hora nueva, no a la vieja.
 */
export async function guardarConfig(cambios: Partial<ConfigWebinar>): Promise<{
  config: ConfigWebinar;
  movidos: number;
}> {
  const filas = CAMPOS.filter((c) => cambios[c.clave] !== undefined).map((c) => ({
    clave: c.clave as string,
    valor: (cambios[c.clave] ?? '').trim(),
  }));
  await guardarFilasConfig(filas);

  // Invalida para las PRÓXIMAS peticiones (páginas, registros).
  revalidateTag(CONFIG_CACHE_TAG, { expire: 0 });

  // Dentro de esta misma petición la caché todavía trae lo de antes:
  // se relee sin caché.
  const config = await leerConfig({ fresco: true });

  let movidos = 0;
  const tocaHorario = ['modo', 'fechaUnica', 'diaSemana', 'hora', 'zonaHoraria', 'duracionMinutos']
    .some((k) => cambios[k as keyof ConfigWebinar] !== undefined);
  if (tocaHorario) {
    const o = calcularOcurrencia(aPublica(config));
    if (o.estado === 'proximo') {
      try {
        movidos = await rpc<number>('mover_clase', {
          p_clase: o.fechaIso,
          p_inicio: new Date(o.inicioMs).toISOString(),
          p_fin: new Date(o.finMs).toISOString(),
        });
      } catch (error) {
        console.error('No se pudieron mover las inscripciones a la nueva hora:', error);
      }
    }
  }

  return { config, movidos };
}

/** Solo lo que el navegador puede ver sin filtrar secretos. */
export interface ConfigPublica {
  tituloWebinar: string;
  modo: 'recurrente' | 'fecha';
  fechaUnica: string;
  diaSemana: string;
  hora: string;
  zonaHoraria: string;
  duracionMinutos: number;
  activo: boolean;
  antelacionMinutos: number;
  puerta: 'auto' | 'abierta' | 'cerrada';
  /**
   * Si hay enlace de sala cargado. El enlace en sí NO es público: todo lo que
   * está en esta interfaz puede acabar en el HTML de una página, y la llave de
   * la sala solo la entrega la puerta cuando está abierta (`enlaceDeLaSala`).
   */
  haySala: boolean;
  enlaceGrupoWhatsapp: string;
  enlaceSoporte: string;
  enlaceOferta: string;
  enlaceCheckout: string;
  enlaceApartado: string;
  precio: number;
  /** Código de moneda de tres letras, en mayúsculas. */
  moneda: string;
  minutosOferta: number;
  pixelFacebook: string;
  videoGracias: string;
  correosActivos: boolean;
}

/**
 * La llave de la sala (Zoom). Solo para el servidor: la usa la puerta al
 * responder a quien ya pasó lista, nunca una página ni el calendario.
 *
 * Respaldo por variable de entorno: si Supabase no responde a la hora de la
 * clase no hay de dónde sacarla.
 */
export function enlaceDeLaSala(config: ConfigWebinar): string {
  return (
    parsearUrl(config.enlaceIngreso) ||
    parsearUrl(process.env.ENLACE_SALA_RESPALDO ?? '')
  );
}

/**
 * Interpreta la configuración cruda para usarla en la página.
 *
 * Aquí es donde el sistema aguanta que alguien haya editado la tabla a mano
 * en Supabase: se aceptan "jueves", "8 pm", "SÍ" y una zona horaria con typo
 * no tumba nada. Ver `parseo.ts`.
 */
export function aPublica(config: ConfigWebinar): ConfigPublica {
  return {
    tituloWebinar: config.tituloWebinar,
    modo: parsearModo(config.modo),
    fechaUnica: parsearFecha(config.fechaUnica),
    diaSemana: String(parsearDia(config.diaSemana)),
    hora: parsearHora(config.hora),
    zonaHoraria: parsearZona(config.zonaHoraria),
    duracionMinutos: parsearEntero(config.duracionMinutos, 90, 5, 600),
    activo: parsearBooleano(config.activo),
    antelacionMinutos: parsearEntero(config.antelacionMinutos, 15, 0, 240),
    puerta: parsearPuerta(config.puerta),
    haySala: enlaceDeLaSala(config) !== '',
    enlaceGrupoWhatsapp: parsearUrl(config.enlaceGrupoWhatsapp),
    enlaceSoporte: parsearUrl(config.enlaceSoporte),
    enlaceOferta: parsearUrl(config.enlaceOferta),
    enlaceCheckout: parsearUrl(config.enlaceCheckout),
    enlaceApartado: parsearUrl(config.enlaceApartado),
    // Tope alto: en pesos colombianos o chilenos un programa son millones.
    precio: parsearEntero(config.precio, 9997, 1, 100_000_000),
    moneda: /^[a-z]{3}$/i.test(config.moneda.trim()) ? config.moneda.trim().toUpperCase() : 'MXN',
    minutosOferta: parsearEntero(config.minutosOferta, 30, 1, 1440),
    // Solo dígitos: el id se interpola en un <script>, así que cualquier otra
    // cosa (el snippet entero pegado por error, o algo peor) se descarta.
    pixelFacebook: /^\d{5,20}$/.test(config.pixelFacebook.trim()) ? config.pixelFacebook.trim() : '',
    videoGracias: parsearUrl(config.videoGracias),
    correosActivos: parsearBooleano(config.correosActivos),
  };
}
