#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
☁️ 방학 보강 일정 메모패드 (/makeup/) — 로컬 Playwright 검증

실행:
  python3 makeup/verify.py          # 로컬 검증 전체 (정적 SQL 검사 + 3개 해상도 + 스크린샷 3장)
  python3 makeup/verify.py --live   # 배포된 GitHub Pages 라이브 페이지 확인 (SQL 실행 전 🟡 로컬 체험 모드)

검증 내용
· 정적: makeup/setup.sql 구문(pglast) · `<>`/`!=` 없음 · `is distinct from` 사용 · 표 2개·RLS·함수 4종·grant 확인
        · index.html 에 박아 둔 #sqlText == makeup/setup.sql · '말랑' 문자열/링크 0
· 🟡 로컬 체험 모드 (makeup_ping 404 모의):
  - 잠금 화면: 틀린 비번 거부(흔들림·안내) · 맞는 비번 통과 · '이 기기에서 로그인 유지' · 잠금 버튼(세션 삭제)
  - 서버 배지 클릭 → setup.sql 복사 모달 · Supabase SQL Editor 링크 · [setup.sql 전체 복사] → 클립보드 == setup.sql
  - 기존 메모패드 회귀: 월간→주간 단방향 연동 · 주간 전용 메모 · 형광펜 토글 · 색칠/편집 모드 백드롭(.wknbk)
    · Enter 새 줄 무색 분리(insertNoteBreak) · JSON 백업(내려받기) · JSON 복원(불러오기) · 자동 저장 배지
  - 비밀번호 변경(로컬) — 오류 안내 3종 + 변경 후 새 비번으로만 열림
· 🟢 서버 연결 모드 (makeup_ping/load/save/change_pin 응답 모의 · 메모리 백엔드):
  - '🟢 서버 연결됨' 배지 · 틀린 비번은 서버 load 거부 · 맞는 비번 → 서버 내용 로드
  - 편집 후 ~700ms 디바운스 → makeup_save 호출 · '☁️ 저장 중…' → '☁️ 저장됨 HH:MM' · localStorage 임시 백업
  - 형광펜 변경도 makeup_save · 새로고침(서버에서 다시 불러오기) · JSON 복원 → 즉시(디바운스 없이) makeup_save
  - 저장 실패 모의(500) → '⚠️ 저장 실패' → 다음 저장 성공 시 복구
  - 비밀번호 변경 모의(makeup_change_pin) → 잠금 → 예전 비번 거부 / 새 비번 통과 → 로그인 유지 새로고침(자동 열림)
· 레이아웃: 1920×900 / 1280×720 / 390×844 가로 넘침 0 · 잠금 화면/잠긴 상태 인쇄 숨김 · 콘솔/페이지 에러 0 · 말랑컴실 링크 0
· 스크린샷: /workspace/downloads/방학보강_웹_잠금화면.png (1920×900)
            /workspace/downloads/방학보강_웹_메인.png (1920×900)
            /workspace/downloads/방학보강_웹_모바일.png (390×844)
"""
import datetime
import functools
import http.server
import json
import os
import re
import socketserver
import sys
import threading
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                     # /workspace/ai-mallang-class
WORK = "/workspace/tmp/makeup_verify"
DOWNLOADS = "/workspace/downloads"
PORT = 8851
URL = f"http://127.0.0.1:{PORT}/makeup/"
LIVE_URL = "https://hanysam7979-spec.github.io/ai-mallang-class/makeup/"
SQL_EDITOR_URL = "https://supabase.com/dashboard/project/sspmekdqtlzuezebnygc/sql/new"

CORS = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "POST, OPTIONS",
}
PING_404 = ('{"code":"PGRST202","message":"Could not find the function public.makeup_ping",'
            '"details":null,"hint":null}')

CHROME_CANDIDATES = [
    "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
    os.environ.get("CHROME_PATH", ""),
]


def ensure_libs():
    """이 작업 환경에는 크롬이 쓰는 공유 라이브러리가 별도 폴더에 있어 LD_LIBRARY_PATH 를 보태 줍니다."""
    dirs = [
        "/workspace/browsertmp/root/usr/lib/x86_64-linux-gnu",
        "/workspace/.libs",
        "/workspace/tools/syslibs/usr/lib/x86_64-linux-gnu",
    ]
    add = [d for d in dirs if os.path.isdir(d)]
    if not add:
        return
    cur = os.environ.get("LD_LIBRARY_PATH", "")
    os.environ["LD_LIBRARY_PATH"] = ":".join(add + ([cur] if cur else []))


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


# ── 결과 기록 ──────────────────────────────────────────────
RESULTS = []


def check(name, ok, detail=""):
    ok = bool(ok)
    RESULTS.append((name, ok))
    d = ("" if detail is None else ("  · " + str(detail)[:260]))
    print(("PASS  " if ok else "FAIL  ") + name + d, flush=True)
    return ok


def wait_until(pg, pred, timeout_ms=5000, step=40):
    """Playwright 이벤트(라우트 콜백)를 돌리면서 pred() 가 참이 될 때까지 기다린다."""
    t0 = time.monotonic()
    while (time.monotonic() - t0) * 1000 < timeout_ms:
        try:
            v = pred()
            if v:
                return True, round((time.monotonic() - t0) * 1000)
        except Exception:
            pass
        pg.wait_for_timeout(step)
    return False, round((time.monotonic() - t0) * 1000)


# ── 로컬 정적 서버 ──────────────────────────────────────────
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()


def start_server():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=ROOT))
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


# ── Supabase RPC 모의 ───────────────────────────────────────
class MockBackend:
    """실서버 모드 검증용 메모리 백엔드 (makeup_ping/load/save/change_pin)."""

    def __init__(self, pin="1234", data=None, updated_at=None):
        self.pin = pin
        self.data = data if data is not None else {}
        self.updated_at = updated_at or now_iso()
        self.calls = []                 # [{"name","body","t"}]
        self.saves = 0
        self.loads = 0
        self.pings = 0
        self.pin_changes = 0
        self.fail_save = False

    def handle(self, route, request):
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=CORS, body="")
        name = request.url.rsplit("/", 1)[-1]
        try:
            body = json.loads(request.post_data or "{}")
        except Exception:
            body = {}
        self.calls.append({"name": name, "body": body, "t": time.monotonic()})

        def ok(obj):
            return route.fulfill(status=200, headers={**CORS, "content-type": "application/json"},
                                 body=json.dumps(obj, ensure_ascii=False))

        if name == "makeup_ping":
            self.pings += 1
            return ok({"ok": True, "version": 1})
        if name == "makeup_load":
            self.loads += 1
            if body.get("p_pin") != self.pin:
                return ok({"ok": False, "error": "pin"})
            return ok({"ok": True, "data": self.data, "updated_at": self.updated_at})
        if name == "makeup_save":
            if self.fail_save:
                return route.fulfill(status=500, headers={**CORS, "content-type": "application/json"},
                                     body=json.dumps({"message": "mock save failure"}))
            if body.get("p_pin") != self.pin:
                return ok({"ok": False, "error": "pin"})
            pdata = body.get("p_data")
            if not isinstance(pdata, dict):
                return ok({"ok": False, "error": "data"})
            self.data = pdata
            self.saves += 1
            self.updated_at = now_iso()
            return ok({"ok": True, "updated_at": self.updated_at})
        if name == "makeup_change_pin":
            if body.get("p_old_pin") != self.pin:
                return ok({"ok": False, "error": "pin"})
            np = body.get("p_new_pin") or ""
            if not re.match(r"^[0-9]{4,12}$", np):
                return ok({"ok": False, "error": "length"})
            self.pin = np
            self.pin_changes += 1
            return ok({"ok": True})
        return route.fulfill(status=404, headers={**CORS, "content-type": "application/json"},
                             body='{"code":"PGRST202","message":"Could not find the function"}')

    def calls_of(self, name):
        return [c for c in self.calls if c["name"] == name]


def mock_local(ctx):
    """SQL 실행 전 상태 재현 — 모든 RPC 가 404 (PGRST202)."""
    def handler(route, request):
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=CORS, body="")
        return route.fulfill(status=404, headers={**CORS, "content-type": "application/json"}, body=PING_404)
    ctx.route("**/rest/v1/rpc/**", handler)


def mock_server(ctx, backend):
    ctx.route("**/rest/v1/rpc/**", backend.handle)


# ── 페이지 추적 ─────────────────────────────────────────────
def tracked_page(ctx):
    pg = ctx.new_page()
    st = {"console_err": [], "page_err": [], "bad_resp": [], "loads": 0, "dialogs": [],
          "rpc_urls": []}

    def on_console(m):
        if m.type == "error":
            st["console_err"].append(m.text)

    def on_pageerror(e):
        st["page_err"].append(str(e))

    def on_response(r):
        if "/rest/v1/rpc/" in r.url:
            st["rpc_urls"].append((r.request.method, r.url.rsplit("/", 1)[-1], r.status))
        if r.status >= 400:
            st["bad_resp"].append({"status": r.status, "url": r.url, "method": r.request.method})

    def on_dialog(d):
        st["dialogs"].append(d.message)
        d.accept()

    pg.on("console", on_console)
    pg.on("pageerror", on_pageerror)
    pg.on("response", on_response)
    pg.on("dialog", on_dialog)
    return pg, st


def goto(pg, st):
    st["loads"] += 1
    pg.goto(URL, wait_until="load", timeout=40000)
    pg.wait_for_function("document.body.dataset.ready === '1'", timeout=20000)
    pg.wait_for_timeout(200)


def check_pg_errors(tag, st, extra_allowed=None):
    """extra_allowed: [(status, url_suffix)] — 일부러 만든 실패 응답."""
    allowed = list(extra_allowed or [])

    def is_allowed(b):
        for code, suffix in allowed:
            if b["status"] == code and b["url"].endswith(suffix):
                return True
        return False

    unexpected_resp = [b for b in st["bad_resp"] if not is_allowed(b)]
    unexpected_console = [t for t in st["console_err"] if not t.startswith("Failed to load resource")]
    net_msgs = [t for t in st["console_err"] if t.startswith("Failed to load resource")]
    check(f"[{tag}] JS 콘솔 에러 0건", len(unexpected_console) == 0, unexpected_console[:3])
    check(f"[{tag}] pageerror 0건", len(st["page_err"]) == 0, st["page_err"][:3])
    check(f"[{tag}] 예상 외 실패 응답 0건", len(unexpected_resp) == 0, unexpected_resp[:4])
    check(f"[{tag}] 콘솔 'Failed to load resource' 수 == 실패 응답 수",
          len(net_msgs) == len(st["bad_resp"]), {"console": len(net_msgs), "responses": len(st["bad_resp"])})


def overflow_ok(pg):
    o = pg.evaluate("""(() => ({
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
        bw: document.body.scrollWidth, iw: window.innerWidth,
        app: (() => { const a = document.querySelector('.app'); return a ? {sw: a.scrollWidth, cw: a.clientWidth} : null; })()
    }))()""")
    ok = o["sw"] <= o["cw"] and o["bw"] <= o["cw"] and (o["app"] is None or o["app"]["sw"] <= o["app"]["cw"] + 1)
    return ok, o


def no_mallang(tag, pg):
    links = pg.evaluate("Array.from(document.querySelectorAll('a[href]')).map(a => ({href: a.getAttribute('href'), text: (a.textContent || '').trim()}))")
    bad = []
    for l in links:
        h = l["href"] or ""
        if h.startswith("data:"):
            continue
        if "supabase.com/dashboard" in h or h == "setup.sql":
            continue
        bad.append(h)
    html_has = pg.evaluate("document.documentElement.outerHTML.includes('말랑')")
    check(f"[{tag}] 말랑컴실 링크 0건 · '말랑' 문자열 0건", len(bad) == 0 and not html_has,
          {"bad_links": bad, "html_has_mallang": html_has, "n_links": len(links)})
    return links


def toast_text(pg):
    try:
        return pg.locator("#toast").inner_text().strip()
    except Exception:
        return ""


# ════════════════════════════════════════════════════════════
#  정적 검사 — setup.sql · index.html
# ════════════════════════════════════════════════════════════
def phase_static():
    print("\n════════ A. 정적 검사 (setup.sql · index.html) ════════", flush=True)
    sql_path = os.path.join(HERE, "setup.sql")
    html_path = os.path.join(HERE, "index.html")
    sql = open(sql_path, encoding="utf-8").read()
    html = open(html_path, encoding="utf-8").read()

    check("setup.sql 존재", len(sql) > 1000, f"{len(sql)}자")

    # `<>` / `!=` 금지 · is distinct from 사용
    check("setup.sql 에 `<>` 없음", "<>" not in sql)
    check("setup.sql 에 `!=` 없음", "!=" not in sql)
    check("setup.sql 이 `is distinct from` 로 비교", sql.count("is distinct from") >= 3, sql.count("is distinct from"))

    # pglast 구문 확인
    try:
        import pglast
        from pglast import parse_plpgsql
        stmts = pglast.parse_sql(sql)
        check("pglast 전체 SQL 구문 OK", len(stmts) >= 19, f"{len(stmts)}개 문장")
        blocks = re.findall(r"as \$\$(.*?)\$\$", sql, re.S)
        bodies_ok = True
        detail = []
        for i, b in enumerate(blocks):
            if "jsonb_build_object('ok', true, 'version'" in b:
                pglast.parse_sql(b)
                detail.append(f"{i}:sql")
            else:
                wrap = ("create function f(p_pin text, p_old_pin text, p_new_pin text, p_data jsonb) "
                        "returns jsonb language plpgsql as $$\n" + b + "\n$$;")
                parse_plpgsql(wrap)
                detail.append(f"{i}:plpgsql")
        check("함수 본문 4개 구문 OK (sql 1 · plpgsql 3)", len(blocks) == 4 and bodies_ok, ", ".join(detail))
    except ImportError:
        print("SKIP  pglast 미설치 — 구문 검사 생략", flush=True)
    except Exception as e:
        check("pglast SQL 구문 검사", False, f"{type(e).__name__}: {e}")

    # 표 · 기본값 · RLS
    check("표 makeup_settings (id text primary key, pin text not null, updated_at)",
          "create table if not exists public.makeup_settings" in sql and
          re.search(r"create table if not exists public\.makeup_settings\s*\(\s*id\s+text primary key,\s*pin\s+text not null,\s*updated_at\s+timestamptz", sql) is not None)
    check("표 makeup_state (id text primary key, data jsonb not null default '{}'::jsonb, updated_at)",
          "create table if not exists public.makeup_state" in sql and
          re.search(r"create table if not exists public\.makeup_state\s*\(\s*id\s+text primary key,\s*data\s+jsonb not null default '\{\}'::jsonb,\s*updated_at\s+timestamptz not null default now\(\)", sql) is not None)
    check("기본 행 makeup_settings: ('main','1234') + on conflict (id) do nothing",
          re.search(r"insert into public\.makeup_settings \(id, pin, updated_at\)\s*values \('main', '1234', now\(\)\)\s*on conflict \(id\) do nothing;", sql) is not None)
    check("기본 행 makeup_state: ('main','{}'::jsonb) + on conflict (id) do nothing",
          re.search(r"insert into public\.makeup_state \(id, data, updated_at\)\s*values \('main', '\{\}'::jsonb, now\(\)\)\s*on conflict \(id\) do nothing;", sql) is not None)
    check("RLS 활성화 2개 표",
          "alter table public.makeup_settings enable row level security;" in sql and
          "alter table public.makeup_state    enable row level security;" in sql)
    check("정책(create policy) 없음 → anon/authenticated 직접 접근 전부 차단",
          "create policy" not in sql.lower() and "drop policy" not in sql.lower())
    check("표 직접 권한 회수 (revoke all on table ... from anon, authenticated)",
          re.search(r"revoke all on table public\.makeup_settings, public\.makeup_state from anon, authenticated;", sql) is not None)

    # 함수 4종
    check("함수 makeup_ping() → jsonb_build_object('ok', true, 'version', 1)",
          re.search(r"create or replace function public\.makeup_ping\(\) returns jsonb", sql) is not None and
          "select jsonb_build_object('ok', true, 'version', 1);" in sql)
    check("함수 makeup_load(p_pin text) — 불일치 {'ok':false,'error':'pin'} / 일치 data·updated_at",
          "create or replace function public.makeup_load(p_pin text) returns jsonb" in sql and
          "'error', 'pin'" in sql and "'data', coalesce(v_data, '{}'::jsonb)" in sql and "'updated_at', v_ts" in sql)
    check("함수 makeup_save(p_pin text, p_data jsonb) — upsert + updated_at 반환",
          "create or replace function public.makeup_save(p_pin text, p_data jsonb) returns jsonb" in sql and
          "on conflict (id) do update" in sql and "returning updated_at into v_ts;" in sql)
    check("함수 makeup_change_pin(p_old_pin text, p_new_pin text) — 기존 비번·새 비번(4~12자리) 검증",
          "create or replace function public.makeup_change_pin(p_old_pin text, p_new_pin text) returns jsonb" in sql and
          "not (p_new_pin ~ '^[0-9]{4,12}$')" in sql and "set pin = p_new_pin" in sql)
    check("SECURITY DEFINER 함수 4개",
          sql.count("language plpgsql security definer") + sql.count("language sql security definer") == 4,
          {"plpgsql": sql.count("language plpgsql security definer"), "sql": sql.count("language sql security definer")})
    for fn in ["public.makeup_ping()", "public.makeup_load(text)",
               "public.makeup_save(text, jsonb)", "public.makeup_change_pin(text, text)"]:
        esc = re.escape(fn)
        has_grant = re.search(r"grant execute on function " + esc + r" to anon, authenticated;", sql) is not None
        has_rev = re.search(r"revoke all on function " + esc + r" from public;", sql) is not None
        check(f"grant execute on function {fn} to anon, authenticated (+ revoke from public)", has_grant and has_rev)

    # index.html 에 박아 둔 SQL == setup.sql
    m = re.search(r'<script type="text/plain" id="sqlText">(.*?)</script>', html, re.S)
    embedded = m.group(1).strip() if m else ""
    check("index.html #sqlText == setup.sql", embedded == sql.strip(), {"embedded": len(embedded), "file": len(sql.strip())})
    check("index.html 에 말랑 문자열 없음", "말랑" not in html)

    # 필수 요소/문구 존재
    for needle in ["id=\"lockScreen\"", "id=\"lockPin\"", "id=\"lockRemember\"", "id=\"lockBtn\"",
                   "id=\"serverBadge\"", "id=\"saveBadge\"", "id=\"refreshBtn\"", "id=\"changePinBtn\"",
                   "id=\"lockNowBtn\"", "id=\"modalRoot\"", "id=\"toast\"", "insertNoteBreak",
                   "wknbk", "noteDisplayMap", "rebaseLineMap", "weeklyHighlights", "weeklyNotes",
                   "makeup_ping", "makeup_load", "makeup_save", "makeup_change_pin", "SQL_EDITOR_URL"]:
        if needle not in html:
            check(f"index.html 에 {needle} 존재", False)
    check("index.html 필수 요소·함수 모두 존재", all(n in html for n in [
        'id="lockScreen"', 'id="lockPin"', 'id="lockRemember"', 'id="lockBtn"',
        'id="serverBadge"', 'id="saveBadge"', 'id="refreshBtn"', 'id="changePinBtn"',
        'id="lockNowBtn"', 'id="modalRoot"', 'id="toast"', "insertNoteBreak", "wknbk", "noteDisplayMap",
        "rebaseLineMap", "weeklyHighlights", "weeklyNotes", "makeup_ping", "makeup_load",
        "makeup_save", "makeup_change_pin", "SQL_EDITOR_URL"]))
    check("SQL Editor 링크 상수", SQL_EDITOR_URL in html and SQL_EDITOR_URL ==
          "https://supabase.com/dashboard/project/sspmekdqtlzuezebnygc/sql/new")
    check("인쇄 숨김 CSS (.lockScreen/.modalRoot/.toast · body.locked .app)",
          ".lockScreen,.modalRoot,.toast{display:none !important}" in html and
          "body.locked .app{display:none !important}" in html)


# ════════════════════════════════════════════════════════════
#  Phase 1 — 🟡 로컬 체험 모드 (1920×900)
# ════════════════════════════════════════════════════════════
def phase_local(browser):
    print("\n════════ B. 🟡 로컬 체험 모드 — 잠금 화면 · 모달 · 기존 기능 회귀 ════════", flush=True)
    ctx = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul",
                              accept_downloads=True)
    try:
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=f"http://127.0.0.1:{PORT}")
    except Exception as e:
        print("clipboard permission:", e)
    mock_local(ctx)
    pg, st = tracked_page(ctx)
    goto(pg, st)

    # ── 1. 잠금 화면 ────────────────────────────────────────
    check("처음 열면 잠금 화면 표시 (body.locked · #lockScreen 보임)",
          pg.evaluate("document.body.classList.contains('locked')") and pg.locator("#lockScreen").is_visible(),
          pg.evaluate("getComputedStyle(document.getElementById('lockScreen')).display"))
    check("잠금 화면 제목 '방학 보강 일정 메모패드'", pg.inner_text("#lockTitle").strip() == "방학 보강 일정 메모패드",
          pg.inner_text("#lockTitle"))
    check("잠금 화면 모드 배지 '🟡 로컬 체험 모드'", pg.inner_text("#lockMode").strip() == "🟡 로컬 체험 모드",
          pg.inner_text("#lockMode"))
    check("잠금 상태에서 앱(.app)은 display:none (뒤에 내용 비노출)",
          pg.evaluate("getComputedStyle(document.querySelector('.app')).display") == "none")
    check("비밀번호 입력칸 (#lockPin, type=password) · '이 기기에서 로그인 유지' 체크박스 · '열기' 버튼",
          pg.get_attribute("#lockPin", "type") == "password" and pg.locator("#lockRemember").count() == 1
          and pg.inner_text("#lockBtn").strip() == "열기"
          and "이 기기에서 로그인 유지" in pg.locator(".lockRemember").inner_text())
    check("잠금 화면 첫 안내 '처음 비밀번호는 1234'", "1234" in pg.locator(".lockHint").inner_text())

    # 잠긴 상태 인쇄 미리보기 — 잠금 화면·앱 모두 숨김
    pg.emulate_media(media="print")
    pr0 = pg.evaluate("({lock: getComputedStyle(document.getElementById('lockScreen')).display, app: getComputedStyle(document.querySelector('.app')).display})")
    check("인쇄(잠긴 상태): 잠금 화면·앱 모두 숨김", pr0["lock"] == "none" and pr0["app"] == "none", pr0)
    pg.emulate_media(media="screen")

    # 틀린 비밀번호 → 흔들림 + 안내, 잠금 유지
    pg.fill("#lockPin", "9999")
    pg.click("#lockBtn")
    pg.wait_for_timeout(60)
    shaking = pg.evaluate("document.getElementById('lockScreen').classList.contains('shake')")
    pg.wait_for_timeout(500)
    check("틀린 비번: 흔들림(.shake) 애니메이션", shaking)
    check("틀린 비번: '비밀번호가 맞지 않아요. 다시 입력해 주세요.' 안내 · 잠금 유지",
          "비밀번호가 맞지 않아요" in pg.inner_text("#lockErr") and pg.evaluate("window.__notepad.isLocked()"),
          pg.inner_text("#lockErr"))

    # 빈 비번 → 입력 안내
    pg.fill("#lockPin", "")
    pg.click("#lockBtn")
    pg.wait_for_timeout(200)
    check("빈 비번: '비밀번호를 입력해 주세요.' 안내", "비밀번호를 입력해 주세요." in pg.inner_text("#lockErr"),
          pg.inner_text("#lockErr"))

    # 맞는 비번(1234) + 로그인 유지 체크 → 통과
    pg.check("#lockRemember")
    pg.fill("#lockPin", "1234")
    pg.click("#lockBtn")
    ok, ms = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("맞는 비번 1234 → 잠금 해제", ok, f"{ms}ms")
    check("잠금 해제 후: 잠금 화면 숨김 · 앱 보임",
          not pg.locator("#lockScreen").is_visible() and pg.locator(".app").is_visible())
    check("상단 서버 상태 배지 '🟡 로컬 체험 모드' (SQL 실행 전 폴백)",
          pg.inner_text("#serverBadge").strip() == "🟡 로컬 체험 모드", pg.inner_text("#serverBadge"))
    sb0 = pg.inner_text("#saveBadge").strip()
    check("저장 상태 배지 '☁️ 저장됨 HH:MM' 형식", re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", sb0) is not None, sb0)
    check("'이 기기에서 로그인 유지' → localStorage 세션 저장 (pin 1234)",
          "1234" in (pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") or ""))
    check("로컬 체험 모드에서는 서버 저장(makeup_save)을 부르지 않음",
          pg.evaluate("window.__notepad.getMode()") == "local" and
          all(u[1] == "makeup_ping" for u in st["rpc_urls"] if u[0] == "POST"),
          [u for u in st["rpc_urls"] if u[0] == "POST"][:5])

    # ── 2. 서버 배지 클릭 → setup.sql 모달 ─────────────────
    pg.click("#serverBadge")
    pg.wait_for_timeout(200)
    check("배지 클릭 → 'setup.sql' 모달 열림",
          pg.locator("#modalRoot").is_visible() and "클라우드 서버 연결" in pg.inner_text("#setupTitle"),
          pg.inner_text("#setupTitle"))
    status_txt = pg.inner_text("#setupStatus")
    check("모달 상태 안내: 지금은 로컬 체험 모드 + SQL 실행 안내", "로컬 체험 모드" in status_txt and "setup.sql" in pg.inner_text("#modalRoot"))
    link = pg.get_attribute("#sqlEditorLink", "href")
    check("모달에 Supabase SQL Editor 링크 (정확한 URL · 새 창)",
          link == SQL_EDITOR_URL and pg.get_attribute("#sqlEditorLink", "target") == "_blank",
          link)
    check("모달에 [📋 setup.sql 전체 복사] 버튼 · [⬇️ setup.sql 파일 내려받기] 링크",
          pg.locator("#sqlCopyBtn").count() == 1 and pg.inner_text("#sqlCopyBtn").strip() == "📋 setup.sql 전체 복사"
          and pg.locator('a[href="setup.sql"]').count() == 1)
    sql_file = open(os.path.join(HERE, "setup.sql"), encoding="utf-8").read().strip()
    check("모달 미리보기(#sqlPreview)= setup.sql 전체",
          pg.evaluate("document.getElementById('sqlPreview').value") == sql_file)
    check("모달 SQL 안내 문구: '표 2개 + 함수 4개'", "표 2개 + 함수 4개" in pg.inner_text("#modalRoot"))

    # 복사 버튼 → 클립보드 == setup.sql, 토스트 안내
    pg.click("#sqlCopyBtn")
    pg.wait_for_timeout(350)
    t_copy = toast_text(pg)
    clip = ""
    try:
        clip = pg.evaluate("navigator.clipboard.readText()")
    except Exception as e:
        clip = f"<clipboard read failed: {e}>"
    check("setup.sql 전체 복사 → 토스트 '복사했어요'", "복사했어요" in t_copy, t_copy)
    check("클립보드 내용 == setup.sql 전체", clip == sql_file,
          {"len": len(clip), "same": clip == sql_file})

    # ESC 로 닫기
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(150)
    check("ESC → 모달 닫힘", not pg.locator("#modalRoot").is_visible())
    pg.click("#serverBadge")
    pg.wait_for_timeout(150)
    pg.click("#modalRoot .modalX")
    pg.wait_for_timeout(150)
    check("✕ 버튼 → 모달 닫힘", not pg.locator("#modalRoot").is_visible())

    # ── 3. 기존 메모패드 회귀 ──────────────────────────────
    check("기본 시트: 월간 달력 · 2027년 1월", pg.evaluate("window.__notepad.getSheet()") == "monthly"
          and pg.evaluate("window.__notepad.getView()") == {"y": 2027, "m": 0},
          pg.evaluate("window.__notepad.getView()"))

    # (a) 월간 입력 → 주간 단방향 연동
    pg.click('.cell[data-date="2027-01-05"] .celltext')
    pg.keyboard.type("임지율1/5(엑)")
    pg.keyboard.press("Enter")
    pg.keyboard.type("장인서1/5(파)10:30")
    pg.wait_for_timeout(200)
    lines = pg.evaluate("window.__notepad.getLines('2027-01-05')")
    check("(회귀) 월간 칸에 두 줄 입력", lines == ["임지율1/5(엑)", "장인서1/5(파)10:30"], lines)

    # 주간으로 이동 (2주 보기 ▸)
    pg.click('.wkjump[data-wstart="2027-01-03"]')
    pg.wait_for_timeout(300)
    check("'2주 보기 ▸' → 주간 스케줄러 시트로 전환", pg.evaluate("window.__notepad.getSheet()") == "weekly")
    lk = pg.eval_on_selector_all('.daycol[data-date="2027-01-05"] .lkline',
                                 "els => els.map(e => e.textContent)")
    check("(회귀) 월간 → 주간 단방향 연동: 2027-01-05 연동 줄 2개",
          lk == ["임지율1/5(엑)", "장인서1/5(파)10:30"], lk)
    check("주간 2027-01-05 칸에 '📅 월간 연동' 배지 · 2건",
          "월간 연동" in pg.inner_text('.daycol[data-date="2027-01-05"] .lkbadge')
          and pg.inner_text('.daycol[data-date="2027-01-05"] .lkcount').strip() == "2건")
    check("주간 상단 요약: 월간 연동 2건 · 보강 0 · 완료 0 · 중요 0",
          "월간연동2건보강0완료0중요0" in re.sub(r"\s+", "", pg.evaluate("document.getElementById('weekSum').textContent")),
          pg.evaluate("document.getElementById('weekSum').textContent"))

    # (b) 주간 전용 메모 — 월간에 안 나감
    pg.click('.daycol[data-date="2027-01-05"] .wkn')
    pg.keyboard.type("· 준비물 챙기기")
    pg.keyboard.press("Enter")
    pg.keyboard.type("· 노트북 충전")
    pg.wait_for_timeout(200)
    wn0 = pg.evaluate("window.__notepad.getWeekNote('2027-01-05')")
    check("(회귀) 주간 전용 메모 두 줄 입력", wn0 == "· 준비물 챙기기\n· 노트북 충전", wn0)
    pg.click('#sheetTabs [data-sheet="monthly"]')
    pg.wait_for_timeout(250)
    cell_txt = pg.inner_text('.cell[data-date="2027-01-05"] .celltext')
    check("(회귀) 주간 메모는 월간 달력에 나오지 않음 (월간 원본 그대로)",
          "준비물" not in cell_txt and "임지율1/5(엑)" in cell_txt, cell_txt.replace("\n", " / "))
    pg.click('#sheetTabs [data-sheet="weekly"]')
    pg.wait_for_timeout(250)

    # (c) 형광펜 토글 (초록 → 해제 → 노랑)
    ln = '.daycol[data-date="2027-01-05"] .lkline'
    pg.click(ln)
    pg.wait_for_timeout(150)
    hl1 = pg.evaluate("window.__notepad.hlColors()")
    check("(회귀) 형광펜 클릭 → 초록(green) 색칠",
          pg.locator(ln).first.get_attribute("data-hl") == "green" and hl1.get("L|2027-01-05|0") == "green",
          hl1.get("L|2027-01-05|0"))
    pg.click(ln)
    pg.wait_for_timeout(150)
    hl2 = pg.evaluate("window.__notepad.hlColors()")
    check("(회귀) 다시 클릭 → 색칠 해제", "L|2027-01-05|0" not in hl2 and pg.locator(ln).first.get_attribute("data-hl") is None,
          hl2.get("L|2027-01-05|0"))
    pg.click('#penBox .sw[data-hl="yellow"]')
    pg.wait_for_timeout(100)
    pg.click(ln)
    pg.wait_for_timeout(150)
    hl3 = pg.evaluate("window.__notepad.hlColors()")
    check("(회귀) 노랑 형광펜 선택 후 클릭 → yellow",
          pg.locator(ln).first.get_attribute("data-hl") == "yellow" and hl3.get("L|2027-01-05|0") == "yellow",
          hl3.get("L|2027-01-05|0"))
    check("주간 요약 '🖊 색칠(완료) 1건'", "색칠(완료)1건" in re.sub(r"\s+", "", pg.evaluate("document.getElementById('weekSum').textContent")),
          pg.evaluate("document.getElementById('weekSum').textContent"))

    # (d) 색칠 모드 → 주간 메모 줄 색칠 → 편집 모드 백드롭 유지
    pg.click("#wkColorBtn")
    pg.wait_for_timeout(200)
    check("'🎨 주간 메모 색칠' → 색칠 모드 (wklines 표시 · noteColorMode)",
          pg.evaluate("window.__notepad.getNoteMode()") and
          pg.evaluate("getComputedStyle(document.querySelector('.daycol[data-date=\"2027-01-05\"] .wklines')).display") == "flex")
    wkline = '.daycol[data-date="2027-01-05"] .wkline'
    check("색칠 모드: 주간 메모 줄 2개", pg.locator(wkline).count() == 2, pg.locator(wkline).count())
    pg.click(wkline + '[data-idx="0"]')
    pg.wait_for_timeout(150)
    hl4 = pg.evaluate("window.__notepad.hlColors()")
    check("색칠 모드에서 주간 메모 첫 줄 클릭 → yellow",
          hl4.get("N|2027-01-05|0") == "yellow", hl4.get("N|2027-01-05|0"))
    pg.click("#wkColorBtn")     # 다시 편집 모드로
    pg.wait_for_timeout(200)
    bd0 = pg.evaluate("window.__notepad.noteBackdrop('2027-01-05')")
    check("(회귀) 편집 모드로 돌아와도 .wknbk 백드롭에 형광펜 유지 (1줄 yellow · 2줄 무색)",
          pg.evaluate("window.__notepad.getNoteMode()") is False and bd0 is not None and len(bd0) == 2
          and bd0[0]["hl"] == "yellow" and bd0[1]["hl"] == "" and bd0[0]["t"] == "· 준비물 챙기기",
          bd0)
    check("편집 칸(.wkn)은 contenteditable 유지", pg.get_attribute('.daycol[data-date="2027-01-05"] .wkn', "contenteditable") == "true")

    # (e) Enter → 새 줄은 항상 무색 (insertNoteBreak)
    pg.evaluate("""(() => {
        const wn = document.querySelector('.daycol[data-date="2027-01-05"] .wkn');
        wn.focus();
        const tn = wn.firstChild;                       // "· 준비물 챙기기\\n· 노트북 충전"
        const nl = tn.nodeValue.indexOf("\\n");
        const r = document.createRange();
        r.setStart(tn, nl); r.collapse(true);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    })()""")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(200)
    bd1 = pg.evaluate("window.__notepad.noteBackdrop('2027-01-05')")
    check("(회귀) Enter: 첫 줄(노랑) 끝에서 줄이 나뉘고 새 빈 줄은 무색",
          len(bd1) == 3 and bd1[0]["hl"] == "yellow" and bd1[1]["hl"] == "" and bd1[2]["hl"] == "",
          bd1)
    pg.keyboard.type("· 새 줄")
    pg.wait_for_timeout(200)
    wn1 = pg.evaluate("window.__notepad.getWeekNote('2027-01-05')")
    bd2 = pg.evaluate("window.__notepad.noteBackdrop('2027-01-05')")
    hl5 = pg.evaluate("window.__notepad.hlColors()")
    check("(회귀) 새 줄에 글자 입력 → 노란 줄은 그대로 · 새 줄은 무색",
          wn1 == "· 준비물 챙기기\n· 새 줄\n· 노트북 충전"
          and bd2[0]["hl"] == "yellow" and bd2[1] == {"t": "· 새 줄", "hl": ""} and bd2[2]["hl"] == ""
          and "N|2027-01-05|1" not in hl5 and "N|2027-01-05|2" not in hl5,
          {"note": wn1, "bd": bd2, "hl": {k: v for k, v in hl5.items() if "2027-01-05" in k}})

    # ── 4. JSON 백업(내려받기) ─────────────────────────────
    os.makedirs(WORK, exist_ok=True)
    with pg.expect_download() as di:
        pg.click("#backupBtn")
    dl = di.value
    backup_path = os.path.join(WORK, "backup.json")
    dl.save_as(backup_path)
    check("(회귀) JSON 백업 파일 이름 '방학_보강_일정_백업_YYYYMMDD.json'",
          re.match(r"^방학_보강_일정_백업_\d{8}\.json$", dl.suggested_filename) is not None,
          dl.suggested_filename)
    bj = json.load(open(backup_path, encoding="utf-8"))
    check("(회귀) 백업 JSON: app · months · weeklyNotes · weeklyHighlights 포함",
          bj.get("app") == "방학 보강 일정 메모패드"
          and bj["months"]["2027-01"]["2027-01-05"]["t"] == "임지율1/5(엑)\n장인서1/5(파)10:30"
          and bj["weeklyNotes"]["2027-01-05"].startswith("· 준비물 챙기기")
          and bj["weeklyHighlights"].get("L|2027-01-05|0", {}).get("c") == "yellow"
          and bj["weeklyHighlights"].get("N|2027-01-05|0", {}).get("c") == "yellow",
          list(bj.keys()))

    # ── 5. JSON 복원(불러오기) ────────────────────────────
    imp = {
        "app": "방학 보강 일정 메모패드",
        "title": "불러온 제목 확인용",
        "memo": "불러온 상시 메모",
        "view": {"y": 2027, "m": 0},
        "sheet": "monthly",
        "months": {"2027-01": {"2027-01-12": {"t": "석지안1/12(엑)", "c": "blue"}}},
        "weeklyNotes": {"2027-01-12": "주간 메모 가져옴"},
        "weeklyHighlights": {"N|2027-01-12|0": {"c": "pink", "t": "주간 메모 가져옴"}},
        "custom": {}, "holidaysOn": True,
    }
    imp_path = os.path.join(WORK, "import.json")
    json.dump(imp, open(imp_path, "w", encoding="utf-8"), ensure_ascii=False)
    n_dialog = len(st["dialogs"])
    pg.set_input_files("#fileInput", imp_path)
    ok, ms = wait_until(pg, lambda: pg.evaluate("window.__notepad.getState().memo") == "불러온 상시 메모", 4000)
    check("(회귀) JSON 복원 → 확인창 1개 후 화면 갱신", ok and len(st["dialogs"]) == n_dialog + 1, f"{ms}ms · dialogs={len(st['dialogs'])}")
    st_after = pg.evaluate("""(() => { const s = window.__notepad.getState(); return {
        memo: s.memo, title: s.title, lines: window.__notepad.getLines('2027-01-12'),
        wn: window.__notepad.getWeekNote('2027-01-12'),
        hl: window.__notepad.hlColors(),
        ls: JSON.parse(localStorage.getItem('hani_teacher_vacation_schedule_notepad_v1') || '{}').memo
    }; })()""")
    check("(회귀) 복원 후: 월간 줄 · 주간 메모 · 형광펜 · 제목 · localStorage 반영",
          st_after["lines"] == ["석지안1/12(엑)"] and st_after["wn"] == "주간 메모 가져옴"
          and st_after["hl"].get("N|2027-01-12|0") == "pink"
          and st_after["title"] == "불러온 제목 확인용"
          and pg.inner_text("#titleBanner").strip() == "불러온 제목 확인용"
          and st_after["ls"] == "불러온 상시 메모", st_after)
    check("복원 완료 토스트 안내", "백업 파일을 불러왔어요" in toast_text(pg), toast_text(pg))
    check("복원 후 저장 배지 '☁️ 저장됨 HH:MM'", re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", pg.inner_text("#saveBadge").strip()) is not None,
          pg.inner_text("#saveBadge"))

    # ── 6. 잠금 버튼 · 세션 ────────────────────────────────
    pg.click("#lockNowBtn")
    pg.wait_for_timeout(250)
    check("'🔒 잠금' → 잠금 화면 복귀 · 저장된 PIN 삭제",
          pg.evaluate("window.__notepad.isLocked()") and pg.locator("#lockScreen").is_visible()
          and pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") is None
          and pg.evaluate("sessionStorage.getItem('hani_makeup_session_tab_v1')") is None
          and pg.evaluate("document.getElementById('lockPin').value") == "")
    # 새로고침(재방문)해도 잠금 유지 — 저장된 PIN 이 없으므로
    goto(pg, st)
    check("잠금 후 새로고침 → 다시 잠금 화면 (자동 열림 없음)",
          pg.evaluate("window.__notepad.isLocked()") and pg.locator("#lockScreen").is_visible())

    # 로그인 유지 체크 안 함 → 이 탭(sessionStorage)에만 저장
    pg.uncheck("#lockRemember")
    pg.fill("#lockPin", "1234")
    pg.click("#lockBtn")
    wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("체크 해제로 열기 → sessionStorage 에만 세션 저장 (localStorage 없음)",
          pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") is None
          and "1234" in (pg.evaluate("sessionStorage.getItem('hani_makeup_session_tab_v1')") or ""))
    goto(pg, st)
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("같은 탭 새로고침 → 세션 유지로 자동 열림", ok)
    check("자동 열림 후 서버 내용 대신 이 브라우저 저장본 복원", pg.evaluate("window.__notepad.getState().memo") == "불러온 상시 메모")

    # ── 7. 비밀번호 변경 (로컬) ────────────────────────────
    pg.click("#changePinBtn")
    pg.wait_for_timeout(200)
    check("'🔒 비밀번호 변경' 모달 열림", pg.locator("#modalRoot").is_visible() and "선생님 비밀번호 변경" in pg.inner_text("#cpTitle"))
    pg.fill("#cpOld", "9999"); pg.fill("#cpNew", "5678"); pg.fill("#cpNew2", "5678")
    pg.click("#cpSubmit"); pg.wait_for_timeout(150)
    check("비번 변경: 지금 비번이 틀리면 '지금 비밀번호가 맞지 않아요.'", "지금 비밀번호가 맞지 않아요" in pg.inner_text("#cpErr"), pg.inner_text("#cpErr"))
    pg.fill("#cpOld", "1234"); pg.fill("#cpNew", "12"); pg.fill("#cpNew2", "12")
    pg.click("#cpSubmit"); pg.wait_for_timeout(150)
    check("비번 변경: 새 비번이 4~12자리 숫자가 아니면 안내", "4~12자리" in pg.inner_text("#cpErr"), pg.inner_text("#cpErr"))
    pg.fill("#cpNew", "5678"); pg.fill("#cpNew2", "5679")
    pg.click("#cpSubmit"); pg.wait_for_timeout(150)
    check("비번 변경: 새 비번 확인이 다르면 안내", "서로 달라요" in pg.inner_text("#cpErr"), pg.inner_text("#cpErr"))
    pg.fill("#cpNew2", "5678")
    pg.click("#cpSubmit")
    ok, _ = wait_until(pg, lambda: not pg.locator("#modalRoot").is_visible(), 2000)
    check("비번 변경 성공 → 모달 닫힘 · 토스트 · localStorage PIN=5678",
          ok and "비밀번호를 바꿨어요" in toast_text(pg)
          and pg.evaluate("localStorage.getItem('hani_makeup_local_pin_v1')") == "5678",
          {"toast": toast_text(pg), "pin": pg.evaluate("localStorage.getItem('hani_makeup_local_pin_v1')")})
    pg.click("#lockNowBtn"); pg.wait_for_timeout(200)
    pg.fill("#lockPin", "1234"); pg.click("#lockBtn"); pg.wait_for_timeout(350)
    check("변경 후 예전 비번 1234는 거부", pg.evaluate("window.__notepad.isLocked()") and "맞지 않아요" in pg.inner_text("#lockErr"))
    pg.fill("#lockPin", "5678"); pg.click("#lockBtn")
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("변경 후 새 비번 5678로 열림", ok)
    check("변경 후에도 로컬 모드는 이 브라우저 저장본 유지", pg.evaluate("window.__notepad.getState().memo") == "불러온 상시 메모")

    # ── 8. 말랑컴실 링크 0 · 인쇄 · 콘솔 ────────────────────
    # 모달도 한 번 열어 링크가 SQL 안내뿐인지 확인
    pg.click("#serverBadge"); pg.wait_for_timeout(150)
    links = no_mallang("로컬 · 모달 열림", pg)
    hrefs = [l["href"] for l in links]
    check("모달의 링크는 Supabase SQL Editor · setup.sql 파일뿐",
          SQL_EDITOR_URL in hrefs and "setup.sql" in hrefs and len(hrefs) == 2, hrefs)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)

    # 인쇄 미리보기 (잠금 해제 상태) — 잠금 화면·배지·버튼 숨기고 A4 출력물은 그대로
    pg.emulate_media(media="print")
    pr = pg.evaluate("""(() => {
        const cs = el => el ? getComputedStyle(el).display : 'missing';
        return { lock: cs(document.querySelector('.lockScreen')), topbar: cs(document.querySelector('.topbar')),
                 badge: cs(document.querySelector('#saveBadge')), srv: cs(document.querySelector('#serverBadge')),
                 modal: cs(document.querySelector('#modalRoot')), sheet: cs(document.querySelector('.sheet.on')),
                 printhead: cs(document.querySelector('.sheet.on .printhead')), app: cs(document.querySelector('.app')),
                 memobody: cs(document.querySelector('#memoBody')) };
    })()""")
    check("인쇄(열림 상태): 잠금 화면·상단 막대·배지·모달 모두 숨김",
          pr["lock"] == "none" and pr["topbar"] == "none" and pr["badge"] == "none" and pr["srv"] == "none" and pr["modal"] == "none", pr)
    check("인쇄: 시트·인쇄 머리글·하단 메모는 그대로 보임 (기존 A4 출력 유지)",
          pr["sheet"] == "block" and pr["printhead"] == "flex" and pr["memobody"] == "block" and pr["app"] == "block", pr)
    pg.emulate_media(media="screen")

    check_pg_errors("로컬", st, extra_allowed=[(404, "/rpc/makeup_ping")])
    ctx.close()


# ════════════════════════════════════════════════════════════
#  Phase 2 — 🟢 서버 연결 모드 (응답 모의)
# ════════════════════════════════════════════════════════════
def phase_server(browser):
    print("\n════════ C. 🟢 서버 연결 모드 — 로그인 · 자동 저장 · 새로고침 · 비번 변경 ════════", flush=True)
    backend = MockBackend(pin="1234", data={})
    ctx = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul",
                              accept_downloads=True)
    mock_server(ctx, backend)
    pg, st = tracked_page(ctx)
    goto(pg, st)

    check("서버 ping 성공 → 잠금 화면 모드 배지 '🟢 서버 연결됨'",
          pg.evaluate("window.__notepad.getMode()") == "server" and pg.inner_text("#lockMode").strip() == "🟢 서버 연결됨",
          pg.inner_text("#lockMode"))
    check("서버 모드에서도 처음엔 잠금 화면 (틀린 비번은 서버 makeup_load 가 거부)",
          pg.evaluate("window.__notepad.isLocked()") and backend.loads == 0)

    pg.fill("#lockPin", "9999"); pg.check("#lockRemember"); pg.click("#lockBtn")
    pg.wait_for_timeout(500)
    loads_after_wrong = len(backend.calls_of("makeup_load"))
    check("틀린 비번 9999 → makeup_load 호출 · 서버 {'ok':false,'error':'pin'} → 거부 안내 · 잠금 유지",
          loads_after_wrong == 1 and pg.evaluate("window.__notepad.isLocked()")
          and "비밀번호가 맞지 않아요" in pg.inner_text("#lockErr"),
          {"loads": loads_after_wrong, "err": pg.inner_text("#lockErr")})

    pg.fill("#lockPin", "1234"); pg.click("#lockBtn")
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("맞는 비번 1234 → makeup_load(p_pin) 통과 → 잠금 해제", ok and len(backend.calls_of("makeup_load")) == 2,
          backend.calls_of("makeup_load")[-1]["body"])
    check("상단 서버 배지 '🟢 서버 연결됨'", pg.inner_text("#serverBadge").strip() == "🟢 서버 연결됨", pg.inner_text("#serverBadge"))
    check("저장 상태 배지 '☁️ 저장됨 HH:MM'", re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", pg.inner_text("#saveBadge").strip()) is not None,
          pg.inner_text("#saveBadge"))
    check("로그인 유지 체크 → localStorage 세션(pin 1234)", "1234" in (pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") or ""))

    # ── 자동 저장 (디바운스 ~700ms) ────────────────────────
    pg.click('.cell[data-date="2027-01-05"] .celltext')
    pg.keyboard.type("임지율1/5(엑)")
    pg.wait_for_timeout(120)
    check("편집 직후 저장 배지 '☁️ 저장 중…'", pg.inner_text("#saveBadge").strip() == "☁️ 저장 중…", pg.inner_text("#saveBadge"))
    pg.wait_for_timeout(280)                 # 약 400ms 시점 — 아직 디바운스 중
    early_saves = backend.saves
    ok, ms = wait_until(pg, lambda: backend.saves >= 1, 3000)
    check("~700ms 디바운스 후 makeup_save 호출 (400ms 시점엔 아직 0건)", early_saves == 0 and ok,
          {"at400ms": early_saves, "savedAfter": ms})
    sv = backend.calls_of("makeup_save")[-1]["body"]
    check("makeup_save 본문: p_pin=1234 · p_data 안에 월간 기록",
          sv.get("p_pin") == "1234"
          and sv.get("p_data", {}).get("months", {}).get("2027-01", {}).get("2027-01-05", {}).get("t") == "임지율1/5(엑)",
          str(sv.get("p_data", {}).get("months"))[:120])
    check("저장 성공 후 배지 '☁️ 저장됨 HH:MM' (서버 updated_at 기준)",
          re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", pg.inner_text("#saveBadge").strip()) is not None, pg.inner_text("#saveBadge"))
    check("localStorage 임시 백업에도 기록됨",
          "임지율1/5(엑)" in (pg.evaluate("localStorage.getItem('hani_teacher_vacation_schedule_notepad_v1')") or ""))

    # 형광펜 변경도 자동 저장
    pg.click('.wkjump[data-wstart="2027-01-03"]'); pg.wait_for_timeout(250)
    pg.click('#penBox .sw[data-hl="blue"]'); pg.wait_for_timeout(100)
    saves_before = backend.saves
    pg.click('.daycol[data-date="2027-01-05"] .lkline')
    ok, ms = wait_until(pg, lambda: backend.saves > saves_before, 3000)
    check("형광펜 색칠 변경 → makeup_save 자동 저장 (weeklyHighlights 포함)",
          ok and backend.data.get("weeklyHighlights", {}).get("L|2027-01-05|0", {}).get("c") == "blue",
          {"saves": backend.saves, "ms": ms, "hl": backend.data.get("weeklyHighlights", {}).get("L|2027-01-05|0")})
    pg.wait_for_timeout(150)

    # ── 새로고침 (서버에서 다시 불러오기) ──────────────────
    backend.data.setdefault("months", {}).setdefault("2027-01", {})["2027-01-20"] = {"t": "서버에서 추가된 일정", "c": "none"}
    backend.updated_at = now_iso()
    loads_before = len(backend.calls_of("makeup_load"))
    pg.click("#refreshBtn")
    ok, ms = wait_until(pg, lambda: pg.evaluate("window.__notepad.getLines('2027-01-20')") == ["서버에서 추가된 일정"], 3000)
    check("'🔄 새로고침' → makeup_load 다시 호출해 서버의 최신 내용 반영",
          ok and len(backend.calls_of("makeup_load")) == loads_before + 1, f"{ms}ms")
    check("새로고침 후 기존 기록(2027-01-05) 유지", pg.evaluate("window.__notepad.getLines('2027-01-05')") == ["임지율1/5(엑)"])
    check("새로고침 후 서버 내용이 localStorage 에도 저장",
          "서버에서 추가된 일정" in (pg.evaluate("localStorage.getItem('hani_teacher_vacation_schedule_notepad_v1')") or ""))

    # ── JSON 불러오기 → 즉시(디바운스 없이) 서버 저장 ──────
    imp2 = {
        "app": "방학 보강 일정 메모패드", "title": "컴퓨터부 겨울방학 일정 메모패드",
        "memo": "가져온 서버용 메모", "view": {"y": 2027, "m": 0}, "sheet": "monthly",
        "months": {"2027-01": {"2027-01-22": {"t": "이정민1/22(파)", "c": "none"}}},
        "weeklyNotes": {}, "weeklyHighlights": {}, "custom": {}, "holidaysOn": True,
    }
    imp2_path = os.path.join(WORK, "import2.json")
    json.dump(imp2, open(imp2_path, "w", encoding="utf-8"), ensure_ascii=False)
    saves_before = backend.saves
    pg.set_input_files("#fileInput", imp2_path)
    ok, ms = wait_until(pg, lambda: backend.saves > saves_before, 2500)
    saved = backend.calls_of("makeup_save")[-1]["body"]["p_data"]
    check("JSON 불러오기 → 화면 갱신과 동시에 makeup_save 즉시 저장 (700ms 디바운스 없음 · 800ms 이내)",
          ok and ms < 800, f"{ms}ms")
    check("즉시 저장된 서버 데이터 == 불러온 백업 내용 (월간 2027-01-22 · 상시 메모)",
          saved.get("memo") == "가져온 서버용 메모"
          and saved.get("months", {}).get("2027-01", {}).get("2027-01-22", {}).get("t") == "이정민1/22(파)",
          {"memo": saved.get("memo"), "months": list(saved.get("months", {}).keys())})
    check("불러오기 토스트 · 저장 배지 '☁️ 저장됨'", "백업 파일을 불러왔어요" in toast_text(pg)
          and re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", pg.inner_text("#saveBadge").strip()) is not None,
          {"toast": toast_text(pg), "badge": pg.inner_text("#saveBadge")})

    # ── 저장 실패 배지 → 복구 ──────────────────────────────
    backend.fail_save = True
    pg.click('.cell[data-date="2027-01-22"] .celltext')
    pg.keyboard.press("End")
    pg.keyboard.type("!")
    ok, ms = wait_until(pg, lambda: pg.inner_text("#saveBadge").strip() == "⚠️ 저장 실패", 3000)
    check("저장 실패(서버 500) → 배지 '⚠️ 저장 실패'", ok, f"{ms}ms · {pg.inner_text('#saveBadge')}")
    check("저장 실패해도 localStorage 임시 백업은 남음",
          "이정민1/22(파)!" in (pg.evaluate("localStorage.getItem('hani_teacher_vacation_schedule_notepad_v1')") or ""))
    backend.fail_save = False
    pg.keyboard.type("?")
    ok, ms = wait_until(pg, lambda: pg.inner_text("#saveBadge").strip().startswith("☁️ 저장됨"), 4000)
    check("서버 복구 후 다시 저장 → 배지 '☁️ 저장됨 HH:MM' 복구 · 서버 데이터 갱신",
          ok and "이정민1/22(파)!?" in json.dumps(backend.data, ensure_ascii=False), pg.inner_text("#saveBadge"))

    # ── 비밀번호 변경 모의 ─────────────────────────────────
    pg.click("#changePinBtn"); pg.wait_for_timeout(200)
    check("서버 모드 비밀번호 변경 모달", pg.locator("#modalRoot").is_visible()
          and "모든 기기에서 새 비밀번호" in pg.inner_text("#modalRoot"))
    pg.fill("#cpOld", "0000"); pg.fill("#cpNew", "1357"); pg.fill("#cpNew2", "1357")
    pg.click("#cpSubmit")
    ok, _ = wait_until(pg, lambda: "지금 비밀번호가 맞지 않아요" in pg.inner_text("#cpErr"), 2000)
    check("서버 makeup_change_pin: 지금 비번 틀림 → 안내", ok and backend.pin == "1234", pg.inner_text("#cpErr"))
    pg.fill("#cpOld", "1234"); pg.fill("#cpNew", "1357"); pg.fill("#cpNew2", "1357")
    pg.click("#cpSubmit")
    ok, _ = wait_until(pg, lambda: not pg.locator("#modalRoot").is_visible(), 2500)
    check("makeup_change_pin 성공 → 서버 pin=1357 · 모달 닫힘 · 토스트 · 세션 PIN 갱신",
          ok and backend.pin == "1357" and "비밀번호를 바꿨어요" in toast_text(pg)
          and '"1357"' in (pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") or ""),
          {"pin": backend.pin, "sess": pg.evaluate("localStorage.getItem('hani_makeup_session_v1')")})

    # ── 잠금 → 예전 비번 거부 → 새 비번 통과 → 로그인 유지 ─
    pg.click("#lockNowBtn"); pg.wait_for_timeout(250)
    check("'🔒 잠금' → 잠금 화면 · 세션(PIN) 삭제",
          pg.evaluate("window.__notepad.isLocked()") and pg.evaluate("localStorage.getItem('hani_makeup_session_v1')") is None)
    pg.fill("#lockPin", "1234"); pg.uncheck("#lockRemember"); pg.click("#lockBtn"); pg.wait_for_timeout(450)
    check("변경 후 예전 비번 1234 → 서버가 거부", pg.evaluate("window.__notepad.isLocked()") and "맞지 않아요" in pg.inner_text("#lockErr"))
    pg.check("#lockRemember")
    pg.fill("#lockPin", "1357"); pg.click("#lockBtn")
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("새 비번 1357 → 서버 데이터와 함께 열림", ok and pg.evaluate("window.__notepad.getState().memo") == "가져온 서버용 메모",
          pg.evaluate("window.__notepad.getState().memo"))

    # ── 로그인 유지 새로고침 → 자동 열림 ───────────────────
    loads_before = len(backend.calls_of("makeup_load"))
    goto(pg, st)
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("'이 기기에서 로그인 유지' 새로고침 → 비번 입력 없이 자동 열림 (makeup_load 호출)",
          ok and len(backend.calls_of("makeup_load")) == loads_before + 1
          and pg.locator("#lockScreen").is_visible() is False, f"loads={len(backend.calls_of('makeup_load'))}")
    check("자동 열림: 서버 최신 내용 로드 (2027-01-22 · 상시 메모)",
          pg.evaluate("window.__notepad.getLines('2027-01-22')") == ["이정민1/22(파)!?"]
          and pg.evaluate("window.__notepad.getState().memo") == "가져온 서버용 메모")
    pg.click("#lockNowBtn"); pg.wait_for_timeout(200)
    goto(pg, st)
    check("잠금 후 새로고침 → 자동 열림 없음 (잠금 화면)",
          pg.evaluate("window.__notepad.isLocked()") and pg.locator("#lockScreen").is_visible())

    # 서버 모드 말랑컴실 링크 0
    pg.fill("#lockPin", "1357"); pg.click("#lockBtn")
    wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    no_mallang("서버", pg)
    pg.click("#serverBadge"); pg.wait_for_timeout(150)
    check("서버 모드 setup 모달: '🟢 서버 연결됨' 안내",
          "서버 연결됨" in pg.inner_text("#setupStatus"))
    pg.keyboard.press("Escape")

    check_pg_errors("서버", st, extra_allowed=[(500, "/rpc/makeup_save")])
    ctx.close()


# ════════════════════════════════════════════════════════════
#  Phase 3 — 레이아웃 (3개 해상도) · 스크린샷 3장
# ════════════════════════════════════════════════════════════
def phase_layout_shots(browser):
    print("\n════════ D. 레이아웃 · 스크린샷 (1920×900 / 1280×720 / 390×844) ════════", flush=True)
    os.makedirs(DOWNLOADS, exist_ok=True)
    ctx = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
    mock_local(ctx)
    pg, st = tracked_page(ctx)
    goto(pg, st)

    # 1) 잠금 화면 스크린샷 (1920×900)
    shot_lock = os.path.join(DOWNLOADS, "방학보강_웹_잠금화면.png")
    pg.screenshot(path=shot_lock)
    check("스크린샷 저장: 방학보강_웹_잠금화면.png (1920×900)",
          os.path.exists(shot_lock) and pg.evaluate("[window.innerWidth, window.innerHeight]") == [1920, 900])
    ok4, o4 = overflow_ok(pg)
    check("1920×900 잠금 화면 가로 넘침 0", ok4, o4)

    for w, h in [(1920, 900), (1280, 720), (390, 844)]:
        pg.set_viewport_size({"width": w, "height": h})
        pg.wait_for_timeout(250)
        ok, o = overflow_ok(pg)
        box = pg.evaluate("""(() => { const r = document.querySelector('.lockCard').getBoundingClientRect();
            return {left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), iw: window.innerWidth, ih: window.innerHeight}; })()""")
        check(f"{w}×{h} 잠금 화면 가로 넘침 0 · 카드가 화면 안에 있음",
              ok and box["left"] >= 0 and box["right"] <= w and box["top"] >= 0 and box["bottom"] <= h, {"overflow": o, "card": box})
    pg.set_viewport_size({"width": 1920, "height": 900})

    # 2) 잠금 해제 + 예시 자료
    pg.check("#lockRemember")
    pg.fill("#lockPin", "1234"); pg.click("#lockBtn")
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    pg.click("#sampleBtn")
    pg.wait_for_timeout(300)
    check("레이아웃 검증용: 잠금 해제 + 예시 채우기", ok and pg.evaluate("window.__notepad.getLines('2027-01-05').length") == 2)
    # 토스트가 사라질 때까지
    try:
        pg.wait_for_function("!document.getElementById('toast').classList.contains('show')", timeout=5000)
    except Exception:
        pass
    pg.wait_for_timeout(150)

    # 메인 스크린샷 (1920×900, 로컬 체험 모드 — SQL 실행 전 실제 모습)
    shot_main = os.path.join(DOWNLOADS, "방학보강_웹_메인.png")
    pg.screenshot(path=shot_main)
    check("스크린샷 저장: 방학보강_웹_메인.png (1920×900)",
          os.path.exists(shot_main) and pg.evaluate("[window.innerWidth, window.innerHeight]") == [1920, 900])
    for sel in ["#serverBadge", "#saveBadge", "#refreshBtn", "#changePinBtn", "#lockNowBtn"]:
        bb = pg.evaluate("""(s => { const el = document.querySelector(s); if (!el) return null;
            const r = el.getBoundingClientRect(); return {l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && r.height > 0}; })""", sel)
        check(f"1920 도구 막대 요소 보임: {sel}", bb and bb["vis"] and bb["l"] >= 0 and bb["r"] <= 1920, bb)

    # 3개 해상도 월간 · 주간 가로 넘침
    for w, h in [(1920, 900), (1280, 720), (390, 844)]:
        pg.set_viewport_size({"width": w, "height": h})
        pg.wait_for_timeout(300)
        ok, o = overflow_ok(pg)
        check(f"{w}×{h} 메인(월간) 가로 넘침 0", ok, o)

    # 모바일 스크린샷 (390×844, 월간)
    shot_mob = os.path.join(DOWNLOADS, "방학보강_웹_모바일.png")
    pg.screenshot(path=shot_mob)
    check("스크린샷 저장: 방학보강_웹_모바일.png (390×844)",
          os.path.exists(shot_mob) and pg.evaluate("[window.innerWidth, window.innerHeight]") == [390, 844])

    # 모바일 주간 시트
    pg.click('#sheetTabs [data-sheet="weekly"]'); pg.wait_for_timeout(350)
    okw, ow = overflow_ok(pg)
    check("390×844 주간 스케줄러 가로 넘침 0", okw, ow)
    pg.set_viewport_size({"width": 1280, "height": 720}); pg.wait_for_timeout(300)
    okw2, ow2 = overflow_ok(pg)
    check("1280×720 주간 스케줄러 가로 넘침 0", okw2, ow2)
    pg.set_viewport_size({"width": 1920, "height": 900}); pg.wait_for_timeout(200)
    pg.click('#sheetTabs [data-sheet="monthly"]'); pg.wait_for_timeout(200)

    # 이미지 크기 실제 확인 (PIL 있으면)
    try:
        from PIL import Image
        for pth, exp in [(shot_lock, (1920, 900)), (shot_main, (1920, 900)), (shot_mob, (390, 844))]:
            im = Image.open(pth)
            check(f"스크린샷 크기 {os.path.basename(pth)} == {exp[0]}×{exp[1]}", im.size == exp, im.size)
    except ImportError:
        pass

    check_pg_errors("레이아웃", st, extra_allowed=[(404, "/rpc/makeup_ping")])
    ctx.close()


# ════════════════════════════════════════════════════════════
#  라이브 확인 (--live) — 배포된 GitHub Pages
# ════════════════════════════════════════════════════════════
def phase_live(browser):
    print("\n════════ E. 라이브 확인 — GitHub Pages (SQL 실행 전 🟡 로컬 체험 모드) ════════", flush=True)
    try:
        with urllib.request.urlopen(LIVE_URL, timeout=25) as r:
            code = r.status
            body = r.read().decode("utf-8", "replace")
        check("라이브 페이지 HTTP 200", code == 200, code)
        check("라이브 HTML 에 잠금 화면·makeup 앱 포함", 'id="lockScreen"' in body and "방학 보강 일정 메모패드" in body)
        with urllib.request.urlopen(LIVE_URL + "setup.sql", timeout=25) as r2:
            code2 = r2.status
            sql_live = r2.read().decode("utf-8", "replace")
        check("라이브 /makeup/setup.sql HTTP 200 · setup.sql 과 동일", code2 == 200 and sql_live.strip() ==
              open(os.path.join(HERE, "setup.sql"), encoding="utf-8").read().strip(), code2)
    except Exception as e:
        check("라이브 페이지 HTTP 200", False, f"{type(e).__name__}: {e}")
        return

    ctx = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
    pg, st = tracked_page(ctx)
    st["loads"] += 1
    pg.goto(LIVE_URL, wait_until="load", timeout=45000)
    pg.wait_for_function("document.body.dataset.ready === '1'", timeout=25000)
    pg.wait_for_timeout(300)

    rpc = pg.evaluate("(window.__notepad && window.__notepad.getMode && window.__notepad.getMode()) || 'n/a'")
    lock_txt = pg.inner_text("#lockMode").strip()
    check("라이브: 잠금 화면이 먼저 열림", pg.locator("#lockScreen").is_visible() and pg.evaluate("window.__notepad.isLocked()"))
    check("라이브: 현재 SQL 실행 전 → '🟡 로컬 체험 모드' 폴백", rpc == "local" and lock_txt == "🟡 로컬 체험 모드",
          {"mode": rpc, "lockMode": lock_txt})

    pg.fill("#lockPin", "1234"); pg.click("#lockBtn")
    ok, ms = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("라이브: 기본 비번 1234 로 열림", ok, f"{ms}ms")
    check("라이브: 상단 배지 '🟡 로컬 체험 모드' · 저장 상태 '☁️ 저장됨 HH:MM'",
          pg.inner_text("#serverBadge").strip() == "🟡 로컬 체험 모드"
          and re.match(r"^☁️ 저장됨 \d{2}:\d{2}$", pg.inner_text("#saveBadge").strip()) is not None,
          {"badge": pg.inner_text("#serverBadge"), "save": pg.inner_text("#saveBadge")})

    # SQL 실행 전이므로 서버 저장(ping 외 RPC)이 나가지 않음
    posts = [u for u in st["rpc_urls"] if u[0] == "POST"]
    check("라이브: 부른 RPC 는 makeup_ping 뿐 (저장 시도 없음)", all(u[1] == "makeup_ping" for u in posts), posts)
    # 예상된 404 probe — 라이브에서 실제 Supabase 가 돌려준 응답
    probe = [b for b in st["bad_resp"] if b["url"].endswith("/rpc/makeup_ping")]
    other = [b for b in st["bad_resp"] if not b["url"].endswith("/rpc/makeup_ping")]
    check("라이브: 실패 응답은 예상한 makeup_ping 404 뿐", len(probe) >= 1 and len(other) == 0,
          {"probe": len(probe), "other": other[:3]})
    check_pg_errors("라이브", st, extra_allowed=[(404, "/rpc/makeup_ping")])
    no_mallang("라이브", pg)

    for w, h in [(1920, 900), (390, 844)]:
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(300)
        ok, o = overflow_ok(pg)
        check(f"라이브 {w}×{h} 가로 넘침 0", ok, o)

    # 로컬 체험 모드가 로컬 저장으로 실제 동작하는지 확인 (쓰기 → 새로고침 → 그대로)
    pg.set_viewport_size({"width": 1920, "height": 900}); pg.wait_for_timeout(200)
    pg.click('.cell[data-date="2027-01-05"] .celltext')
    pg.keyboard.type("라이브 확인용 메모")
    pg.wait_for_timeout(1100)
    check("라이브: 로컬 모드에서 자동 저장(배지 저장됨) 동작",
          pg.inner_text("#saveBadge").strip().startswith("☁️ 저장됨"), pg.inner_text("#saveBadge"))
    # 라이브 페이지 새로고침 (같은 탭 · sessionStorage 세션 유지)
    st["loads"] += 1
    pg.goto(LIVE_URL, wait_until="load", timeout=45000)
    pg.wait_for_function("document.body.dataset.ready === '1'", timeout=25000)
    ok, _ = wait_until(pg, lambda: not pg.evaluate("window.__notepad.isLocked()"), 3000)
    check("라이브: 새로고침 후에도 로컬 저장 유지 (이 탭 세션으로 자동 열림 · 입력한 메모 그대로)",
          ok and pg.evaluate("window.__notepad.getLines('2027-01-05')") == ["라이브 확인용 메모"],
          pg.evaluate("window.__notepad.getLines('2027-01-05')"))
    ctx.close()


def finish():
    print("\n════════════════════════════════════════════════════════════", flush=True)
    passed = sum(1 for _, ok in RESULTS if ok)
    failed = [(n, ok) for n, ok in RESULTS if not ok]
    print(f"결과: {passed}/{len(RESULTS)} 통과 · 실패 {len(failed)}건", flush=True)
    for n, _ in failed:
        print("  FAIL:", n, flush=True)
    return 1 if failed else 0


def main():
    ensure_libs()
    live_only = "--live" in sys.argv
    from playwright.sync_api import sync_playwright

    httpd = None
    if not live_only:
        httpd = start_server()
    chrome = next((c for c in CHROME_CANDIDATES if c and os.path.exists(c)), None)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome, args=["--no-sandbox", "--disable-gpu"]) if chrome else p.chromium.launch()
        try:
            if live_only:
                phase_live(browser)
            else:
                phase_static()
                phase_local(browser)
                phase_server(browser)
                phase_layout_shots(browser)
        finally:
            browser.close()
    if httpd:
        httpd.shutdown()
    sys.exit(finish())


if __name__ == "__main__":
    main()
