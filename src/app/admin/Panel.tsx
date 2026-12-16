'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CampoConfig, ConfigWebinar } from '@/lib/config';
import type { Salud } from '@/lib/salud';
import type { NumerosClase } from '@/lib/numeros';
import { ruta } from '@/lib/ruta';
import { LADAS, LADA_POR_DEFECTO } from '@/lib/telefono';
import { MENSAJES_SOPORTE, armarEnlaceWa, leerEnlaceWa } from '@/lib/whatsapp';

interface Props {
  config: ConfigWebinar;
  campos: CampoConfig[];
  /** Campos que traían algo raro escrito a mano y se reinterpretaron. */
  corregidos: Array<{ etiqueta: string; tenia: string }>;
  resumen: {
    frase: string;
    proxima: string;
    enVivo: boolean;
    pasado: boolean;
    /** La misma revisión que responde /api/salud, calculada al abrir el panel. */
    salud: Salud;
  };
  /** Las últimas clases con sus números, o null si Supabase no respondió. */
  numeros: NumerosClase[] | null;
}

/** Texto del banner de salud, o null si todo está en orden. */
function avisoSalud(salud: Salud): { titulo: string; detalle: string } | null {
  const fallas = salud.revisiones.filter((r) => !r.ok);
  if (fallas.length === 0) return null;
  return {
    titulo: fallas.length === 1 ? 'Hay algo que arreglar' : `Hay ${fallas.length} cosas que arreglar`,
    detalle: fallas.map((f) => f.mensaje).join(' '),
  };
}

/** "2026-12-17" → "jue 17 dic 2026" */
function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  if (!a || !m || !d) return iso;
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

const DIAS: ReadonlyArray<[string, string]> = [
  ['1', 'Lunes'],
  ['2', 'Martes'],
  ['3', 'Miércoles'],
  ['4', 'Jueves'],
  ['5', 'Viernes'],
  ['6', 'Sábado'],
  ['0', 'Domingo'],
];

const ZONAS: ReadonlyArray<[string, string]> = [
  ['America/Mexico_City', 'Ciudad de México'],
  ['America/Tijuana', 'Tijuana'],
  ['America/Cancun', 'Cancún'],
  ['America/Bogota', 'Bogotá'],
  ['America/Lima', 'Lima'],
  ['America/Santiago', 'Santiago'],
  ['America/Argentina/Buenos_Aires', 'Buenos Aires'],
  ['America/Los_Angeles', 'Los Ángeles'],
  ['America/New_York', 'Nueva York'],
  ['Europe/Madrid', 'Madrid'],
];

const GRUPOS = [
  'Programación',
  'La sala',
  'Enlaces',
  'La oferta',
  'Correos',
  'Contenido',
  'Seguimiento',
] as const;

type Estado = 'listo' | 'guardando' | 'guardado' | 'error';

export default function Panel({ config, campos, corregidos, resumen, numeros }: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<ConfigWebinar>(config);
  const [estado, setEstado] = useState<Estado>('listo');
  const [mensaje, setMensaje] = useState('');
  const [avisoTrasGuardar, setAvisoTrasGuardar] = useState('');
  const [prueba, setPrueba] = useState<'listo' | 'yendo' | 'hecho' | 'falla'>('listo');
  const [pruebaPara, setPruebaPara] = useState('');
  const [pruebaMensaje, setPruebaMensaje] = useState('');
  const aviso = avisoSalud(resumen.salud);

  /** Manda los correos de ejemplo a una dirección, para ver cómo llegan. */
  async function probarCorreos(): Promise<void> {
    setPrueba('yendo');
    setPruebaMensaje('');
    try {
      const res = await fetch(ruta('/api/admin/prueba-correo'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ para: pruebaPara }),
      });
      const cuerpo = (await res.json()) as { ok?: boolean; mensaje?: string; error?: string };
      if (!res.ok || !cuerpo.ok) {
        setPrueba('falla');
        setPruebaMensaje(cuerpo.error ?? 'No se pudo mandar.');
        return;
      }
      setPrueba('hecho');
      setPruebaMensaje(cuerpo.mensaje ?? 'Enviado.');
    } catch {
      setPrueba('falla');
      setPruebaMensaje('Se cayó la conexión.');
    }
  }

  const sucio = useMemo(
    () => campos.some((c) => valores[c.clave] !== config[c.clave]),
    [valores, config, campos],
  );

  const esRecurrente = valores.modo !== 'fecha';

  /**
   * El día de la semana solo tiene sentido si se repite; la fecha concreta,
   * solo si no. Mostrar los dos a la vez confunde sobre cuál manda.
   */
  function aplica(campo: CampoConfig): boolean {
    if (campo.clave === 'diaSemana') return esRecurrente;
    if (campo.clave === 'fechaUnica') return !esRecurrente;
    return true;
  }

  function cambiar(clave: keyof ConfigWebinar, valor: string): void {
    setValores((v) => ({ ...v, [clave]: valor }));
    setEstado('listo');
  }

  async function guardar(): Promise<void> {
    setEstado('guardando');
    setMensaje('');
    setAvisoTrasGuardar('');

    const cambios: Partial<ConfigWebinar> = {};
    for (const c of campos) {
      if (valores[c.clave] !== config[c.clave]) cambios[c.clave] = valores[c.clave];
    }

    try {
      const res = await fetch(ruta('/api/admin/config'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios),
      });
      const cuerpo = (await res.json()) as {
        ok?: boolean;
        error?: string;
        aviso?: string;
      };

      if (!res.ok || !cuerpo.ok) {
        setEstado('error');
        setMensaje(cuerpo.error ?? 'No se pudo guardar.');
        return;
      }

      setEstado('guardado');
      if (cuerpo.aviso) setAvisoTrasGuardar(cuerpo.aviso);
      router.refresh();
    } catch {
      setEstado('error');
      setMensaje('Se cayó la conexión al guardar.');
    }
  }

  async function salir(): Promise<void> {
    await fetch(ruta('/api/admin/sesion'), { method: 'DELETE' });
    router.refresh();
  }

  return (
    <main className="min-h-dvh bg-fondo px-6 py-12 max-sm:px-4 max-sm:py-8">
      {/* El padding de abajo evita que la barra fija de guardar tape el último campo. */}
      <div className="mx-auto max-w-[820px] pb-32">
        <header className="mb-9 flex items-start justify-between gap-4">
          <div>
            <h1 className="titulo text-[30px] text-crema">Panel de control</h1>
            <p className="mt-1 text-sm text-texto-tenue">
              Lo que cambies aquí se guarda en tu base de Supabase y la página
              lo toma al instante.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <a
              href={ruta('/api/admin/respaldo')}
              title="Descarga un CSV con todas las inscripciones: quién se registró, entró, llegó al pago y compró."
              className="rounded-lg border border-acento/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-acento hover:bg-acento/10"
            >
              Descargar respaldo
            </a>
            <button
              type="button"
              onClick={salir}
              className="rounded-lg border border-acento/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-acento hover:bg-acento/10"
            >
              Salir
            </button>
          </div>
        </header>

        {/* Resumen del estado actual */}
        <div className="mb-9 panel px-6 py-5">
          <div className="mb-1 text-[11.5px] uppercase tracking-[0.22em] text-acento">
            {resumen.enVivo
              ? 'Transmitiendo ahora'
              : resumen.pasado
                ? 'Ya se transmitió'
                : 'Próxima clase'}
          </div>
          <div className="font-display text-[22px] text-crema">
            {resumen.proxima}
          </div>
          <div className="mt-1 text-sm text-texto-tenue">{resumen.frase}</div>
        </div>

        {aviso && (
          <div className="mb-9 rounded-xl border border-error/40 bg-error/10 px-6 py-5">
            <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-error">
              {aviso.titulo}
            </div>
            <p className="text-sm text-texto">{aviso.detalle}</p>

          </div>
        )}

        {corregidos.length > 0 && (
          <div className="mb-9 rounded-xl border border-acento/40 bg-acento/10 px-6 py-5">
            <div className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.22em] text-acento-claro">
              Se corrigieron al vuelo
            </div>
            <p className="mb-3 text-sm text-texto">
              Estos campos venían con algo que no se entendía tal cual (por
              ejemplo, editados a mano en Supabase). La página ya está usando
              el valor de abajo; guarda para dejarlo escrito así.
            </p>
            <ul className="space-y-1 text-sm text-texto-tenue">
              {corregidos.map((c) => (
                <li key={c.etiqueta}>
                  <strong className="text-acento-claro">{c.etiqueta}</strong>: decía{' '}
                  {c.tenia ? `"${c.tenia}"` : '(vacío)'}
                </li>
              ))}
            </ul>
          </div>
        )}

        {numeros && numeros.length > 0 && (
          <section className="mb-9">
            <h2 className="mb-4 text-[11.5px] font-bold uppercase tracking-[0.22em] text-acento-claro">
              Números por clase
            </h2>
            <div className="panel overflow-x-auto px-2 py-2">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-[0.14em] text-texto-tenue">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Clase</th>
                    <th className="px-3 py-2 text-right font-semibold">Registros</th>
                    <th className="px-3 py-2 text-right font-semibold">Entraron</th>
                    <th className="px-3 py-2 text-right font-semibold">Al pago</th>
                    <th className="px-3 py-2 text-right font-semibold">Interesados</th>
                    <th className="px-3 py-2 text-right font-semibold">Compraron</th>
                  </tr>
                </thead>
                <tbody className="text-texto">
                  {numeros.map((n) => (
                    <tr key={n.clase} className="border-t border-acento/15">
                      <td className="px-3 py-2 whitespace-nowrap">{fechaCorta(n.clase)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{n.registrados}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {n.asistieron}
                        {n.registrados > 0 && (
                          <span className="ml-1 text-texto-tenue">
                            ({Math.round((n.asistieron / n.registrados) * 100)}%)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{n.llegaron_al_pago}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{n.interesados}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{n.compraron}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-texto-tenue">
              El detalle de cada persona está en Supabase → Table Editor → inscripciones, o en «Descargar respaldo».
            </p>
          </section>
        )}

        <section className="mb-9">
          <h2 className="mb-4 text-[11.5px] font-bold uppercase tracking-[0.22em] text-acento-claro">
            Probar los correos
          </h2>
          <div className="panel px-6 py-5 max-sm:px-4">
            <p className="mb-3 text-sm text-texto-tenue">
              Te manda los seis correos del embudo con datos de ejemplo, para que veas cómo llegan.
              Usa los valores guardados (guarda antes si cambiaste el remitente).
            </p>
            <div className="flex flex-wrap gap-3">
              <input
                type="email"
                value={pruebaPara}
                onChange={(e) => setPruebaPara(e.target.value)}
                placeholder="tu@correo.com"
                className="min-w-0 flex-1 rounded-lg border border-acento/30 bg-crema/5 px-4 py-2.5 text-base text-crema placeholder:text-texto-tenue/70 focus:border-acento focus:outline-none"
              />
              <button
                type="button"
                onClick={probarCorreos}
                disabled={prueba === 'yendo' || !pruebaPara.includes('@')}
                className="rounded-lg border border-acento/40 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-acento hover:bg-acento/10 disabled:opacity-50"
              >
                {prueba === 'yendo' ? 'Mandando…' : 'Mandarme los correos'}
              </button>
            </div>
            {pruebaMensaje && (
              <p
                role={prueba === 'falla' ? 'alert' : undefined}
                className={`mt-3 text-sm ${prueba === 'falla' ? 'text-error' : 'text-texto'}`}
              >
                {pruebaMensaje}
              </p>
            )}
          </div>
        </section>

        {GRUPOS.map((grupo) => {
          const delGrupo = campos.filter((c) => c.grupo === grupo);
          if (delGrupo.length === 0) return null;

          return (
            <section key={grupo} className="mb-9">
              <h2 className="mb-4 text-[11.5px] font-bold uppercase tracking-[0.22em] text-acento-claro">
                {grupo}
              </h2>
              <div className="space-y-5 panel px-6 py-6 max-sm:px-4">
                {delGrupo.filter(aplica).map((campo) => (
                  <Campo
                    key={campo.clave}
                    campo={campo}
                    valor={valores[campo.clave]}
                    onChange={(v) => cambiar(campo.clave, v)}
                  />
                ))}
              </div>
            </section>
          );
        })}

        <div className="sticky bottom-4 panel/95 px-6 py-4 backdrop-blur max-sm:px-4">
          <button
            type="button"
            onClick={guardar}
            className="boton-acento"
            disabled={!sucio || estado === 'guardando'}
          >
            {estado === 'guardando'
              ? 'Guardando…'
              : sucio
                ? 'Guardar cambios'
                : 'Todo guardado'}
          </button>

          {estado === 'guardado' && !avisoTrasGuardar && (
            <p className="mt-3 text-center text-sm text-acento">
              Guardado.
            </p>
          )}
          {estado === 'guardado' && avisoTrasGuardar && (
            <p role="alert" className="mt-3 text-center text-sm text-error">
              Guardado. {avisoTrasGuardar}
            </p>
          )}
          {estado === 'error' && (
            <p role="alert" className="mt-3 text-center text-sm text-error">
              {mensaje}
            </p>
          )}
        </div>

        <p className="mt-8 text-center text-xs leading-relaxed text-texto-tenue">
          Estos valores son los mismos que usan las páginas, los correos y los
          recordatorios. Si cambias un enlace aquí, cambia en todos lados.
        </p>
      </div>
    </main>
  );
}

function Campo({
  campo,
  valor,
  onChange,
}: {
  campo: CampoConfig;
  valor: string;
  onChange: (v: string) => void;
}) {
  const id = `campo-${campo.clave}`;
  const claseInput =
    'w-full rounded-[7px] border border-acento/30 bg-crema/5 px-4 py-3 text-crema placeholder:text-texto-tenue/60 focus:border-acento focus:outline-none';

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13px] font-semibold text-acento-claro"
      >
        {campo.etiqueta}
      </label>

      {campo.tipo === 'dia' && (
        <select
          id={id}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        >
          {DIAS.map(([v, n]) => (
            <option key={v} value={v} className="bg-superficie">
              {n}
            </option>
          ))}
        </select>
      )}

      {campo.tipo === 'zona' && (
        <select
          id={id}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        >
          {ZONAS.map(([v, n]) => (
            <option key={v} value={v} className="bg-superficie">
              {n}
            </option>
          ))}
        </select>
      )}

      {campo.tipo === 'interruptor' && (
        <select
          id={id}
          value={valor.toLowerCase() === 'no' ? 'no' : 'si'}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        >
          <option value="si" className="bg-superficie">
            Abierto — se aceptan registros
          </option>
          <option value="no" className="bg-superficie">
            Cerrado — el formulario no aparece
          </option>
        </select>
      )}

      {campo.tipo === 'modo' && (
        <select
          id={id}
          value={valor === 'fecha' ? 'fecha' : 'recurrente'}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        >
          <option value="recurrente" className="bg-superficie">
            Sí, cada semana el mismo día
          </option>
          <option value="fecha" className="bg-superficie">
            No, es una sola fecha
          </option>
        </select>
      )}

      {campo.tipo === 'puerta' && (
        <select
          id={id}
          value={['abierta', 'cerrada'].includes(valor) ? valor : 'auto'}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        >
          <option value="auto" className="bg-superficie">
            Automático — abre sola antes de empezar
          </option>
          <option value="abierta" className="bg-superficie">
            Abierta a la fuerza — deja entrar ya
          </option>
          <option value="cerrada" className="bg-superficie">
            Cerrada a la fuerza — no deja entrar a nadie
          </option>
        </select>
      )}

      {campo.tipo === 'fecha' && (
        <input
          id={id}
          type="date"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        />
      )}

      {campo.tipo === 'hora' && (
        <input
          id={id}
          type="time"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        />
      )}

      {campo.tipo === 'numero' && (
        <input
          id={id}
          type="number"
          min={15}
          max={480}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        />
      )}

      {(campo.tipo === 'texto' || campo.tipo === 'url') && (
        <input
          id={id}
          // El token de Meta no se enseña en claro: el panel se comparte en pantalla.
          type={campo.tipo === 'url' ? 'url' : /token/i.test(campo.clave) ? 'password' : 'text'}
          autoComplete={/token/i.test(campo.clave) ? 'off' : undefined}
          value={valor}
          placeholder={campo.tipo === 'url' ? 'https://…' : ''}
          onChange={(e) => onChange(e.target.value)}
          className={claseInput}
        />
      )}

      {campo.tipo === 'whatsapp' && (
        <CampoWhatsapp id={id} valor={valor} onChange={onChange} claseInput={claseInput} />
      )}

      {campo.ayuda && (
        <p className="mt-1.5 text-xs text-texto-tenue">{campo.ayuda}</p>
      )}
    </div>
  );
}

/**
 * Un WhatsApp, sin armar el enlace a mano: lada, número y el mensaje con el
 * que llega escrito el chat. Lo que se guarda sigue siendo el enlace completo
 * (`https://wa.me/…`), que es lo que usan el sitio y los correos.
 */
function CampoWhatsapp({
  id,
  valor,
  onChange,
  claseInput,
}: {
  id: string;
  valor: string;
  onChange: (v: string) => void;
  claseInput: string;
}) {
  const PROPIO = 'propio';
  const NINGUNO = 'ninguno';

  const desde = (url: string) => {
    const partes = url ? leerEnlaceWa(url) : null;
    const indice = partes ? MENSAJES_SOPORTE.indexOf(partes.mensaje) : 0;
    return {
      // Un enlace que no es un número (o uno que no sabemos desarmar) se edita tal cual.
      modo: url && !partes ? ('enlace' as const) : ('armar' as const),
      lada: partes?.lada ?? LADA_POR_DEFECTO,
      numero: partes?.numero ?? '',
      eleccion: !partes ? '0' : partes.mensaje === '' ? NINGUNO : indice >= 0 ? String(indice) : PROPIO,
      propio: partes && indice < 0 ? partes.mensaje : '',
    };
  };

  const [estado, setEstado] = useState(() => desde(valor));
  const ultimoEmitido = useRef(valor);

  // Si el valor cambia desde fuera (re-sincronizar, recargar), se vuelve a leer.
  useEffect(() => {
    if (valor !== ultimoEmitido.current) {
      ultimoEmitido.current = valor;
      setEstado(desde(valor));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  const mensajeDe = (e: typeof estado): string =>
    e.eleccion === NINGUNO ? '' : e.eleccion === PROPIO ? e.propio : (MENSAJES_SOPORTE[Number(e.eleccion)] ?? '');

  const cambiar = (parcial: Partial<typeof estado>) => {
    const nuevo = { ...estado, ...parcial };
    setEstado(nuevo);
    if (nuevo.modo === 'armar') {
      const enlace = armarEnlaceWa(nuevo.lada, nuevo.numero, mensajeDe(nuevo));
      ultimoEmitido.current = enlace;
      onChange(enlace);
    }
  };

  const enlace = estado.modo === 'armar' ? armarEnlaceWa(estado.lada, estado.numero, mensajeDe(estado)) : valor;
  const claseCambio = 'mt-2.5 text-xs font-semibold text-acento-claro underline decoration-dotted underline-offset-4 hover:text-crema';

  if (estado.modo === 'enlace') {
    return (
      <div>
        <input
          id={id}
          type="url"
          value={valor}
          placeholder="https://wa.me/…"
          onChange={(e) => {
            ultimoEmitido.current = e.target.value;
            onChange(e.target.value);
          }}
          className={claseInput}
        />
        <button type="button" className={claseCambio} onClick={() => cambiar({ ...desde(''), modo: 'armar' })}>
          Mejor armarlo con mi número
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,210px)_1fr] gap-2.5 max-sm:grid-cols-1">
        <select
          aria-label="País"
          value={estado.lada}
          onChange={(e) => cambiar({ lada: e.target.value })}
          className={claseInput}
        >
          {LADAS.map(([codigo, bandera, pais]) => (
            <option key={codigo} value={codigo}>
              {bandera} {codigo} · {pais}
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={estado.numero}
          placeholder="Tu número, con lada de ciudad. Ej. 55 1234 5678"
          onChange={(e) => cambiar({ numero: e.target.value })}
          className={claseInput}
        />
      </div>

      <div>
        <label htmlFor={`${id}-mensaje`} className="mb-1.5 block text-xs text-texto-tenue">
          El mensaje con el que llega escrito el chat
        </label>
        <select
          id={`${id}-mensaje`}
          value={estado.eleccion}
          onChange={(e) => cambiar({ eleccion: e.target.value })}
          className={claseInput}
        >
          {MENSAJES_SOPORTE.map((m, i) => (
            <option key={m} value={String(i)}>
              {m}
            </option>
          ))}
          <option value={PROPIO}>Escribir el mío…</option>
          <option value={NINGUNO}>Sin mensaje: que abra el chat vacío</option>
        </select>
      </div>

      {estado.eleccion === PROPIO && (
        <textarea
          aria-label="Tu mensaje"
          rows={2}
          maxLength={300}
          value={estado.propio}
          placeholder="Hola, vi tu clase y quiero…"
          onChange={(e) => cambiar({ propio: e.target.value })}
          className={claseInput}
        />
      )}

      <div className="rounded-[7px] border border-linea bg-fondo/60 px-4 py-3">
        {enlace ? (
          <>
            <p className="mb-2 break-all font-mono text-[12.5px] leading-snug text-texto-tenue">{enlace}</p>
            <a
              href={enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-acento-claro underline decoration-dotted underline-offset-4 hover:text-crema"
            >
              Probar: abrir este chat en WhatsApp ↗
            </a>
          </>
        ) : (
          <p className="text-xs text-texto-tenue">
            Escribe tu número y aquí aparece tu enlace, listo. Sin número, el botón de WhatsApp no sale en tus páginas.
          </p>
        )}
      </div>

      <button type="button" className={claseCambio} onClick={() => setEstado({ ...estado, modo: 'enlace' })}>
        Ya tengo mi enlace: prefiero pegarlo
      </button>
    </div>
  );
}
