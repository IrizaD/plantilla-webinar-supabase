/**
 * npm run recordatorios — programa los recordatorios en Supabase.
 *
 *   npm run recordatorios -- https://tu-dominio.com   → programa (o reprograma)
 *   npm run recordatorios -- --quitar                 → los detiene
 *
 * Deja a Supabase llamando a  https://tu-dominio.com/api/cron/recordatorios
 * cada 5 minutos (con pg_cron y pg_net, que vienen en el plan gratis). Esa
 * ruta revisa a quién le toca qué correo y lo manda.
 *
 * Se corre DESPUÉS de publicar el sitio, y otra vez si cambias de dominio o
 * de CRON_SECRET. El dominio también se puede poner como SITIO_URL en
 * .env.local.
 *
 * Por qué Supabase y no el cron de Vercel: en el plan gratis de Vercel un
 * cron solo puede correr una vez al día, y los recordatorios necesitan correr
 * cada pocos minutos.
 */
import pg from 'pg';
import { leerEnv, escribirEnv } from './lib/env.mjs';

const NOMBRE_TAREA = 'embudo-recordatorios';
const args = process.argv.slice(2);
const QUITAR = args.includes('--quitar');
const env: Record<string, string> = leerEnv();

const dbUrl = env.SUPABASE_DB_URL ?? '';
const secreto = env.CRON_SECRET ?? '';
const sitio = (args.find((a) => a.startsWith('http')) ?? env.SITIO_URL ?? '').replace(/\/$/, '');

/** Escapa un texto para meterlo entre comillas simples en SQL. */
const literal = (t: string): string => `'${t.replace(/'/g, "''")}'`;

function sqlProgramar(): string {
  const llamada = `select net.http_post(
      url := ${literal(`${sitio}/api/cron/recordatorios`)},
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', ${literal(`Bearer ${secreto}`)}),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );`;
  return `create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.schedule(${literal(NOMBRE_TAREA)}, '*/5 * * * *', ${literal(llamada)});`;
}

const sqlQuitar = `select cron.unschedule(${literal(NOMBRE_TAREA)}) where exists (select 1 from cron.job where jobname = ${literal(NOMBRE_TAREA)});`;

async function correrSql(sql: string): Promise<void> {
  const cliente = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await cliente.connect();
  try {
    await cliente.query(sql);
  } finally {
    await cliente.end().catch(() => {});
  }
}

if (QUITAR) {
  if (!dbUrl) {
    console.log(`\nSin SUPABASE_DB_URL. Pega esto en Supabase → SQL Editor:\n\n${sqlQuitar}\n`);
    process.exit(0);
  }
  await correrSql(sqlQuitar);
  console.log('\n  ✓ Recordatorios detenidos. Vuelve a programarlos con  npm run recordatorios -- https://tu-dominio.com\n');
  process.exit(0);
}

// ─── Comprobaciones ─────────────────────────────────────────────────────────
console.log('\nProgramando los recordatorios\n');
if (!/^https:\/\/[^\s/]+/.test(sitio)) {
  console.log('  ✗ Falta el dominio del sitio publicado:  npm run recordatorios -- https://tu-dominio.com\n');
  process.exit(1);
}
if (/localhost|127\.0\.0\.1/.test(sitio)) {
  console.log('  ✗ Supabase no puede llamar a tu computadora: usa el dominio publicado en Vercel.\n');
  process.exit(1);
}
if (secreto.length < 24) {
  console.log('  ✗ Falta CRON_SECRET en .env.local. Corre  npm run instalar  (lo genera) y luego  npm run subir-env  y vuelve a publicar.\n');
  process.exit(1);
}

// El sitio tiene que aceptar el secreto ANTES de programar nada: si no, la
// tarea correría cada 5 minutos recibiendo 401 sin que nadie se entere.
try {
  const res = await fetch(`${sitio}/api/cron/recordatorios`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secreto}` },
    signal: AbortSignal.timeout(60_000),
  });
  const cuerpo = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    pausado?: string;
    revisadas?: number;
    enviados?: number;
  };
  if (res.status === 401) {
    console.log(
      '  ✗ El sitio publicado no reconoce tu CRON_SECRET. Súbelo con  npm run subir-env, vuelve a publicar (npx vercel --prod) y repite.\n',
    );
    process.exit(1);
  }
  if (res.status === 404) {
    console.log(`  ✗ ${sitio} no tiene la ruta /api/cron/recordatorios. ¿Es el dominio correcto y está publicada la última versión?\n`);
    process.exit(1);
  }
  if (!res.ok || !cuerpo.ok) {
    console.log(`  ✗ La ruta respondió ${res.status}: ${cuerpo.error ?? 'sin detalle'}\n`);
    process.exit(1);
  }
  console.log(`  ✓ El sitio acepta el secreto y la vuelta de prueba corrió bien (revisó ${cuerpo.revisadas ?? 0} inscripciones, mandó ${cuerpo.enviados ?? 0} correos).`);
  if (cuerpo.pausado) console.log(`  • Ojo: ${cuerpo.pausado}`);
  // Queda anotado para la próxima vez y para `npm run estado`. Solo local:
  // `npm run subir-env` no lo sube (en Vercel manda el dominio de producción).
  if ((env.SITIO_URL ?? '').replace(/\/$/, '') !== sitio) escribirEnv('SITIO_URL', sitio);
} catch (error) {
  console.log(`  ✗ No se pudo llegar a ${sitio}: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

// ─── Programar ──────────────────────────────────────────────────────────────
if (!dbUrl) {
  console.log(
    '\n  • Sin SUPABASE_DB_URL no puedo programarlo yo. Abre Supabase → SQL Editor → New query, pega esto y dale Run' +
      ' (lleva tu CRON_SECRET: no lo compartas):\n',
  );
  console.log(sqlProgramar());
  console.log('');
  process.exit(0);
}

try {
  await correrSql(sqlProgramar());
  console.log(`  ✓ Listo: Supabase llama a ${sitio}/api/cron/recordatorios cada 5 minutos.`);
  console.log('    Lo ves en Supabase → Integrations → Cron. El panel /admin avisa si deja de correr.\n');
} catch (error) {
  console.log(`  ✗ No se pudo programar: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
