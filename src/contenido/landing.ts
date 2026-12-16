/**
 * EL COPY DE LA LANDING (/) Y DE LA PÁGINA DE GRACIAS (/gracias).
 *
 * La página solo acomoda lo que hay aquí. Si una lista queda vacía
 * (carrusel, casos), esa sección no se muestra. Las tres partes llevan un
 * icono: una imagen tuya si la pones, o uno lineal del catálogo si la dejas
 * en ''.
 *
 * Todo lo marcado «EJEMPLO» es el copy de muestra de una clase ficticia
 * («Clientes en Vivo», de «Tu Nombre»): reemplázalo con el tuyo.
 */

export const LANDING = {
  /** La franja de arriba: "Clase online gratuita · jueves 24 de septiembre" */
  franja: 'Clase online gratuita',

  hero: {
    titulo: 'Consigue clientes con una clase en vivo, aunque nunca hayas dado una', // EJEMPLO
    /** Se muestra con las partes en negritas entre ** **. */
    subtitulo:
      'En esta clase gratuita te enseño **cómo armar, llenar y cerrar una clase en vivo** para vender tu servicio, **sin perseguir a nadie por mensaje** ni depender de que un video se haga viral.', // EJEMPLO
  },

  intro: {
    etiqueta: 'Lo que más escucho',
    cita: 'La gente que me conoce me recomienda, pero no sé cómo llegarle a quien todavía no me conoce sin sentir que estoy rogando.', // EJEMPLO
    titulo: 'Tu servicio funciona.',
    tituloAcento: 'Lo que falta es un lugar donde mostrarlo.', // EJEMPLO
    parrafo:
      'Una clase en vivo junta en una hora lo que una llamada de ventas hace con una sola persona: explicas cómo piensas, resuelves dudas reales y al final invitas a quien quiere seguir contigo.', // EJEMPLO
    remate: 'Enseña primero. Vende al final.', // EJEMPLO
  },

  secretos: {
    etiqueta: 'Lo que vas a aprender',
    titulo: 'Las tres partes de una clase que vende', // EJEMPLO
    subtitulo: 'Lo mismo que trabajo con cada cliente, en versión de 90 minutos.', // EJEMPLO
    /**
     * Cada tarjeta lleva un icono arriba. Dos formas de ponerlo:
     *  - `imagen`: una ilustración tuya (PNG/WebP cuadrado con fondo
     *    transparente) en /public/assets. Es la que se ve si está llena.
     *  - `icono`: si `imagen` queda en '', se usa un icono lineal del catálogo
     *    de src/components/Icono.tsx: trayectoria · red · cohete · grafica ·
     *    objetivo · orbita · personas · foco · brujula · calendario · escudo · mensaje
     */
    lista: [
      {
        numero: 'Parte 1',
        titulo: 'El tema: cómo elegir una clase a la que llegue quien sí puede comprarte', // EJEMPLO
        texto: 'La diferencia entre un tema que atrae curiosos y uno que atrae clientes, con ejemplos de varios giros.', // EJEMPLO
        imagen: '' as string, // EJEMPLO
        icono: 'objetivo',
      },
      {
        numero: 'Parte 2',
        titulo: 'La asistencia: registro y recordatorios para que la gente sí llegue', // EJEMPLO
        texto: 'Qué mensajes mandar, cuándo y por qué canal, para que la sala no se quede vacía.', // EJEMPLO
        imagen: '' as string, // EJEMPLO
        icono: 'personas',
      },
      {
        numero: 'Parte 3',
        titulo: 'La invitación: cómo presentar tu oferta al final sin sonar a vendedor', // EJEMPLO
        texto: 'El orden exacto de los últimos 15 minutos y qué hacer con quien dice «lo pienso».', // EJEMPLO
        imagen: '' as string, // EJEMPLO
        icono: 'mensaje',
      },
    ],
  },

  presentador: {
    etiqueta: 'Conoce a',
    /** Viñetas de credibilidad: trayectoria, método, a quién ayudas. */
    puntos: [
      'Acompaña a coaches, consultores y terapeutas a vender sus servicios con clases en vivo.', // EJEMPLO
      'Creó Tu Programa, un acompañamiento de 8 semanas para montar tu primera clase y repetirla cada mes.', // EJEMPLO
      'Da sus propias clases en vivo cada mes: lo que enseña es lo que usa.', // EJEMPLO
      'Enseña con ejemplos de negocios reales, no con fórmulas.', // EJEMPLO
    ],
    descripcionRetrato: 'Retrato del presentador, formato 4:5',
  },

  detalles: {
    titulo: 'Detalles de la clase',
    donde: '100% en línea\ny gratis',
    nota: 'Se transmite una sola vez. No queda grabada para todos.',
    /** Ilustraciones de las tres tarjetas (cuándo, hora, dónde). Vacío = icono lineal. */
    iconos: {
      cuando: '' as string, // EJEMPLO
      hora: '' as string, // EJEMPLO
      donde: '' as string, // EJEMPLO
    },
  },

  metodo: {
    titulo: 'No es teoría.',
    tituloAcento: 'Es lo que uso cada mes en mis propias clases.', // EJEMPLO
    parrafo:
      'Todo lo que vas a ver sale de clases reales, con sus aciertos y sus errores. En la clase te enseño el camino completo, de la idea al cierre.', // EJEMPLO
    /**
     * Fotos del carrusel (formato 3:2). Aquí va PRUEBA de trabajo real: tus
     * sesiones, tu sistema en pantalla, tu clase. No decoración.
     * Vacío = se muestra solo el texto.
     */
    carrusel: [] as ReadonlyArray<{ src: string; alt: string }>,
  },

  paraTi: {
    titulo: 'Esta clase es',
    tituloAcento: 'para ti',
    lista: [
      'Ofreces un servicio (coaching, consultoría, terapia, diseño, asesoría) y la mayoría de tus clientes llega por recomendación.', // EJEMPLO
      'Publicas en redes pero casi nadie te escribe para contratarte.', // EJEMPLO
      'Quieres una forma de vender que se sienta como enseñar, no como insistir.', // EJEMPLO
    ],
    cierre: 'Este espacio es para ti.',
  },

  noParaTi: {
    lista: [
      'Buscas una fórmula para vender sin dar la cara.', // EJEMPLO
      'Quieres que alguien lo haga todo por ti sin entender cómo funciona.', // EJEMPLO
      'No tienes todavía un servicio que ofrecer.', // EJEMPLO
    ],
    cierre: 'Esta clase es para quienes están listos para ponerla en práctica.',
  },

  casos: {
    etiqueta: 'Casos de éxito',
    titulo: 'Ya lo hicieron',
    subtitulo: 'Personas que ya dan su propia clase en vivo.', // EJEMPLO
    /** Vacío = la sección no se muestra. `video` puede ir en ''. Usa solo testimonios reales. */
    lista: [] as ReadonlyArray<{ imagen: string; video: string; cita: string; quien: string }>,
  },

  cierre: {
    titulo: 'Tu próxima clase puede ser la que te traiga clientes.', // EJEMPLO
    parrafo: 'Vender un servicio no es convencer a nadie. Es',
    parrafoAcento: 'mostrar cómo trabajas a quien ya lo está buscando', // EJEMPLO
    cta: 'Quiero apartar mi lugar gratis',
  },
} as const;

export const GRACIAS = {
  etiqueta: 'Tu lugar está apartado',
  /** "{nombre}, ya casi." o "Ya casi." */
  titulo: 'ya casi.',
  grupo: {
    titulo: 'Entra al grupo de WhatsApp',
    texto: 'Ahí te mandamos el enlace de acceso y el recordatorio antes de empezar. Es el canal por el que nos vas a escuchar primero.',
    boton: 'Unirme ahora',
  },
  calendario: {
    texto: 'La gente que lo agenda es la que llega, y la que llega es la que aprovecha.',
  },
  puntualidad: 'Llega puntual: lo que se construye en la primera media hora es lo que sostiene el resto.',
} as const;
