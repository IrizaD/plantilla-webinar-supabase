/**
 * LOS CAMPOS DEL PANEL /admin, declarados.
 *
 * Este archivo es solo datos (sin `server-only`) para que lo puedan leer
 * tanto el sitio como los scripts (`npm run instalar`, `npm run revisar`).
 *
 * Cada campo se guarda en la tabla `configuracion` de Supabase con su `clave`
 * como llave. Aquí se dice cómo se muestra en /admin (`etiqueta`, `ayuda`,
 * `grupo`) y cómo se interpreta (`tipo`).
 */
export interface CampoConfig {
  clave: keyof ConfigWebinar;
  etiqueta: string;
  ayuda?: string;
  tipo:
    | 'texto'
    | 'url'
    | 'hora'
    | 'dia'
    | 'numero'
    | 'zona'
    | 'interruptor'
    | 'modo'
    | 'fecha'
    | 'puerta'
    /** Un WhatsApp: el panel arma el enlace wa.me con lada, número y mensaje. */
    | 'whatsapp';
  grupo:
    | 'Programación'
    | 'La sala'
    | 'Enlaces'
    | 'La oferta'
    | 'Correos'
    | 'Contenido'
    | 'Seguimiento';
}

export interface ConfigWebinar {
  tituloWebinar: string;
  modo: string;
  fechaUnica: string;
  diaSemana: string;
  hora: string;
  zonaHoraria: string;
  duracionMinutos: string;
  activo: string;
  antelacionMinutos: string;
  puerta: string;
  enlaceIngreso: string;
  enlaceGrupoWhatsapp: string;
  enlaceSoporte: string;
  enlaceOferta: string;
  enlaceRepeticion: string;
  enlaceCheckout: string;
  enlaceApartado: string;
  precio: string;
  /** Código de la moneda junto al precio: MXN, USD, EUR, COP… */
  moneda: string;
  minutosOferta: string;
  pixelFacebook: string;
  tokenFacebook: string;
  videoGracias: string;
  correosActivos: string;
  remitente: string;
  responderA: string;
}

/**
 * Los campos del panel, en el orden en que aparecen. Cambiar una `clave`
 * hace que el panel deje de ver lo que ya estaba guardado con la anterior.
 */
export const CAMPOS: readonly CampoConfig[] = [
  {
    clave: 'tituloWebinar',
    etiqueta: 'Título del webinar',
    ayuda: 'Aparece en la barra superior y en el asunto de los correos.',
    tipo: 'texto',
    grupo: 'Contenido',
  },
  {
    clave: 'modo',
    etiqueta: '¿Se repite cada semana?',
    ayuda: 'Elige "una sola fecha" para una edición especial que no se repite.',
    tipo: 'modo',
    grupo: 'Programación',
  },
  {
    clave: 'fechaUnica',
    etiqueta: 'Fecha de la clase',
    ayuda: 'Solo se usa cuando la clase NO se repite.',
    tipo: 'fecha',
    grupo: 'Programación',
  },
  {
    clave: 'diaSemana',
    etiqueta: 'Día de la semana',
    ayuda: 'El día en que se transmite cada semana.',
    tipo: 'dia',
    grupo: 'Programación',
  },
  {
    clave: 'hora',
    etiqueta: 'Hora de inicio',
    ayuda: 'Formato 24 horas, por ejemplo 20:00.',
    tipo: 'hora',
    grupo: 'Programación',
  },
  {
    clave: 'zonaHoraria',
    etiqueta: 'Zona horaria',
    ayuda: 'La hora de arriba se interpreta en esta zona.',
    tipo: 'zona',
    grupo: 'Programación',
  },
  {
    clave: 'duracionMinutos',
    etiqueta: 'Duración en minutos',
    ayuda: 'Mientras dura, la página muestra el botón de entrar en vivo.',
    tipo: 'numero',
    grupo: 'Programación',
  },
  {
    clave: 'activo',
    etiqueta: 'Registro abierto',
    ayuda: 'Apágalo para pausar los registros sin bajar la página.',
    tipo: 'interruptor',
    grupo: 'Programación',
  },
  {
    clave: 'antelacionMinutos',
    etiqueta: 'La sala abre cuántos minutos antes',
    ayuda: 'Antes de eso, la página de ingreso no muestra el formulario.',
    tipo: 'numero',
    grupo: 'La sala',
  },
  {
    clave: 'puerta',
    etiqueta: 'Mando de la puerta',
    ayuda:
      'Déjalo en automático. Ábrela a la fuerza solo si algo falla y la gente no puede entrar.',
    tipo: 'puerta',
    grupo: 'La sala',
  },
  {
    clave: 'enlaceIngreso',
    etiqueta: 'Enlace para entrar al webinar',
    ayuda: 'El Zoom o la sala. Es el botón que aparece a la hora del evento.',
    tipo: 'url',
    grupo: 'Enlaces',
  },
  {
    clave: 'enlaceGrupoWhatsapp',
    etiqueta: 'Grupo de WhatsApp',
    ayuda: 'Se le ofrece al prospecto en la página de gracias.',
    tipo: 'url',
    grupo: 'Enlaces',
  },
  {
    clave: 'enlaceSoporte',
    etiqueta: 'WhatsApp de soporte',
    ayuda: 'A donde te escriben con dudas. Aparece en el pie de tus páginas y en tus correos.',
    tipo: 'whatsapp',
    grupo: 'Enlaces',
  },
  {
    clave: 'enlaceOferta',
    etiqueta: 'Enlace de la oferta',
    ayuda: 'Opcional: si tu oferta vive en otra página. Vacío = se usa /oferta de este sitio (es lo que manda el correo de después de la clase).',
    tipo: 'url',
    grupo: 'Enlaces',
  },
  {
    clave: 'enlaceRepeticion',
    etiqueta: 'Enlace de la repetición',
    ayuda: 'Se manda después de la clase a quien se registró y no entró. Vacío = no se manda ese correo.',
    tipo: 'url',
    grupo: 'Enlaces',
  },
  {
    clave: 'enlaceCheckout',
    etiqueta: 'Enlace de pago',
    ayuda: 'A dónde manda el botón de comprar. Sin esto la página de oferta no vende.',
    tipo: 'url',
    grupo: 'La oferta',
  },
  {
    clave: 'enlaceApartado',
    etiqueta: 'Enlace para apartar el lugar',
    ayuda: 'El pago de $50 que congela el precio. Si lo dejas vacío, ese bloque no aparece.',
    tipo: 'url',
    grupo: 'La oferta',
  },
  {
    clave: 'precio',
    etiqueta: 'Precio',
    ayuda: 'Solo el número, sin comas ni signos. Se muestra como $9,997 USD, con la moneda de abajo.',
    tipo: 'numero',
    grupo: 'La oferta',
  },
  {
    clave: 'moneda',
    etiqueta: 'Moneda',
    ayuda: 'El código de tres letras: MXN, USD, EUR, COP… Sale junto al precio en la página y en tus correos.',
    tipo: 'texto',
    grupo: 'La oferta',
  },
  {
    clave: 'minutosOferta',
    etiqueta: 'Duración del contador de la oferta',
    ayuda: 'En minutos. Arranca cuando la persona abre la página y se guarda en su navegador.',
    tipo: 'numero',
    grupo: 'La oferta',
  },
  {
    clave: 'videoGracias',
    etiqueta: 'Video de bienvenida (página de gracias)',
    ayuda:
      'Sube tu video .mp4 a un bucket público de Supabase Storage, copia su enlace y pégalo aquí (también sirve YouTube o Vimeo). Comprímelo antes: 720p y menos de 50 MB carga rápido en el teléfono. Vacío = no aparece el bloque.',
    tipo: 'url',
    grupo: 'Contenido',
  },
  {
    clave: 'pixelFacebook',
    etiqueta: 'ID del pixel de Meta',
    ayuda: 'Déjalo vacío si no hay tráfico pagado.',
    tipo: 'texto',
    grupo: 'Seguimiento',
  },
  {
    clave: 'tokenFacebook',
    etiqueta: 'Token de la API de conversiones',
    ayuda: 'Sirve para acreditar los registros del lado del servidor. Es secreto: nunca sale a las páginas.',
    tipo: 'texto',
    grupo: 'Seguimiento',
  },
  {
    clave: 'correosActivos',
    etiqueta: 'Mandar correos',
    ayuda:
      'Confirmación al registrarse, recordatorios (un día antes, una hora antes, «ya empezamos») y el correo de después de la clase. Apágalo para pausarlos todos.',
    tipo: 'interruptor',
    grupo: 'Correos',
  },
  {
    clave: 'remitente',
    etiqueta: 'Quién manda los correos',
    ayuda:
      'Nombre y correo de tu dominio verificado en Resend, así: Tu Nombre <hola@tudominio.com>. Para probar sin dominio: Tu Nombre <onboarding@resend.dev> (solo llega a tu propio correo).',
    tipo: 'texto',
    grupo: 'Correos',
  },
  {
    clave: 'responderA',
    etiqueta: 'A dónde llegan las respuestas',
    ayuda: 'Si alguien contesta un correo, le llega a esta dirección. Vacío = al remitente.',
    tipo: 'texto',
    grupo: 'Correos',
  },
] as const;

/** Lo que se usa cuando el campo está vacío en Supabase. */
export const POR_DEFECTO: ConfigWebinar = {
  tituloWebinar: 'Clase en vivo',
  modo: 'recurrente',
  fechaUnica: '',
  diaSemana: '4',
  hora: '20:00',
  zonaHoraria: 'America/Mexico_City',
  duracionMinutos: '90',
  activo: 'si',
  antelacionMinutos: '15',
  puerta: 'auto',
  enlaceIngreso: '',
  enlaceGrupoWhatsapp: '',
  enlaceSoporte: '',
  enlaceOferta: '',
  enlaceRepeticion: '',
  enlaceCheckout: '',
  enlaceApartado: '',
  precio: '9997',
  moneda: 'USD',
  minutosOferta: '30',
  pixelFacebook: '',
  tokenFacebook: '',
  videoGracias: '',
  correosActivos: 'si',
  remitente: '',
  responderA: '',
};
