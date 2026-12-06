-- TaskFlow: mantiene activo el proyecto de Supabase (plan Free).
-- Ejecutar UNA vez en el SQL Editor de Supabase, con el rol postgres.
-- Si `create extension pg_cron` falla, habilita pg_cron en
-- Database -> Extensions y vuelve a ejecutar este archivo.

-- 1) Tabla de latido (sin politicas: solo accesible con postgres/service_role)
create table if not exists public.keepalive (
  id integer primary key,
  last_ping timestamptz not null default now()
);

insert into public.keepalive (id, last_ping)
values (1, now())
on conflict (id) do update set last_ping = now();

alter table public.keepalive enable row level security;

-- 2) Trabajo diario interno
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'taskflow-keepalive') then
    perform cron.unschedule('taskflow-keepalive');
  end if;
end
$$;

select cron.schedule(
  'taskflow-keepalive',
  '7 3 * * *',  -- todos los dias a las 03:07 UTC
  $$update public.keepalive set last_ping = now() where id = 1;$$
);

-- 3) Verificacion
select jobid, jobname, schedule, active
from cron.job
where jobname = 'taskflow-keepalive';

select * from public.keepalive;
