/**
 * Los números de cada clase para el panel: cuántos se registraron, entraron,
 * llegaron al pago, dejaron sus datos y compraron. Salen de la vista
 * `resumen_por_clase` (supabase/esquema.sql).
 */
import 'server-only';
import { seleccionar } from './supabase';

export interface NumerosClase {
  clase: string;
  registrados: number;
  asistieron: number;
  llegaron_al_pago: number;
  interesados: number;
  compraron: number;
  vendido: number;
}

/** Las últimas clases, la más reciente primero. null si Supabase no respondió. */
export async function numerosPorClase(cuantas = 6): Promise<NumerosClase[] | null> {
  try {
    const filas = await seleccionar<NumerosClase>('resumen_por_clase', `select=*&limit=${cuantas}`);
    return filas.map((f) => ({
      ...f,
      registrados: Number(f.registrados),
      asistieron: Number(f.asistieron),
      llegaron_al_pago: Number(f.llegaron_al_pago),
      interesados: Number(f.interesados),
      compraron: Number(f.compraron),
      vendido: Number(f.vendido),
    }));
  } catch (error) {
    console.error('No se pudieron leer los números:', error);
    return null;
  }
}
