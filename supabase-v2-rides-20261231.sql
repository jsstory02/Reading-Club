-- 책갈피 v2 — 가구·탈것(ride) 상점 아이템 4종 + 슬롯 제약조건/장착 함수 업데이트
-- 적용 대상: Supabase pchngvhkhegkixvaeggs

alter table public.rc_items drop constraint if exists rc_items_slot_check;
alter table public.rc_items add constraint rc_items_slot_check check (slot in ('hat','glasses','neck','prop','bg','ride'));

insert into public.rc_items (id, slot, name, price, sort) values
  ('ride_chair', 'ride', '원목 의자', 120, 51),
  ('ride_sofa',  'ride', '포근 소파', 180, 52),
  ('ride_bed',   'ride', '구름 침대', 220, 53),
  ('ride_car',   'ride', '붕붕 자동차', 280, 54)
on conflict (id) do update set
  slot = excluded.slot,
  name = excluded.name,
  price = excluded.price,
  sort = excluded.sort;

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
  if p_slot not in ('hat','glasses','neck','prop','bg','ride') then raise exception '알 수 없는 슬롯이에요.'; end if;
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

revoke all on function public.rc_equip(text, text) from public;
grant execute on function public.rc_equip(text, text) to authenticated;

notify pgrst, 'reload schema';
