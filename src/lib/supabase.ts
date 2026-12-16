/**
 * Cliente de Supabase, solo para el servidor.
 *
 * Supabase es la única base de datos del proyecto:
 *  - `configuracion`: lo que se edita en /admin (fecha, enlaces, precio…);
 *  - `contactos` e `inscripciones`: la gente y lo que hizo en cada clase;
 *  - `envios`: qué correo se le mandó a quién;
 *  - `latidos`: cuándo corrieron por última vez los recordatorios.
 *
 * Se habla con la API REST de Supabase (PostgREST) con `fetch`, sin librería:
 * son pocas consultas y así se ve exactamente qué se pide. La llave secreta
 * NUNCA sale al navegador: este archivo es `server-only` y las tablas tienen
 * RLS sin políticas (ver supabase/esquema.sql).
 */
import 'server-only';
import { fetchConReintento } from './red';

/** Etiqueta de caché para invalidar la config cuando el panel la guarda. */
export const CONFIG_CACHE_TAG = 'configuracion';

function credenciales(): { url: string; llave: string } {
  const url = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
  const llave = process.env.SUPABASE_SECRET_KEY ?? '';
  if (!url || !llave) {
    throw new Error('Faltan SUPABASE_URL y/o SUPABASE_SECRET_KEY en las variables de entorno.');
  }
  return { url, llave };
}

/** true si las dos variables existen. No prueba que funcionen. */
export function hayCredenciales(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

/**
 * Las llaves nuevas (`sb_secret_…`) van solo en `apikey`: no son JWT y
 * Supabase las rechaza como `Authorization: Bearer`. La llave vieja
 * `service_role` (empieza con `eyJ`) sí es JWT y va en los dos.
 */
function cabeceras(llave: string, extra?: Record<string, string>): HeadersInit {
  return {
    apikey: llave,
    ...(llave.startsWith('eyJ') ? { Authorization: `Bearer ${llave}` } : {}),
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function errorLegible(res: Response, que: string): Promise<Error> {
  const texto = (await res.text()).slice(0, 300);
  return new Error(`Supabase ${que} devolvió ${res.status}: ${texto}`);
}

interface OpcionesLectura {
  /** Sin caché de Next: para el panel y justo después de escribir. */
  fresco?: boolean;
  /** Etiquetas de caché (solo si no es `fresco`). */
  tags?: string[];
  /** Segundos de caché (solo si no es `fresco`). */
  revalidate?: number;
}

/**
 * GET a una tabla o vista. `consulta` es la parte de PostgREST después del
 * nombre: `select=clave,valor&order=clave`.
 */
export async function seleccionar<T>(
  tabla: string,
  consulta: string,
  opciones: OpcionesLectura = { fresco: true },
): Promise<T[]> {
  const { url, llave } = credenciales();
  const res = await fetchConReintento(`${url}/rest/v1/${tabla}?${consulta}`, {
    headers: cabeceras(llave),
    ...(opciones.fresco
      ? { cache: 'no-store' as const }
      : { next: { revalidate: opciones.revalidate ?? 300, tags: opciones.tags ?? [] } }),
  });
  if (!res.ok) throw await errorLegible(res, `leer ${tabla}`);
  return (await res.json()) as T[];
}

/**
 * Cuenta filas sin traerlas: `HEAD` + `Prefer: count=exact`.
 * `filtro` es la parte de PostgREST: `clase=eq.2026-12-17&asistio_en=not.is.null`.
 */
export async function contar(tabla: string, filtro: string): Promise<number> {
  const { url, llave } = credenciales();
  const res = await fetchConReintento(`${url}/rest/v1/${tabla}?select=id&${filtro}`, {
    method: 'HEAD',
    headers: cabeceras(llave, { Prefer: 'count=exact' }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Supabase contar ${tabla} devolvió ${res.status}`);
  const rango = res.headers.get('content-range') ?? '';
  const total = Number(rango.split('/')[1]);
  return Number.isFinite(total) ? total : 0;
}

/** Inserta o actualiza filas por su llave primaria (o por `alConflicto`). */
export async function upsert(
  tabla: string,
  filas: Record<string, unknown>[],
  alConflicto?: string,
): Promise<void> {
  const { url, llave } = credenciales();
  const parametro = alConflicto ? `?on_conflict=${alConflicto}` : '';
  const res = await fetchConReintento(`${url}/rest/v1/${tabla}${parametro}`, {
    method: 'POST',
    headers: cabeceras(llave, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(filas),
    cache: 'no-store',
  });
  if (!res.ok) throw await errorLegible(res, `guardar en ${tabla}`);
}

/** PATCH a las filas que cumplan `filtro` (sintaxis de PostgREST). */
export async function actualizar(
  tabla: string,
  filtro: string,
  cambios: Record<string, unknown>,
): Promise<void> {
  const { url, llave } = credenciales();
  const res = await fetchConReintento(`${url}/rest/v1/${tabla}?${filtro}`, {
    method: 'PATCH',
    headers: cabeceras(llave, { Prefer: 'return=minimal' }),
    body: JSON.stringify(cambios),
    cache: 'no-store',
  });
  if (!res.ok) throw await errorLegible(res, `actualizar ${tabla}`);
}

/** Llama una función de la base (las de supabase/esquema.sql). */
export async function rpc<T>(funcion: string, parametros: Record<string, unknown>): Promise<T> {
  const { url, llave } = credenciales();
  const res = await fetchConReintento(`${url}/rest/v1/rpc/${funcion}`, {
    method: 'POST',
    headers: cabeceras(llave),
    body: JSON.stringify(parametros),
    cache: 'no-store',
  });
  if (!res.ok) throw await errorLegible(res, `rpc ${funcion}`);
  return (await res.json()) as T;
}

// ─── Lo que usan las rutas ──────────────────────────────────────────────────

export interface FilaConfig {
  clave: string;
  valor: string;
}

/**
 * La configuración del panel. Por defecto se cachea 5 minutos y se invalida
 * al guardar (`revalidateTag(CONFIG_CACHE_TAG)`), así que las páginas no le
 * preguntan a Supabase en cada visita.
 */
export async function leerFilasConfig(opciones?: { fresco?: boolean }): Promise<FilaConfig[]> {
  return seleccionar<FilaConfig>(
    'configuracion',
    'select=clave,valor',
    opciones?.fresco ? { fresco: true } : { tags: [CONFIG_CACHE_TAG], revalidate: 300 },
  );
}

export async function guardarFilasConfig(filas: FilaConfig[]): Promise<void> {
  if (filas.length === 0) return;
  const ahora = new Date().toISOString();
  await upsert(
    'configuracion',
    filas.map((f) => ({ ...f, actualizado: ahora })),
    'clave',
  );
}

export type TipoActividad = 'registro' | 'ingreso' | 'interesado' | 'oferta';

export interface ActividadEntrante {
  tipo: TipoActividad;
  email: string;
  nombre: string;
  telefono: string;
  fuente: string;
  utm: Record<string, string>;
  pais: string;
  region: string;
  ciudad: string;
  /** La clase a la que corresponde: día (YYYY-MM-DD), inicio y fin. */
  clase: { dia: string; inicioMs: number; finMs: number } | null;
}

export interface ResultadoActividad {
  contacto_id: string;
  inscripcion_id: string | null;
  /** true si es un registro nuevo a esa clase: toca correo de confirmación. */
  nueva: boolean;
}

/** Todo lo que hace un formulario, en una sola llamada atómica. */
export async function registrarActividad(a: ActividadEntrante): Promise<ResultadoActividad> {
  return rpc<ResultadoActividad>('registrar_actividad', {
    p_tipo: a.tipo,
    p_email: a.email,
    p_nombre: a.nombre,
    p_telefono: a.telefono,
    p_fuente: a.fuente,
    p_utm: a.utm,
    p_pais: a.pais,
    p_region: a.region,
    p_ciudad: a.ciudad,
    p_clase: a.clase?.dia ?? null,
    p_inicio: a.clase ? new Date(a.clase.inicioMs).toISOString() : null,
    p_fin: a.clase ? new Date(a.clase.finMs).toISOString() : null,
  });
}

/** Anota que una tarea corrió (para el aviso del panel). Nunca lanza. */
export async function latido(nombre: string, detalle: string): Promise<void> {
  try {
    await upsert('latidos', [{ nombre, ultima: new Date().toISOString(), detalle }], 'nombre');
  } catch (error) {
    console.error(`No se pudo anotar el latido de ${nombre}:`, error);
  }
}

export async function leerLatido(
  nombre: string,
): Promise<{ ultima: string; detalle: string } | null> {
  const filas = await seleccionar<{ ultima: string; detalle: string }>(
    'latidos',
    `select=ultima,detalle&nombre=eq.${encodeURIComponent(nombre)}`,
  );
  return filas[0] ?? null;
}

/**
 * Pasa un teléfono a E.164 (+525512345678). Así se guarda igual venga como
 * venga, y se puede usar tal cual en WhatsApp.
 */
export function aE164(raw: string, ladaPorDefecto = '52'): string {
  const limpio = raw.trim();
  if (limpio.startsWith('+')) return '+' + limpio.slice(1).replace(/\D/g, '');

  const digitos = limpio.replace(/\D/g, '');
  if (!digitos) return '';
  // 10 dígitos = número nacional sin lada de país.
  if (digitos.length === 10) return `+${ladaPorDefecto}${digitos}`;
  // Mexicanos viejos con el 1 después del 52.
  if (digitos.length === 13 && digitos.startsWith('521')) {
    return `+52${digitos.slice(3)}`;
  }
  return `+${digitos}`;
}
