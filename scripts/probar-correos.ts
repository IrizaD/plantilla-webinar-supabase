/**
 * Pruebas de las reglas de los correos: qué le toca a quién y cuándo.
 * Se corre con:  npm run probar:correos
 *
 * Aquí un error no tumba nada a la vista: simplemente alguien recibe un
 * «en una hora empezamos» cuando la clase ya terminó, o no recibe nada.
 * Por eso cada ventana se prueba en sus bordes.
 */
import { leToca, versionPostClase, type InscripcionParaCorreo, type TipoEnvio } from '../src/lib/reglas-correos.ts';
import { CORREOS, type DatosCorreo } from '../src/contenido/correos.ts';

let fallos = 0;
function verificar(titulo: string, real: unknown, esperado: unknown): void {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? '  ok  ' : ' FALLA'} ${titulo}`);
  if (!ok) console.log(`        esperaba ${JSON.stringify(esperado)}, obtuvo ${JSON.stringify(real)}`);
}

const MIN = 60_000;
const HORA = 60 * MIN;
const INICIO = new Date('2026-12-18T02:00:00Z').getTime(); // jue 17, 20:00 CDMX
const FIN = INICIO + 90 * MIN;

/** Alguien que se registró con tres días de anticipación y no ha hecho nada más. */
const BASE: InscripcionParaCorreo = {
  inicioMs: INICIO,
  finMs: FIN,
  registradoMs: INICIO - 72 * HORA,
  asistioMs: null,
  pagoMs: null,
};
const toca = (tipo: TipoEnvio, ahora: number, i: InscripcionParaCorreo = BASE): boolean =>
  leToca(tipo, i, ahora, 15);

console.log('\nConfirmación\n');
verificar('al registrarse → sí', toca('confirmacion', BASE.registradoMs), true);
verificar('reintento horas después, antes de la clase → sí', toca('confirmacion', INICIO - HORA), true);
verificar('ya empezó la clase → no (llegaría tarde)', toca('confirmacion', INICIO), false);

console.log('\nUn día antes\n');
verificar('25 h antes → todavía no', toca('dia_antes', INICIO - 25 * HORA), false);
verificar('24 h antes justo → sí', toca('dia_antes', INICIO - 24 * HORA), true);
verificar('4 h antes (el cron estuvo caído) → aún sí', toca('dia_antes', INICIO - 4 * HORA), true);
verificar('3 h antes → ya no (va a llegar el de una hora)', toca('dia_antes', INICIO - 3 * HORA), false);
verificar(
  'se registró hace 2 h → no (acaba de recibir la confirmación)',
  toca('dia_antes', INICIO - 10 * HORA, { ...BASE, registradoMs: INICIO - 12 * HORA }),
  false,
);

console.log('\nUna hora antes\n');
verificar('61 min antes → todavía no', toca('hora_antes', INICIO - 61 * MIN), false);
verificar('60 min antes → sí', toca('hora_antes', INICIO - 60 * MIN), true);
verificar('21 min antes → aún sí', toca('hora_antes', INICIO - 21 * MIN), true);
verificar('20 min antes → ya no', toca('hora_antes', INICIO - 20 * MIN), false);
verificar(
  'se registró hace 30 min → no',
  toca('hora_antes', INICIO - 50 * MIN, { ...BASE, registradoMs: INICIO - 80 * MIN + 30 * MIN }),
  false,
);

console.log('\nLa sala está abierta (abre 15 min antes)\n');
verificar('16 min antes → todavía no', toca('sala_abierta', INICIO - 16 * MIN), false);
verificar('15 min antes → sí', toca('sala_abierta', INICIO - 15 * MIN), true);
verificar('10 min después de empezar → aún sí', toca('sala_abierta', INICIO + 10 * MIN), true);
verificar('20 min después → ya no', toca('sala_abierta', INICIO + 20 * MIN), false);
verificar(
  'ya entró → no',
  toca('sala_abierta', INICIO - 5 * MIN, { ...BASE, asistioMs: INICIO - 10 * MIN }),
  false,
);
verificar('antelación 0 → abre igual 5 min antes', leToca('sala_abierta', BASE, INICIO - 5 * MIN, 0), true);

console.log('\nDespués de la clase\n');
verificar('al terminar → todavía no', toca('post_clase', FIN), false);
verificar('1 h después → sí', toca('post_clase', FIN + HORA), true);
verificar('23 h después → aún sí', toca('post_clase', FIN + 23 * HORA), true);
verificar('24 h después → ya no', toca('post_clase', FIN + 24 * HORA), false);
verificar('ya pagó → no', toca('post_clase', FIN + 2 * HORA, { ...BASE, pagoMs: FIN }), false);
verificar('entró → oferta', versionPostClase({ ...BASE, asistioMs: INICIO }, false), 'ofertaAsistio');
verificar('no entró y hay repetición → repetición', versionPostClase(BASE, true), 'repeticion');
verificar('no entró y no hay repetición → nada', versionPostClase(BASE, false), null);

console.log('\nLas plantillas no dejan huecos\n');
const datos: DatosCorreo = {
  nombre: '',
  titulo: 'Clase en vivo',
  fecha: 'jueves 17 de diciembre',
  hora: '8:00 pm (hora CDMX)',
  antelacion: 15,
  enlacePuerta: 'https://tu-dominio.com/ingreso',
  enlaceCalendario: 'https://tu-dominio.com/api/calendario.ics',
  enlaceGrupo: '',
  enlaceSoporte: '',
  enlaceOferta: 'https://tu-dominio.com/oferta',
  enlaceRepeticion: 'https://tu-dominio.com/repeticion',
  precio: '$997 USD',
};
for (const [nombre, plantilla] of Object.entries(CORREOS)) {
  const c = plantilla(datos);
  const todo = JSON.stringify(c);
  verificar(
    `${nombre}: sin "undefined", sin enlaces vacíos y sin "Hola ," cuando no hay nombre`,
    /undefined|"url":""|Hola ,|, en una|, ya abrimos/.test(todo) || !c.asunto,
    false,
  );
}

console.log(fallos === 0 ? '\nTodas las pruebas pasaron.\n' : `\n${fallos} prueba(s) fallaron.\n`);
process.exit(fallos === 0 ? 0 : 1);
