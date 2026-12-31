-- =============================================================
--  책갈피 v2 — 2026-12-31 업데이트 마이그레이션
--  1) 상점 아이템 추가: prop_poop (응가, 100P)
--  2) 독서 인증 포인트 절반 축소: 기본 50P · 문장 +10P · 길게 쓰기 +15P (최대 75P)
--  3) 댓글 포인트: +3P (하루 최대 5회 = 15P)
--  4) 학생 비밀번호 설정·로그인·선생님 비밀번호 초기화 (salted SHA-256)
--  5) 다른 기기에서 로그인할 수 있도록 session_uid 도입 (기존 user_id/FK 보존!)
-- =============================================================

-- 1) 응가 아이템 추가
insert into public.rc_items (id, slot, name, price, sort)
values ('prop_poop', 'prop', '응가', 100, 47)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price, sort = excluded.sort;

-- 2) 학생 비밀번호 & 세션 연결 컬럼
alter table public.rc_profiles add column if not exists password_hash text;
alter table public.rc_profiles add column if not exists session_uid uuid;
update public.rc_profiles set session_uid = user_id where session_uid is null;
create unique index if not exists rc_profiles_session_uid_uidx on public.rc_profiles (session_uid);

create table if not exists public.rc_student_login_attempts (
  nickname_key text primary key,
  fails        int not null default 0,
  locked_until timestamptz
);
alter table public.rc_student_login_attempts enable row level security;

-- 내부 헬퍼: salted sha256 해시/검증 (pgcrypto 불필요)
create or replace function public.rc_make_pw_hash(p_pw text)
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  v_salt text := replace(gen_random_uuid()::text, '-', '');
begin
  return 'sha256$' || v_salt || '$' || encode(sha256(convert_to(v_salt || ':' || btrim(coalesce(p_pw, '')), 'UTF8')), 'hex');
end $$;

create or replace function public.rc_verify_pw_hash(p_pw text, p_hash text)
returns boolean
language plpgsql immutable security definer
set search_path = public, pg_temp
as $$
declare
  v_parts text[];
begin
  if p_hash is null or btrim(p_hash) = '' then return false; end if;
  v_parts := string_to_array(p_hash, '$');
  if array_length(v_parts, 1) <> 3 or v_parts[1] <> 'sha256' then return false; end if;
  return encode(sha256(convert_to(v_parts[2] || ':' || btrim(coalesce(p_pw, '')), 'UTF8')), 'hex') = v_parts[3];
end $$;

-- 현재 세션의 프로필 user_id 찾기
create or replace function public.rc_current_student_id()
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select user_id from public.rc_profiles where coalesce(session_uid, user_id) = auth.uid() limit 1
$$;

-- 내 프로필 조회 (session_uid 기반)
create or replace function public.rc_me()
returns public.rc_profiles
language sql stable security definer
set search_path = public, pg_temp
as $$
  select * from public.rc_profiles where coalesce(session_uid, user_id) = auth.uid() limit 1
$$;

-- 학생 가입 (비밀번호 필수 4~12자, 기존 4인자 호출도 호환)
drop function if exists public.rc_create_profile(text, text, text, text);
create or replace function public.rc_create_profile(
  p_nickname     text,
  p_level        text,
  p_animal       text default 'cat',
  p_teacher_name text default '',
  p_password     text default null
)
returns public.rc_profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_nick    text;
  v_teacher text;
  v_pw      text;
  v_row     public.rc_profiles;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  v_nick := btrim(coalesce(p_nickname, ''));
  v_teacher := btrim(coalesce(p_teacher_name, ''));
  v_pw := btrim(coalesce(p_password, ''));

  if char_length(v_nick) < 1 or char_length(v_nick) > 12 then
    raise exception '이름은 1~12글자로 써 주세요.';
  end if;
  if p_level not in ('elementary', 'middle') then
    raise exception '초등·중등 중에서 골라 주세요.';
  end if;
  if p_animal not in ('cat','dog','rabbit','bear','fox','panda','penguin','chick') then
    raise exception '동물 친구를 골라 주세요.';
  end if;
  if v_teacher <> '' and not exists (select 1 from public.rc_teachers t where t.name = v_teacher) then
    raise exception '등록된 선생님 이름이 아니에요.';
  end if;
  if char_length(v_pw) < 4 or char_length(v_pw) > 12 then
    raise exception '비밀번호는 4~12자로 정해 주세요.';
  end if;
  if exists (select 1 from public.rc_profiles where lower(btrim(nickname)) = lower(v_nick)) then
    raise exception '이미 같은 이름을 쓰는 친구가 있어요. 로그인하거나 다른 이름을 써 주세요.';
  end if;

  -- 혹시 이전 세션이 다른 프로필에 묶여 있으면 해제
  update public.rc_profiles set session_uid = null where session_uid = v_uid;

  insert into public.rc_profiles (user_id, session_uid, nickname, level, teacher_name, animal, password_hash)
  values (v_uid, v_uid, v_nick, p_level, v_teacher, p_animal, public.rc_make_pw_hash(v_pw))
  returning * into v_row;
  return v_row;
end $$;

-- 학생 로그인 (이름 + 비밀번호 → 현재 기기 session_uid 연결)
create or replace function public.rc_student_login(p_nickname text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_nick text := btrim(coalesce(p_nickname, ''));
  v_key  text := lower(v_nick);
  v_att  public.rc_student_login_attempts;
  v_p    public.rc_profiles;
begin
  if v_uid is null then raise exception '세션이 필요해요. 새로고침 후 다시 해 주세요.'; end if;
  if v_nick = '' then return jsonb_build_object('ok', false, 'message', '이름을 입력해 주세요.'); end if;

  select * into v_att from public.rc_student_login_attempts where nickname_key = v_key;
  if v_att.locked_until is not null and v_att.locked_until > now() then
    return jsonb_build_object('ok', false, 'message', '비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도하거나 선생님께 초기화를 부탁해 주세요.');
  end if;

  select * into v_p from public.rc_profiles where lower(btrim(nickname)) = v_key limit 1;
  if v_p.user_id is null then
    return jsonb_build_object('ok', false, 'message', '등록된 이름이 없어요. 처음이라면 “처음이에요”에서 가입해 주세요.');
  end if;

  -- 기존 비밀번호 없는 레거시 계정 호환: 비밀번호 설정 안내
  if v_p.password_hash is null or btrim(v_p.password_hash) = '' then
    if char_length(btrim(coalesce(p_password, ''))) < 4 then
      return jsonb_build_object('ok', false, 'need_setup', true, 'message', '아직 비밀번호가 없어요. 사용할 비밀번호(4~12자)를 입력하고 다시 눌러 주세요.');
    end if;
    update public.rc_profiles set session_uid = null where session_uid = v_uid and user_id <> v_p.user_id;
    update public.rc_profiles
       set password_hash = public.rc_make_pw_hash(p_password), session_uid = v_uid, updated_at = now()
     where user_id = v_p.user_id
     returning * into v_p;
    delete from public.rc_student_login_attempts where nickname_key = v_key;
    return jsonb_build_object('ok', true, 'profile', to_jsonb(v_p) - 'password_hash');
  end if;

  if not public.rc_verify_pw_hash(p_password, v_p.password_hash) then
    if v_att.nickname_key is null then
      insert into public.rc_student_login_attempts (nickname_key, fails) values (v_key, 1);
    elsif v_att.fails + 1 >= 5 then
      update public.rc_student_login_attempts set fails = 0, locked_until = now() + interval '10 minutes' where nickname_key = v_key;
    else
      update public.rc_student_login_attempts set fails = v_att.fails + 1 where nickname_key = v_key;
    end if;
    return jsonb_build_object('ok', false, 'message', '비밀번호가 맞지 않아요. 잊어버렸다면 선생님께 초기화를 부탁해 주세요.');
  end if;

  delete from public.rc_student_login_attempts where nickname_key = v_key;
  update public.rc_profiles set session_uid = null where session_uid = v_uid and user_id <> v_p.user_id;
  update public.rc_profiles set session_uid = v_uid, updated_at = now() where user_id = v_p.user_id returning * into v_p;
  return jsonb_build_object('ok', true, 'profile', to_jsonb(v_p) - 'password_hash');
end $$;

-- 내 비밀번호 설정/변경
create or replace function public.rc_student_set_password(p_new_password text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_sid uuid := public.rc_current_student_id();
  v_pw  text := btrim(coalesce(p_new_password, ''));
begin
  if v_sid is null then raise exception '먼저 로그인해 주세요.'; end if;
  if char_length(v_pw) < 4 or char_length(v_pw) > 12 then raise exception '비밀번호는 4~12자로 정해 주세요.'; end if;
  update public.rc_profiles set password_hash = public.rc_make_pw_hash(v_pw), updated_at = now() where user_id = v_sid;
  return jsonb_build_object('ok', true);
end $$;

-- 선생님: 학생 비밀번호 초기화
create or replace function public.rc_teacher_reset_student_pw(p_name text, p_code text, p_student_id uuid, p_new_pw text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t  public.rc_teachers;
  v_s  public.rc_profiles;
  v_pw text := btrim(coalesce(p_new_pw, ''));
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  select * into v_s from public.rc_profiles where user_id = p_student_id;
  if v_s.user_id is null then raise exception '학생을 찾을 수 없어요.'; end if;
  if not (v_t.is_admin or v_s.teacher_name = v_t.name) then raise exception '담당 학생의 비밀번호만 초기화할 수 있어요.'; end if;
  if char_length(v_pw) < 4 or char_length(v_pw) > 12 then raise exception '새 비밀번호는 4~12자로 정해 주세요.'; end if;
  update public.rc_profiles set password_hash = public.rc_make_pw_hash(v_pw), updated_at = now() where user_id = p_student_id;
  delete from public.rc_student_login_attempts where nickname_key = lower(btrim(v_s.nickname));
  return jsonb_build_object('ok', true, 'nickname', v_s.nickname);
end $$;

-- rc_update_profile (session_uid 기반)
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
  v_sid     uuid := public.rc_current_student_id();
  v_nick    text;
  v_teacher text;
  v_row     public.rc_profiles;
begin
  if v_sid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  v_nick := btrim(coalesce(p_nickname, ''));
  v_teacher := btrim(coalesce(p_teacher_name, ''));
  if char_length(v_nick) < 1 or char_length(v_nick) > 12 then raise exception '이름은 1~12글자로 써 주세요.'; end if;
  if p_level not in ('elementary', 'middle') then raise exception '초등·중등 중에서 골라 주세요.'; end if;
  if p_animal not in ('cat','dog','rabbit','bear','fox','panda','penguin','chick') then raise exception '동물 친구를 골라 주세요.'; end if;
  if v_teacher <> '' and not exists (select 1 from public.rc_teachers t where t.name = v_teacher) then raise exception '등록된 선생님 이름이 아니에요.'; end if;
  if exists (select 1 from public.rc_profiles where user_id <> v_sid and lower(btrim(nickname)) = lower(v_nick)) then
    raise exception '이미 같은 이름을 쓰는 친구가 있어요. 다른 이름으로 해 주세요.';
  end if;
  update public.rc_profiles
     set nickname = v_nick, level = p_level, teacher_name = v_teacher, animal = p_animal, updated_at = now()
   where user_id = v_sid
   returning * into v_row;
  return v_row;
end $$;

-- 3) 독서 인증 포인트 절반 축소: 기본 50P · 문장 +10P · 길게 쓰기 +15P (최대 75P)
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
  v_uid      uuid := public.rc_current_student_id();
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
  v_pts      int := 50;
  v_norm     text;
  v_row      public.rc_entries;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  v_title    := btrim(coalesce(p_title, ''));
  v_author   := left(btrim(coalesce(p_author, '')), 80);
  v_sentence := btrim(coalesce(p_sentence, ''));
  v_review   := btrim(coalesce(p_review, ''));

  if char_length(v_title) < 1 or char_length(v_title) > 120 then raise exception '책 제목을 입력해 주세요.'; end if;
  if char_length(v_sentence) > 300 then raise exception '기억에 남는 문장은 300자까지 쓸 수 있어요.'; end if;
  if char_length(v_review) > 3000 then raise exception '소감은 3000자까지 쓸 수 있어요.'; end if;

  v_count := public.rc_char_count(v_review);
  if v_p.level = 'elementary' then v_min := 80;  v_bonus_at := 150;
  else                             v_min := 150; v_bonus_at := 250; end if;
  if v_count < v_min then raise exception '소감을 %자 이상 써 주세요. (지금 %자)', v_min, v_count; end if;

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

  if v_sentence <> '' then v_sent_pts := 10; end if;
  if v_count >= v_bonus_at then v_bonus := 15; end if;
  v_pts := 50 + v_sent_pts + v_bonus;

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
    'base', 50, 'sentence', v_sent_pts, 'bonus', v_bonus
  );
end $$;

-- 4) 댓글 포인트 +3P (하루 최대 5회 = 15P) & session_uid 적용
create or replace function public.rc_add_comment(p_entry_id uuid, p_body text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := public.rc_current_student_id();
  v_p         public.rc_profiles;
  v_e         public.rc_entries;
  v_body      text;
  v_day_start timestamptz;
  v_rewarded  int;
  v_today     int;
  v_pts       int := 0;
  v_c         public.rc_comments;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null or v_e.status <> 'active' then raise exception '지금은 댓글을 달 수 없는 글이에요.'; end if;
  if v_e.user_id = v_uid then raise exception '내 인증 글에는 댓글을 달 수 없어요.'; end if;

  v_body := btrim(coalesce(p_body, ''));
  if char_length(v_body) < 1 then raise exception '댓글을 써 주세요.'; end if;
  if char_length(v_body) > 200 then raise exception '댓글은 200자까지 쓸 수 있어요.'; end if;

  if exists (select 1 from public.rc_comments c where c.user_id = v_uid and lower(btrim(c.body)) = lower(v_body)) then
    raise exception '같은 댓글은 두 번 달 수 없어요.';
  end if;

  v_day_start := (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
  select count(*) into v_today from public.rc_comments c where c.user_id = v_uid and c.created_at >= v_day_start;
  if v_today >= 20 then raise exception '오늘은 댓글을 충분히 달았어요. 내일 또 응원해 주세요.'; end if;

  select count(*) into v_rewarded from public.rc_comments c where c.user_id = v_uid and c.created_at >= v_day_start and c.points_awarded > 0;
  if v_rewarded < 5 then v_pts := 3; end if;

  insert into public.rc_comments (entry_id, user_id, body, points_awarded)
  values (p_entry_id, v_uid, v_body, v_pts)
  returning * into v_c;

  if v_pts > 0 then
    update public.rc_profiles set points = points + v_pts, earned_points = earned_points + v_pts, updated_at = now() where user_id = v_uid;
    insert into public.rc_point_log (user_id, delta, reason, ref_id) values (v_uid, v_pts, 'comment', v_c.id);
  end if;

  return jsonb_build_object(
    'id', v_c.id, 'entry_id', v_c.entry_id, 'user_id', v_c.user_id, 'body', v_c.body,
    'points_awarded', v_c.points_awarded, 'created_at', v_c.created_at,
    'points', v_pts, 'rewarded_today', v_rewarded + (case when v_pts > 0 then 1 else 0 end), 'daily_max', 5
  );
end $$;

-- 5) 기타 학생 RPC session_uid 지원
drop function if exists public.rc_toggle_reaction(uuid, text);
create or replace function public.rc_toggle_reaction(p_entry_id uuid, p_emoji text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.rc_current_student_id();
  v_e   public.rc_entries;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  if p_emoji not in ('❤️','👍','✨') then raise exception '지원하지 않는 공감이에요.'; end if;
  select * into v_e from public.rc_entries where id = p_entry_id;
  if v_e.id is null or v_e.status <> 'active' then raise exception '지금은 공감할 수 없는 글이에요.'; end if;
  if exists (select 1 from public.rc_reactions where entry_id = p_entry_id and user_id = v_uid and emoji = p_emoji) then
    delete from public.rc_reactions where entry_id = p_entry_id and user_id = v_uid and emoji = p_emoji;
    return jsonb_build_object('active', false);
  else
    insert into public.rc_reactions (entry_id, user_id, emoji) values (p_entry_id, v_uid, p_emoji);
    return jsonb_build_object('active', true);
  end if;
end $$;

drop function if exists public.rc_buy_item(text);
create or replace function public.rc_buy_item(p_item_id text)
returns public.rc_profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := public.rc_current_student_id();
  v_p    public.rc_profiles;
  v_item public.rc_items;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  select * into v_item from public.rc_items where id = p_item_id;
  if v_item.id is null then raise exception '없는 상품이에요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid for update;
  if v_p.owned ? p_item_id then raise exception '이미 가지고 있는 아이템이에요.'; end if;
  if v_p.points < v_item.price then raise exception '포인트가 %P 부족해요.', (v_item.price - v_p.points); end if;
  update public.rc_profiles
     set points = points - v_item.price, owned = owned || jsonb_build_array(p_item_id), updated_at = now()
   where user_id = v_uid
   returning * into v_p;
  insert into public.rc_point_log (user_id, delta, reason) values (v_uid, -v_item.price, 'shop:' || p_item_id);
  return v_p;
end $$;

drop function if exists public.rc_equip(text, text);
create or replace function public.rc_equip(p_slot text, p_item_id text default null)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := public.rc_current_student_id();
  v_p    public.rc_profiles;
  v_item public.rc_items;
  v_eq   jsonb;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  if p_slot not in ('hat','glasses','neck','prop','bg') then raise exception '알 수 없는 슬롯이에요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid for update;
  v_eq := coalesce(v_p.equipped, '{}'::jsonb);
  if p_item_id is null or btrim(p_item_id) = '' then
    v_eq := v_eq - p_slot;
  else
    select * into v_item from public.rc_items where id = p_item_id;
    if v_item.id is null or v_item.slot <> p_slot then raise exception '이 자리에 맞지 않는 아이템이에요.'; end if;
    if not (v_p.owned ? p_item_id) then raise exception '아직 가지고 있지 않은 아이템이에요.'; end if;
    v_eq := jsonb_set(v_eq, array[p_slot], to_jsonb(p_item_id), true);
  end if;
  update public.rc_profiles set equipped = v_eq, updated_at = now() where user_id = v_uid;
  return v_eq;
end $$;

drop function if exists public.rc_student_delete_self();
create or replace function public.rc_student_delete_self()
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.rc_current_student_id();
  v_p   public.rc_profiles;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  delete from public.rc_profiles where user_id = v_uid;
  return jsonb_build_object('deleted', true, 'user_id', v_uid, 'nickname', v_p.nickname);
end $$;

-- 권한 부여
revoke all on function public.rc_current_student_id() from public;
revoke all on function public.rc_make_pw_hash(text) from public;
revoke all on function public.rc_verify_pw_hash(text, text) from public;
revoke all on function public.rc_me() from public;
revoke all on function public.rc_create_profile(text, text, text, text, text) from public;
revoke all on function public.rc_student_login(text, text) from public;
revoke all on function public.rc_student_set_password(text) from public;
revoke all on function public.rc_teacher_reset_student_pw(text, text, uuid, text) from public;
revoke all on function public.rc_update_profile(text, text, text, text) from public;
revoke all on function public.rc_submit_entry(text, text, text, text, text, text) from public;
revoke all on function public.rc_add_comment(uuid, text) from public;
revoke all on function public.rc_toggle_reaction(uuid, text) from public;
revoke all on function public.rc_buy_item(text) from public;
revoke all on function public.rc_equip(text, text) from public;
revoke all on function public.rc_student_delete_self() from public;

grant execute on function public.rc_me() to authenticated;
grant execute on function public.rc_create_profile(text, text, text, text, text) to authenticated;
grant execute on function public.rc_student_login(text, text) to authenticated;
grant execute on function public.rc_student_set_password(text) to authenticated;
grant execute on function public.rc_teacher_reset_student_pw(text, text, uuid, text) to authenticated;
grant execute on function public.rc_update_profile(text, text, text, text) to authenticated;
grant execute on function public.rc_submit_entry(text, text, text, text, text, text) to authenticated;
grant execute on function public.rc_add_comment(uuid, text) to authenticated;
grant execute on function public.rc_toggle_reaction(uuid, text) to authenticated;
grant execute on function public.rc_buy_item(text) to authenticated;
grant execute on function public.rc_equip(text, text) to authenticated;
grant execute on function public.rc_student_delete_self() to authenticated;
