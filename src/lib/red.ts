/**
 * Red hacia los servicios externos (Supabase, Resend, Meta): límite de tiempo
 * y un solo reintento.
 *
 * Vive aparte de `supabase.ts` (que es `server-only`) para poder probarse con
 * un servidor local sin levantar Next.
 */
/** Errores que vale la pena reintentar: el servidor falló o nos frenó. */
const ESTADOS_TRANSITORIOS = new Set([408, 425, 429, 500, 502, 503, 504]);
export const TIMEOUT_MS = 8_000;
const ESPERA_REINTENTO_MS = 500;

/**
 * `fetch` con límite de tiempo y un solo reintento.
 *
 * Supabase responde normalmente en milisegundos. Si a los 8 s no contestó,
 * algo anda mal y esperar más solo cuelga al visitante (y Vercel corta la
 * función). Se reintenta UNA vez y solo ante fallos transitorios — timeout o
 * 5xx/429 —, nunca ante 4xx de datos o de llave, porque repetir no los arregla.
 */
export async function fetchConReintento(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = TIMEOUT_MS,
): Promise<Response> {
  let ultimo: unknown;
  for (let intento = 0; intento < 2; intento++) {
    if (intento > 0) await new Promise((r) => setTimeout(r, ESPERA_REINTENTO_MS));
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!ESTADOS_TRANSITORIOS.has(res.status)) return res;
      ultimo = new Error(`El servicio respondió ${res.status}`);
    } catch (error) {
      ultimo = error;
    }
  }
  throw ultimo instanceof Error ? ultimo : new Error(String(ultimo));
}
