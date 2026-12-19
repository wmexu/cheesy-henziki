-- Tri-Draughts / Draughts3 Production Schema for Supabase Postgres
-- Already applied via migration `create_draughts_rooms_and_messages` to project msvszeutedpdbcmziphf.

create table if not exists public.rooms (
  code char(4) primary key check (code ~ '^[0-9]{4}$'),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  settings jsonb not null,
  state jsonb,
  players jsonb not null default '[]'::jsonb,
  version int not null default 0 check (version >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rooms_status_updated
  on public.rooms (status, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_code char(4) not null references public.rooms(code) on delete cascade,
  sender_id text not null,
  display_name text not null,
  color text,
  body text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_room_created
  on public.messages (room_code, created_at asc);

alter table public.rooms enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Allow public read rooms" on public.rooms;
create policy "Allow public read rooms"
  on public.rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public read messages" on public.messages;
create policy "Allow public read messages"
  on public.messages for select
  to anon, authenticated
  using (true);

grant usage on schema public to anon, authenticated, service_role;
grant select on public.rooms, public.messages to anon, authenticated;
grant all on public.rooms, public.messages to service_role;
