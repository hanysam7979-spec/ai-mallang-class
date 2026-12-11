/* ══════════════════════════════════════════════════════════════
   games/race.js — 실시간 타자 대결 「산성비 단어」
   · 선생님이 [시작하기]만 누르면 3·2·1 카운트다운 후 바로 시작
   · 위에서 아래로 떨어지는 낱말을 입력창에 쳐서 터뜨려요
   · 맞힌 낱말 수로 실시간 순위 — 가장 많이 맞힌 친구가 1등!
   · Supabase Realtime broadcast 로 순위 공유, 로컬(탭/데모)에서도 동작
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  CC.games = CC.games || {};

  /* 낱말 사전 — 짧고 재미있는 낱말 + 컴퓨터·수업 낱말 */
  const WORDS_1 = [
    '나무', '사과', '구름', '하늘', '바다', '토끼', '연필', '가방', '우유', '웃음', '노래', '그림',
    '친구', '학교', '교실', '책상', '의자', '창문', '꽃잎', '딸기', '수박', '김치', '만두', '국수',
    '라면', '피자', '치킨', '바나나', '고양이', '강아지', '다람쥐', '자전거', '호랑이', '거북이',
    '무지개', '햄버거', '아이스크림', '축구공', '비행기', '고구마'
  ];
  const WORDS_2 = [
    '타자대결', '즐거운날', '운동장', '도서관', '알림장', '숙제하기', '손을들기', '함께놀기',
    '노래부르기', '그림그리기', '줄넘기', '발표하기', '친구사랑', '웃음꽃', '행복한시간',
    '신나는하루', '박수치기', '정리정돈', '우리반최고', '키보드', '마우스', '모니터',
    '프린터', '인공지능', '인터넷', '스마트폰', '이어폰', '저장하기', '검색하기',
    '소프트웨어', '하드웨어', '데이터', '알고리즘', '컴퓨터', '블록코딩', '타자연습'
  ];
  const DUR = 90000;          /* 한 판 90초 */
  const COUNTDOWN_MS = 3200;  /* 3 · 2 · 1 */

  const R = (CC.race = {
    mode: 'idle',             /* idle | countdown | running | done */
    roundId: '',
    startAt: 0,
    dur: DUR,
    words: [],
    players: new Map(),
    myClears: 0,
    myScore: 0,
    misses: 0,
    level: 1,
    host: false,
    root: null
  });

  let loopRaf = 0;
  let lastT = 0;
  let spawnAt = 0;
  let countTimer = 0;
  let stateTimer = 0;
  let endTimer = 0;
  let botTimer = 0;
  let botTimers = [];
  let sendAt = 0, pendingScore = null;
  let bindDone = null;
  let composing = false, pendingClear = false, pendingSubmit = false;
  /* 카운트다운은 '내 PC 시계'만으로 셉니다 (다른 PC 시계와 비교하지 않음) */
  let cdEndAt = 0, countTickTimer = 0, cdWatch = 0;

  /* ── 작은 도우미 ───────────────────────────────────────── */
  function $id(id) { return document.getElementById(id); }
  function fmtSec(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
  }
  function teacherPresent() {
    return CC.rt.peersList().some(p => p && p.teacher && p.present !== false);
  }
  function isHostAllowed() {
    if (CC.me && CC.me.teacher) return true;
    if (CC.rt.mode() !== 'supabase') return true;   /* 로컬 데모·단독 테스트 */
    /* 선생님 PC가 접속해 있으면 학생은 기다리고, 아무도 없으면 혼자서도 연습 */
    return !teacherPresent();
  }
  function myName() { return (CC.me && CC.me.name) || '나'; }
  function myNum() { return (CC.me && CC.me.num) || 0; }

  /* ── 순위 ─────────────────────────────────────────────── */
  R.ranks = function () {
    const arr = Array.from(R.players.values()).filter(p => p && p.clears > 0 || (p && p.me));
    arr.sort((a, b) => b.clears - a.clears || b.score - a.score || a.name.localeCompare(b.name));
    return arr;
  };
  R.myRank = function () {
    const list = R.ranks();
    const i = list.findIndex(p => p.me);
    return i < 0 ? 0 : i + 1;
  };

  function ensureMe() {
    const id = CC.rt.id();
    let p = R.players.get(id);
    if (!p) {
      p = { id, name: myName(), num: myNum(), clears: 0, score: 0, me: true };
      R.players.set(id, p);
    }
    return p;
  }

  /* ── 실시간 전송 ──────────────────────────────────────── */
  function send(payload) {
    CC.rt.send('race', payload);
  }

  function queueScore() {
    const me = ensureMe();
    pendingScore = {
      kind: 'score', id: me.id, name: me.name, num: me.num,
      clears: me.clears, score: me.score, roundId: R.roundId
    };
    const now = Date.now();
    if (now - sendAt > 400) {
      sendAt = now;
      send(pendingScore);
      pendingScore = null;
    } else if (!R._flushTimer) {
      R._flushTimer = setTimeout(() => {
        R._flushTimer = 0;
        if (pendingScore) { send(pendingScore); pendingScore = null; sendAt = Date.now(); }
      }, 420);
    }
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  /* 남은 시간은 보낸 쪽(선생님 PC)이 계산한 remain(ms)을 그대로 씁니다.
     PC마다 시계가 몇 분씩 어긋나도 카운트다운이 멈추거나 건너뛰지 않게 하려는 것. */
  function remainFrom(p, durMs) {
    const total = COUNTDOWN_MS + durMs;
    if (p && typeof p.remain === 'number' && isFinite(p.remain)) {
      return CC.clamp(p.remain, 0, total);
    }
    if (p && p.at) {
      /* 예전 방식(시작 시각 at)만 온 경우 — 시계 차이는 믿지 않고
         카운트다운은 최대 3.2초까지만 기다립니다 */
      const cdLeft = (p.at + COUNTDOWN_MS) - Date.now();
      return CC.clamp(cdLeft, 0, COUNTDOWN_MS) + durMs;
    }
    return total;
  }

  /* 지금 이 판이 끝나기까지 남은 시간 (카운트다운 포함) */
  function roundRemain() {
    if (R.mode === 'countdown') return Math.max(0, cdEndAt - Date.now()) + R.dur;
    if (R.mode === 'running') return Math.max(0, R.startAt + R.dur - Date.now());
    return 0;
  }

  R.start = function (payload) {
    const p = payload || {};
    const roundId = p.roundId || ('r' + Date.now().toString(36));
    const durMs = Math.max(5000, p.dur || DUR);
    R.roundId = roundId;
    R.dur = durMs;
    R.mode = 'countdown';
    R.host = !!p.host;
    R.words = [];
    R.players = new Map();
    R.myClears = 0; R.myScore = 0; R.misses = 0; R.level = 1;
    clearBots();
    ensureMe();
    if (R.host && CC.rt.mode() === 'local') spawnBots();
    R.paint();
    R.paintWords();

    /* 카운트다운 → 시작 */
    clearTimeout(endTimer);
    clearInterval(cdWatch); cdWatch = 0;
    const remain = remainFrom(p, durMs);          /* 카운트다운 + 본게임 전체 남은 시간 */
    const cdLeft = Math.max(0, remain - durMs);   /* 아직 카운트다운 중이면 > 0 */
    if (cdLeft <= 0) {
      /* 이미 시작된 판 (늦게 들어온 친구) — 남은 시간만큼만 달립니다 */
      beginRun(Math.min(durMs, remain));
    } else {
      armCountdown(Math.min(COUNTDOWN_MS, cdLeft));
    }
    /* 호스트는 늦게 들어온 친구에게 지금 상태를 알려 줍니다 */
    if (R.host) {
      clearInterval(stateTimer);
      stateTimer = setInterval(() => {
        if (R.mode !== 'running' && R.mode !== 'countdown') return;
        send({ kind: 'state', roundId: R.roundId, remain: roundRemain(), dur: R.dur, host: true });
      }, 2000);
    }
  };

  /* 카운트다운 무장 — 타이머가 밀려도 감시 타이머가 확실히 시작시킵니다 */
  function armCountdown(wait) {
    clearTimeout(countTimer);
    clearTimeout(countTickTimer);
    cdEndAt = Date.now() + Math.max(0, wait);
    countdownTick();
    if (R.mode !== 'countdown') return;
    const left = Math.max(0, cdEndAt - Date.now());
    if (left <= 0) { beginRun(); return; }
    countTimer = setTimeout(() => beginRun(), left);
    clearInterval(cdWatch);
    cdWatch = setInterval(() => {
      if (R.mode !== 'countdown') { clearInterval(cdWatch); cdWatch = 0; return; }
      if (Date.now() >= cdEndAt + 120) beginRun();
    }, 250);
  }

  function countdownTick() {
    const el = $id('rc-count');
    const left = Math.ceil((cdEndAt - Date.now()) / 1000);
    if (el) {
      el.hidden = false;
      el.textContent = left > 0 ? String(Math.min(left, 3)) : '시작!';
    }
    clearTimeout(countTickTimer);
    if (R.mode !== 'countdown') return;
    if (Date.now() >= cdEndAt) { beginRun(); return; }
    countTickTimer = setTimeout(countdownTick, 100);
  }

  function beginRun(runRemain) {
    if (R.mode !== 'countdown') return;
    const left = (typeof runRemain === 'number' && isFinite(runRemain))
      ? CC.clamp(runRemain, 0, R.dur) : R.dur;
    R.mode = 'running';
    R.startAt = Date.now() - (R.dur - left);   /* 이미 흘러간 시간만큼 앞당겨 둡니다 */
    lastT = performance.now();
    spawnAt = 0;
    clearTimeout(countTimer);
    clearTimeout(countTickTimer);
    clearInterval(cdWatch); cdWatch = 0;
    clearTimeout(endTimer);
    endTimer = setTimeout(() => finish(), Math.max(300, left));
    const el = $id('rc-count');
    if (el) {
      el.textContent = '시작!';
      setTimeout(() => { if (el) el.hidden = true; }, 600);
    }
    R.paint();
    const inp = $id('rc-input');
    if (inp) { inp.value = ''; pendingSubmit = false; }
    if (R.root) { focusInput(); startLoop(); }
    if (CC.sfx) CC.sfx.pop();
  }

  function startLoop() {
    cancelAnimationFrame(loopRaf);
    lastT = performance.now();
    const loop = (t) => {
      if (R.mode !== 'running') return;
      step(t);
      loopRaf = requestAnimationFrame(loop);
    };
    loopRaf = requestAnimationFrame(loop);
  }

  /* ── 종료 ─────────────────────────────────────────────── */
  function finish(early) {
    if (R.mode !== 'running' && R.mode !== 'countdown') return;
    R.mode = 'done';
    cancelAnimationFrame(loopRaf);
    clearTimeout(endTimer);
    clearTimeout(countTimer);
    clearTimeout(countTickTimer);
    clearInterval(cdWatch); cdWatch = 0;
    clearInterval(stateTimer);
    clearBots();
    if (pendingScore) { send(pendingScore); pendingScore = null; }
    const me = ensureMe();
    send({ kind: 'end', roundId: R.roundId, id: me.id, name: me.name, num: me.num, clears: me.clears, score: me.score });
    const el = $id('rc-count');
    if (el) el.hidden = true;
    R.paint();
    R.paintWords();
    if (CC.sfx) CC.sfx.cheer();
    if (R.root) resultOverlay();
  }

  /* ── 떨어지는 낱말 ────────────────────────────────────── */
  function fieldSize() {
    const f = $id('rc-field');
    const r = f ? f.getBoundingClientRect() : { width: 640, height: 320 };
    return { w: Math.max(280, r.width), h: Math.max(200, r.height) };
  }

  function pool() {
    if (R.level <= 2) return WORDS_1;
    if (R.level <= 4) return WORDS_1.concat(WORDS_2);
    return WORDS_2.concat(WORDS_1);
  }

  function spawnWord() {
    const { w, h } = fieldSize();
    const text = CC.pick(pool());
    if (R.words.some(o => o.text === text)) return;
    const width = Math.min(w - 40, 34 + text.length * 22);
    let x = 24 + Math.random() * Math.max(10, w - width - 44);
    for (let i = 0; i < 12; i++) {
      const clash = R.words.some(o => o.y < 84 && Math.abs((o.x + o.w / 2) - (x + width / 2)) < (o.w + width) / 2 + 10);
      if (!clash) break;
      x = 24 + Math.random() * Math.max(10, w - width - 44);
    }
    const fallSec = Math.max(2.7, 5.2 - R.level * 0.4);
    R.words.push({
      text, x, y: -46, w: width, h: 40,
      vy: h / fallSec * 1000,   /* px per second */
      color: CC.pick(['#FFB3C7', '#8FD3FF', '#9BDD8A', '#FFD166', '#BDA9FF', '#FFB38A', '#7FE3C0'])
    });
    R.paintWords();
  }

  function step(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    const { h } = fieldSize();
    const bottom = h - 34;

    if (!spawnAt) spawnAt = t + 450;
    if (t >= spawnAt) {
      spawnWord();
      const gap = Math.max(360, 780 - R.level * 50);
      spawnAt = t + gap * (0.75 + Math.random() * 0.5);
    }

    const nodes = $id('rc-words');
    for (let i = R.words.length - 1; i >= 0; i--) {
      const w = R.words[i];
      w.y += w.vy * dt / 1000;
      if (w.y >= bottom) {
        R.words.splice(i, 1);
        R.misses++;
        if (w.el && w.el.parentNode) w.el.remove();
        continue;
      }
      if (w.el) w.el.style.transform = `translate(${w.x}px, ${w.y}px)`;
    }
    /* 시간 표시 */
    const left = R.startAt + R.dur - Date.now();
    const tm = $id('rc-time');
    if (tm) tm.textContent = fmtSec(left);
    const bar = $id('rc-bar');
    if (bar) bar.style.width = Math.max(0, Math.min(100, (left / R.dur) * 100)) + '%';
    if (nodes) nodes.dataset.n = String(R.words.length);
    if (left <= 0) finish();
  }

  function wordEl(w) {
    const d = document.createElement('span');
    d.className = 'race2-word';
    d.style.borderColor = w.color;
    d.style.color = w.color;
    d.textContent = w.text;
    return d;
  }

  R.paintWords = function () {
    const box = $id('rc-words');
    if (!box) return;
    /* 지워진 낱말 DOM 정리 */
    Array.from(box.children).forEach(el => {
      if (!R.words.some(w => w.el === el)) el.remove();
    });
    R.words.forEach(w => {
      if (!w.el) {
        w.el = wordEl(w);
        w.el.style.transform = `translate(${w.x}px, ${w.y}px)`;
        box.appendChild(w.el);
      }
      w.el.style.borderColor = w.color;
      w.el.style.color = w.color;
    });
    highlightTyped();
  };

  function highlightTyped() {
    const inp = $id('rc-input');
    const v = (inp && inp.value || '').trim();
    R.words.forEach(w => {
      if (!w.el) return;
      w.el.classList.toggle('is-match', !!v && w.text === v);
      w.el.classList.toggle('is-near', !!v && v.length > 0 && w.text.startsWith(v));
    });
  }

  /* ── 입력 ─────────────────────────────────────────────── */
  function focusInput() {
    const inp = $id('rc-input');
    if (!inp) return;
    try { inp.focus(); } catch (e) {}
  }

  function clearInput() {
    const el = $id('rc-input');
    if (!el) { pendingClear = false; return; }
    const wipe = () => {
      el.value = '';
      pendingClear = false;
      try { el.setSelectionRange(0, 0); } catch (e) {}
    };
    wipe();
    /* 한글 조합 중이었다면 조합이 끝난 뒤 한 번 더 비웁니다 (잔여 글자 방지).
       제출 뒤 빠르게 치기 시작한 글자는 지우지 않습니다. */
    if (composing) {
      pendingClear = true;
      requestAnimationFrame(() => { if (pendingClear) wipe(); });
      setTimeout(() => { if (pendingClear) wipe(); }, 50);
    }
    focusInput();
  }

  /* 입력창에 친 글자 (낱말에는 띄어쓰기가 없으므로 공백은 모두 지움) */
  function readTyped() {
    const el = $id('rc-input');
    return el ? String(el.value || '').replace(/\s+/g, '') : '';
  }

  /* 낱말 판정 — 스페이스바·엔터를 눌렀을 때만 부릅니다 (치는 도중 자동 판정 없음) */
  function submit() {
    if (R.mode !== 'running') return;
    const el = $id('rc-input');
    if (!el) return;
    const v = readTyped();
    if (!v) { highlightTyped(); return; }

    const hits = R.words.filter(w => w.text === v).sort((a, b) => b.y - a.y);
    const hit = hits[0];
    if (!hit) {
      /* 틀린 낱말 — 입력은 그대로 두고 살짝 흔들어만 알려 줍니다 */
      highlightTyped();
      el.classList.remove('is-miss');
      void el.offsetWidth;
      el.classList.add('is-miss');
      setTimeout(() => { try { el.classList.remove('is-miss'); } catch (e) {} }, 320);
      if (CC.sfx) CC.sfx.err();
      return;
    }
    /* 터뜨리기 */
    R.words.splice(R.words.indexOf(hit), 1);
    R.myClears++;
    R.level = 1 + Math.floor(R.myClears / 8);
    const gained = 10 + hit.text.length * 5;
    R.myScore += gained;
    const me = ensureMe();
    me.clears = R.myClears; me.score = R.myScore;
    popWord(hit, gained);
    clearInput();
    queueScore();
    if (CC.sfx) CC.sfx.pop();
    paintMine();
    paintRank();
    if (R.myClears % 8 === 0 && CC.sfx) {
      CC.sfx.level();
      const badge = $id('rc-level');
      if (badge) badge.textContent = 'Lv ' + R.level;
    }
  }

  /* 조합 중에 누른 스페이스바·엔터는 조합이 끝난 뒤에 한 번만 처리 */
  function takePendingSubmit() {
    if (!pendingSubmit) return false;
    pendingSubmit = false;
    return true;
  }

  function popWord(w, gained) {
    const box = $id('rc-words');
    if (!box) return;
    if (w.el) w.el.remove();
    const sp = document.createElement('span');
    sp.className = 'race2-spark';
    sp.textContent = '+' + gained;
    sp.style.left = (w.x + w.w / 2) + 'px';
    sp.style.top = (w.y + 6) + 'px';
    box.appendChild(sp);
    setTimeout(() => sp.remove(), 700);
  }

  function bindInput() {
    const inp = $id('rc-input');
    const go = $id('rc-go');
    if (!inp || bindDone === inp) return;
    bindDone = inp;
    composing = false;
    pendingClear = false;
    pendingSubmit = false;

    inp.addEventListener('compositionstart', () => { composing = true; });
    inp.addEventListener('compositionend', () => {
      composing = false;
      /* 조합 중에 누른 스페이스바·엔터는 확정된 글자가 value 에 들어온 뒤에 판정 */
      if (takePendingSubmit()) setTimeout(submit, 0);
      highlightTyped();
    });
    /* 치는 동안에는 판정하지 않습니다 — 맞는 낱말만 살짝 표시 */
    inp.addEventListener('input', (e) => {
      if (e && e.isComposing === false) composing = false;   /* compositionend 를 놓쳐도 풀리게 */
      highlightTyped();
    });
    inp.addEventListener('keydown', (e) => {
      const isSubmitKey = e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' ||
        e.code === 'Space' || e.code === 'NumpadEnter';
      if (!isSubmitKey) return;
      if (composing || e.isComposing || e.keyCode === 229) {
        /* 한글 조합 중 — 조합 확정 뒤에 제출 (마지막 글자 유실·중복 제출 방지) */
        pendingSubmit = true;
        setTimeout(() => { if (takePendingSubmit()) submit(); }, 400);
        return;
      }
      e.preventDefault();
      submit();
    });
    inp.addEventListener('blur', () => { pendingSubmit = false; });
    if (go) go.onclick = () => { submit(); focusInput(); };
    focusInput();
  }

  /* ── 봇 (로컬 데모에서만) ─────────────────────────────── */
  function spawnBots() {
    const peers = CC.rt.peersList().filter(p => p && !p.teacher && !p.me && p.name);
    const pool = CC.shuffle(peers).slice(0, 4);
    const names = pool.map(p => ({ name: p.name, num: p.num, id: p.id }));
    if (!names.length) names.push({ name: '연습 봇', num: 0, id: 'bot' });
    names.forEach((n, i) => {
      const p = { id: 'bot_' + n.id, name: n.name, num: n.num, clears: 0, score: 0, demo: true };
      R.players.set(p.id, p);
      const speed = 1500 + i * 260 + Math.random() * 500;
      const tick = () => {
        if (R.mode !== 'running') {
          if (R.mode === 'countdown') botTimers.push(setTimeout(tick, 700));
          return;
        }
        if (Math.random() < 0.86) {
          p.clears++;
          p.score += 10 + 2 * (2 + Math.floor(Math.random() * 3)) * 5;
          R.paint();
        }
        botTimers.push(setTimeout(tick, speed * (0.7 + Math.random() * 0.7)));
      };
      botTimers.push(setTimeout(tick, 500 + i * 400));
    });
  }

  function clearBots() {
    botTimers.forEach(t => clearTimeout(t));
    botTimers = [];
    clearTimeout(botTimer);
    botTimer = 0;
  }

  /* ── 화면 ─────────────────────────────────────────────── */
  R.paint = function () {
    const list = $id('rc-list');
    const status = $id('rc-status');
    if (!list || !status) return;
    const host = isHostAllowed();

    const startBtn = $id('rc-start');
    if (startBtn) startBtn.hidden = !host;
    const stopBtn = $id('rc-stop');
    if (stopBtn) stopBtn.hidden = !(host && (R.mode === 'running' || R.mode === 'countdown'));

    if (R.mode === 'idle') {
      status.innerHTML = `<div class="race2-wait">${host
        ? '👩‍🏫 <b>시작하기</b>를 누르면 3·2·1 후 바로 시작해요!'
        : '⏳ 선생님이 시작하기를 누르면 바로 시작돼요. 조금만 기다려요!'}</div>`;
    } else if (R.mode === 'countdown') {
      status.innerHTML = `<div class="race2-live"><span class="rl-ico">⌨️</span><b>곧 시작해요!</b><i>손가락을 키보드에!</i></div>`;
    } else if (R.mode === 'running') {
      const left = Math.max(0, R.startAt + R.dur - Date.now());
      status.innerHTML = `<div class="race2-live"><span class="rl-ico">⌨️</span><b>대결 중!</b>
        <i>남은 시간 <b id="rc-time">${fmtSec(left)}</b> · <span id="rc-level">Lv ${R.level}</span></i>
        <div class="race2-progress"><i id="rc-bar" style="width:${(left / R.dur) * 100}%"></i></div></div>`;
    } else {
      const ranks = R.ranks();
      const win = ranks[0];
      status.innerHTML = `<div class="race2-done"><span class="rl-ico">🏆</span>
        <b>${win ? CC.esc(win.name) + ' 1등!' : '대결 끝'}</b>
        <i>${win ? '낱말 ' + win.clears + '개 · ' + win.score + '점' : ''}</i></div>`;
    }

    paintMine();
    paintRank();

    const hint = $id('rc-hint');
    if (hint) {
      hint.hidden = R.mode === 'running' || R.mode === 'countdown';
      hint.textContent = R.mode === 'done' ? '한 판 더 하려면 선생님이 다시 시작하기를 눌러요!' : '';
    }
    const inp = $id('rc-input');
    if (inp) inp.disabled = R.mode !== 'running';
    const go = $id('rc-go');
    if (go) go.disabled = R.mode !== 'running';

    if (CC.app && CC.app.syncScreen) CC.app.syncScreen();
  };

  /* 내 점수 칩만 갱신 */
  function paintMine() {
    const mine = ensureMe();
    const mc = $id('rc-myclears'); if (mc) mc.textContent = mine.clears;
    const ms = $id('rc-myscore'); if (ms) ms.textContent = mine.score;
    const mr = $id('rc-myrank');
    if (mr) {
      const r = R.myRank();
      mr.textContent = r ? r + '위' : '-위';
    }
    const mi = $id('rc-miss'); if (mi) mi.textContent = R.misses;
  }

  /* 순위판만 다시 그리기 — 다른 친구 점수가 들어와도 입력창은 건드리지 않습니다 */
  function paintRank() {
    const list = $id('rc-list');
    if (!list) return;
    const ranks = R.ranks();
    if (!ranks.length) {
      list.innerHTML = `<div class="race2-rank-empty">아직 점수가 없어요.<br>첫 낱말을 터뜨려 보세요!</div>`;
    } else {
      list.innerHTML = ranks.slice(0, 8).map((p, i) => `
        <div class="race2-row p${i + 1}${p.me ? ' me' : ''}">
          <span class="rr-pos">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
          <span class="rr-nm">${CC.esc(p.name)}${p.me ? ' <em>(나)</em>' : ''}</span>
          <span class="rr-sc"><b>${p.clears}</b>개</span>
        </div>`).join('');
    }
  }

  function resultOverlay() {
    const ovl = $id('rc-result');
    if (!ovl) return;
    const ranks = R.ranks();
    const me = ranks.find(p => p.me);
    const rank = me ? ranks.indexOf(me) + 1 : 0;
    ovl.hidden = false;
    ovl.innerHTML = `<div class="race2-card">
      <span class="rc-emoji">${rank === 1 ? '🏆' : rank && rank <= 3 ? '🎉' : '⌨️'}</span>
      <h3>${rank === 1 ? '우리 반 1등!' : '대결 끝!'}</h3>
      <p>${me ? `낱말 <b>${me.clears}개</b> · <b>${me.score}점</b> · ${rank}위` : '다음 판에서 만나요!'}</p>
      <div class="race2-podium">
        ${ranks.slice(0, 3).map((p, i) => `<span class="rp p${i + 1}">${i + 1}위 ${CC.esc(p.name)} <b>${p.clears}</b>개</span>`).join('')}
      </div>
      <div class="ovl-actions"><button class="btn btn-sky" id="rc-close">확인</button></div>
    </div>`;
    const b = $id('rc-close');
    if (b) b.onclick = () => { ovl.hidden = true; };
  }

  /* ── 받기 ─────────────────────────────────────────────── */
  R.handle = function (payload) {
    if (!payload) return;
    if (payload.kind === 'start') {
      const same = !!payload.roundId && payload.roundId === R.roundId;
      if (same && (R.mode === 'running' || R.mode === 'countdown')) return;  /* 이미 이 판에 있음 */
      R.start({ roundId: payload.roundId, remain: payload.remain, at: payload.at,
        dur: payload.dur, host: false });
      return;
    }
    if (payload.kind === 'state') {
      const remain = (typeof payload.remain === 'number') ? payload.remain : null;
      if (remain != null && remain <= 250) return;          /* 이미 끝난 판 */
      const same = !!payload.roundId && payload.roundId === R.roundId;
      if (same && R.mode === 'countdown' && remain != null) {
        /* 카운트다운 도중 — 선생님 쪽 남은 시간에 맞춰 3·2·1 을 다시 맞춥니다 */
        const cdLeft = Math.max(0, remain - R.dur);
        if (Math.abs((cdEndAt - Date.now()) - cdLeft) > 400) armCountdown(Math.min(COUNTDOWN_MS, cdLeft));
        return;
      }
      if (same && R.mode === 'running') return;             /* 이미 달리는 중 */
      /* 늦게 들어왔거나 창을 닫았다 연 경우 — 지금 판에 합류 */
      R.start({ roundId: payload.roundId, remain: remain != null ? remain : undefined,
        at: payload.at, dur: payload.dur, host: false });
      return;
    }
    if (payload.kind === 'ping') {
      /* 늦게 들어온 친구의 물음 — 호스트가 지금 판 정보를 알려 줍니다 */
      if (R.host && (R.mode === 'running' || R.mode === 'countdown')) {
        send({ kind: 'state', roundId: R.roundId, remain: roundRemain(), dur: R.dur, host: true });
      }
      return;
    }
    if (payload.kind === 'score') {
      if (payload.roundId && R.roundId && payload.roundId !== R.roundId) return;
      const id = payload.id;
      if (!id || id === CC.rt.id()) return;
      const prev = R.players.get(id) || { id, name: payload.name, num: payload.num };
      prev.name = payload.name || prev.name;
      prev.num = payload.num != null ? payload.num : prev.num;
      prev.clears = Math.max(prev.clears || 0, payload.clears || 0);
      prev.score = Math.max(prev.score || 0, payload.score || 0);
      R.players.set(id, prev);
      if (R.mode === 'running' || R.mode === 'done') { paintMine(); paintRank(); }
      return;
    }
    if (payload.kind === 'end') {
      if (payload.roundId && R.roundId && payload.roundId !== R.roundId) return;
      if (payload.id && payload.id !== CC.rt.id()) {
        const prev = R.players.get(payload.id) || { id: payload.id };
        prev.name = payload.name || prev.name;
        prev.clears = Math.max(prev.clears || 0, payload.clears || 0);
        prev.score = Math.max(prev.score || 0, payload.score || 0);
        R.players.set(payload.id, prev);
      }
      if (R.mode === 'running' || R.mode === 'countdown') finish();
      else R.paint();
      return;
    }
    if (payload.kind === 'reset') {
      R.reset();
    }
  };

  R.reset = function () {
    R.mode = 'idle';
    R.roundId = '';
    R.words = [];
    R.players = new Map();
    R.myClears = 0; R.myScore = 0; R.misses = 0; R.level = 1;
    cancelAnimationFrame(loopRaf);
    clearTimeout(countTimer); clearTimeout(countTickTimer); clearTimeout(endTimer); clearTimeout(stateTimer);
    clearInterval(cdWatch); cdWatch = 0; cdEndAt = 0;
    clearBots();
    bindDone = null;
    composing = false; pendingClear = false; pendingSubmit = false;
    const box = $id('rc-words');
    if (box) box.innerHTML = '';
    const ovl = $id('rc-result');
    if (ovl) ovl.hidden = true;
    R.paint();
  };

  /* 선생님 접속 여부가 바뀌면 시작 버튼 표시를 다시 계산 */
  try {
    CC.rt.on('peers', () => { if (R.root) R.paint(); });
  } catch (e) {}

  /* ── 모달 ─────────────────────────────────────────────── */
  CC.games.race = {
    open() {
      const host = isHostAllowed();
      const html = `
        <div class="race2">
          <div class="race2-top">
            <div id="rc-status"></div>
            <div class="race2-mine">
              <span class="rm-chip is-hot"><b id="rc-myclears">0</b>개</span>
              <span class="rm-chip is-mint"><b id="rc-myscore">0</b>점</span>
              <span class="rm-chip is-sky"><b id="rc-myrank">-위</b></span>
              <span class="rm-chip">놓침 <b id="rc-miss">0</b></span>
            </div>
          </div>

          <div class="race2-main">
            <div class="race2-field" id="rc-field">
              <div class="race2-words" id="rc-words"></div>
              <div class="race2-line"></div>
              <div class="race2-count" id="rc-count" hidden>3</div>
              <div class="race2-hint" id="rc-hint">선생님이 <b>시작하기</b>를 누르면 낱말이 떨어져요</div>
            </div>
            <aside class="race2-rank">
              <h4>🏆 실시간 순위 <small>맞힌 낱말</small></h4>
              <div class="race2-list" id="rc-list"></div>
              <p class="race2-note">낱말을 많이 터뜨린 친구가 1등!<br>교실 칠판에 1등이 크게 나와요.</p>
            </aside>
          </div>

          <div class="race2-inputrow">
            <input class="race2-input" id="rc-input" type="text" maxlength="12" autocomplete="off"
              autocapitalize="off" spellcheck="false" placeholder="낱말을 치고 스페이스바 또는 Enter!" disabled>
            <button class="race2-go" id="rc-go" disabled>치기!</button>
          </div>

          <div class="race2-set" id="rc-set">
            <button class="btn btn-yellow" id="rc-start" ${host ? '' : 'hidden'}>▶ 시작하기</button>
            <button class="btn btn-gray" id="rc-stop" hidden>⏹ 그만하기</button>
            <span class="race2-set-note">${host
              ? '낱말을 다 치면 <b>스페이스바</b>나 <b>Enter</b>로 제출! (치는 도중엔 넘어가지 않아요)'
              : '선생님이 시작하면 자동으로 시작돼요.'}</span>
          </div>

          <div class="race2-result" id="rc-result" hidden></div>
        </div>`;

      CC.ui.openModal({
        icon: '⚡', title: '타자 대결 — 산성비 낱말', sub: '떨어지는 낱말을 쳐서 터뜨려요 · 가장 많이 맞힌 친구가 1등!',
        size: 'lg', body: html,
        onMount(root) {
          R.root = root;
          bindInput();
          const startBtn = root.querySelector('#rc-start');
          if (startBtn) startBtn.onclick = () => {
            if (CC.sfx) CC.sfx.click();
            const roundId = 'r' + Date.now().toString(36);
            /* remain 을 같이 보내 친구 PC 시계가 달라도 3·2·1 이 똑같이 돌아가게 */
            const payload = { kind: 'start', roundId, remain: COUNTDOWN_MS + DUR, dur: DUR, host: true, by: myName() };
            send(payload);
            R.start(payload);
          };
          const stopBtn = root.querySelector('#rc-stop');
          if (stopBtn) stopBtn.onclick = () => {
            if (CC.sfx) CC.sfx.click();
            send({ kind: 'end', roundId: R.roundId, early: true });
            finish(true);
          };
          R.paint();
          R.paintWords();
          if (R.mode === 'countdown') {
            /* 시작 전에 창을 닫았다 다시 열었다면 카운트다운을 이어서 */
            armCountdown(Math.max(0, cdEndAt - Date.now()));
          } else if (R.mode === 'running') {
            startLoop();
            setTimeout(focusInput, 60);
          } else if (R.mode === 'done') {
            resultOverlay();
          }
          /* 들어오자마자 진행 중인 판이 있는지 물어봐요 */
          setTimeout(() => send({ kind: 'ping' }), 260);
        },
        onClose() {
          R.root = null;
          bindDone = null;
          /* 창을 닫으면 낱말 DOM 은 사라지므로, 다시 열 때 새로 만들 수 있게 비워 둡니다 */
          R.words.forEach(w => { w.el = null; });
          cancelAnimationFrame(loopRaf);
          if (R.mode === 'countdown') {
            /* 시작 전에 창을 닫으면 이번 판은 취소 (다시 열면 선생님 상태를 받아 다시 합류) */
            clearTimeout(countTimer); clearTimeout(countTickTimer); clearTimeout(endTimer);
            clearInterval(cdWatch); cdWatch = 0; clearInterval(stateTimer);
            clearBots();
            R.mode = 'idle';
          }
          /* 대결 중에 창을 닫아도 순위는 계속 돼요 (교실 칠판에 현황 표시) */
        }
      });
    },
    start: R.start,
    handle: R.handle,
    reset: R.reset,
    /* 테스트용 */
    state() {
      return {
        mode: R.mode, roundId: R.roundId, words: R.words.length,
        myClears: R.myClears, myScore: R.myScore, miss: R.misses,
        remain: roundRemain(),
        cdLeft: R.mode === 'countdown' ? Math.max(0, cdEndAt - Date.now()) : 0,
        input: readTyped(), composing: !!composing,
        ranks: R.ranks().map(p => ({ name: p.name, clears: p.clears, me: !!p.me }))
      };
    }
  };
})();
