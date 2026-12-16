/**
 * POST /api/registro — el único camino por el que entra un prospecto.
 *
 * Supabase es la base de datos, así que su escritura se espera y, si falla,
 * el registro falla. El correo de confirmación y la atribución de Meta van
 * después y en paralelo: si se caen, el prospecto ya quedó guardado (y el
 * recordatorio de cada 5 minutos reintenta la confirmación).
 */
import { NextResponse, after } from 'next/server';
import { registrarActividad, aE164, type ResultadoActividad } from '@/lib/supabase';
import { leerConfigSegura, enlaceDeLaSala, aPublica, type ConfigWebinar } from '@/lib/config';
import { esTipoValido, type TipoFormulario } from '@/lib/formularios';
import { guardarIdentidad } from '@/lib/identidad';
import { evaluarPuerta } from '@/lib/puerta';
import { calcularOcurrencia } from '@/lib/schedule';
import { enviarLead } from '@/lib/capi';
import { cabe } from '@/lib/frecuencia';
import { ipDe } from '@/lib/intentos';
import { mandar } from '@/lib/recordatorios';
import { urlSitio } from '@/lib/sitio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  fbclid?: string;
}

interface Cuerpo {
  tipo?: string;
  nombre?: string;
  email?: string;
  telefono?: string;
  /** Campo trampa: invisible para una persona, irresistible para un bot. */
  sitioWeb?: string;
  utm?: Utm;
  fbp?: string;
  fbc?: string;
  urlOrigen?: string;
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Los valores de UTM a veces llegan como `{{campaign.name}}` sin resolver.
 * Guardar eso ensucia los reportes, así que se descarta.
 */
function limpiarUtm(valor: unknown): string {
  const v = (typeof valor === 'string' ? valor : '').trim();
  if (!v || v.includes('{{') || v.includes('}}')) return '';
  return v.slice(0, 120);
}

function utmLimpio(utm: Utm | undefined): Record<string, string> {
  const salida: Record<string, string> = {};
  if (!utm) return salida;
  for (const clave of ['source', 'medium', 'campaign', 'content', 'term', 'fbclid'] as const) {
    const v = limpiarUtm(utm[clave]);
    if (v) salida[clave] = v;
  }
  return salida;
}

/** País, estado y ciudad según la conexión (Vercel los pone en cabeceras). */
function ubicacion(request: Request): { pais: string; region: string; ciudad: string } {
  const h = request.headers;
  const leer = (k: string): string => {
    try {
      return decodeURIComponent(h.get(k) ?? '').slice(0, 80);
    } catch {
      return '';
    }
  };
  return { pais: leer('x-vercel-ip-country'), region: leer('x-vercel-ip-country-region'), ciudad: leer('x-vercel-ip-city') };
}

function describirFuente(utm: Utm | undefined): string {
  if (!utm) return 'Landing webinar';
  const partes = [
    limpiarUtm(utm.source),
    limpiarUtm(utm.medium),
    limpiarUtm(utm.campaign),
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Landing webinar';
}

export async function POST(request: Request): Promise<NextResponse> {
  let cuerpo: Cuerpo;
  try {
    cuerpo = (await request.json()) as Cuerpo;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'No pudimos leer los datos.' },
      { status: 400 },
    );
  }

  const texto = (v: unknown): string => (typeof v === 'string' ? v : '');

  // Un bot llena todos los campos; una persona nunca ve este. Se le responde
  // que todo salió bien para que no aprenda nada, y no se hace nada.
  if (texto(cuerpo.sitioWeb).trim() !== '') {
    return NextResponse.json({ ok: true, eventId: '' });
  }

  // Tope por IP: suficiente para una familia o una oficina registrándose, no
  // para un bucle que use este formulario para bombardear correos ajenos.
  if (!cabe(`registro:${ipDe(request)}`, 12, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: 'Demasiados intentos seguidos. Espera unos minutos.' },
      { status: 429 },
    );
  }

  const nombre = texto(cuerpo.nombre).trim().slice(0, 60);
  const email = texto(cuerpo.email).trim().toLowerCase().slice(0, 160);
  const telefono = texto(cuerpo.telefono).trim().slice(0, 40);

  // El nombre sale en los correos del dueño: un enlace ahí es phishing enviado
  // desde su dominio.
  if (/:\/\/|www\.|[<>]|\.(com|net|org|io|ly|me)\b/i.test(nombre)) {
    return NextResponse.json(
      { ok: false, error: 'Escribe solo tu nombre, por favor.' },
      { status: 400 },
    );
  }

  if (!EMAIL_VALIDO.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'Revisa tu correo, parece que tiene un error.' },
      { status: 400 },
    );
  }

  const tipo: TipoFormulario = esTipoValido(cuerpo.tipo) ? cuerpo.tipo : 'registro';

  // El WhatsApp solo se pide al registrarse. En la puerta de la sala y en la
  // página de interés se pide lo mínimo, para no estorbar.
  const e164 = aE164(telefono, process.env.LADA_POR_DEFECTO ?? '52');
  if (tipo === 'registro' && e164.replace(/\D/g, '').length < 10) {
    return NextResponse.json(
      { ok: false, error: 'Escribe tu WhatsApp con lada, por favor.' },
      { status: 400 },
    );
  }

  const fuente = describirFuente(cuerpo.utm);

  // La clase a la que se está apuntando, ya resuelta. Se guarda en su
  // inscripción (día, inicio y fin) para que los recordatorios salgan a la
  // hora correcta aunque la clase recurrente ya se haya recorrido.
  let crudo: ConfigWebinar | null = null;
  let clase: { dia: string; inicioMs: number; finMs: number } | null = null;
  let enlaceIngreso = '';

  try {
    const lectura = await leerConfigSegura();
    crudo = lectura.config;
    const config = aPublica(crudo);
    const o = calcularOcurrencia(config);
    clase = { dia: o.fechaIso, inicioMs: o.inicioMs, finMs: o.finMs };

    // "Registro cerrado" no puede ser solo un letrero en la página.
    if (tipo === 'registro' && (!config.activo || (o.modo === 'fecha' && o.estado === 'pasado'))) {
      return NextResponse.json(
        { ok: false, error: 'El registro a esta clase ya cerró.' },
        { status: 409 },
      );
    }
    enlaceIngreso = enlaceDeLaSala(crudo);

    // La puerta también se comprueba aquí, no solo en la página: nadie debería
    // sacar el enlace de acceso llamando a la API antes de tiempo.
    if (tipo === 'ingreso') {
      const puerta = evaluarPuerta({
        inicioMs: o.inicioMs,
        finMs: o.finMs,
        antelacionMinutos: config.antelacionMinutos,
        mando: config.puerta,
        degradado: lectura.degradado,
      });
      if (puerta.estado !== 'abierta') {
        return NextResponse.json(
          { ok: false, error: 'La sala todavía no abre.' },
          { status: 409 },
        );
      }
    }
  } catch (error) {
    console.error('No se pudo resolver la configuración:', error);
  }

  // 1. Supabase.
  //
  // Al registrarse y al mostrar interés, Supabase es la base de datos: si la
  // escritura falla, no hay registro y se le dice a la persona.
  //
  // En la puerta de la sala **no**. Ahí el dato de asistencia es valioso pero
  // no vale el precio de dejar a alguien fuera de una clase a la que llegó a
  // tiempo. Se intenta, se registra el fallo, y se le deja pasar igual.
  let resultado: ResultadoActividad;
  try {
    resultado = await registrarActividad({
      tipo,
      email,
      // Solo al registrarse se inventa un nombre con el correo; en la puerta y
      // en la oferta un nombre vacío no pisa el que ya tiene el contacto.
      nombre: nombre || (tipo === 'registro' ? email.split('@')[0] : ''),
      telefono: e164,
      fuente,
      utm: utmLimpio(cuerpo.utm),
      ...ubicacion(request),
      clase,
    });
  } catch (error) {
    console.error(`Falló el alta en Supabase (tipo=${tipo}):`, error);

    if (tipo !== 'ingreso') {
      return NextResponse.json(
        {
          ok: false,
          error: 'No pudimos guardar tu registro. Inténtalo en un momento.',
        },
        { status: 502 },
      );
    }

    // Queda constancia en los registros del servidor para poder pasar lista
    // a mano después.
    console.warn(
      `[asistencia-sin-guardar] ${new Date().toISOString()} ${email} ${nombre}`,
    );
    const respuestaSinBase = NextResponse.json({
      ok: true,
      eventId: '',
      enlaceIngreso,
    });
    // Sigue siendo alguien real que tecleó su correo, aunque la base haya fallado.
    guardarIdentidad(respuestaSinBase, { nombre, email, telefono: e164 });
    return respuestaSinBase;
  }

  // 2. El correo de confirmación, solo si es un registro NUEVO a esta clase
  // (repetir el formulario no lo vuelve a mandar). `after` mantiene viva la
  // función hasta que termina: en serverless una promesa suelta se congela
  // en cuanto sale la respuesta. Si falla, el recordatorio lo reintenta.
  if (tipo === 'registro' && resultado.nueva && resultado.inscripcion_id && clase && crudo) {
    const config = crudo;
    const { inicioMs, finMs } = clase;
    const inscripcionId = resultado.inscripcion_id;
    after(async () => {
      if (!aPublica(config).correosActivos) return;
      try {
        await mandar(
          [
            {
              tipo: 'confirmacion',
              destinatario: {
                inscripcionId,
                email,
                nombre,
                inicioMs,
                finMs,
                registradoMs: Date.now(),
                asistioMs: null,
                pagoMs: null,
              },
            },
          ],
          config,
          urlSitio(),
        );
      } catch (error) {
        console.error('No se pudo mandar la confirmación:', error);
      }
    });
  }

  // 3. Meta. No bloquea la respuesta, pero sí se garantiza que corra: con una
  // promesa suelta el evento de CAPI se perdía en cuanto la función respondía,
  // y la atribución del lado servidor —la que recupera lo que el navegador no
  // manda— nunca llegaba a Meta.
  // Cada formulario manda UN evento distinto, o ninguno: si todos mandaran
  // `Lead`, Meta contaría a quien entra a la sala o llega al carrito como un
  // lead más.
  const nombreEvento =
    tipo === 'registro' ? 'Lead' : tipo === 'ingreso' ? 'Asistio' : null;
  const eventId = crypto.randomUUID();
  if (nombreEvento && crudo) {
    const conSecretos = crudo;
    after(async () => {
      try {
        if (!conSecretos.pixelFacebook || !conSecretos.tokenFacebook) return;

        const cabeceras = request.headers;
        await enviarLead({
          nombreEvento,
          pixelId: conSecretos.pixelFacebook,
          token: conSecretos.tokenFacebook,
          eventId,
          email,
          telefono: e164,
          nombre: nombre || 'sin nombre',
          urlOrigen: cuerpo.urlOrigen ?? '',
          ip:
            cabeceras.get('x-forwarded-for')?.split(',')[0].trim() ?? undefined,
          userAgent: cabeceras.get('user-agent') ?? undefined,
          fbp: cuerpo.fbp || undefined,
          fbc: cuerpo.fbc || undefined,
        });
      } catch (error) {
        console.error('Falló la atribución de Meta:', error);
      }
    });
  }

  // El enlace de acceso solo se devuelve en la puerta, y solo si abrió.
  const respuesta = NextResponse.json({
    ok: true,
    eventId,
    ...(tipo === 'ingreso' ? { enlaceIngreso } : {}),
  });

  // Al registrarse o entrar a la sala queda constancia de quién es, para que
  // /oferta no le vuelva a preguntar el correo — solo en estos dos momentos,
  // que son donde se sabe con certeza (en "interesado" y "oferta" también hay
  // correo, pero son formularios de paso, no vale la pena fijar identidad ahí).
  if (tipo === 'registro' || tipo === 'ingreso') {
    guardarIdentidad(respuesta, { nombre, email, telefono: e164 });
  }

  return respuesta;
}
