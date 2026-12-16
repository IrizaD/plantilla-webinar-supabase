/**
 * PUT /api/admin/config — guarda los cambios del panel en Supabase e invalida
 * la caché para que las páginas los tomen de inmediato.
 */
import { NextResponse } from 'next/server';
import { haySesion } from '@/lib/auth';
import { guardarConfig, CAMPOS, type ConfigWebinar } from '@/lib/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLAVES = new Set(CAMPOS.map((c) => c.clave));

export async function PUT(request: Request): Promise<NextResponse> {
  if (!(await haySesion())) {
    return NextResponse.json({ ok: false, error: 'Sin sesión.' }, { status: 401 });
  }

  let entrada: Record<string, unknown>;
  try {
    entrada = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'No pudimos leer los cambios.' },
      { status: 400 },
    );
  }

  // Solo se aceptan las claves declaradas en campos.ts.
  const cambios: Partial<ConfigWebinar> = {};
  for (const [clave, valor] of Object.entries(entrada)) {
    if (!CLAVES.has(clave as keyof ConfigWebinar)) continue;
    if (typeof valor !== 'string') continue;
    cambios[clave as keyof ConfigWebinar] = valor.slice(0, 2000);
  }

  if (Object.keys(cambios).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'No llegó ningún cambio válido.' },
      { status: 400 },
    );
  }

  try {
    const { movidos } = await guardarConfig(cambios);
    return NextResponse.json({
      ok: true,
      aviso:
        movidos > 0
          ? `${movidos} ${movidos === 1 ? 'persona inscrita pasó' : 'personas inscritas pasaron'} a la nueva fecha y hora: sus recordatorios saldrán a la hora nueva.`
          : undefined,
    });
  } catch (error) {
    console.error('Falló el guardado en Supabase:', error);
    const detalle = error instanceof Error ? error.message : 'Error desconocido';
    return NextResponse.json({ ok: false, error: detalle }, { status: 502 });
  }
}
