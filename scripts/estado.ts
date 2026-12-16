/**
 * npm run estado — ¿en qué paso va la instalación?
 *
 * Revisa los pasos de INSTALAR.md en orden, sin cambiar nada, y dice cuál es
 * el primero que falta. Claude lo corre al empezar o retomar la instalación
 * guiada (también si se cerró el chat a la mitad) y sigue desde ahí.
 *
 *   npm run estado            → la lista completa y el siguiente paso
 *   npm run estado -- --json  → lo mismo, para leerlo desde otro script
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { leerEnv } from './lib/env.mjs';

type Resultado = { listo: boolean; detalle: string };
interface Paso {
  n: number;
  titulo: string;
  revisar: () => Resultado | Promise<Resultado>;
}

const env: Record<string, string> = leerEnv();
const JSON_SALIDA = process.argv.includes('--json');

function correr(cmd: string, args: string[]): { ok: boolean; salida: string } {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    timeout: 20_000,
    shell: process.platform === 'win32',
  });
  return { ok: r.status === 0, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

const si = (detalle: string): Resultado => ({ listo: true, detalle });
const no = (detalle: string): Resultado => ({ listo: false, detalle });

// ─── Supabase por REST (lo mismo que usa el sitio) ─────────────────────────
const urlSupabase = (env.SUPABASE_URL ?? '').replace(/\/$/, '');
const llave = env.SUPABASE_SECRET_KEY ?? '';
function cabeceras(): Record<string, string> {
  const h: Record<string, string> = { apikey: llave };
  if (llave.startsWith('eyJ')) h.Authorization = `Bearer ${llave}`;
  return h;
}
async function leer<T>(ruta: string): Promise<{ ok: boolean; status: number; datos: T | null }> {
  try {
    const res = await fetch(`${urlSupabase}/rest/v1/${ruta}`, {
      headers: cabeceras(),
      signal: AbortSignal.timeout(10_000),
    });
    const datos = res.ok ? ((await res.json()) as T) : null;
    return { ok: res.ok, status: res.status, datos };
  } catch {
    return { ok: false, status: 0, datos: null };
  }
}

let config: Record<string, string> | null = null;
async function leerConfig(): Promise<Record<string, string>> {
  if (config) return config;
  const r = await leer<Array<{ clave: string; valor: string }>>('configuracion?select=clave,valor');
  config = {};
  for (const f of r.datos ?? []) config[f.clave] = f.valor;
  return config;
}

// ─── Los pasos, en el orden de INSTALAR.md ─────────────────────────────────
const PASOS: Paso[] = [
  {
    n: 1,
    titulo: 'Las herramientas',
    revisar: () => {
      const [mayor, menor] = process.versions.node.split('.').map(Number);
      if (!(mayor > 22 || (mayor === 22 && menor >= 18)))
        return no(`Node ${process.versions.node} es viejo: instala la versión LTS de nodejs.org`);
      if (!correr('git', ['--version']).ok) return no('Falta Git');
      if (!correr('gh', ['auth', 'status']).ok) return no('GitHub (gh) no está instalado o no tiene sesión');
      if (!correr('vercel', ['whoami']).ok) return no('Vercel (vercel) no está instalado o no tiene sesión');
      if (!existsSync('node_modules')) return no('Faltan las dependencias: npm install');
      return si('Node, Git, GitHub, Vercel y dependencias');
    },
  },
  {
    n: 2,
    titulo: 'Tu base de datos (Supabase)',
    revisar: async () => {
      if (!urlSupabase || !llave) return no('Faltan SUPABASE_URL y/o SUPABASE_SECRET_KEY en .env.local');
      const r = await leer<unknown[]>('contactos?select=id&limit=1');
      if (r.status === 0) return no(`No se pudo llegar a ${urlSupabase}`);
      if (r.status === 401 || r.status === 403) return no('Supabase rechazó la llave (¿es la secreta, sb_secret_…?)');
      if (r.status === 404) return no('La llave entra, pero faltan las tablas: npm run instalar');
      if (!r.ok) return no(`Supabase respondió ${r.status}`);
      return si('Conecta y las tablas existen');
    },
  },
  {
    n: 3,
    titulo: 'La contraseña y los secretos del panel',
    revisar: () => {
      if ((env.ADMIN_PASSWORD ?? '').length < 8) return no('Falta ADMIN_PASSWORD (mínimo 8 caracteres) en .env.local');
      if ((env.ADMIN_SESSION_SECRET ?? '').length < 24 || (env.CRON_SECRET ?? '').length < 24)
        return no('Faltan los secretos generados: npm run instalar');
      return si('Contraseña y secretos puestos');
    },
  },
  {
    n: 4,
    titulo: 'La clase en el panel',
    revisar: async () => {
      const c = await leerConfig();
      if (Object.keys(c).length === 0) return no('El panel nunca se ha guardado: abre /admin, llena Programación y Enlaces y guarda');
      if (!(c.enlaceIngreso ?? '').trim()) return no('Falta el enlace de Zoom (Enlaces → Enlace para entrar al webinar)');
      return si(`Clase y Zoom guardados${c.tituloWebinar ? ` («${c.tituloWebinar}»)` : ''}`);
    },
  },
  {
    n: 5,
    titulo: 'Tu copy',
    revisar: () => {
      const dir = 'src/contenido';
      let marcas = 0;
      for (const a of readdirSync(dir)) {
        marcas += (readFileSync(join(dir, a), 'utf8').match(/\/\/\s*EJEMPLO/g) ?? []).length;
      }
      const oferta = readFileSync(join(dir, 'oferta.ts'), 'utf8');
      const leyenda = /\n  aviso:\s*\n?\s*(['"`])(?!\1)/.test(oferta);
      if (marcas > 0) return no(`${marcas} textos siguen siendo de ejemplo (npm run revisar los lista)${leyenda ? ' y la oferta tiene la leyenda de demostración' : ''}`);
      if (leyenda) return no("La oferta todavía dice que es ficticia: aviso: '' en src/contenido/oferta.ts");
      return si('Sin textos de ejemplo');
    },
  },
  {
    n: 6,
    titulo: 'Los correos (Resend)',
    revisar: async () => {
      const clave = env.RESEND_API_KEY ?? '';
      if (!clave) return no('Falta RESEND_API_KEY en .env.local');
      const c = await leerConfig();
      const remitente = (c.remitente ?? '').trim();
      if (!remitente) return no('Falta el remitente en el panel (Correos → Quién manda los correos)');
      const dominio = (remitente.match(/@([^>\s]+)/)?.[1] ?? '').toLowerCase();
      try {
        const res = await fetch('https://api.resend.com/domains', {
          headers: { Authorization: `Bearer ${clave}` },
          signal: AbortSignal.timeout(10_000),
        });
        const cuerpo = (await res.json().catch(() => ({}))) as {
          data?: Array<{ name: string; status: string }>;
          name?: string;
        };
        if (cuerpo.name === 'restricted_api_key') return si(`Llave de solo envío; remitente ${remitente}`);
        if (!res.ok) return no('Resend rechazó la llave');
        const verificado = (cuerpo.data ?? []).some((d) => d.status === 'verified' && d.name.toLowerCase() === dominio);
        if (dominio === 'resend.dev') return no('El remitente es de prueba (resend.dev): solo te llega a ti. Verifica tu dominio en Resend');
        if (!verificado) return no(`El dominio ${dominio || '(sin dominio)'} no está verificado en Resend → Domains`);
        return si(`Remitente ${remitente}, dominio verificado`);
      } catch {
        return no('No se pudo llegar a Resend');
      }
    },
  },
  {
    n: 7,
    titulo: 'Publicado en Vercel',
    revisar: async () => {
      if (!existsSync('.vercel/project.json')) return no('La carpeta no está ligada a Vercel: vercel link');
      const sitio = (env.SITIO_URL ?? '').replace(/\/$/, '');
      if (!sitio) return no('Falta SITIO_URL en .env.local con la dirección publicada (se pone después de vercel --prod)');
      try {
        const res = await fetch(`${sitio}/api/salud`, { signal: AbortSignal.timeout(15_000) });
        if (res.status === 200 || res.status === 503) return si(`${sitio} responde`);
        return no(`${sitio}/api/salud respondió ${res.status}: ¿ya se publicó con vercel --prod?`);
      } catch {
        return no(`${sitio} no responde todavía`);
      }
    },
  },
  {
    n: 8,
    titulo: 'Los recordatorios corriendo',
    revisar: async () => {
      const r = await leer<Array<{ ultima: string; detalle: string }>>('latidos?nombre=eq.recordatorios&select=ultima,detalle');
      const fila = r.datos?.[0];
      if (!fila) return no('Nunca han corrido: npm run recordatorios -- https://tu-dominio');
      const minutos = Math.round((Date.now() - new Date(fila.ultima).getTime()) / 60_000);
      if (minutos > 20) return no(`La última vuelta fue hace ${minutos} min: npm run recordatorios -- https://tu-dominio`);
      return si(`Última vuelta hace ${minutos} min (${fila.detalle})`);
    },
  },
  {
    n: 9,
    titulo: 'Todo sano',
    revisar: async () => {
      const sitio = (env.SITIO_URL ?? '').replace(/\/$/, '');
      try {
        const res = await fetch(`${sitio}/api/salud`, { signal: AbortSignal.timeout(15_000) });
        const cuerpo = (await res.json().catch(() => ({}))) as { revisiones?: Array<{ ok: boolean; nombre?: string; mensaje?: string }> };
        if (res.status === 200) return si('/api/salud dice que todo está bien');
        const malas = (cuerpo.revisiones ?? []).filter((x) => !x.ok).map((x) => x.mensaje ?? x.nombre ?? '?');
        return no(`/api/salud reporta: ${malas.join(' · ') || res.status}`);
      } catch {
        return no('No se pudo leer /api/salud');
      }
    },
  },
];

// ─── Correr en orden ───────────────────────────────────────────────────────
const resultados: Array<{ n: number; titulo: string } & Resultado> = [];
for (const paso of PASOS) {
  const r = await paso.revisar();
  resultados.push({ n: paso.n, titulo: paso.titulo, ...r });
}
const siguiente = resultados.find((r) => !r.listo) ?? null;

if (JSON_SALIDA) {
  console.log(JSON.stringify({ siguiente, pasos: resultados }, null, 2));
} else {
  console.log('\nEstado de la instalación (INSTALAR.md)\n');
  for (const r of resultados) {
    console.log(`  ${r.listo ? '✓' : '·'} ${String(r.n).padStart(2)}. ${r.titulo.padEnd(38)} ${r.detalle}`);
  }
  console.log(
    siguiente
      ? `\nSiguiente: paso ${siguiente.n}, ${siguiente.titulo}. ${siguiente.detalle}\n`
      : '\nInstalación completa. Desde ahora es la rutina semanal (docs/GUIA.html, módulo 12).\n',
  );
}
