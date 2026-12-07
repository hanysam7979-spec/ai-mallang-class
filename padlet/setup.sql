-- ══════════════════════════════════════════════════════════════
--  45개 게시판 패들렛 · Supabase 준비 SQL
--  Supabase → SQL Editor 에 이 파일 전체를 붙여넣고 [Run] 한 번만!
--  · 표 3개: padlet_config / padlet_posts / padlet_comments
--  · 기존 교실 명단 표(classroom_rosters)는 건드리지 않습니다.
-- ══════════════════════════════════════════════════════════════

-- 1) 게시판 이름표 (45개 이름 한 줄)
create table if not exists public.padlet_config (
  id          text primary key,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- 2) 작품 (HTML 게임 본문까지 이 표에 저장 → Storage 버킷 필요 없음)
create table if not exists public.padlet_posts (
  id           text primary key,
  board_num    integer not null,
  title        text not null default '',
  body         text default '',
  file_name    text,
  html_content text,
  stickers     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists padlet_posts_board_idx on public.padlet_posts (board_num, created_at desc);

-- 3) 댓글
create table if not exists public.padlet_comments (
  id          text primary key,
  post_id     text not null,
  name        text default '친구',
  body        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists padlet_comments_post_idx on public.padlet_comments (post_id, created_at);

-- 4) 로그인 없는 교실이므로 anon 키로 읽고 쓰되, 행 단위 보안(RLS)은 켜 둡니다
alter table public.padlet_config   enable row level security;
alter table public.padlet_posts    enable row level security;
alter table public.padlet_comments enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.padlet_config   to anon, authenticated;
grant select, insert, update, delete on public.padlet_posts    to anon, authenticated;
grant select, insert, update, delete on public.padlet_comments to anon, authenticated;

-- 5) 정책 (select / insert / update / delete) — 다시 실행해도 오류 없이
drop policy if exists padlet_config_read   on public.padlet_config;
drop policy if exists padlet_config_insert on public.padlet_config;
drop policy if exists padlet_config_update on public.padlet_config;
drop policy if exists padlet_config_delete on public.padlet_config;
create policy padlet_config_read   on public.padlet_config for select to anon, authenticated using (true);
create policy padlet_config_insert on public.padlet_config for insert to anon, authenticated with check (true);
create policy padlet_config_update on public.padlet_config for update to anon, authenticated using (true) with check (true);
create policy padlet_config_delete on public.padlet_config for delete to anon, authenticated using (true);

drop policy if exists padlet_posts_read   on public.padlet_posts;
drop policy if exists padlet_posts_insert on public.padlet_posts;
drop policy if exists padlet_posts_update on public.padlet_posts;
drop policy if exists padlet_posts_delete on public.padlet_posts;
create policy padlet_posts_read   on public.padlet_posts for select to anon, authenticated using (true);
create policy padlet_posts_insert on public.padlet_posts for insert to anon, authenticated with check (true);
create policy padlet_posts_update on public.padlet_posts for update to anon, authenticated using (true) with check (true);
create policy padlet_posts_delete on public.padlet_posts for delete to anon, authenticated using (true);

drop policy if exists padlet_comments_read   on public.padlet_comments;
drop policy if exists padlet_comments_insert on public.padlet_comments;
drop policy if exists padlet_comments_update on public.padlet_comments;
drop policy if exists padlet_comments_delete on public.padlet_comments;
create policy padlet_comments_read   on public.padlet_comments for select to anon, authenticated using (true);
create policy padlet_comments_insert on public.padlet_comments for insert to anon, authenticated with check (true);
create policy padlet_comments_update on public.padlet_comments for update to anon, authenticated using (true) with check (true);
create policy padlet_comments_delete on public.padlet_comments for delete to anon, authenticated using (true);

-- 6) 실시간 반영 (이미 추가돼 있으면 조용히 넘어갑니다)
do $$
begin
  begin
    alter publication supabase_realtime add table public.padlet_posts;
  exception when others then null;
  end;
  begin
    alter publication supabase_realtime add table public.padlet_comments;
  exception when others then null;
  end;
end $$;

-- 끝! 이제 45개 게시판 페이지를 새로고침하면 🟢 서버 연결로 바뀝니다.
