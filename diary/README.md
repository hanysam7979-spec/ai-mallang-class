# 📒 하니쌤 교실 알림장 (`/diary/`)

하니쌤 컴퓨터 교실 학부모님용 **1:1 교실 알림장** (키즈노트 느낌) 웹앱입니다.
회원가입 없이 **반 → 이름 → 개인 입장 코드(4~6자리)** 로 들어가고, 아이마다 자기 알림장만 보입니다.
말랑컴실(`/`) 및 다른 도구와는 완전히 분리된 독립 페이지이며, 로고를 누르면 `/diary/` 처음으로 돌아갑니다.

- **라이브 주소**: https://hanysam7979-spec.github.io/ai-mallang-class/diary/
- **파일**: `index.html` (앱 전체 · 단일 파일), `setup.sql` (Supabase 1회 준비), `verify.py` (Playwright 검증)

## 누가 무엇을 하나요

| 구분 | 할 수 있는 일 |
|---|---|
| 🧒 학생 (학생 모드) | 수업 작품 **글 · 사진(최대 4장) · 영상(1개, 15MB 이하)** 올리기. 올린 글은 `⏳ 선생님 확인 대기` |
| 👨‍👩‍👧 학부모 (학부모 모드) | 선생님이 **승인한** 알림장 보기, **`확인했어요`** 버튼(취소 가능), **글 답장**(사진·영상 첨부 없음) |
| 👩‍🏫 선생님 (비밀번호 기본 `1234`) | 반·학생 명단 관리, 입장 코드 관리(인쇄·CSV), 알림장 쓰기(글+사진+영상, 반 전체 가능), **학생 글 승인/삭제(반려)**, 저장 공간 관리, SQL 복사 |

### ⏳ 학생 글 승인 흐름
- **선생님이 쓰는 알림장** → `status = 'approved'` (올리자마자 부모님께 공개)
- **학생이 올리는 글·사진·영상** → `status = 'pending'` (서버/로컬 모두 강제 · 선생님이 바꿀 수 없음)
  - 학부모 화면에는 **`approved` 글만** 내려오고 보입니다 (`diary_login(p_role='parent')`).
  - 학생 화면에는 대기 글도 보이며 `⏳ 선생님 확인 대기` · `선생님 확인 후 부모님께 보여요!` 안내가 붙습니다.
  - 선생님 화면: 학생 목록의 `⏳ 대기 N` 뱃지, pending 카드 위의 `✅ 부모님께 공개(승인)` · `🗑 삭제(반려)` 버튼, `⏳ 승인 대기 모아보기` 필터(반별, 모두 승인 포함).
  - 승인 전에는 학부모 `확인했어요`·답장이 불가능합니다(서버에서도 거부).

## 로컬 체험 모드 ↔ 서버 연결

- Supabase SQL을 실행하기 전에는 자동으로 **브라우저 로컬(IndexedDB) 체험 모드**로 열립니다.
  - 상단 배지: `로컬 체험 모드 · 서버 연결 설정 필요`
  - 체험용 샘플: `테스트반` · `김하늘 1234` · `박민수 5678` · 샘플 알림장 1건 (로컬 모드에만 존재)
- `setup.sql`을 한 번 실행하면 새로고침할 때 상단 배지가 **`🟢 서버 연결됨`** 으로 바뀌고 모든 기기가 같은 알림장을 함께 씁니다.

### Supabase 준비 (1회)
1. 선생님으로 로그인 → `⚙️ 교사 설정` → `🔌 서버 연결 · SQL` (또는 상단 배지 클릭)
2. **`📋 setup.sql 전체 복사`** 버튼 클릭
3. Supabase(`sspmekdqtlzuezebnygc.supabase.co`) → **SQL Editor** → **New query** → 붙여넣기 → **Run**
4. 페이지 새로고침 → `🟢 서버 연결됨`

`setup.sql`이 만드는 것 (기존 `padlet_*` · `classroom_rosters` 표는 건드리지 않음):
- 표: `diary_classes` · `diary_students` · `diary_posts` · `diary_replies` · `diary_settings`
- Storage 버킷: `diary-media` (공개 읽기 · anon 업로드/삭제 정책 포함)
- 보안: 표 5개는 **RLS + anon 권한 회수** → anon은 표를 직접 읽지도 쓰지도 못하고,
  `SECURITY DEFINER` RPC 함수(입장 코드/선생님 비밀번호 확인)로만 데이터를 주고받습니다.
  - 공개 함수: `diary_ping`, `diary_public_classes`, `diary_public_students` (반 이름·학생 이름만)
  - 학생·학부모: `diary_login`(학부모는 approved만 / 학생은 pending 포함), `diary_student_add_post`(강제 pending), `diary_mark_seen`, `diary_add_reply`
  - 선생님: `diary_teacher_login`, `diary_teacher_data`, `diary_teacher_upsert_classes`, `diary_teacher_delete_class`, `diary_teacher_upsert_students`, `diary_teacher_delete_student`, `diary_teacher_add_posts`(approved), `diary_teacher_add_reply`, `diary_teacher_delete_posts`, `diary_teacher_delete_reply`, `diary_teacher_set_post_status`, `diary_teacher_set_post_media`, `diary_teacher_mark_read`, `diary_teacher_set_password`
- 선생님 비밀번호는 `pgcrypto` 해시(`crypt`/`gen_salt('bf')`)로 저장, 기본값 `1234` (교사 설정에서 변경)

## 첨부 보호
- 사진: 브라우저에서 **최대 폭 1280px · WebP(실패 시 JPEG) 자동 압축** 후 Storage에 업로드
- 영상: **1개당 15MB 제한** (초과 시 안내 메시지), 1개만 첨부, `playsinline controls` 로 인라인 재생
- 저장 공간: 교사 설정에서 총 첨부 용량(1GB 기준 진행 바)을 보고, **기간·반·대상(게시물 전체 / 영상만)** 으로 오래된 항목을 **2중 확인** 후 일괄 정리

## 검증

```bash
python3 diary/verify.py
```
로컬 정적 서버(`127.0.0.1:8841`)로 띄워 로컬 체험 모드 전체 흐름을 검증합니다 —
잘못된 코드 거부, 다른 아이 비노출, 학부모 `확인했어요`·답장(첨부 UI 없음), 학생 사진 압축·영상 15MB 제한·업로드,
**학생 업로드 → pending → 학부모 비노출 → 선생님 승인 → 학부모 노출**, 선생님 알림장(글+사진+영상)·반 전체·답장·삭제,
반/학생 일괄 등록·코드 관리(인쇄·CSV)·저장 공간 일괄 삭제·SQL 복사·비밀번호 변경,
1920×900 / 1280×720 / 390×844 가로 넘침 0 · 콘솔/페이지 에러 · 깨진 이미지 0 · 말랑컴실 링크 0,
그리고 `/workspace/downloads/` 스크린샷 3장 저장.
