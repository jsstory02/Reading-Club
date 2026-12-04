-- =============================================================
--  책갈피 (Reading Club) · Supabase 스키마
--  Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여 넣고 RUN 하세요.
--  여러 번 실행해도 안전하도록 작성했습니다.
-- =============================================================

create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- 1. 테이블
-- -------------------------------------------------------------
create table if not exists public.rooms (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 60),
  description   text not null default '',
  emoji         text not null default '📚',
  invite_code   text not null unique,
  join_pin_hash text,
  leader_name   text not null default '',
  created_at    timestamptz not null default now()
);

create table if not exists public.members (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 24),
  role       text not null default 'member' check (role in ('leader', 'member')),
  joined_at  timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.books (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.rooms(id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  author       text not null default '',
  cover_color  text not null default '#22304F',
  cover_url    text,
  session_no   int check (session_no is null or session_no >= 0),
  meeting_date date,
  note         text not null default '',
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now()
);

create table if not exists public.entries (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms(id) on delete cascade,
  book_id    uuid not null references public.books(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nickname   text not null default '',
  sentence   text not null check (char_length(btrim(sentence)) between 1 and 300),
  thought    text not null default '',
  page       text,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms(id) on delete cascade,
  entry_id   uuid not null references public.entries(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nickname   text not null default '',
  emoji      text not null check (emoji in ('❤️', '👏', '✨')),
  created_at timestamptz not null default now(),
  unique (entry_id, user_id, emoji)
);

create table if not exists public.media (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.rooms(id) on delete cascade,
  book_id      uuid not null references public.books(id) on delete cascade,
  kind         text not null check (kind in ('photo', 'audio')),
  storage_path text not null,
  url          text not null,
  caption      text not null default '',
  duration_sec numeric,
  nickname     text not null default '',
  user_id      uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now()
);

create index if not exists rooms_invite_code_idx on public.rooms (invite_code);
create index if not exists members_room_idx on public.members (room_id);
create index if not exists members_user_idx on public.members (user_id);
create index if not exists books_room_idx on public.books (room_id);
create index if not exists entries_room_idx on public.entries (room_id);
create index if not exists entries_book_idx on public.entries (book_id);
create index if not exists reactions_room_idx on public.reactions (room_id);
create index if not exists media_room_idx on public.media (room_id);
create index if not exists media_book_idx on public.media (book_id);

-- -------------------------------------------------------------
-- 2. 멤버 판별 도우미
-- -------------------------------------------------------------
create or replace function public.is_member(p_room uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members m
    where m.room_id = p_room and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_leader(p_room uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members m
    where m.room_id = p_room and m.user_id = auth.uid() and m.role = 'leader'
  );
$$;

-- -------------------------------------------------------------
-- 3. 모임 만들기 (초대 코드 자동 생성 + 모임장 등록을 한 번에)
-- -------------------------------------------------------------
create or replace function public.create_room(
  p_name        text,
  p_description text default '',
  p_emoji       text default '📚',
  p_nickname    text default '모임장',
  p_pin         text default null
)
returns table (id uuid, name text, description text, emoji text, invite_code text, leader_name text, created_at timestamptz)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_code text;
  v_room public.rooms;
  v_nick text;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if coalesce(length(btrim(p_name)), 0) = 0 then
    raise exception '모임 이름을 입력해 주세요.';
  end if;

  v_nick := coalesce(nullif(btrim(coalesce(p_nickname, '')), ''), '모임장');

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.rooms rr where rr.invite_code = v_code);
  end loop;

  insert into public.rooms (name, description, emoji, invite_code, join_pin_hash, leader_name)
  values (
    btrim(p_name),
    coalesce(p_description, ''),
    coalesce(nullif(p_emoji, ''), '📚'),
    v_code,
    case when nullif(btrim(coalesce(p_pin, '')), '') is null
         then null
         else crypt(btrim(p_pin), gen_salt('bf')) end,
    v_nick
  )
  returning * into v_room;

  insert into public.members (room_id, user_id, nickname, role)
  values (v_room.id, auth.uid(), v_nick, 'leader');

  return query
    select r.id, r.name, r.description, r.emoji, r.invite_code, r.leader_name, r.created_at
    from public.rooms r where r.id = v_room.id;
end;
$$;

-- -------------------------------------------------------------
-- 4. 초대 코드 미리보기 (이름만 확인, 참여 전에도 보임)
-- -------------------------------------------------------------
create or replace function public.peek_room(p_code text)
returns table (id uuid, name text, emoji text, has_pin boolean)
language sql stable security definer
set search_path = public
as $$
  select r.id, r.name, r.emoji, (r.join_pin_hash is not null) as has_pin
  from public.rooms r
  where r.invite_code = upper(btrim(coalesce(p_code, '')))
  limit 1;
$$;

-- -------------------------------------------------------------
-- 5. 초대 코드로 참여 (PIN 검사)
-- -------------------------------------------------------------
create or replace function public.join_room(
  p_code     text,
  p_nickname text,
  p_pin      text default null
)
returns table (id uuid, name text, description text, emoji text, invite_code text, leader_name text, created_at timestamptz)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_room public.rooms;
  v_nick text;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;

  select * into v_room from public.rooms r
  where r.invite_code = upper(btrim(coalesce(p_code, '')));

  if v_room.id is null then
    raise exception '초대 코드를 찾을 수 없습니다.';
  end if;

  if v_room.join_pin_hash is not null then
    if nullif(btrim(coalesce(p_pin, '')), '') is null
       or crypt(btrim(p_pin), v_room.join_pin_hash) <> v_room.join_pin_hash then
      raise exception 'PIN이 맞지 않습니다.';
    end if;
  end if;

  v_nick := coalesce(nullif(btrim(coalesce(p_nickname, '')), ''), '친구');

  insert into public.members (room_id, user_id, nickname, role)
  values (v_room.id, auth.uid(), v_nick, 'member')
  on conflict (room_id, user_id) do update set nickname = excluded.nickname;

  return query
    select r.id, r.name, r.description, r.emoji, r.invite_code, r.leader_name, r.created_at
    from public.rooms r where r.id = v_room.id;
end;
$$;

-- -------------------------------------------------------------
-- 6. 초대 코드 새로 만들기 (모임장만)
-- -------------------------------------------------------------
create or replace function public.regenerate_code(p_room uuid)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_leader(p_room) then
    raise exception '모임장만 초대 코드를 바꿀 수 있습니다.';
  end if;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.rooms rr where rr.invite_code = v_code);
  end loop;
  update public.rooms set invite_code = v_code where id = p_room;
  return v_code;
end;
$$;

-- -------------------------------------------------------------
-- 7. 권한 (함수 실행 / 테이블 접근)
-- -------------------------------------------------------------
revoke all on function public.create_room(text, text, text, text, text) from public;
revoke all on function public.join_room(text, text, text) from public;
revoke all on function public.peek_room(text) from public;
revoke all on function public.regenerate_code(uuid) from public;

grant execute on function public.create_room(text, text, text, text, text) to authenticated;
grant execute on function public.join_room(text, text, text) to authenticated;
grant execute on function public.peek_room(text) to anon, authenticated;
grant execute on function public.regenerate_code(uuid) to authenticated;
grant execute on function public.is_member(uuid) to anon, authenticated;
grant execute on function public.is_leader(uuid) to anon, authenticated;

grant select, insert, update, delete on public.books to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
grant select, insert, update, delete on public.reactions to authenticated;
grant select, insert, update, delete on public.media to authenticated;

-- rooms/members 는 컬럼 단위로만 열어 줍니다.
-- (PIN 해시는 아무도 읽을 수 없고, role 은 본인이 바꿀 수 없습니다. 생성은 함수로만.)
revoke all on public.rooms from anon, authenticated;
grant select (id, name, description, emoji, invite_code, leader_name, created_at) on public.rooms to authenticated;
grant update (name, description, emoji, invite_code) on public.rooms to authenticated;
grant delete on public.rooms to authenticated;

revoke all on public.members from anon, authenticated;
grant select (id, room_id, user_id, nickname, role, joined_at) on public.members to authenticated;
grant update (nickname) on public.members to authenticated;
grant delete on public.members to authenticated;

-- -------------------------------------------------------------
-- 8. RLS
-- -------------------------------------------------------------
alter table public.rooms     enable row level security;
alter table public.members   enable row level security;
alter table public.books     enable row level security;
alter table public.entries   enable row level security;
alter table public.reactions enable row level security;
alter table public.media     enable row level security;

-- rooms: 멤버만 읽기, 모임장만 수정/삭제 (생성은 create_room 함수로만)
drop policy if exists rooms_select on public.rooms;
create policy rooms_select on public.rooms
  for select to authenticated
  using (public.is_member(id));

drop policy if exists rooms_update on public.rooms;
create policy rooms_update on public.rooms
  for update to authenticated
  using (public.is_leader(id))
  with check (public.is_leader(id));

drop policy if exists rooms_delete on public.rooms;
create policy rooms_delete on public.rooms
  for delete to authenticated
  using (public.is_leader(id));

-- members: 같은 모임 멤버끼리 보임, 내 이름은 내가, 내 행은 나(또는 모임장)가 정리
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select to authenticated
  using (public.is_member(room_id));

drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists members_delete on public.members;
create policy members_delete on public.members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_leader(room_id));

-- books
drop policy if exists books_select on public.books;
create policy books_select on public.books
  for select to authenticated
  using (public.is_member(room_id));

drop policy if exists books_insert on public.books;
create policy books_insert on public.books
  for insert to authenticated
  with check (public.is_member(room_id) and created_by = auth.uid());

drop policy if exists books_update on public.books;
create policy books_update on public.books
  for update to authenticated
  using (public.is_member(room_id) and (created_by = auth.uid() or public.is_leader(room_id)))
  with check (public.is_member(room_id));

drop policy if exists books_delete on public.books;
create policy books_delete on public.books
  for delete to authenticated
  using (public.is_member(room_id) and (created_by = auth.uid() or public.is_leader(room_id)));

-- entries
drop policy if exists entries_select on public.entries;
create policy entries_select on public.entries
  for select to authenticated
  using (public.is_member(room_id));

drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries
  for insert to authenticated
  with check (public.is_member(room_id) and user_id = auth.uid());

drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists entries_delete on public.entries;
create policy entries_delete on public.entries
  for delete to authenticated
  using (user_id = auth.uid() or public.is_leader(room_id));

-- reactions
drop policy if exists reactions_select on public.reactions;
create policy reactions_select on public.reactions
  for select to authenticated
  using (public.is_member(room_id));

drop policy if exists reactions_insert on public.reactions;
create policy reactions_insert on public.reactions
  for insert to authenticated
  with check (public.is_member(room_id) and user_id = auth.uid());

drop policy if exists reactions_delete on public.reactions;
create policy reactions_delete on public.reactions
  for delete to authenticated
  using (user_id = auth.uid());

-- media
drop policy if exists media_select on public.media;
create policy media_select on public.media
  for select to authenticated
  using (public.is_member(room_id));

drop policy if exists media_insert on public.media;
create policy media_insert on public.media
  for insert to authenticated
  with check (public.is_member(room_id) and user_id = auth.uid());

drop policy if exists media_delete on public.media;
create policy media_delete on public.media
  for delete to authenticated
  using (user_id = auth.uid() or public.is_leader(room_id));

-- -------------------------------------------------------------
-- 9. 사진·녹음 저장소 (Storage)
--    공개 읽기 버킷입니다. 파일 경로에 모임 UUID + 임의 UUID가 들어가
--    링크를 모르면 접근하기 어렵고, 올리기·지우기는 모임 멤버만 됩니다.
-- -------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('reading-club-media', 'reading-club-media', true)
on conflict (id) do update set public = true;

drop policy if exists rc_media_read on storage.objects;
create policy rc_media_read on storage.objects
  for select using (bucket_id = 'reading-club-media');

drop policy if exists rc_media_insert on storage.objects;
create policy rc_media_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'reading-club-media'
    and public.is_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists rc_media_update on storage.objects;
create policy rc_media_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'reading-club-media'
    and public.is_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists rc_media_delete on storage.objects;
create policy rc_media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'reading-club-media'
    and public.is_member(((storage.foldername(name))[1])::uuid)
  );

-- -------------------------------------------------------------
-- 10. 실시간 동기화 (여러 기기에서 바로 반영)
-- -------------------------------------------------------------
alter table public.books     replica identity full;
alter table public.entries   replica identity full;
alter table public.reactions replica identity full;
alter table public.media     replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.books;
exception when others then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.entries;
exception when others then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.reactions;
exception when others then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.media;
exception when others then null; end $$;

-- 끝.
