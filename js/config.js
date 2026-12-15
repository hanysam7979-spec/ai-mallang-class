/* ══════════════════════════════════════════════════════════════
   config.js — v3 세계 좌표 · 좌석 배치 · 기본 명단 · 저장소
   · 화면(논리) 1500×1000 — 캔버스에 직접 그리는 교실과 같은 비율
   · 좌석: 가로 4분단(2인용 책상 4개) × 세로 6행 = 42석
     (앞 5행은 한 줄에 8명, 맨 안쪽 6행은 2인용 책상 1개 = 41·42번)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = (window.CC = window.CC || {});

  /* ── 세계 좌표 (2026-12-15 2차 리뉴얼 · 4분단 × 6행 42석) ────
     · 화면(논리) 1500×1000 — 캔버스에 직접 그리는 모던 컴퓨터 교실
     · 앞쪽(위) 중앙에 대형 TV, 왼쪽 앞에 강의대(교사 PC) + 하니쌤,
       출입문은 오른쪽에만 있습니다.
     · 좌석은 가로 4분단(2인용 책상 4개) × 세로 6행 = 42석.
       1행(화면 맨 아래 · 우리 쪽)이 1~8번, 6행(교탁 앞)이 41~42번입니다.
     · 화면 맞춤이 contain(교실 전체가 잘리지 않고 다 보임)이라 강의대와
       하니쌤은 교실 앞쪽(왼편)에 그대로 둡니다. → CC.TEACHER / CC.PODIUM */
  CC.W = 1500;
  CC.H = 1000;
  CC.WALL_BOTTOM = 300;   // 교실 벽이 끝나고 바닥이 시작되는 높이
  CC.FLOOR_TOP = 300;
  CC.TV = { x: 604, y: 72, w: 292, h: 164 };        // 대형 TV 화면 안쪽
  CC.BOARD = CC.TV;                                  // (예전 이름 호환)
  CC.WINDOW = { x: 30, y: 46, w: 220, h: 128 };
  CC.BOARDBOARD = { x: 960, y: 78, w: 240, h: 146 }; // 오른쪽 게시판
  CC.DOORBOX = { x: 1300, y: 96, w: 168, h: 204 };   // 오른쪽 출입문
  CC.PODIUM = { x: 36, y: 318, w: 232, h: 92 };      // 강의대(교사 책상) — 교실 앞쪽 왼편
  CC.PODIUM_DY = 0;                                  // 강의대 그림을 아래로 내린 거리
  CC.DOOR = { x: 1384, y: 336 };
  CC.TEACHER = { x: 122, y: 388 };                   // 발높이 — 강의대 뒤 교실 앞쪽, 이름표가 창틀 아래로

  /* ── v3 픽셀 팔레트 ───────────────────────────────────── */
  CC.C = {
    ink: '#20162C',           /* 외곽선 진보라 */
    ink2: '#2A2140',
    navyBg: '#261E3E',        /* 화면 바탕 남보라 */
    navy: '#1B1533',
    navy2: '#332A52',
    cream: '#FAEAC6',
    paper: '#FFFAEC',
    gold: '#FFCE4A',
    goldD: '#CE8A18',
    brick: '#FCD296',
    wood: '#C68044',
    woodL: '#DCA066',
    desk: '#F2B270',
    green: '#6CC848',
    greenL: '#B0F27C',
    greenD: '#3A8A2A',
    case_: '#C6CCDC',
    caseD: '#969CB2',
    sky: '#2480CC',
    skyL: '#78CEFF',
    mint: '#6EE2B2',
    mintD: '#249478',
    coral: '#FF7A60',
    coralD: '#BE3C2E',
    lav: '#B098FF',
    lavD: '#6A50C8',
    skin: '#FFD2A6',
    skinD: '#DE9E70',
    gray: '#6B6280',
    dim: '#8A7D9E'
  };

  /* ── 좌석 — 가로 4분단(2인용 책상 4개) × 세로 6행 = 42석 ────
     · 실제 컴실처럼 분단마다 가로로 긴 책상 1개에 PC 2대씩 놓입니다.
         1분단 | 복도 | 2분단 | 복도 | 3분단 | 복도 | 4분단
     · 화면 맨 아래(우리 쪽)가 1~8번, 맨 안쪽(교탁 앞)이 41~42번
     · 맨 안쪽 6행은 2인용 책상 1개뿐이라 41·42번 두 자리만 있습니다.
     · 한 분단의 두 자리는 책상 가운데에서 ±CC.SEAT_DX 만큼 떨어집니다. */
  CC.DESK_HALF = 110;      /* 2인용 책상 상판의 절반 폭 (4분단이 들어가게 조금 슬림하게) */
  CC.SEAT_DX = 69;         /* 책상 가운데 → 두 자리까지 거리 */
  CC.DESK_GROUPS = [       /* 네 분단의 책상 가운데 x (복도 52px 확보, 왼쪽은 강의대 자리) */
    { cx: 430,  name: '1분단' },
    { cx: 702,  name: '2분단' },
    { cx: 974,  name: '3분단' },
    { cx: 1246, name: '4분단' }
  ];
  const DESKS4 = [430, 702, 974, 1246];
  const ROW_DEF = [
    { from: 41, y: 392, s: 0.86,  desks: [750] },          // 맨 안쪽(교탁 · TV 앞) — 41·42번 2석
    { from: 33, y: 492, s: 0.885, desks: DESKS4 },
    { from: 25, y: 592, s: 0.91,  desks: DESKS4 },
    { from: 17, y: 692, s: 0.935, desks: DESKS4 },
    { from: 9,  y: 792, s: 0.96,  desks: DESKS4 },
    { from: 1,  y: 892, s: 1.01,  desks: DESKS4 }          // 맨 앞(화면 아래 · 우리 쪽)
  ];
  CC.ROW_DEF = ROW_DEF;
  CC.SEATS = [];
  ROW_DEF.forEach((r, ri) => {
    let idx = 0;                         /* 한 줄 안에서 왼쪽부터 0,1,2… */
    r.desks.forEach((cx, di) => {
      for (let k = 0; k < 2; k++) {
        CC.SEATS.push({
          num: r.from + idx, row: ri, col: di * 2 + k, group: di, side: k,
          deskCx: cx,
          x: cx + (k === 0 ? -CC.SEAT_DX : CC.SEAT_DX),
          y: r.y, s: r.s
        });
        idx++;
      }
    });
  });
  /* ★ 필수 — 번호로 바로 찾을 수 있게 정렬 */
  CC.SEATS.sort((a, b) => a.num - b.num);
  CC.seat = (num) => {
    for (let i = 0; i < CC.SEATS.length; i++) if (CC.SEATS[i].num === num) return CC.SEATS[i];
    return null;
  };
  CC.ROW_Y = ROW_DEF.map(r => r.y);
  CC.MAX_SEAT = 42;

  /* ── 기본 명단: 10개 반 × 42명 (모든 반 같은 데모 이름, 7번 = 박성희) ── */
  CC.CLASS_NAMES = [
    '꾸러기', '컴박사A', '컴박사B', '컴스타', '토요박사',
    '자격A', '자격B', '자격C', '자격D', '토요자격'
  ];
  CC.DEMO_NAMES = [
    '김민준', '이서연', '박도윤', '최지우', '정하준', '강수아', '박성희', '임하은',
    '한예준', '오지호', '서지우', '신유준', '권민서', '황도현', '안서윤', '송지안',
    '전하린', '홍시우', '문하준', '조예린', '배서준', '백하윤', '남주원', '심서윤',
    '엄세준', '김소연', '노하연', '구본우', '진소민', '백서준', '정다은', '차지민',
    '고유찬', '김예은', '양도현', '홍지아',
    '윤가온', '장서우', '최하율', '류민재', '강다인', '윤시온'   /* 37~42번 */
  ];
  /* 데모에서 결석인 번호 (8명 → 출석 34명 / 전체 42명) */
  CC.DEMO_ABSENT = [4, 8, 13, 17, 22, 28, 32, 35];

  /* ── 예전 기본값 (자동 갱신 판별용) ────────────────────── */
  const LEGACY_TEACHER_NAME = '김하늘';
  const LEGACY_DEMO_NAMES = [
    '김민준', '이서연', '박도윤', '최지우', '정하준', '강수아', '박성희', '임하은',
    '한예준', '오지호', '서지우', '신유준', '권민서', '황도현', '안서윤', '송지안',
    '전하린', '홍시우', '문하준', '조예린', '배서준', '백하윤', '남주원', '심서윤',
    '엄세준', '김소연', '노하연', '구본우', '진소민', '백서준', '정다은', '차지민',
    '고유찬', '김예은', '양도현', '홍지아'
  ];
  CC.LEGACY_TEACHER_NAME = LEGACY_TEACHER_NAME;
  CC.LEGACY_DEMO_NAMES = LEGACY_DEMO_NAMES;

  /* 번호 1부터 이름이 그대로 이어지는 명단인지 */
  function sameList(students, names) {
    if (!Array.isArray(students) || students.length !== names.length) return false;
    return students.every((s, i) => s && s.num === i + 1 && s.name === names[i]);
  }

  CC.makeDefaultRoster = function () {
    const teacher = (CC.defaultSettings && CC.defaultSettings().teacherName) || '하니쌤';
    const classes = {};
    CC.CLASS_NAMES.forEach(name => {
      classes[name] = {
        teacher,
        students: CC.DEMO_NAMES.map((n, i) => ({ num: i + 1, name: n }))
      };
    });
    return { version: 3, activeClass: CC.CLASS_NAMES[0], classes };
  };

  /* 예전 기본값(‘파이썬1반’ 한 반만 들어 있는 데모 명단)인지 판별 */
  CC.isLegacyDefaultRoster = function (r) {
    if (!r || !r.classes) return false;
    const keys = Object.keys(r.classes);
    if (keys.length !== 1 || keys[0] !== '파이썬1반') return false;
    const cls = r.classes['파이썬1반'];
    if (!cls) return false;
    return sameList(cls.students, LEGACY_DEMO_NAMES) || sameList(cls.students, CC.DEMO_NAMES);
  };

  /* 저장된 명단에 빠진 반(새로 추가한 자격A~D · 토요자격 등)을 기본 데모 명단으로 채웁니다.
     이미 있는 반의 명단은 절대 건드리지 않습니다. */
  CC.ensureClasses = function (r) {
    if (!r || !r.classes || typeof r.classes !== 'object') return false;
    const teacher = (CC.settings && CC.settings.teacherName) || '하니쌤';
    let added = false;
    CC.CLASS_NAMES.forEach(name => {
      if (r.classes[name]) return;
      r.classes[name] = {
        teacher,
        students: CC.DEMO_NAMES.map((n, i) => ({ num: i + 1, name: n }))
      };
      added = true;
    });
    return added;
  };

  /* 예전 기본 명단(5개 반 × 36명 데모 이름, 선생님 ‘김하늘’)이 그대로 남아 있는지
     → 새 기본 명단(10개 반 × 42명, ‘하니쌤’)으로 자동 갱신하기 위한 판별.
     반 이름·이름·선생님 이름 중 하나라도 손댔으면 사용자 명단으로 보고 건드리지 않습니다. */
  CC.isLegacyDemoRoster = function (r) {
    if (!r || !r.classes) return false;
    const keys = Object.keys(r.classes);
    if (!keys.length) return false;
    return keys.every(id => {
      if (CC.CLASS_NAMES.indexOf(id) < 0) return false;   /* 사용자가 만든 반이 있으면 제외 */
      const cls = r.classes[id];
      if (!cls || !sameList(cls.students, LEGACY_DEMO_NAMES)) return false;
      if (cls.teacher && cls.teacher !== LEGACY_TEACHER_NAME) return false;
      return true;
    });
  };

  /* 데모 명단을 그대로 쓰는 반인지 (가상 결석생 연출 여부 판단) */
  CC.isDemoClass = function (classId) {
    const cls = CC.roster && CC.roster.classes && CC.roster.classes[classId];
    if (!cls) return false;
    return sameList(cls.students, CC.DEMO_NAMES);
  };

  /* ── 저장소 ────────────────────────────────────────────── */
  const K = {
    settings: 'cc.settings.v3',
    roster: 'cc.roster.v3',
    avatar: 'cc.avatar.v3',
    best: 'cc.best.v3',
    last: 'cc.last.v3',
    supabase: 'cc.supabase.v3',
    session: 'cc.session.v1',            /* 로그인 세션 (이 탭) */
    handoff: 'cc.session.handoff.v1'     /* 새 탭으로 열었을 때 쓰는 짧은 사본 */
  };
  CC.KEYS = K;

  CC.store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); return true; }
      catch (e) { return false; }
    },
    del(key) { try { localStorage.removeItem(key); } catch (e) {} }
  };

  /* ══════════════════════════════════════════════════════════
     ── 로그인 세션 (2026-12-04) ─────────────────────────────
     교실(index.html) ↔ 틈새 놀이터(playground.html) ↔ AI 그림 선생님
     처럼 같은 사이트 안에서 페이지를 옮겨 다녀도 입장이 풀리지 않도록,
     누가 들어와 있는지를 아래 두 곳에 남깁니다.

       · sessionStorage['cc.session.v1']  — 이 탭이 열려 있는 동안 유지.
         같은 탭에서 다른 페이지로 갔다가 돌아오면 그대로 복원됩니다.
       · localStorage['cc.session.handoff.v1'] — 같은 사이트를 새 탭/새 창으로
         열었을 때를 위한 사본. 5분 안에 한 번만 쓰이고, 쓰는 즉시 지웁니다.

     · 세션은 '그날' 것만 유효합니다 (날짜가 바뀌면 다음 날 아침에는
       다시 입장 화면부터 시작 — 어제 앉아 있던 학생으로 자동 입장하지 않음).
     · [✕ 교실 나가기] 를 눌렀을 때만 지웁니다. → CC.session.clear()
     ══════════════════════════════════════════════════════════ */
  CC.HANDOFF_TTL = 5 * 60 * 1000;   /* 새 탭용 사본은 5분 */

  function dayKey(d) {
    const t = d || new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  function readJSON(store, key) {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeJSON(store, key, val) {
    try { store.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }

  CC.session = {
    /* me = { teacher, name, num, classId } */
    save(me, opt) {
      if (!me) return null;
      const ses = {
        v: 1,
        teacher: !!me.teacher,
        name: String(me.name || '').trim().slice(0, 12),
        num: parseInt(me.num, 10) || 0,
        classId: String(me.classId || (CC.roster && CC.roster.activeClass) || ''),
        day: dayKey(),
        at: Date.now()
      };
      if (!ses.classId || !ses.name) return null;
      writeJSON(window.sessionStorage, K.session, ses);
      if (!opt || !opt.noHandoff) writeJSON(window.localStorage, K.handoff, ses);
      return ses;
    },

    /* 지금 세션 (sessionStorage 먼저, 없으면 새 탭용 사본) */
    read(opt) {
      const keep = !!(opt && opt.keep);
      let ses = readJSON(window.sessionStorage, K.session);
      let src = 'tab';
      if (!ses) {
        const copy = readJSON(window.localStorage, K.handoff);
        if (copy && copy.day === dayKey() && Date.now() - (copy.at || 0) <= CC.HANDOFF_TTL) {
          ses = copy; src = 'handoff';
          writeJSON(window.sessionStorage, K.session, ses);   /* 이 탭의 세션으로 승격 */
        }
      }
      /* 새 탭용 사본은 한 번만 — 읽었으면 지웁니다 (다음 학생이 자동 입장하지 않도록) */
      if (!keep) { try { window.localStorage.removeItem(K.handoff); } catch (e) {} }
      if (!ses || !ses.classId || !ses.name) return null;
      if (ses.day !== dayKey()) {          /* 어제 세션은 쓰지 않음 */
        this.clear();
        return null;
      }
      ses.src = src;
      return ses;
    },

    /* 반 이동처럼 세션 일부만 바뀔 때 (새 탭용 사본은 건드리지 않음) */
    patch(fields) {
      const ses = readJSON(window.sessionStorage, K.session);
      if (!ses) return null;
      Object.assign(ses, fields || {}, { at: Date.now() });
      writeJSON(window.sessionStorage, K.session, ses);
      return ses;
    },

    clear() {
      try { window.sessionStorage.removeItem(K.session); } catch (e) {}
      try { window.localStorage.removeItem(K.handoff); } catch (e) {}
    }
  };

  /* ══════════════════════════════════════════════════════════
     ★ 기본 설정 — 여기만 고치면 전체 기본값이 바뀝니다.
       · teacherName / teacherPw : 선생님 이름 · 교사 입장 비밀번호
       · supabaseUrl / supabaseKey : Supabase 프로젝트 URL 과 anon public key
         (예: 'https://abcdefgh.supabase.co' / 'eyJhbGciOiJIUzI1NiIs...')
         비워 두면 '로컬 데모 모드'로 동작하고, 값을 채우면 자동으로
         Supabase Realtime 실시간 동기화 모드로 접속합니다.
         앱 안의 [교사 설정] 창에서 넣어도 되고(브라우저에 저장),
         주소 뒤에 ?sbUrl=...&sbKey=... 를 붙여 넘겨도 됩니다.
     ══════════════════════════════════════════════════════════ */
  CC.defaultSettings = function () {
    return {
      teacherName: '하니쌤',             /* ← 선생님 이름 기본값 */
      teacherPw: '1234',                 /* ← 교사 비밀번호 기본값 */
      supabaseUrl: 'https://sspmekdqtlzuezebnygc.supabase.co',  /* ← SUPABASE_URL */
      supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzcG1la2RxdGx6dWV6ZWJueWdjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxMTYyMjcsImV4cCI6MjExMDY5MjIyN30.SQQbR3n7-W2GDAt11eW54SmYzbDVyEkHzWB24xerezg',  /* ← SUPABASE_ANON_KEY */
      sound: true,
      notice: ''
    };
  };
  /* 저장된 설정이 예전 기본값(‘김하늘’)을 그대로 물고 있으면 새 기본값(‘하니쌤’)으로
     옮깁니다. 사용자가 직접 다른 이름으로 바꿔 둔 설정은 그대로 둡니다. */
  (function migrateSettings() {
    const saved = CC.store.get(K.settings, null);
    if (!saved || typeof saved !== 'object') return;
    if (saved.teacherName === LEGACY_TEACHER_NAME) {
      saved.teacherName = CC.defaultSettings().teacherName;
      CC.store.set(K.settings, saved);
    }
  })();
  CC.settings = Object.assign(CC.defaultSettings(), CC.store.get(K.settings, {}));
  CC.saveSettings = function (patch) {
    Object.assign(CC.settings, patch || {});
    CC.store.set(K.settings, CC.settings);
  };
  /* ?sbUrl=...&sbKey=... 로 접속하면 그 값을 설정에 반영하고 주소창에서는 지웁니다.
     (한 번 반영되면 localStorage 에 남아 다음 접속부터도 그대로 쓰입니다) */
  (function applyQuerySupabase() {
    try {
      if (!window.location || !window.URLSearchParams) return;
      const qs = new URLSearchParams(window.location.search);
      const url = (qs.get('sbUrl') || qs.get('sburl') || '').trim();
      const key = (qs.get('sbKey') || qs.get('sbkey') || '').trim();
      if (!url && !key) return;
      const patch = {};
      if (url) patch.supabaseUrl = url;
      if (key) patch.supabaseKey = key;
      CC.saveSettings(patch);
      qs.delete('sbUrl'); qs.delete('sburl'); qs.delete('sbKey'); qs.delete('sbkey');
      const q = qs.toString();
      if (window.history && history.replaceState) {
        history.replaceState(null, '', window.location.pathname + (q ? '?' + q : '') + (window.location.hash || ''));
      }
    } catch (e) { /* 무시: 설정은 이미 저장된 값으로 동작 */ }
  })();

  CC.roster = CC.store.get(K.roster, null) || CC.makeDefaultRoster();
  if (!CC.roster || !CC.roster.classes || !Object.keys(CC.roster.classes).length) {
    CC.roster = CC.makeDefaultRoster();
    CC.store.set(K.roster, CC.roster);
  } else if (CC.isLegacyDefaultRoster(CC.roster) || CC.isLegacyDemoRoster(CC.roster)) {
    /* 예전 기본 명단(‘파이썬1반’ 한 반 / 5개 반 × 36명)이 저장돼 있으면
       새 기본 명단(10개 반 × 42명 · 하니쌤)으로 갱신. 보던 반은 그대로 이어 갑니다. */
    const watching = CC.roster.classes && CC.roster.activeClass;
    CC.roster = CC.makeDefaultRoster();
    if (watching && CC.roster.classes[watching]) CC.roster.activeClass = watching;
    CC.store.set(K.roster, CC.roster);
  } else if (CC.ensureClasses(CC.roster)) {
    /* 기존 5개 반 명단은 그대로 두고, 새로 추가한 5개 반만 채워 넣습니다. */
    CC.store.set(K.roster, CC.roster);
  }
  CC.saveRoster = function (r) {
    if (r) CC.roster = r;
    CC.store.set(K.roster, CC.roster);
  };

  /* ══════════════════════════════════════════════════════════
     ★ 명단 서버 저장 (Supabase · classroom_rosters 표)
       · 선생님이 올린 명단을 한 줄(id='main')에 저장해,
         새로 접속한 학생 PC도 같은 명단을 불러오게 합니다.
       · anon key 로 SELECT / INSERT / UPDATE(upsert) 만 사용합니다.
     ══════════════════════════════════════════════════════════ */
  CC.ROSTER_TABLE = 'classroom_rosters';
  CC.ROSTER_ROW_ID = 'main';

  /* 어떤 모양으로 저장돼 있어도 앱이 쓸 수 있는 명단으로 정리 */
  CC.normalizeRoster = function (raw) {
    if (!raw || typeof raw !== 'object' || !raw.classes || typeof raw.classes !== 'object') return null;
    const teacher = (CC.settings && CC.settings.teacherName) || '선생님';
    const classes = {};
    Object.keys(raw.classes).forEach(cid => {
      const cls = raw.classes[cid];
      if (!cls || !Array.isArray(cls.students) || !cid) return;
      const seen = new Set();
      const students = [];
      cls.students.forEach(s => {
        if (!s || s.name == null) return;
        const name = String(s.name).trim().slice(0, 12);
        if (!name) return;
        const num = parseInt(s.num, 10);
        if (!num || num < 1 || num > 999 || seen.has(num)) return;
        seen.add(num);
        students.push({ num, name });
      });
      if (!students.length) return;
      students.sort((a, b) => a.num - b.num);
      classes[String(cid).trim()] = { teacher: cls.teacher || teacher, students };
    });
    const ids = Object.keys(classes);
    if (!ids.length) return null;
    const active = (raw.activeClass && classes[raw.activeClass]) ? raw.activeClass : ids[0];
    return { version: 3, activeClass: active, classes };
  };

  CC.rosterDB = (function () {
    let client = null, sig = '';

    function configured() {
      const S = CC.settings || {};
      return !!(S.supabaseUrl && S.supabaseKey && window.supabase && /^https?:\/\//.test(S.supabaseUrl));
    }
    function getClient() {
      if (!configured()) return null;
      const S = CC.settings;
      const next = S.supabaseUrl + '|' + S.supabaseKey;
      if (!client || sig !== next) {
        try {
          client = window.supabase.createClient(S.supabaseUrl, S.supabaseKey, {
            auth: { persistSession: false, autoRefreshToken: false }
          });
          sig = next;
        } catch (e) { client = null; sig = ''; return null; }
      }
      return client;
    }

    /* 서버가 응답하지 않을 때 화면이 멈추지 않도록 시간 제한 */
    function limit(p, ms) {
      return Promise.race([
        Promise.resolve(p).catch(e => ({ error: { message: String((e && e.message) || e), code: 'exception' } })),
        new Promise(resolve => setTimeout(() => resolve({ __timeout: true }), ms))
      ]);
    }

    async function load() {
      const c = getClient();
      if (!c) return { ok: false, code: 'off' };
      const r = await limit(
        c.from(CC.ROSTER_TABLE).select('data, updated_at').eq('id', CC.ROSTER_ROW_ID).maybeSingle(),
        8000
      );
      if (r && r.__timeout) return { ok: false, code: 'timeout' };
      if (r && r.error) return { ok: false, code: r.error.code || 'error', message: r.error.message };
      if (!r || !r.data || !r.data.data) return { ok: true, roster: null };
      return { ok: true, roster: CC.normalizeRoster(r.data.data), updatedAt: r.data.updated_at };
    }

    async function save(roster) {
      const c = getClient();
      if (!c) return { ok: false, code: 'off' };
      const norm = CC.normalizeRoster(roster || CC.roster);
      if (!norm) return { ok: false, code: 'empty' };
      const r = await limit(
        c.from(CC.ROSTER_TABLE)
          .upsert({ id: CC.ROSTER_ROW_ID, data: norm, updated_at: new Date().toISOString() }, { onConflict: 'id' })
          .select('updated_at'),
        10000
      );
      if (r && r.__timeout) return { ok: false, code: 'timeout' };
      if (r && r.error) return { ok: false, code: r.error.code || 'error', message: r.error.message };
      const row = Array.isArray(r && r.data) ? r.data[0] : (r && r.data);
      return { ok: true, updatedAt: row && row.updated_at };
    }

    /* 화면에 보여 줄 한국어 설명 */
    function message(res) {
      const code = res && res.code;
      if (code === 'off') return 'Supabase 연결 정보가 없어요';
      if (code === 'timeout') return '서버 응답이 늦어요 (시간 초과)';
      if (code === 'empty') return '명단 내용이 비어 있어요';
      if (code === 'PGRST205' || code === '42P01') return '명단 저장 표가 아직 없어요';
      if (code === '42501' || code === 'PGRST301') return '저장 권한이 없어요 (RLS 정책 확인)';
      if (code === 'exception') return '네트워크 오류';
      return (res && res.message) || '알 수 없는 오류';
    }

    return { configured, load, save, message };
  })();

  /* 아바타 = 스프라이트 1~8번 (+ 이름표 색) */
  CC.myAvatar = CC.store.get(K.avatar, null) || { sp: 3 };
  CC.saveAvatar = function (v) {
    CC.myAvatar = Object.assign({}, v);
    CC.store.set(K.avatar, CC.myAvatar);
  };

  CC.best = Object.assign({
    cpm: 0, mole: 0, drag: 0, draw: 0, star: 0, rich: 0,
    race: 0, coding: 0, maze: 1, earth: 0
  }, CC.store.get(K.best, {}));
  CC.saveBest = function (patch) {
    Object.assign(CC.best, patch || {});
    CC.store.set(K.best, CC.best);
  };

  /* ── 도우미 ────────────────────────────────────────────── */
  CC.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  CC.lerp = (a, b, t) => a + (b - a) * t;
  CC.rand = (a, b) => a + Math.random() * (b - a);
  CC.randInt = (a, b) => Math.floor(CC.rand(a, b + 1));
  CC.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  CC.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  CC.uid = function () {
    return 'p_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  };
  CC.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  };
  CC.now = () => (window.performance && performance.now ? performance.now() : Date.now());
  CC.pad2 = (n) => String(n).padStart(2, '0');

  /* 이름 → 번호 */
  CC.findNum = function (classId, name) {
    const cls = CC.roster.classes[classId] || CC.roster.classes[CC.roster.activeClass];
    if (!cls || !Array.isArray(cls.students)) return 0;
    const target = String(name).replace(/\s+/g, '');
    const hit = cls.students.find(s => String(s.name).replace(/\s+/g, '') === target);
    return hit ? hit.num : 0;
  };
  CC.classStudent = function (classId, num) {
    const cls = CC.roster.classes[classId];
    if (!cls) return null;
    return cls.students.find(s => s.num === num) || null;
  };
  CC.className = function (num) {
    for (const cid in CC.roster.classes) {
      const hit = CC.roster.classes[cid].students.find(s => s.num === num);
      if (hit) return hit.name;
    }
    return '';
  };
  CC.classList = function (classId) {
    const cls = CC.roster.classes[classId];
    if (!cls || !Array.isArray(cls.students)) return [];
    return cls.students.slice().sort((a, b) => a.num - b.num);
  };
  /* 그 반의 실제 수강인원 (전광판의 전체 T) */
  CC.classTotal = function (classId) {
    const list = CC.classList(classId == null ? CC.roster.activeClass : classId);
    return list.length;
  };

  /* 화면 크기에 맞춘 변환 — contain
     · 어떤 창 비율에서도 교실 전체(맨 위 대형 TV·벽부터 맨 아래 1~8번 책상까지)가
       단 1px도 잘리지 않게 '안쪽에 꼭 맞춰' 줄입니다. (예전 cover 방식은
       위쪽을 잘라내 TV 윗면·시계·창문·하니쌤 얼굴이 화면 밖으로 나갔습니다.)
     · 남는 여백(좌우 또는 위아래)은 app.js 가 교실과 어울리는 밝은 톤으로 칠합니다. */
  CC.fit = function (cw, ch) {
    const s = Math.min(cw / CC.W, ch / CC.H);
    const ox = (cw - CC.W * s) / 2;
    const oy = (ch - CC.H * s) / 2;
    return { s, ox, oy };
  };
})();
