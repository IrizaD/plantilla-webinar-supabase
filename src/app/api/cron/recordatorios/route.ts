/**
 * /api/cron/recordatorios — una vuelta de recordatorios.
 *
 * La llama Supabase cada 5 minutos (pg_cron + pg_net; lo deja programado
 * `npm run recordatorios`). También sirve con el cron de Vercel si tienes el
 * plan Pro: Vercel manda la misma cabecera `Authorization: Bearer CRON_SECRET`.
 *
 * Sin el secreto correcto responde 401 y no hace nada: si no, cualquiera
 * podría disparar correos a tu lista.
 */
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { leerConfig } from '@/lib/config';
import { correrRecordatorios } from '@/lib/recordatorios';
import { urlSitio } from '@/lib/sitio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function autorizado(request: Request): boolean {
  const secreto = process.env.CRON_SECRET ?? '';
  if (secreto.length < 16) return false;
  const recibido = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(recibido);
  const b = Buffer.from(secreto);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function correr(request: Request): Promise<NextResponse> {
  if (!autorizado(request)) {
    return NextResponse.json({ ok: false, error: 'No autorizado.' }, { status: 401 });
  }
  try {
    const config = await leerConfig({ fresco: true });
    const resumen = await correrRecordatorios(config, urlSitio());
    return NextResponse.json({ ok: true, ...resumen });
  } catch (error) {
    console.error('[recordatorios] Falló la vuelta:', error);
    const detalle = error instanceof Error ? error.message : 'Error desconocido';
    return NextResponse.json({ ok: false, error: detalle }, { status: 500 });
  }
}

export const GET = correr;
export const POST = correr;
