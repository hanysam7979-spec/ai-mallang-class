-- ══════════════════════════════════════════════════════════════
--  📒 하니쌤 교실 알림장 (/diary/) · Supabase 준비 SQL
--
--  사용법: Supabase → SQL Editor → New query 에 이 파일 전체를
--          붙여넣고 [Run] 한 번만 누르세요. (다시 실행해도 안전)
--
--  · 표 5개 : diary_classes / diary_students / diary_posts /
--             diary_replies / diary_settings
--  · Storage 버킷 1개 : diary-media (사진·영상)
--  · 기존 padlet_* · classroom_rosters 표는 건드리지 않습니다.
--
--  🔒 다른 아이 알림장은 절대 열리지 않아요:
--     표 5개는 RLS 로 anon 직접 읽기/쓰기를 모두 막고,
--     입장 코드(또는 선생님 비밀번호)를 확인하는
--     SECURITY DEFINER 함수를 통해서만 내 알림장을 돌려줍니다.
--     로그인 화면에는 반 이름과 학생 이름만 보입니다.
--
--  ⏳ 학생 글 승인:
--     학생이 올리는 글·사진·영상은 서버에서 무조건 status='pending' 으로 저장되고,
--     학부모 조회 함수(diary_login · p_role='parent')는 status='approved' 인 글만
--     돌려줍니다. 선생님이 [승인] 을 눌러야(status='approved') 부모님께 보입니다.
--     선생님이 쓰는 글은 처음부터 status='approved' 입니다.
-- ══════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- 1) 반
create table if not exists public.diary_classes (
  id         text primary key,
  name       text not null,
  sort       integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2) 학생 (입장 코드 포함 — 표 직접 접근은 막고, 선생님 함수로만 코드를 봅니다)
create table if not exists public.diary_students (
  id         text primary key,
  class_id   text not null references public.diary_classes(id) on delete cascade,
  name       text not null,
  code       text not null,
  created_at timestamptz not null default now()
);
create index if not exists diary_students_class_idx on public.diary_students (class_id, created_at);

-- 3) 알림장 글 (사진·영상은 Storage 경로만 저장)
--    status: 'approved'(부모님께 공개) | 'pending'(선생님 확인 대기)
--    · 선생님이 쓰는 글 → approved (즉시 공개)
--    · 학생이 올리는 글·사진·영상 → pending (선생님이 승인해야 부모님께 보임!)
create table if not exists public.diary_posts (
  id          text primary key,
  student_id  text not null references public.diary_students(id) on delete cascade,
  class_id    text not null,
  author_role text not null default 'teacher',   -- 'teacher' | 'student'
  author_name text not null default '',
  body        text not null default '',
  media       jsonb not null default '[]'::jsonb, -- [{kind:'image'|'video', path, name, size, type}]
  status      text not null default 'approved' check (status in ('pending', 'approved')),
  seen_at     timestamptz,                        -- 학부모 '확인했어요' 누른 시각
  seen_by     text,
  created_at  timestamptz not null default now()
);
-- (이미 만든 표에도 안전하게 적용)
alter table public.diary_posts add column if not exists status text not null default 'approved';
create index if not exists diary_posts_student_idx on public.diary_posts (student_id, created_at desc);
create index if not exists diary_posts_status_idx  on public.diary_posts (class_id, status, created_at desc);

-- 4) 답장 (학부모·학생·선생님 — 글만)
create table if not exists public.diary_replies (
  id              text primary key,
  post_id         text not null references public.diary_posts(id) on delete cascade,
  student_id      text not null references public.diary_students(id) on delete cascade,
  author_role     text not null,                 -- 'parent' | 'student' | 'teacher'
  author_name     text not null default '',
  body            text not null,
  read_by_teacher boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists diary_replies_student_idx on public.diary_replies (student_id, created_at);
create index if not exists diary_replies_post_idx    on public.diary_replies (post_id, created_at);

-- 5) 설정 (선생님 비밀번호 해시·이름)
create table if not exists public.diary_settings (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 기본 선생님 비밀번호 1234 (해시로 저장 · 교사 설정에서 변경 가능)
insert into public.diary_settings (id, data)
values ('teacher', jsonb_build_object('name', '하니쌤', 'pw_hash', crypt('1234', gen_salt('bf'))))
on conflict (id) do nothing;

-- 6) 표 직접 접근 차단 — anon 은 표를 읽지도 쓰지도 못합니다 (모든 접근은 아래 함수로만)
alter table public.diary_classes  enable row level security;
alter table public.diary_students enable row level security;
alter table public.diary_posts    enable row level security;
alter table public.diary_replies  enable row level security;
alter table public.diary_settings enable row level security;

revoke all on public.diary_classes, public.diary_students, public.diary_posts,
              public.diary_replies, public.diary_settings from anon, authenticated;

-- ──────────────────────────────────────────────────────────────
-- 7) 내부 도우미 — 선생님 비밀번호 확인 (anon 실행 불가)
-- ──────────────────────────────────────────────────────────────
create or replace function public.diary_pw_ok(p_pw text) returns boolean
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_hash text;
begin
  select data->>'pw_hash' into v_hash from public.diary_settings where id = 'teacher';
  if v_hash is null then return false; end if;
  return crypt(coalesce(p_pw, ''), v_hash) = v_hash;
end $$;

revoke all on function public.diary_pw_ok(text) from public, anon, authenticated;

-- ──────────────────────────────────────────────────────────────
-- 8) 로그인 화면용 공개 함수 — 반 이름과 학생 이름만 돌려줍니다 (코드 없음)
-- ──────────────────────────────────────────────────────────────
create or replace function public.diary_ping() returns jsonb
language sql security definer set search_path = public, extensions, pg_temp stable as $$
  select jsonb_build_object('ok', true, 'version', 1);
$$;

create or replace function public.diary_public_classes() returns jsonb
language sql security definer set search_path = public, extensions, pg_temp stable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'name', c.name, 'sort', c.sort,
           'studentCount', (select count(*) from public.diary_students s where s.class_id = c.id)
         ) order by c.sort, c.created_at), '[]'::jsonb)
  from public.diary_classes c;
$$;

create or replace function public.diary_public_students(p_class_id text) returns jsonb
language sql security definer set search_path = public, extensions, pg_temp stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.created_at, s.name), '[]'::jsonb)
  from public.diary_students s
  where s.class_id = p_class_id;
$$;

-- ──────────────────────────────────────────────────────────────
-- 9) 학생·학부모 함수 — 반드시 본인 입장 코드가 맞을 때만!
-- ──────────────────────────────────────────────────────────────

-- 9-1) 입장: 코드가 맞으면 그 학생의 알림장 + 답장을 돌려줍니다
--      · p_role = 'parent' (기본) : 승인(approved)된 글만 돌려줍니다 — 확인 대기 글은 절대 안 보여요
--      · p_role = 'student'        : 학생 본인 화면용 — 확인 대기(pending) 글도 함께 돌려줍니다
--      (2-인자 옛 버전이 남아 있으면 이름이 겹치지 않게 정리)
drop function if exists public.diary_login(text, text);

create or replace function public.diary_login(p_student_id text, p_code text, p_role text default 'parent') returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp stable as $$
declare
  v_student public.diary_students%rowtype;
  v_class   text;
  v_posts   jsonb;
  v_show_pending boolean := (coalesce(p_role, 'parent') = 'student');
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code <> coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  select name into v_class from public.diary_classes where id = v_student.class_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'student_id', p.student_id, 'class_id', p.class_id,
      'author_role', p.author_role, 'author_name', p.author_name,
      'body', p.body, 'media', p.media, 'status', p.status,
      'seen_at', p.seen_at, 'seen_by', p.seen_by,
      'created_at', p.created_at,
      'replies', case when p.status = 'approved' then coalesce((
         select jsonb_agg(jsonb_build_object(
             'id', r.id, 'post_id', r.post_id, 'student_id', r.student_id,
             'author_role', r.author_role, 'author_name', r.author_name,
             'body', r.body, 'created_at', r.created_at
           ) order by r.created_at)
         from public.diary_replies r where r.post_id = p.id
      ), '[]'::jsonb) else '[]'::jsonb end
    ) order by p.created_at desc), '[]'::jsonb)
  into v_posts
  from public.diary_posts p
  where p.student_id = p_student_id
    and (v_show_pending or p.status = 'approved');

  return jsonb_build_object('ok', true,
    'student', jsonb_build_object(
      'id', v_student.id, 'class_id', v_student.class_id,
      'name', v_student.name, 'class_name', coalesce(v_class, '')),
    'posts', v_posts);
end $$;

-- 9-2) 학생이 작품 글·사진·영상 올리기 (사진·영상은 Storage 경로만 전달)
--      🔒 클라이언트가 무엇을 보내든 status 는 서버에서 무조건 'pending' 으로 저장!
--      (선생님이 승인해야 부모님 화면에 보입니다)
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
  if not found or v_student.code <> coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null
     and jsonb_array_length(coalesce(p_media, '[]'::jsonb)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  v_id := 'p_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.diary_posts (id, student_id, class_id, author_role, author_name, body, media, status)
  values (v_id, v_student.id, v_student.class_id, 'student', v_student.name,
          coalesce(p_body, ''), coalesce(p_media, '[]'::jsonb), 'pending')
  returning * into v_row;

  return jsonb_build_object('ok', true,
    'post', to_jsonb(v_row) || jsonb_build_object('replies', '[]'::jsonb));
end $$;

-- 9-3) 학부모 '확인했어요' 켜기/끄기
create or replace function public.diary_mark_seen(
  p_student_id text, p_code text, p_post_id text, p_seen boolean default true
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
  v_row public.diary_posts%rowtype;
begin
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code <> coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;

  if coalesce(p_seen, true) then
    update public.diary_posts set seen_at = now(), seen_by = 'parent'
     where id = p_post_id and student_id = p_student_id and status = 'approved' returning * into v_row;
  else
    update public.diary_posts set seen_at = null, seen_by = null
     where id = p_post_id and student_id = p_student_id and status = 'approved' returning * into v_row;
  end if;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object('ok', true, 'post_id', v_row.id,
    'seen_at', v_row.seen_at, 'seen_by', v_row.seen_by);
end $$;

-- 9-4) 학부모·학생 답장 (글만 — 첨부 없음)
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
  if not found or v_student.code <> coalesce(p_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  if not exists (select 1 from public.diary_posts where id = p_post_id and student_id = p_student_id and status = 'approved') then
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

-- 9-5) 학생·학부모가 본인 입장 코드 바꾸기 (예전 코드가 맞을 때만 · 새 코드는 4~6자리 숫자)
--      (이미 setup.sql 을 실행한 서버에는 patch_change_code.sql 만 한 번 더 실행하면 돼요)
create or replace function public.diary_change_code(
  p_student_id text, p_old_code text, p_new_code text
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student public.diary_students%rowtype;
begin
  if coalesce(p_new_code, '') !~ '^[0-9]{4,6}$' then
    return jsonb_build_object('ok', false, 'error', 'format');
  end if;
  select * into v_student from public.diary_students where id = p_student_id;
  if not found or v_student.code <> coalesce(p_old_code, '') then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  update public.diary_students set code = p_new_code
   where id = p_student_id and code = coalesce(p_old_code, '');
  if not found then
    return jsonb_build_object('ok', false, 'error', 'code');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ──────────────────────────────────────────────────────────────
-- 10) 선생님 함수 — 모두 선생님 비밀번호(p_pw)가 맞을 때만 동작
-- ──────────────────────────────────────────────────────────────

create or replace function public.diary_teacher_login(p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp stable as $$
declare v_name text;
begin
  if not public.diary_pw_ok(p_pw) then
    return jsonb_build_object('ok', false, 'error', 'pw');
  end if;
  select coalesce(data->>'name', '하니쌤') into v_name from public.diary_settings where id = 'teacher';
  return jsonb_build_object('ok', true, 'name', coalesce(v_name, '하니쌤'));
end $$;

-- 10-1) 선생님 화면 전체 데이터 (반·학생·글·답장·사용량)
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
    'files',  count(m)
  ) into v_usage
  from public.diary_posts p, jsonb_array_elements(p.media) m;

  return jsonb_build_object('ok', true,
    'classes', v_classes, 'students', v_students, 'posts', v_posts, 'replies', v_replies,
    'settings', jsonb_build_object('teacher_name', coalesce(v_name, '하니쌤')),
    'usage', v_usage);
end $$;

-- 10-2) 반 추가/이름 수정
create or replace function public.diary_teacher_upsert_classes(p_pw text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_item jsonb;
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into public.diary_classes (id, name, sort)
    values (
      coalesce(nullif(v_item->>'id', ''), 'c_' || replace(gen_random_uuid()::text, '-', '')),
      coalesce(nullif(btrim(v_item->>'name'), ''), '새 반'),
      coalesce((v_item->>'sort')::int, 0)
    )
    on conflict (id) do update set name = excluded.name, sort = excluded.sort;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

-- 10-3) 반 삭제 (그 반 학생·알림장·답장까지 함께 정리)
create or replace function public.diary_teacher_delete_class(p_pw text, p_class_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  delete from public.diary_classes where id = p_class_id;
  return jsonb_build_object('ok', true);
end $$;

-- 10-4) 학생 추가/이름·코드 수정 (여러 명 한 번에)
create or replace function public.diary_teacher_upsert_students(p_pw text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_item jsonb;
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into public.diary_students (id, class_id, name, code)
    values (
      coalesce(nullif(v_item->>'id', ''), 's_' || replace(gen_random_uuid()::text, '-', '')),
      v_item->>'class_id',
      btrim(v_item->>'name'),
      coalesce(nullif(v_item->>'code', ''), lpad((1000 + floor(random() * 9000))::int::text, 4, '0'))
    )
    on conflict (id) do update
      set class_id = excluded.class_id, name = excluded.name, code = excluded.code;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

-- 10-5) 학생 삭제 (그 학생의 알림장·답장까지 함께 정리)
create or replace function public.diary_teacher_delete_student(p_pw text, p_student_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  delete from public.diary_students where id = p_student_id;
  return jsonb_build_object('ok', true);
end $$;

-- 10-6) 선생님 알림장 쓰기 — 여러 학생(반 전체)에게 한 번에
create or replace function public.diary_teacher_add_posts(
  p_pw text, p_student_ids jsonb, p_body text, p_media jsonb default '[]'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_sid text; v_student public.diary_students%rowtype;
  v_name text; v_ids jsonb := '[]'::jsonb; v_id text;
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null
     and jsonb_array_length(coalesce(p_media, '[]'::jsonb)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  select coalesce(data->>'name', '하니쌤') into v_name from public.diary_settings where id = 'teacher';
  for v_sid in select jsonb_array_elements_text(coalesce(p_student_ids, '[]'::jsonb)) loop
    select * into v_student from public.diary_students where id = v_sid;
    if found then
      v_id := 'p_' || replace(gen_random_uuid()::text, '-', '');
      insert into public.diary_posts (id, student_id, class_id, author_role, author_name, body, media, status)
      values (v_id, v_student.id, v_student.class_id, 'teacher', coalesce(v_name, '하니쌤'),
              coalesce(p_body, ''), coalesce(p_media, '[]'::jsonb), 'approved');
      v_ids := v_ids || to_jsonb(v_id);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'ids', v_ids);
end $$;

-- 10-7) 선생님 답장 (글만)
create or replace function public.diary_teacher_add_reply(p_pw text, p_post_id text, p_body text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_student_id text; v_name text; v_id text; v_row public.diary_replies%rowtype;
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;
  select student_id into v_student_id from public.diary_posts where id = p_post_id;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;

  select coalesce(data->>'name', '하니쌤') into v_name from public.diary_settings where id = 'teacher';
  v_id := 'r_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.diary_replies (id, post_id, student_id, author_role, author_name, body, read_by_teacher)
  values (v_id, p_post_id, v_student_id, 'teacher', coalesce(v_name, '하니쌤'), btrim(p_body), true)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'reply', to_jsonb(v_row));
end $$;

-- 10-8) 글 삭제 (답장도 함께), 답장 삭제
create or replace function public.diary_teacher_delete_posts(p_pw text, p_ids jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  delete from public.diary_posts
   where id in (select jsonb_array_elements_text(coalesce(p_ids, '[]'::jsonb)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.diary_teacher_delete_reply(p_pw text, p_reply_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  delete from public.diary_replies where id = p_reply_id;
  return jsonb_build_object('ok', true);
end $$;

-- 10-8-1) 학생 글이 올라온 글 승인(부모님께 공개) / 다시 대기로 되돌리기
create or replace function public.diary_teacher_set_post_status(p_pw text, p_ids jsonb, p_status text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  if coalesce(p_status, '') not in ('approved', 'pending') then
    return jsonb_build_object('ok', false, 'error', 'status');
  end if;
  update public.diary_posts set status = p_status
   where id in (select jsonb_array_elements_text(coalesce(p_ids, '[]'::jsonb)));
  return jsonb_build_object('ok', true);
end $$;

-- 10-9) 글의 첨부 목록 바꾸기 (오래된 영상만 빼기 할 때 사용)
create or replace function public.diary_teacher_set_post_media(p_pw text, p_post_id text, p_media jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  update public.diary_posts set media = coalesce(p_media, '[]'::jsonb) where id = p_post_id;
  return jsonb_build_object('ok', true);
end $$;

-- 10-10) 학부모 새 답장 '읽음' 처리
create or replace function public.diary_teacher_mark_read(p_pw text, p_student_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  update public.diary_replies set read_by_teacher = true
   where student_id = p_student_id and author_role = 'parent' and read_by_teacher = false;
  return jsonb_build_object('ok', true);
end $$;

-- 10-11) 선생님 비밀번호 변경
create or replace function public.diary_teacher_set_password(p_pw text, p_new_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.diary_pw_ok(p_pw) then return jsonb_build_object('ok', false, 'error', 'pw'); end if;
  if length(coalesce(p_new_pw, '')) < 4 or length(p_new_pw) > 20 then
    return jsonb_build_object('ok', false, 'error', 'length');
  end if;
  update public.diary_settings
     set data = data || jsonb_build_object('pw_hash', crypt(p_new_pw, gen_salt('bf'))), updated_at = now()
   where id = 'teacher';
  if not found then
    insert into public.diary_settings (id, data)
    values ('teacher', jsonb_build_object('name', '하니쌤', 'pw_hash', crypt(p_new_pw, gen_salt('bf'))));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ──────────────────────────────────────────────────────────────
-- 11) 함수 실행 권한 — anon·authenticated 에게만 열어 둡니다
-- ──────────────────────────────────────────────────────────────
revoke all on function public.diary_ping() from public;
revoke all on function public.diary_public_classes() from public;
revoke all on function public.diary_public_students(text) from public;
revoke all on function public.diary_login(text, text, text) from public;
revoke all on function public.diary_student_add_post(text, text, text, jsonb) from public;
revoke all on function public.diary_mark_seen(text, text, text, boolean) from public;
revoke all on function public.diary_add_reply(text, text, text, text, text) from public;
revoke all on function public.diary_change_code(text, text, text) from public;
revoke all on function public.diary_teacher_login(text) from public;
revoke all on function public.diary_teacher_data(text) from public;
revoke all on function public.diary_teacher_upsert_classes(text, jsonb) from public;
revoke all on function public.diary_teacher_delete_class(text, text) from public;
revoke all on function public.diary_teacher_upsert_students(text, jsonb) from public;
revoke all on function public.diary_teacher_delete_student(text, text) from public;
revoke all on function public.diary_teacher_add_posts(text, jsonb, text, jsonb) from public;
revoke all on function public.diary_teacher_add_reply(text, text, text) from public;
revoke all on function public.diary_teacher_delete_posts(text, jsonb) from public;
revoke all on function public.diary_teacher_delete_reply(text, text) from public;
revoke all on function public.diary_teacher_set_post_status(text, jsonb, text) from public;
revoke all on function public.diary_teacher_set_post_media(text, text, jsonb) from public;
revoke all on function public.diary_teacher_mark_read(text, text) from public;
revoke all on function public.diary_teacher_set_password(text, text) from public;

grant execute on function public.diary_ping() to anon, authenticated;
grant execute on function public.diary_public_classes() to anon, authenticated;
grant execute on function public.diary_public_students(text) to anon, authenticated;
grant execute on function public.diary_login(text, text, text) to anon, authenticated;
grant execute on function public.diary_student_add_post(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.diary_mark_seen(text, text, text, boolean) to anon, authenticated;
grant execute on function public.diary_add_reply(text, text, text, text, text) to anon, authenticated;
grant execute on function public.diary_change_code(text, text, text) to anon, authenticated;
grant execute on function public.diary_teacher_login(text) to anon, authenticated;
grant execute on function public.diary_teacher_data(text) to anon, authenticated;
grant execute on function public.diary_teacher_upsert_classes(text, jsonb) to anon, authenticated;
grant execute on function public.diary_teacher_delete_class(text, text) to anon, authenticated;
grant execute on function public.diary_teacher_upsert_students(text, jsonb) to anon, authenticated;
grant execute on function public.diary_teacher_delete_student(text, text) to anon, authenticated;
grant execute on function public.diary_teacher_add_posts(text, jsonb, text, jsonb) to anon, authenticated;
grant execute on function public.diary_teacher_add_reply(text, text, text) to anon, authenticated;
grant execute on function public.diary_teacher_delete_posts(text, jsonb) to anon, authenticated;
grant execute on function public.diary_teacher_delete_reply(text, text) to anon, authenticated;
grant execute on function public.diary_teacher_set_post_status(text, jsonb, text) to anon, authenticated;
grant execute on function public.diary_teacher_set_post_media(text, text, jsonb) to anon, authenticated;
grant execute on function public.diary_teacher_mark_read(text, text) to anon, authenticated;
grant execute on function public.diary_teacher_set_password(text, text) to anon, authenticated;

-- ──────────────────────────────────────────────────────────────
-- 12) Storage 버킷 diary-media — 사진·영상 저장 (이미 있으면 그대로 둡니다)
--     · 사진: 최대 1280px WebP/JPEG 자동 압축 / 영상: 1개 15MB 이하
-- ──────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('diary-media', 'diary-media', true)
on conflict (id) do update set public = true;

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

-- 끝! 이제 /diary/ 페이지를 새로고침하면 상단 배지가 🟢 서버 연결됨 으로 바뀝니다.
