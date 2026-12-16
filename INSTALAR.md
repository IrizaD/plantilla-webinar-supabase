# Instalación guiada

> **Si eres una persona:** abre esta carpeta en VS Code con Claude Code y
> escribe **`/instalar`** (o «instálame el embudo»). Claude te lleva paso a
> paso: te dice qué hacer en cada pantalla, hace él todo lo técnico y revisa
> que cada paso quedó antes de pasar al siguiente. Si cierras el chat a la
> mitad, vuelve a escribir `/instalar` y sigue donde se quedó.
>
> **Si eres Claude:** este archivo es tu guion. Síguelo tal cual.

---

## Reglas para Claude

1. **Empieza siempre con `npm run estado`.** Dice qué pasos ya están y cuál es
   el siguiente. No repitas lo que ya está hecho; dile a la persona en una
   línea dónde va («Vas en el paso 4 de 9: la clase en el panel»).
2. **Un paso a la vez.** Por cada paso: una o dos líneas de para qué sirve, lo
   que **la persona** tiene que hacer (con los clics exactos y el enlace), y
   **espera** a que te diga que ya. No le sueltes tres pasos juntos.
3. **Tú haces todo lo técnico:** comandos, archivos, publicar. A la persona
   solo le pides lo que no puedes hacer tú: crear cuentas, copiar una llave,
   tocar un botón en Supabase, Resend, Vercel, Meta o su proveedor de dominio.
4. **Al terminar cada paso, compruébalo** (el comando que dice «Comprueba») y
   dile qué quedó. Si falla, explícale qué significa en palabras simples y
   cómo arreglarlo; no avances con un paso roto.
5. **Llaves y contraseñas:** cuando te pegue una, escríbela en `.env.local`
   editando el archivo, nunca como argumento de un comando, y no la repitas
   en pantalla. Si la pega en un lugar que no es el chat (un documento, una
   captura compartida), recomiéndale crear otra.
6. **Sin jerga.** Nada de «variables de entorno», «deploy», «RLS» o «endpoint»
   sin traducirlo. Habla de «tu base de datos», «publicar», «la llave».
7. **Lo semanal no es instalación.** Si en medio te pide cambiar la fecha, el
   Zoom o el precio, recuérdale que eso va en su panel (`/admin`).
8. El manual completo, con capturas, está en `docs/GUIA.html`. Si la persona
   quiere ver una pantalla, ábrelo o dile qué módulo leer.

---

## Paso 1 · Las herramientas

**Para qué:** que puedas trabajar en su computadora y publicar a su nombre.

- Corre `npm run diagnostico`. Si falta algo, instálalo tú (Homebrew en Mac,
  winget en Windows) y conecta las cuentas con `gh auth login` y
  `vercel login`, avisándole cada vez que tenga que aprobar en el navegador.
- Si no hay `node_modules`, corre `npm install`.

**La persona:** solo aprueba en el navegador cuando se abra.
**Comprueba:** `npm run estado` → paso 1 con ✓.

## Paso 2 · Su base de datos (Supabase)

**Para qué:** ahí queda guardado cada registrado, quién entró y quién pagó.

Pídele, uno por uno:

1. Entrar a <https://supabase.com/dashboard> (puede entrar con su GitHub) y
   tocar **New project**. Nombre: el de su webinar. Región: la más cercana a
   su audiencia. En **Database password** tocar **Generate a password** y
   **guardarla en un lugar seguro**. Esperar a que termine de crearse.
2. Ir a **Project Settings → API Keys**, sección **Secret keys**, crear una
   llave y pegártela (empieza con `sb_secret_`).
3. Pegarte la dirección de su navegador: de
   `supabase.com/dashboard/project/<id>` sacas el id; la dirección del
   proyecto es `https://<id>.supabase.co`.
4. Tocar **Connect** (arriba), elegir **Session pooler**, pegarte la cadena
   `postgresql://…` y la contraseña del punto 1.

Tú: escribe `SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `SUPABASE_DB_URL` (con la
contraseña ya puesta en lugar de `[YOUR-PASSWORD]`) en `.env.local` (créalo
desde `.env.example` si no existe) y corre `npm run instalar`.

Si no quiere darte la cadena de conexión: sin `SUPABASE_DB_URL`,
`npm run instalar` imprime cómo pegar `supabase/esquema.sql` en el SQL Editor;
guíalo para que lo pegue y toque **Run**.

**Comprueba:** `npm run estado` → paso 2 con ✓.

## Paso 3 · La contraseña del panel

**Para qué:** el panel `/admin` cambia la clase y descarga sus contactos.

Pídele una frase de 12 caracteres o más (letras, números y `- _ . ! * + = @`;
sin espacios ni `$ # " '`). Escríbela como `ADMIN_PASSWORD` en `.env.local` y
corre `npm run instalar` (genera los demás secretos).

**Comprueba:** `npm run estado` → paso 3 con ✓.

## Paso 4 · La clase en el panel

**Para qué:** fecha, hora, Zoom y grupo de WhatsApp. Es lo que va a cambiar
cada semana, así que conviene que aprenda a hacerlo desde ya.

Arranca el sitio (`npm run dev`) y dale la dirección `http://localhost:3000/admin`.
Pídele que entre con su contraseña y llene **Programación** (día, hora y la
zona horaria de su audiencia) y **Enlaces** (Zoom con la contraseña incluida,
grupo de WhatsApp, WhatsApp de soporte), y que toque **Guardar**. Que abra
`http://localhost:3000` para ver su fecha.

**Comprueba:** `npm run estado` → paso 4 con ✓.

## Paso 5 · Su copy

**Para qué:** que el sitio hable de su clase y su programa, con su voz.

Pregúntale, en una sola tanda: su nombre, qué hace, cómo se llama su clase, a
quién va dirigida y qué problema tiene esa persona, los 3 puntos que va a
enseñar, qué programa ofrece al final (módulos, duración, garantía, precio) y
su dominio. Con eso reescribe `src/contenido/marca.ts`, `landing.ts` y
`oferta.ts` (borra cada marca `// EJEMPLO` que cambies y deja `aviso: ''` en
la oferta), y enséñale el resultado en el navegador antes de seguir.
Logo, retrato y colores: pídele que deje las imágenes en `public/assets` y te
diga su color; si aún no los tiene, sigue sin ellos.

**Comprueba:** `npm run revisar` y `npm run estado` → paso 5 con ✓. Si quiere
dejar parte del copy para después, sigue al paso 6 y díselo claro.

## Paso 6 · Los correos (Resend)

**Para qué:** la confirmación y los recordatorios salen solos desde su
dominio. Sin esto la gente se registra y se le olvida la clase.

1. Que cree su cuenta en <https://resend.com/signup> y, en **API Keys**, una
   llave con permiso **Sending access**. Que te la pegue (empieza con `re_`).
   Escríbela como `RESEND_API_KEY` en `.env.local` y corre `npm run instalar`.
2. Que vaya a **Domains → Add domain**, escriba su dominio y ponga los
   registros DNS que le muestra Resend en su proveedor de dominio. Ayúdale a
   encontrar dónde se ponen según su proveedor. Luego **Verify**.
3. En su panel, grupo **Correos**: **Quién manda los correos** como
   `Su Nombre <hola@su-dominio.com>` y **A dónde llegan las respuestas**.
4. Reescribe `src/contenido/correos.ts` con su voz (conserva los botones a la
   puerta y las variables) y enséñale cada correo.
5. Que use **Probar los correos** en el panel con su correo y revise que le
   llegaron los seis.
6. Corre `npm run probar:embudo -- --email <su correo>` y confirma que le llegó
   la confirmación.

Avísale: el plan gratis de Resend manda 100 correos al día; antes de lanzar
con anuncios conviene el plan Pro.

**Comprueba:** `npm run estado` → paso 6 con ✓. Si su dominio tarda en
verificarse, sigue al paso 7 y vuelve aquí después.

## Paso 7 · Publicar

**Para qué:** que su sitio esté en internet.

Corre `npm run verificar`. Si pasa: `npx vercel link` (proyecto nuevo con el
nombre del repositorio), `npm run subir-env`, `npx vercel --prod`. Dale la
dirección y que abra su panel publicado. Luego `npx vercel git connect` para
que cada cambio se publique solo.

**Comprueba:** en el paso 8 queda anotada la dirección; `npm run estado` lo
marca entonces.

## Paso 8 · Encender los recordatorios

**Para qué:** su Supabase llama al sitio cada 5 minutos para mandar los
correos que toquen (un día antes, una hora antes, sala abierta, después de la
clase).

Corre `npm run recordatorios -- <la dirección publicada>`.

**Su dominio:** si tiene uno, `npx vercel domains add <dominio>`, dale los
registros DNS exactos que pide Vercel (junto a los de Resend, sin borrarlos) y,
cuando los valide, actualiza `MARCA.sitio`, publica otra vez y repite
`npm run recordatorios -- https://<dominio>`.

**Comprueba:** espera unos minutos y `npm run estado` → pasos 7 y 8 con ✓.

## Paso 9 · La revisión final

Corre `npm run estado`. Si el paso 9 falla, lee lo que dice `/api/salud` y
arréglalo con la persona. Cuando todo esté en ✓:

- Felicítalo en una línea y dile qué tiene: su dirección, su panel, y que los
  correos ya salen solos.
- Si va a pautar, llévalo al módulo 10 de `docs/GUIA.html` (pixel de Meta).
- Si va a cobrar, al módulo 09 (enlace de pago).
- Recomiéndale dar de alta `https://<su-dominio>/api/salud` en un monitor
  gratuito (UptimeRobot) para que le avise si algo se cae.
- Explícale la rutina semanal en tres líneas (módulo 12 del manual).
