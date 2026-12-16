# Plantilla de embudo de webinar · Next.js + Supabase

Un embudo completo de webinar en vivo: registro, página de gracias, puerta de
la sala, oferta, correos automáticos y panel de control. **Supabase es la base
de datos** y **Resend manda los correos**. Lo copias, conectas tu Supabase y tu
Resend, y lo adaptas con tu copy, con Claude Code haciendo el trabajo técnico.

- **Instalación guiada:** abre esta carpeta en VS Code con Claude Code y escribe
  **`/instalar`**. Claude te lleva paso a paso ([`INSTALAR.md`](INSTALAR.md)),
  hace lo técnico y revisa cada paso antes de seguir. Si lo dejas a la mitad,
  `/instalar` otra vez retoma donde ibas.
- **Manual con capturas:** [`docs/GUIA.html`](docs/GUIA.html) (ábrelo en el navegador)
- **Para Claude Code:** [`CLAUDE.md`](CLAUDE.md) explica el proyecto para que te ayude a adaptarlo

---

## En una frase

El sitio hace las páginas, guarda a cada persona en **tu Supabase** y le manda
sus correos con **Resend**; cada 5 minutos **Supabase** le pide al sitio que
mande los recordatorios que toquen.

```
                     ┌───────────────────────────┐
   visitante ──────► │  el sitio (Next.js)       │
                     │  / /gracias /ingreso      │
                     │  /oferta  /admin          │
                     └──┬──────────────┬─────────┘
                        │ guarda y lee │ manda correos
                        ▼              ▼
             ┌────────────────────┐  ┌──────────┐
             │  Supabase          │  │  Resend  │
             │  contactos         │  └──────────┘
             │  inscripciones     │
             │  configuración     │
             │  envíos            │
             │                    │
             │  pg_cron ─ cada 5 min ──► /api/cron/recordatorios
             └────────────────────┘
```

Lo que necesitas (todo tiene plan gratis para empezar):

| Servicio | Para qué | Costo |
|---|---|---|
| GitHub | Guardar tu copia del código | Gratis |
| Vercel | Publicar el sitio | Gratis (Hobby) |
| Supabase | La base de datos y el reloj de los recordatorios | Gratis (se pausa tras 7 días sin uso: los recordatorios lo mantienen despierto) |
| Resend | Mandar los correos | Gratis hasta 100 al día y 3,000 al mes. Con una lista real pasa al plan Pro (20 USD/mes) |
| Claude Code | Hacer el trabajo técnico contigo | Tu suscripción de Claude |

---

## Empezar a mano (resumen; `/instalar` lo hace contigo)

```bash
# 1. Tu copia: en GitHub, botón "Use this template" (o pídeselo a Claude Code)
gh repo create mi-webinar --template IrizaD/plantilla-webinar-supabase --private --clone
cd mi-webinar && npm install

# 2. Tu Supabase y tu Resend: llena .env.local y deja que el instalador haga el resto
npm run instalar        # crea .env.local, genera secretos, crea las tablas, revisa las llaves

# 3. Arranca y configura desde el panel
npm run dev             # http://localhost:3000/admin

# 4. Pon tu copy en src/contenido/{marca,landing,oferta,correos}.ts
npm run revisar         # lista lo que sigue siendo de ejemplo

# 5. Publica y programa los recordatorios
npx vercel link && npm run subir-env && npx vercel --prod
npm run recordatorios -- https://tu-dominio.com
```

---

## Las páginas

| Ruta | Qué hace | Caché |
|---|---|---|
| `/` | Registro al webinar | 60 s |
| `/gracias` | Confirmación, grupo de WhatsApp y calendario | 60 s |
| `/ingreso` | **La puerta de la sala.** Abre sola poco antes de empezar | ninguna |
| `/oferta` | La oferta del programa | 60 s |
| `/admin` | Panel de configuración y números, con contraseña | ninguna |

Rutas de API: `/api/registro`, `/api/calendario.ics`, `/api/salud` (pública,
diagnóstico), `/api/cron/recordatorios` (con `CRON_SECRET`),
`/api/pago/mercadopago` (webhook de pago) y `/api/admin/*` (con sesión).

---

## Qué se edita dónde

| Quieres cambiar… | Dónde |
|---|---|
| Quién eres, qué vendes, logo, SEO, aviso legal | `src/contenido/marca.ts` |
| Copy de la landing y de gracias | `src/contenido/landing.ts` |
| Copy de la oferta | `src/contenido/oferta.ts` |
| **Texto de los correos** | `src/contenido/correos.ts` |
| Colores | `src/app/globals.css` (variables del bloque `@theme`) |
| Tipografías | `src/app/layout.tsx` |
| Fecha, hora, zona, enlaces, precio, pixel, remitente de los correos | **`/admin`** (viven en Supabase, no en código) |

Las imágenes van en `public/assets/` y se referencian desde los archivos de
contenido. Si una ruta queda en `''`, el sitio muestra un marcador con la
descripción de lo que falta: la plantilla se ve terminada desde el primer día.

### Comprobaciones

```bash
npm run verificar        # tipos + 6 suites de pruebas (lo mismo que corre GitHub en cada push)
npm run probar:horario   # cálculo de la fecha
npm run probar:parseo    # lectura tolerante de la configuración
npm run probar:puerta    # la puerta de la sala
npm run probar:correos   # qué correo le toca a quién y cuándo
npm run probar:red       # timeout y reintento hacia los servicios (~17 s)
npm run probar:intentos  # freno de fuerza bruta del login
npm run probar:movil     # que ninguna página se desborde a lo ancho
npm run probar:embudo    # un registro de prueba de punta a punta, comprobado en Supabase
                         #   -- --puerta prueba también /ingreso · --email tu@correo
                         #   · --limpiar borra el contacto al final
npm run estado           # en qué paso va la instalación y qué sigue
npm run diagnostico      # Node, git, claude, gh, vercel, .env.local, vercel link
```

---

## La base de datos

Todo vive en tu proyecto de Supabase, en cinco tablas que crea
`supabase/esquema.sql` (lo aplica `npm run instalar`, o se pega en el SQL
Editor). Se puede correr las veces que quieras: no borra datos.

| Tabla | Una fila por… | Qué guarda |
|---|---|---|
| `configuracion` | campo del panel | fecha, hora, enlaces, precio, remitente… |
| `contactos` | persona (por correo) | nombre, WhatsApp, **etapa** (registro → asistió → potencial → ganado, solo avanza), fuente y UTM de su primera visita, país/estado/ciudad por IP |
| `inscripciones` | persona **por clase** | cuándo se registró, entró a la sala, dejó sus datos, llegó al pago y pagó (con monto) |
| `envios` | correo mandado | qué correo, a qué inscripción, si salió o falló |
| `actividad` | cada formulario enviado | el historial crudo, como las etiquetas de un CRM |

Más la vista `resumen_por_clase` (registros, asistencia, ventas por clase: es
la tabla de números del panel) y `latidos` (cuándo corrieron los recordatorios).

**Seguridad.** Todas las tablas tienen RLS activado **sin políticas**: con la
llave publicable (la del navegador) no se puede leer ni escribir nada. Solo el
servidor del sitio entra, con la llave secreta (`SUPABASE_SECRET_KEY`), que
vive en `.env.local` y en Vercel y nunca llega al navegador. Las funciones de la
base (`registrar_actividad`, `registrar_pago`, `reservar_envio`,
`mover_clase`) tampoco se pueden llamar desde fuera.

**Para mirar los datos:** Supabase → Table Editor → `inscripciones` (o
`resumen_por_clase`). O en el panel, «Descargar respaldo» baja un CSV con todo.

---

## La configuración

Lo que se edita en `/admin` se guarda en la tabla `configuracion`. Las páginas
la leen con caché de 5 minutos y el panel la invalida al guardar, así que un
cambio se ve al instante.

**Si Supabase no responde,** Next sigue sirviendo la última lectura buena que
tenga en caché. Solo si nunca hubo una se anuncian los valores por defecto, y
la puerta de la sala lo trata aparte: se abre.

La lectura es tolerante (`src/lib/parseo.ts`): si alguien escribe a mano en la
tabla «jueves» o «8 pm», se entiende igual, y el panel avisa que lo corrigió.

---

## La fecha del webinar

Dos modos, elegidos en el panel:

- **Recurrente:** se repite cada semana en un día fijo. La próxima fecha **se
  calcula** en cada carga (día + hora + zona horaria): sin cron. Durante la
  clase sale el botón de entrar; al terminar, todo se recorre solo a la semana
  siguiente.
- **Fecha única:** una sola transmisión. Cuando pasa, el registro se cierra.

La página siempre habla de una fecha concreta («jueves 17 de diciembre»),
nunca de «todos los jueves». `src/lib/schedule.ts`, con pruebas que cubren el
horario de verano y los días borde.

Cada inscripción guarda el inicio y el fin exactos de **su** clase: los
recordatorios salen a esa hora aunque la clase recurrente ya se haya
recorrido. **Si cambias la fecha o la hora en el panel,** quienes ya estaban
inscritos a la próxima clase pasan a la nueva (el panel te dice cuántos).

---

## Los correos

Cinco momentos, todos automáticos. El texto está en `src/contenido/correos.ts`.

| Correo | Cuándo sale | A quién |
|---|---|---|
| Confirmación | Al registrarse | Quien se registra (no se repite si llena el formulario otra vez) |
| Un día antes | 24 h antes | Quien se registró con más de 20 h de anticipación |
| Una hora antes | 60 min antes | Quien se registró con más de una hora de anticipación |
| La sala está abierta | Cuando abre la sala (la antelación del panel) | Quien todavía no entra |
| Después de la clase | 1 h después de terminar | Quien entró: la **oferta**. Quien no entró: la **repetición** (solo si hay enlace de repetición). Quien ya pagó: nada |

Cómo funciona:

- **La confirmación** sale en cuanto alguien se registra.
- **Lo demás** lo dispara **Supabase cada 5 minutos** (pg_cron + pg_net) contra
  `/api/cron/recordatorios`. Se programa una vez con `npm run recordatorios --
  https://tu-dominio.com`. No usa el cron de Vercel porque en el plan gratis
  solo corre una vez al día.
- **Cada correo tiene una ventana.** Si el reloj se atrasa (un despliegue,
  Supabase dormido), el correo sale en cuanto vuelva, mientras siga en su
  ventana; fuera de ella ya no sale. Reglas en `src/lib/reglas-correos.ts`,
  con pruebas en sus bordes (`npm run probar:correos`).
- **Nadie recibe dos veces el mismo correo:** cada envío se aparta antes en la
  tabla `envios` (una fila única por inscripción y tipo). Un correo que falla
  se reintenta hasta 3 veces.
- **Los enlaces de entrada van a `/ingreso`, nunca al Zoom directo:** entrar
  por ahí es lo que pasa lista, y de eso depende qué correo le llega después.
- **El remitente** (`Tu Nombre <hola@tudominio.com>`) se pone en el panel →
  Correos. Tiene que ser de un dominio verificado en Resend. Para probar sin
  dominio, `onboarding@resend.dev` solo llega a tu propio correo.
- En el panel, **«Probar los correos»** te manda los seis con datos de ejemplo.
- Apagar «Mandar correos» en el panel los pausa todos.

---

## La puerta de la sala (`/ingreso`)

Es la pieza más delicada: **si se queda cerrada cuando no debe, nadie entra al
webinar.** Por eso todo aquí está sesgado a dejar entrar.

| Regla | Por qué |
|---|---|
| La página **nunca se cachea** | Un HTML guardado podría decir "todavía no abre" cuando ya abrió |
| El navegador la reevalúa **cada segundo** | Abre a la hora exacta sin que nadie recargue |
| Cierra **al terminar la clase**, no al empezar | Quien llega tarde sigue entrando |
| Si no se puede leer la configuración, **se abre** | Que alguien entre antes es menor; que la sala se quede fuera, no |
| Si la base no acepta la asistencia, **se deja pasar igual** | Queda en el log como `[asistencia-sin-guardar]` |
| `ENLACE_SALA_RESPALDO` | El Zoom vive en Supabase; si Supabase cae a esa hora, no habría llave |
| Mando manual en el panel | Para cuando algo se salga de lo previsto |

La antelación son 15 minutos por defecto, configurable. La API vuelve a
comprobar la puerta antes de devolver el enlace, así que no se puede sacar antes
de tiempo (409). Lógica aislada en `src/lib/puerta.ts`.

**Esta es la única página donde guardar es best-effort.** En `/` y en el
formulario de interesados, si la escritura falla, el envío falla y la persona
lo ve.

---

## El panel (`/admin`)

Protegido con contraseña (`ADMIN_PASSWORD`), verificada en el servidor. Tiene:

- **El estado:** próxima clase y un banner si algo está roto (la misma revisión
  que responde `/api/salud`: base, correos, recordatorios, clase y enlaces).
- **Números por clase:** registros, cuántos entraron (y qué porcentaje),
  llegaron al pago, interesados y compraron.
- **Probar los correos.**
- **Los campos:** programación, sala, enlaces, oferta, correos, contenido y
  seguimiento (pixel y token de Meta).
- **Descargar respaldo:** un CSV con todas las inscripciones.

---

## La oferta (`/oferta`)

Presenta el programa **módulo por módulo**. Todo el copy sale de
`src/contenido/oferta.ts`; el precio, la **moneda** (MXN, USD, EUR, COP…) y el
enlace de pago, del panel.

| Sección | De dónde sale |
|---|---|
| Hero, problema, para quién, acompañamiento en vivo, garantía, cierre | `OFERTA.*` |
| El programa | `OFERTA.programa.modulos`: por módulo `cuando`, `fase`, `nombre`, `frase`, `promesa`, `detalle`, `teLlevas[]`, `imagen` y `valor` |
| Bonos | `OFERTA.bonos.lista`: vacía = la sección no aparece |
| Inversión | escalera de precio: `valorTotal` y `precioRegular` tachados (0 = no salen) y el precio del panel |

Quien ya se registró o entró a la sala (cookie de 30 días) va directo al pago y
queda marcado como «llegó al pago»; quien no, llena antes nombre, correo y
WhatsApp. Sin enlace de pago el botón avisa que falta.

**La leyenda de «oferta ficticia»** (`OFERTA.aviso`) se queda hasta que pongas
tu oferta real: déjala en `''` en cuanto la personalices.

---

## Cómo entra un prospecto

1. Llena el formulario en `/`. El sitio valida (correo, WhatsApp con lada, un
   campo trampa para bots y un tope por IP) y llama a `registrar_actividad`:
   crea o actualiza el contacto, lo inscribe a la clase vigente y deja el
   historial, todo en una sola operación.
2. Si es un registro **nuevo** a esa clase, sale la confirmación.
3. Se manda el evento `Lead` a Meta por la API de Conversiones (si hay pixel y
   token en el panel), con el mismo `event_id` que el pixel del navegador para
   que Meta no lo cuente doble.
4. Va a `/gracias`: grupo de WhatsApp, calendario y video de bienvenida.
5. Los recordatorios hacen el resto. En `/ingreso` pasa lista (etapa
   «asistió», evento `Asistio` a Meta) y entra al Zoom.

---

## Variables de entorno

| Variable | Obligatoria | Qué es |
|---|---|---|
| `SUPABASE_URL` | sí | La URL de tu proyecto (`https://xxxx.supabase.co`) |
| `SUPABASE_SECRET_KEY` | sí | La llave secreta (`sb_secret_…`). También acepta la `service_role` vieja |
| `ADMIN_PASSWORD` | sí | Contraseña del panel |
| `ADMIN_SESSION_SECRET` | sí | Firma la sesión del panel. La genera `npm run instalar` |
| `CRON_SECRET` | para correos | Solo quien lo tenga puede disparar los recordatorios. Lo genera `npm run instalar` |
| `RESEND_API_KEY` | para correos | Llave de Resend |
| `SUPABASE_DB_URL` | solo local | Cadena de conexión «Session pooler». La usan `instalar` y `recordatorios`; **no se sube a Vercel** |
| `SITIO_URL` | solo local | Tu dirección publicada. La escribe `npm run recordatorios` y la usa `npm run estado`; **no se sube a Vercel** (allá manda el dominio de producción) |
| `LADA_POR_DEFECTO` | no | Lada para teléfonos sin `+` (52 México) |
| `ENLACE_SALA_RESPALDO` | no | Zoom de último recurso |
| `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` | no | Webhook de Mercado Pago (abajo) |
| `BASE_PATH` | no | Para servir el sitio bajo una ruta (`/clase`) en vez de la raíz |

---

## Estructura

```
src/
  contenido/
    marca.ts                quién eres, qué vendes, logo, SEO, aviso legal
    landing.ts              copy de / y de /gracias
    oferta.ts               copy de /oferta
    correos.ts              el texto de los cinco correos
  app/
    page.tsx                landing de registro
    gracias/                confirmación
    ingreso/                la puerta de la sala
    oferta/                 la oferta
    admin/                  panel (Login + Panel)
    api/registro/           alta de prospectos (+ confirmación)
    api/cron/recordatorios/ una vuelta de recordatorios (la llama Supabase)
    api/calendario.ics/     el evento para descargar
    api/salud/              diagnóstico público (200 / 503)
    api/pago/mercadopago/   webhook de pago
    api/admin/              sesión, guardado, respaldo, correo de prueba
  components/               contador, formularios, carrusel, puerta, pixel, marca
  lib/
    supabase.ts             cliente de Supabase (REST, solo servidor)
    campos.ts               los campos del panel, declarados
    config.ts               leer, guardar e interpretar la configuración
    correo.ts               HTML de los correos y envío con Resend
    reglas-correos.ts       qué correo toca y cuándo (lógica pura, con pruebas)
    recordatorios.ts        aparta, arma y manda los correos
    schedule.ts             cálculo de la fecha
    puerta.ts               cuándo se puede entrar a la sala
    formularios.ts          los cuatro formularios del embudo
    parseo.ts               lectura tolerante de la configuración
    salud.ts                la revisión que usan /api/salud y el panel
    numeros.ts              los números por clase del panel
    red.ts                  timeout y reintento hacia los servicios
    sitio.ts                el dominio, para los enlaces de los correos
    intentos.ts             freno de fuerza bruta del login
    auth.ts                 sesión del panel
    capi.ts                 API de Conversiones de Meta
supabase/
  esquema.sql               tablas, funciones y seguridad (npm run instalar)
scripts/
  instalar.ts               secretos, esquema y revisión de llaves (npm run instalar)
  estado.ts                 en qué paso va la instalación guiada (npm run estado)
  recordatorios.ts          programa el reloj de Supabase (npm run recordatorios)
  diagnostico.mjs           ¿está todo instalado? (npm run diagnostico)
  subir-env.mjs             .env.local → Vercel (npm run subir-env)
  revisar-plantilla.ts      lista el copy de ejemplo (npm run revisar)
  probar-embudo.mjs         registro de prueba comprobado en Supabase (npm run probar:embudo)
  probar-*.ts               las suites de pruebas
  publicar-manual.mjs       genera /manual-embudo desde docs/GUIA.html (si PUBLICAR_MANUAL=1)
  capturas-manual.mjs       capturas reales de las páginas para el manual (npm run capturas)
docs/
  GUIA.html                 el manual paso a paso
INSTALAR.md                 el guion de la instalación guiada (/instalar)
.claude/commands/instalar.md  el comando /instalar
```

---

## Operación y robustez

### Salud y monitor externo

`GET /api/salud` responde 200 si todo está bien y 503 con la lista de lo que
falla: Supabase, correos, recordatorios (si no corren hace más de 20 minutos),
clase y enlaces. No devuelve secretos. Dala de alta en un monitor gratuito
(UptimeRobot, Better Stack) para que te avise por correo si algo se cae. El
panel muestra la misma revisión al abrirlo.

### Timeout y reintento

Toda llamada a Supabase, Resend o Meta tiene un límite de 8 segundos y **un**
reintento, solo ante fallos transitorios (timeout, 5xx, 429). `src/lib/red.ts`,
con pruebas.

### Webhook de pago (Mercado Pago)

`POST /api/pago/mercadopago`: valida la firma, consulta el pago por id (nunca
confía en el cuerpo del aviso) y, si está aprobado, marca al contacto como
«ganado» y su inscripción como pagada con el monto, y manda `Purchase` a Meta.
Es idempotente: Mercado Pago avisa varias veces del mismo pago y solo cuenta
una. Alta en Mercado Pago: Tus integraciones → la app → Webhooks → la URL de
arriba, evento «Pagos». Requiere `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`.

Con otro procesador (Stripe, Hotmart…), los pagos se pueden marcar a mano en
Supabase o con un webhook nuevo que llame a `registrar_pago`.

### Login del panel

Contraseña comparada en tiempo constante, espera fija por intento y bloqueo
de 15 minutos tras 5 fallos desde la misma IP.

### Pruebas en cada push

`.github/workflows/deploy.yml`: cada push corre `npm run verificar`. El deploy lo
hace la integración de Git de Vercel (`vercel git connect`); el flujo solo
despliega él mismo si existen los secretos `VERCEL_TOKEN`, `VERCEL_ORG_ID` y
`VERCEL_PROJECT_ID`.

---

## Publicar en Vercel

Desde la terminal, con `vercel login` hecho:

1. `npx vercel link` crea el proyecto (deja `.vercel/`, que no se sube a GitHub).
2. `npm run subir-env` copia las variables de `.env.local` a Production y
   Preview (menos `SUPABASE_DB_URL`, que solo se usa en tu computadora).
3. `npx vercel --prod` publica. Entra a `/admin` con tu contraseña.
4. `npm run recordatorios -- https://tu-proyecto.vercel.app` deja a Supabase
   llamando a los recordatorios cada 5 minutos. Repítelo si cambias de dominio.
5. `npx vercel git connect` liga el repo: cada push a `main` publica solo.
6. `npx vercel domains add tu-dominio.com` y sigue las instrucciones de DNS.
   Luego repite el paso 4 con tu dominio.

---

## Origen

Nace de embudos reales de webinar que ya corren en producción, pasados de
GoHighLevel a Supabase para que cualquiera los pueda montar sin un CRM de
pago. Úsala en tus proyectos y en los de tus clientes; no la revendas como
producto.
