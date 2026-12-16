/**
 * npm run probar:embudo — un registro de prueba, de punta a punta.
 *
 *   npm run probar:embudo                          → contra http://localhost:3000
 *   npm run probar:embudo -- https://mi-dominio.com
 *   npm run probar:embudo -- --puerta              → además prueba /ingreso
 *   npm run probar:embudo -- --email tu@correo.com → con tu correo, para
 *                                                     recibir la confirmación
 *   npm run probar:embudo -- --limpiar             → borra el contacto al final
 *
 * Manda un registro por /api/registro como lo haría la landing y luego va a
 * Supabase a comprobar que el contacto existe, que tiene su inscripción a la
 * clase y, si hay correos configurados, que la confirmación salió. Necesita
 * SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local.
 */
import { leerEnv } from './lib/env.mjs';

const args = process.argv.slice(2);
const BASE = (args.find((a) => a.startsWith('http')) ?? 'http://localhost:3000').replace(/\/$/, '');
const PUERTA = args.includes('--puerta');
const EMAIL_PROPIO = args[args.indexOf('--email') + 1];
const LIMPIAR = args.includes('--limpiar');

const env = leerEnv();
const URL_SB = (env.SUPABASE_URL ?? '').replace(/\/$/, '');
const LLAVE = env.SUPABASE_SECRET_KEY ?? '';
if (!URL_SB || !LLAVE) {
  console.error('\nFaltan SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local. Corre antes  npm run instalar\n');
  process.exit(1);
}

let fallos = 0;
const ok = (t) => console.log(`  ✓ ${t}`);
const falla = (t) => {
  fallos++;
  console.log(`  ✗ ${t}`);
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function sb(ruta, init = {}) {
  const res = await fetch(`${URL_SB}/rest/v1/${ruta}`, {
    ...init,
    headers: {
      apikey: LLAVE,
      ...(LLAVE.startsWith('eyJ') ? { Authorization: `Bearer ${LLAVE}` } : {}),
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* sin cuerpo */
  }
  return { ok: res.ok, status: res.status, data };
}

async function enviar(tipo, email) {
  const res = await fetch(`${BASE}/api/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tipo,
      nombre: 'Prueba del embudo',
      email,
      telefono: `+52 55${String(Date.now()).slice(-8)}`,
      utm: { source: 'prueba', medium: 'cuaderno', campaign: 'probar-embudo' },
    }),
    signal: AbortSignal.timeout(20_000),
  }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: e.message }) }));
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* sin cuerpo */
  }
  return { ok: res.ok, status: res.status, data };
}

const buscarContacto = async (email) => {
  const r = await sb(`contactos?select=id,nombre,telefono,etapa,fuente&email=eq.${encodeURIComponent(email)}`);
  return r.ok ? (r.data?.[0] ?? null) : null;
};
const inscripcionesDe = async (id) => {
  const r = await sb(
    `inscripciones?select=id,clase,inicio,registrado_en,asistio_en,envios(tipo,estado,detalle)&contacto_id=eq.${id}&order=inicio.desc&limit=1`,
  );
  return r.ok ? (r.data ?? []) : [];
};

const sello = Date.now().toString(36);
const email =
  args.includes('--email') && EMAIL_PROPIO && EMAIL_PROPIO.includes('@')
    ? EMAIL_PROPIO.toLowerCase()
    : `prueba-embudo-${sello}@example.com`;
console.log(`\nPrueba del embudo contra ${BASE}\n  contacto de prueba: ${email}\n`);

// Con --email puede ser un contacto real que ya existía: ese NO se borra al final.
const yaExistia = Boolean(await buscarContacto(email));
if (yaExistia) console.log('  · Ese correo ya era un contacto: se usa, pero --limpiar no lo va a borrar.\n');

// 1. Registro
console.log('1. Registro (/api/registro, tipo registro)');
const reg = await enviar('registro', email);
if (!reg.ok) {
  falla(`El sitio respondió HTTP ${reg.status}: ${reg.data?.error ?? 'sin detalle'}`);
  if (reg.status === 0) console.log('     ¿Está corriendo el sitio? npm run dev en otra terminal, o pasa la URL publicada.');
  console.log('\nNo se puede continuar.\n');
  process.exit(1);
}
ok('El sitio aceptó el registro');

const contacto = await buscarContacto(email);
if (!contacto) {
  falla('El contacto no aparece en Supabase. ¿El sitio usa el mismo proyecto que tu .env.local?');
  console.log('\nNo se puede continuar.\n');
  process.exit(1);
}
ok(`Contacto guardado (etapa: ${contacto.etapa}, fuente: ${contacto.fuente || 'sin fuente'})`);

const [insc] = await inscripcionesDe(contacto.id);
if (insc?.registrado_en) ok(`Inscrito a la clase del ${insc.clase} (los recordatorios salen con esta fecha)`);
else falla('No hay inscripción a la clase: los recordatorios no sabrían cuándo salir.');

// 2. Confirmación: se manda en segundo plano, se le da hasta ~10 s.
let conf = null;
for (let i = 0; i < 5; i++) {
  const [x] = await inscripcionesDe(contacto.id);
  conf = (x?.envios ?? []).find((e) => e.tipo === 'confirmacion') ?? null;
  if (conf && conf.estado !== 'enviando') break;
  await espera(2000);
}
if (!conf) {
  console.log('  · No salió correo de confirmación. Normal si aún no pones RESEND_API_KEY y el remitente en el panel → Correos.');
} else if (conf.estado === 'enviado') {
  ok(`Correo de confirmación enviado (Resend ${conf.detalle})`);
} else {
  falla(`La confirmación quedó en "${conf.estado}": ${conf.detalle}`);
}

// 3. Puerta
if (PUERTA) {
  console.log('\n2. Puerta de la sala (/api/registro, tipo ingreso)');
  const ing = await enviar('ingreso', email);
  if (ing.status === 409) {
    falla('La sala está cerrada. En el panel pon la puerta en "abierta", guarda y vuelve a correr con --puerta.');
  } else if (!ing.ok) {
    falla(`El sitio respondió HTTP ${ing.status}: ${ing.data?.error ?? 'sin detalle'}`);
  } else {
    ok(`La puerta abrió${ing.data?.enlaceIngreso ? ' y devolvió el enlace de la sala' : ' (pero no hay enlace de sala en el panel)'}`);
    const [x] = await inscripcionesDe(contacto.id);
    if (x?.asistio_en) ok('Asistencia marcada en la inscripción');
    else falla('La inscripción no quedó marcada como asistida.');
    const c2 = await buscarContacto(email);
    if (c2?.etapa === 'asistio' || c2?.etapa === 'potencial' || c2?.etapa === 'ganado') ok(`Etapa del contacto: ${c2.etapa}`);
    else falla(`La etapa sigue en "${c2?.etapa}", se esperaba "asistio"`);
  }
}

// 4. Limpieza
if (LIMPIAR && yaExistia) {
  console.log('\n  · No se borra: el contacto existía antes de la prueba.');
} else if (LIMPIAR) {
  // Borrar el contacto borra en cascada sus inscripciones, actividad y envíos.
  const del = await sb(`contactos?id=eq.${contacto.id}`, { method: 'DELETE' });
  if (del.ok) ok('Contacto de prueba borrado');
  else falla(`No se pudo borrar el contacto (HTTP ${del.status})`);
} else {
  console.log(`\n  · El contacto de prueba se queda en Supabase (${email}). Bórralo con --limpiar o a mano.`);
}

console.log(fallos === 0 ? '\nEl embudo escribe bien en Supabase.\n' : `\n${fallos} cosa(s) por revisar arriba.\n`);
process.exit(fallos === 0 ? 0 : 1);
