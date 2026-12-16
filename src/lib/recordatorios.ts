/**
 * El motor de los correos: decide qué toca, lo aparta en la base y lo manda.
 *
 * Lo llaman dos lugares:
 *  - `/api/registro`, para la confirmación, en cuanto alguien se registra;
 *  - `/api/cron/recordatorios`, cada 5 minutos (lo dispara Supabase con
 *    pg_cron), para todo lo demás y para reintentar lo que haya fallado.
 *
 * Garantía: nadie recibe dos veces el mismo correo. Antes de mandar, cada
 * correo se aparta con `reservar_envio` (una fila única por inscripción y
 * tipo en la tabla `envios`); si dos vueltas coinciden, solo una se lo queda.
 */
import 'server-only';
import { CORREOS, type DatosCorreo, type Correo } from '@/contenido/correos';
import { MARCA } from '@/contenido/marca';
import { aPublica, type ConfigWebinar } from './config';
import { enviarLote, correosListos, type Mensaje } from './correo';
import { calcularOcurrencia, etiquetaZona, horaLegible } from './schedule';
import { parsearUrl } from './parseo';
import { urlAbsoluta } from './ruta';
import { rpc, seleccionar, actualizar, latido } from './supabase';
import {
  TIPOS_ENVIO,
  leToca,
  versionPostClase,
  rangoDeBusqueda,
  type TipoEnvio,
  type InscripcionParaCorreo,
} from './reglas-correos';

/** Una inscripción con lo necesario para escribirle. */
export interface Destinatario extends InscripcionParaCorreo {
  inscripcionId: string;
  email: string;
  nombre: string;
}

/** Lo que trae la consulta a Supabase. */
interface FilaInscripcion {
  id: string;
  inicio: string;
  fin: string;
  registrado_en: string | null;
  asistio_en: string | null;
  pago_en: string | null;
  contactos: { email: string; nombre: string } | null;
  envios: Array<{ tipo: string; estado: string; intentos: number }>;
}

const ms = (iso: string | null): number | null => (iso ? new Date(iso).getTime() : null);

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? '';
}

function formatoPrecio(precio: number, moneda: string): string {
  return `$${precio.toLocaleString('en-US')} ${moneda}`;
}

/** Los datos que usan las plantillas, para una persona y su clase. */
export function datosCorreo(
  config: ConfigWebinar,
  d: Destinatario,
  sitio: string,
): DatosCorreo {
  const pub = aPublica(config);
  const zona = pub.zonaHoraria;
  const fecha = new Intl.DateTimeFormat('es-MX', {
    timeZone: zona,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(new Date(d.inicioMs))
    .replace(',', '');
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(d.inicioMs));

  return {
    nombre: primerNombre(d.nombre),
    titulo: pub.tituloWebinar || MARCA.webinar,
    fecha,
    hora: `${horaLegible(hhmm)} (${etiquetaZona(zona)})`,
    antelacion: pub.antelacionMinutos,
    enlacePuerta: urlAbsoluta(sitio, '/ingreso'),
    enlaceCalendario: urlAbsoluta(sitio, '/api/calendario.ics'),
    enlaceGrupo: pub.enlaceGrupoWhatsapp,
    enlaceSoporte: pub.enlaceSoporte,
    enlaceOferta: pub.enlaceOferta || urlAbsoluta(sitio, '/oferta'),
    enlaceRepeticion: parsearUrl(config.enlaceRepeticion),
    precio: formatoPrecio(pub.precio, pub.moneda),
  };
}

/** El correo que corresponde, o null si este tipo no aplica a esta persona. */
function armar(tipo: TipoEnvio, datos: DatosCorreo, d: Destinatario): Correo | null {
  switch (tipo) {
    case 'confirmacion':
      return CORREOS.confirmacion(datos);
    case 'dia_antes':
      return CORREOS.diaAntes(datos);
    case 'hora_antes':
      return CORREOS.horaAntes(datos);
    case 'sala_abierta':
      return CORREOS.salaAbierta(datos);
    case 'post_clase': {
      const version = versionPostClase(d, datos.enlaceRepeticion !== '');
      return version ? CORREOS[version](datos) : null;
    }
  }
}

export interface Pendiente {
  destinatario: Destinatario;
  tipo: TipoEnvio;
}

export interface ResumenEnvio {
  enviados: number;
  fallidos: number;
  omitidos: number;
  /** Ya los tenía apartados otra vuelta: no se tocaron. */
  ocupados: number;
}

/**
 * Aparta, arma y manda una lista de correos. Anota el resultado de cada uno
 * en `envios`. Nunca lanza.
 */
export async function mandar(
  pendientes: Pendiente[],
  config: ConfigWebinar,
  sitio: string,
): Promise<ResumenEnvio> {
  const resumen: ResumenEnvio = { enviados: 0, fallidos: 0, omitidos: 0, ocupados: 0 };
  const listos = correosListos(config.remitente);
  if (!listos.ok || pendientes.length === 0) return resumen;

  const porMandar: Array<{ id: string; tipo: TipoEnvio; mensaje: Mensaje }> = [];

  for (const { destinatario: d, tipo } of pendientes) {
    let apartado = false;
    try {
      apartado = await rpc<boolean>('reservar_envio', { p_inscripcion: d.inscripcionId, p_tipo: tipo });
    } catch (error) {
      console.error(`[correos] No se pudo apartar ${tipo} de ${d.email}:`, error);
      resumen.fallidos++;
      continue;
    }
    if (!apartado) {
      resumen.ocupados++;
      continue;
    }

    const correo = armar(tipo, datosCorreo(config, d, sitio), d);
    if (!correo) {
      await anotar(d.inscripcionId, tipo, 'omitido', 'No aplica (sin repetición y no entró).');
      resumen.omitidos++;
      continue;
    }
    porMandar.push({
      id: d.inscripcionId,
      tipo,
      mensaje: { para: d.email, correo, idempotencia: `${d.inscripcionId}:${tipo}` },
    });
  }

  const resultados = await enviarLote(
    porMandar.map((p) => p.mensaje),
    { de: config.remitente, responderA: config.responderA },
  );

  await Promise.all(
    porMandar.map(async (p, i) => {
      const r = resultados[i];
      if (r?.ok) resumen.enviados++;
      else resumen.fallidos++;
      await anotar(p.id, p.tipo, r?.ok ? 'enviado' : 'error', r?.detalle ?? 'Sin respuesta.');
    }),
  );

  return resumen;
}

async function anotar(
  inscripcionId: string,
  tipo: TipoEnvio,
  estado: 'enviado' | 'error' | 'omitido',
  detalle: string,
): Promise<void> {
  try {
    await actualizar(
      'envios',
      `inscripcion_id=eq.${inscripcionId}&tipo=eq.${tipo}`,
      { estado, detalle: detalle.slice(0, 300), actualizado: new Date().toISOString() },
    );
  } catch (error) {
    console.error(`[correos] No se pudo anotar ${tipo} (${estado}):`, error);
  }
}

/** ¿Este envío ya está resuelto (o se rindió) y no hay que volver a intentarlo? */
function yaResuelto(envios: FilaInscripcion['envios'], tipo: TipoEnvio): boolean {
  const e = envios.find((x) => x.tipo === tipo);
  if (!e) return false;
  if (e.estado === 'enviado' || e.estado === 'omitido') return true;
  if (e.estado === 'error') return e.intentos >= 3;
  // 'enviando': otra vuelta lo tiene. `reservar_envio` lo libera si se atoró.
  return false;
}

/**
 * Una vuelta de recordatorios: busca lo que toca y lo manda. Es lo que corre
 * cada 5 minutos.
 */
export async function correrRecordatorios(
  config: ConfigWebinar,
  sitio: string,
  ahoraMs: number = Date.now(),
): Promise<ResumenEnvio & { revisadas: number; pausado?: string }> {
  const pub = aPublica(config);
  const vacio = { enviados: 0, fallidos: 0, omitidos: 0, ocupados: 0, revisadas: 0 };

  if (!pub.correosActivos) {
    await latido('recordatorios', 'Pausados desde el panel.');
    return { ...vacio, pausado: 'Los correos están apagados en el panel.' };
  }
  const listos = correosListos(config.remitente);
  if (!listos.ok) {
    await latido('recordatorios', listos.motivo);
    return { ...vacio, pausado: listos.motivo };
  }

  const r = rangoDeBusqueda(ahoraMs);
  const filas = await seleccionar<FilaInscripcion>(
    'inscripciones',
    [
      'select=id,inicio,fin,registrado_en,asistio_en,pago_en,contactos(email,nombre),envios(tipo,estado,intentos)',
      'registrado_en=not.is.null',
      `inicio=gte.${encodeURIComponent(r.inicioDesde)}`,
      `or=(inicio.lte.${encodeURIComponent(r.inicioHasta)},registrado_en.gte.${encodeURIComponent(r.registradoDesde)})`,
      'order=inicio.asc',
      'limit=5000',
    ].join('&'),
  );

  const pendientes: Pendiente[] = [];
  for (const f of filas) {
    if (!f.contactos?.email || !f.registrado_en) continue;
    const d: Destinatario = {
      inscripcionId: f.id,
      email: f.contactos.email,
      nombre: f.contactos.nombre,
      inicioMs: new Date(f.inicio).getTime(),
      finMs: new Date(f.fin).getTime(),
      registradoMs: new Date(f.registrado_en).getTime(),
      asistioMs: ms(f.asistio_en),
      pagoMs: ms(f.pago_en),
    };
    // Un solo correo por persona por vuelta: si coinciden dos (por ejemplo,
    // la confirmación atrasada y el de una hora antes), sale el primero y el
    // otro en la vuelta siguiente, cinco minutos después.
    const tipo = TIPOS_ENVIO.find(
      (t) => !yaResuelto(f.envios, t) && leToca(t, d, ahoraMs, pub.antelacionMinutos),
    );
    if (tipo) pendientes.push({ destinatario: d, tipo });
  }

  // Tope por vuelta: lo que no alcance sale en la siguiente.
  const resumen = await mandar(pendientes.slice(0, 800), config, sitio);
  await latido(
    'recordatorios',
    `Revisadas ${filas.length}; enviados ${resumen.enviados}, fallidos ${resumen.fallidos}, omitidos ${resumen.omitidos}.`,
  );
  return { ...resumen, revisadas: filas.length };
}

/** La clase vigente, para quien se registra ahora. */
export function claseVigente(config: ConfigWebinar): { dia: string; inicioMs: number; finMs: number } {
  const o = calcularOcurrencia(aPublica(config));
  return { dia: o.fechaIso, inicioMs: o.inicioMs, finMs: o.finMs };
}
