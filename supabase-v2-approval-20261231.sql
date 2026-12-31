-- 책갈피 v2 — 독서 인증 교사 승인 후 포인트 지급 (pending -> active / rejected)
-- 적용 대상: Supabase pchngvhkhegkixvaeggs

alter table public.rc_entries drop constraint if exists rc_entries_status_check;
alter table public.rc_entries add constraint rc_entries_status_check check (status in ('pending','active','rejected'));

-- 1) 학생 제출 시 status='pending', 포인트 즉시 지급 없음 (선생님 승인 시 points_awarded 지급)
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
  v_title    text := btrim(coalesce(p_title, ''));
  v_author   text := left(btrim(coalesce(p_author, '')), 80);
  v_sentence text := btrim(coalesce(p_sentence, ''));
  v_review   text := btrim(coalesce(p_review, ''));
  v_min      int;
  v_bonus_at int;
  v_count    int;
  v_norm     text;
  v_sent_pts int := 0;
  v_bonus    int := 0;
  v_pts      int;
  v_row      public.rc_entries;
begin
  if v_uid is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '먼저 내 프로필을 만들어 주세요.'; end if;

  if v_title = '' then raise exception '책 제목을 입력해 주세요.'; end if;
  if char_length(v_sentence) > 300 then raise exception '기억에 남는 문장은 300자까지 쓸 수 있어요.'; end if;
  if char_length(v_review) > 3000 then raise exception '소감은 3000자까지 쓸 수 있어요.'; end if;

  v_count := public.rc_char_count(v_review);
  if v_p.level = 'elementary' then v_min := 80;  v_bonus_at := 150;
  else                             v_min := 150; v_bonus_at := 250; end if;
  if v_count < v_min then raise exception '소감을 %자 이상 써 주세요. (지금 %자)', v_min, v_count; end if;

  if exists (select 1 from public.rc_entries e
              where e.user_id = v_uid and e.status in ('active','pending')
                and lower(btrim(e.book_title)) = lower(v_title)) then
    raise exception '이미 내 책장에 있거나 승인 대기 중인 책이에요.';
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
    (user_id, book_title, book_author, cover_url, cover_color, sentence, review, char_count, points_awarded, status)
  values
    (v_uid, v_title, v_author, nullif(left(coalesce(p_cover_url, ''), 400000), ''),
     coalesce(nullif(btrim(coalesce(p_cover_color, '')), ''), '#F2D3A7'),
     v_sentence, v_review, v_count, v_pts, 'pending')
  returning * into v_row;

  return jsonb_build_object(
    'entry_id', v_row.id, 'char_count', v_count, 'points', v_pts,
    'base', 50, 'sentence', v_sent_pts, 'bonus', v_bonus, 'status', 'pending'
  );
end $$;

-- 2) 선생님 승인: pending -> active 전환 + 포인트 실제 지급
drop function if exists public.rc_teacher_approve(text, text, uuid);
create or replace function public.rc_teacher_approve(p_name text, p_code text, p_entry_id uuid)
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
    raise exception '담당 학생의 글만 승인할 수 있어요.';
  end if;
  if v_e.status = 'active' then raise exception '이미 승인된 글이에요.'; end if;
  v_delta := v_e.points_awarded;

  begin
    update public.rc_entries
       set status = 'active', reject_reason = '', rejected_by = '', rejected_at = null
     where id = p_entry_id
     returning * into v_e;
  exception when unique_violation then
    raise exception '같은 책으로 이미 승인된 인증이 있어요.';
  end;

  update public.rc_profiles
     set points = points + v_delta,
         earned_points = earned_points + v_delta,
         updated_at = now()
   where user_id = v_e.user_id;

  insert into public.rc_point_log (user_id, delta, reason, ref_id)
  values (v_e.user_id, v_delta, 'entry_approved', v_e.id);

  return jsonb_build_object('id', v_e.id, 'status', v_e.status, 'points_awarded', v_delta);
end $$;

-- 3) 선생님 반려: pending이면 포인트 차감 없음(0P), active면 기존처럼 포인트 회수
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
  v_was_active boolean;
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
  v_was_active := (v_e.status = 'active');
  v_reason := left(btrim(coalesce(p_reason, '')), 200);
  v_delta := case when v_was_active then v_e.points_awarded else 0 end;

  update public.rc_entries
     set status = 'rejected', reject_reason = v_reason, rejected_by = v_t.name, rejected_at = now()
   where id = p_entry_id
   returning * into v_e;

  if v_was_active and v_delta > 0 then
    update public.rc_profiles
       set points = greatest(0, points - v_delta),
           earned_points = greatest(0, earned_points - v_delta),
           updated_at = now()
     where user_id = v_e.user_id;

    insert into public.rc_point_log (user_id, delta, reason, ref_id)
    values (v_e.user_id, -v_delta, 'rejected', v_e.id);
  end if;

  return jsonb_build_object('id', v_e.id, 'status', v_e.status, 'reject_reason', v_e.reject_reason,
    'rejected_by', v_e.rejected_by, 'rejected_at', v_e.rejected_at, 'deducted', v_delta);
end $$;

revoke all on function public.rc_teacher_approve(text, text, uuid) from public;
grant execute on function public.rc_teacher_approve(text, text, uuid) to authenticated;

notify pgrst, 'reload schema';
