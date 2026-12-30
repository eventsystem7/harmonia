-- הרמוניה: טבלת השירים והרשאות. להריץ פעם אחת ב-SQL Editor, בפרויקט Supabase חדש ונפרד.
-- אפשר להריץ שוב בלי נזק.

create table if not exists public.harmonia_songs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id      text not null check (id ~ '^[A-Za-z0-9_]{3,40}$'),
  data    jsonb check (data is null or octet_length(data::text) < 3000000),
  ed      bigint not null,
  gone    boolean not null default false,
  primary key (user_id, id)
);

-- כל משתמש רואה ומשנה רק את השירים שלו
alter table public.harmonia_songs enable row level security;
revoke all on public.harmonia_songs from anon, authenticated;
grant select, insert, update, delete on public.harmonia_songs to authenticated;

drop policy if exists harmonia_read on public.harmonia_songs;
drop policy if exists harmonia_add on public.harmonia_songs;
drop policy if exists harmonia_edit on public.harmonia_songs;
drop policy if exists harmonia_remove on public.harmonia_songs;
create policy harmonia_read   on public.harmonia_songs for select to authenticated using ((select auth.uid()) = user_id);
create policy harmonia_add    on public.harmonia_songs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy harmonia_edit   on public.harmonia_songs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy harmonia_remove on public.harmonia_songs for delete to authenticated using ((select auth.uid()) = user_id);

-- גרסה ישנה ממכשיר שהיה בלי רשת לא דורסת גרסה חדשה, ולכל משתמש עד 1000 שירים
create or replace function public.harmonia_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.ed < old.ed then return null; end if;
  elsif not exists (select 1 from public.harmonia_songs s where s.user_id = new.user_id and s.id = new.id)
    and (select count(*) from public.harmonia_songs s where s.user_id = new.user_id) >= 1000 then
    raise exception 'song limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists harmonia_guard on public.harmonia_songs;
create trigger harmonia_guard before insert or update on public.harmonia_songs for each row execute function public.harmonia_guard();

-- משתמש שמוחק את החשבון שלו: החשבון וכל השירים נמחקים
create or replace function public.harmonia_delete_me() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.harmonia_delete_me() from public, anon;
grant execute on function public.harmonia_delete_me() to authenticated;

-- ---------- דף הניהול ----------
-- יומן פעולות: מה נעשה ומתי. בלי הקלטות, בלי סרטונים ובלי תווים
create table if not exists public.harmonia_events (
  id      uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind    text not null check (kind in ('enter','upload','heard','write','save','find','learn','export')),
  what    text not null default '' check (char_length(what) <= 160),
  at      timestamptz not null default now()
);
create index if not exists harmonia_events_at on public.harmonia_events (at desc);
create index if not exists harmonia_events_user on public.harmonia_events (user_id, at desc);
alter table public.harmonia_events enable row level security;
revoke all on public.harmonia_events from anon, authenticated;
grant insert on public.harmonia_events to authenticated;
drop policy if exists harmonia_log on public.harmonia_events;
create policy harmonia_log on public.harmonia_events for insert to authenticated with check ((select auth.uid()) = user_id);

-- שעה מהעתיד מתוקנת, רישום כפול נבלע, ולכל משתמש עד 2000 פעולות ביממה
create or replace function public.harmonia_event_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.at > now() or new.at < now() - interval '30 days' then new.at := now(); end if;
  if exists (select 1 from public.harmonia_events e where e.id = new.id) then return null; end if;
  if (select count(*) from public.harmonia_events e where e.user_id = new.user_id and e.at > now() - interval '1 day') >= 2000 then return null; end if;
  return new;
end $$;
revoke all on function public.harmonia_event_guard() from public, anon, authenticated;
drop trigger if exists harmonia_event_guard on public.harmonia_events;
create trigger harmonia_event_guard before insert on public.harmonia_events for each row execute function public.harmonia_event_guard();

-- מי מנהל. אי אפשר לקרוא או לשנות את הטבלה הזאת מהאתר
create table if not exists public.harmonia_admins (user_id uuid primary key references auth.users (id) on delete cascade);
alter table public.harmonia_admins enable row level security;
revoke all on public.harmonia_admins from anon, authenticated;

create or replace function public.harmonia_is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.harmonia_admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.harmonia_is_admin() from public, anon;
grant execute on function public.harmonia_is_admin() to authenticated;

create or replace function public.harmonia_admin(days int default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := now() - make_interval(days => least(greatest(days, 1), 365));
begin
  if not public.harmonia_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', coalesce((select jsonb_agg(x order by x.seen desc nulls last) from (
      select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', u.email) as name, u.created_at as joined,
        greatest(u.last_sign_in_at, (select max(e.at) from public.harmonia_events e where e.user_id = u.id)) as seen,
        (select count(*) from public.harmonia_songs s where s.user_id = u.id and not s.gone) as songs,
        coalesce((select jsonb_object_agg(k.kind, k.n) from (select e.kind, count(*) as n from public.harmonia_events e where e.user_id = u.id and e.at >= since group by e.kind) k), '{}'::jsonb) as did
      from auth.users u) x), '[]'::jsonb),
    'feed', coalesce((select jsonb_agg(f) from (select e.user_id as u, e.kind as k, e.what as w, e.at as t from public.harmonia_events e where e.at >= since order by e.at desc limit 500) f), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(z order by z.d) from (select to_char(e.at at time zone 'Asia/Jerusalem', 'YYYY-MM-DD') as d, count(*) as n, count(distinct e.user_id) as u from public.harmonia_events e where e.at >= since group by 1) z), '[]'::jsonb));
end $$;
revoke all on function public.harmonia_admin(int) from public, anon;
grant execute on function public.harmonia_admin(int) to authenticated;

-- סולמות שהמנהל אישר באוזן. כל המשתמשים רואים, ורק המנהל כותב
create table if not exists public.harmonia_keys (
  track text primary key check (track ~ '^(isrc|it|sp):[A-Za-z0-9]{1,40}$'),
  pc    smallint not null check (pc between 0 and 11),
  mode  text not null check (mode ~ '^[a-z]{2,20}$'),
  title text not null default '' check (char_length(title) <= 200),
  at    timestamptz not null default now()
);
alter table public.harmonia_keys enable row level security;
revoke all on public.harmonia_keys from anon, authenticated;
grant select, insert, update, delete on public.harmonia_keys to authenticated;
drop policy if exists harmonia_keys_read on public.harmonia_keys;
drop policy if exists harmonia_keys_write on public.harmonia_keys;
create policy harmonia_keys_read  on public.harmonia_keys for select to authenticated using (true);
create policy harmonia_keys_write on public.harmonia_keys for all to authenticated using ((select public.harmonia_is_admin())) with check ((select public.harmonia_is_admin()));

-- מי שנכנס לאתר ראשון נעשה המנהל, פעם אחת בלבד
insert into public.harmonia_admins (user_id)
  select id from auth.users where not exists (select 1 from public.harmonia_admins) order by created_at limit 1;
select coalesce((select string_agg(u.email, ', ') from public.harmonia_admins a join auth.users u on u.id = a.user_id), 'אין עדיין. להיכנס לאתר עם Google ולהריץ שוב') as "המנהל של האתר";
