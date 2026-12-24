-- ══════════════════════════════════════════════════════════════
--  📒 하니쌤 교실 알림장 (/diary/) · v2 패치 SQL
--     「학생 글 즉시 공개 + 일반 파일 업로드 + 부모님 댓글 선생님 하트」
--
--  이미 setup.sql 로 서버를 쓰고 있는 경우, 이 파일만 한 번 더
--  Supabase → SQL Editor → New query 에 붙여넣고 [Run] 하면 됩니다.
--  (여러 번 실행해도 안전 · 기존 학생·글·댓글·첨부 데이터는 그대로 보존)
--
--  하는 일:
--   1) 지금까지 'pending'(승인 대기)으로 남아 있던 글을 모두 'approved' 로 공개 처리
--   2) 학생이 올리는 글을 대기 없이 바로 'approved' 로 저장하도록 함수 교체
--   3) diary_replies 표에 teacher_heart 컬럼 추가 (기존 댓글은 false)
--   4) 선생님 하트 토글 함수 diary_toggle_reply_heart(p_pin, p_reply_id) 추가
--   5) diary-media 버킷을 일반 파일(한글·PDF·PPT·엔트리·스크래치·압축 등)도
--      올릴 수 있게 열고(file_size_limit 15MB · allowed_mime_types null),
--      위험한 실행 파일은 앱의 확장자 허용 목록에서 막습니다.
--   6) diary_ping version 2 (패치 적용 확인용)
--
--  ※ 이 파일은 비교 연산자 대신 is distinct from 만 사용합니다.
--  ※ 기존 표와 데이터는 그대로 두고, 컬럼 추가와 공개 처리만 합니다.
-- ══════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- 1) 표 구조 보강 (기존 데이터 보존)
alter table public.diary_posts alter column status set default 'approved';
alter table public.diary_replies add column if not exists teacher_heart boolean not null default false;

-- 2) 승인 대기 중이던 옛 글을 모두 공개 처리
update public.diary_posts set status = 'approved' where status = 'pending';

-- 3) 확인용 버전 올리기
create or replace function public.diary_ping() returns jsonb
language sql security definer set search_path = public, extensions, pg_temp stable as $$
  select jsonb_build_object('ok', true, 'version', 2);
$$;

-- 4) 입장: 모든 글 공개 + 답장에 선생님 하트(teacher_heart) 포함
drop function if exists public.diary_login(text, text);

create or replace function public.diary_login(p_student_id text, p_code text, p_role text default 'parent') returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp stable as $$
declare
  v_student public.diary_students%rowtype;
  v_class   text;
  v_posts   jsonb;
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code is distinct from coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  select name into v_class from public.diary_classes where id = v_student.class_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'student_id', p.student_id, 'class_id', p.class_id,
      'author_role', p.author_role, 'author_name', p.author_name,
      'body', p.body, 'media', p.media, 'status', p.status,
      'seen_at', p.seen_at, 'seen_by', p.seen_by,
      'created_at', p.created_at,
      'replies', coalesce((
         select jsonb_agg(jsonb_build_object(
             'id', r.id, 'post_id', r.post_id, 'student_id', r.student_id,
             'author_role', r.author_role, 'author_name', r.author_name,
             'body', r.body, 'teacher_heart', coalesce(r.teacher_heart, false),
             'created_at', r.created_at
           ) order by r.created_at)
         from public.diary_replies r where r.post_id = p.id
      ), '[]'::jsonb)
    ) order by p.created_at desc), '[]'::jsonb)
  into v_posts
  from public.diary_posts p
  where p.student_id = p_student_id;

  return jsonb_build_object('ok', true,
    'student', jsonb_build_object(
      'id', v_student.id, 'class_id', v_student.class_id,
      'name', v_student.name, 'class_name', coalesce(v_class, '')),
    'posts', v_posts);
end $$;

-- 5) 학생 글 올리기 — 대기 없이 바로 공개(approved)
create or replace function public.diary_student_add_post(
  p_student_id text, p_code text, p_body text, p_media jsonb default '[]'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
  v_id text;
  v_row public.diary_posts%rowtype;
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code is distinct from coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null
     and jsonb_array_length(coalesce(p_media, '[]'::jsonb)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  v_id := 'p_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.diary_posts (id, student_id, class_id, author_role, author_name, body, media, status)
  values (v_id, v_student.id, v_student.class_id, 'student', v_student.name,
          coalesce(p_body, ''), coalesce(p_media, '[]'::jsonb), 'approved')
  returning * into v_row;

  return jsonb_build_object('ok', true,
    'post', to_jsonb(v_row) || jsonb_build_object('replies', '[]'::jsonb));
end $$;

-- 6) '확인했어요' — 공개 여부 조건 없이 본인 글만 (is distinct from 사용)
create or replace function public.diary_mark_seen(
  p_student_id text, p_code text, p_post_id text, p_seen boolean default true
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
  v_row public.diary_posts%rowtype;
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code is distinct from coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;

  if coalesce(p_seen, true) then
    update public.diary_posts set seen_at = now(), seen_by = 'parent'
     where id = p_post_id and student_id = p_student_id returning * into v_row;
  else
    update public.diary_posts set seen_at = null, seen_by = null
     where id = p_post_id and student_id = p_student_id returning * into v_row;
  end if;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object('ok', true, 'post_id', v_row.id,
    'seen_at', v_row.seen_at, 'seen_by', v_row.seen_by);
end $$;

-- 7) 학부모·학생 답장 (글만 — 첨부 없음)
create or replace function public.diary_add_reply(
  p_student_id text, p_code text, p_post_id text, p_body text, p_role text default 'parent'
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
  v_id text; v_role text; v_name text;
  v_row public.diary_replies%rowtype;
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code is distinct from coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  if not exists (select 1 from public.diary_posts where id = p_post_id and student_id = p_student_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  v_role := case when p_role = 'student' then 'student' else 'parent' end;
  v_name := case when v_role = 'student' then v_student.name else v_student.name || ' 학부모' end;
  v_id := 'r_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.diary_replies (id, post_id, student_id, author_role, author_name, body, read_by_teacher)
  values (v_id, p_post_id, p_student_id, v_role, v_name, btrim(p_body), false)
  returning * into v_row;

  return jsonb_build_object('ok', true, 'reply', to_jsonb(v_row));
end $$;

-- 8) 입장 코드 변경 (is distinct from · 정규식 부정은 not(~) 사용)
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

-- 9) 선생님 화면 데이터 — 사용량에 일반 파일(docs) 개수 추가
--    (답장은 to_jsonb(r) 로 내려가므로 teacher_heart 가 자동 포함됩니다)
create or replace function public.diary_teacher_data(p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp stable as $$
declare
  v_pw   text := p_pw;  -- (함수 인자)
  v_classes jsonb; v_students jsonb; v_posts jsonb; v_replies jsonb;
  v_name text; v_usage jsonb;
begin
  if not public.diary_pw_ok(v_pw) then
    return jsonb_build_object('ok', false, 'error', 'pw');
  end if;

  select coalesce(jsonb_agg(to_jsonb(c) order by c.sort, c.created_at), '[]'::jsonb)
    into v_classes from public.diary_classes c;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at, s.name), '[]'::jsonb)
    into v_students from public.diary_students s;
  select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc), '[]'::jsonb)
    into v_posts from public.diary_posts p;
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at), '[]'::jsonb)
    into v_replies from public.diary_replies r;
  select coalesce(data->>'name', '하니쌤') into v_name from public.diary_settings where id = 'teacher';

  select jsonb_build_object(
    'bytes',  coalesce(sum(coalesce((m->>'size')::bigint, 0)), 0),
    'images', coalesce(sum(case when m->>'kind' = 'image' then 1 else 0 end), 0),
    'videos', coalesce(sum(case when m->>'kind' = 'video' then 1 else 0 end), 0),
    'docs',   coalesce(sum(case when m->>'kind' = 'file' then 1 else 0 end), 0),
    'files',  count(m)
  ) into v_usage
  from public.diary_posts p, jsonb_array_elements(p.media) m;

  return jsonb_build_object('ok', true,
    'classes', v_classes, 'students', v_students, 'posts', v_posts, 'replies', v_replies,
    'settings', jsonb_build_object('teacher_name', coalesce(v_name, '하니쌤')),
    'usage', v_usage);
end $$;

-- 10) 부모님 답장에 선생님 하트(❤️) 토글 — 새 함수
create or replace function public.diary_toggle_reply_heart(p_pin text, p_reply_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_heart boolean;
begin
  if not public.diary_pw_ok(p_pin) then
    return jsonb_build_object('ok', false, 'error', 'pw');
  end if;
  update public.diary_replies
     set teacher_heart = not coalesce(teacher_heart, false)
   where id = p_reply_id and author_role = 'parent'
  returning teacher_heart into v_heart;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'teacher_heart', v_heart);
end $$;

-- 11) 함수 실행 권한 (anon·authenticated 만)
revoke all on function public.diary_ping() from public;
revoke all on function public.diary_login(text, text, text) from public;
revoke all on function public.diary_student_add_post(text, text, text, jsonb) from public;
revoke all on function public.diary_mark_seen(text, text, text, boolean) from public;
revoke all on function public.diary_add_reply(text, text, text, text, text) from public;
revoke all on function public.diary_change_code(text, text, text) from public;
revoke all on function public.diary_teacher_data(text) from public;
revoke all on function public.diary_toggle_reply_heart(text, text) from public;

grant execute on function public.diary_ping() to anon, authenticated;
grant execute on function public.diary_login(text, text, text) to anon, authenticated;
grant execute on function public.diary_student_add_post(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.diary_mark_seen(text, text, text, boolean) to anon, authenticated;
grant execute on function public.diary_add_reply(text, text, text, text, text) to anon, authenticated;
grant execute on function public.diary_change_code(text, text, text) to anon, authenticated;
grant execute on function public.diary_teacher_data(text) to anon, authenticated;
grant execute on function public.diary_toggle_reply_heart(text, text) to anon, authenticated;

-- 12) Storage 버킷 diary-media — 일반 파일 허용 + 서버 크기 제한 15MB
--     · allowed_mime_types = null : hwp·ent·sb3 등 MIME 을 알려 주지 않는 파일 허용
--     · 위험한 실행 파일(.exe/.bat/.sh/.js 등)은 앱 확장자 허용 목록에서 막음
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('diary-media', 'diary-media', true, 15728640, null)
on conflict (id) do update
  set public = true,
      file_size_limit = 15728640,
      allowed_mime_types = null;

drop policy if exists diary_media_select on storage.objects;
drop policy if exists diary_media_insert on storage.objects;
drop policy if exists diary_media_update on storage.objects;
drop policy if exists diary_media_delete on storage.objects;

create policy diary_media_select on storage.objects
  for select to anon, authenticated using (bucket_id = 'diary-media');
create policy diary_media_insert on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'diary-media');
create policy diary_media_update on storage.objects
  for update to anon, authenticated using (bucket_id = 'diary-media') with check (bucket_id = 'diary-media');
create policy diary_media_delete on storage.objects
  for delete to anon, authenticated using (bucket_id = 'diary-media');

-- PostgREST 스키마 캐시를 바로 새로고침
notify pgrst, 'reload schema';

-- 끝! 패치 후에는 diary_ping 이 {"ok": true, "version": 2} 를 돌려줍니다.
