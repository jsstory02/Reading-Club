-- 책갈피 v2 — 가구·탈것(ride) 상점 아이템 4종 추가
-- 적용 대상: Supabase pchngvhkhegkixvaeggs

insert into public.rc_items (id, slot, name, price, sort_order) values
  ('ride_chair', 'ride', '원목 의자', 120, 29),
  ('ride_sofa',  'ride', '포근 소파', 180, 30),
  ('ride_bed',   'ride', '구름 침대', 220, 31),
  ('ride_car',   'ride', '붕붕 자동차', 280, 32)
on conflict (id) do update set
  slot = excluded.slot,
  name = excluded.name,
  price = excluded.price,
  sort_order = excluded.sort_order;

notify pgrst, 'reload schema';
