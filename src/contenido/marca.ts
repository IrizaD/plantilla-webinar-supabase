/**
 * LA IDENTIDAD DEL EMBUDO. Es el primer archivo que se edita al adaptar la
 * plantilla: todo lo que dice "quién eres y qué vendes" sale de aquí.
 *
 * Lo que NO va aquí: la fecha, la hora, los enlaces (Zoom, WhatsApp, pago),
 * el precio y el pixel. Eso se edita en /admin y se guarda en Supabase.
 *
 * Los colores y las tipografías tampoco van aquí: viven en
 * src/app/globals.css (bloque @theme) y src/app/layout.tsx.
 *
 * Los valores de ejemplo están marcados con «EJEMPLO» para que
 * `npm run revisar` te avise de lo que sigue sin cambiar.
 */
export const MARCA = {
  /** Quién da la clase. Aparece en la landing, la oferta y el pie. */
  presentador: 'Tu Nombre', // EJEMPLO
  /** Una línea bajo el nombre: qué eres o qué creaste. */
  rol: 'Mentoría de ventas para negocios de servicios', // EJEMPLO

  /** El nombre corto del webinar. Es el "logo" en texto si no cargas imagen. */
  webinar: 'Clientes en Vivo', // EJEMPLO
  /** Lo que se vende en /oferta. */
  producto: 'Tu Programa', // EJEMPLO

  /**
   * Ruta de tu logo en /public/assets (por ejemplo '/assets/logo.png'), o ''
   * para usar el nombre del webinar en texto con la tipografía de títulos.
   */
  logo: '' as string, // EJEMPLO
  /** Foto del presentador en /public/assets (formato 4:5), o '' para mostrar un marcador. */
  retrato: '' as string, // EJEMPLO

  /** Sin barra final. Se usa en metadatos y en el archivo de calendario. */
  sitio: 'https://tu-dominio.com', // EJEMPLO
  /** Identificador corto sin espacios, para el calendario (.ics). */
  slug: 'mi-webinar', // EJEMPLO

  /** Lo que ve Google y lo que se comparte en redes. */
  seo: {
    titulo: 'Consigue clientes con una clase en vivo | Clase gratuita con Tu Nombre', // EJEMPLO
    descripcion:
      'Clase online gratuita para negocios de servicios: cómo elegir el tema, llenar la clase y presentar tu oferta al final sin sonar a vendedor.', // EJEMPLO
    /** es_MX, es_ES, es_CO… */
    locale: 'es_MX',
    /** Color de la barra del navegador en móvil. Usa el mismo valor que `--color-fondo` en globals.css. */
    color: '#f7f7f4',
  },

  /** El aviso legal del pie de página. Ajústalo a tu giro y a tu país. */
  avisoLegal:
    'Aviso legal: este contenido es de carácter formativo y no constituye una garantía de resultados; lo que logre cada persona depende de su negocio y de su trabajo. Este sitio no está afiliado a Facebook™, Instagram™ ni Meta Platforms™. El manejo de tus datos personales será conforme a la ley, no se compartirán con otras empresas y podrán utilizarse para enviarte información sobre eventos y promociones.',
} as const;
