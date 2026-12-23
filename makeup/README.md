# ☁️ 방학 보강 일정 메모패드 (`/makeup/`)

`downloads/방학_보강_일정_메모패드.html`(교사용 단독 HTML)을 웹으로 옮긴 버전입니다.
기존 메모패드 기능은 그대로 두고 **선생님 비밀번호 잠금 + Supabase 자동 저장**을 더했습니다.
말랑컴실(`/`, `/diary/`, `/padlet/`, `/timer/` 등)로 가는 버튼·링크는 하나도 없고, `makeup/` 폴더만 따로 동작합니다.

- 주소: https://hanysam7979-spec.github.io/ai-mallang-class/makeup/
- 파일: `index.html`(앱 하나로 자족 · setup.sql 원문 `#sqlText` 내장) · `setup.sql` · `verify.py`
- 처음 비밀번호: **1234** (열고 나서 `🔒 비밀번호 변경`으로 숫자 4~12자리로 변경)

## 처음 한 번만 — Supabase 준비

1. 상단 **`🟡 로컬 체험 모드`** 배지 클릭 → **[📋 setup.sql 전체 복사]**
2. **Supabase SQL Editor 열기** (`https://supabase.com/dashboard/project/sspmekdqtlzuezebnygc/sql/new`)
3. 붙여넣고 **Run** 한 번 (다시 실행해도 안전)
4. 메모패드 새로고침 → 배지가 **`🟢 서버 연결됨`** 으로 바뀜

SQL 실행 전에는 `makeup_ping` 이 404 라서 자동으로 **🟡 로컬 체험 모드**(이 브라우저 localStorage)로 동작합니다.

## Supabase 구조 (`setup.sql`)

| 종류 | 이름 | 내용 |
|---|---|---|
| 표 | `public.makeup_settings` | `id`('main') · `pin`(기본 '1234') · `updated_at` |
| 표 | `public.makeup_state` | `id`('main') · `data`(jsonb 메모패드 전체) · `updated_at` |
| 함수 | `makeup_ping()` | `{ok:true, version:1}` |
| 함수 | `makeup_load(p_pin)` | 비번 불일치 `{ok:false, error:'pin'}` / 일치 `{ok:true, data, updated_at}` |
| 함수 | `makeup_save(p_pin, p_data)` | 비번 확인 후 upsert → `{ok:true, updated_at}` |
| 함수 | `makeup_change_pin(p_old_pin, p_new_pin)` | 기존 비번 확인 + 새 비번 `^[0-9]{4,12}$` → `{ok:true}` |

- 표 2개는 **RLS 활성화 + 정책 없음 + anon/authenticated 권한 회수** → 직접 SELECT/INSERT/UPDATE/DELETE 불가.
- 모든 접근은 `SECURITY DEFINER` 함수 4개로만. 비교는 모두 `is distinct from` (`<>`·`!=` 없음).
- 기존 `padlet_*` · `diary_*` · `classroom_rosters` 표는 건드리지 않습니다.

## 앱 동작

- **잠금 화면**: 비번 입력 · `이 기기에서 로그인 유지`(localStorage / 해제 시 탭 sessionStorage) · 틀리면 흔들림+안내
- **도구 막대**: 서버 배지 · 저장 상태(`☁️ 저장됨 HH:MM` / `☁️ 저장 중…` / `⚠️ 저장 실패`) · `🔄 새로고침`(서버에서 다시 불러오기) · `🔒 비밀번호 변경` · `🔒 잠금`(저장 PIN 삭제)
- **자동 저장**: 모든 편집·형광펜 변경 → localStorage 220ms 임시 백업 + ~700ms 디바운스 후 `makeup_save`
- **JSON 복원(불러오기)**: 화면 갱신과 동시에 `makeup_save` **즉시** 저장 (집·학교 PC 이어 쓰기)
- **인쇄**: `@media print` 에서 잠금 화면·모달·상단 막대·배지·버튼 숨김 → 기존 A4 가로 출력과 동일
- 로그인 첫 성공 시 서버가 비어 있고 이 브라우저에 내용이 있으면 그 내용을 서버로 보냅니다. 서버에 내용이 있으면 서버가 우선입니다.

## 검증

```
python3 makeup/verify.py          # 로컬 검증 (정적 SQL + 로컬/서버 모의 + 3개 해상도 + 스크린샷 3장)
python3 makeup/verify.py --live   # 배포된 GitHub Pages 확인 (SQL 실행 전 🟡 로컬 체험 모드)
```

스크린샷: `downloads/방학보강_웹_잠금화면.png` · `downloads/방학보강_웹_메인.png` · `downloads/방학보강_웹_모바일.png`
