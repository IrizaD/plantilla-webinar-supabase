/**
 * Leer y escribir .env.local desde los scripts, sin librerías.
 *
 * Los secretos se escriben en el archivo, nunca se pasan como argumento de un
 * comando: npm imprime la línea de comandos completa y acabarían en pantalla.
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

export const ARCHIVO = '.env.local';

/**
 * Las variables de .env.local (y las del entorno, que mandan).
 * @returns {Record<string, string>}
 */
export function leerEnv() {
  /** @type {Record<string, string>} */
  const env = {};
  if (existsSync(ARCHIVO)) {
    for (const linea of readFileSync(ARCHIVO, 'utf8').split('\n')) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    }
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (/^[A-Z0-9_]+$/.test(k) && v) env[k] = v;
  }
  return env;
}

/** Crea .env.local a partir de .env.example si no existe. */
export function asegurarEnv() {
  if (!existsSync(ARCHIVO) && existsSync('.env.example')) copyFileSync('.env.example', ARCHIVO);
}

/**
 * Escribe (o reemplaza) una variable en .env.local.
 * @param {string} clave
 * @param {string} valor
 */
export function escribirEnv(clave, valor) {
  asegurarEnv();
  let texto = existsSync(ARCHIVO) ? readFileSync(ARCHIVO, 'utf8') : '';
  const linea = `${clave}=${valor}`;
  const re = new RegExp(`^\\s*${clave}\\s*=.*$`, 'm');
  texto = re.test(texto) ? texto.replace(re, linea) : `${texto.replace(/\n?$/, '\n')}${linea}\n`;
  writeFileSync(ARCHIVO, texto);
}
