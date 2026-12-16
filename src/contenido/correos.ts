/**
 * EL TEXTO DE LOS CORREOS QUE MANDA EL EMBUDO.
 *
 * Son cinco, y el sitio los manda solo (con Resend):
 *
 *  1. `confirmacion`  al registrarse.
 *  2. `diaAntes`      24 horas antes de la clase.
 *  3. `horaAntes`     una hora antes.
 *  4. `salaAbierta`   cuando abre la sala (a quien todavía no entra).
 *  5. `postClase`     una hora después de terminar: a quien entró le llega
 *                     `ofertaAsistio`; a quien no entró, `repeticion` (solo
 *                     si cargaste el enlace de la repetición en el panel).
 *
 * Cada correo es una función que recibe los datos de esa persona y de esa
 * clase (`DatosCorreo`) y devuelve el asunto y los bloques del cuerpo. Puedes
 * cambiar todo el texto; lo que va entre ** ** sale en negritas.
 *
 * Lo que cambia de semana en semana (fecha, hora, enlaces, precio) NUNCA se
 * escribe aquí a mano: sale de `d.` y se edita en /admin.
 *
 * Los enlaces de entrada son SIEMPRE `d.enlacePuerta` (tu página /ingreso),
 * nunca el Zoom directo: entrar por ahí es lo que pasa lista, y de eso
 * depende qué correo le llega después de la clase.
 */
// Con extensión: así también lo pueden importar las pruebas (npm run probar:correos).
import { MARCA } from './marca.ts';

export interface DatosCorreo {
  /** Primer nombre, o '' si no lo dio. */
  nombre: string;
  /** El título del panel: "Clase en vivo". */
  titulo: string;
  /** "jueves 17 de diciembre" */
  fecha: string;
  /** "8:00 pm (hora CDMX)" */
  hora: string;
  /** Cuántos minutos antes abre la sala. */
  antelacion: number;
  /** Tu página /ingreso. */
  enlacePuerta: string;
  /** El archivo de calendario de la clase (.ics). */
  enlaceCalendario: string;
  /** Grupo de WhatsApp, o '' si no hay. */
  enlaceGrupo: string;
  /** WhatsApp de soporte, o '' si no hay. */
  enlaceSoporte: string;
  /** Tu página de oferta. */
  enlaceOferta: string;
  /** La repetición, o '' si no hay. */
  enlaceRepeticion: string;
  /** "$9,997 USD" */
  precio: string;
}

export type Bloque =
  | { tipo: 'parrafo'; texto: string }
  | { tipo: 'boton'; texto: string; url: string }
  | { tipo: 'lista'; items: string[] };

export interface Correo {
  asunto: string;
  /** La primera línea que se ve en la bandeja junto al asunto. */
  vistaPrevia: string;
  bloques: Bloque[];
}

const p = (texto: string): Bloque => ({ tipo: 'parrafo', texto });
const boton = (texto: string, url: string): Bloque => ({ tipo: 'boton', texto, url });
const lista = (...items: string[]): Bloque => ({ tipo: 'lista', items });

/** "Hola Ana," o "Hola," */
const hola = (d: DatosCorreo): string => (d.nombre ? `Hola ${d.nombre},` : 'Hola,');

/** La firma de todos los correos. */
const firma = (): Bloque => p(`Equipo de ${MARCA.webinar}`);

/** La línea de soporte, solo si hay WhatsApp de soporte. */
const soporte = (d: DatosCorreo): Bloque[] =>
  d.enlaceSoporte ? [p(`¿Dudas? Escríbenos por WhatsApp: ${d.enlaceSoporte}`)] : [];

export const CORREOS = {
  confirmacion: (d: DatosCorreo): Correo => ({
    asunto: `Tu lugar está apartado: ${d.fecha}, ${d.hora}`,
    vistaPrevia: 'Dos cosas que conviene hacer ahora (toman un minuto).',
    bloques: [
      p(hola(d)),
      p(`Tu lugar en **${d.titulo}** quedó apartado.`),
      p(`**Cuándo:** ${d.fecha}, ${d.hora}\n**Dónde:** en línea y en vivo.`),
      p('Haz esto ahora, toma un minuto:'),
      ...(d.enlaceGrupo
        ? [
            p('**1. Entra al grupo de WhatsApp.** Por ahí mandamos los avisos antes de empezar.'),
            boton('Entrar al grupo de WhatsApp', d.enlaceGrupo),
            p('**2. Guarda la clase en tu calendario.** Quien la agenda es quien llega.'),
          ]
        : [p('**Guarda la clase en tu calendario.** Quien la agenda es quien llega.')]),
      boton('Agregar a mi calendario', d.enlaceCalendario),
      p(
        `El día de la clase entras por este enlace. La sala abre ${d.antelacion} minutos antes: ${d.enlacePuerta}`,
      ),
      p(
        'Llega con tu caso en mente: la clase se aprovecha el doble cuando la aplicas a tu negocio mientras la ves.', // EJEMPLO
      ),
      p(`Nos vemos el ${d.fecha}.`),
      firma(),
      ...soporte(d),
    ],
  }),

  diaAntes: (d: DatosCorreo): Correo => ({
    asunto: `Mañana es la clase: ${d.hora}`,
    vistaPrevia: `Guarda este correo: aquí está tu enlace de entrada.`,
    bloques: [
      p(hola(d)),
      p(`Mañana, ${d.fecha}, es **${d.titulo}**. Empezamos a las ${d.hora}, en punto.`),
      p(`Este es tu enlace de entrada. La sala abre ${d.antelacion} minutos antes:`),
      boton('Mi enlace de entrada', d.enlacePuerta),
      p('Tres cosas para sacarle provecho:'),
      lista(
        'Conéctate desde una computadora si puedes: vamos a ver pantallas con detalle.', // EJEMPLO
        'Ten a la mano los números de tu negocio del mes pasado.', // EJEMPLO
        'Aparta la clase completa. Lo más útil va al final.', // EJEMPLO
      ),
      ...(d.enlaceGrupo
        ? [p(`Si aún no entras al grupo de WhatsApp, por ahí avisamos cuando abre la sala: ${d.enlaceGrupo}`)]
        : []),
      firma(),
    ],
  }),

  horaAntes: (d: DatosCorreo): Correo => ({
    asunto: 'En una hora empezamos',
    vistaPrevia: 'Deja este enlace abierto en una pestaña.',
    bloques: [
      p(`${d.nombre ? `${d.nombre}, en` : 'En'} una hora arranca **${d.titulo}**.`),
      p(
        'Deja este enlace abierto en una pestaña. Ahí ves el contador y, cuando abra la sala, confirmas tus datos y entras:',
      ),
      boton('Abrir mi enlace de entrada', d.enlacePuerta),
      p(`Empezamos puntuales a las ${d.hora}.`),
      firma(),
    ],
  }),

  salaAbierta: (d: DatosCorreo): Correo => ({
    asunto: 'La sala ya está abierta: entra ahora',
    vistaPrevia: 'Confirma tus datos y te lleva directo a la clase.',
    bloques: [
      p(`${d.nombre ? `${d.nombre}, ya` : 'Ya'} abrimos la sala.`),
      p('Entra por aquí, confirma tus datos y te lleva directo a la clase:'),
      boton('Entrar a la clase', d.enlacePuerta),
      p(`Si el botón no abre, copia y pega este enlace en tu navegador: ${d.enlacePuerta}`),
      firma(),
    ],
  }),

  /** Después de la clase, a quien SÍ entró. */
  ofertaAsistio: (d: DatosCorreo): Correo => ({
    asunto: 'Lo que viste hoy, y el siguiente paso',
    vistaPrevia: 'Verlo es una cosa. Tenerlo funcionando es otra.',
    bloques: [
      p(hola(d)),
      p('Gracias por quedarte a la clase. Entrar en vivo y quedarte hasta el final ya te separa de la mayoría.'),
      p(
        'Hoy viste el sistema completo. Verlo es una cosa; tenerlo funcionando en tu negocio es otra, y ahí es donde casi todos se quedan.', // EJEMPLO
      ),
      p(
        `Para eso existe **${MARCA.producto}**: el acompañamiento para ponerlo en marcha paso a paso, con alguien revisando tu avance.`, // EJEMPLO
      ),
      p(`Inversión: ${d.precio}.`),
      boton('Ver el programa completo', d.enlaceOferta),
      firma(),
      ...soporte(d),
    ],
  }),

  /** Después de la clase, a quien NO entró (solo si hay repetición). */
  repeticion: (d: DatosCorreo): Correo => ({
    asunto: 'Te guardamos la repetición',
    vistaPrevia: 'Por si no alcanzaste a entrar en vivo.',
    bloques: [
      p(hola(d)),
      p(`Hoy fue **${d.titulo}** y no te vimos en la sala. Pasa: se atraviesa el día.`),
      p('Te dejamos la repetición. Está disponible por tiempo limitado:'),
      boton('Ver la repetición', d.enlaceRepeticion),
      p(`Al final de la clase hablamos de **${MARCA.producto}**. Si después de verla quieres el detalle: ${d.enlaceOferta}`),
      firma(),
      ...soporte(d),
    ],
  }),
};

/** El color del botón de los correos. Usa el color de acento de tu marca. */
export const ESTILO_CORREO = {
  colorBoton: '#1f2937', // EJEMPLO
  colorTextoBoton: '#ffffff',
};
