-- ══════════════════════════════════════════════════════════════
--  ☁️ 방학 보강 일정 메모패드 (/makeup/) · Supabase 준비 SQL
--
--  사용법: Supabase → SQL Editor → New query 에 이 파일 전체를
--          붙여넣고 [Run] 한 번만 누르세요. (다시 실행해도 안전)
--
--  · 표 2개   : makeup_settings / makeup_state
--  · 함수 4개 : makeup_ping / makeup_load / makeup_save / makeup_change_pin
--  · 기존 padlet_* · diary_* · classroom_rosters 표는 건드리지 않습니다.
--
--  🔒 표 2개는 RLS 로 anon·authenticated 의 직접 읽기/쓰기를 모두 막고,
--     선생님 비밀번호(PIN)를 확인하는 SECURITY DEFINER 함수로만 열립니다.
--     · 기본 비밀번호 1234 (페이지의 🔒 비밀번호 변경에서 바꿀 수 있어요)
--     · 메모패드 내용은 makeup_state 의 data(jsonb) 한 덩어리로 저장됩니다.
-- ══════════════════════════════════════════════════════════════

-- 1) 선생님 비밀번호 (기본값 1234 · 이미 있으면 그대로 둡니다)
create table if not exists public.makeup_settings (
  id         text primary key,
  pin        text not null,
  updated_at timestamptz not null default now()
);

insert into public.makeup_settings (id, pin, updated_at)
values ('main', '1234', now())
on conflict (id) do nothing;

-- 2) 메모패드 전체 내용 (JSON 한 덩어리로 저장)
create table if not exists public.makeup_state (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.makeup_state (id, data, updated_at)
values ('main', '{}'::jsonb, now())
on conflict (id) do nothing;

-- 3) 표 직접 접근 차단 — RLS 활성화 + 정책 없음 (모든 접근은 아래 함수로만)
alter table public.makeup_settings enable row level security;
alter table public.makeup_state    enable row level security;

revoke all on table public.makeup_settings, public.makeup_state from anon, authenticated;

-- ──────────────────────────────────────────────────────────────
-- 4) 연결 확인 (비밀번호 없이 동작)
-- ──────────────────────────────────────────────────────────────
create or replace function public.makeup_ping() returns jsonb
language sql security definer set search_path = public, pg_temp stable as $$
  select jsonb_build_object('ok', true, 'version', 1);
$$;

-- ──────────────────────────────────────────────────────────────
-- 5) 불러오기 — 비밀번호가 맞아야만 내용을 돌려줍니다
-- ──────────────────────────────────────────────────────────────
create or replace function public.makeup_load(p_pin text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp stable as $$
declare
  v_pin  text;
  v_data jsonb;
  v_ts   timestamptz;
begin
  select pin into v_pin from public.makeup_settings where id = 'main';
  if v_pin is null or v_pin is distinct from coalesce(p_pin, '') then
    return jsonb_build_object('ok', false, 'error', 'pin');
  end if;

  select data, updated_at into v_data, v_ts from public.makeup_state where id = 'main';
  return jsonb_build_object(
    'ok', true,
    'data', coalesce(v_data, '{}'::jsonb),
    'updated_at', v_ts
  );
end $$;

-- ──────────────────────────────────────────────────────────────
-- 6) 저장하기 — 비밀번호가 맞아야만 저장됩니다 (upsert)
-- ──────────────────────────────────────────────────────────────
create or replace function public.makeup_save(p_pin text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pin text;
  v_ts  timestamptz;
begin
  select pin into v_pin from public.makeup_settings where id = 'main';
  if v_pin is null or v_pin is distinct from coalesce(p_pin, '') then
    return jsonb_build_object('ok', false, 'error', 'pin');
  end if;

  if p_data is null or jsonb_typeof(p_data) is distinct from 'object' then
    return jsonb_build_object('ok', false, 'error', 'data');
  end if;

  insert into public.makeup_state (id, data, updated_at)
  values ('main', p_data, now())
  on conflict (id) do update
    set data = excluded.data, updated_at = now()
  returning updated_at into v_ts;

  return jsonb_build_object('ok', true, 'updated_at', v_ts);
end $$;

-- ──────────────────────────────────────────────────────────────
-- 7) 비밀번호 변경 — 기존 비밀번호 확인 + 새 비밀번호(숫자 4~12자리) 검증
-- ──────────────────────────────────────────────────────────────
create or replace function public.makeup_change_pin(p_old_pin text, p_new_pin text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pin text;
begin
  select pin into v_pin from public.makeup_settings where id = 'main';
  if v_pin is null or v_pin is distinct from coalesce(p_old_pin, '') then
    return jsonb_build_object('ok', false, 'error', 'pin');
  end if;

  if p_new_pin is null or not (p_new_pin ~ '^[0-9]{4,12}$') then
    return jsonb_build_object('ok', false, 'error', 'length');
  end if;

  update public.makeup_settings set pin = p_new_pin, updated_at = now() where id = 'main';
  return jsonb_build_object('ok', true);
end $$;

-- ──────────────────────────────────────────────────────────────
-- 8) 함수 실행 권한 — 표는 못 만져도 이 4개 함수는 anon·authenticated 가 부를 수 있어요
-- ──────────────────────────────────────────────────────────────
revoke all on function public.makeup_ping() from public;
revoke all on function public.makeup_load(text) from public;
revoke all on function public.makeup_save(text, jsonb) from public;
revoke all on function public.makeup_change_pin(text, text) from public;

grant execute on function public.makeup_ping() to anon, authenticated;
grant execute on function public.makeup_load(text) to anon, authenticated;
grant execute on function public.makeup_save(text, jsonb) to anon, authenticated;
grant execute on function public.makeup_change_pin(text, text) to anon, authenticated;

-- 끝! 이제 /makeup/ 페이지를 새로고침하면 상단 배지가 🟢 서버 연결됨 으로 바뀝니다.
