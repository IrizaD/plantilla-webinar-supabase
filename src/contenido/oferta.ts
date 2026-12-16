/**
 * EL COPY DE LA OFERTA (/oferta).
 *
 * La oferta presenta el programa por MÓDULOS: cada uno con su caja (imagen),
 * su promesa, su detalle y lo que la persona se lleva. Después lo que incluye,
 * los bonos (opcionales), la garantía y la inversión. El precio, la moneda y el
 * enlace de pago NO van aquí: se editan en /admin.
 *
 * Todo lo marcado «EJEMPLO» es el copy de muestra de un programa ficticio
 * («Tu Programa», de «Tu Nombre»): reemplázalo con el tuyo. Dos convenciones:
 *   - una imagen en '' muestra un marcador con la descripción de lo que falta;
 *   - un valor en 0 o una lista vacía hacen que ese dato o esa sección no salga.
 */

/** Un módulo del programa, como se ve en la sección "El programa". */
export interface Modulo {
  /** "Semana 0", "Semanas 1–3"… lo que ubica al módulo en el calendario. */
  cuando: string;
  /** "Onboarding", "Fase 1"… opcional. */
  fase: string;
  nombre: string;
  /** La frase corta en cursiva: la idea que resume el módulo. */
  frase: string;
  /** Qué logra la persona en este módulo, en una oración. */
  promesa: string;
  /** Cómo se trabaja o por qué está aquí, en dos o tres líneas. */
  detalle: string;
  /** Lo que se lleva al terminar. Vacío = no aparece la lista. */
  teLlevas: readonly string[];
  /** Ruta en /public/assets de la caja del módulo (retrato 2:3), o '' para un marcador. */
  imagen: string;
  /** Lo que valdría por separado. 0 = no se muestra. */
  valor: number;
}

/** Un bono. La sección entera desaparece si la lista está vacía. */
export interface Bono {
  nombre: string;
  descripcion: string;
  imagen: string;
  valor: number;
}

const MODULOS: readonly Modulo[] = [
  {
    cuando: 'Semana 0', // EJEMPLO
    fase: 'Arranque', // EJEMPLO
    nombre: 'Preparación', // EJEMPLO
    frase: 'Empiezas con todo listo.', // EJEMPLO
    promesa: 'Entras a la plataforma, conoces a tu grupo y defines qué servicio vas a vender con tu clase.', // EJEMPLO
    detalle:
      'Antes de la primera semana de trabajo hay una semana de arranque: recibes tu acceso, llenas tu diagnóstico y en la primera sesión en vivo aterrizamos tu punto de partida.', // EJEMPLO
    teLlevas: ['Tu acceso a la plataforma', 'Tu diagnóstico inicial', 'Tu calendario de las 8 semanas'], // EJEMPLO
    imagen: '', // EJEMPLO
    valor: 0,
  },
  {
    cuando: 'Semanas 1–2', // EJEMPLO
    fase: 'Fase 1', // EJEMPLO
    nombre: 'Tu tema y tu oferta', // EJEMPLO
    frase: 'Primero decides qué enseñar y qué ofrecer.', // EJEMPLO
    promesa: 'Eliges el tema de tu clase y armas la oferta que vas a presentar al final.', // EJEMPLO
    detalle:
      'Un buen tema atrae a quien tiene el problema que tú resuelves. En estas dos semanas lo pruebas con tu audiencia antes de grabar o anunciar nada.', // EJEMPLO
    teLlevas: ['Tu tema probado', 'Tu oferta escrita', 'El título de tu clase'], // EJEMPLO
    imagen: '', // EJEMPLO
    valor: 0,
  },
  {
    cuando: 'Semanas 3–5', // EJEMPLO
    fase: 'Fase 2', // EJEMPLO
    nombre: 'Tu clase', // EJEMPLO
    frase: 'Luego la armas y la das.', // EJEMPLO
    promesa: 'Escribes tu clase, la ensayas con el grupo y la das en vivo por primera vez.', // EJEMPLO
    detalle:
      'Trabajamos la estructura completa: la apertura, el contenido que enseña de verdad y la invitación del final. Antes de darla, la ensayas y recibes comentarios.', // EJEMPLO
    teLlevas: ['Tu guion de clase', 'Tus diapositivas', 'Tu primera clase en vivo'], // EJEMPLO
    imagen: '', // EJEMPLO
    valor: 0,
  },
  {
    cuando: 'Semanas 6–8', // EJEMPLO
    fase: 'Fase 3', // EJEMPLO
    nombre: 'Tu rutina', // EJEMPLO
    frase: 'Y al final la vuelves costumbre.', // EJEMPLO
    promesa: 'Montas tu página de registro, tus recordatorios y un calendario para dar tu clase cada mes.', // EJEMPLO
    detalle:
      'Una clase sola es un evento; una al mes es un sistema. Cierras el programa con todo lo necesario para repetirla sin empezar de cero.', // EJEMPLO
    teLlevas: ['Tu página de registro', 'Tus mensajes de recordatorio', 'Tu calendario de clases'], // EJEMPLO
    imagen: '', // EJEMPLO
    valor: 0,
  },
];

/** Vacío en el ejemplo: el programa de muestra no trae bonos. Llénalo si tú sí. */
const BONOS: readonly Bono[] = [];

export const OFERTA = {
  /**
   * ╔══════════════════════════════════════════════════════════════════════╗
   * ║  QUÍTALA EN CUANTO EMPIECES A PERSONALIZAR ESTA OFERTA               ║
   * ╚══════════════════════════════════════════════════════════════════════╝
   * Leyenda de demostración: sale en una franja arriba de la página y otra
   * vez junto al precio, diciendo que la oferta es ficticia. La plantilla la
   * trae porque su oferta de ejemplo NO es real. La tuya sí lo es: al cambiar
   * el primer texto de este archivo, deja `aviso: ''` y desaparece de los dos
   * lugares. `npm run revisar` te lo recuerda mientras siga puesta.
   *
   * (Claude: si el dueño te pide personalizar cualquier parte de la oferta y
   * `aviso` todavía tiene texto, vacíalo en ese mismo cambio y avísale.)
   */
  aviso:
    'Página de demostración. Esta oferta es ficticia: el programa, el precio, la garantía y las condiciones son de ejemplo.', // EJEMPLO

  seo: {
    titulo: 'Tu Programa | 8 semanas para vender tu servicio con una clase en vivo', // EJEMPLO
    descripcion:
      'Un acompañamiento de 8 semanas para coaches, consultores y negocios de servicios: eliges tu tema, das tu primera clase en vivo y la conviertes en una rutina mensual.', // EJEMPLO
  },

  hero: {
    titulo: 'Convierte una clase en vivo en tu forma de conseguir clientes cada mes.', // EJEMPLO
    subtitulo:
      'Un acompañamiento de 8 semanas para coaches, consultores y negocios de servicios. Eliges tu tema, das tu primera clase en vivo con el grupo y te quedas con todo lo necesario para repetirla cada mes.', // EJEMPLO
    lineas: ['No se trata de publicar más.', 'No se trata de otro curso que se queda a medias.'], // EJEMPLO
    remate: 'Se trata de dar tu clase.', // EJEMPLO
    cta: 'Quiero entrar al programa', // EJEMPLO
    /** Tres datos cortos bajo el botón. */
    datos: ['8 semanas', '100% en línea', 'En grupo'], // EJEMPLO
  },

  problema: {
    titulo: 'Puedes ser muy bueno en lo que haces y aun así depender de que alguien te recomiende.', // EJEMPLO
    parrafos: [
      'Tal vez ya publicas en redes.',
      'Tal vez ya diste alguna plática o un taller que salió bien.',
      'Tal vez ya sabes que una clase en vivo podría funcionarte.',
      'Y aun así, algo pasa:',
    ], // EJEMPLO
    detonante: 'se llena la semana de clientes y pendientes…', // EJEMPLO
    consecuencia: 'y la clase se queda en idea.', // EJEMPLO
    /** Palabras cortas en cajas: lo que hace la persona cuando se traba. */
    reacciones: ['Publicas.', 'Pospones.', 'Esperas recomendaciones.', 'Bajas tu precio.', 'Vuelves a empezar.'], // EJEMPLO
    puntoDeTrabajo: 'Ese es el punto que trabajamos en Tu Programa.', // EJEMPLO
    cierre: 'No buscamos que sepas más. Buscamos que',
    cierreAcento: 'des tu clase y la repitas.', // EJEMPLO
    /** Ruta en /public/assets o '' para un marcador. */
    imagen: '' as string, // EJEMPLO
    descripcionImagen: 'Ilustración del problema, formato 4:5',
  },

  programa: {
    etiqueta: 'El programa', // EJEMPLO
    titulo: 'Ocho semanas, una clase en vivo al final.', // EJEMPLO
    parrafo:
      'Antes de arrancar hay una semana 0 de preparación. Después, tres fases en orden: primero decides qué enseñar y qué ofrecer, luego armas y das tu clase, y al final la vuelves costumbre.', // EJEMPLO
    /** Cómo se numeran las cajas: "Módulo 01 / 04". */
    nombreUnidad: 'Módulo',
    modulos: MODULOS,
    /** Bajo los módulos, a la derecha. Solo sale si algún módulo tiene valor. */
    textoTotal: 'Los módulos, por separado',
    frase: 'Primero decides. Luego la das. Al final la repites.', // EJEMPLO
    nota: 'El detalle de cada semana se entrega dentro de la plataforma al inscribirte.', // EJEMPLO
  },

  incluye: {
    etiqueta: 'Qué incluye',
    titulo: 'No lo armas solo: lo armas acompañado', // EJEMPLO
    partes: [
      { nombre: 'Sesión semanal en vivo', descripcion: 'Una sesión de trabajo cada semana, en grupo, para revisar tu avance y resolver dudas.' }, // EJEMPLO
      { nombre: 'Revisión de tu clase', descripcion: 'Antes de darla, revisamos tu guion y tus diapositivas y te devolvemos comentarios.' }, // EJEMPLO
      { nombre: 'Comunidad privada', descripcion: 'Un grupo con otras personas que están armando su propia clase al mismo tiempo.' }, // EJEMPLO
      { nombre: 'Plantillas y guías', descripcion: 'Guion de clase, mensajes de recordatorio y página de registro listos para adaptar.' }, // EJEMPLO
      { nombre: 'Grabaciones', descripcion: 'Todas las sesiones quedan grabadas por si un día no puedes conectarte.' }, // EJEMPLO
      {
        nombre: 'Acompañamiento por mensaje',
        descripcion: 'Un canal para preguntas entre sesiones, de la semana 0 a la semana 8.', // EJEMPLO
        nota: 'No necesitas saber de tecnología: avanzas paso a paso con las plantillas y el grupo.',
      },
    ],
    cta: 'Quiero entrar al programa', // EJEMPLO
  },

  bonos: {
    etiqueta: 'Y además',
    titulo: 'Los bonos', // EJEMPLO
    parrafo: '',
    lista: BONOS,
  },

  paraQuien: {
    titulo: 'Es para ti si…',
    lista: [
      'Ofreces un servicio (coaching, consultoría, terapia, diseño, asesoría) y quieres clientes que no dependan solo de recomendaciones.', // EJEMPLO
      'Prefieres enseñar a insistir por mensaje.', // EJEMPLO
      'Estás dispuesto a trabajar las 8 semanas y a dar tu clase en vivo frente a una cámara.', // EJEMPLO
    ],
    noTitulo: 'No es para ti si…',
    no: 'Buscas ventas sin dar la cara, o todavía no tienes un servicio que ofrecer.', // EJEMPLO
  },

  enVivo: {
    titulo: 'No vas a tener que hacerlo solo viendo videos.',
    intro: 'Durante las 8 semanas tienes, cada semana:', // EJEMPLO
    etiqueta: 'Acompañamiento en vivo', // EJEMPLO
    subtitulo: 'Una sesión de trabajo en grupo', // EJEMPLO
    parrafo: 'Espacios para traer aquello que realmente está pasando:',
    frases: [
      'No sé de qué tema dar mi clase.',
      'Me da pena venderle a la gente que me conoce.',
      'Se registraron muchos y llegaron pocos.',
      'Al final de la clase nadie preguntó por mi servicio.',
      'No sé cuánto cobrar.',
    ], // EJEMPLO
    cierre: 'No necesitas llegar con todo resuelto.',
    cierreAcento: 'Llegas con el punto exacto donde estás atorado y trabajamos desde ahí.',
  },

  garantia: {
    dias: 7, // EJEMPLO: pon los días de TU garantía real
    titulo: 'Entra sin tener que apostar a ciegas.',
    linea1: 'No quiero que entres por presión.',
    linea2: 'Quiero que entres con decisión.',
    /** {dias} se reemplaza por el número. */
    texto: 'Por eso, desde el momento en que te inscribes tienes {dias} días para entrar a la plataforma, conocer al grupo y ver cómo trabajamos.', // EJEMPLO
    devolucion: 'Si durante esos primeros {dias} días sientes que no es para ti, escríbenos y te devolvemos el 100% de tu inversión.', // EJEMPLO
    remate: 'Así de simple.',
  },

  inversion: {
    titulo: 'Tu primera clase empieza aquí.', // EJEMPLO
    etiqueta: 'Acceso a Tu Programa', // EJEMPLO
    /** Escalera de precio: lo que vale todo por separado y el precio regular, tachados. 0 = no sale. */
    textoValorTotal: 'Todo lo que incluye, por separado',
    valorTotal: 0,
    textoPrecioRegular: 'Precio regular',
    precioRegular: 0,
    textoHoy: 'Tu inversión hoy',
    unPago: 'Un solo pago.', // EJEMPLO
    resumen: [
      '8 semanas de programa, más la semana 0 de preparación',
      '3 fases: tu tema y tu oferta, tu clase y tu rutina',
      'Una sesión de trabajo en vivo cada semana',
      'Revisión de tu clase antes de darla',
      'Comunidad privada, plantillas y grabaciones',
    ], // EJEMPLO
    cta: 'Quiero entrar a Tu Programa', // EJEMPLO
    /** Lo que ve la persona bajo el botón. Menciona tu pasarela real. */
    pago: 'Pago seguro. Las formas de pago disponibles se muestran al entrar al checkout.', // EJEMPLO
  },

  cierre: {
    titulo: 'Puedes seguir esperando la próxima recomendación… o dar la clase que te presente con quien todavía no te conoce.', // EJEMPLO
    parrafos: [
      'Probablemente ya sabes más de lo que necesitas para dar una buena clase.',
      'La pregunta ahora no es qué más necesitas aprender.',
      'La pregunta es:',
    ], // EJEMPLO
    pregunta: '¿Cuándo das tu primera clase?', // EJEMPLO
    despues: ['No necesitas más información.', 'Necesitas una fecha, un plan y alguien que te acompañe mientras la preparas.'], // EJEMPLO
    remate: 'Tus próximas 8 semanas pueden empezar hoy.', // EJEMPLO
    /** {precio} se reemplaza por el precio configurado en /admin. */
    cta: 'Empezar hoy — {precio}',
    garantia: 'Tienes {dias} días de garantía para entrar, conocer el proceso y decidir desde la experiencia.',
  },
} as const;
