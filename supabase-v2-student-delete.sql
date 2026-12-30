-- =============================================================
--  책갈피 v2 — 학생 본인 탈퇴 · 선생님 학생 삭제 마이그레이션
--  Supabase 대시보드 → SQL Editor 또는 Management API(query)로 이 파일 전체를 실행하세요.
--  여러 번 실행해도 안전합니다. (기존 supabase-v2-migration.sql 실행 후에 적용)
--
--  · 삭제는 하드 삭제입니다. rc_profiles 행을 지우면 on delete cascade 로
--      - 그 학생의 rc_entries (그 글에 달린 다른 친구들의 rc_comments · rc_reactions 포함)
--      - 그 학생이 쓴 rc_comments · rc_reactions
--      - rc_point_log · rc_reward_claims
--    가 함께 지워지고, owned(꾸미기 아이템) · equipped 는 rc_profiles 컬럼이라 함께 사라집니다.
--  · rc_student_delete_self() : auth.uid() 본인 프로필만 삭제 (타인 삭제 불가)
--  · rc_teacher_delete_student(p_name, p_code, p_student_id) :
--      선생님 이름·코드 검증 + 관리자(전체 학생) 또는 담당 선생님(본인 담당 학생만) 확인 후 삭제
-- =============================================================

create or replace function public.rc_student_delete_self()
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_p         public.rc_profiles;
  v_entries   int;
  v_comments  int;
  v_reactions int;
begin
  if v_uid is null then raise exception '로그인이 필요해요.'; end if;
  select * into v_p from public.rc_profiles where user_id = v_uid;
  if v_p.user_id is null then raise exception '내 프로필을 찾을 수 없어요.'; end if;

  select count(*) into v_entries   from public.rc_entries   where user_id = v_uid;
  select count(*) into v_comments  from public.rc_comments  where user_id = v_uid;
  select count(*) into v_reactions from public.rc_reactions where user_id = v_uid;

  -- 프로필 삭제 → FK(on delete cascade)로 인증 글 · 댓글 · 공감 · 포인트 기록 · 미션 수령 기록까지 삭제
  delete from public.rc_profiles where user_id = v_uid;

  return jsonb_build_object(
    'deleted', true, 'nickname', v_p.nickname,
    'entries', v_entries, 'comments', v_comments, 'reactions', v_reactions
  );
end $$;

create or replace function public.rc_teacher_delete_student(
  p_name text, p_code text, p_student_id uuid
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_t public.rc_teachers;
  v_p public.rc_profiles;
begin
  v_t := public.rc_require_teacher(p_name, p_code);
  if p_student_id is null then raise exception '학생을 찾을 수 없어요.'; end if;
  select * into v_p from public.rc_profiles where user_id = p_student_id;
  if v_p.user_id is null then raise exception '학생을 찾을 수 없어요. 이미 삭제된 학생일 수 있어요.'; end if;
  if not v_t.is_admin and coalesce(v_p.teacher_name, '') <> v_t.name then
    raise exception '담당 학생만 삭제할 수 있어요.';
  end if;

  delete from public.rc_profiles where user_id = p_student_id;

  return jsonb_build_object('deleted', true, 'user_id', p_student_id, 'nickname', v_p.nickname);
end $$;

-- 함수 실행 권한 (다른 rc_* RPC 와 같은 규칙: 로그인한 사용자만 실행)
revoke all on function public.rc_student_delete_self() from public;
revoke all on function public.rc_teacher_delete_student(text, text, uuid) from public;
grant execute on function public.rc_student_delete_self() to authenticated;
grant execute on function public.rc_teacher_delete_student(text, text, uuid) to authenticated;

-- 끝.
