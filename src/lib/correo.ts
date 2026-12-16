/**
 * Envío de correos con Resend.
 *
 * El texto de cada correo vive en `src/contenido/correos.ts`. Aquí solo se
 * convierte a HTML (una columna, estilos en línea, que es lo que entienden
 * Gmail y Outlook) y se manda.
 *
 * Variables de entorno: RESEND_API_KEY (secreta). El remitente y el
 * "responder a" se editan en /admin, porque cambian cuando conectas tu
 * dominio y no deberían obligarte a redesplegar.
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { fetchConReintento } from './red';
import { ESTILO_CORREO, type Bloque, type Correo } from '@/contenido/correos';

export interface Mensaje {
  para: string;
  correo: Correo;
  /** Clave única de este envío: Resend no lo repite si se reintenta. */
  idempotencia: string;
}

export interface ResultadoEnvio {
  ok: boolean;
  detalle: string;
}

interface Remitente {
  de: string;
  responderA: string;
}

/** ¿Están puestas las piezas para mandar? Devuelve el motivo si no. */
export function correosListos(remitente: string): { ok: true } | { ok: false; motivo: string } {
  if (!process.env.RESEND_API_KEY) {
    return { ok: false, motivo: 'Falta RESEND_API_KEY en las variables de entorno.' };
  }
  if (!remitenteValido(remitente)) {
    return {
      ok: false,
      motivo: 'Falta el remitente en el panel (Correos → Quién manda los correos), así: Tu Nombre <hola@tudominio.com>.',
    };
  }
  return { ok: true };
}

/** "Tu Nombre <hola@tudominio.com>" o "hola@tudominio.com". */
export function remitenteValido(valor: string): boolean {
  const v = valor.trim();
  return /^[^<>@\n]*<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>$/.test(v) || /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);
}

// ─── HTML ───────────────────────────────────────────────────────────────────

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** **negritas**, saltos de línea y URLs sueltas clicables. */
function enLinea(texto: string): string {
  return escapar(texto)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(
      /(https:\/\/[^\s<]+[^\s<.,;:!?)])/g,
      '<a href="$1" style="color:#2563eb;word-break:break-all">$1</a>',
    )
    .replace(/\n/g, '<br>');
}

function bloqueHtml(b: Bloque): string {
  switch (b.tipo) {
    case 'parrafo':
      return `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#1f2937">${enLinea(b.texto)}</p>`;
    case 'lista':
      return `<ul style="margin:0 0 16px;padding-left:22px;font-size:16px;line-height:1.6;color:#1f2937">${b.items
        .map((i) => `<li style="margin:0 0 6px">${enLinea(i)}</li>`)
        .join('')}</ul>`;
    case 'boton':
      if (!b.url) return '';
      return `<p style="margin:8px 0 24px"><a href="${escapar(b.url)}" style="display:inline-block;background:${ESTILO_CORREO.colorBoton};color:${ESTILO_CORREO.colorTextoBoton};text-decoration:none;font-weight:600;font-size:16px;padding:14px 24px;border-radius:8px">${escapar(b.texto)}</a></p>`;
  }
}

function bloqueTexto(b: Bloque): string {
  switch (b.tipo) {
    case 'parrafo':
      return b.texto.replace(/\*\*(.+?)\*\*/g, '$1');
    case 'lista':
      return b.items.map((i) => `- ${i.replace(/\*\*(.+?)\*\*/g, '$1')}`).join('\n');
    case 'boton':
      return b.url ? `${b.texto}: ${b.url}` : '';
  }
}

export function aHtml(correo: Correo): string {
  const cuerpo = correo.bloques.map(bloqueHtml).join('\n');
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(correo.asunto)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapar(correo.vistaPrevia)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td style="padding:32px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
${cuerpo}
</td></tr></table>
</td></tr></table>
</body></html>`;
}

export function aTexto(correo: Correo): string {
  return correo.bloques.map(bloqueTexto).filter(Boolean).join('\n\n');
}

// ─── Envío ──────────────────────────────────────────────────────────────────

function cuerpoResend(m: Mensaje, r: Remitente): Record<string, unknown> {
  return {
    from: r.de.trim(),
    to: [m.para],
    subject: m.correo.asunto,
    html: aHtml(m.correo),
    text: aTexto(m.correo),
    ...(r.responderA.trim() ? { reply_to: r.responderA.trim() } : {}),
  };
}

/**
 * Manda hasta 100 correos en una sola llamada (la API de lotes de Resend).
 * Devuelve un resultado por mensaje, en el mismo orden. Nunca lanza: un fallo
 * se devuelve como `ok: false` para que se anote y se reintente después.
 */
export async function enviarLote(mensajes: Mensaje[], remitente: Remitente): Promise<ResultadoEnvio[]> {
  if (mensajes.length === 0) return [];
  const llave = process.env.RESEND_API_KEY;
  if (!llave) return mensajes.map(() => ({ ok: false, detalle: 'Falta RESEND_API_KEY.' }));

  const resultados: ResultadoEnvio[] = [];
  for (let i = 0; i < mensajes.length; i += 100) {
    const lote = mensajes.slice(i, i + 100);
    try {
      const res = await fetchConReintento(
        'https://api.resend.com/emails/batch',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${llave}`,
            'Content-Type': 'application/json',
            // Misma clave = mismo lote: si se reintenta, Resend no lo duplica.
            'Idempotency-Key': `lote-${createHash('sha256').update(lote.map((m) => m.idempotencia).join('|')).digest('hex')}`,
          },
          body: JSON.stringify(lote.map((m) => cuerpoResend(m, remitente))),
          cache: 'no-store',
        },
        20_000,
      );
      if (!res.ok) {
        const detalle = `Resend ${res.status}: ${(await res.text()).slice(0, 200)}`;
        resultados.push(...lote.map(() => ({ ok: false, detalle })));
        continue;
      }
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      lote.forEach((_, j) => {
        const id = data.data?.[j]?.id;
        resultados.push(id ? { ok: true, detalle: id } : { ok: false, detalle: 'Resend no devolvió id.' });
      });
    } catch (error) {
      const detalle = error instanceof Error ? error.message : 'Error desconocido';
      resultados.push(...lote.map(() => ({ ok: false, detalle })));
    }
  }
  return resultados;
}
