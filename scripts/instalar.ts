/**
 * npm run instalar — deja lista tu base de Supabase y tu .env.local.
 *
 *   npm run instalar              → hace todo lo que puede
 *   npm run instalar -- --revisar → solo revisa, no escribe nada
 *
 * Lo que hace:
 *  1. Genera los secretos que faltan en .env.local (sesión del panel y el de
 *     los recordatorios).
 *  2. Crea las tablas y funciones en tu Supabase (supabase/esquema.sql). Para
 *     eso necesita SUPABASE_DB_URL; si no está, te dice cómo pegarlo a mano en
 *     el SQL Editor. Se puede correr las veces que quieras: no borra datos.
 *  3. Comprueba que el sitio puede leer y escribir con tu llave secreta.
 *  4. Comprueba tu llave de Resend y te dice qué remitente puedes usar.
 *
 * Los secretos se leen de .env.local, nunca de argumentos (npm imprime la
 * línea de comandos completa).
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { leerEnv, escribirEnv, asegurarEnv } from './lib/env.mjs';

const REVISAR = process.argv.includes('--revisar');
let fallos = 0;
const ok = (t: string): void => console.log(`  ✓ ${t}`);
const aviso = (t: string): void => console.log(`  • ${t}`);
const falla = (t: string): void => {
  fallos++;
  console.log(`  ✗ ${t}`);
};

if (!REVISAR) asegurarEnv();
let env: Record<string, string> = leerEnv();

console.log(`\n${REVISAR ? 'Revisando' : 'Instalando'} el embudo\n`);

// ─── 1. Secretos locales ────────────────────────────────────────────────────
console.log('Secretos');
for (const [clave, largo, para] of [
  ['ADMIN_SESSION_SECRET', 32, 'firmar la sesión del panel'],
  ['CRON_SECRET', 32, 'que solo Supabase pueda disparar los recordatorios'],
] as const) {
  if ((env[clave] ?? '').length >= 24) {
    ok(`${clave} listo`);
  } else if (REVISAR) {
    falla(`Falta ${clave} (para ${para}). Corre  npm run instalar`);
  } else {
    escribirEnv(clave, randomBytes(largo).toString('hex'));
    ok(`${clave} generado en .env.local (para ${para})`);
  }
}
if ((env.ADMIN_PASSWORD ?? '').length >= 8) ok('ADMIN_PASSWORD puesto');
else falla('Falta ADMIN_PASSWORD (mínimo 8 caracteres) en .env.local: es la contraseña de tu panel /admin.');
env = leerEnv();

// ─── 2. Esquema en Supabase ─────────────────────────────────────────────────
console.log('\nSupabase');
const url = (env.SUPABASE_URL ?? '').replace(/\/$/, '');
const llave = env.SUPABASE_SECRET_KEY ?? '';
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) {
  falla(
    'SUPABASE_URL falta o no parece la de tu proyecto (https://xxxx.supabase.co). Está en Supabase → Project Settings → Data API.',
  );
}
if (!llave) {
  falla('Falta SUPABASE_SECRET_KEY. Está en Supabase → Project Settings → API Keys → Secret keys (empieza con sb_secret_).');
} else if (llave.startsWith('sb_publishable_')) {
  falla('SUPABASE_SECRET_KEY trae la llave PUBLICABLE. Necesitas la secreta (sb_secret_…).');
}

const dbUrl = env.SUPABASE_DB_URL ?? '';
if (dbUrl && !REVISAR) {
  const cliente = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  try {
    await cliente.connect();
    await cliente.query(readFileSync('supabase/esquema.sql', 'utf8'));
    ok('Tablas y funciones creadas (o ya estaban): supabase/esquema.sql aplicado');
  } catch (error) {
    const texto = error instanceof Error ? error.message : String(error);
    if (/password authentication failed/i.test(texto)) {
      falla('SUPABASE_DB_URL tiene la contraseña equivocada. Cámbiala en Project Settings → Database → Reset database password y vuelve a copiar la cadena.');
    } else if (/ENOTFOUND|ENETUNREACH|EHOSTUNREACH/i.test(texto)) {
      falla('No se pudo llegar a la base. Copia la cadena de «Session pooler» (botón Connect de Supabase), no la «Direct connection».');
    } else {
      falla(`No se pudo aplicar el esquema: ${texto.slice(0, 200)}`);
    }
  } finally {
    await cliente.end().catch(() => {});
  }
} else if (!dbUrl) {
  aviso(
    'Sin SUPABASE_DB_URL: no puedo crear las tablas yo. Dos opciones:\n' +
      '      a) Pon en .env.local la cadena de Supabase → botón Connect → «Session pooler» (con tu contraseña de la base) y vuelve a correr esto.\n' +
      '      b) Abre Supabase → SQL Editor → New query, pega TODO supabase/esquema.sql y dale Run.',
  );
}

// Comprobar por la API, que es lo que usa el sitio.
if (url && llave && !llave.startsWith('sb_publishable_')) {
  const cabeceras: Record<string, string> = {
    apikey: llave,
    ...(llave.startsWith('eyJ') ? { Authorization: `Bearer ${llave}` } : {}),
  };
  try {
    const res = await fetch(`${url}/rest/v1/configuracion?select=clave&limit=1`, {
      headers: cabeceras,
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) {
      ok('El sitio puede leer tu base con la llave secreta');
    } else {
      const cuerpo = await res.text();
      if (/PGRST205|does not exist|schema cache/i.test(cuerpo)) {
        falla('La llave funciona, pero faltan las tablas: aplica supabase/esquema.sql (ver arriba).');
      } else if (res.status === 401 || res.status === 403) {
        falla('Supabase rechazó la llave secreta. Vuelve a copiarla de Project Settings → API Keys.');
      } else {
        falla(`Supabase respondió ${res.status}: ${cuerpo.slice(0, 160)}`);
      }
    }
  } catch (error) {
    falla(`No se pudo llegar a ${url}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── 3. Resend ──────────────────────────────────────────────────────────────
console.log('\nCorreos (Resend)');
const resend = env.RESEND_API_KEY ?? '';
if (!resend) {
  aviso('Sin RESEND_API_KEY todavía: el embudo funciona, pero no manda correos. Créala en resend.com → API Keys.');
} else {
  try {
    const res = await fetch('https://api.resend.com/domains', {
      headers: { Authorization: `Bearer ${resend}` },
      signal: AbortSignal.timeout(15_000),
    });
    const cuerpo = (await res.json().catch(() => ({}))) as {
      data?: Array<{ name: string; status: string }>;
      name?: string;
      message?: string;
    };
    if (res.ok) {
      const verificados = (cuerpo.data ?? []).filter((d) => d.status === 'verified').map((d) => d.name);
      ok('La llave de Resend funciona');
      if (verificados.length > 0) {
        aviso(`Dominios verificados: ${verificados.join(', ')}. En el panel → Correos pon un remitente como  Tu Nombre <hola@${verificados[0]}>`);
      } else {
        aviso('Aún no tienes dominio verificado en Resend: solo puedes mandarte correos a ti con  onboarding@resend.dev. Para escribirle a tu lista, verifica tu dominio (resend.com → Domains).');
      }
    } else if (cuerpo.name === 'restricted_api_key') {
      ok('La llave de Resend funciona (es de «solo envío», no puedo ver tus dominios: está bien así)');
    } else {
      falla(`Resend rechazó la llave: ${cuerpo.message ?? res.status}`);
    }
  } catch (error) {
    falla(`No se pudo llegar a Resend: ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(
  fallos === 0
    ? '\nTodo listo. Siguiente: npm run dev y abre http://localhost:3000/admin\n'
    : `\n${fallos} cosa(s) por resolver. Arréglalas y vuelve a correr  npm run instalar\n`,
);
process.exit(fallos === 0 ? 0 : 1);
