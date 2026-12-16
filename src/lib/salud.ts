/**
 * La salud del embudo, en una sola pregunta: ¿puede alguien registrarse,
 * recibir sus correos y entrar a la clase ahora mismo?
 *
 * Lo usan la ruta pública `/api/salud` (para un monitor externo) y el panel
 * (para el banner). Solo marca como falla lo que impide que el embudo
 * funcione — nunca lo que el dueño decidió a propósito (puerta forzada,
 * registro o correos apagados), porque una alerta que grita por todo termina
 * ignorada.
 *
 * No devuelve secretos ni errores crudos: dice "Supabase no responde", nunca
 * la llave ni el cuerpo del error.
 */
import 'server-only';
import { leerConfig, aPublica, type ConfigWebinar } from './config';
import { calcularOcurrencia } from './schedule';
import { hayCredenciales, leerFilasConfig, leerLatido } from './supabase';
import { correosListos } from './correo';

export interface Revision {
  clave: 'base' | 'correos' | 'recordatorios' | 'clase' | 'enlaces';
  ok: boolean;
  mensaje: string;
}

export interface Salud {
  ok: boolean;
  revisadoEn: string;
  revisiones: Revision[];
}

/** Si los recordatorios no corren en este tiempo, algo se rompió. */
const LATIDO_MAXIMO_MS = 20 * 60_000;

export async function revisarSalud(): Promise<Salud> {
  const revisiones: Revision[] = [];
  let config: ConfigWebinar | null = null;

  // 1. Supabase responde con la llave actual y el esquema está instalado.
  if (!hayCredenciales()) {
    revisiones.push({
      clave: 'base',
      ok: false,
      mensaje: 'Faltan SUPABASE_URL y SUPABASE_SECRET_KEY: nadie se puede registrar.',
    });
  } else {
    try {
      await leerFilasConfig({ fresco: true });
      config = await leerConfig({ fresco: true });
      revisiones.push({ clave: 'base', ok: true, mensaje: 'Supabase responde.' });
    } catch (error) {
      const texto = error instanceof Error ? error.message : '';
      revisiones.push({
        clave: 'base',
        ok: false,
        mensaje: /does not exist|42P01|PGRST205/.test(texto)
          ? 'Supabase responde, pero faltan las tablas: corre `npm run instalar`.'
          : 'Supabase no responde con la llave actual. Los registros nuevos fallarán hasta que se corrija.',
      });
    }
  }

  if (config) {
    const publica = aPublica(config);
    const o = calcularOcurrencia(publica);

    // 2. Los correos pueden salir.
    const listos = correosListos(config.remitente);
    if (!publica.correosActivos) {
      revisiones.push({ clave: 'correos', ok: true, mensaje: 'Los correos están apagados a propósito desde el panel.' });
    } else if (!listos.ok) {
      revisiones.push({ clave: 'correos', ok: false, mensaje: `No salen correos: ${listos.motivo}` });
    } else {
      revisiones.push({ clave: 'correos', ok: true, mensaje: 'Correos listos para salir.' });
    }

    // 3. Los recordatorios están corriendo (los dispara Supabase cada 5 min).
    if (publica.correosActivos && listos.ok) {
      let latido: Awaited<ReturnType<typeof leerLatido>> = null;
      try {
        latido = await leerLatido('recordatorios');
      } catch {
        // Si falla la lectura ya lo dijo la revisión de la base.
      }
      const haceMs = latido ? Date.now() - new Date(latido.ultima).getTime() : Infinity;
      if (!latido) {
        revisiones.push({
          clave: 'recordatorios',
          ok: false,
          mensaje: 'Los recordatorios nunca han corrido. Después de publicar el sitio, corre `npm run recordatorios`.',
        });
      } else if (haceMs > LATIDO_MAXIMO_MS) {
        revisiones.push({
          clave: 'recordatorios',
          ok: false,
          mensaje: `Los recordatorios no corren desde hace ${Math.round(haceMs / 60_000)} minutos. Revisa que el proyecto de Supabase no esté pausado y vuelve a correr \`npm run recordatorios\`.`,
        });
      } else {
        revisiones.push({
          clave: 'recordatorios',
          ok: true,
          mensaje: `Recordatorios al día (última vuelta hace ${Math.max(0, Math.round(haceMs / 60_000))} min). ${latido.detalle}`,
        });
      }
    }

    // 4. La clase tiene sentido.
    if (publica.modo === 'fecha' && o.estado === 'pasado' && publica.activo) {
      revisiones.push({
        clave: 'clase',
        ok: false,
        mensaje: `La fecha única (${o.fechaLegible}) ya pasó: el registro está cerrado. Pon la siguiente fecha o cambia a modo recurrente.`,
      });
    } else {
      revisiones.push({
        clave: 'clase',
        ok: true,
        mensaje: publica.activo
          ? `Próxima clase: ${o.fechaLegible}, ${o.horaLegible}.`
          : 'El registro está apagado a propósito desde el panel.',
      });
    }

    // 5. Sin enlace de sala nadie entra a la clase: eso sí es una falla. Sin
    // enlace de pago el embudo funciona completo y el botón de la oferta ya
    // avisa que falta: es un pendiente, no una alarma.
    const sinPago = publica.precio > 0 && !publica.enlaceCheckout;
    revisiones.push({
      clave: 'enlaces',
      ok: publica.haySala,
      mensaje: !publica.haySala
        ? 'Falta el enlace de la sala (Zoom) en el panel.'
        : sinPago
          ? 'Enlace de sala cargado. Aún no hay enlace de pago: el botón de la oferta avisa que falta.'
          : 'Enlaces de sala y pago cargados.',
    });
  }

  return {
    ok: revisiones.every((r) => r.ok),
    revisadoEn: new Date().toISOString(),
    revisiones,
  };
}
