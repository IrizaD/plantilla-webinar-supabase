-- ============================================================================
-- Esquema del embudo de webinar.
--
-- Lo aplica `npm run instalar` (o se pega completo en el SQL Editor de
-- Supabase). Se puede correr las veces que quieras: no borra datos.
--
-- Seguridad: todas las tablas llevan RLS activado y NINGUNA política. Eso
-- significa que desde el navegador (llave publicable) no se puede leer ni
-- escribir nada. Solo el servidor del sitio, con la llave secreta, entra.
-- ============================================================================

-- ─── Configuración del panel /admin ─────────────────────────────────────────
-- Una fila por campo del panel (fecha, hora, enlaces, precio…).
create table if not exists public.configuracion (
  clave       text primary key,
  valor       text not null default '',
  actualizado timestamptz not null default now()
);

-- ─── Contactos: una fila por persona (por correo) ───────────────────────────
create table if not exists public.contactos (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  nombre      text not null default '',
  telefono    text not null default '',
  -- Hasta dónde ha llegado en el embudo. Solo avanza, nunca retrocede:
  -- registro → asistio → potencial → ganado.
  etapa       text not null default 'registro'
              check (etapa in ('registro', 'asistio', 'potencial', 'ganado')),
  -- La primera fuente con la que llegó (utm_source · utm_medium · utm_campaign).
  fuente      text not null default '',
  utm         jsonb not null default '{}'::jsonb,
  -- País, estado y ciudad según la conexión (cabeceras de Vercel).
  pais        text not null default '',
  region      text not null default '',
  ciudad      text not null default '',
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- ─── Inscripciones: una fila por persona POR CLASE ──────────────────────────
-- Aquí se ve todo lo que pasó con alguien en una edición concreta: si se
-- registró, si entró a la sala, si llegó al pago, si pagó.
create table if not exists public.inscripciones (
  id            uuid primary key default gen_random_uuid(),
  contacto_id   uuid not null references public.contactos(id) on delete cascade,
  -- El día de la clase en la zona del webinar: 2026-12-17.
  clase         date not null,
  -- Inicio y fin exactos. Los recordatorios se calculan con esto.
  inicio        timestamptz not null,
  fin           timestamptz not null,
  fuente        text not null default '',
  utm           jsonb not null default '{}'::jsonb,
  registrado_en timestamptz,
  asistio_en    timestamptz,
  interesado_en timestamptz,
  carrito_en    timestamptz,
  pago_en       timestamptz,
  monto         numeric,
  moneda        text,
  creado        timestamptz not null default now(),
  unique (contacto_id, clase)
);
create index if not exists inscripciones_clase_idx on public.inscripciones (clase);
create index if not exists inscripciones_inicio_idx on public.inscripciones (inicio);

-- ─── Actividad: el historial crudo (equivale a las "etiquetas") ─────────────
create table if not exists public.actividad (
  id          bigint generated always as identity primary key,
  contacto_id uuid references public.contactos(id) on delete cascade,
  tipo        text not null,  -- registro | ingreso | interesado | oferta | pago
  clase       date,
  detalle     jsonb not null default '{}'::jsonb,
  -- Para no contar dos veces el mismo aviso de pago (Mercado Pago reintenta).
  referencia  text unique,
  creado      timestamptz not null default now()
);
create index if not exists actividad_contacto_idx on public.actividad (contacto_id);

-- ─── Envíos de correo: uno por inscripción y tipo ───────────────────────────
-- El `unique` es lo que garantiza que nadie reciba dos veces el mismo correo,
-- aunque el recordatorio corra dos veces a la vez.
create table if not exists public.envios (
  id             bigint generated always as identity primary key,
  inscripcion_id uuid not null references public.inscripciones(id) on delete cascade,
  tipo           text not null,  -- confirmacion | dia_antes | hora_antes | empezamos | post_clase
  estado         text not null default 'enviando'
                 check (estado in ('enviando', 'enviado', 'error', 'omitido')),
  intentos       int not null default 1,
  detalle        text not null default '',
  creado         timestamptz not null default now(),
  actualizado    timestamptz not null default now(),
  unique (inscripcion_id, tipo)
);

-- ─── Latidos: cuándo corrió por última vez cada tarea ───────────────────────
-- El panel lo usa para avisar si los recordatorios dejaron de correr.
create table if not exists public.latidos (
  nombre  text primary key,
  ultima  timestamptz not null default now(),
  detalle text not null default ''
);

-- ─── Seguridad: RLS sin políticas = nadie desde el navegador ────────────────
alter table public.configuracion enable row level security;
alter table public.contactos     enable row level security;
alter table public.inscripciones enable row level security;
alter table public.actividad     enable row level security;
alter table public.envios        enable row level security;
alter table public.latidos       enable row level security;

revoke all on public.configuracion, public.contactos, public.inscripciones,
              public.actividad, public.envios, public.latidos
  from anon, authenticated;

-- La llave secreta (rol service_role) sí entra. Supabase suele darlo por
-- defecto; se pone explícito para no depender de eso.
grant all on public.configuracion, public.contactos, public.inscripciones,
             public.actividad, public.envios, public.latidos
  to service_role;
-- Solo las secuencias de la plantilla: el esquema puede vivir en un proyecto
-- que ya tiene otras tablas, y no hay por qué tocar las suyas.
grant usage, select on sequence public.actividad_id_seq, public.envios_id_seq to service_role;

-- ============================================================================
-- registrar_actividad: TODO lo que hace un formulario, en una sola llamada.
--
-- Crea o actualiza el contacto (sin borrar un nombre o teléfono que ya
-- tenía), avanza su etapa, marca la inscripción de la clase y deja el
-- historial. Devuelve si es un registro NUEVO para esa clase, que es lo que
-- decide si se manda el correo de confirmación.
-- ============================================================================
create or replace function public.registrar_actividad(
  p_tipo     text,
  p_email    text,
  p_nombre   text default '',
  p_telefono text default '',
  p_fuente   text default '',
  p_utm      jsonb default '{}'::jsonb,
  p_pais     text default '',
  p_region   text default '',
  p_ciudad   text default '',
  p_clase    date default null,
  p_inicio   timestamptz default null,
  p_fin      timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email     text := lower(trim(p_email));
  v_etapa     text;
  v_rango     int;
  v_contacto  uuid;
  v_insc      uuid;
  v_previo    timestamptz;
  v_nueva     boolean := false;
begin
  if p_tipo not in ('registro', 'ingreso', 'interesado', 'oferta') then
    raise exception 'tipo no valido: %', p_tipo;
  end if;
  if v_email = '' then
    raise exception 'falta el correo';
  end if;

  v_etapa := case p_tipo
    when 'registro'   then 'registro'
    when 'ingreso'    then 'asistio'
    else 'potencial'
  end;
  v_rango := case v_etapa when 'registro' then 1 when 'asistio' then 2 else 3 end;

  insert into contactos (email, nombre, telefono, etapa, fuente, utm, pais, region, ciudad)
  values (v_email, coalesce(p_nombre, ''), coalesce(p_telefono, ''), v_etapa,
          coalesce(p_fuente, ''), coalesce(p_utm, '{}'::jsonb),
          coalesce(p_pais, ''), coalesce(p_region, ''), coalesce(p_ciudad, ''))
  on conflict (email) do update set
    nombre   = case when excluded.nombre <> '' then excluded.nombre else contactos.nombre end,
    telefono = case when excluded.telefono <> '' then excluded.telefono else contactos.telefono end,
    etapa    = case
                 when (case contactos.etapa when 'registro' then 1 when 'asistio' then 2
                                            when 'potencial' then 3 else 4 end) >= v_rango
                 then contactos.etapa else excluded.etapa end,
    fuente   = case when contactos.fuente = '' then excluded.fuente else contactos.fuente end,
    utm      = case when contactos.utm = '{}'::jsonb then excluded.utm else contactos.utm end,
    pais     = case when excluded.pais <> '' then excluded.pais else contactos.pais end,
    region   = case when excluded.pais <> '' then excluded.region else contactos.region end,
    ciudad   = case when excluded.pais <> '' then excluded.ciudad else contactos.ciudad end,
    actualizado = now()
  returning id into v_contacto;

  if p_clase is not null and p_inicio is not null and p_fin is not null then
    select registrado_en into v_previo
      from inscripciones where contacto_id = v_contacto and clase = p_clase;

    insert into inscripciones (contacto_id, clase, inicio, fin, fuente, utm,
                               registrado_en, asistio_en, interesado_en, carrito_en)
    values (v_contacto, p_clase, p_inicio, p_fin, coalesce(p_fuente, ''), coalesce(p_utm, '{}'::jsonb),
            case when p_tipo = 'registro'   then now() end,
            case when p_tipo = 'ingreso'    then now() end,
            case when p_tipo = 'interesado' then now() end,
            case when p_tipo = 'oferta'     then now() end)
    on conflict (contacto_id, clase) do update set
      inicio        = excluded.inicio,
      fin           = excluded.fin,
      registrado_en = coalesce(inscripciones.registrado_en, excluded.registrado_en),
      asistio_en    = coalesce(inscripciones.asistio_en, excluded.asistio_en),
      interesado_en = coalesce(inscripciones.interesado_en, excluded.interesado_en),
      carrito_en    = coalesce(inscripciones.carrito_en, excluded.carrito_en)
    returning id into v_insc;

    v_nueva := p_tipo = 'registro' and v_previo is null;
  end if;

  insert into actividad (contacto_id, tipo, clase, detalle)
  values (v_contacto, p_tipo, p_clase,
          jsonb_build_object('fuente', coalesce(p_fuente, ''), 'utm', coalesce(p_utm, '{}'::jsonb)));

  return jsonb_build_object(
    'contacto_id', v_contacto,
    'inscripcion_id', v_insc,
    'nueva', v_nueva
  );
end;
$$;

-- ============================================================================
-- registrar_pago: un pago aprobado. Idempotente por `p_referencia`: el mismo
-- aviso repetido no cuenta dos veces. Devuelve si el pago es nuevo.
-- ============================================================================
create or replace function public.registrar_pago(
  p_email      text,
  p_referencia text,
  p_monto      numeric default null,
  p_moneda     text default null,
  p_nombre     text default '',
  p_telefono   text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email    text := lower(trim(p_email));
  v_contacto uuid;
  v_insc     uuid;
begin
  if v_email = '' or coalesce(p_referencia, '') = '' then
    raise exception 'faltan correo o referencia';
  end if;

  -- Ya se contó: no se repite nada.
  if exists (select 1 from actividad where referencia = p_referencia) then
    return jsonb_build_object('nuevo', false);
  end if;

  insert into contactos (email, nombre, telefono, etapa)
  values (v_email, coalesce(p_nombre, ''), coalesce(p_telefono, ''), 'ganado')
  on conflict (email) do update set
    nombre   = case when contactos.nombre = '' then excluded.nombre else contactos.nombre end,
    telefono = case when contactos.telefono = '' then excluded.telefono else contactos.telefono end,
    etapa    = 'ganado',
    actualizado = now()
  returning id into v_contacto;

  -- El pago se apunta a la última clase que ya empezó (la que vio); si no
  -- hay ninguna, a la próxima a la que está inscrito.
  select id into v_insc from inscripciones
    where contacto_id = v_contacto
    order by (inicio <= now()) desc,
             case when inicio <= now() then inicio end desc nulls last,
             inicio asc
    limit 1;
  if v_insc is not null then
    update inscripciones
       set pago_en = coalesce(pago_en, now()), monto = p_monto, moneda = p_moneda
     where id = v_insc;
  end if;

  insert into actividad (contacto_id, tipo, detalle, referencia)
  values (v_contacto, 'pago',
          jsonb_build_object('monto', p_monto, 'moneda', p_moneda), p_referencia);

  return jsonb_build_object('nuevo', true, 'contacto_id', v_contacto);
end;
$$;

-- ============================================================================
-- reservar_envio: aparta un correo antes de mandarlo. Devuelve true si este
-- proceso se quedó con él (nadie más lo va a mandar). Un correo que falló se
-- puede reintentar hasta 3 veces; uno "enviando" atorado más de 15 minutos
-- también se libera.
-- ============================================================================
create or replace function public.reservar_envio(
  p_inscripcion uuid,
  p_tipo        text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_filas int;
begin
  insert into envios (inscripcion_id, tipo) values (p_inscripcion, p_tipo)
  on conflict (inscripcion_id, tipo) do update set
    estado = 'enviando', intentos = envios.intentos + 1, actualizado = now()
  where (envios.estado = 'error' and envios.intentos < 3)
     or (envios.estado = 'enviando' and envios.actualizado < now() - interval '15 minutes');
  get diagnostics v_filas = row_count;
  return v_filas > 0;
end;
$$;

-- ============================================================================
-- mover_clase: cuando el dueño cambia la fecha u hora en el panel, quienes ya
-- estaban inscritos a la próxima clase pasan a la nueva hora (si no, sus
-- recordatorios saldrían a la hora vieja).
-- ============================================================================
create or replace function public.mover_clase(
  p_clase  date,
  p_inicio timestamptz,
  p_fin    timestamptz
) returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proxima timestamptz;
  v_filas   int;
begin
  -- Todos los inscritos a una misma clase comparten la misma hora de inicio:
  -- la próxima clase es la hora de inicio futura más cercana. Solo esa se
  -- mueve (alguien inscrito también a una clase posterior no se toca).
  select min(inicio) into v_proxima from inscripciones where inicio > now();
  if v_proxima is null or v_proxima = p_inicio then
    return 0;
  end if;

  update inscripciones
     set clase = p_clase, inicio = p_inicio, fin = p_fin
   where inicio = v_proxima
     -- Si la persona ya tenía inscripción en la clase destino, se deja la suya.
     and not exists (
       select 1 from inscripciones otra
        where otra.contacto_id = inscripciones.contacto_id
          and otra.clase = p_clase
          and otra.id <> inscripciones.id
     );
  get diagnostics v_filas = row_count;
  return v_filas;
end;
$$;

-- Las funciones solo las llama el servidor. Sin esto, cualquiera con la llave
-- publicable podría llamarlas desde el navegador (security definer se salta RLS).
revoke execute on function public.registrar_actividad(text, text, text, text, text, jsonb, text, text, text, date, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.registrar_pago(text, text, numeric, text, text, text) from public, anon, authenticated;
revoke execute on function public.reservar_envio(uuid, text) from public, anon, authenticated;
revoke execute on function public.mover_clase(date, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.registrar_actividad(text, text, text, text, text, jsonb, text, text, text, date, timestamptz, timestamptz) to service_role;
grant execute on function public.registrar_pago(text, text, numeric, text, text, text) to service_role;
grant execute on function public.reservar_envio(uuid, text) to service_role;
grant execute on function public.mover_clase(date, timestamptz, timestamptz) to service_role;

-- ─── Vistas para mirar los datos en el Table Editor de Supabase ─────────────
-- `security_invoker` hace que respeten RLS: tampoco se ven desde el navegador.
create or replace view public.resumen_por_clase
with (security_invoker = true) as
select
  clase,
  count(*) filter (where registrado_en is not null) as registrados,
  count(*) filter (where asistio_en is not null)    as asistieron,
  count(*) filter (where carrito_en is not null)    as llegaron_al_pago,
  count(*) filter (where interesado_en is not null) as interesados,
  count(*) filter (where pago_en is not null)       as compraron,
  coalesce(sum(monto) filter (where pago_en is not null), 0) as vendido
from public.inscripciones
group by clase
order by clase desc;

revoke all on public.resumen_por_clase from anon, authenticated;
grant select on public.resumen_por_clase to service_role;
