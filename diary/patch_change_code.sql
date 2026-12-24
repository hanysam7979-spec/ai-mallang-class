-- ══════════════════════════════════════════════════════════════
--  🔒 하니쌤 교실 알림장 (/diary/) · 입장 코드 변경 함수 추가 패치
--
--  이미 setup.sql 을 실행해 서버를 쓰고 있는 경우, 이 파일만 한 번 더
--  Supabase → SQL Editor → New query 에 붙여넣고 [Run] 하면 됩니다.
--  (setup.sql 전체를 다시 실행해도 같은 함수가 들어가요 — 안전)
--
--  · 학생·학부모가 로그인한 뒤 [🔒 코드 변경] 으로 본인 코드를 바꿀 수 있어요.
--  · 옛 코드(p_old_code)가 맞을 때만 바뀌고, 새 코드는 4~6자리 숫자만 돼요.
--  · 기존 표(diary_students)의 code 값만 바꾸며 표 구조는 그대로예요.
--  ※ 비교 연산자 대신 is distinct from 만 사용합니다.
-- ══════════════════════════════════════════════════════════════

-- 9-5) 학생·학부모가 본인 입장 코드 바꾸기 (예전 코드가 맞을 때만 · 새 코드는 4~6자리 숫자)
create or replace function public.diary_change_code(
  p_student_id text, p_old_code text, p_new_code text
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
begin
  if not (coalesce(p_new_code, '') ~ '^[0-9]{4,6}$') then
    return jsonb_build_object('ok', false, 'error', 'format');
  end if;
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code is distinct from coalesce(p_old_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  update public.diary_students set code = p_new_code
   where id = p_student_id and code = coalesce(p_old_code, '');
  if not found then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.diary_change_code(text, text, text) from public;
grant execute on function public.diary_change_code(text, text, text) to anon, authenticated;

-- 끝! 이제 학생·학부모 화면의 [🔒 코드 변경] 을 바로 쓸 수 있어요.
