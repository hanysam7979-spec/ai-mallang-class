#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
📒 하니쌤 교실 알림장 (/diary/) — 로컬 Playwright 검증

실행:  python3 diary/verify.py
· 로컬 정적 서버(127.0.0.1)로 /workspace/ai-mallang-class 를 서빙
· 로컬 체험 모드(IndexedDB) 전체 흐름 + 승인(pending→approved) 시나리오 검증
· 로그인(학생·학부모): 반 선택 드롭다운은 반 이름만 표시(인원수 미노출) · 반 전체 이름 칩 0개(명단 비노출) · 이름 직접 입력 · 없는 이름 안내(다른 이름 비노출) · 단독 이름 로그인 · 동명이인일 때만 학년·반 후보 2명 표시 → 선택 로그인
· 학년·반 이름(3-2 김하늘 / 3-2-5 박지호) 개별·일괄 등록 + 공통 입장 코드 일괄 지정 → 학부모 코드 변경 → 새 코드 로그인
· 실서버 모드(응답 모의) — 로컬 체험 안내 숨김 · 이름 목록 비노출 · 동명이인 흐름 확인
· 레이아웃(1920×900 · 1280×720 · 390×844) 가로 넘침 0 · 콘솔/페이지 에러 0 · 깨진 이미지 0 · 말랑컴실 링크 0
· 스크린샷 저장: /workspace/downloads/교실알림장_로그인.png · _선생님.png · _학부모모바일.png
· 실제 Supabase 서버에 연결돼 있어도 diary_ping 만 404 로 가로채 항상 로컬 체험 모드로 검증합니다.
"""
import functools
import http.server
import json
import os
import re
import shutil
import socketserver
import subprocess
import sys
import threading
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                    # /workspace/ai-mallang-class
WORK = "/workspace/tmp/diary_verify"
DOWNLOADS = "/workspace/downloads"
PORT = 8841
URL = f"http://127.0.0.1:{PORT}/diary/"
PING_404 = '{"code":"PGRST202","message":"Could not find the function public.diary_ping","details":null,"hint":null}'


def mock_local(ctx):
    """실제 Supabase 서버에 이미 연결돼 있어도, 검증은 항상 '로컬 체험 모드'로 돌도록 diary_ping 만 404 로 가로챕니다."""
    ctx.route("**/rest/v1/rpc/diary_ping",
              lambda r: r.fulfill(status=404, content_type="application/json", body=PING_404))

CHROME_CANDIDATES = [
    "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
    os.environ.get("CHROME_PATH", ""),
]

# ── 결과 기록 ──────────────────────────────────────────────
RESULTS = []


def check(name, ok, detail=""):
    ok = bool(ok)
    RESULTS.append((name, ok))
    d = ("" if detail is None else ("  · " + str(detail)[:240]))
    print(("PASS  " if ok else "FAIL  ") + name + d, flush=True)
    return ok


# ── 테스트용 첨부 만들기 (1600×900 PNG · 2초 WebM · 16MB 더미) ──
def make_fixtures():
    os.makedirs(WORK, exist_ok=True)
    png = os.path.join(WORK, "artwork.png")
    webm = os.path.join(WORK, "clip.webm")
    big = os.path.join(WORK, "big.webm")
    if not os.path.exists(png):
        from PIL import Image, ImageDraw
        img = Image.new("RGB", (1600, 900), (232, 247, 255))
        d = ImageDraw.Draw(img)
        d.rectangle([0, 640, 1600, 900], fill=(255, 255, 255))
        for i, c in enumerate([(255, 159, 110), (255, 214, 107), (232, 99, 127), (92, 159, 232), (53, 164, 135)]):
            d.ellipse([180 + i * 260, 160, 360 + i * 260, 340], fill=c)
        d.polygon([(800, 110), (630, 560), (970, 560)], fill=(63, 169, 140))
        d.rectangle([770, 560, 830, 690], fill=(139, 94, 60))
        img.save(png)
    if not os.path.exists(webm):
        ff = shutil.which("ffmpeg") or "/usr/local/bin/ffmpeg"
        subprocess.run([ff, "-y", "-loglevel", "error", "-f", "lavfi",
                        "-i", "testsrc=duration=2:size=320x240:rate=15",
                        "-c:v", "libvpx", "-b:v", "120k", webm], check=True)
    if not os.path.exists(big):
        with open(big, "wb") as f:
            f.write(b"\x00" * (16 * 1024 * 1024))
    return png, webm, big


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


# ── Playwright 페이지 + 추적기 ──────────────────────────────
def tracked_page(ctx):
    pg = ctx.new_page()
    st = {"console_err": [], "page_err": [], "bad_resp": [], "probe_404": [], "loads": 0}

    def on_console(m):
        if m.type == "error":
            st["console_err"].append(m.text)

    def on_pageerror(e):
        st["page_err"].append(str(e))

    def on_response(r):
        if r.status >= 400:
            if "/rest/v1/rpc/diary_ping" in r.url and r.status == 404:
                st["probe_404"].append(r.url)
            else:
                st["bad_resp"].append(f"{r.status} {r.url[:120]}")

    pg.on("console", on_console)
    pg.on("pageerror", on_pageerror)
    pg.on("response", on_response)
    return pg, st


def goto(pg, st):
    st["loads"] += 1
    pg.goto(URL, wait_until="load", timeout=40000)
    pg.wait_for_function("document.body.dataset.ready === '1'", timeout=20000)
    pg.evaluate("document.fonts && document.fonts.ready")
    pg.wait_for_timeout(250)


def check_pg_errors(tag, st):
    unexpected = [t for t in st["console_err"] if not t.startswith("Failed to load resource")]
    probe_msgs = [t for t in st["console_err"] if t.startswith("Failed to load resource")]
    check(f"[{tag}] JS 콘솔 에러 0건", len(unexpected) == 0, unexpected[:3])
    check(f"[{tag}] pageerror 0건", len(st["page_err"]) == 0, st["page_err"][:3])
    check(f"[{tag}] 실패 응답 0건 (SQL 실행 전 diary_ping 404 제외)", len(st["bad_resp"]) == 0, st["bad_resp"][:3])
    check(f"[{tag}] 예상된 준비확인 404만 존재 (diary_ping)", len(probe_msgs) == len(st["probe_404"]) and len(st["probe_404"]) == st["loads"],
          f"probe404={len(st['probe_404'])} loads={st['loads']} msgs={len(probe_msgs)}")


def overflow(pg):
    return pg.evaluate("({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth})")


def no_overflow(pg):
    o = overflow(pg)
    return o["sw"] <= o["cw"] and o["bw"] <= o["cw"], o


def wait_imgs(pg):
    try:
        pg.wait_for_function("Array.from(document.images).every(i => i.complete)", timeout=8000)
    except Exception:
        pass
    pg.wait_for_timeout(200)


def broken_imgs(pg):
    return pg.evaluate("Array.from(document.images).filter(i => (i.getAttribute('src') || '').length > 0 && i.complete && i.naturalWidth === 0).map(i => (i.src || '').slice(0, 70))")


def loaded_imgs(pg):
    return pg.evaluate("Array.from(document.images).filter(i => i.complete && i.naturalWidth > 0).length")


def mallang_links(pg):
    links = pg.evaluate("Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href'))")
    bad = [h for h in links if h and ("말랑" in h or "index.html" in h or h in ("/", "..", "../") or h.startswith("../") or h.startswith("/ai-mallang-class"))]
    html_has = pg.evaluate("document.documentElement.outerHTML.includes('말랑')")
    return bad, html_has


def no_mallang(tag, pg):
    bad, html_has = mallang_links(pg)
    check(f"[{tag}] 말랑컴실 링크 0건", len(bad) == 0 and not html_has, {"bad_links": bad, "html_has_mallang": html_has})


def toast_text(pg):
    try:
        return pg.locator("#toastRoot .toast").last.inner_text()
    except Exception:
        return ""


def login_card_text(pg):
    """로그인 카드의 보이는 글자(로컬 체험 모드 샘플 안내 박스는 빼고)."""
    return pg.evaluate("""(() => {
        const c = document.querySelector('.login-card');
        if (!c) return '';
        const k = c.cloneNode(true);
        const s = k.querySelector('.sample-hint');
        if (s) s.remove();
        return k.innerText;
    })()""")


def login_family(pg, name, code, role="parent", pick=None):
    """로그인 화면에서 반(테스트반) · 이름 직접 입력 · 코드를 넣고 입장. pick=동명이인 후보 중 고를 학년·반 이름."""
    fam_tab = pg.locator('[data-act="lg-tab"][data-tab="family"]')
    if fam_tab.count() and "on" not in (fam_tab.get_attribute("class") or ""):
        fam_tab.click()
        pg.wait_for_selector("#lgCode", timeout=6000)
        pg.wait_for_timeout(150)
    if role == "student":
        pg.click('[data-act="lg-role"][data-role="student"]')
        pg.wait_for_timeout(120)
    else:
        pg.click('[data-act="lg-role"][data-role="parent"]')
        pg.wait_for_timeout(120)
    pg.fill("#lgName", str(name))
    pg.wait_for_timeout(120)
    pg.fill("#lgCode", str(code))
    if pick:
        pg.click("#lgOpenBtn")
        pg.wait_for_selector("#lgDupes", timeout=6000)
        pg.locator(f'#lgDupes .name-btn:has-text("{pick}")').first.click()
        pg.wait_for_timeout(180)
    pg.click("#lgOpenBtn")


def logout_family(pg):
    pg.click('[data-act="fam-logout"]')
    pg.wait_for_selector(".login-card", timeout=8000)
    pg.wait_for_timeout(150)


def login_teacher(pg, pw):
    pg.click('[data-act="lg-tab"][data-tab="teacher"]')
    pg.wait_for_selector("#lgPw", timeout=5000)
    pg.fill("#lgPw", str(pw))
    pg.click("#lgTeacherBtn")


def logout_teacher(pg):
    pg.click('[data-act="tch-logout"]')
    pg.wait_for_selector(".login-card", timeout=8000)
    pg.wait_for_timeout(150)


def dialog_ok(pg):
    pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=6000)
    pg.click('#dialogRoot [data-dlg="1"]')
    pg.wait_for_timeout(150)


def dialog_cancel(pg):
    pg.wait_for_selector('#dialogRoot [data-dlg="0"]', timeout=6000)
    pg.click('#dialogRoot [data-dlg="0"]')
    pg.wait_for_timeout(150)


def main():
    httpd = start_server()
    png, webm, big = make_fixtures()
    from playwright.sync_api import sync_playwright

    chrome = next((c for c in CHROME_CANDIDATES if c and os.path.exists(c)), None)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome, args=["--no-sandbox", "--disable-gpu"]) if chrome else p.chromium.launch()

        # ══════════════════════════════════════════════════════
        #  PHASE 1 — 기능 전체 흐름 (1920×900 · 로컬 체험 모드)
        # ══════════════════════════════════════════════════════
        ctx = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
        try:
            ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=f"http://127.0.0.1:{PORT}")
        except Exception as e:
            print("clipboard permission:", e)
        mock_local(ctx)
        pg, st = tracked_page(ctx)
        goto(pg, st)

        # ── A. 로그인 화면 ─────────────────────────────────
        check("배지: 로컬 체험 모드 · 서버 연결 설정 필요", pg.locator("#modeBadge").inner_text().strip() == "로컬 체험 모드 · 서버 연결 설정 필요", pg.locator("#modeBadge").inner_text())
        check("기본 탭: 학생 · 학부모", "학생 · 학부모" in pg.locator(".seg button.on").inner_text())
        check("기본 역할: 학부모", "학부모" in pg.locator(".role-btn.on").inner_text())
        lg0_opts = [re.sub(r"\s+", " ", t).strip() for t in pg.locator("#lgClass option").all_text_contents()]
        check("반 선택: 반 이름만 표시 (테스트반 · 인원수 2명 미노출)",
              lg0_opts == ["테스트반"] and not re.search(r"\d+\s*명|[()]", " ".join(lg0_opts)), lg0_opts)
        check("로그인 화면: 반 전체 학생 이름 칩 0개 (이름 목록 완전 비노출)",
              pg.locator(".name-btn").count() == 0 and pg.locator("#lgNames").count() == 0 and pg.locator("#lgDupes").count() == 0,
              {"name_btn": pg.locator(".name-btn").count(), "lgNames": pg.locator("#lgNames").count()})
        ct0 = login_card_text(pg)
        check("로그인 카드에 학생 이름(김하늘·박민수) 미노출 (샘플 안내 박스 제외)",
              "김하늘" not in ct0 and "박민수" not in ct0, ct0[:120].replace("\n", " "))
        check("② 학생 이름 간: 직접 입력 텍스트 박스 input#lgName (placeholder '예: 김하늘')",
              pg.locator("input#lgName").count() == 1 and pg.locator("#lgName").get_attribute("placeholder") == "예: 김하늘"
              and pg.locator("#lgName").get_attribute("type") == "text" and pg.locator("textarea#lgName").count() == 0,
              pg.locator("#lgName").get_attribute("placeholder"))
        check("로컬 체험 샘플 안내 표시 (로컬 체험 모드일 때만)", "김하늘 1234" in pg.locator(".sample-hint").inner_text() and "박민수 5678" in pg.locator(".sample-hint").inner_text())
        no_mallang("로그인", pg)

        # 탭 전환
        pg.click('[data-act="lg-tab"][data-tab="teacher"]')
        pg.wait_for_selector("#lgPw")
        check("선생님 탭 전환 → 비밀번호 입력", pg.locator("#lgPw").count() == 1 and pg.locator("#lgClass").count() == 0)
        pg.click('[data-act="lg-tab"][data-tab="family"]')
        pg.wait_for_selector("#lgCode")
        check("학생·학부모 탭으로 되돌아오기", pg.locator("#lgCode").count() == 1)
        pg.click('[data-act="lg-role"][data-role="student"]')
        pg.wait_for_timeout(150)
        check("역할 토글: 학생 선택", "학생" in pg.locator(".role-btn.on").inner_text())
        pg.click('[data-act="lg-role"][data-role="parent"]')
        pg.wait_for_timeout(150)
        check("역할 토글: 학부모 선택", "학부모" in pg.locator(".role-btn.on").inner_text())

        # 없는 이름 → 안내 + 다른 학생 이름 절대 비노출
        pg.fill("#lgName", "없는아이")
        pg.fill("#lgCode", "1234")
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(450)
        check("없는 이름: '등록되지 않은 이름이에요. 반과 이름을 다시 확인해 주세요.' 안내",
              "등록되지 않은 이름이에요. 반과 이름을 다시 확인해 주세요." in pg.locator("#lgErr").inner_text() and pg.locator(".fam-hd").count() == 0,
              pg.locator("#lgErr").inner_text())
        check("없는 이름: 다른 학생 이름 비노출 (김하늘·박민수 미포함 · 이름 칩 0개)",
              "김하늘" not in pg.locator("#lgErr").inner_text() and "박민수" not in pg.locator("#lgErr").inner_text()
              and "김하늘" not in login_card_text(pg) and "박민수" not in login_card_text(pg) and pg.locator(".name-btn").count() == 0)
        check("없는 이름: 이름 칸 흔들림 안내", "shake" in (pg.locator("#lgNameRow").get_attribute("class") or ""))

        # 잘못된 입장 코드
        pg.fill("#lgName", "김하늘")
        pg.wait_for_timeout(120)
        pg.fill("#lgCode", "0000")
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(450)
        check("잘못된 코드 거부 (김하늘 0000)", "입장 코드가 일치하지 않아요" in pg.locator("#lgErr").inner_text() and pg.locator(".fam-hd").count() == 0, pg.locator("#lgErr").inner_text())
        pg.fill("#lgCode", "")
        pg.fill("#lgName", "박민수")
        pg.wait_for_timeout(120)
        pg.fill("#lgCode", "1234")  # 박민수 코드는 5678
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(450)
        check("남의 코드로는 다른 아이 입장 불가 (박민수+김하늘코드)", pg.locator(".fam-hd").count() == 0 and "입장 코드가 일치하지 않아요" in pg.locator("#lgErr").inner_text())

        # 잘못된 선생님 비밀번호
        pg.click('[data-act="lg-tab"][data-tab="teacher"]')
        pg.wait_for_selector("#lgPw")
        pg.fill("#lgPw", "9999")
        pg.click("#lgTeacherBtn")
        pg.wait_for_timeout(450)
        check("선생님 틀린 비밀번호 거부", "비밀번호가 맞지 않아요" in pg.locator("#lgErrT").inner_text() and pg.locator(".tch-grid").count() == 0, pg.locator("#lgErrT").inner_text())
        pg.click('[data-act="lg-tab"][data-tab="family"]')
        pg.wait_for_selector("#lgCode")

        # ── B. 다른 아이 알림장 비노출 (박민수) ───────────────
        login_family(pg, "박민수", "5678", "parent")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        body_txt = pg.locator("#app").inner_text()
        check("박민수(학부모) 입장 성공", "박민수의 알림장" in pg.locator(".fam-hd h1").inner_text())
        check("다른 아이(김하늘) 알림장 비노출 — 글 0건", pg.locator(".post").count() == 0 and "하늘이야" not in body_txt, pg.locator(".post").count())
        check("빈 알림장 안내 표시", "아직 알림장이 없어요" in body_txt)
        no_mallang("박민수 화면", pg)
        logout_family(pg)

        # ── C. 학부모 (김하늘 1234) — 확인했어요 · 글 답장 ───
        login_family(pg, "김하늘", "1234", "parent")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        wait_imgs(pg)
        check("학부모: 김하늘의 알림장 열림", "김하늘의 알림장" in pg.locator(".fam-hd h1").inner_text())
        check("학부모: 샘플 알림장 보임", "하늘이야" in pg.locator(".post-body").first.inner_text())
        check("학부모: 샘플 이미지 정상 로드 (깨진 이미지 0)", pg.locator(".post img").count() >= 1 and loaded_imgs(pg) >= 1 and len(broken_imgs(pg)) == 0, broken_imgs(pg))
        r = pg.evaluate("({files: document.querySelectorAll('input[type=file]').length, photoBtn: document.querySelectorAll('[data-act=fam-photo-btn]').length, videoBtn: document.querySelectorAll('[data-act=fam-video-btn]').length, compose: document.querySelectorAll('.compose').length})")
        check("학부모 화면: 사진/영상 첨부 UI 없음 (글만)", r["files"] == 0 and r["photoBtn"] == 0 and r["videoBtn"] == 0 and r["compose"] == 0, r)

        pg.locator(".seen-btn").first.click()
        pg.wait_for_selector(".seen-btn.on", timeout=6000)
        pg.wait_for_timeout(200)
        check("학부모: '확인했어요' 누름 → ✅ 확인했어요 상태", "확인했어요" in pg.locator(".seen-btn.on").first.inner_text())
        check("학부모: 확인 시각 표시", "확인" in pg.locator(".seen-at").first.inner_text(), pg.locator(".seen-at").first.inner_text())
        check("확인 타임스탬프 저장됨", pg.evaluate("!!window.__diaryApp.fam.posts[0].seen_at"))
        pg.locator(".seen-at .lnk").first.click()
        pg.wait_for_function("!document.querySelector('.seen-btn.on')", timeout=6000)
        pg.wait_for_timeout(150)
        check("'확인했어요' 취소 가능", pg.evaluate("window.__diaryApp.fam.posts[0].seen_at === null"))
        pg.locator(".seen-btn").first.click()
        pg.wait_for_selector(".seen-btn.on", timeout=6000)
        pg.wait_for_timeout(200)
        check("다시 '확인했어요' → 확인 상태", pg.evaluate("!!window.__diaryApp.fam.posts[0].seen_at"))

        pg.locator(".replybox input").first.fill("네, 집에서 잘 봤어요! 멋진 카드 고마워요 💛")
        pg.locator(".replybox button").first.click()
        pg.wait_for_selector(".reply.parent", timeout=6000)
        pg.wait_for_timeout(200)
        rep = pg.locator(".reply.parent").first.inner_text()
        check("학부모 글 답장 등록", "네, 집에서 잘 봤어요!" in rep and "김하늘 학부모" in rep, rep[:80])
        r = pg.evaluate("({files: document.querySelectorAll('input[type=file]').length, photoBtn: document.querySelectorAll('[data-act=fam-photo-btn]').length})")
        check("답장 후에도 학부모 화면에 첨부 UI 없음", r["files"] == 0 and r["photoBtn"] == 0, r)
        no_mallang("학부모 화면", pg)
        logout_family(pg)

        # ── D. 학생 (김하늘 1234) — 작품 사진·영상 업로드 ────
        login_family(pg, "김하늘", "1234", "student")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        check("학생: 학생 모드로 입장", "학생으로 보고 있어요" in pg.locator(".fam-hd .sub").inner_text())
        check("학생: 작품 올리기 작성 칸 있음", pg.locator(".compose").count() == 1 and pg.locator("#famPhotoInput").count() == 1 and pg.locator("#famVideoInput").count() == 1)

        # 15MB 초과 영상 → 친절한 안내 후 거부
        pg.set_input_files("#famVideoInput", big)
        pg.wait_for_timeout(500)
        t_big = toast_text(pg)
        check("15MB 초과 영상 거부 + 안내 메시지", "15MB" in t_big and "16.0MB" in t_big and pg.locator(".pv-vid").count() == 0, t_big)

        # 사진 첨부 → 브라우저에서 1280px WebP로 자동 압축
        orig_size = os.path.getsize(png)
        pg.set_input_files("#famPhotoInput", png)
        pg.wait_for_function("window.__diaryApp.draft.fam.photos.length === 1", timeout=10000)
        pg.wait_for_timeout(200)
        ph = pg.evaluate("""(async () => {
            const p = window.__diaryApp.draft.fam.photos[0];
            const dim = await new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.src = p.url; });
            return {type: p.type, size: p.size, w: dim[0], h: dim[1]};
        })()""")
        check("사진 자동 리사이즈: 최대 폭 1280px", ph["w"] == 1280 and ph["h"] == 720, ph)
        check("사진 자동 압축: WebP로 변환", ph["type"] == "image/webp" and ph["size"] < orig_size, {"orig": orig_size, "out": ph["size"], "type": ph["type"]})
        check("사진 미리보기 표시", pg.locator("#famPreviews .pv img").count() == 1 and pg.locator("#famPhotoCnt").inner_text() == "1/4")

        # 영상 첨부 (1개, 15MB 이하)
        pg.set_input_files("#famVideoInput", webm)
        pg.wait_for_selector("#famPreviews .pv-vid video", timeout=6000)
        vattrs = pg.evaluate("(() => { const v = document.querySelector('#famPreviews video'); return {controls: v.controls, inline: v.hasAttribute('playsinline'), src: v.src.slice(0, 5)}; })()")
        check("영상 미리보기 · playsinline controls", vattrs["controls"] and vattrs["inline"] and vattrs["src"] == "blob:", vattrs)
        check("영상 첨부 카운터 1/1", pg.locator("#famVideoCnt").inner_text() == "1/1")

        pg.fill("#famText", "오늘 컴퓨터 교실에서 겨울 눈사람 그림을 완성했어요!")
        pg.click('[data-act="fam-post-submit"]')
        pg.wait_for_selector(".post.pending", timeout=10000)
        wait_imgs(pg)
        pg.wait_for_timeout(300)
        check("학생 업로드 후 '⏳ 선생님 확인 대기' 배지 표시", pg.locator(".post.pending .pub-chip.wait").first.inner_text().strip() == "⏳ 선생님 확인 대기", pg.locator(".post.pending .pub-chip.wait").first.inner_text())
        check("학생 화면 안내: '선생님 확인 후 부모님께 보여요'", "선생님 확인 후 부모님께 보여요" in pg.locator(".post.pending .pending-note").first.inner_text())
        check("학생 글 status=pending 저장 (로컬 DB)", pg.evaluate("window.__diaryApp.fam.posts.find(p => p.author_role === 'student').status") == "pending")
        st_post = pg.evaluate("(() => { const p = window.__diaryApp.fam.posts.find(p => p.author_role === 'student'); return {media: p.media.length, kinds: p.media.map(m => m.kind)}; })()")
        check("학생 글에 사진 1 + 영상 1 첨부 저장", st_post["media"] == 2 and st_post["kinds"] == ["image", "video"], st_post)
        check("학생 글 미디어 정상 로드 (깨진 이미지 0)", pg.locator(".post.pending .mimg img").count() == 1 and pg.locator(".post.pending video").count() == 1 and len(broken_imgs(pg)) == 0, broken_imgs(pg))
        check("업로드 완료 안내 토스트", "선생님이 확인하면 부모님께 보여요" in toast_text(pg), toast_text(pg))
        no_mallang("학생 화면", pg)
        logout_family(pg)

        # ── E. 승인 전 — 학부모 화면에서 pending 비노출 ─────
        login_family(pg, "김하늘", "1234", "parent")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(250)
        fam_txt = pg.locator("#app").inner_text()
        check("승인 전 학부모 화면: 학생 글 비노출 (샘플 1건만)", pg.locator(".post").count() == 1 and "겨울 눈사람 그림을" not in fam_txt, pg.locator(".post").count())
        check("승인 전 학부모 응답에는 pending 글 자체가 없음", pg.evaluate("window.__diaryApp.fam.posts.every(p => p.status === 'approved')"))
        logout_family(pg)

        # ── F1. 선생님 — pending 확인 + 승인 ────────────────
        login_teacher(pg, "1234")
        pg.wait_for_selector(".tch-grid", timeout=8000)
        pg.wait_for_timeout(400)
        wait_imgs(pg)
        check("선생님 로그인 (기본 1234) → 교사 화면", pg.locator(".tch-grid").count() == 1)
        check("반 탭: 테스트반 2명", "테스트반" in pg.locator(".ctab.on").inner_text() and "2" in pg.locator(".ctab.on").inner_text(), pg.locator(".ctab.on").inner_text())
        han_badges = pg.locator('.stu:has-text("김하늘") .badges').inner_text()
        check("왼쪽 학생 목록: 승인 대기 뱃지 '⏳ 대기 1'", "⏳ 대기 1" in han_badges, han_badges)
        check("왼쪽 학생 목록: 새 학부모 답장 뱃지 '새 답장 1'", "새 답장 1" in han_badges, han_badges)
        check("왼쪽 학생 목록: 박민수 뱃지 없음", pg.locator('.stu:has-text("박민수") .badges').inner_text().strip() == "")
        check("'승인 대기 모아보기' 필터 버튼 + 대기 수", "승인 대기 모아보기" in pg.locator('[data-act="tch-toggle-pending"]').inner_text() and "1" in pg.locator('[data-act="tch-toggle-pending"]').inner_text())

        pg.wait_for_selector("#tchTl .post", timeout=8000)
        pg.wait_for_timeout(200)
        check("타임라인: pending 카드 위에 승인/반려 버튼", pg.locator(".post.pending .pending-bar").count() == 1
              and "부모님께 공개(승인)" in pg.locator(".post.pending .pending-bar").inner_text()
              and "삭제(반려)" in pg.locator(".post.pending .pending-bar").inner_text(),
              pg.locator(".post.pending .pending-bar").inner_text()[:80])
        check("승인 전에는 pending 카드에 답장 입력 없음", pg.locator(".post.pending .replybox").count() == 0)
        check("선생님 화면: 승인된 샘플 글 '✅ 확인함' 표시", "확인함" in pg.locator(".post:not(.pending) .seen-ok").first.inner_text(), pg.locator(".post:not(.pending) .seen-ok").first.inner_text())
        check("선생님 화면: 학부모 답장 보임", "네, 집에서 잘 봤어요" in pg.locator(".reply.parent").first.inner_text())

        pg.click('[data-act="tch-toggle-pending"]')
        pg.wait_for_selector("#tchPendingWrap .post.pending", timeout=8000)
        pg.wait_for_timeout(200)
        check("전체 승인 대기 모아보기 필터 동작", "승인 대기 모아보기" in pg.locator("#tchMain").inner_text() and "모두 승인" in pg.locator("#tchMain").inner_text())
        pg.locator('[data-act="tch-approve"]').first.click()
        pg.wait_for_function("!document.querySelector('#tchPendingWrap .post.pending')", timeout=8000)
        pg.wait_for_timeout(250)
        check("승인 클릭 → 대기 목록 비움", "승인 대기 글이 없어요" in pg.locator("#tchMain").inner_text())
        pg.click('[data-act="tch-toggle-pending"]')
        pg.wait_for_selector("#tchTl .post", timeout=8000)
        pg.wait_for_timeout(250)
        check("승인 후 타임라인: pending 0건 · approved 2건", pg.locator(".post.pending").count() == 0 and pg.locator('.post[data-status="approved"]').count() == 2)
        check("승인 후 학생 목록 '⏳ 대기' 뱃지 사라짐", "⏳ 대기" not in pg.locator('.stu:has-text("김하늘") .badges').inner_text())
        check("승인된 학생 글에 '부모님께 공개됨' · '확인 전' 표시", "부모님께 공개됨" in pg.locator(".post").first.inner_text() or pg.locator(".pub-chip").count() >= 2, pg.locator(".post").first.inner_text()[:60])
        check("승인 후 학생 글 status=approved", pg.evaluate("window.__diaryApp.tch.posts.find(p => p.author_role === 'student').status") == "approved")
        logout_teacher(pg)

        # ── F2. 승인 후 — 학부모 화면에서 학생 글 노출 확인 ──
        login_family(pg, "김하늘", "1234", "parent")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        wait_imgs(pg)
        pg.wait_for_timeout(250)
        fam_txt = pg.locator("#app").inner_text()
        check("승인 후 학부모 화면: 학생 글 노출 (총 2건)", pg.locator(".post").count() == 2 and "겨울 눈사람 그림을" in fam_txt, pg.locator(".post").count())
        check("학부모 화면에 노출된 학생 글 미디어 정상 (사진 1·영상 1)", pg.locator('.post:has-text("겨울 눈사람 그림을") .mimg img').count() == 1 and pg.locator('.post:has-text("겨울 눈사람 그림을") video').count() == 1 and len(broken_imgs(pg)) == 0)
        logout_family(pg)

        # ── F3. 선생님 — 알림장 작성(글+사진+영상) · 반 전체 · 답장 · 삭제 ──
        login_teacher(pg, "1234")
        pg.wait_for_selector(".tch-grid", timeout=8000)
        pg.wait_for_selector("#tchTl .post", timeout=8000)
        pg.wait_for_timeout(300)

        pg.fill("#tchText", "이번 주에는 겨울방학 특강 안내가 있어요. 아래 영상을 확인해 주세요.")
        pg.set_input_files("#tchPhotoInput", png)
        pg.wait_for_function("window.__diaryApp.draft.tch.photos.length === 1", timeout=10000)
        pg.set_input_files("#tchVideoInput", webm)
        pg.wait_for_selector("#tchPreviews .pv-vid video", timeout=6000)
        pg.wait_for_timeout(200)
        check("선생님: 사진 1 + 영상 1 미리보기 준비", pg.locator("#tchPreviews .pv img").count() == 1 and pg.locator("#tchPreviews .pv-vid video").count() == 1)
        pg.click('[data-act="tch-post-submit"]')
        pg.wait_for_selector('.post:has-text("겨울방학 특강 안내가 있어요")', timeout=12000)
        wait_imgs(pg)
        pg.wait_for_timeout(300)
        tpost = pg.locator('.post:has-text("겨울방학 특강 안내가 있어요")').first
        check("선생님 새 알림장(글+사진+영상) 작성", "겨울방학 특강 안내가 있어요" in tpost.inner_text() and tpost.locator(".mimg img").count() == 1 and tpost.locator("video").count() == 1 and len(broken_imgs(pg)) == 0)
        tp = pg.evaluate("(() => { const p = window.__diaryApp.tch.posts.find(p => p.body.includes('겨울방학 특강 안내가 있어요')); return {role: p.author_role, status: p.status, media: p.media.length}; })()")
        check("선생님 글은 기본값 approved(즉시 공개)", tp["role"] == "teacher" and tp["status"] == "approved" and tp["media"] == 2, tp)

        # 반 전체에게
        pg.click('[data-act="tch-recip"][data-recip="all"]')
        pg.wait_for_selector(".recip-note:has-text('모두에게')", timeout=5000)
        pg.fill("#tchText", "12월 29일부터 겨울방학 특강이 시작돼요!")
        pg.click('[data-act="tch-post-submit"]')
        pg.wait_for_function("window.__diaryApp.tch.posts.filter(p => p.body.includes('12월 29일부터')).length === 2", timeout=10000)
        pg.wait_for_timeout(300)
        all_cnt = pg.evaluate("(() => { const ps = window.__diaryApp.tch.posts.filter(p => p.body.includes('12월 29일부터')); return ps.map(p => p.student_id).sort(); })()")
        check("반 전체에게 보내기 → 2명에게 각각 들어감", len(all_cnt) == 2 and all_cnt[0] != all_cnt[1], all_cnt)
        check("반 전체 글도 approved", pg.evaluate("window.__diaryApp.tch.posts.filter(p => p.body.includes('12월 29일부터')).every(p => p.status === 'approved')"))

        # 박민수 선택 → 그의 타임라인에 반 전체 글 있음 + 선생님 답장
        pg.locator('.stu:has-text("박민수")').click()
        pg.wait_for_function("document.querySelector('.stu-hd h2') && document.querySelector('.stu-hd h2').textContent.includes('박민수')", timeout=8000)
        pg.wait_for_timeout(300)
        check("박민수 타임라인: 반 전체 알림장 수신", "12월 29일부터 겨울방학 특강이 시작돼요!" in pg.locator("#tchMain").inner_text())
        pg.locator("#tchTl .replybox input").first.fill("특강 신청은 문자로 보내 주세요 :)")
        pg.locator("#tchTl .replybox button").first.click()
        pg.wait_for_selector("#tchTl .reply.teacher", timeout=8000)
        pg.wait_for_timeout(200)
        check("선생님 답장 등록", "특강 신청은 문자로 보내 주세요" in pg.locator("#tchTl .reply.teacher").first.inner_text())

        # 김하늘 선택 → 개별 삭제 (반 전체 글의 김하늘 사본)
        pg.locator('.stu:has-text("김하늘")').click()
        pg.wait_for_function("document.querySelector('.stu-hd h2') && document.querySelector('.stu-hd h2').textContent.includes('김하늘')", timeout=8000)
        pg.wait_for_timeout(300)
        pg.locator('.post:has-text("12월 29일부터") [data-act="tch-del-post"]').first.click()
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        check("삭제 확인 대화상자 표시", "지울까요" in pg.locator("#dialogRoot .dlg-msg").inner_text())
        pg.click('#dialogRoot [data-dlg="0"]')  # 취소
        pg.wait_for_timeout(200)
        check("삭제 취소 시 글 유지", pg.locator('.post:has-text("12월 29일부터")').count() == 1)
        pg.locator('.post:has-text("12월 29일부터") [data-act="tch-del-post"]').first.click()
        dialog_ok(pg)
        pg.wait_for_function("!Array.from(document.querySelectorAll('#tchTl .post')).some(p => p.textContent.includes('12월 29일부터'))", timeout=8000)
        check("개별 삭제: 김하늘 사본만 삭제 (박민수 사본 유지)", pg.evaluate("window.__diaryApp.tch.posts.filter(p => p.body.includes('12월 29일부터')).length") == 1)
        pg.locator('.stu:has-text("박민수")').click()
        pg.wait_for_timeout(400)
        check("박민수 타임라인에 사본 유지 확인", "12월 29일부터" in pg.locator("#tchMain").inner_text())

        # ── 교사 설정: 반 & 학생 명단 ──────────────────────
        pg.locator('.stu:has-text("김하늘")').click()
        pg.wait_for_timeout(300)
        pg.click('[data-act="tch-open-settings"]')
        pg.wait_for_selector("#stBody", timeout=6000)
        check("교사 설정 모달 열림 (반·학생 명단)", "반 & 학생 명단" in pg.locator("#stBody").inner_text())

        pg.fill('[data-bind="newClassName"]', "꾸러기")
        pg.click('[data-act="st-class-add"]')
        pg.wait_for_function("window.__diaryApp.tch.classes.length === 2", timeout=8000)
        pg.wait_for_timeout(200)
        check("반 추가: 꾸러기", pg.locator(".cls-row").count() == 2 and "꾸러기" in pg.locator("#stBody").inner_text())
        cid = pg.evaluate("window.__diaryApp.tch.classes.find(c => c.name === '꾸러기').id")
        pg.locator(f'[data-act="st-class-rename"][data-class="{cid}"]').click()
        pg.wait_for_selector("#dlgInput", timeout=5000)
        pg.fill("#dlgInput", "컴박사A")
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("window.__diaryApp.tch.classes.some(c => c.name === '컴박사A')", timeout=8000)
        pg.wait_for_timeout(200)
        check("반 이름 수정: 꾸러기 → 컴박사A", "컴박사A" in pg.locator("#stBody").inner_text())
        pg.locator(f'[data-act="st-class-del"][data-class="{cid}"]').click()
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        check("반 삭제 2차 확인 문구", "컴박사A" in pg.locator("#dialogRoot .dlg-msg").inner_text())
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("window.__diaryApp.tch.classes.length === 1", timeout=8000)
        pg.wait_for_timeout(200)
        check("반 삭제 완료 (테스트반만 남음)", pg.locator(".cls-row").count() == 1 and "테스트반" in pg.locator("#stBody").inner_text())

        # 테스트반 선택 후 일괄 등록
        pg.locator('[data-act="st-class-pick"][data-class="c_test"]').click()
        pg.wait_for_timeout(200)
        pg.fill("#bulkText", "이도윤\t2468\n최유나\n강하은 1357")
        pg.click('[data-act="st-bulk-add"]')
        pg.wait_for_function("window.__diaryApp.tch.students.length === 5", timeout=8000)
        pg.wait_for_timeout(250)
        stu_map = pg.evaluate("Object.fromEntries(window.__diaryApp.tch.students.map(s => [s.name, s.code]))")
        check("엑셀/줄바꿈 복붙 일괄 등록: 3명 추가 (총 5명)", len(stu_map) == 5 and all(n in stu_map for n in ["이도윤", "최유나", "강하은"]), stu_map)
        check("일괄 등록: Tab 코드(이도윤 2468) · '이름 코드'(강하은 1357) 인식", stu_map.get("이도윤") == "2468" and stu_map.get("강하은") == "1357", stu_map)
        check("일괄 등록: 코드 비운 학생(최유나) 4자리 자동 생성", bool(re.fullmatch(r"\d{4}", stu_map.get("최유나", ""))), stu_map.get("최유나"))
        check("명단 표에 5명 표시", pg.locator("#stBody tbody tr").count() == 5, pg.locator("#stBody tbody tr").count())

        # 개별 추가 · 삭제
        pg.fill('[data-bind="newStuName"]', "윤서준")
        pg.fill('[data-bind="newStuCode"]', "")
        pg.click('[data-act="st-student-add"]')
        pg.wait_for_function("window.__diaryApp.tch.students.length === 6", timeout=8000)
        pg.wait_for_timeout(200)
        sjs = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '윤서준')")
        check("학생 개별 추가 (코드 자동 4자리)", bool(sjs) and bool(re.fullmatch(r"\d{4}", sjs["code"])), sjs)
        pg.locator(f'[data-act="st-student-del"][data-student="{sjs["id"]}"]').click()
        dialog_ok(pg)
        pg.wait_for_function("window.__diaryApp.tch.students.length === 5", timeout=8000)
        pg.wait_for_timeout(200)
        check("학생 개별 삭제", pg.evaluate("!window.__diaryApp.tch.students.some(s => s.name === '윤서준')"))

        # ── 학년·반 이름 지원 (동명이인 구분) ──────────────
        pg.fill('[data-bind="newStuGrade"]', "3-2")
        pg.fill('[data-bind="newStuName"]', "이하늘")
        pg.fill('[data-bind="newStuCode"]', "")
        pg.click('[data-act="st-student-add"]')
        pg.wait_for_function("window.__diaryApp.tch.students.length === 6", timeout=8000)
        pg.wait_for_timeout(200)
        ihl = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '3-2 이하늘')")
        check("개별 추가: 학년/반(3-2) + 이름 → '3-2 이하늘'로 합쳐 저장", bool(ihl) and bool(re.fullmatch(r"\d{4}", (ihl or {}).get("code", ""))), ihl)
        check("명단 표에 '3-2 이하늘' 표시", "3-2 이하늘" in pg.locator("#stBody").inner_text())
        pg.locator(f'[data-act="st-student-del"][data-student="{ihl["id"]}"]').click()
        dialog_ok(pg)
        pg.wait_for_function("window.__diaryApp.tch.students.length === 5", timeout=8000)
        pg.wait_for_timeout(200)

        pg.fill("#bulkText", "3\t2\t김서윤\n3\t2\t5\t박지호\t2469\n3-2\t이수아\t1358\n3-2 최민준 2467\n한예린")
        pg.click('[data-act="st-bulk-add"]')
        pg.wait_for_function("window.__diaryApp.tch.students.length === 10", timeout=8000)
        pg.wait_for_timeout(250)
        stu_map2 = pg.evaluate("Object.fromEntries(window.__diaryApp.tch.students.map(s => [s.name, s.code]))")
        check("일괄 등록 ① 학년\t반\t이름 → '3-2 김서윤' (코드 자동)", "3-2 김서윤" in stu_map2 and bool(re.fullmatch(r"\d{4}", stu_map2.get("3-2 김서윤", ""))), stu_map2)
        check("일괄 등록 ② 학년\t반\t번호\t이름\t코드 → '3-2-5 박지호' 2469", stu_map2.get("3-2-5 박지호") == "2469", stu_map2)
        check("일괄 등록 ③ 학년-반\t이름\t코드 → '3-2 이수아' 1358", stu_map2.get("3-2 이수아") == "1358", stu_map2)
        check("일괄 등록 ④ 한 칸 '3-2 최민준 2467' → '3-2 최민준' 2467", stu_map2.get("3-2 최민준") == "2467", stu_map2)
        check("일괄 등록 ⑤ 기존 형식 '한예린' 그대로 유지", "한예린" in stu_map2, stu_map2)
        check("명단 표에 10명 표시 (학년·반 이름 포함)", pg.locator("#stBody tbody tr").count() == 10 and "3-2 김서윤" in pg.locator("#stBody").inner_text(), pg.locator("#stBody tbody tr").count())

        # ── 교사 설정: 입장 코드 ────────────────────────────
        pg.click('[data-act="st-tab"][data-tab="codes"]')
        pg.wait_for_timeout(250)
        check("입장 코드 탭: 학생별 코드 표 (10명)", "입장 코드" in pg.locator("#stBody").inner_text() and pg.locator("#stBody tbody tr").count() == 10)
        codes_opts = [re.sub(r"\s+", " ", t).strip() for t in pg.locator("#codesClass option").all_text_contents()]
        check("선생님 입장 코드 탭 반 선택: 인원수 표시 유지 (10명)",
              any(re.fullmatch(r"테스트반 \(10명\)", t) for t in codes_opts), codes_opts)
        sid_lee = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '이도윤').id")
        sid_choi = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '최유나').id")
        pg.locator(f'[data-act="st-code-edit"][data-student="{sid_lee}"]').click()
        pg.wait_for_selector("#stEditCode", timeout=5000)
        pg.fill("#stEditCode", "1111")
        pg.locator(f'[data-act="st-code-save"][data-student="{sid_lee}"]').click()
        pg.wait_for_function("window.__diaryApp.tch.students.find(s => s.name === '이도윤').code === '1111'", timeout=8000)
        pg.wait_for_timeout(200)
        check("입장 코드 수정 (이도윤 2468 → 1111)", "1111" in pg.locator("#stBody").inner_text())
        old_choi = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '최유나').code")
        pg.locator(f'[data-act="st-code-regen"][data-student="{sid_choi}"]').click()
        pg.wait_for_function(f"window.__diaryApp.tch.students.find(s => s.name === '최유나').code !== '{old_choi}'", timeout=8000)
        pg.wait_for_timeout(200)
        new_choi = pg.evaluate("window.__diaryApp.tch.students.find(s => s.name === '최유나').code")
        check("입장 코드 재발급 (최유나)", new_choi != old_choi and bool(re.fullmatch(r"\d{4}", new_choi)), f"{old_choi} → {new_choi}")

        # CSV 내려받기
        with pg.expect_download(timeout=8000) as dl:
            pg.click('[data-act="st-codes-csv"]')
        d = dl.value
        dpath = d.path()
        csv_txt = open(dpath, "r", encoding="utf-8-sig").read()
        check("입장 코드 CSV 내려받기", d.suggested_filename == "입장코드_테스트반.csv" and '"번호","이름","입장 코드"' in csv_txt and '"이도윤","1111"' in csv_txt and f'"최유나","{new_choi}"' in csv_txt, d.suggested_filename + ' · ' + csv_txt[:60].replace('\n', ' / '))
        check("CSV에 학년·반 이름 그대로 표시 ('3-2 이수아','1358' · '3-2-5 박지호','2469')", '"3-2 이수아","1358"' in csv_txt and '"3-2-5 박지호","2469"' in csv_txt, csv_txt[:200].replace('\n', ' / '))

        # 표 인쇄
        pg.evaluate("window.__printed = 0; window.print = () => { window.__printed += 1; }; 0;")
        pg.click('[data-act="st-codes-print"]')
        pg.wait_for_timeout(300)
        pr = pg.locator("#printArea").inner_text()
        check("입장 코드 표 인쇄 준비 + window.print 호출", "테스트반 · 입장 코드 안내" in pr and "이도윤" in pr and "1111" in pr and pg.evaluate("window.__printed") == 1, pr[:70].replace("\n", " "))
        check("인쇄 표에 학년·반 이름 그대로 표시 ('3-2 이수아' · '3-2-5 박지호')", "3-2 이수아" in pr and "3-2-5 박지호" in pr)

        # ── 교사 설정: 저장 공간 ────────────────────────────
        pg.click('[data-act="st-tab"][data-tab="storage"]')
        pg.wait_for_timeout(250)
        stxt = pg.locator("#stBody").inner_text()
        usage0 = pg.evaluate("window.__diaryApp.tch.usage")
        check("저장 공간: 총 첨부 용량 + 1GB 기준 진행 바", "총 첨부 용량" in stxt and "1 GB" in stxt and pg.locator(".usage-bar i").count() == 1, stxt[:80].replace("\n", " "))
        check("저장 공간: 사진·영상 개수 표시", usage0["videos"] >= 1 and usage0["images"] >= 1 and f"영상 {usage0['videos']}개" in stxt, usage0)
        posts_before = pg.evaluate("window.__diaryApp.tch.posts.length")
        pg.select_option('select[data-change="bulk"][data-key="days"]', "0")
        pg.wait_for_timeout(200)
        pg.select_option('select[data-change="bulk"][data-key="mode"]', "video")
        pg.wait_for_timeout(200)
        prev_txt = pg.locator("#bulkPreview").inner_text()
        check("일괄 정리 미리보기: 영상 n개 · 용량", "영상" in prev_txt and "개" in prev_txt, prev_txt)
        # 1차 확인 → 2차 확인
        pg.click('[data-act="st-bulk-run"]')
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        check("일괄 삭제 1차 확인 대화상자", "오래된 항목 정리" in pg.locator("#dialogRoot .dlg h3").inner_text())
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("document.querySelector('#dialogRoot .dlg h3') && document.querySelector('#dialogRoot .dlg h3').textContent.includes('마지막 확인')", timeout=5000)
        check("일괄 삭제 2차 확인 대화상자 (되돌릴 수 없음 안내)", "되돌릴 수 없어요" in pg.locator("#dialogRoot .dlg-msg").inner_text())
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("window.__diaryApp.tch.usage.videos === 0", timeout=10000)
        pg.wait_for_timeout(250)
        check("영상 첨부만 일괄 삭제 (글은 유지)", pg.evaluate("window.__diaryApp.tch.posts.length") == posts_before and pg.evaluate("window.__diaryApp.tch.posts.every(p => p.media.every(m => m.kind !== 'video'))"))
        check("영상 삭제 후 저장 공간 집계 갱신", "영상 0개" in pg.locator("#stBody").inner_text(), pg.locator(".usage-stats").inner_text())

        # 게시물 전체 삭제 — 2차 확인에서 취소 → 유지
        pg.select_option('select[data-change="bulk"][data-key="mode"]', "posts")
        pg.wait_for_timeout(200)
        pg.click('[data-act="st-bulk-run"]')
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("document.querySelector('#dialogRoot .dlg h3') && document.querySelector('#dialogRoot .dlg h3').textContent.includes('마지막 확인')", timeout=5000)
        dialog_cancel(pg)
        check("2차 확인에서 취소 → 게시물 유지", pg.evaluate("window.__diaryApp.tch.posts.length") == posts_before)
        pg.click('[data-act="st-bulk-run"]')
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("document.querySelector('#dialogRoot .dlg h3') && document.querySelector('#dialogRoot .dlg h3').textContent.includes('마지막 확인')", timeout=5000)
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("window.__diaryApp.tch.posts.length === 0", timeout=10000)
        pg.wait_for_timeout(250)
        check("오래된 게시물 일괄 삭제 → 게시물 0건", pg.evaluate("window.__diaryApp.tch.posts.length") == 0)
        check("일괄 삭제 후 저장 공간 0", pg.evaluate("window.__diaryApp.tch.usage.bytes") == 0 and "0B" in pg.locator(".usage-card").inner_text(), pg.locator(".usage-card").inner_text()[:60].replace("\n", " "))

        # ── 교사 설정: Supabase SQL 복사 ────────────────────
        pg.click('[data-act="st-tab"][data-tab="sql"]')
        pg.wait_for_timeout(250)
        sql_embed = pg.locator("#sqlText").evaluate("e => e.textContent")
        with urllib.request.urlopen(URL + "setup.sql", timeout=10) as resp:
            sql_file = resp.read().decode("utf-8")
        check("setup.sql 파일 서빙 + 페이지 내장 SQL과 동일", sql_embed.strip() == sql_file.strip() and len(sql_embed) > 20000, len(sql_embed))
        need = [
            "create table if not exists public.diary_classes",
            "create table if not exists public.diary_students",
            "create table if not exists public.diary_posts",
            "create table if not exists public.diary_replies",
            "create table if not exists public.diary_settings",
            "status      text not null default 'approved'",
            "security definer",
            "enable row level security",
            "revoke all on public.diary_classes",
            "values (v_id, v_student.id, v_student.class_id, 'student', v_student.name,",
            "'pending')",
            "and (v_show_pending or p.status = 'approved')",
            "diary_teacher_set_post_status",
            "values ('diary-media', 'diary-media', true)",
            "pgcrypto",
        ]
        missing = [n for n in need if n not in sql_embed]
        check("setup.sql 핵심 요소 포함 (표5·RLS·SECURITY DEFINER·pending 강제·승인 함수·버킷)", not missing, missing)
        check("교사 설정 SQL 안내: 복사 버튼·단계 안내", pg.locator('[data-act="st-sql-copy"]').count() == 1 and "SQL Editor" in pg.locator("#stBody").inner_text() and "Run" in pg.locator("#stBody").inner_text())
        pg.click('[data-act="st-sql-copy"]')
        pg.wait_for_timeout(400)
        try:
            clip = pg.evaluate("navigator.clipboard.readText()")
        except Exception as e:
            clip = ""
            print("clipboard read err:", e)
        check("setup.sql 전체 복사 버튼 → 클립보드에 전체 SQL", clip == sql_embed, len(clip))
        check("복사 완료 토스트", "복사했어요" in toast_text(pg), toast_text(pg))
        check("setup.sql 내려받기 링크 존재", pg.locator('a[href="setup.sql"][download]').count() == 1)
        with pg.expect_download(timeout=8000) as dl2:
            pg.locator('a[href="setup.sql"][download]').click()
        check("setup.sql 파일 내려받기", dl2.value.suggested_filename == "setup.sql")

        # ── 교사 설정: 비밀번호 ─────────────────────────────
        pg.click('[data-act="st-tab"][data-tab="pw"]')
        pg.wait_for_timeout(250)
        pg.fill("#pwOld", "9999")
        pg.fill("#pwNew", "2468")
        pg.fill("#pwNew2", "2468")
        pg.click('[data-act="st-pw-save"]')
        pg.wait_for_timeout(450)
        check("비밀번호 변경: 지금 비밀번호가 틀리면 거부", "맞지 않아요" in toast_text(pg), toast_text(pg))
        pg.fill("#pwOld", "1234")
        pg.fill("#pwNew", "2468")
        pg.fill("#pwNew2", "2468")
        pg.click('[data-act="st-pw-save"]')
        pg.wait_for_function("window.__diaryApp.teacherPw === '2468'", timeout=8000)
        pg.wait_for_timeout(200)
        check("선생님 비밀번호 변경 (1234 → 2468)", "바꿨어요" in toast_text(pg), toast_text(pg))
        pg.click('[data-act="st-close"]')
        pg.wait_for_timeout(200)
        check("모달 닫기 (✕)", pg.locator("#modalRoot").inner_text().strip() == "")
        logout_teacher(pg)

        login_teacher(pg, "1234")
        pg.wait_for_timeout(500)
        check("비밀번호 변경 후 옛 비번 1234 거부", pg.locator(".tch-grid").count() == 0 and "맞지 않아요" in pg.locator("#lgErrT").inner_text())
        pg.fill("#lgPw", "2468")
        pg.click("#lgTeacherBtn")
        pg.wait_for_selector(".tch-grid", timeout=8000)
        check("새 비밀번호 2468 로 로그인", pg.locator(".tch-grid").count() == 1)
        pg.click('[data-act="tch-open-settings"]')
        pg.wait_for_selector("#stBody", timeout=5000)
        pg.click('[data-act="st-tab"][data-tab="pw"]')
        pg.wait_for_timeout(200)
        pg.fill("#pwOld", "2468")
        pg.fill("#pwNew", "1234")
        pg.fill("#pwNew2", "1234")
        pg.click('[data-act="st-pw-save"]')
        pg.wait_for_function("window.__diaryApp.teacherPw === '1234'", timeout=8000)
        pg.click('[data-act="st-close"]')
        logout_teacher(pg)
        pg.click('[data-act="lg-tab"][data-tab="family"]')
        pg.wait_for_selector("#lgClass", timeout=5000)
        pg.wait_for_timeout(200)

        # 로그인 화면 반영 확인 (일괄 등록한 10명) — 이름 칩은 절대 표시하지 않음
        lg10_opts = [re.sub(r"\s+", " ", t).strip() for t in pg.locator("#lgClass option").all_text_contents()]
        check("로그인 화면에 등록 명단 반영: 반 이름만 표시 (테스트반 · 인원수 10명 미노출)",
              lg10_opts == ["테스트반"] and not re.search(r"\d+\s*명|[()]", " ".join(lg10_opts)), lg10_opts)
        check("학생 10명 등록 후에도 로그인 화면 이름 칩 0개 (전체 명단 비노출)",
              pg.locator(".name-btn").count() == 0 and pg.locator("#lgNames").count() == 0 and pg.locator("#lgDupes").count() == 0,
              pg.locator(".name-btn").count())
        card10 = login_card_text(pg)
        check("로그인 카드에 등록 학생 이름 미노출 (이도윤·김서윤·박지호·김하늘 등)",
              all(n not in card10 for n in ["이도윤", "최유나", "강하은", "김서윤", "박지호", "이수아", "최민준", "한예린", "김하늘", "박민수"]),
              card10[:120].replace("\n", " "))
        check("② 학생 이름 칸: 직접 입력 input#lgName (placeholder '예: 김하늘')",
              pg.locator("input#lgName").count() == 1 and pg.locator("#lgName").get_attribute("placeholder") == "예: 김하늘")
        check("안내 문구에도 실제 학생 이름 없음 (예시는 홍길동)", "홍길동" in card10 and "김서윤" not in card10)

        # ── 공통 입장 코드 일괄 지정 → 학부모 코드 변경 ──────
        login_teacher(pg, "1234")
        pg.wait_for_selector(".tch-grid", timeout=8000)
        pg.wait_for_timeout(200)
        pg.click('[data-act="tch-open-settings"]')
        pg.wait_for_selector("#stBody", timeout=6000)
        pg.click('[data-act="st-tab"][data-tab="codes"]')
        pg.wait_for_timeout(250)
        check("공통 코드 일괄 지정 UI 표시", pg.locator('[data-act="st-codes-apply-all"]').count() == 1 and "반 전체 공통 입장 코드" in pg.locator("#stBody").inner_text())
        pg.fill('[data-bind="bulkCode"]', "7777")
        pg.click('[data-act="st-codes-apply-all"]')
        pg.wait_for_selector('#dialogRoot [data-dlg="1"]', timeout=5000)
        dlg_txt = pg.locator("#dialogRoot .dlg-msg").inner_text()
        check("공통 코드 적용 확인 대화상자 (10명 · 7777 안내)", "7777" in dlg_txt and "10명" in dlg_txt, dlg_txt[:80])
        pg.click('#dialogRoot [data-dlg="1"]')
        pg.wait_for_function("window.__diaryApp.tch.students.filter(s => s.class_id === 'c_test').every(s => s.code === '7777')", timeout=8000)
        pg.wait_for_timeout(250)
        check("반 전체 10명 코드가 공통 코드 7777로 일괄 변경", pg.evaluate("window.__diaryApp.tch.students.filter(s => s.class_id === 'c_test' && s.code === '7777').length") == 10)
        check("입장 코드 표에 변경된 7777 반영 (10칸)", pg.locator("#stBody tbody").inner_text().count("7777") == 10, pg.locator("#stBody tbody").inner_text()[:80].replace("\n", " "))
        pg.click('[data-act="st-close"]')
        pg.wait_for_timeout(200)
        logout_teacher(pg)

        login_family(pg, "김하늘", "7777", "parent")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        check("공통 코드 7777로 학부모 로그인 성공", "김하늘의 알림장" in pg.locator(".fam-hd h1").inner_text())
        check("학부모 화면에 '🔒 코드 변경' 버튼 표시", pg.locator('[data-act="fam-code-open"]').count() == 1 and "코드 변경" in pg.locator('[data-act="fam-code-open"]').inner_text())
        pg.click('[data-act="fam-code-open"]')
        pg.wait_for_selector("#ccOld", timeout=5000)
        pg.fill("#ccOld", "7777")
        pg.fill("#ccNew", "9090")
        pg.fill("#ccNew2", "9091")
        pg.click('[data-act="code-save"]')
        pg.wait_for_timeout(200)
        check("코드 변경: 새 코드 확인 불일치 거부", "서로 달라요" in pg.locator("#ccErr").inner_text(), pg.locator("#ccErr").inner_text())
        pg.fill("#ccOld", "0000")
        pg.fill("#ccNew", "9090")
        pg.fill("#ccNew2", "9090")
        pg.click('[data-act="code-save"]')
        pg.wait_for_timeout(200)
        check("코드 변경: 현재 입장 코드 불일치 거부", "현재 입장 코드가 맞지 않아요" in pg.locator("#ccErr").inner_text(), pg.locator("#ccErr").inner_text())
        pg.fill("#ccOld", "7777")
        pg.fill("#ccNew", "9090")
        pg.fill("#ccNew2", "9090")
        pg.click('[data-act="code-save"]')
        pg.wait_for_function("window.__diaryApp.fam && window.__diaryApp.fam.code === '9090'", timeout=8000)
        pg.wait_for_timeout(250)
        check("코드 변경 저장 → 새 코드 9090 적용 · 모달 닫힘", pg.locator("#modalRoot").inner_text().strip() == "" and "코드를 바꿨어요" in toast_text(pg), toast_text(pg))
        check("현재 세션 코드 즉시 갱신 (9090)", pg.evaluate("window.__diaryApp.fam.code") == "9090")
        logout_family(pg)

        login_family(pg, "김하늘", "7777", "parent")
        pg.wait_for_function("document.querySelector('#lgErr') && document.querySelector('#lgErr').textContent.includes('일치하지 않아요')", timeout=8000)
        check("옛 공통 코드 7777 로그인 거부", pg.locator(".fam-hd").count() == 0 and "일치하지 않아요" in pg.locator("#lgErr").inner_text())
        pg.fill("#lgCode", "9090")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        check("새 코드 9090으로 학부모 로그인 성공", "김하늘의 알림장" in pg.locator(".fam-hd h1").inner_text())
        logout_family(pg)

        login_teacher(pg, "1234")
        pg.wait_for_selector(".tch-grid", timeout=8000)
        pg.wait_for_timeout(250)
        check("선생님 화면에 새 코드 9090 반영 (김하늘)", "9090" in pg.locator(".stu-hd .code-pill").inner_text(), pg.locator(".stu-hd .code-pill").inner_text())
        pg.fill("#tchSearch", "이수아")
        pg.wait_for_timeout(250)
        stu_txt = pg.evaluate("(document.querySelector('#stuList .stu') || {}).textContent || ''")
        check("학생 검색: '이수아' 검색 시 1명 ('3-2 이수아')", pg.locator("#stuList .stu").count() == 1 and "3-2 이수아" in re.sub(r"\s+", " ", stu_txt), stu_txt.strip())
        pg.fill("#tchSearch", "")
        pg.wait_for_timeout(200)

        # ── 동명이인 준비: 같은 반에 '3-2 김민수' · '4-1 김민수' 추가 ──
        pg.click('[data-act="tch-open-settings"]')
        pg.wait_for_selector("#stBody", timeout=6000)
        pg.locator('[data-act="st-class-pick"][data-class="c_test"]').click()
        pg.wait_for_timeout(200)
        pg.fill("#bulkText", "3-2 김민수 8888\n4-1 김민수 8889")
        pg.click('[data-act="st-bulk-add"]')
        pg.wait_for_function("window.__diaryApp.tch.students.length === 12", timeout=8000)
        pg.wait_for_timeout(250)
        stu_map3 = pg.evaluate("Object.fromEntries(window.__diaryApp.tch.students.map(s => [s.name, s.code]))")
        check("동명이인 준비: '3-2 김민수' 8888 · '4-1 김민수' 8889 추가 (총 12명)",
              stu_map3.get("3-2 김민수") == "8888" and stu_map3.get("4-1 김민수") == "8889" and len(stu_map3) == 12, stu_map3)
        pg.click('[data-act="st-close"]')
        pg.wait_for_timeout(200)
        logout_teacher(pg)

        # ── 로그인(이름 직접 입력) — 12명 등록 후에도 명단 비노출 ──
        pg.click('[data-act="lg-tab"][data-tab="family"]')
        pg.wait_for_selector("#lgName", timeout=5000)
        pg.wait_for_timeout(250)
        check("학생 12명이어도 로그인 화면에 이름 칩 0개",
              pg.locator(".name-btn").count() == 0 and pg.locator("#lgNames").count() == 0 and pg.locator("#lgDupes").count() == 0,
              pg.locator(".name-btn").count())
        card12 = login_card_text(pg)
        check("로그인 카드에 12명 이름 누구도 안 보임 (김민수·이도윤·박지호 등)",
              all(n not in card12 for n in ["김민수", "이도윤", "최유나", "강하은", "김서윤", "박지호", "이수아", "최민준", "한예린", "김하늘", "박민수"]),
              card12[:120].replace("\n", " "))

        # 없는 이름 (12명 명단 상황) — 안내 + 12명 이름 중 아무도 비노출
        pg.fill("#lgName", "왕비빔")
        pg.fill("#lgCode", "7777")
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(450)
        card_nf = login_card_text(pg)
        check("없는 이름 '왕비빔': 안내 표시 + 12명 이름 비노출",
              "등록되지 않은 이름이에요" in pg.locator("#lgErr").inner_text() and pg.locator(".fam-hd").count() == 0
              and pg.locator(".name-btn").count() == 0
              and all(n not in card_nf for n in ["김민수", "이도윤", "박지호", "김서윤", "김하늘", "박민수"]),
              pg.locator("#lgErr").inner_text())
        check("없는 이름: 이름 칸 흔들림", "shake" in (pg.locator("#lgNameRow").get_attribute("class") or ""))

        # 이름을 비우고 열기 → 안내
        pg.fill("#lgName", "")
        pg.fill("#lgCode", "7777")
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(300)
        check("이름을 비우면 '학생 이름을 입력해 주세요.' 안내", "학생 이름을 입력해 주세요." in pg.locator("#lgErr").inner_text(), pg.locator("#lgErr").inner_text())

        # ② 단독 학생: 학년·반이 붙은 '3-2-5 박지호'를 순수 이름 '박지호'만 입력 → 코드 확인 후 바로 로그인
        pg.fill("#lgName", "박지호")
        pg.fill("#lgCode", "7777")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        check("순수 이름 '박지호'만 입력 → '3-2-5 박지호'로 바로 로그인 성공 (후보 박스 없음)",
              "박지호의 알림장" in pg.locator(".fam-hd h1").inner_text()
              and pg.evaluate("window.__diaryApp.fam.student.name") == "3-2-5 박지호" and pg.locator("#lgDupes").count() == 0,
              pg.evaluate("window.__diaryApp.fam.student.name"))
        logout_family(pg)

        # ③ 학년·반까지 직접 입력 ('3-2 김민수') → 동명이인 후보 없이 바로 로그인
        pg.fill("#lgName", "3-2 김민수")
        pg.fill("#lgCode", "8888")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        check("'3-2 김민수' 학년·반까지 입력 → 후보 박스 없이 바로 로그인 성공",
              "김민수의 알림장" in pg.locator(".fam-hd h1").inner_text()
              and pg.evaluate("window.__diaryApp.fam.student.name") == "3-2 김민수" and pg.locator("#lgDupes").count() == 0,
              pg.evaluate("window.__diaryApp.fam.student.name"))
        logout_family(pg)

        # ④ 동명이인: '김민수' 입력 후 제출 → 오직 '3-2 김민수' · '4-1 김민수' 두 후보만 표시
        pg.fill("#lgName", "김민수")
        pg.fill("#lgCode", "8888")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector("#lgDupes", timeout=6000)
        pg.wait_for_timeout(200)
        dup_names = [re.sub(r"\s+", " ", t).strip() for t in pg.locator("#lgDupes .name-btn").all_inner_texts()]
        check("동명이인 안내 문구: '같은 이름의 친구가 있어요. 학년·반을 선택해 주세요!'",
              "같은 이름의 친구가 있어요. 학년·반을 선택해 주세요!" in pg.locator("#lgDupes .dup-msg").inner_text(),
              pg.locator("#lgDupes .dup-msg").inner_text())
        check("동명이인 후보는 딱 2명: '3-2 김민수' · '4-1 김민수'", dup_names == ["3-2 김민수", "4-1 김민수"], dup_names)
        check("후보 칩 2개뿐 (다른 학생 이름 미노출 · 학년·반 배지 2개)",
              pg.locator(".name-btn").count() == 2 and pg.locator("#lgDupes .nm-gr").count() == 2,
              pg.locator(".name-btn").count())
        card_dup = login_card_text(pg)
        check("동명이인 화면에도 다른 학생 이름 비노출 (김서윤·박지호·이도윤 등)",
              all(n not in card_dup for n in ["이도윤", "최유나", "강하은", "김서윤", "박지호", "이수아", "최민준", "한예린", "김하늘", "박민수"]),
              card_dup[:140].replace("\n", " "))
        check("후보를 아직 고르지 않아 로그인 전", pg.locator(".fam-hd").count() == 0)

        # 선택 없이 열기 → 선택 안내
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(300)
        check("동명이인 후보 미선택 시 학년·반 선택 안내", "학년·반을 선택해 주세요" in pg.locator("#lgErr").inner_text(), pg.locator("#lgErr").inner_text())

        # 입력이 바뀌면 동명이인 후보 자동 초기화(숨김)
        pg.fill("#lgName", "김민")
        pg.wait_for_timeout(220)
        check("이름 입력이 바뀌면 동명이인 후보 숨김·선택 초기화",
              pg.locator("#lgDupes").count() == 0 and pg.locator(".name-btn").count() == 0
              and pg.evaluate("window.__diaryApp.loginDupes.length === 0 && window.__diaryApp.loginPickId === '' && window.__diaryApp.loginDupesFor === ''"))

        # 다시 '김민수' → 후보 → '4-1 김민수' 클릭 선택 → 코드 8889 → 로그인 성공
        pg.fill("#lgName", "김민수")
        pg.fill("#lgCode", "8889")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector("#lgDupes", timeout=6000)
        pg.locator('#lgDupes .name-btn:has-text("4-1 김민수")').click()
        pg.wait_for_timeout(220)
        check("후보 클릭 선택 시 핑크 강조(.name-btn.on) · 하나만 선택",
              pg.locator("#lgDupes .name-btn.on").count() == 1
              and "4-1 김민수" in re.sub(r"\s+", " ", pg.locator("#lgDupes .name-btn.on").inner_text()))
        check("후보 선택 후에도 입력한 이름·코드 유지", pg.input_value("#lgName") == "김민수" and pg.input_value("#lgCode") == "8889",
              (pg.input_value("#lgName"), pg.input_value("#lgCode")))
        pg.click("#lgOpenBtn")
        pg.wait_for_selector(".fam-hd", timeout=8000)
        pg.wait_for_timeout(200)
        check("선택한 '4-1 김민수' · 코드 8889로 로그인 성공",
              "김민수의 알림장" in pg.locator(".fam-hd h1").inner_text()
              and pg.evaluate("window.__diaryApp.fam.student.name") == "4-1 김민수",
              pg.evaluate("window.__diaryApp.fam.student.name"))
        logout_family(pg)

        # 후보 선택 시 코드가 다르면 기존과 같은 코드 불일치 안내 (후보 다시 표시 X)
        pg.fill("#lgName", "김민수")
        pg.fill("#lgCode", "8889")
        pg.click("#lgOpenBtn")
        pg.wait_for_selector("#lgDupes", timeout=6000)
        pg.locator('#lgDupes .name-btn:has-text("3-2 김민수")').click()
        pg.wait_for_timeout(220)
        pg.click("#lgOpenBtn")
        pg.wait_for_timeout(450)
        check("동명이인 후보 선택 후 남의 코드(8889) 거부",
              pg.locator(".fam-hd").count() == 0 and "입장 코드가 일치하지 않아요" in pg.locator("#lgErr").inner_text(),
              pg.locator("#lgErr").inner_text())

        check_pg_errors("기능 흐름", st)
        ctx.close()

        # ══════════════════════════════════════════════════════
        #  PHASE 2 — 레이아웃/공통 (1920×900 · 1280×720 · 390×844)
        # ══════════════════════════════════════════════════════
        for (w, h) in [(1920, 900), (1280, 720), (390, 844)]:
            tag = f"{w}×{h}"
            c2 = browser.new_context(viewport={"width": w, "height": h}, locale="ko-KR", timezone_id="Asia/Seoul")
            mock_local(c2)
            pg2, st2 = tracked_page(c2)
            goto(pg2, st2)
            ok, o = no_overflow(pg2)
            check(f"[{tag}] 로그인 화면 가로 넘침 0건", ok, o)
            if (w, h) == (1920, 900):
                sc = pg2.evaluate("({sh: document.documentElement.scrollHeight, ih: window.innerHeight})")
                check(f"[{tag}] 로그인 화면 세로 스크롤 0", sc["sh"] <= sc["ih"], sc)
            no_mallang(f"{tag} 로그인", pg2)

            login_family(pg2, "김하늘", "1234", "parent")
            pg2.wait_for_selector(".fam-hd", timeout=8000)
            wait_imgs(pg2)
            ok, o = no_overflow(pg2)
            check(f"[{tag}] 학부모 화면 가로 넘침 0건", ok, o)
            check(f"[{tag}] 학부모 화면 깨진 이미지 0건", len(broken_imgs(pg2)) == 0 and loaded_imgs(pg2) >= 1, broken_imgs(pg2))
            no_mallang(f"{tag} 학부모", pg2)
            logout_family(pg2)

            login_family(pg2, "김하늘", "1234", "student")
            pg2.wait_for_selector(".fam-hd", timeout=8000)
            pg2.wait_for_timeout(200)
            ok, o = no_overflow(pg2)
            check(f"[{tag}] 학생 화면(작품 올리기 포함) 가로 넘침 0건", ok, o)
            check(f"[{tag}] 학생 화면 작성 칸 표시", pg2.locator(".compose").count() == 1)
            logout_family(pg2)

            login_teacher(pg2, "1234")
            pg2.wait_for_selector(".tch-grid", timeout=8000)
            wait_imgs(pg2)
            pg2.wait_for_timeout(250)
            ok, o = no_overflow(pg2)
            check(f"[{tag}] 선생님 화면 가로 넘침 0건", ok, o)
            check(f"[{tag}] 선생님 화면 깨진 이미지 0건", len(broken_imgs(pg2)) == 0, broken_imgs(pg2))
            no_mallang(f"{tag} 선생님", pg2)
            pg2.click('[data-act="tch-open-settings"]')
            pg2.wait_for_timeout(300)
            ok, o = no_overflow(pg2)
            check(f"[{tag}] 교사 설정 모달 가로 넘침 0건", ok, o)
            check_pg_errors(tag, st2)
            c2.close()

        # ══════════════════════════════════════════════════════
        #  PHASE 3 — 스크린샷 저장
        # ══════════════════════════════════════════════════════
        os.makedirs(DOWNLOADS, exist_ok=True)
        # 1) 로그인 (1920×900)
        c3 = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
        mock_local(c3)
        pg3 = c3.new_page()
        pg3.goto(URL, wait_until="load")
        pg3.wait_for_function("document.body.dataset.ready === '1'", timeout=20000)
        pg3.evaluate("document.fonts && document.fonts.ready")
        pg3.wait_for_timeout(500)
        s1 = os.path.join(DOWNLOADS, "교실알림장_로그인.png")
        pg3.screenshot(path=s1)
        check("스크린샷 저장: 교실알림장_로그인.png (1920×900)", os.path.exists(s1) and pg3.viewport_size == {"width": 1920, "height": 900})
        c3.close()

        # 2) 선생님 (1920×900)
        c4 = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
        mock_local(c4)
        pg4 = c4.new_page()
        pg4.goto(URL, wait_until="load")
        pg4.wait_for_function("document.body.dataset.ready === '1'", timeout=20000)
        pg4.evaluate("document.fonts && document.fonts.ready")
        login_teacher(pg4, "1234")
        pg4.wait_for_selector("#tchTl .post", timeout=10000)
        wait_imgs(pg4)
        pg4.wait_for_timeout(600)
        s2 = os.path.join(DOWNLOADS, "교실알림장_선생님.png")
        pg4.screenshot(path=s2)
        check("스크린샷 저장: 교실알림장_선생님.png (1920×900)", os.path.exists(s2))
        c4.close()

        # 3) 학부모 모바일 (390×844)
        c5 = browser.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", timezone_id="Asia/Seoul")
        mock_local(c5)
        pg5 = c5.new_page()
        pg5.goto(URL, wait_until="load")
        pg5.wait_for_function("document.body.dataset.ready === '1'", timeout=20000)
        pg5.evaluate("document.fonts && document.fonts.ready")
        login_family(pg5, "김하늘", "1234", "parent")
        pg5.wait_for_selector(".fam-hd", timeout=10000)
        wait_imgs(pg5)
        pg5.locator(".seen-btn").first.click()
        pg5.wait_for_selector(".seen-btn.on", timeout=6000)
        pg5.wait_for_timeout(3600)   # 토스트가 사라진 뒤 깔끔한 화면
        pg5.evaluate("window.scrollTo(0, 0)")
        pg5.wait_for_timeout(300)
        s3 = os.path.join(DOWNLOADS, "교실알림장_학부모모바일.png")
        pg5.screenshot(path=s3)
        check("스크린샷 저장: 교실알림장_학부모모바일.png (390×844)", os.path.exists(s3) and pg5.viewport_size == {"width": 390, "height": 844})
        c5.close()

        # ══════════════════════════════════════════════════════
        #  PHASE 4 — 실서버 모드(응답 모의): 샘플 안내 숨김 · 이름 목록 비노출 · 동명이인
        # ══════════════════════════════════════════════════════
        srv_students = [
            {"id": "s_a", "name": "3-2 김민수"},
            {"id": "s_b", "name": "4-1 김민수"},
            {"id": "s_c", "name": "김하늘"},
        ]
        srv_codes = {"s_a": "1111", "s_b": "2222", "s_c": "3333"}

        def srv_route(route):
            req = route.request
            u = req.url
            try:
                body = json.loads(req.post_data or "{}")
            except Exception:
                body = {}
            if u.endswith("/rpc/diary_ping"):
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "version": 1}))
            if u.endswith("/rpc/diary_public_classes"):
                return route.fulfill(status=200, content_type="application/json",
                                     body=json.dumps([{"id": "c_srv", "name": "서버반", "sort": 0, "studentCount": len(srv_students)}]))
            if u.endswith("/rpc/diary_public_students"):
                return route.fulfill(status=200, content_type="application/json",
                                     body=json.dumps([{"id": s["id"], "name": s["name"]} for s in srv_students]))
            if u.endswith("/rpc/diary_login"):
                sid = body.get("p_student_id")
                code = str(body.get("p_code") or "")
                if srv_codes.get(sid) != code:
                    return route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": False, "error": "code"}))
                st = next(s for s in srv_students if s["id"] == sid)
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({
                    "ok": True,
                    "student": {"id": sid, "class_id": "c_srv", "name": st["name"], "class_name": "서버반"},
                    "posts": [],
                }))
            return route.fulfill(status=404, content_type="application/json", body='{"message":"not mocked"}')

        c6 = browser.new_context(viewport={"width": 1920, "height": 900}, locale="ko-KR", timezone_id="Asia/Seoul")
        c6.route("**/rest/v1/rpc/**", srv_route)
        pg6, st6 = tracked_page(c6)
        goto(pg6, st6)
        check("[실서버 모드] 상단 배지 '🟢 서버 연결됨'", pg6.locator("#modeBadge").inner_text().strip() == "🟢 서버 연결됨", pg6.locator("#modeBadge").inner_text())
        check("[실서버 모드] 로컬 체험 샘플 안내 박스 없음 (김하늘 1234 미표시)",
              pg6.locator(".sample-hint").count() == 0 and "김하늘 1234" not in pg6.locator("#app").inner_text() and "박민수 5678" not in pg6.locator("#app").inner_text())
        lg6_opts = [re.sub(r"\s+", " ", t).strip() for t in pg6.locator("#lgClass option").all_text_contents()]
        check("[실서버 모드] 반 선택: 반 이름만 표시 (서버반 · 인원수 3명 미노출)",
              lg6_opts == ["서버반"] and not re.search(r"\d+\s*명|[()]", " ".join(lg6_opts)), lg6_opts)
        check("[실서버 모드] 학생 이름 칩 0개 · 이름 목록 미노출",
              pg6.locator(".name-btn").count() == 0 and pg6.locator("#lgNames").count() == 0
              and "김민수" not in login_card_text(pg6) and "김하늘" not in login_card_text(pg6),
              login_card_text(pg6)[:100].replace("\n", " "))
        ok, o = no_overflow(pg6)
        check("[실서버 모드] 1920×900 가로 넘침 0", ok, o)
        sc6 = pg6.evaluate("({sh: document.documentElement.scrollHeight, ih: window.innerHeight})")
        check("[실서버 모드] 1920×900 로그인 화면 세로 스크롤 0", sc6["sh"] <= sc6["ih"], sc6)

        pg6.fill("#lgName", "없는사람")
        pg6.fill("#lgCode", "3333")
        pg6.click("#lgOpenBtn")
        pg6.wait_for_timeout(500)
        check("[실서버 모드] 없는 이름 안내 + 다른 학생 이름 비노출",
              "등록되지 않은 이름이에요" in pg6.locator("#lgErr").inner_text() and pg6.locator(".fam-hd").count() == 0
              and pg6.locator(".name-btn").count() == 0 and "김민수" not in login_card_text(pg6),
              pg6.locator("#lgErr").inner_text())

        pg6.fill("#lgName", "김민수")
        pg6.fill("#lgCode", "2222")
        pg6.click("#lgOpenBtn")
        pg6.wait_for_selector("#lgDupes", timeout=6000)
        pg6.wait_for_timeout(200)
        dup6 = [re.sub(r"\s+", " ", t).strip() for t in pg6.locator("#lgDupes .name-btn").all_inner_texts()]
        check("[실서버 모드] 동명이인 '김민수' → 후보 2명(3-2 · 4-1)만 표시", dup6 == ["3-2 김민수", "4-1 김민수"] and pg6.locator(".name-btn").count() == 2, dup6)
        pg6.locator('#lgDupes .name-btn:has-text("4-1 김민수")').click()
        pg6.wait_for_timeout(220)
        pg6.click("#lgOpenBtn")
        pg6.wait_for_selector(".fam-hd", timeout=8000)
        pg6.wait_for_timeout(200)
        check("[실서버 모드] '4-1 김민수' 선택 → 코드 2222로 로그인 성공",
              "김민수의 알림장" in pg6.locator(".fam-hd h1").inner_text() and pg6.evaluate("window.__diaryApp.fam.student.name") == "4-1 김민수",
              pg6.evaluate("window.__diaryApp.fam.student.name"))
        logout_family(pg6)
        pg6.wait_for_selector("#lgName", timeout=5000)
        pg6.fill("#lgName", "김하늘")
        pg6.fill("#lgCode", "3333")
        pg6.click("#lgOpenBtn")
        pg6.wait_for_selector(".fam-hd", timeout=8000)
        pg6.wait_for_timeout(200)
        check("[실서버 모드] 순수 이름 '김하늘' → 바로 로그인 성공",
              "김하늘의 알림장" in pg6.locator(".fam-hd h1").inner_text() and pg6.evaluate("window.__diaryApp.fam.student.name") == "김하늘")
        errs6 = [t for t in st6["console_err"] if not t.startswith("Failed to load resource")]
        check("[실서버 모드] JS 콘솔 에러 0 · pageerror 0 · 실패 응답 0",
              len(errs6) == 0 and len(st6["page_err"]) == 0 and len(st6["bad_resp"]) == 0,
              (errs6[:2], st6["page_err"][:2], st6["bad_resp"][:2]))
        c6.close()

        browser.close()

    httpd.shutdown()

    # ── 정적 확인: 옛 동물 이미지 참조 0 ──
    html_src = open(os.path.join(HERE, "index.html"), encoding="utf-8").read()
    animal_refs = [n for n in ("av_bear", "av_bunny", "av_chick", "av_cat", "av_puppy", "av_fox", "mascot_mini") if n in html_src]
    img_files = sorted(os.listdir(os.path.join(HERE, "images")))
    animal_files = [f for f in img_files if f.startswith("av_") or f == "mascot_mini.webp"]
    check("동물 이미지 참조 0건 (index.html·images 폴더)", not animal_refs and not animal_files, {"refs": animal_refs, "animal_files": animal_files, "files": img_files})
    check("새 이미지 존재: mascot_hero.webp (100KB 이하) · diary_icon.svg",
          os.path.exists(os.path.join(HERE, "images", "mascot_hero.webp"))
          and os.path.getsize(os.path.join(HERE, "images", "mascot_hero.webp")) <= 100 * 1024
          and os.path.exists(os.path.join(HERE, "images", "diary_icon.svg")),
          os.path.getsize(os.path.join(HERE, "images", "mascot_hero.webp")) if os.path.exists(os.path.join(HERE, "images", "mascot_hero.webp")) else 0)
    # ── 결과 요약 ─────────────────────────────────────────
    passed = sum(1 for _, ok in RESULTS if ok)
    failed = [n for n, ok in RESULTS if not ok]
    print("\n============================================================")
    print(f"RESULT: {passed}/{len(RESULTS)} passed" + (f" · FAILED {len(failed)}" if failed else " · ALL PASS ✅"))
    for n in failed:
        print("  ✗", n)
    print("============================================================")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
