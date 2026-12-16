/**
 * POST /api/admin/prueba-correo — manda los seis correos del embudo, con
 * datos de ejemplo, a la dirección que pongas. Es para ver cómo llegan antes
 * de tener registros reales. No toca la base. Requiere sesión del panel.
 */
import { NextResponse } from 'next/server';
import { haySesion } from '@/lib/auth';
import { leerConfig, aPublica } from '@/lib/config';
import { CORREOS } from '@/contenido/correos';
import { enviarLote, correosListos } from '@/lib/correo';
import { datosCorreo } from '@/lib/recordatorios';
import { calcularOcurrencia } from '@/lib/schedule';
import { urlSitio } from '@/lib/sitio';
import { cabe } from '@/lib/frecuencia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request): Promise<NextResponse> {
  if (!(await haySesion())) {
    return NextResponse.json({ ok: false, error: 'Sin sesión.' }, { status: 401 });
  }
  if (!cabe('prueba-correo', 5, 10 * 60_000)) {
    return NextResponse.json({ ok: false, error: 'Espera unos minutos antes de volver a probar.' }, { status: 429 });
  }

  let para = '';
  try {
    para = String(((await request.json()) as { para?: unknown }).para ?? '').trim().toLowerCase();
  } catch {
    // se valida abajo
  }
  if (!EMAIL_VALIDO.test(para)) {
    return NextResponse.json({ ok: false, error: 'Escribe un correo válido.' }, { status: 400 });
  }

  const config = await leerConfig({ fresco: true });
  const listos = correosListos(config.remitente);
  if (!listos.ok) return NextResponse.json({ ok: false, error: listos.motivo }, { status: 400 });

  const o = calcularOcurrencia(aPublica(config));
  const datos = datosCorreo(
    config,
    {
      inscripcionId: 'prueba',
      email: para,
      nombre: 'Ana',
      inicioMs: o.inicioMs,
      finMs: o.finMs,
      registradoMs: Date.now(),
      asistioMs: null,
      pagoMs: null,
    },
    urlSitio(),
  );
  // Con un enlace de ejemplo si no hay repetición, para que se vea el correo.
  const conRepeticion = { ...datos, enlaceRepeticion: datos.enlaceRepeticion || datos.enlacePuerta };

  const correos = [
    CORREOS.confirmacion(datos),
    CORREOS.diaAntes(datos),
    CORREOS.horaAntes(datos),
    CORREOS.salaAbierta(datos),
    CORREOS.ofertaAsistio(datos),
    CORREOS.repeticion(conRepeticion),
  ];
  const sello = Date.now();
  const resultados = await enviarLote(
    correos.map((correo, i) => ({
      para,
      correo: { ...correo, asunto: `[Prueba ${i + 1}/6] ${correo.asunto}` },
      idempotencia: `prueba:${para}:${sello}:${i}`,
    })),
    { de: config.remitente, responderA: config.responderA },
  );

  const fallo = resultados.find((r) => !r.ok);
  if (fallo) {
    return NextResponse.json(
      { ok: false, error: `Resend no los aceptó: ${fallo.detalle}` },
      { status: 502 },
    );
  }
  return NextResponse.json({
    ok: true,
    mensaje: `Listo: van 6 correos a ${para}. Si no aparecen en un par de minutos, revisa la carpeta de spam.`,
  });
}
