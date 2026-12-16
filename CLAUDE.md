@AGENTS.md

# Plantilla de embudo de webinar · Supabase

Sitio de un webinar en vivo. **Supabase es la base de datos** (contactos,
inscripciones, configuración, envíos) y **Resend manda los correos**. Next.js
hace las páginas y la captura. Los recordatorios los dispara **pg_cron de
Supabase** cada 5 minutos contra `/api/cron/recordatorios`. No hay CRM.

Lee `README.md` para el funcionamiento completo y `docs/GUIA.html` para el
manual de trabajo paso a paso. Esto es lo mínimo para ayudar bien.

## Instalación guiada

**Si `.env.local` no existe, o la persona dice que quiere instalar, montar o
empezar su embudo, ofrécele la instalación guiada antes de cualquier otra
cosa** («¿Te llevo paso a paso? Son 9 pasos y yo hago lo técnico»). El guion
está en `INSTALAR.md` (también se arranca con `/instalar`): empieza con
`npm run estado`, que dice qué pasos ya están y cuál sigue, y avanza un paso a
la vez esperando su confirmación. Si retoma otro día, `npm run estado` otra
vez y sigue desde ahí.

**El dueño trabaja contigo, no con menús.** El manual le da un prompt por
módulo y tú corres los comandos: crear la copia, `npm run diagnostico`,
`npm run instalar`, `npm run probar:embudo`, `vercel link`, `npm run subir-env`,
`vercel --prod`, `npm run recordatorios -- https://dominio`, `vercel git connect`.
Cuando te pegue una llave o una contraseña en el chat, **escríbela en
`.env.local` editando el archivo** y corre el comando sin argumentos: npm
imprime la línea de comandos completa, así que un secreto pasado como argumento
acaba en pantalla y en el historial. No la repitas al responder. Lo que no
puedes hacer por él (crear el proyecto de Supabase, copiar sus llaves, la
cuenta de Resend y los registros DNS del dominio, tokens de Meta o Mercado
Pago) díselo con los pasos exactos.

## Dónde vive cada cosa

| Quieres cambiar… | Dónde |
|---|---|
| Quién eres, qué vendes, logo, SEO, aviso legal | `src/contenido/marca.ts` |
| Copy de la landing y de gracias | `src/contenido/landing.ts` |
| Copy de la oferta | `src/contenido/oferta.ts`: el programa va por módulos (`programa.modulos`: cuando, fase, nombre, frase, promesa, detalle, teLlevas, imagen, valor). Imagen `''` = marcador; valor `0` o lista vacía = no sale |
| Texto de los correos | `src/contenido/correos.ts` (asunto, vista previa y bloques: párrafo, botón, lista). Variables en `DatosCorreo` |
| Cuándo sale cada correo | `src/lib/reglas-correos.ts` (ventanas; cubiertas por `npm run probar:correos`) |
| Colores | `src/app/globals.css` (variables del bloque `@theme`) |
| Tipografías | `src/app/layout.tsx` |
| Fecha, hora, zona, enlaces, precio, moneda, pixel, remitente | **NO en código**: `/admin` → tabla `configuracion` de Supabase |
| Qué campos tiene el panel | `src/lib/campos.ts` |
| Tablas, funciones y permisos | `supabase/esquema.sql` (idempotente; `npm run instalar` lo aplica) |
| Mensajes sugeridos del WhatsApp de soporte | `MENSAJES_SOPORTE` en `src/lib/whatsapp.ts` |
| Puerta de la sala (cuándo abre) | `src/lib/puerta.ts` |
| Cálculo de la próxima fecha | `src/lib/schedule.ts` |

## Reglas del proyecto

- **Nada de configuración en código.** Si el dueño quiere cambiar fecha, enlace,
  precio o pixel, se hace en `/admin`, no editando archivos. Si te piden
  "cambia la fecha a…", di que va en el panel.
- **La leyenda de "oferta ficticia" se quita al empezar a personalizar.**
  `OFERTA.aviso` en `src/contenido/oferta.ts` pinta una franja que dice que la
  oferta es de demostración. En cuanto el dueño te pida cambiar cualquier texto
  de la oferta, deja `aviso: ''` en ese mismo cambio y díselo.
- **El copy va en `src/contenido/`**, nunca inline en las páginas. Al cambiar un
  texto de ejemplo, borra su marca `// EJEMPLO` (`npm run revisar` las lista).
- **La llave secreta de Supabase solo vive en el servidor.** `SUPABASE_SECRET_KEY`
  sin prefijo `NEXT_PUBLIC_`, usada solo desde `src/lib/supabase.ts` (que es
  `server-only`). Nunca crees un cliente de Supabase en un componente de
  navegador ni agregues políticas RLS que abran tablas a `anon`: el diseño es
  RLS activado **sin políticas**, y todo pasa por las API routes.
- **Los cambios de base van en `supabase/esquema.sql`** y tienen que poder
  correrse otra vez sin romper nada (`create … if not exists`, `create or
  replace`, `on conflict`). Nunca `drop table` ni borrar columnas con datos.
- **Las escrituras pasan por las funciones de la base** cuando hay más de una
  tabla en juego: `registrar_actividad` (registro, ingreso, interesado, oferta = llegó al pago),
  `registrar_pago` (idempotente por referencia), `reservar_envio` (apartar un
  correo antes de mandarlo), `mover_clase` (cambio de horario). La etapa del
  contacto solo avanza.
- **Los correos mandan el enlace de la puerta** (`/ingreso`), nunca el Zoom
  directo: entrar por ahí es lo que pasa lista y decide qué correo llega
  después. Al reescribir `correos.ts`, conserva los botones a `enlacePuerta`.
- **Un correo nunca se manda dos veces**: todo envío pasa por `reservar_envio`.
  Si agregas un tipo de correo, súmalo a `TipoEnvio`, a sus reglas y a sus
  pruebas.
- **La puerta se equivoca abriendo.** Cualquier cambio en `src/lib/puerta.ts`
  debe pasar `npm run probar:puerta`.
- **Meta:** solo el registro manda `Lead`. La puerta manda `Asistio`
  (evento propio); el pago manda `Purchase` desde el webhook. No agregues
  eventos `Lead` en otros formularios: infla el conteo.
- **No uses `any`.** Escrituras solo desde API routes (`src/app/api/*`), no
  server actions.
- Antes de proponer un deploy: `npm run verificar` (tipos + 6 suites).
- Para publicar, la vía es `vercel` (CLI) y `vercel git connect`. Después de
  publicar por primera vez o de cambiar de dominio: `npm run recordatorios --
  https://dominio`.
- Resend en plan gratis manda 100 correos al día. Si el dueño va a lanzar con
  pauta, avísale que pase al plan Pro antes: si se acaba la cuota, los
  recordatorios fallan (se reintentan hasta 3 veces y luego se rinden).

## Comandos

```bash
npm run estado          # en qué paso va la instalación y qué sigue (INSTALAR.md)
npm run diagnostico     # ¿Node, git, claude, gh, vercel, .env.local, vercel link?
npm run instalar        # secretos, tablas en Supabase y revisión de llaves
                        #   (lee SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_DB_URL,
                        #   ADMIN_PASSWORD y RESEND_API_KEY de .env.local) · --revisar
npm run revisar         # lista el copy de ejemplo que sigue sin cambiar
npm run dev             # http://localhost:3000  ·  panel en /admin
npm run probar:embudo   # registro de prueba de punta a punta, comprobado en Supabase
                        #   [url] · --puerta · --email tu@correo · --limpiar
npm run verificar       # tipos + pruebas (lo mismo que corre GitHub Actions)
npm run subir-env       # copia .env.local a Vercel (menos SUPABASE_DB_URL)
vercel --prod           # publica  ·  `vercel git connect` para que cada push publique
npm run recordatorios -- https://dominio   # programa pg_cron cada 5 min · --quitar
npm run capturas        # regenera las capturas del manual (docs/assets/capturas)
```

## Cómo llega un prospecto

`/` (registro) → `POST /api/registro` → `registrar_actividad('registro')`:
contacto + inscripción a la clase vigente → correo de confirmación (Resend) y
`Lead` a Meta → `/gracias` → recordatorios por pg_cron (un día antes, una hora
antes, sala abierta) → `/ingreso` abre 15 min antes → `registrar_actividad('ingreso')`,
etapa **asistió** → `/oferta` → botón de pago → `registrar_actividad('oferta')`,
etapa **potencial** → webhook de Mercado Pago → `registrar_pago`, etapa
**ganado**. Una hora después de la clase: oferta a quien entró, repetición a
quien no, nada a quien pagó.
