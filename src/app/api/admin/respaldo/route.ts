/**
 * GET /api/admin/respaldo — descarga un CSV con todas las inscripciones
 * (una fila por persona por clase) y lo que hizo cada quien.
 *
 * Supabase ya respalda la base, pero un CSV en tu computadora es la copia
 * que puedes abrir en Excel o subir a cualquier otra herramienta sin pedirle
 * nada a nadie. Requiere sesión del panel.
 */
import { NextResponse } from 'next/server';
import { haySesion } from '@/lib/auth';
import { seleccionar } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface Fila {
  clase: string;
  fuente: string;
  registrado_en: string | null;
  asistio_en: string | null;
  interesado_en: string | null;
  carrito_en: string | null;
  pago_en: string | null;
  monto: number | null;
  moneda: string | null;
  contactos: {
    nombre: string;
    email: string;
    telefono: string;
    etapa: string;
    pais: string;
    region: string;
    ciudad: string;
  } | null;
}

const celda = (v: unknown): string => {
  let t = v === undefined || v === null ? '' : String(v);
  // El nombre y la fuente vienen de un formulario público. Excel ejecuta como
  // fórmula lo que empieza con = + - @: el apóstrofo lo vuelve texto.
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export async function GET(): Promise<NextResponse> {
  if (!(await haySesion())) {
    return NextResponse.json({ ok: false, error: 'Sin sesión.' }, { status: 401 });
  }

  const filas: Fila[] = [];
  try {
    // De mil en mil, que es el tope por defecto de Supabase.
    for (let desde = 0; desde < 200_000; desde += 1000) {
      const lote = await seleccionar<Fila>(
        'inscripciones',
        `select=clase,fuente,registrado_en,asistio_en,interesado_en,carrito_en,pago_en,monto,moneda,contactos(nombre,email,telefono,etapa,pais,region,ciudad)&order=clase.desc,creado.asc&offset=${desde}&limit=1000`,
      );
      filas.push(...lote);
      if (lote.length < 1000) break;
    }
  } catch (error) {
    console.error('Falló el respaldo:', error);
    return NextResponse.json(
      { ok: false, error: 'Supabase no respondió. Inténtalo en un momento.' },
      { status: 502 },
    );
  }

  const tabla = [
    ['clase', 'nombre', 'email', 'telefono', 'etapa', 'fuente', 'pais', 'region', 'ciudad',
      'registrado_en', 'asistio_en', 'interesado_en', 'llego_al_pago_en', 'pago_en', 'monto', 'moneda'],
    ...filas.map((f) => [
      f.clase,
      f.contactos?.nombre ?? '',
      f.contactos?.email ?? '',
      f.contactos?.telefono ?? '',
      f.contactos?.etapa ?? '',
      f.fuente,
      f.contactos?.pais ?? '',
      f.contactos?.region ?? '',
      f.contactos?.ciudad ?? '',
      f.registrado_en ?? '',
      f.asistio_en ?? '',
      f.interesado_en ?? '',
      f.carrito_en ?? '',
      f.pago_en ?? '',
      f.monto ?? '',
      f.moneda ?? '',
    ]),
  ];

  const csv = '﻿' + tabla.map((f) => f.map(celda).join(',')).join('\r\n');
  const fecha = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="respaldo-webinar-${fecha}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
