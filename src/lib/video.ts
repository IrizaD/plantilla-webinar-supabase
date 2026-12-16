/**
 * Qué hacer con la URL del video de bienvenida.
 *
 * El camino recomendado es subir el video a **Supabase Storage** (un bucket
 * público, ver README) y pegar su enlace: es un archivo .mp4, y un archivo se
 * muestra con el reproductor del navegador (`<video>`), que no puede ejecutar
 * nada ni mostrar otra página.
 *
 * YouTube y Vimeo se aceptan como alternativa y van en un iframe aislado.
 * Cualquier otra URL NO se incrusta: antes se intentaba como iframe, y eso
 * dejaba poner una página ajena dentro de la de gracias, bajo tu dominio.
 */
export type Video = { tipo: 'archivo' | 'iframe'; src: string };

const EXTENSION_VIDEO = /\.(mp4|webm|mov|m4v)$/i;

export function interpretarVideo(url: string): Video | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;

  const host = u.hostname.toLowerCase().replace(/^www\./, '');

  // 1. Un archivo de video (.mp4, .webm, .mov) alojado por https: Supabase
  // Storage o cualquier otro.
  if (EXTENSION_VIDEO.test(u.pathname)) {
    return { tipo: 'archivo', src: u.toString() };
  }

  // 2. YouTube y Vimeo, siempre reescritos a su reproductor oficial.
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const id = u.searchParams.get('v') ?? u.pathname.match(/\/(?:embed|shorts)\/([\w-]+)/)?.[1];
    return id && /^[\w-]{6,20}$/.test(id)
      ? { tipo: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1);
    return /^[\w-]{6,20}$/.test(id)
      ? { tipo: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = u.pathname.split('/').filter(Boolean).pop() ?? '';
    return /^\d{5,12}$/.test(id)
      ? { tipo: 'iframe', src: `https://player.vimeo.com/video/${id}` }
      : null;
  }

  // 3. Lo demás no se incrusta.
  return null;
}
