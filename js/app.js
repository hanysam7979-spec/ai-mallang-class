/* ══════════════════════════════════════════════════════════════
   app.js — 입장 · 교실 루프 · 입력 · 실시간 동기화 (v3)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const APP = (CC.app = {});
  const state = APP.state = {
    started: false,
    loginMode: 'student',
    mePlayer: null,
    players: new Map(),
    screen: { mode: 'welcome' },
    teacher: null,
    lastT: 0,
    keys: {},
    hintTimer: null
  };

  let canvas, ctx, stage, view = { w: 1200, h: 900, dpr: 1, s: 1, ox: 0, oy: 0 };

  /* ══════════════════════════════════════════════════════════
     초기화
     ══════════════════════════════════════════════════════════ */
  APP.init = function () {
    canvas = document.getElementById('scene');
    stage = document.getElementById('stage');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    CC.scene.build(occupiedSet(), 0);

    resize();
    window.addEventListener('resize', () => { resize(); });

    fillClassSelect();
    wireLogin();
    wireUI();
    wireCanvas();
    wireKeys();

    CC.sfx.enabled(CC.settings.sound !== false);
    updateSoundBtn();
    CC.ui.updateConn();
    CC.ui.updateCounts(0, CC.classTotal());

    /* 서버(Supabase)에 저장된 명단을 불러옵니다 — 모든 학생 PC가 같은 명단을 보도록.
       불러오는 동안에도 기본(저장된) 명단으로 화면을 먼저 보여 줍니다. */
    APP.loadRosterFromDB();
    updateLoginNote();

    const last = CC.store.get(CC.KEYS.last, null);
    if (last) {
      const nameIn = document.getElementById('in-name');
      if (nameIn && last.name) nameIn.value = last.name;
      const clsSel = document.getElementById('in-class');
      if (clsSel && last.classId && CC.roster.classes[last.classId]) clsSel.value = last.classId;
    }

    /* 틈새 놀이터·AI 그림 선생님에 다녀온 학생/선생님은 입장 화면 없이 바로 교실로 */
    try { restoreSession(); }
    catch (e) {
      /* 복원이 실패하면 교실은 그대로 열리되, 입장 화면은 반드시 보이게 */
      console.warn('[session] restore', e);
      if (document.documentElement) document.documentElement.classList.remove('is-restoring');
      CC.session.clear();
    }

    /* 폰트가 준비되면 한 번 더 그린다 (갈무리 픽셀 폰트) */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => CC.scene.invalidate());
    }
    CC.art.onReady(() => CC.scene.build());

    state.lastT = CC.now();
    requestAnimationFrame(loop);
  };

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = stage.getBoundingClientRect();
    view.w = Math.max(320, r.width);
    view.h = Math.max(220, r.height);
    view.dpr = dpr;
    canvas.width = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
    canvas.style.width = view.w + 'px';
    canvas.style.height = view.h + 'px';
    const fit = CC.fit(view.w, view.h);
    view.s = fit.s; view.ox = fit.ox; view.oy = fit.oy;
  }

  /* 명단에 있는 번호 집합 */
  function occupiedSet(classId) {
    const set = new Set();
    CC.classList(classId || CC.roster.activeClass).forEach(s => {
      if (s.num >= 1 && s.num <= CC.MAX_SEAT) set.add(s.num);
    });
    return set;
  }

  /* ══════════════════════════════════════════════════════════
     세션 복원 (2026-12-04) ── 입장 화면 없이 바로 교실로
     · 틈새 놀이터 · AI 그림 선생님 을 보고 ← 교실로 돌아오면
       누가 들어와 있었는지를 기억해 그대로 이어서 들어가게 합니다.
     · 세션이 없거나(첫 접속) 어제 것이거나, [✕ 교실 나가기] 로
       나간 뒤라면 아무 일도 하지 않고 입장 화면 그대로 둡니다.
     ══════════════════════════════════════════════════════════ */
  function restoreSession() {
    const done = () => {
      if (document.documentElement) document.documentElement.classList.remove('is-restoring');
    };
    const ses = CC.session.read();
    if (!ses) { done(); return false; }

    const classId = ses.classId;
    if (!classId || !CC.roster.classes[classId]) { CC.session.clear(); done(); return false; }

    CC.roster.activeClass = classId;
    CC.saveRoster();
    CC.player.refreshBoxes();
    CC.scene.build(occupiedSet(), 0);

    /* 선생님 — 교탁 옆에 바로 서서 시작 */
    if (ses.teacher) {
      enterTeacher(classId, ses.name, { restore: true });
      return true;
    }

    /* 학생 — 명단에 그 이름이 아직 있는지 확인 (선생님이 명단을 바꿨으면 조용히 입장 화면으로) */
    const num = CC.findNum(classId, ses.name);
    if (!num) { CC.session.clear(); done(); return false; }

    enterStudent(classId, num, ses.name, { restore: true });
    return true;
  }

  APP.onRosterChange = function () {
    const set = occupiedSet();
    CC.player.refreshBoxes();
    CC.scene.build(set, CC.me ? CC.me.num : 0);
    CC.ui.updateCounts(APP.presentSet().size, CC.classTotal());
    if (CC.me) buildDemoPeers();
  };

  /* ══════════════════════════════════════════════════════════
     명단 불러오기 · 적용 (Supabase 에 저장된 명단)
     ══════════════════════════════════════════════════════════ */
  APP.rosterState = { loaded: false, source: 'local', error: '' };

  APP.loadRosterFromDB = function () {
    APP.rosterState = { loaded: false, source: 'loading', error: '' };
    CC.ui.renderRosterStatus();
    const p = CC.rosterDB.load().then(res => {
      if (!res || !res.ok) {
        APP.rosterState = { loaded: true, source: 'local', error: CC.rosterDB.message(res) };
      } else if (!res.roster) {
        /* 서버에 아직 저장된 명단이 없음 → 이 PC의(기본) 명단을 그대로 사용 */
        APP.rosterState = { loaded: true, source: 'empty', error: '' };
      } else {
        APP.rosterState = { loaded: true, source: 'server', error: '', updatedAt: res.updatedAt };
        try { applyRoster(res.roster); } catch (e) { console.warn('[roster] apply', e); }
      }
      CC.ui.renderRosterStatus();
      return APP.rosterState;
    });
    state.rosterReady = p;
    return p;
  };

  /* 명단을 화면(반 선택 · 좌석 · 전광판)에 반영 */
  function applyRoster(r) {
    const norm = CC.normalizeRoster(r);
    if (!norm) return false;
    /* 서버 명단에 아직 없는 새 반(자격A~D · 토요자격)은 기본 명단으로 채웁니다. */
    CC.ensureClasses(norm);
    const same = JSON.stringify(norm) === JSON.stringify(CC.roster);
    const watching = CC.roster && CC.roster.activeClass;
    CC.roster = norm;
    /* 보던 반(또는 학생이 고른 반)이 그대로 있으면 유지 */
    if (watching && CC.roster.classes[watching]) CC.roster.activeClass = watching;
    CC.store.set(CC.KEYS.roster, CC.roster);

    const sel = document.getElementById('in-class');
    const keep = sel ? sel.value : '';
    fillClassSelect();
    if (sel && keep && CC.roster.classes[keep]) sel.value = keep;

    APP.onRosterChange();
    updateLoginNote();
    if (CC.me && CC.ui.renderMe) CC.ui.renderMe();
    return !same;
  }
  APP.applyRoster = applyRoster;

  /* 로그인 화면 안내 문구를 실제 명단에 맞게 */
  function updateLoginNote() {
    const el = document.getElementById('login-note');
    if (!el) return;
    const ids = Object.keys(CC.roster.classes);
    if (!ids.length) return;
    const total = ids.reduce((a, c) => a + CC.classList(c).length, 0);
    const allDemo = ids.every(id => CC.isDemoClass(id));
    const label = ids.length > 4 ? ids.slice(0, 3).join('·') + ' 등 ' + ids.length + '개 반' : ids.join('·');
    el.innerHTML = allDemo
      ? '명단에 있는 이름이면 <b>1~42번</b> 중 내 번호가 자동으로 정해져요. 지금은 <b>데모 명단</b>(' + CC.esc(label) + ')이 들어 있어요. 선생님이 실제 명단을 올리면 모든 PC에 그대로 적용돼요.'
      : '명단에 있는 이름이면 <b>1~42번</b> 중 내 번호가 자동으로 정해져요. 등록된 반: <b>' + CC.esc(label) + '</b> · 모두 <b>' + total + '명</b>. 명단에 없는 이름은 입장할 수 없어요.';
  }
  APP.refreshLoginNote = updateLoginNote;

  /* ══════════════════════════════════════════════════════════
     로그인
     ══════════════════════════════════════════════════════════ */
  function fillClassSelect() {
    const sel = document.getElementById('in-class');
    if (!sel) return;
    const names = Object.keys(CC.roster.classes);
    sel.innerHTML = names.map(n =>
      `<option value="${CC.esc(n)}" ${n === CC.roster.activeClass ? 'selected' : ''}>${CC.esc(n)}</option>`
    ).join('');
  }
  APP.refreshLoginSelect = fillClassSelect;

  function wireLogin() {
    const tabS = document.getElementById('tab-student');
    const tabT = document.getElementById('tab-teacher');
    const formS = document.getElementById('form-student');
    const formT = document.getElementById('form-teacher');

    function mode(m) {
      state.loginMode = m;
      const isS = m === 'student';
      CC.sfx.click();
      tabS.classList.toggle('is-on', isS);
      tabT.classList.toggle('is-on', !isS);
      tabS.setAttribute('aria-selected', isS);
      tabT.setAttribute('aria-selected', !isS);
      formS.hidden = !isS;
      formT.hidden = isS;
      setTimeout(() => {
        const f = isS ? document.getElementById('in-name') : document.getElementById('in-tname');
        if (f) f.focus();
      }, 40);
    }
    tabS.onclick = () => mode('student');
    tabT.onclick = () => mode('teacher');

    formS.addEventListener('submit', async (e) => {
      e.preventDefault();
      const clsSel = document.getElementById('in-class');
      const nameIn = document.getElementById('in-name');
      const err = document.getElementById('login-err');
      const name = (nameIn.value || '').trim();
      if (!name) {
        err.hidden = false;
        err.innerHTML = '이름을 입력해 주세요.';
        CC.sfx.err();
        nameIn.focus();
        return;
      }
      /* 서버 명단을 아직 받지 못했으면 먼저 기다립니다 (최대 8초) */
      if (!APP.rosterState.loaded && state.rosterReady) {
        err.hidden = false;
        err.innerHTML = '명단을 확인하는 중이에요…';
        await state.rosterReady;
        err.hidden = true;
      }
      const classId = clsSel.value;
      CC.roster.activeClass = classId;
      CC.saveRoster();
      CC.player.refreshBoxes();
      CC.scene.build(occupiedSet(), 0);
      const num = CC.findNum(classId, name);

      if (!num) {
        err.hidden = false;
        err.innerHTML = `명단에 <b>${CC.esc(name)}</b> 이(가) 없어요.<br>
          이름을 다시 확인하거나, 선생님께 명단 등록을 부탁해 주세요.`;
        CC.sfx.err();
        return;
      }
      err.hidden = true;
      enterStudent(classId, num, name);
    });

    formT.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (document.getElementById('in-tname').value || '').trim() || CC.settings.teacherName;
      const pw = document.getElementById('in-pw').value;
      const err = document.getElementById('login-err2');
      if (pw !== CC.settings.teacherPw) {
        err.hidden = false;
        err.textContent = '비밀번호가 달라요. 기본 비밀번호는 1234 입니다.';
        CC.sfx.err();
        return;
      }
      err.hidden = true;
      enterTeacher(document.getElementById('in-class').value, name);
    });
  }

  function enterStudent(classId, num, name, opt) {
    const again = !!(opt && opt.restore);
    CC.store.set(CC.KEYS.last, { name, classId });
    const seat = CC.seat(num);
    /* 입장 = 출석. 그날이 바뀌거나 선생님이 초기화하기 전까지 이 PC에 남습니다. */
    CC.attendance.add(classId, [num]);
    /* 이 탭에 '누가 들어와 있는지'를 남겨, 놀이터에 다녀와도 그대로 이어서 들어갑니다.
       다시 들어온 경우에는 새 탭용 사본을 새로 만들지 않습니다(한 번 쓰고 지움). */
    CC.session.save({ teacher: false, name, num, classId }, { noHandoff: again });
    const me = CC.player.make({
      id: CC.uid(), num, name, v: CC.myAvatar,
      x: seat ? seat.x : CC.DOOR.x,
      y: seat ? seat.y : CC.DOOR.y + 60,
      seated: !!seat,
      pose: seat ? 'sit' : 'stand'
    });
    me.isMe = true;
    state.mePlayer = me;
    state.players.set(me.id, me);
    CC.me = {
      id: me.id, num, name, teacher: false, v: me.v,
      x: me.x, y: me.y, seatRow: seat ? seat.row : null,
      seated: !!seat, pose: seat ? 'sit' : 'stand', dir: 'front'
    };

    startClass();
    if (!again) {
      CC.sfx.join();
      CC.scene.spawnSparkle(me.x, me.y - 60, 18);
    }

    if (seat) {
      /* 문 앞에서 걸어오지 않고, 자기 번호 자리에 바로 앉아서 시작 */
      CC.player.bubble(me, again ? '다시 왔어요!' : '출석!', 2.2);
      CC.scene.spawnSparkle(seat.x, seat.y - 90, again ? 8 : 12);
      CC.ui.toast(again
        ? `${name}님, 다시 오셨네요! ${num}번 자리 그대로 앉아 있어요`
        : `${name}님, ${num}번 자리에 앉았어요!`);
      updateActionStates();
      syncMe();
    } else {
      /* 42명 초과 — 통로에 서 있기 */
      CC.ui.toast(`${name}님, 자리가 없어 통로로 안내할게요`);
      CC.player.walkTo(me, 750, CC.H - 40, () => {
        CC.player.bubble(me, '자리가 없어 통로에 섰어요', 3);
      });
    }
  }

  function enterTeacher(classId, name, opt) {
    const again = !!(opt && opt.restore);
    CC.roster.activeClass = classId;
    CC.store.set(CC.KEYS.last, { name, classId });
    CC.session.save({ teacher: true, name, num: 0, classId }, { noHandoff: again });
    const me = CC.player.make({
      id: CC.uid(), num: 0, name, teacher: true,
      x: CC.DOOR.x, y: CC.DOOR.y + 60, seated: false
    });
    me.isMe = true;
    state.mePlayer = me;
    state.players.set(me.id, me);
    CC.me = {
      id: me.id, num: 0, name, teacher: true, v: me.v,
      x: me.x, y: me.y, seatRow: null, seated: false, pose: 'stand', dir: 'front'
    };

    startClass();
    if (again) {
      /* 놀이터에 다녀온 선생님 — 문 앞에서 걷지 않고 교탁 옆에 바로 */
      me.x = CC.TEACHER.x + 72; me.y = CC.TEACHER.y + 92;
      CC.me.x = me.x; CC.me.y = me.y;
      CC.ui.toast(`${name} 선생님, 다시 오셨네요!`);
      syncMe();
      CC.ui.renderMe();
      return;
    }
    CC.sfx.join();
    CC.ui.toast(`${name} 선생님, 환영합니다!`);
    CC.scene.spawnSparkle(me.x, me.y - 60, 18);
    CC.player.walkTo(me, CC.TEACHER.x + 72, CC.TEACHER.y + 92, () => {
      CC.player.bubble(me, '안녕하세요!', 2.6);
      CC.player.animate(me, 'hi', 1.4);
      syncMe();
    });
    CC.ui.renderMe();
  }

  function startClass() {
    const login = document.getElementById('login');
    if (login) login.classList.add('hide');
    if (document.documentElement) document.documentElement.classList.remove('is-restoring');
    state.started = true;
    CC.ui.renderMe();
    CC.ui.updateCounts(APP.presentSet().size, CC.classTotal());
    CC.scene.build(occupiedSet(), CC.me ? CC.me.num : 0);

    const list = CC.classList(CC.roster.activeClass);
    /* 데모 반에서만 가상 친구(데모 학생)를 채웁니다.
       선생님이 올린 명단(데모가 아닌 반)은 실제 접속한 친구만 보입니다. */
    const isDemo = CC.isDemoClass(CC.roster.activeClass);
    const absent = (isDemo && list.length >= CC.DEMO_NAMES.length) ? CC.DEMO_ABSENT : [];
    CC.rt.stop();
    CC.rt.init({
      classId: CC.roster.activeClass,
      me: CC.me,
      roster: list,
      absent: absent,
      demo: isDemo
    });
    wireRealtime();
    CC.ui.updateConn();
    updateActionStates();
    buildDemoPeers();

    if (state.hintTimer) clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(() => {
      const h = document.getElementById('hint');
      if (h) h.classList.add('fade');
    }, 9000);
  }

  APP.refreshMe = function () { buildDemoPeers(); };

  /* 아바타 저장 — 교실 캔버스 · 상단 미니 아바타 · 실시간 친구 화면에 즉시 반영 */
  APP.applyMyAvatar = function (v) {
    const norm = CC.avatar.norm(v);
    CC.saveAvatar(norm);
    if (state.mePlayer) state.mePlayer.v = Object.assign({}, norm);
    state.players.forEach(p => { if (p.isMe) p.v = Object.assign({}, norm); });
    if (CC.me) {
      CC.me.v = Object.assign({}, norm);
      /* 루프의 syncMe()가 플레이어 값으로 덮어쓰므로, 플레이어 쪽도 같이 맞춰 둡니다. */
      if (state.mePlayer) { CC.me.x = state.mePlayer.x; CC.me.y = state.mePlayer.y; }
      if (CC.rt && CC.rt.setMe) CC.rt.setMe(CC.me, true);
    }
    CC.ui.renderMe();
    return norm;
  };

  /* 지금 접속한 친구들을 오늘 출석으로 흡수 (선생님 PC에도 출석이 쌓입니다) */
  let absorbSig = '';
  function absorbPeers() {
    if (!CC.roster || !CC.roster.activeClass) return;
    const list = CC.rt.peersList();
    const sig = CC.roster.activeClass + '|' + list
      .filter(p => p && p.num && !p.demo && !p.teacher)
      .map(p => p.num).sort((a, b) => a - b).join(',');
    if (sig === absorbSig) return;
    absorbSig = sig;
    CC.attendance.absorb(CC.roster.activeClass, list);
  }

  /* ══════════════════════════════════════════════════════════
     교실 안에서 반 이동 (선생님 전용)
     · 교실을 나가지 않고 상단 반 표시(#btn-class) → 반 이동 창에서
       등록된 다른 반을 누르면 좌석 · 출석 명단 · 상단 반 이름 ·
       실시간 채널(cc_<반>)이 새 반 기준으로 한 번에 바뀝니다.
     ══════════════════════════════════════════════════════════ */
  APP.switchClass = function (classId) {
    if (!classId || !CC.roster || !CC.roster.classes || !CC.roster.classes[classId]) {
      return { ok: false, reason: 'unknown-class' };
    }
    /* 학생은 반을 옮길 수 없습니다 (로그인 화면에서만 반 선택) */
    if (!CC.me || !CC.me.teacher) return { ok: false, reason: 'teacher-only' };

    const before = CC.roster.activeClass;
    if (before === classId) return { ok: true, classId, before, same: true };
    absorbSig = '';

    CC.roster.activeClass = classId;
    CC.saveRoster();
    /* 세션의 반도 함께 (놀이터에 다녀와도 바뀐 반 그대로) */
    CC.session.patch({ classId });
    const last = CC.store.get(CC.KEYS.last, null);
    if (last) CC.store.set(CC.KEYS.last, Object.assign({}, last, { classId }));

    /* 이전 반 친구들의 그림·데모 친구를 화면에서 지웁니다 (내 캐릭터는 유지) */
    if (state.mePlayer) {
      Array.from(state.players.keys()).forEach(id => {
        if (id !== state.mePlayer.id) state.players.delete(id);
      });
    }

    /* 반 이름 · 좌석 · 전광판 */
    fillClassSelect();
    if (CC.games.race && CC.games.race.reset) CC.games.race.reset();
    else { CC.race.mode = 'idle'; }
    state.screen = { mode: 'welcome' };
    CC.player.refreshBoxes();
    CC.scene.build(occupiedSet(), 0);

    /* 실시간 방도 새 반(cc_<반>)으로 갈아타기 */
    APP.reconnect();

    CC.ui.renderMe();
    CC.ui.updateCounts(APP.presentSet().size, CC.classTotal());
    updateLoginNote();
    return { ok: true, classId, before, same: false };
  };

  /* 데모 가상 친구들의 아바타를 명단 순서대로 다시 배정 */
  function buildDemoPeers() {
    const list = CC.classList(CC.roster.activeClass);
    const peers = CC.rt.peersList();
    peers.forEach(p => {
      if (!p.demo) return;
      const idx = list.findIndex(s => s.num === p.num);
      p.v = CC.avatar.demo(idx < 0 ? p.num : idx + 3);
    });
  }

  let rtWired = false;
  function wireRealtime() {
    if (rtWired) return;          /* 다시 연결해도 핸들러는 한 번만 (중복 처리 방지) */
    rtWired = true;
    CC.rt.on('status', () => CC.ui.updateConn());
    CC.rt.on('peers', () => { absorbPeers(); CC.ui.updateCounts(APP.presentSet().size, CC.classTotal()); });
    CC.rt.on('race', (p) => CC.games.race.handle(p));
    CC.rt.on('notice', (p) => { if (p) APP.setScreen({ mode: 'notice', notice: p.notice }); });
    CC.rt.on('screen', (p) => { if (p) APP.setScreen(p); });
    CC.rt.on('attendance', (p) => {
      if (!p || !p.reset) return;
      const cid = p.classId || CC.roster.activeClass;
      CC.attendance.clear(cid);
      CC.ui.updateCounts(APP.presentSet().size, CC.classTotal());
      CC.ui.toast('선생님이 오늘 출석을 초기화했어요');
    });
    CC.rt.on('roster', (p) => {
      if (!p) return;
      if (p.roster) {
        /* 선생님이 올린 명단 그대로 교체 (예전 데모 반도 함께 정리) */
        applyRoster(p.roster);
      } else if (p.classes) {
        const merged = CC.normalizeRoster({
          activeClass: CC.roster.activeClass,
          classes: Object.assign({}, CC.roster.classes, p.classes)
        });
        if (merged) applyRoster(merged);
      } else return;
      CC.ui.toast('선생님이 새 명단을 올렸어요');
    });
  }

  APP.reconnect = function () {
    if (!CC.me) return;
    const me = state.mePlayer;
    const isDemo = CC.isDemoClass(CC.roster.activeClass);
    CC.rt.stop();
    CC.rt.init({
      classId: CC.roster.activeClass, me: CC.me,
      roster: CC.classList(CC.roster.activeClass),
      absent: isDemo ? CC.DEMO_ABSENT : [], demo: isDemo
    });
    wireRealtime();
    CC.ui.updateConn();
    buildDemoPeers();
    if (me) { me.x = CC.me.x; me.y = CC.me.y; }
  };

  /* ══════════════════════════════════════════════════════════
     동기화
     ══════════════════════════════════════════════════════════ */
  function syncMe() {
    if (!CC.me || !state.mePlayer) return;
    const p = state.mePlayer;
    CC.me.x = p.x; CC.me.y = p.y;
    CC.me.seated = !!p.seated;
    CC.me.seatRow = p.seatRow;
    CC.me.pose = p.pose;
    CC.me.dir = p.dir;
    CC.me.v = p.v;
    CC.rt.setMe(CC.me);
  }

  APP.presentSet = function () {
    const s = new Set();
    /* ① 오늘 이 반에서 한 번이라도 출석한 번호 (이 PC에 저장됨) */
    CC.attendance.list(CC.roster.activeClass).forEach(n => s.add(n));
    /* ② 지금 내가 이 교실에 있으면 내 번호 */
    if (CC.me && !CC.me.teacher && CC.me.num) s.add(CC.me.num);
    /* ③ 지금 접속 중인 친구 */
    CC.rt.peersList().forEach(p => { if (p.num) s.add(p.num); });
    return s;
  };

  function syncPeers(dt) {
    const list = CC.rt.peersList();
    const seen = new Set();

    list.forEach(p => {
      if (!p.num && !p.teacher) return;
      if (p.id === (CC.me && CC.me.id)) return;
      seen.add(p.id);
      let pl = state.players.get(p.id);
      if (!pl) {
        const seat = p.num ? CC.seat(p.num) : null;
        pl = CC.player.make({
          id: p.id, num: p.num, name: p.name, v: p.v, teacher: !!p.teacher,
          x: p.x != null ? p.x : (seat ? seat.x : 700),
          y: p.y != null ? p.y : (seat ? seat.y : 700),
          seated: p.seated !== false
        });
        state.players.set(p.id, pl);
      }
      if (p.name) pl.name = p.name;
      if (p.v) pl.v = CC.avatar.norm(p.v);

      if (p.teacher) {
        pl.x = CC.TEACHER.x; pl.y = CC.TEACHER.y; pl.pose = 'stand'; pl.seatRow = null; pl.seated = false;
      } else if (p.seated) {
        const seat = CC.seat(p.num);
        if (seat) {
          pl.seated = true; pl.seatRow = seat.row; pl.pose = 'sit';
          pl.x = seat.x; pl.y = seat.y; pl.nx = null; pl.ny = null;
        } else {
          pl.seated = false; pl.seatRow = null;
        }
      } else {
        pl.seated = false; pl.seatRow = null; pl.pose = 'stand';
        if (p.x != null) { pl.nx = p.x; pl.ny = p.y; }
      }

      if (p.bubble) { CC.player.bubble(pl, p.bubble, 2.6); p.bubble = null; }
      if (p.anim) { CC.player.animate(pl, p.anim, 1.2); p.anim = null; }
    });

    Array.from(state.players.keys()).forEach(id => {
      if (id === (CC.me && CC.me.id)) return;
      if (!seen.has(id)) state.players.delete(id);
    });

    absorbPeers();

    state.players.forEach(pl => {
      if (pl.isMe) return;
      /* 말풍선·애니메이션 수명과 깊이를 먼저 갱신 (원격 친구가 화면에 그려지도록) */
      CC.player.update(pl, dt);
      if (pl.nx != null) {
        const k = Math.min(1, dt * 9);
        const dx = pl.nx - pl.x, dy = pl.ny - pl.y;
        pl.x += dx * k; pl.y += dy * k;
        pl.walk = Math.hypot(dx, dy) > 1.2 ? Math.sin(CC.now() / 90) : 0;
        if (Math.abs(dy) > 1) pl.dir = dy < 0 ? 'back' : 'front';
      }
    });

    CC.ui.updateCounts(APP.presentSet().size, CC.classTotal());
  }

  /* ══════════════════════════════════════════════════════════
     화면 상태
     ══════════════════════════════════════════════════════════ */
  APP.setScreen = function (s) {
    state.screen = Object.assign({ mode: 'welcome' }, s || {});
  };
  APP.syncScreen = function () {};

  function currentScreen() {
    const r = CC.race;
    if (r && (r.mode === 'running' || r.mode === 'countdown' || r.mode === 'done')) {
      const ranks = (CC.games.race && CC.games.race.state)
        ? CC.games.race.state().ranks : (r.ranks || []);
      return { mode: r.mode === 'done' ? 'race' : 'race-wait', phase: r.mode,
        winner: r.mode === 'done' ? ranks[0] : null, rank: ranks };
    }
    if (state.screen.mode === 'notice' && state.screen.notice) {
      return { mode: 'notice', notice: state.screen.notice };
    }
    return { mode: 'welcome', sub: state.screen.sub };
  }

  /* ══════════════════════════════════════════════════════════
     루프
     ══════════════════════════════════════════════════════════ */
  function loop(t) {
    const now = CC.now();
    let dt = (now - state.lastT) / 1000;
    state.lastT = now;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    dt = Math.min(dt, 0.06);

    const me = state.mePlayer;
    if (state.started && me) {
      if (hasMoveKey()) CC.player.keyMove(me, state.keys, dt);
      CC.player.update(me, dt);
      syncMe();
      CC.rt.pushPos();
    } else if (me) {
      CC.player.update(me, dt);
    }

    CC.rt.tickDemo(dt);
    if (state.started) syncPeers(dt);
    CC.scene.updateParticles(dt);

    draw(now);
    requestAnimationFrame(loop);
  }

  function hasMoveKey() {
    const k = state.keys;
    return !!(k['w'] || k['a'] || k['s'] || k['d'] ||
      k['arrowup'] || k['arrowdown'] || k['arrowleft'] || k['arrowright']);
  }

  /* 교실 여백(레터박스) 색 — 검은 띠 대신 교실 벽·바닥과 어울리는 밝은 크림 톤 */
  const STAGE_BG = '#F3EFE6';

  function draw(now) {
    if (!ctx) return;
    const dpr = view.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = STAGE_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const s = view.s * dpr;
    const ox = view.ox * dpr, oy = view.oy * dpr;
    const dw = CC.W * s, dh = CC.H * s;
    /* 남는 여백 — 교실 가장자리 색을 늘여 방이 이어지는 느낌으로 채웁니다.
       (검은 띠 대신 벽·바닥과 같은 톤이라 어색하지 않습니다) */
    if (view.ox > 0.5 || view.oy > 0.5) {
      const bg = CC.scene.getBg();
      const ew = 5;                               /* 월드 기준 가장자리 띠 (화분 같은 소품이 섞이지 않게 아주 얇게) */
      ctx.imageSmoothingEnabled = true;
      if (view.oy > 0.5) {
        ctx.drawImage(bg, 0, 0, CC.W, ew, ox, 0, dw, oy);
        ctx.drawImage(bg, 0, CC.H - ew, CC.W, ew, ox, oy + dh, dw, canvas.height - (oy + dh));
      }
      if (view.ox > 0.5) {
        ctx.drawImage(bg, 0, 0, ew, CC.H, 0, oy, ox, dh);
        ctx.drawImage(bg, CC.W - ew, 0, ew, CC.H, ox + dw, oy, canvas.width - (ox + dw), dh);
      }
      ctx.imageSmoothingEnabled = false;
    }
    /* 교실 그림 둘레에 아주 옅은 그림자 — 창 비율에 따라 생기는 여백을 정리 */
    if (view.ox > 1 || view.oy > 1) {
      /* 여백과 교실이 만나는 이음새를 아주 옅게 눌러 부드럽게 잇습니다 */
      const bw = Math.min(ox, 60 * dpr);
      const bh = Math.min(oy, 60 * dpr);
      const shade = (x0, y0, x1, y1, w, h, dx, dy) => {
        const g2 = ctx.createLinearGradient(x0, y0, x1, y1);
        g2.addColorStop(0, 'rgba(140,116,86,.15)');
        g2.addColorStop(1, 'rgba(140,116,86,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), w, h);
      };
      if (bw > 1) {
        shade(ox, 0, ox - bw, 0, bw, dh);
        shade(ox + dw, 0, ox + dw + bw, 0, bw, dh);
      }
      if (bh > 1) {
        shade(0, oy, 0, oy - bh, dw, bh);
        shade(0, oy + dh, 0, oy + dh + bh, dw, bh);
      }
      ctx.save();
      ctx.shadowColor = 'rgba(126,104,86,.14)';
      ctx.shadowBlur = 16 * dpr;
      ctx.strokeStyle = 'rgba(255,255,255,0)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 1, oy + 1, dw - 2, dh - 2);
      ctx.restore();
    }
    ctx.setTransform(s, 0, 0, s, ox, oy);
    ctx.imageSmoothingEnabled = false;

    const players = [];
    state.players.forEach(p => {
      if (p.teacher) return;
      players.push(p);
    });

    let teacher = null;
    if (state.started) {
      let tp = null;
      state.players.forEach(p => { if (p.teacher) tp = p; });
      if (tp) {
        teacher = { x: CC.TEACHER.x, y: CC.TEACHER.y, h: 168, v: CC.avatar.teacher(), name: (tp.name || '하니쌤') + ' 선생님' };
      } else if (CC.me && CC.me.teacher) {
        teacher = { x: CC.TEACHER.x, y: CC.TEACHER.y, h: 168, v: CC.avatar.teacher(), name: CC.me.name + ' 선생님' };
      } else {
        teacher = {
          x: CC.TEACHER.x, y: CC.TEACHER.y, h: 168,
          v: CC.avatar.teacher(), name: (CC.settings.teacherName || '하니쌤') + ' 선생님'
        };
      }
    }

    CC.scene.render(ctx, now, {
      players, teacher,
      screen: state.started ? currentScreen() : { mode: 'welcome', sub: '반과 번호를 확인해 주세요' }
    });

    if (state.started && state.mePlayer && !state.mePlayer.teacher) {
      const p = state.mePlayer;
      if (!p.seated) CC.scene.drawName(ctx, p.x, p.y + 22, p.name + ' (나)', { bg: CC.avatar.plate(p.v) });
    }
  }

  /* ══════════════════════════════════════════════════════════
     입력
     ══════════════════════════════════════════════════════════ */
  function toWorld(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left - view.ox) / view.s,
      y: (clientY - r.top - view.oy) / view.s
    };
  }

  function wireCanvas() {
    canvas.addEventListener('pointerdown', (e) => {
      if (!state.started || !state.mePlayer) return;
      const w = toWorld(e.clientX, e.clientY);
      const me = state.mePlayer;

      const hit = CC.scene.hitPlayer(w.x, w.y, Array.from(state.players.values()).filter(p => p !== me && !p.teacher));
      if (hit) {
        hit.showName = true;
        setTimeout(() => { hit.showName = false; }, 2600);
        CC.ui.toast(`${hit.name} · ${hit.num ? hit.num + '번' : ''}`);
        return;
      }

      const desk = CC.player.deskAt(w.x, w.y);
      if (desk) {
        if (me.teacher) { CC.ui.toast(`${desk.num}번 자리`); return; }
        if (desk.num === me.num) {
          CC.player.walkTo(me, desk.x, desk.y + 40, () => {
            CC.player.sit(me, desk);
            CC.player.bubble(me, '내 자리!', 1.8);
            updateActionStates();
            syncMe();
          });
          CC.ui.toast('내 자리로 돌아갈게요');
        } else {
          const nm = CC.className(desk.num) || (desk.num + '번');
          CC.ui.toast(`${nm} 자리예요 (${desk.num}번)`);
          CC.player.walkTo(me, desk.x, desk.y + 50, null);
        }
        return;
      }

      CC.player.walkTo(me, w.x, w.y, null);
      updateActionStates();
    });
  }

  function wireKeys() {
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (CC.ui.modalOpen()) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) {
        e.preventDefault();
        state.keys[k] = true;
      }
      if (state.started && state.mePlayer && !state.mePlayer.teacher) {
        if (k === ' ') { e.preventDefault(); act('hand'); }
        else if (k === 'e') act('sit');
      }
    });
    window.addEventListener('keyup', (e) => {
      state.keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener('blur', () => { state.keys = {}; });
  }

  /* ══════════════════════════════════════════════════════════
     행동
     ══════════════════════════════════════════════════════════ */
  function updateActionStates() {
    const me = state.mePlayer;
    const sit = document.querySelector('.act-sit');
    if (sit && me) sit.classList.toggle('is-on', !!me.seated);
  }

  const ACTIONS = {
    clap: { text: '짝짝짝!', anim: 'clap', dur: 1.3 },
    hi: { text: '안녕하세요!', anim: 'hi', dur: 1.4 },
    hand: { text: '질문 있어요!', anim: 'hand', dur: 2.2 },
    stand: { text: '일어났어요!', anim: 'jump', dur: 0.7 }
  };

  function act(name) {
    const me = state.mePlayer;
    if (!me || !state.started) return;
    if (name === 'sit') {
      const seat = CC.seat(me.num);
      if (!seat) { CC.ui.toast('앉을 자리가 없어요'); return; }
      CC.player.walkTo(me, seat.x, seat.y + 40, () => {
        CC.player.sit(me, seat);
        CC.player.bubble(me, '자리에 앉았어요', 1.8);
        CC.sfx.pop();
        updateActionStates();
        syncMe();
        CC.rt.sendAct('자리에 앉았어요', null);
      });
      return;
    }
    if (name === 'stand') {
      CC.player.stand(me);
      updateActionStates();
    }
    const a = ACTIONS[name];
    if (!a) return;
    CC.player.bubble(me, a.text, 2.2);
    CC.player.animate(me, a.anim, a.dur);
    if (name === 'clap' || name === 'hi') CC.sfx.pop();
    if (name === 'hand') CC.sfx.tick();
    CC.rt.sendAct(a.text, a.anim);
    syncMe();
  }
  APP.act = act;

  /* ══════════════════════════════════════════════════════════
     UI 연결
     ══════════════════════════════════════════════════════════ */
  function updateSoundBtn() {
    const b = document.getElementById('btn-sound');
    if (b) {
      b.textContent = CC.sfx.isOn() ? '♪' : '✕';
      b.title = CC.sfx.isOn() ? '소리 끄기' : '소리 켜기';
    }
  }

  function wireUI() {
    const $ = (id) => document.getElementById(id);

    $('scoreboard').onclick = () => { CC.sfx.click(); CC.ui.rosterModal(); };
    $('btn-class').onclick = () => {
      CC.sfx.click();
      /* 선생님은 반 이동 창, 학생은 기존 출석 명단(읽기 전용) */
      if (CC.me && CC.me.teacher) CC.ui.classModal();
      else CC.ui.rosterModal();
    };
    $('btn-me').onclick = () => { CC.sfx.click(); CC.ui.avatarModal(); };
    $('btn-avatar').onclick = () => { CC.sfx.click(); CC.ui.avatarModal(); };
    $('btn-roster').onclick = () => { CC.sfx.click(); CC.ui.rosterModal(); };
    $('btn-teacher').onclick = () => { CC.sfx.click(); CC.ui.teacherModal(); };
    $('btn-supabase').onclick = () => { CC.sfx.click(); CC.ui.teacherModal(); };

    $('btn-sound').onclick = () => {
      const on = !CC.sfx.isOn();
      CC.sfx.enabled(on);
      CC.saveSettings({ sound: on });
      updateSoundBtn();
      if (on) CC.sfx.pop();
    };

    $('btn-exit').onclick = () => {
      if (!state.started) return;
      CC.sfx.click();
      CC.rt.stop();
      /* [✕ 교실 나가기] — 이때만 로그인 세션을 지웁니다 (새로고침해도 다시 입장 화면) */
      CC.session.clear();
      state.started = false;
      state.players.clear();
      state.mePlayer = null;
      CC.me = null;
      if (CC.games.race && CC.games.race.reset) CC.games.race.reset();
      else { CC.race.mode = 'idle'; }
      const login = document.getElementById('login');
      if (login) login.classList.remove('hide');
      CC.ui.updateCounts(0, CC.classTotal());
      CC.ui.toast('교실에서 나왔어요');
    };

    $('btn-demo').onclick = () => {
      CC.sfx.click();
      const url = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          () => CC.ui.toast('초대 링크를 복사했어요!'),
          () => CC.ui.toast('주소: ' + url)
        );
      } else CC.ui.toast('주소: ' + url);
    };

    document.querySelectorAll('.game-card').forEach(card => {
      card.onclick = () => {
        CC.sfx.click();
        const g = card.dataset.game;
        if (g === 'typing') CC.games.typing.open();
        else if (g === 'coding') CC.games.coding.open();
        else if (g === 'mouse') CC.games.mouse.open();
        else if (g === 'race') CC.games.race.open();
        else if (g === 'earth') CC.games.earth.open();
      };
    });

    document.querySelectorAll('.act').forEach(btn => {
      btn.onclick = () => {
        CC.sfx.click();
        act(btn.dataset.act);
      };
    });
  }

  /* ── 전역 오류 표시 ───────────────────────────────────── */
  /* 외부 CDN 스크립트(교차 출처)의 오류는 내용이 'Script error.'로만 보입니다.
     탭이 백그라운드로 갈 때 실시간 소켓이 잠시 끊기며 나는 오류처럼,
     학생 화면에 보여 줄 필요가 없는 것은 기록만 하고 표시하지 않습니다. */
  function isOpaque(errText) {
    const t = String(errText || '').trim();
    return t === 'Script error.' || t === 'Script error' || t === 'null' || t === 'undefined';
  }
  window.addEventListener('error', (e) => {
    (window.__ccErrors = window.__ccErrors || []).push(String(e.message));
    if (isOpaque(e.message) || !e.filename) return;
    const bar = document.getElementById('errbar');
    if (!bar) return;
    bar.hidden = false;
    bar.textContent = '⚠ ' + (e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + (e.lineno || 0);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const msg = e.reason && e.reason.message ? e.reason.message : e.reason;
    (window.__ccErrors = window.__ccErrors || []).push(String(msg));
    if (isOpaque(msg)) return;
    const bar = document.getElementById('errbar');
    if (!bar) return;
    bar.hidden = false;
    bar.textContent = '⚠ ' + msg;
  });

  /* ══════════════════════════════════════════════════════════
     시작
     ══════════════════════════════════════════════════════════ */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => APP.init());
  } else {
    APP.init();
  }
})();
