-- =============================================================
--  책갈피 v2 (독서 인증 · 동물 친구 꾸미기 · 선생님 미션) — Supabase 마이그레이션
--  Supabase 대시보드 → SQL Editor 또는 Management API(query)로 이 파일 전체를 실행하세요.
--  여러 번 실행해도 안전합니다. 기존 v1 테이블(rooms/members/books/entries/reactions/media)은
--  건드리지 않고 그대로 둡니다.
--  ※ 이 파일에는 비밀 코드 원문이 없습니다(해시만 저장).
-- =============================================================

-- (pgcrypto 불필요: gen_random_uuid · sha256 은 PostgreSQL 내장 함수를 씁니다)

-- -------------------------------------------------------------
-- 1. 테이블
-- -------------------------------------------------------------
create table if not exists public.rc_profiles (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  nickname      text not null check (char_length(btrim(nickname)) between 1 and 12),
  level         text not null check (level in ('elementary', 'middle')),
  teacher_name  text not null default '' check (char_length(teacher_name) <= 20),
  animal        text not null default 'cat' check (animal in ('cat','dog','rabbit','bear','fox','panda','penguin','chick')),
  points        int  not null default 0 check (points >= 0),
  earned_points int  not null default 0 check (earned_points >= 0),
  owned         jsonb not null default '[]'::jsonb,
  equipped      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists rc_profiles_nickname_lower_uidx on public.rc_profiles (lower(btrim(nickname)));

create table if not exists public.rc_items (
  id    text primary key,
  slot  text not null check (slot in ('hat','glasses','neck','prop','bg')),
  name  text not null,
  price int  not null check (price >= 0),
  sort  int  not null default 0
);

create table if not exists public.rc_teachers (
  name       text primary key check (char_length(btrim(name)) between 1 and 20),
  code_hash  text not null,
  is_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.rc_teacher_attempts (
  name         text primary key,
  fails        int not null default 0,
  locked_until timestamptz
);

create table if not exists public.rc_entries (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.rc_profiles(user_id) on delete cascade,
  book_title         text not null check (char_length(btrim(book_title)) between 1 and 120),
  book_author        text not null default '' check (char_length(book_author) <= 80),
  cover_url          text,
  cover_color        text not null default '#F2D3A7',
  sentence           text not null default '' check (char_length(sentence) <= 300),
  review             text not null check (char_length(btrim(review)) between 1 and 3000),
  char_count         int not null default 0,
  points_awarded     int not null default 0,
  status             text not null default 'active' check (status in ('active','rejected')),
  reject_reason      text not null default '',
  rejected_by        text not null default '',
  rejected_at        timestamptz,
  teacher_comment    text not null default '',
  teacher_comment_by text not null default '',
  teacher_comment_at timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists rc_entries_created_idx on public.rc_entries (created_at desc);
create index if not exists rc_entries_user_idx    on public.rc_entries (user_id, created_at desc);
create unique index if not exists rc_entries_unique_book_uidx
  on public.rc_entries (user_id, lower(btrim(book_title))) where status = 'active';

create table if not exists public.rc_comments (
  id             uuid primary key default gen_random_uuid(),
  entry_id       uuid not null references public.rc_entries(id) on delete cascade,
  user_id        uuid not null references public.rc_profiles(user_id) on delete cascade,
  body           text not null check (char_length(btrim(body)) between 1 and 200),
  points_awarded int not null default 0,
  created_at     timestamptz not null default now()
);
create index if not exists rc_comments_entry_idx on public.rc_comments (entry_id, created_at);
create index if not exists rc_comments_user_idx  on public.rc_comments (user_id, created_at desc);

create table if not exists public.rc_reactions (
  id         uuid primary key default gen_random_uuid(),
  entry_id   uuid not null references public.rc_entries(id) on delete cascade,
  user_id    uuid not null references public.rc_profiles(user_id) on delete cascade,
  emoji      text not null check (emoji in ('❤️','👍','✨')),
  created_at timestamptz not null default now(),
  unique (entry_id, user_id, emoji)
);
create index if not exists rc_reactions_entry_idx on public.rc_reactions (entry_id);

create table if not exists public.rc_point_log (
  id         bigserial primary key,
  user_id    uuid not null references public.rc_profiles(user_id) on delete cascade,
  delta      int not null,
  reason     text not null,
  ref_id     uuid,
  created_at timestamptz not null default now()
);
create index if not exists rc_point_log_user_idx on public.rc_point_log (user_id, created_at desc);

-- 담당 선생님 보상 미션
create table if not exists public.rc_rewards (
  id           uuid primary key default gen_random_uuid(),
  teacher_name text not null,
  goal_type    text not null check (goal_type in ('books','points')),
  goal_value   int  not null check (goal_value between 1 and 100000),
  title        text not null check (char_length(btrim(title)) between 1 and 60),
  memo         text not null default '' check (char_length(memo) <= 120),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists rc_rewards_teacher_idx on public.rc_rewards (teacher_name, created_at desc);

create table if not exists public.rc_reward_claims (
  reward_id  uuid not null references public.rc_rewards(id) on delete cascade,
  user_id    uuid not null references public.rc_profiles(user_id) on delete cascade,
  claimed_at timestamptz not null default now(),
  claimed_by text not null default '',
  primary key (reward_id, user_id)
);

-- -------------------------------------------------------------
-- 2. 기본 데이터 (상점 아이템 · 관리자 선생님)
--    ※ 앱 characters.js 의 RC_CHAR.ITEMS 와 같은 id·이름·가격입니다.
-- -------------------------------------------------------------
insert into public.rc_items (id, slot, name, price, sort) values
  ('bg_mint','bg','민트',60,1), ('bg_butter','bg','버터',60,2), ('bg_sky','bg','하늘',60,3), ('bg_peach','bg','피치',60,4),
  ('bg_bookshelf','bg','책장',120,5), ('bg_spring','bg','봄꽃',120,6), ('bg_night','bg','별밤',120,7), ('bg_cloud','bg','구름하늘',120,8),
  ('bg_stadium','bg','야구장',130,9),
  ('hat_ribbon','hat','리본',80,11), ('hat_flower','hat','꽃핀',80,12), ('hat_beret','hat','베레모',100,13),
  ('hat_crown','hat','왕관',150,14), ('hat_grad','hat','학사모',180,15), ('hat_baseball','hat','야구 모자',90,16),
  ('gl_round','glasses','동글안경',80,21), ('gl_sun','glasses','선글라스',100,22), ('gl_star','glasses','별안경',120,23),
  ('neck_scarf','neck','스카프',90,31), ('neck_tie','neck','넥타이',90,32), ('neck_cape','neck','망토',130,33),
  ('prop_pencil','prop','연필',60,41), ('prop_book','prop','책',70,42), ('prop_bouquet','prop','꽃다발',130,43), ('prop_wand','prop','별지팡이',150,44),
  ('prop_bat','prop','야구 배트',100,45), ('prop_ball','prop','야구공',80,46)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price, sort = excluded.sort;

-- 관리자 이지영 선생님 (기본 코드의 sha256 해시. 원문은 저장소에 없습니다.)
insert into public.rc_teachers (name, code_hash, is_admin)
values ('이지영', 'sha256$807eb2c448c3$05b750ea80cc779e0027cf2cb928fdf5f570a7b8bf484b35234f8387a233cee5', true)
on conflict (name) do nothing;

-- -------------------------------------------------------------
-- 3. 도우미 함수
-- -------------------------------------------------------------
create or replace function public.rc_char_count(p_text text)
returns int language sql immutable
as $$
  select char_length(regexp_replace(coalesce(p_text, ''), '[[:space:]]', '', 'g'))
$$;

-- 선생님 이름 + 코드 확인 (실패 시 name 이 null 인 행)
create or replace function public.rc_check_teacher(p_name text, p_code text)
returns public.rc_teachers
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_t public.rc_teachers;
begin
  select * into v_t from public.rc_teachers where name = btrim(coalesce(p_name, ''));
  if v_t.name is null then
    return v_t;
  end if;
  if encode(sha256(convert_to(split_part(v_t.code_hash, '$', 2) || ':' || btrim(coalesce(p_code, '')), 'UTF8')), 'hex')
     <> split_part(v_t.code_hash, '$', 3) then
    return null;
  end if;
  return v_t;
end $$;

-- 코드 확인 후 실패하면 예외 (선생님용 RPC 내부에서 사용)
create or replace function public.rc_require_teacher(p_name text, p_code text)
returns public.rc_teachers
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_t public.rc_teachers;
begin
  v_t := public.rc_check_teacher(p_name, p_code);
  if v_t.name is null then
    raise exception '선생님 이름이나 코드가 맞지 않아요.';
  end if;
  return v_t;
end $$;

-- 선생님 목록 (이름·관리자 여부만 공개, 코드 해시는 비공개)
create or replace function public.rc_teacher_list()
returns table (name text, is_admin boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select t.name, t.is_admin from public.rc_teachers t order by t.is_admin desc, t.name asc
$$;

-- -------------------------------------------------------------
-- 4. 프로필
-- -------------------------------------------------------------
create or replace function public.rc_create_profile(
  p_nickname     text,
  p_level        text,
  p_animal       text default 'cat',
  p_teacher_name text default ''
)
returns public.rc_profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_nick    text;
  v_teacher text;
  v_row     public.rc_profiles;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  if exists (select 1 from public.rc_profiles where user_id = v_uid) then
    raise exception '이미 내 프로필이 있어요.';
  end if;
  v_nick := btrim(coalesce(p_nickname, ''));
  if char_length(v_nick) < 1 or char_length(v_nick) > 12 then
    raise exception '이름은 1~12글자로 써 주세요.';
  end if;
  if p_level not in ('elementary', 'middle') then
    raise exception '초등·중등 중에서 골라 주세요.';
  end if;
  if coalesce(p_animal, '') not in ('cat','dog','rabbit','bear','fox','panda','penguin','chick') then
    raise exception '동물 친구를 골라 주세요.';
  end if;
  v_teacher := btrim(coalesce(p_teacher_name, ''));
  if v_teacher <> '' and not exists (select 1 from public.rc_teachers t where t.name = v_teacher) then
    raise exception '등록된 선생님 이름이 아니에요.';
  end if;
  if exists (select 1 from public.rc_profiles where lower(btrim(nickname)) = lower(v_nick)) then
    raise exception '이미 같은 이름을 쓰는 친구가 있어요. 다른 이름으로 해 주세요.';
  end if;
  insert into public.rc_profiles (user_id, nickname, level, teacher_name, animal)
  values (v_uid, v_nick, p_level, v_teacher, p_animal)
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.rc_update_profile(
  p_nickname     text,
  p_level        text,
  p_teacher_name text,
  p_animal       text
)
returns public.rc_profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_nick    text;
  v_teacher text;
  v_row     public.rc_profiles;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  v_nick := btrim(coalesce(p_nickname, ''));
  if char_length(v_nick) < 1 or char_length(v_nick) > 12 then
    raise exception '이름은 1~12글자로 써 주세요.';
  end if;
  if p_level not in ('elementary', 'middle') then
    raise exception '초등·중등 중에서 골라 주세요.';
  end if;
  if coalesce(p_animal, '') not in ('cat','dog','rabbit','bear','fox','panda','penguin','chick') then
    raise exception '동물 친구를 골라 주세요.';
  end if;
  v_teacher := btrim(coalesce(p_teacher_name, ''));
  if v_teacher <> '' and not exists (select 1 from public.rc_teachers t where t.name = v_teacher) then
    raise exception '등록된 선생님 이름이 아니에요.';
  end if;
  if exists (select 1 from public.rc_profiles where lower(btrim(nickname)) = lower(v_nick) and user_id <> v_uid) then
    raise exception '이미 같은 이름을 쓰는 친구가 있어요. 다른 이름으로 해 주세요.';
  end if;
  update public.rc_profiles
     set nickname = v_nick, level = p_level, teacher_name = v_teacher, animal = p_animal, updated_at = now()
   where user_id = v_uid
   returning * into v_row;
  if v_row.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  return v_row;
end $$;

-- -------------------------------------------------------------
-- 5. 독서 인증 (소감 글자수 검증 · 포인트 적립)
--    +100P · 기억에 남는 문장 +20P · 길게 쓰기 보너스 +30P(초등 150자↑ / 중등 250자↑)
-- -------------------------------------------------------------
create or replace function public.rc_submit_entry(
  p_title       text,
  p_author      text default '',
  p_cover_url   text default null,
  p_cover_color text default '#F2D3A7',
  p_sentence    text default '',
  p_review      text default ''
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_p        public.rc_profiles;
  v_title    text;
  v_author   text;
  v_sentence text;
  v_review   text;
  v_count    int;
  v_min      int;
  v_bonus_at int;
  v_sent_pts int := 0;
  v_bonus    int := 0;
  v_pts      int := 100;
  v_norm     text;
  v_row      public.rc_entries;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  v_title    := btrim(coalesce(p_title, ''));
  v_author   := left(btrim(coalesce(p_author, '')), 80);
  v_sentence := btrim(coalesce(p_sentence, ''));
  v_review   := btrim(coalesce(p_review, ''));

  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception '책 제목을 입력해 주세요.';
  end if;
  if char_length(v_sentence) > 300 then
    raise exception '기억에 남는 문장은 300자까지 쓸 수 있어요.';
  end if;
  if char_length(v_review) > 3000 then
    raise exception '소감은 3000자까지 쓸 수 있어요.';
  end if;

  v_count := public.rc_char_count(v_review);
  if v_p.level = 'elementary' then v_min := 80;  v_bonus_at := 150;
  else                             v_min := 150; v_bonus_at := 250; end if;
  if v_count < v_min then
    raise exception '소감을 %자 이상 써 주세요. (지금 %자)', v_min, v_count;
  end if;

  if exists (select 1 from public.rc_entries e
              where e.user_id = v_uid and e.status = 'active'
                and lower(btrim(e.book_title)) = lower(v_title)) then
    raise exception '이미 내 책장에 있는 책이에요. 다른 책으로 인증해 주세요.';
  end if;

  v_norm := lower(regexp_replace(v_review, '[[:space:]]', '', 'g'));
  if exists (select 1 from public.rc_entries e
              where e.user_id = v_uid
                and lower(regexp_replace(e.review, '[[:space:]]', '', 'g')) = v_norm) then
    raise exception '전에 쓴 소감과 똑같아요. 이번 책에서 느낀 점을 새로 써 주세요.';
  end if;

  if v_sentence <> '' then v_sent_pts := 20; end if;
  if v_count >= v_bonus_at then v_bonus := 30; end if;
  v_pts := 100 + v_sent_pts + v_bonus;

  insert into public.rc_entries
    (user_id, book_title, book_author, cover_url, cover_color, sentence, review, char_count, points_awarded)
  values
    (v_uid, v_title, v_author, nullif(left(coalesce(p_cover_url, ''), 400000), ''),
     coalesce(nullif(btrim(coalesce(p_cover_color, '')), ''), '#F2D3A7'),
     v_sentence, v_review, v_count, v_pts)
  returning * into v_row;

  update public.rc_profiles
     set points = points + v_pts, earned_points = earned_points + v_pts, updated_at = now()
   where user_id = v_uid;

  insert into public.rc_point_log (user_id, delta, reason, ref_id)
  values (v_uid, v_pts, 'entry', v_row.id);

  return jsonb_build_object(
    'entry_id', v_row.id, 'char_count', v_count, 'points', v_pts,
    'base', 100, 'sentence', v_sent_pts, 'bonus', v_bonus
  );
end $$;

-- -------------------------------------------------------------
-- 6. 친구 댓글 (+5P · 하루 최대 5회 · 같은 문구 두 번 금지 · 하루 20개까지)
-- -------------------------------------------------------------
create or replace function public.rc_add_comment(p_entry_id uuid, p_body text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_p         public.rc_profiles;
  v_e         public.rc_entries;
  v_body      text;
  v_day_start timestamptz;
  v_rewarded  int;
  v_today     int;
  v_pts       int := 0;
  v_c         public.rc_comments;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null or v_e.status <> 'active' then
    raise exception '지금은 댓글을 달 수 없는 글이에요.';
  end if;
  if v_e.user_id = v_uid then
    raise exception '내 인증 글에는 댓글을 달 수 없어요.';
  end if;

  v_body := btrim(coalesce(p_body, ''));
  if char_length(v_body) < 1 then raise exception '댓글을 써 주세요.'; end if;
  if char_length(v_body) > 200 then raise exception '댓글은 200자까지 쓸 수 있어요.'; end if;

  if exists (select 1 from public.rc_comments c
              where c.user_id = v_uid and lower(btrim(c.body)) = lower(v_body)) then
    raise exception '같은 댓글은 두 번 달 수 없어요.';
  end if;

  v_day_start := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  select count(*) into v_today from public.rc_comments
   where user_id = v_uid and created_at >= v_day_start;
  if v_today >= 20 then
    raise exception '오늘은 댓글을 충분히 달았어요. 내일 또 응원해 주세요.';
  end if;

  select count(*) into v_rewarded from public.rc_comments
   where user_id = v_uid and created_at >= v_day_start and points_awarded > 0;
  if v_rewarded < 5 then v_pts := 5; end if;

  insert into public.rc_comments (entry_id, user_id, body, points_awarded)
  values (p_entry_id, v_uid, v_body, v_pts)
  returning * into v_c;

  if v_pts > 0 then
    update public.rc_profiles
       set points = points + v_pts, earned_points = earned_points + v_pts, updated_at = now()
     where user_id = v_uid;
    insert into public.rc_point_log (user_id, delta, reason, ref_id)
    values (v_uid, v_pts, 'comment', v_c.id);
  end if;

  return jsonb_build_object(
    'id', v_c.id, 'entry_id', v_c.entry_id, 'user_id', v_c.user_id, 'body', v_c.body,
    'points_awarded', v_c.points_awarded, 'created_at', v_c.created_at,
    'points', v_pts, 'rewarded_today', v_rewarded + (case when v_pts > 0 then 1 else 0 end), 'daily_max', 5
  );
end $$;

-- -------------------------------------------------------------
-- 7. 이모지 공감 토글
-- -------------------------------------------------------------
create or replace function public.rc_toggle_reaction(p_entry_id uuid, p_emoji text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_e      public.rc_entries;
  v_n      int;
  v_active boolean;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  if coalesce(p_emoji, '') not in ('❤️','👍','✨') then
    raise exception '지원하지 않는 공감이에요.';
  end if;
  if not exists (select 1 from public.rc_profiles where user_id = v_uid) then
    raise exception '먼저 내 프로필을 만들어 주세요.';
  end if;
  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null or v_e.status <> 'active' then
    raise exception '지금은 공감할 수 없는 글이에요.';
  end if;

  delete from public.rc_reactions
   where entry_id = p_entry_id and user_id = v_uid and emoji = p_emoji;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    v_active := false;
  else
    insert into public.rc_reactions (entry_id, user_id, emoji) values (p_entry_id, v_uid, p_emoji);
    v_active := true;
  end if;
  return jsonb_build_object('entry_id', p_entry_id, 'emoji', p_emoji, 'active', v_active);
end $$;

-- -------------------------------------------------------------
-- 8. 꾸미기 상점 · 착용
-- -------------------------------------------------------------
create or replace function public.rc_buy_item(p_item_id text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_it  public.rc_items;
  v_p   public.rc_profiles;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  select * into v_it from public.rc_items where id = p_item_id;
  if v_it.id is null then raise exception '없는 상품이에요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid for update;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  if v_p.owned ? p_item_id then raise exception '이미 가지고 있는 아이템이에요.'; end if;
  if v_p.points < v_it.price then
    raise exception '포인트가 %P 부족해요.', v_it.price - v_p.points;
  end if;

  update public.rc_profiles
     set points = points - v_it.price,
         owned = owned || to_jsonb(p_item_id),
         updated_at = now()
   where user_id = v_uid
   returning * into v_p;

  insert into public.rc_point_log (user_id, delta, reason)
  values (v_uid, -v_it.price, 'shop:' || v_it.id);

  return to_jsonb(v_p);
end $$;

create or replace function public.rc_equip(p_slot text, p_item_id text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_p   public.rc_profiles;
  v_it  public.rc_items;
  v_eq  jsonb;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  if coalesce(p_slot, '') not in ('hat','glasses','neck','prop','bg') then
    raise exception '알 수 없는 슬롯이에요.';
  end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  if nullif(btrim(coalesce(p_item_id, '')), '') is null then
    v_eq := coalesce(v_p.equipped, '{}'::jsonb) - p_slot;
  else
    select * into v_it from public.rc_items where id = p_item_id;
    if v_it.id is null or v_it.slot <> p_slot then
      raise exception '이 자리에 맞지 않는 아이템이에요.';
    end if;
    if not (coalesce(v_p.owned, '[]'::jsonb) ? p_item_id) then
      raise exception '아직 가지고 있지 않은 아이템이에요.';
    end if;
    v_eq := jsonb_set(coalesce(v_p.equipped, '{}'::jsonb), array[p_slot], to_jsonb(p_item_id), true);
  end if;

  update public.rc_profiles set equipped = v_eq, updated_at = now() where user_id = v_uid;
  return v_eq;
end $$;

-- -------------------------------------------------------------
-- 9. 명예의 전당
-- -------------------------------------------------------------
create or replace function public.rc_leaderboard(
  p_period  text default 'all',
  p_metric  text default 'books',
  p_teacher text default null
)
returns table (
  rank         bigint,
  user_id      uuid,
  nickname     text,
  level        text,
  teacher_name text,
  animal       text,
  equipped     jsonb,
  books        int,
  points       bigint
)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  v_period text := case when p_period = 'month' then 'month' else 'all' end;
  v_metric text := case when p_metric = 'points' then 'points' else 'books' end;
begin
  return query
  with ent as (
    select e.user_id,
      case when v_period = 'month'
           then count(*) filter (where e.status = 'active' and e.created_at >= v_month_start)
           else count(*) filter (where e.status = 'active') end as books
    from public.rc_entries e
    group by e.user_id
  ), plog as (
    select l.user_id,
      sum(l.delta) filter (where l.delta > 0 and l.created_at >= v_month_start) as pts_month
    from public.rc_point_log l
    group by l.user_id
  ), base as (
    select pr.user_id, pr.nickname, pr.level, pr.teacher_name, pr.animal, pr.equipped,
      coalesce(ent.books, 0)::int as books,
      case when v_period = 'month' then coalesce(plog.pts_month, 0)::bigint else pr.earned_points::bigint end as points
    from public.rc_profiles pr
    left join ent  on ent.user_id  = pr.user_id
    left join plog on plog.user_id = pr.user_id
    where (p_teacher is null or btrim(p_teacher) = '' or pr.teacher_name = btrim(p_teacher))
      and (coalesce(ent.books, 0) > 0
           or (case when v_period = 'month' then coalesce(plog.pts_month, 0) else pr.earned_points end) > 0)
  ), ranked as (
    select b.*,
      rank() over (order by case when v_metric = 'points' then b.points else b.books::bigint end desc) as rnk
    from base b
  )
  select r.rnk, r.user_id, r.nickname, r.level, r.teacher_name, r.animal, r.equipped, r.books, r.points
  from ranked r
  where (v_metric = 'points' and r.points > 0) or (v_metric = 'books' and r.books > 0)
  order by r.rnk asc,
           case when v_metric = 'points' then r.points else r.books::bigint end desc,
           r.nickname asc;
end $$;

-- -------------------------------------------------------------
-- 10. 담당 선생님 보상 미션 — 학생 화면 (내 담당 선생님 것만)
-- -------------------------------------------------------------
create or replace function public.rc_my_rewards()
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_p     public.rc_profiles;
  v_books int;
  v_res   jsonb;
begin
  if v_uid is null then return '[]'::jsonb; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null or btrim(v_p.teacher_name) = '' then
    return '[]'::jsonb;
  end if;
  select count(*) into v_books from public.rc_entries where user_id = v_uid and status = 'active';

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'title', r.title, 'memo', r.memo,
      'goal_type', r.goal_type, 'goal_value', r.goal_value,
      'current', case when r.goal_type = 'books' then v_books else v_p.earned_points end,
      'achieved', (case when r.goal_type = 'books' then v_books else v_p.earned_points end) >= r.goal_value,
      'claimed_at', c.claimed_at,
      'created_at', r.created_at
    ) order by r.goal_value asc, r.created_at asc), '[]'::jsonb)
    into v_res
  from public.rc_rewards r
  left join public.rc_reward_claims c on c.reward_id = r.id and c.user_id = v_uid
  where r.teacher_name = v_p.teacher_name;

  return v_res;
end $$;

-- -------------------------------------------------------------
-- 11. 선생님 모드 (이름 + 코드로 진입)
-- -------------------------------------------------------------
create or replace function public.rc_teacher_login(p_name text, p_code text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_att  public.rc_teacher_attempts;
  v_t    public.rc_teachers;
begin
  select * into v_att from public.rc_teacher_attempts where name = v_name;
  if v_att.locked_until is not null and v_att.locked_until > now() then
    return jsonb_build_object('ok', false, 'message', '코드를 여러 번 틀렸어요. 잠시 뒤에 다시 시도해 주세요.');
  end if;
  v_t := public.rc_check_teacher(v_name, p_code);
  if v_t.name is null then
    insert into public.rc_teacher_attempts (name, fails, locked_until) values (v_name, 1, null)
    on conflict (name) do update
      set fails = public.rc_teacher_attempts.fails + 1,
          locked_until = case when public.rc_teacher_attempts.fails + 1 >= 5
                              then now() + interval '10 minutes' else null end;
    return jsonb_build_object('ok', false, 'message', '선생님 이름이나 코드가 맞지 않아요.');
  end if;
  delete from public.rc_teacher_attempts where name = v_name;
  return jsonb_build_object('ok', true, 'name', v_t.name, 'is_admin', v_t.is_admin);
end $$;

create or replace function public.rc_teacher_dashboard(p_name text, p_code text)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_t       public.rc_teachers;
  v_students jsonb;
  v_entries  jsonb;
  v_rewards  jsonb;
begin
  v_t := public.rc_require_teacher(p_name, p_code);

  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', s.user_id, 'nickname', s.nickname, 'level', s.level, 'teacher_name', s.teacher_name,
      'animal', s.animal, 'equipped', s.equipped, 'points', s.points, 'earned_points', s.earned_points,
      'books', s.books, 'last_entry_at', s.last_entry_at
    ) order by s.books desc, s.nickname asc), '[]'::jsonb)
    into v_students
  from (
    select pr.*,
      (select count(*) from public.rc_entries e where e.user_id = pr.user_id and e.status = 'active')::int as books,
      (select max(e.created_at) from public.rc_entries e where e.user_id = pr.user_id) as last_entry_at
    from public.rc_profiles pr
    where v_t.is_admin or pr.teacher_name = v_t.name
  ) s;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'user_id', e.user_id, 'book_title', e.book_title, 'book_author', e.book_author,
      'cover_url', e.cover_url, 'cover_color', e.cover_color, 'sentence', e.sentence, 'review', e.review,
      'char_count', e.char_count, 'points_awarded', e.points_awarded, 'status', e.status,
      'reject_reason', e.reject_reason, 'rejected_by', e.rejected_by, 'rejected_at', e.rejected_at,
      'teacher_comment', e.teacher_comment, 'teacher_comment_by', e.teacher_comment_by, 'teacher_comment_at', e.teacher_comment_at,
      'created_at', e.created_at,
      'nickname', pr.nickname, 'level', pr.level, 'animal', pr.animal, 'equipped', pr.equipped, 'teacher_name', pr.teacher_name,
      'comment_count', (select count(*) from public.rc_comments c where c.entry_id = e.id),
      'reaction_count', (select count(*) from public.rc_reactions r where r.entry_id = e.id)
    ) order by e.created_at desc), '[]'::jsonb)
    into v_entries
  from public.rc_entries e
  join public.rc_profiles pr on pr.user_id = e.user_id
  where v_t.is_admin or pr.teacher_name = v_t.name;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'teacher_name', r.teacher_name, 'goal_type', r.goal_type, 'goal_value', r.goal_value,
      'title', r.title, 'memo', r.memo, 'created_at', r.created_at, 'updated_at', r.updated_at,
      'students', coalesce((
        select jsonb_agg(jsonb_build_object(
            'user_id', pr.user_id, 'nickname', pr.nickname, 'level', pr.level,
            'animal', pr.animal, 'equipped', pr.equipped,
            'current', case when r.goal_type = 'books'
                            then (select count(*) from public.rc_entries e where e.user_id = pr.user_id and e.status = 'active')::bigint
                            else pr.earned_points::bigint end,
            'claimed_at', c.claimed_at, 'claimed_by', c.claimed_by
          ) order by pr.nickname asc)
        from public.rc_profiles pr
        left join public.rc_reward_claims c on c.reward_id = r.id and c.user_id = pr.user_id
        where pr.teacher_name = r.teacher_name
          and (case when r.goal_type = 'books'
                    then (select count(*) from public.rc_entries e where e.user_id = pr.user_id and e.status = 'active')::bigint
                    else pr.earned_points::bigint end) >= r.goal_value
      ), '[]'::jsonb)
    ) order by r.created_at desc), '[]'::jsonb)
    into v_rewards
  from public.rc_rewards r
  where r.teacher_name = v_t.name;

  return jsonb_build_object(
    'teacher', jsonb_build_object('name', v_t.name, 'is_admin', v_t.is_admin),
    'students', v_students, 'entries', v_entries, 'rewards', v_rewards
  );
end $$;

create or replace function public.rc_teacher_comment(p_name text, p_code text, p_entry_id uuid, p_comment text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t      public.rc_teachers;
  v_e      public.rc_entries;
  v_author public.rc_profiles;
  v_comment text;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null then raise exception '인증 글을 찾을 수 없어요.'; end if;
  select * into v_author from public.rc_profiles where user_id = v_e.user_id;
  if not v_t.is_admin and v_author.teacher_name <> v_t.name then
    raise exception '담당 학생의 글에만 코멘트할 수 있어요.';
  end if;
  v_comment := btrim(coalesce(p_comment, ''));
  if char_length(v_comment) > 300 then raise exception '코멘트는 300자까지 쓸 수 있어요.'; end if;

  update public.rc_entries
     set teacher_comment = v_comment,
         teacher_comment_by = case when v_comment = '' then '' else v_t.name end,
         teacher_comment_at = case when v_comment = '' then null else now() end
   where id = p_entry_id
   returning * into v_e;

  return jsonb_build_object('id', v_e.id, 'teacher_comment', v_e.teacher_comment,
    'teacher_comment_by', v_e.teacher_comment_by, 'teacher_comment_at', v_e.teacher_comment_at);
end $$;

create or replace function public.rc_teacher_reject(p_name text, p_code text, p_entry_id uuid, p_reason text default '')
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t      public.rc_teachers;
  v_e      public.rc_entries;
  v_author public.rc_profiles;
  v_reason text;
  v_delta  int;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null then raise exception '인증 글을 찾을 수 없어요.'; end if;
  select * into v_author from public.rc_profiles where user_id = v_e.user_id;
  if not v_t.is_admin and v_author.teacher_name <> v_t.name then
    raise exception '담당 학생의 글만 반려할 수 있어요.';
  end if;
  if v_e.status = 'rejected' then raise exception '이미 반려된 글이에요.'; end if;
  v_reason := left(btrim(coalesce(p_reason, '')), 200);
  v_delta := v_e.points_awarded;

  update public.rc_entries
     set status = 'rejected', reject_reason = v_reason, rejected_by = v_t.name, rejected_at = now()
   where id = p_entry_id
   returning * into v_e;

  update public.rc_profiles
     set points = greatest(0, points - v_delta),
         earned_points = greatest(0, earned_points - v_delta),
         updated_at = now()
   where user_id = v_e.user_id;

  insert into public.rc_point_log (user_id, delta, reason, ref_id)
  values (v_e.user_id, -v_delta, 'rejected', v_e.id);

  return jsonb_build_object('id', v_e.id, 'status', v_e.status, 'reject_reason', v_e.reject_reason,
    'rejected_by', v_e.rejected_by, 'rejected_at', v_e.rejected_at);
end $$;

create or replace function public.rc_teacher_restore(p_name text, p_code text, p_entry_id uuid)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t      public.rc_teachers;
  v_e      public.rc_entries;
  v_author public.rc_profiles;
  v_delta  int;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null then raise exception '인증 글을 찾을 수 없어요.'; end if;
  select * into v_author from public.rc_profiles where user_id = v_e.user_id;
  if not v_t.is_admin and v_author.teacher_name <> v_t.name then
    raise exception '담당 학생의 글만 되돌릴 수 있어요.';
  end if;
  if v_e.status = 'active' then raise exception '이미 다시 살아 있는 글이에요.'; end if;
  v_delta := v_e.points_awarded;

  begin
    update public.rc_entries
       set status = 'active', reject_reason = '', rejected_by = '', rejected_at = null
     where id = p_entry_id
     returning * into v_e;
  exception when unique_violation then
    raise exception '같은 책으로 새 인증이 이미 있어서 되돌릴 수 없어요.';
  end;

  update public.rc_profiles
     set points = points + v_delta, earned_points = earned_points + v_delta, updated_at = now()
   where user_id = v_e.user_id;

  insert into public.rc_point_log (user_id, delta, reason, ref_id)
  values (v_e.user_id, v_delta, 'restored', v_e.id);

  return jsonb_build_object('id', v_e.id, 'status', v_e.status);
end $$;

-- 보상 미션 등록/수정
create or replace function public.rc_teacher_reward_save(
  p_name text, p_code text, p_reward_id uuid,
  p_goal_type text, p_goal_value int, p_title text, p_memo text default ''
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t     public.rc_teachers;
  v_title text;
  v_memo  text;
  v_r     public.rc_rewards;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  if coalesce(p_goal_type, '') not in ('books', 'points') then
    raise exception '목표 기준은 권수 또는 포인트예요.';
  end if;
  if p_goal_value is null or p_goal_value < 1 or p_goal_value > 100000 then
    raise exception '목표는 1 이상으로 정해 주세요.';
  end if;
  v_title := btrim(coalesce(p_title, ''));
  if char_length(v_title) < 1 or char_length(v_title) > 60 then
    raise exception '상품 이름을 1~60자로 써 주세요.';
  end if;
  v_memo := left(btrim(coalesce(p_memo, '')), 120);

  if p_reward_id is null then
    insert into public.rc_rewards (teacher_name, goal_type, goal_value, title, memo)
    values (v_t.name, p_goal_type, p_goal_value, v_title, v_memo)
    returning * into v_r;
  else
    update public.rc_rewards
       set goal_type = p_goal_type, goal_value = p_goal_value, title = v_title, memo = v_memo, updated_at = now()
     where id = p_reward_id and teacher_name = v_t.name
     returning * into v_r;
    if v_r.id is null then raise exception '보상 미션을 찾을 수 없어요.'; end if;
  end if;
  return to_jsonb(v_r);
end $$;

create or replace function public.rc_teacher_reward_delete(p_name text, p_code text, p_reward_id uuid)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t public.rc_teachers;
  v_n int;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  delete from public.rc_rewards where id = p_reward_id and teacher_name = v_t.name;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception '보상 미션을 찾을 수 없어요.'; end if;
  return jsonb_build_object('deleted', true, 'id', p_reward_id);
end $$;

create or replace function public.rc_teacher_reward_claim(
  p_name text, p_code text, p_reward_id uuid, p_user_id uuid, p_claimed boolean
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t   public.rc_teachers;
  v_r   public.rc_rewards;
  v_p   public.rc_profiles;
  v_c   public.rc_reward_claims;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  select * into v_r from public.rc_rewards where id = p_reward_id and teacher_name = v_t.name;
  if v_r.id is null then raise exception '보상 미션을 찾을 수 없어요.'; end if;
  select * into v_p from public.rc_profiles where user_id = p_user_id;
  if v_p.user_id is null or v_p.teacher_name <> v_r.teacher_name then
    raise exception '담당 학생이 아니에요.';
  end if;

  if coalesce(p_claimed, false) then
    insert into public.rc_reward_claims (reward_id, user_id, claimed_at, claimed_by)
    values (p_reward_id, p_user_id, now(), v_t.name)
    on conflict (reward_id, user_id) do update set claimed_at = now(), claimed_by = v_t.name
    returning * into v_c;
  else
    delete from public.rc_reward_claims where reward_id = p_reward_id and user_id = p_user_id;
    v_c.claimed_at := null;
  end if;

  return jsonb_build_object('reward_id', p_reward_id, 'user_id', p_user_id,
    'claimed', coalesce(p_claimed, false), 'claimed_at', v_c.claimed_at, 'claimed_by', v_t.name);
end $$;

-- 관리자: 선생님 추가 · 코드 변경
create or replace function public.rc_teacher_add(
  p_name text, p_code text, p_new_name text, p_new_code text, p_is_admin boolean default false
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t    public.rc_teachers;
  v_name text;
  v_code text;
  v_salt text;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  if not v_t.is_admin then raise exception '관리자 선생님만 할 수 있어요.'; end if;
  v_name := btrim(coalesce(p_new_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    raise exception '선생님 이름은 1~20글자로 써 주세요.';
  end if;
  if exists (select 1 from public.rc_teachers t where t.name = v_name) then
    raise exception '이미 있는 선생님 이름이에요.';
  end if;
  v_code := btrim(coalesce(p_new_code, ''));
  if v_code !~ '^[0-9]{6}$' then
    raise exception '코드는 숫자 6자리로 정해 주세요.';
  end if;
  v_salt := replace(gen_random_uuid()::text, '-', '');
  insert into public.rc_teachers (name, code_hash, is_admin)
  values (v_name,
          'sha256$' || v_salt || '$' || encode(sha256(convert_to(v_salt || ':' || v_code, 'UTF8')), 'hex'),
          coalesce(p_is_admin, false));
  return jsonb_build_object('name', v_name, 'is_admin', coalesce(p_is_admin, false));
end $$;

create or replace function public.rc_teacher_change_code(p_name text, p_code text, p_new_code text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t    public.rc_teachers;
  v_code text;
  v_salt text;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  v_code := btrim(coalesce(p_new_code, ''));
  if v_code !~ '^[0-9]{6}$' then
    raise exception '코드는 숫자 6자리로 정해 주세요.';
  end if;
  v_salt := replace(gen_random_uuid()::text, '-', '');
  update public.rc_teachers
     set code_hash = 'sha256$' || v_salt || '$' || encode(sha256(convert_to(v_salt || ':' || v_code, 'UTF8')), 'hex')
   where name = v_t.name;
  return jsonb_build_object('ok', true, 'name', v_t.name);
end $$;

-- -------------------------------------------------------------
-- 12. 권한 · RLS (읽기는 select 만, 쓰기는 RPC 로만)
-- -------------------------------------------------------------
revoke all on table
  public.rc_profiles, public.rc_entries, public.rc_comments, public.rc_reactions,
  public.rc_point_log, public.rc_items, public.rc_teachers, public.rc_teacher_attempts,
  public.rc_rewards, public.rc_reward_claims
from anon, authenticated;

grant select on public.rc_profiles, public.rc_entries, public.rc_comments, public.rc_reactions,
  public.rc_point_log, public.rc_items to authenticated;

alter table public.rc_profiles         enable row level security;
alter table public.rc_entries          enable row level security;
alter table public.rc_comments         enable row level security;
alter table public.rc_reactions        enable row level security;
alter table public.rc_point_log        enable row level security;
alter table public.rc_items            enable row level security;
alter table public.rc_teachers         enable row level security;
alter table public.rc_teacher_attempts enable row level security;
alter table public.rc_rewards          enable row level security;
alter table public.rc_reward_claims    enable row level security;

drop policy if exists rc_profiles_select on public.rc_profiles;
create policy rc_profiles_select on public.rc_profiles
  for select to authenticated using (true);

drop policy if exists rc_entries_select on public.rc_entries;
create policy rc_entries_select on public.rc_entries
  for select to authenticated using (status = 'active' or user_id = auth.uid());

drop policy if exists rc_comments_select on public.rc_comments;
create policy rc_comments_select on public.rc_comments
  for select to authenticated using (true);

drop policy if exists rc_reactions_select on public.rc_reactions;
create policy rc_reactions_select on public.rc_reactions
  for select to authenticated using (true);

drop policy if exists rc_point_log_select on public.rc_point_log;
create policy rc_point_log_select on public.rc_point_log
  for select to authenticated using (user_id = auth.uid());

drop policy if exists rc_items_select on public.rc_items;
create policy rc_items_select on public.rc_items
  for select to authenticated using (true);

-- 함수 실행 권한
revoke all on function public.rc_char_count(text) from public;
revoke all on function public.rc_check_teacher(text, text) from public;
revoke all on function public.rc_require_teacher(text, text) from public;
revoke all on function public.rc_teacher_list() from public;
revoke all on function public.rc_create_profile(text, text, text, text) from public;
revoke all on function public.rc_update_profile(text, text, text, text) from public;
revoke all on function public.rc_submit_entry(text, text, text, text, text, text) from public;
revoke all on function public.rc_add_comment(uuid, text) from public;
revoke all on function public.rc_toggle_reaction(uuid, text) from public;
revoke all on function public.rc_buy_item(text) from public;
revoke all on function public.rc_equip(text, text) from public;
revoke all on function public.rc_leaderboard(text, text, text) from public;
revoke all on function public.rc_my_rewards() from public;
revoke all on function public.rc_teacher_login(text, text) from public;
revoke all on function public.rc_teacher_dashboard(text, text) from public;
revoke all on function public.rc_teacher_comment(text, text, uuid, text) from public;
revoke all on function public.rc_teacher_reject(text, text, uuid, text) from public;
revoke all on function public.rc_teacher_restore(text, text, uuid) from public;
revoke all on function public.rc_teacher_reward_save(text, text, uuid, text, int, text, text) from public;
revoke all on function public.rc_teacher_reward_delete(text, text, uuid) from public;
revoke all on function public.rc_teacher_reward_claim(text, text, uuid, uuid, boolean) from public;
revoke all on function public.rc_teacher_add(text, text, text, text, boolean) from public;
revoke all on function public.rc_teacher_change_code(text, text, text) from public;

grant execute on function public.rc_teacher_list() to authenticated;
grant execute on function public.rc_create_profile(text, text, text, text) to authenticated;
grant execute on function public.rc_update_profile(text, text, text, text) to authenticated;
grant execute on function public.rc_submit_entry(text, text, text, text, text, text) to authenticated;
grant execute on function public.rc_add_comment(uuid, text) to authenticated;
grant execute on function public.rc_toggle_reaction(uuid, text) to authenticated;
grant execute on function public.rc_buy_item(text) to authenticated;
grant execute on function public.rc_equip(text, text) to authenticated;
grant execute on function public.rc_leaderboard(text, text, text) to authenticated;
grant execute on function public.rc_my_rewards() to authenticated;
grant execute on function public.rc_teacher_login(text, text) to authenticated;
grant execute on function public.rc_teacher_dashboard(text, text) to authenticated;
grant execute on function public.rc_teacher_comment(text, text, uuid, text) to authenticated;
grant execute on function public.rc_teacher_reject(text, text, uuid, text) to authenticated;
grant execute on function public.rc_teacher_restore(text, text, uuid) to authenticated;
grant execute on function public.rc_teacher_reward_save(text, text, uuid, text, int, text, text) to authenticated;
grant execute on function public.rc_teacher_reward_delete(text, text, uuid) to authenticated;
grant execute on function public.rc_teacher_reward_claim(text, text, uuid, uuid, boolean) to authenticated;
grant execute on function public.rc_teacher_add(text, text, text, text, boolean) to authenticated;
grant execute on function public.rc_teacher_change_code(text, text, text) to authenticated;

-- 실시간 구독이 필요하면 아래 주석을 풀어 사용하세요. (앱은 화면 진입 시마다 새로 읽습니다)
-- alter table public.rc_entries replica identity full;
-- alter publication supabase_realtime add table public.rc_entries;

-- 끝.
