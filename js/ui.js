/* ══════════════════════════════════════════════════════════════
   ui.js — v3 모달 · 출석 명단 · 아바타(스프라이트) · 교사 설정 · 토스트
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const UI = (CC.ui = {});

  /* ── 토스트 ───────────────────────────────────────────── */
  let toastTimer = null;
  UI.toast = function (msg, ms) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms || 2200);
  };

  /* ── 모달 ─────────────────────────────────────────────── */
  let cur = null;
  UI.modalOpen = () => !!cur;

  UI.openModal = function (opts) {
    const o = opts || {};
    const root = document.getElementById('modal-root');
    UI.closeModal(true);
    root.classList.add('open');
    root.innerHTML = `
      <div class="backdrop">
        <div class="modal modal--${o.size || 'md'}" role="dialog" aria-label="${CC.esc(o.title || '')}">
          <div class="modal-head">
            <div class="m-ico">${o.icon || '★'}</div>
            <div><h2>${CC.esc(o.title || '')}</h2>${o.sub ? `<p>${CC.esc(o.sub)}</p>` : ''}</div>
            <div class="spacer"></div>
            <button class="modal-close" aria-label="닫기">✕</button>
          </div>
          <div class="modal-body">${o.body || ''}</div>
          ${o.foot ? `<div class="modal-foot">${o.foot}</div>` : ''}
        </div>
      </div>`;
    cur = o;
    const backdrop = root.querySelector('.backdrop');
    const closeBtn = root.querySelector('.modal-close');
    closeBtn.onclick = () => { CC.sfx.click(); UI.closeModal(); };
    backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) UI.closeModal(); });
    document.addEventListener('keydown', onKey);
    if (o.onMount) {
      try { o.onMount(root.querySelector('.modal'), () => UI.closeModal()); }
      catch (e) {
        console.warn('modal mount', e);
        (window.__ccErrors = window.__ccErrors || []).push('mount: ' + (e && e.message ? e.message : e) + ' | ' + String(e && e.stack || '').split('\n').slice(0,3).join(' >> '));
        const bar = document.getElementById('errbar');
        if (bar) { bar.hidden = false; bar.textContent = '⚠ mount: ' + (e && e.message ? e.message : e); }
      }
    }
    return root;
  };

  function onKey(e) { if (e.key === 'Escape') UI.closeModal(); }

  UI.closeModal = function (silent) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const prev = cur;
    cur = null;
    document.removeEventListener('keydown', onKey);
    if (prev && prev.onClose) { try { prev.onClose(); } catch (e) {} }
    root.classList.remove('open');
    root.innerHTML = '';
  };

  /* ── 헤더 / 사이드바 갱신 ─────────────────────────────── */
  UI.renderMe = function () {
    const me = CC.me;
    if (!me) return;
    const nameEl = document.getElementById('me-name');
    const seatEl = document.getElementById('me-seat');
    const meta = document.getElementById('me-meta');
    if (nameEl) nameEl.textContent = me.name;
    const cls = CC.roster.activeClass || '';
    if (seatEl) seatEl.textContent = me.teacher ? '선생님' : (me.num ? me.num + '번' : '-');
    if (meta) meta.textContent = `${cls} · ${me.teacher ? '선생님' : (me.num ? me.num + '번' : '-')} · ${me.name}`;
    const cn = document.getElementById('class-name');
    if (cn) cn.textContent = cls;
    /* 상단 반 표시: 선생님이면 '반 이동' 안내 + ▾ 표시, 학생은 그대로 */
    const clsBtn = document.getElementById('btn-class');
    if (clsBtn) clsBtn.title = me.teacher ? '반 이동 · 출석 명단 (선생님)' : '우리 반 · 출석 명단';
    const caret = document.getElementById('class-caret');
    if (caret) caret.hidden = !me.teacher; /* 학생에게는 반 이동 표시가 보이지 않음 */

    const c1 = document.getElementById('mini-avatar');
    if (c1) CC.avatar.paintBust(c1, me.v, {});
    const actSit = document.querySelector('.act-sit');
    if (actSit) actSit.classList.toggle('is-on', !!me.seated);
  };

  /* 출석 전광판: 출석 N명 / 전체 T명 · 결석 M명 */
  UI.updateCounts = function (present, total) {
    const t = Math.max(0, total | 0);
    const p = CC.clamp(present | 0, 0, t);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('sb-present', p);
    set('sb-total', t);
    set('sb-absent', Math.max(0, t - p));
    const rc = document.getElementById('roster-count');
    if (rc) rc.textContent = p + ' / ' + t;
  };

  UI.updateConn = function () {
    const dot = document.getElementById('conn-dot');
    const mode = document.getElementById('conn-mode');
    const desc = document.getElementById('conn-desc');
    const loginDot = document.getElementById('login-dot');
    const loginStatus = document.getElementById('login-status');
    const live = CC.rt.mode() === 'supabase' && CC.rt.connected();
    const local = CC.rt.mode() === 'local';
    if (dot) dot.className = 'dot ' + (live ? 'live' : (local ? 'on' : ''));
    if (loginDot) loginDot.className = 'dot ' + (live ? 'live' : 'on');
    if (mode) mode.textContent = live ? '실시간 연결' : (local ? '로컬 데모' : '연결 대기');
    const peers = CC.rt.peerCount();
    if (desc) desc.textContent = live
      ? `친구 ${peers}명 접속 · 실시간`
      : `친구 ${peers}명 접속 · 내 자리 ${CC.me && CC.me.num ? CC.me.num + '번' : '-'}`;
    if (loginStatus) loginStatus.textContent = live
      ? '실시간으로 연결되어 있어요'
      : '로컬 데모 모드로 바로 시작할 수 있어요';
  };

  /* 명단을 서버(Supabase)에서 불러오는 상태 — 로그인 화면 아래 한 줄 */
  UI.renderRosterStatus = function () {
    const el = document.getElementById('login-roster');
    if (!el) return;
    const s = (CC.app && CC.app.rosterState) || { loaded: false, source: 'loading' };
    let text;
    if (!s.loaded) text = '명단을 서버에서 불러오는 중…';
    else if (s.source === 'server') text = '서버에 저장된 명단을 불러왔어요 · 모든 PC가 같은 명단을 봅니다';
    else if (s.source === 'empty') text = '서버에 저장된 명단이 아직 없어요 · 지금은 기본 데모 명단으로 시작합니다';
    else text = '서버 명단을 불러오지 못했어요(' + (s.error || '연결 실패') + ') · 이 PC의 명단으로 시작합니다';
    el.textContent = text;
    el.dataset.state = s.loaded ? (s.source || 'local') : 'loading';
  };

  /* ══════════════════════════════════════════════════════════
     출석 명단
     ══════════════════════════════════════════════════════════ */
  /* 선생님인지 (교실 안에서만) */
  UI.isTeacher = function () { return !!(CC.me && CC.me.teacher); };

  UI.rosterModal = function () {
    const isTeacher = UI.isTeacher();
    const list = CC.classList(CC.roster.activeClass);
    const present = CC.app.presentSet();
    const meNum = CC.me ? CC.me.num : 0;
    const on = list.filter(s => present.has(s.num)).length;

    const grid = list.map(s => {
      const isOn = present.has(s.num);
      return `<div class="stu ${isOn ? 'on' : 'off'} ${s.num === meNum ? 'me' : ''}">
        <span class="n">${s.num}</span>
        <span class="nm">${CC.esc(s.name)}</span>
        <span class="st"></span>
      </div>`;
    }).join('');

    /* 선생님에게만 보이는 도구 줄 (학생 화면에는 나오지 않음) */
    const options = Object.keys(CC.roster.classes).map(id =>
      `<option value="${CC.esc(id)}" ${id === CC.roster.activeClass ? 'selected' : ''}>${CC.esc(id)}</option>`
    ).join('');
    const tools = isTeacher ? `
      <div class="roster-tools" id="roster-tools">
        <span class="rt-badge">선생님</span>
        <div class="selectwrap rt-sel"><select id="rm-class" aria-label="반 선택">${options}</select></div>
        <button class="btn btn-sm btn-sky" id="rm-go">반 이동</button>
        <span class="spacer"></span>
        <button class="btn btn-sm btn-lav" id="rm-edit">✎ 명단 수정</button>
        <button class="btn btn-sm btn-yellow" id="rm-setup">▤ 교사 설정</button>
      </div>` : '';

    const html = `
      ${tools}
      <div class="roster-bar">
        <span>출석 <b>${on}명</b></span>
        <span class="rb-absent">결석 <b>${list.length - on}명</b></span>
        <span class="rb-total">전체 <b>${list.length}명</b></span>
        <span class="spacer"></span>
        ${isTeacher ? '<button class="att-reset" id="rm-att-reset" title="오늘 출석을 모두 지우고 다시 셉니다">↺ 출석 초기화</button>' : ''}
        <span class="rb-class">${CC.esc(CC.roster.activeClass)}</span>
      </div>
      <div class="roster-grid">${grid}</div>
      <div class="legend">
        <span><i class="l-on"></i>출석 (접속 중)</span>
        <span><i class="l-off"></i>결석</span>
        <span><i class="l-me"></i>내 자리</span>
      </div>`;

    UI.openModal({
      icon: '▦', title: '출석 명단', sub: `${CC.roster.activeClass} · ${list.length}명`,
      size: 'md', body: html,
      foot: `<span class="grow" style="font-size:10px;color:#6B5C88">친구가 접속하면 자동으로 출석으로 바뀝니다</span>
             <button class="btn btn-sm btn-gray" onclick="CC.ui.closeModal()">닫기</button>`,
      onMount(root) {
        if (!isTeacher) return;
        const sel = root.querySelector('#rm-class');
        /* 출석 초기화 — 한 번 더 눌러야 지워집니다(실수 방지) */
        const attBtn = root.querySelector('#rm-att-reset');
        if (attBtn) {
          let armed = false, tmr = null;
          attBtn.onclick = () => {
            if (!armed) {
              armed = true;
              attBtn.classList.add('is-armed');
              attBtn.textContent = '한 번 더 누르면 초기화';
              clearTimeout(tmr);
              tmr = setTimeout(() => {
                armed = false;
                attBtn.classList.remove('is-armed');
                attBtn.textContent = '↺ 출석 초기화';
              }, 2600);
              return;
            }
            armed = false;
            clearTimeout(tmr);
            CC.attendance.clear(CC.roster.activeClass);
            /* 같은 반 학생 화면에도 초기화를 알립니다 */
            CC.rt.send('attendance', { classId: CC.roster.activeClass, reset: true });
            CC.ui.updateCounts(CC.app.presentSet().size, CC.classTotal());
            CC.sfx.pop();
            UI.toast('오늘 ' + CC.roster.activeClass + ' 출석을 초기화했어요');
            UI.rosterModal();
          };
        }
        const go = () => {
          const id = sel.value;
          if (id === CC.roster.activeClass) { UI.closeModal(); UI.toast(`지금 ${id} 교실이에요`); return; }
          const res = CC.app.switchClass(id);
          if (res && res.ok) {
            CC.sfx.cheer();
            UI.toast(`'${res.classId}' 교실로 이동했어요 · ${CC.classTotal(res.classId)}명`, 2800);
            UI.rosterModal();          /* 새 반 명단으로 다시 열기 */
          } else {
            CC.sfx.err();
            UI.toast('반을 옮기지 못했어요');
          }
        };
        root.querySelector('#rm-go').onclick = go;   /* 고른 뒤 [반 이동]을 눌러야 바뀝니다 (실수 방지) */
        root.querySelector('#rm-edit').onclick = () => { CC.sfx.click(); UI.rosterEditModal(); };
        root.querySelector('#rm-setup').onclick = () => { CC.sfx.click(); UI.teacherModal(); };
      }
    });
  };

  /* ════════════════════════════════════════════════════════
     반 이동 (선생님 전용) — 교실을 나가지 않고 다른 반으로
     ════════════════════════════════════════════════════════ */
  UI.classModal = function () {
    if (!UI.isTeacher()) return UI.rosterModal();
    const ids = Object.keys(CC.roster.classes);
    const cur = CC.roster.activeClass;
    const rows = ids.map(id => {
      const list = CC.classList(id);
      const range = list.length
        ? `${CC.esc(list[0].name)} ~ ${CC.esc(list[list.length - 1].name)}`
        : '등록된 명단 없음';
      return `<button class="class-pick ${id === cur ? 'is-on' : ''}" data-cls="${CC.esc(id)}">
        <span class="cp-ico">▣</span>
        <span class="cp-txt"><b>${CC.esc(id)}</b><i>${list.length}명 · ${range}</i></span>
        ${id === cur ? '<span class="cp-now">지금</span>' : '<span class="cp-go">›</span>'}
      </button>`;
    }).join('');

    const html = `
      <div class="hint-box" style="margin-bottom:10px">
        지금 <b>${CC.esc(cur)}</b> 교실에 있어요. 다른 반을 누르면 <b>좌석 · 출석 명단 · 상단 반 이름 · 실시간 연결</b>이
        그 반 기준으로 바로 바뀝니다. <b>교실을 나갔다 들어오지 않아도 돼요.</b>
      </div>
      <div class="class-list">${rows}</div>`;

    UI.openModal({
      icon: '▣', title: '반 이동', sub: `선생님 전용 · 등록된 반 ${ids.length}개`, size: 'sm', body: html,
      foot: `<span class="grow" style="font-size:10px;color:#6B5C88">학생 화면·명단은 바뀌지 않아요</span>
             <button class="btn btn-sm btn-yellow" id="cm-setup">▤ 교사 설정</button>
             <button class="btn btn-sm btn-gray" onclick="CC.ui.closeModal()">닫기</button>`,
      onMount(root) {
        root.querySelectorAll('.class-pick').forEach(btn => {
          btn.onclick = () => {
            const id = btn.dataset.cls;
            if (id === CC.roster.activeClass) { CC.sfx.click(); UI.closeModal(); return; }
            const res = CC.app.switchClass(id);
            if (!res || !res.ok) { CC.sfx.err(); UI.toast('반을 옮기지 못했어요'); return; }
            CC.sfx.cheer();
            UI.closeModal();
            UI.toast(`'${id}' 교실로 이동했어요 · ${CC.classTotal(id)}명`, 2800);
          };
        });
        root.querySelector('#cm-setup').onclick = () => { CC.sfx.click(); UI.teacherModal(); };
      }
    });
  };

  /* ════════════════════════════════════════════════════════
     출석 명단 인라인 수정 (선생님 전용)
     · 번호별 이름 고치기 · 학생 추가 · 삭제 → [저장]
     · 저장하면 이 PC(localStorage) + Supabase(classroom_rosters) +
       같은 반 학생 화면(실시간)에 바로 반영됩니다.
     · 엑셀 업로드는 기존 [교사 설정] 창으로 그대로 이어집니다.
     ════════════════════════════════════════════════════════ */
  UI.rosterEditModal = function () {
    if (!UI.isTeacher()) return;              /* 학생에게는 열리지 않음 */
    const classId = CC.roster.activeClass;
    const cls = CC.roster.classes[classId];
    if (!cls) { UI.toast('명단을 찾지 못했어요'); return; }
    const draft = CC.classList(classId).map(s => ({ num: s.num, name: s.name }));

    const html = `
      <div class="roster-bar" style="margin-bottom:10px">
        <span>반 <b style="color:#8A5C10">${CC.esc(classId)}</b></span>
        <span class="rb-total">학생 <b id="re-count">${draft.length}명</b></span>
        <span class="spacer"></span>
        <span class="rb-class">번호 = 자리 번호</span>
      </div>
      <div class="re-head"><span>번호</span><span>이름</span><span>자리</span><span></span></div>
      <div class="re-rows" id="re-rows"></div>
      <div class="row-inline" style="margin-top:9px">
        <button class="btn btn-sm btn-sky" id="re-add">＋ 학생 추가</button>
        <button class="btn btn-sm btn-yellow" id="re-upload">▦ 엑셀·CSV로 한꺼번에 올리기</button>
      </div>
      <div class="hint-box" style="margin-top:9px">
        이름을 고치거나 <b>＋ 학생 추가</b>로 빈 번호를 채운 뒤 <b>[저장]</b>을 누르면
        <b>좌석과 출석 전광판</b>에 바로 반영되고, <b>서버(classroom_rosters)</b>에도 저장되어 모든 학생 PC가 같은 명단을 봐요.
        이름을 비우면 그 학생은 명단에서 빠집니다.
      </div>`;

    UI.openModal({
      icon: '✎', title: '출석 명단 수정', sub: `${classId} · 선생님 전용`, size: 'md', body: html,
      foot: `<span class="grow" style="font-size:10px;color:#6B5C88">저장하면 모든 학생 PC에 바로 반영돼요</span>
             <button class="btn btn-sm btn-gray" id="re-cancel">취소</button>
             <button class="btn btn-sm btn-mint" id="re-save">저장</button>`,
      onMount(root) {
        const rowsEl = root.querySelector('#re-rows');
        const countEl = root.querySelector('#re-count');

        const sync = () => {
          const ins = rowsEl.querySelectorAll('.re-in');
          draft.forEach((s, i) => { if (ins[i]) s.name = ins[i].value; });
        };
        const nextNum = () => {
          const used = new Set(draft.map(s => s.num));
          for (let i = 1; i <= CC.MAX_SEAT; i++) if (!used.has(i)) return i;
          return draft.reduce((m, s) => Math.max(m, s.num), 0) + 1;
        };
        const render = () => {
          rowsEl.innerHTML = draft.map((s, i) => {
            const seat = (s.num >= 1 && s.num <= CC.MAX_SEAT) ? '자리 ' + s.num : '통로';
            return `<div class="re-row" data-i="${i}">
              <span class="re-n">${s.num}</span>
              <input class="re-in" maxlength="12" value="${CC.esc(s.name)}" placeholder="이름" aria-label="${s.num}번 이름">
              <span class="re-seat">${seat}</span>
              <button class="re-del" data-i="${i}" title="${s.num}번 삭제" aria-label="${s.num}번 삭제">✕</button>
            </div>`;
          }).join('') || '<div class="hint-box">학생이 없어요. <b>＋ 학생 추가</b>로 명단을 만들어 보세요.</div>';
          if (countEl) countEl.textContent = draft.length + '명';
          rowsEl.querySelectorAll('.re-del').forEach(b => {
            b.onclick = () => { sync(); draft.splice(parseInt(b.dataset.i, 10), 1); CC.sfx.click(); render(); };
          });
        };
        render();

        root.querySelector('#re-add').onclick = () => {
          sync();
          draft.push({ num: nextNum(), name: '' });
          CC.sfx.click();
          render();
          const ins = rowsEl.querySelectorAll('.re-in');
          const last = ins[ins.length - 1];
          if (last) last.focus();
        };
        root.querySelector('#re-upload').onclick = () => { CC.sfx.click(); UI.teacherModal(); };
        root.querySelector('#re-cancel').onclick = () => { CC.sfx.click(); UI.rosterModal(); };

        root.querySelector('#re-save').onclick = async () => {
          sync();
          const students = [];
          const seen = new Set();
          draft.forEach(s => {
            const name = String(s.name == null ? '' : s.name).trim().slice(0, 12);
            if (!name || seen.has(s.num)) return;
            seen.add(s.num);
            students.push({ num: s.num, name });
          });
          if (!students.length) {
            CC.sfx.err();
            UI.toast('이름을 하나 이상 입력해 주세요');
            return;
          }
          students.sort((a, b) => a.num - b.num);

          const target = CC.roster.classes[classId];
          const beforeCount = target.students.length;
          target.students = students;
          target.teacher = CC.settings.teacherName || target.teacher;
          CC.saveRoster();                                  /* ① 이 PC 저장 */

          /* ② 같은 반 학생 화면에 바로 알림 (실시간) */
          CC.rt.send('roster', { roster: CC.roster, classes: { [classId]: target }, activeClass: classId });
          if (CC.app.rosterState) CC.app.rosterState = { loaded: true, source: 'server', error: '' };
          if (CC.app.onRosterChange) CC.app.onRosterChange();   /* 좌석·전광판 */
          if (CC.app.refreshLoginSelect) CC.app.refreshLoginSelect();
          if (CC.app.refreshLoginNote) CC.app.refreshLoginNote();

          /* ③ Supabase 서버 저장 (모든 PC 공통) */
          const btn = root.querySelector('#re-save');
          btn.disabled = true;
          btn.textContent = '저장하는 중…';
          const res = await CC.rosterDB.save(CC.roster);
          btn.disabled = false;
          btn.textContent = '저장';
          UI.renderRosterStatus();

          if (res && res.ok) {
            CC.sfx.cheer();
            UI.toast(`명단을 저장했어요 · ${classId} ${students.length}명 (좌석·전광판 반영)` +
              (beforeCount !== students.length ? ` · ${beforeCount}→${students.length}명` : ''), 3200);
          } else {
            CC.sfx.pop();
            UI.toast('이 PC에는 저장했지만 서버 저장에 실패했어요 — ' + CC.rosterDB.message(res), 4200);
          }
          UI.rosterModal();      /* 저장된 명단으로 다시 보기 */
        };

        const first = rowsEl.querySelector('.re-in');
        if (first) setTimeout(() => first.focus(), 40);
      }
    });
  };

  /* ══════════════════════════════════════════════════════════
     아바타 꾸미기 — 얼굴 · 머리 · 옷 · 신발 · 악세사리를 자유롭게
     ══════════════════════════════════════════════════════════ */
  const AV_GROUPS = {
    face: [
      { key: 'skin', label: '피부톤', kind: 'color', list: 'SKINS' },
      { key: 'face', label: '표정', kind: 'part', list: 'FACES' }
    ],
    hair: [
      { key: 'hair', label: '헤어스타일', kind: 'part', list: 'HAIRS' },
      { key: 'hairColor', label: '머리 색', kind: 'color', list: 'HAIR_COLORS' }
    ],
    outfit: [
      { key: 'outfit', label: '옷 스타일', kind: 'part', list: 'OUTFITS' },
      { key: 'outfitColor', label: '옷 색', kind: 'color', list: 'OUTFIT_COLORS' }
    ],
    shoes: [
      { key: 'shoes', label: '신발', kind: 'part', list: 'SHOES' },
      { key: 'shoeColor', label: '신발 색', kind: 'color', list: 'SHOE_COLORS' }
    ],
    extra: [
      { key: 'hat', label: '머리장식', kind: 'part', list: 'HATS' },
      { key: 'glasses', label: '안경', kind: 'part', list: 'GLASSES' },
      { key: 'bag', label: '가방 · 소품', kind: 'part', list: 'BAGS' },
      { key: 'plate', label: '이름표 색', kind: 'plate', list: 'PLATES' }
    ]
  };
  const AV_TAB_NAMES = { face: '얼굴', hair: '머리', outfit: '옷', shoes: '신발', extra: '악세사리' };
  const AV_TAB_ICONS = { face: '🙂', hair: '💇', outfit: '👕', shoes: '👟', extra: '🎀' };

  function avMiniCanvas(v, w, hh, bust) {
    const cv = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hh * dpr);
    cv.style.width = w + 'px';
    cv.style.height = hh + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (bust) {
      const H2 = hh / 0.62;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, hh); ctx.clip();
      CC.avatar.draw(ctx, { x: w / 2, y: hh + 0.40 * H2, h: H2, v, pose: 'stand', dir: 'front', t: 0 });
      ctx.restore();
      return cv;
    }
    const H2 = Math.min(hh * 0.97, w * 2.2);
    CC.avatar.draw(ctx, { x: w / 2, y: hh * 0.99, h: H2, v, pose: 'stand', dir: 'front', t: 0 });
    return cv;
  }

  UI.avatarModal = function () {
    const AV = CC.avatar;
    const draft = AV.norm(CC.me ? CC.me.v : CC.myAvatar);
    let dir = 'front';

    const html = `
      <div class="av2">
        <div class="av2-prev">
          <div class="av2-stage"><canvas id="av-canvas"></canvas></div>
          <div class="av2-label" id="av-label">미리보기</div>
          <div class="av2-tools">
            <button class="av2-tool" id="av-flip" title="뒷모습 보기">↻ 뒷모습</button>
            <button class="av2-tool" id="av-random" title="무작위로 꾸며 보기">🎲 랜덤</button>
          </div>
        </div>
        <div class="av2-side">
          <div class="av2-tabs" id="av-tabs">
            ${Object.keys(AV_GROUPS).map((k, i) =>
              `<button class="av2-tab ${i === 0 ? 'is-on' : ''}" data-tab="${k}">
                 <span>${AV_TAB_ICONS[k]}</span>${AV_TAB_NAMES[k]}</button>`).join('')}
          </div>
          <div class="av2-pane" id="av-pane"></div>
        </div>
      </div>`;

    UI.openModal({
      icon: '★', title: '아바타 꾸미기',
      sub: '얼굴 · 머리 · 옷 · 신발 · 악세사리를 내 마음대로',
      size: 'md', body: html,
      foot: `<span class="grow" style="font-size:10.5px;color:#6B5C88">저장하면 교실 · 친구 화면 · 내 이름표에 바로 반영돼요</span>
             <button class="btn btn-sm btn-gray" id="av-cancel">취소</button>
             <button class="btn btn-sm btn-coral" id="av-save">저장</button>`,
      onMount(root) {
        const cv = root.querySelector('#av-canvas');
        const label = root.querySelector('#av-label');
        const pane = root.querySelector('#av-pane');
        let tab = 'face';

        const drawPreview = () => {
          AV.paintPreview(cv, draft, { dir, shadow: true });
          try {
            const ctx = cv.getContext('2d');
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const w = cv.clientWidth || cv.width / dpr;
            const hh = cv.clientHeight || cv.height / dpr;
            CC.scene.drawName(ctx, w / 2, hh - 24, CC.me ? CC.me.name : '내 이름',
              { bg: AV.plate(draft), size: 11 });
            ctx.restore();
          } catch (e) { /* 이름표 미리보기는 실패해도 괜찮아요 */ }
          label.textContent = AV.label(draft) + (dir === 'back' ? ' · 뒷모습' : '');
        };

        const renderPane = () => {
          const groups = AV_GROUPS[tab] || [];
          pane.innerHTML = groups.map(g => {
            const list = AV[g.list];
            const items = list.map(o => {
              const on = draft[g.key] === o.id;
              if (g.kind === 'part') {
                const v = Object.assign({}, draft, { [g.key]: o.id });
                return { id: o.id, name: o.name, ico: o.ico, on, v };
              }
              return { id: o.id, name: o.name, color: o.color, c: o.c, on };
            });
            if (g.kind === 'part') {
              return `<div class="av2-group"><b>${g.label}</b>
                <div class="av2-opts">${items.map(it =>
                  `<button class="av2-opt ${it.on ? 'is-on' : ''}" data-key="${g.key}" data-val="${it.id}" title="${CC.esc(it.name)}">
                     <span class="av2-ico" data-vid="${it.id}"></span>
                     <span class="av2-optx">${it.ico ? it.ico + ' ' : ''}${CC.esc(it.name)}</span>
                   </button>`).join('')}</div></div>`;
            }
            const cls = g.kind === 'plate' ? 'av2-swatches av2-swatches--plate' : 'av2-swatches';
            return `<div class="av2-group"><b>${g.label}</b>
              <div class="${cls}">${items.map(it =>
                `<button class="av2-sw ${it.on ? 'is-on' : ''}" data-key="${g.key}" data-val="${it.id}"
                   style="background:${it.color || it.c}" title="${CC.esc(it.name)}" aria-label="${CC.esc(it.name)}">
                   <span>${CC.esc(it.name)}</span></button>`).join('')}</div></div>`;
          }).join('');
          /* 파츠 미리보기 그림 채우기 */
          const groupsEl = pane.querySelectorAll('.av2-group');
          groups.forEach((g, gi) => {
            if (g.kind !== 'part') return;
            const btnEls = groupsEl[gi].querySelectorAll('.av2-opt');
            btnEls.forEach(btn => {
              const key = btn.dataset.key, val = btn.dataset.val;
              const v = Object.assign({}, draft, { [key]: val });
              const holder = btn.querySelector('.av2-ico');
              holder.innerHTML = '';
              const bust = (key === 'face' || key === 'hair' || key === 'hat' || key === 'glasses');
              holder.appendChild(avMiniCanvas(v, bust ? 52 : 46, bust ? 58 : 62, bust));
            });
          });
        };

        const refresh = () => {
          pane.querySelectorAll('.av2-opt').forEach(x => {
            x.classList.toggle('is-on', draft[x.dataset.key] === x.dataset.val);
          });
          pane.querySelectorAll('.av2-sw').forEach(x => {
            x.classList.toggle('is-on', draft[x.dataset.key] === x.dataset.val);
          });
          drawPreview();
        };

        pane.addEventListener('click', (e) => {
          const btn = e.target.closest('.av2-opt, .av2-sw');
          if (!btn) return;
          draft[btn.dataset.key] = btn.dataset.val;
          CC.sfx.click();
          renderPane();       /* 파츠 그림도 새 조합으로 다시 */
          drawPreview();
        });

        root.querySelectorAll('.av2-tab').forEach(t => {
          t.onclick = () => {
            tab = t.dataset.tab;
            CC.sfx.click();
            root.querySelectorAll('.av2-tab').forEach(x => x.classList.toggle('is-on', x === t));
            renderPane();
          };
        });

        root.querySelector('#av-flip').onclick = () => {
          dir = dir === 'front' ? 'back' : 'front';
          root.querySelector('#av-flip').textContent = dir === 'front' ? '↻ 뒷모습' : '↻ 앞모습';
          CC.sfx.click();
          drawPreview();
        };

        root.querySelector('#av-random').onclick = () => {
          const pick = (a) => a[CC.randInt(0, a.length - 1)].id;
          draft.skin = pick(AV.SKINS);
          draft.face = pick(AV.FACES);
          draft.hair = pick(AV.HAIRS);
          draft.hairColor = pick(AV.HAIR_COLORS);
          draft.outfit = pick(AV.OUTFITS);
          draft.outfitColor = pick(AV.OUTFIT_COLORS);
          draft.shoes = pick(AV.SHOES);
          draft.shoeColor = pick(AV.SHOE_COLORS);
          draft.hat = pick(AV.HATS);
          draft.glasses = pick(AV.GLASSES);
          draft.bag = pick(AV.BAGS);
          CC.sfx.pop();
          renderPane();
          drawPreview();
        };

        root.querySelector('#av-cancel').onclick = () => { CC.sfx.click(); UI.closeModal(); };
        root.querySelector('#av-save').onclick = () => {
          CC.sfx.pop();
          const saved = AV.norm(draft);
          /* 교실 캔버스 · 상단 미니 아바타 · 실시간 친구 화면에 한 번에 반영 */
          if (CC.app && CC.app.applyMyAvatar) CC.app.applyMyAvatar(saved);
          else { CC.saveAvatar(saved); UI.renderMe(); }
          UI.closeModal();
          UI.toast('아바타를 저장했어요!');
        };

        renderPane();
        setTimeout(drawPreview, 20);
        /* 창 크기가 바뀌어도 미리보기 비율 유지 */
        setTimeout(drawPreview, 120);
      }
    });
  };

  /* ══════════════════════════════════════════════════════════
     교사 설정
     ══════════════════════════════════════════════════════════ */
  UI.teacherModal = function () {
    if (CC.me && CC.me.teacher) return openTeacher();
    const html = `
      <div class="hint-box" style="margin-bottom:9px">교사 설정은 <b>선생님만</b> 사용할 수 있어요. 비밀번호를 입력해 주세요.</div>
      <label class="field"><span>교사 비밀번호</span>
        <input id="tp-pw" type="password" placeholder="기본 비밀번호 1234" maxlength="20">
      </label>
      <p class="login-err" id="tp-err" hidden>비밀번호가 달라요. 다시 확인해 주세요.</p>`;
    UI.openModal({
      icon: '▤', title: '교사 설정', sub: '선생님 확인이 필요해요', size: 'sm', body: html,
      foot: `<span class="grow"></span><button class="btn btn-sm btn-gray" id="tp-cancel">취소</button><button class="btn btn-sm btn-lav" id="tp-go">확인</button>`,
      onMount(root) {
        const go = () => {
          const v = root.querySelector('#tp-pw').value;
          if (v === CC.settings.teacherPw) {
            CC.sfx.pop();
            UI.closeModal();
            setTimeout(openTeacher, 60);
          } else {
            CC.sfx.err();
            root.querySelector('#tp-err').hidden = false;
          }
        };
        root.querySelector('#tp-go').onclick = go;
        root.querySelector('#tp-pw').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        root.querySelector('#tp-cancel').onclick = () => UI.closeModal();
        setTimeout(() => root.querySelector('#tp-pw').focus(), 60);
      }
    });
  };

  function openTeacher() {
    const S = CC.settings;
    const list = CC.classList(CC.roster.activeClass);
    const html = `
      <div class="tset-tabs">
        <button class="tset-tab is-on" data-p="roster">▦ 명단 (엑셀 업로드)</button>
        <button class="tset-tab" data-p="pw">▤ 비밀번호</button>
        <button class="tset-tab" data-p="net">◈ 실시간 연결</button>
        <button class="tset-tab" data-p="etc">⚙ 기타</button>
      </div>

      <div class="tset-pane is-on" data-pane="roster">
        <div class="upload-zone" id="up-zone">
          <span class="uz-ico">▦</span>
          <b>엑셀 파일을 끌어다 놓거나 클릭하세요</b>
          <i>.xlsx · .xls · .csv — 첫 줄에 <code>반</code>, <code>번호</code>, <code>이름</code></i>
          <input type="file" id="up-file" accept=".xlsx,.xls,.csv" hidden>
        </div>
        <div class="row-inline" style="margin-top:8px">
          <button class="btn btn-sm btn-sky" id="up-template">명단 양식 내려받기</button>
          <span style="flex:1"></span>
          <span class="badge badge-off" id="up-state">업로드 전</span>
        </div>
        <div id="up-preview" style="margin-top:9px"></div>
        <div class="hint-box" style="margin-top:9px">
          현재 <b>${CC.esc(CC.roster.activeClass)}</b> · <b>${list.length}명</b> 등록됨 — 번호가 곧 <b>지정석</b>이에요.
          명단에 없는 번호는 빈자리로 표시됩니다.<br>
          <b>[이 명단으로 등록하기]</b>를 누르면 <b>서버에 저장</b>되어, 새로 접속하는 학생 PC에도 이 명단이 그대로 보입니다.
        </div>
      </div>

      <div class="tset-pane" data-pane="pw">
        <div class="form-grid">
          <label class="field full"><span>현재 비밀번호</span><input id="pw-cur" type="password" placeholder="현재 비밀번호"></label>
          <label class="field full"><span>새 비밀번호</span><input id="pw-new" type="password" placeholder="새 비밀번호 (4자 이상)"></label>
        </div>
        <div class="row-inline" style="margin-top:9px">
          <button class="btn btn-sm btn-lav" id="pw-save">비밀번호 바꾸기</button>
          <span style="font-size:10px;color:#6B5C88">기본 비밀번호는 <b>1234</b> 예요.</span>
        </div>
      </div>

      <div class="tset-pane" data-pane="net">
        <div class="form-grid">
          <label class="field full"><span>SUPABASE_URL</span><input id="sb-url" placeholder="https://xxxx.supabase.co" value="${CC.esc(S.supabaseUrl)}"></label>
          <label class="field full"><span>SUPABASE_ANON_KEY</span><input id="sb-key" placeholder="eyJhbGciOi..." value="${CC.esc(S.supabaseKey)}"></label>
        </div>
        <div class="row-inline" style="margin-top:8px">
          <button class="btn btn-sm btn-mint" id="sb-connect">연결하고 저장</button>
          <button class="btn btn-sm btn-gray" id="sb-off">해제 (로컬 데모)</button>
          <span style="flex:1"></span>
          <span class="badge ${CC.rt.mode() === 'supabase' && CC.rt.connected() ? 'badge-ok' : 'badge-off'}" id="sb-state">
            ${CC.rt.mode() === 'supabase' ? (CC.rt.connected() ? '연결됨' : '연결 중/오류') : '로컬 모드'}
          </span>
        </div>
        <div class="hint-box" style="margin-top:9px">
          키를 넣으면 <b>Supabase Realtime</b>으로 위치·행동·출석·타자 대결이 실시간 동기화돼요.<br>
          키가 없어도 <b>로컬 데모 모드</b>로 가상 친구들과 완벽하게 동작해요.
        </div>
      </div>

      <div class="tset-pane" data-pane="etc">
        <div class="form-grid">
          <label class="field full"><span>교실 대형 스크린 공지</span>
            <input id="etc-notice" placeholder="예) 3교시 타자 대결!" value="${CC.esc(S.notice || '')}"></label>
        </div>
        <div class="row-inline" style="margin-top:9px">
          <button class="btn btn-sm btn-mint" id="etc-save">저장</button>
          <button class="btn btn-sm btn-yellow" id="etc-screen">스크린에 공지</button>
          <button class="btn btn-sm btn-sky" id="etc-screen-off">스크린 초기화</button>
          <span style="flex:1"></span>
          <button class="btn btn-sm btn-gray" id="etc-reset">명단 기본값</button>
        </div>
        <div class="hint-box" style="margin-top:9px">
          <b>42석 + 선생님 1명.</b> 명단을 올리면 번호(1~42) 자리에 자동으로 앉아요.
          42명을 넘는 학생은 통로에 서서 입장해요.
        </div>
      </div>`;

    UI.openModal({
      icon: '▤', title: '교사 설정', sub: '명단 업로드 · 비밀번호 · 실시간 연결',
      size: 'md', body: html,
      foot: `<span class="grow" style="font-size:10px;color:#6B5C88">명단은 서버에 저장되어 모든 PC에 적용됩니다</span>
             <button class="btn btn-sm btn-gray" onclick="CC.ui.closeModal()">닫기</button>`,
      onMount(root) {
        const $ = (s) => root.querySelector(s);

        root.querySelectorAll('.tset-tab').forEach(t => {
          t.onclick = () => {
            CC.sfx.click();
            root.querySelectorAll('.tset-tab').forEach(x => x.classList.toggle('is-on', x === t));
            root.querySelectorAll('.tset-pane').forEach(x => x.classList.toggle('is-on', x.dataset.pane === t.dataset.p));
          };
        });

        /* ── 엑셀 업로드 ── */
        const zone = $('#up-zone'), file = $('#up-file');
        zone.onclick = () => file.click();
        zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.background = '#FFF6DC'; });
        zone.addEventListener('dragleave', () => { zone.style.background = ''; });
        zone.addEventListener('drop', e => {
          e.preventDefault(); zone.style.background = '';
          if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
        });
        file.onchange = () => { if (file.files[0]) handleFile(file.files[0]); };
        $('#up-template').onclick = () => downloadTemplate();

        function handleFile(f) {
          const state = $('#up-state'), prev = $('#up-preview');
          state.textContent = '읽는 중…';
          state.className = 'badge badge-warn';
          const isCsv = /\.csv$/i.test(f.name);
          const reader = new FileReader();
          reader.onload = () => {
            try {
              let rows;
              if (!isCsv && window.XLSX) {
                const wb = XLSX.read(reader.result, { type: 'array' });
                const sh = wb.Sheets[wb.SheetNames[0]];
                rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: false, defval: '' });
              } else {
                rows = parseCSV(typeof reader.result === 'string' ? reader.result : new TextDecoder('utf-8').decode(reader.result));
              }
              const parsed = buildRoster(rows);
              showPreview(parsed);
              state.textContent = '읽기 완료';
              state.className = 'badge badge-ok';
            } catch (err) {
              console.warn(err);
              state.textContent = '읽기 실패';
              state.className = 'badge badge-warn';
              prev.innerHTML = `<div class="hint-box">파일을 읽지 못했어요. <b>반 / 번호 / 이름</b> 열이 있는지 확인해 주세요. (${CC.esc(String(err.message || err))})</div>`;
            }
          };
          if (isCsv) reader.readAsText(f, 'utf-8');
          else reader.readAsArrayBuffer(f);
        }

        function isDemoList(cls) {
          return !!(cls && Array.isArray(cls.students) &&
            cls.students.length === CC.DEMO_NAMES.length &&
            cls.students.every((s, i) => s.num === i + 1 && s.name === CC.DEMO_NAMES[i]));
        }

        function applyUpload(data) {
          const incoming = Object.keys(data.classes);
          const incomingDemo = incoming.every(cn => isDemoList(data.classes[cn]));
          /* 진짜 명단을 올렸을 때는, 손대지 않은 옛 데모 반(기본 이름 그대로)을 지워
             학생 화면에 가짜 이름의 반이 남지 않게 합니다. */
          if (!incomingDemo) {
            Object.keys(CC.roster.classes).forEach(cn => {
              /* 기본 10개 반(자격A~D · 토요자격 포함)은 지우지 않고, 사용자가 만든 데모 반만 정리 */
              if (CC.CLASS_NAMES.indexOf(cn) >= 0) return;
              if (!data.classes[cn] && isDemoList(CC.roster.classes[cn])) delete CC.roster.classes[cn];
            });
          }
          Object.assign(CC.roster.classes, data.classes);
          const first = incoming[0];
          CC.roster.activeClass = first;
        }

        function showPreview(data) {
          const prev = $('#up-preview');
          if (!data.classes || !Object.keys(data.classes).length) {
            prev.innerHTML = `<div class="hint-box">학생 정보를 찾지 못했어요. 첫 줄에 <code>반</code>, <code>번호</code>, <code>이름</code> 을 넣어 주세요.</div>`;
            return;
          }
          const names = Object.keys(data.classes);
          const total = names.reduce((a, c) => a + (data.classes[c].students || []).length, 0);
          prev.innerHTML = `
            <div class="hint-box" style="background:#E6FFEF">
              <b>${names.length}개 반</b> · 총 <b>${total}명</b>을 찾았어요.
            </div>
            ${names.map(cn => `
              <div class="kv"><span>${CC.esc(cn)}</span><b>${(data.classes[cn].students || []).length}명</b></div>
            `).join('')}
            <div class="row-inline" style="margin-top:8px">
              <button class="btn btn-sm btn-mint" id="up-apply">이 명단으로 등록하기</button>
            </div>`;
          prev.querySelector('#up-apply').onclick = async () => {
            const btn = prev.querySelector('#up-apply');
            const prevClass = CC.roster.activeClass;
            applyUpload(data);
            const first = CC.roster.activeClass;
            CC.saveRoster();
            CC.rt.send('roster', { roster: CC.roster, classes: data.classes, activeClass: first });
            CC.sfx.cheer();
            if (CC.app.refreshLoginSelect) CC.app.refreshLoginSelect();
            if (CC.app.onRosterChange) CC.app.onRosterChange();
            if (CC.app.refreshLoginNote) CC.app.refreshLoginNote();
            if (CC.app.rosterState) CC.app.rosterState = { loaded: true, source: 'server', error: '' };
            /* 반이 바뀌었으면 교실(실시간 방)도 그 반으로 옮겨야 학생들이 보입니다 */
            if (CC.me) {
              if (CC.ui.renderMe) CC.ui.renderMe();
              if (prevClass !== first && CC.app.reconnect) CC.app.reconnect();
            }

            /* ① 이 PC 저장 + ② 실시간 방송 → ③ Supabase 서버 저장(모든 PC 공통) */
            if (btn) { btn.disabled = true; btn.textContent = '서버에 저장하는 중…'; }
            $('#up-state').textContent = '서버 저장 중…';
            $('#up-state').className = 'badge badge-warn';
            const res = await CC.rosterDB.save(CC.roster);
            if (btn) { btn.disabled = false; btn.textContent = '이 명단으로 등록하기'; }
            if (res && res.ok) {
              $('#up-state').textContent = '등록 완료';
              $('#up-state').className = 'badge badge-ok';
              UI.toast('명단을 등록했어요! 이제 모든 학생 PC에 이 명단이 보여요', 3200);
            } else {
              $('#up-state').textContent = '서버 저장 실패';
              $('#up-state').className = 'badge badge-warn';
              UI.toast('이 PC에는 등록했지만 서버 저장에 실패했어요 — ' + CC.rosterDB.message(res), 4200);
            }
            UI.renderRosterStatus();
          };
        }

        /* ── 비밀번호 ── */
        $('#pw-save').onclick = () => {
          const c = $('#pw-cur').value, n = $('#pw-new').value;
          if (c !== CC.settings.teacherPw) { CC.sfx.err(); UI.toast('현재 비밀번호가 달라요'); return; }
          if (!n || n.length < 4) { CC.sfx.err(); UI.toast('새 비밀번호는 4자 이상으로 해 주세요'); return; }
          CC.saveSettings({ teacherPw: n });
          CC.sfx.pop();
          UI.toast('비밀번호를 바꿨어요');
          $('#pw-cur').value = ''; $('#pw-new').value = '';
        };

        /* ── Supabase ── */
        $('#sb-connect').onclick = () => {
          const url = $('#sb-url').value.trim(), key = $('#sb-key').value.trim();
          if (!url || !key) { CC.sfx.err(); UI.toast('URL 과 ANON KEY 를 모두 넣어 주세요'); return; }
          CC.saveSettings({ supabaseUrl: url, supabaseKey: key });
          $('#sb-state').textContent = '연결 중…';
          $('#sb-state').className = 'badge badge-warn';
          CC.sfx.click();
          CC.app.reconnect();
          setTimeout(() => UI.updateConn(), 1200);
          UI.toast('실시간으로 다시 연결하고 있어요…');
        };
        $('#sb-off').onclick = () => {
          CC.saveSettings({ supabaseUrl: '', supabaseKey: '' });
          CC.app.reconnect();
          $('#sb-state').textContent = '로컬 모드';
          $('#sb-state').className = 'badge badge-off';
          UI.toast('로컬 데모 모드로 돌아왔어요');
        };

        /* ── 기타 ── */
        $('#etc-save').onclick = () => {
          CC.saveSettings({ notice: $('#etc-notice').value.trim() });
          CC.sfx.pop();
          UI.toast('저장했어요');
        };
        $('#etc-screen').onclick = () => {
          const n = $('#etc-notice').value.trim();
          if (!n) { CC.sfx.err(); UI.toast('공지 내용을 입력해 주세요'); return; }
          CC.saveSettings({ notice: n });
          CC.app.setScreen({ mode: 'notice', notice: n });
          CC.rt.send('screen', { mode: 'notice', notice: n });
          CC.sfx.pop();
          UI.toast('스크린에 공지를 띄웠어요');
        };
        $('#etc-screen-off').onclick = () => {
          CC.app.setScreen({ mode: 'welcome' });
          CC.rt.send('screen', { mode: 'welcome' });
          UI.toast('스크린을 초기화했어요');
        };
        $('#etc-reset').onclick = async () => {
          CC.roster = CC.makeDefaultRoster();
          CC.saveRoster();
          CC.rt.send('roster', { roster: CC.roster, activeClass: CC.roster.activeClass });
          if (CC.app.refreshLoginSelect) CC.app.refreshLoginSelect();
          if (CC.app.onRosterChange) CC.app.onRosterChange();
          if (CC.app.refreshLoginNote) CC.app.refreshLoginNote();
          /* 교실 안에 있으면 반 이름·실시간 방도 기본 반으로 맞춥니다 */
          if (CC.me) {
            if (CC.ui.renderMe) CC.ui.renderMe();
            if (CC.app.reconnect) CC.app.reconnect();
          }
          CC.sfx.pop();
          UI.toast('기본 명단(5개 반 · 각 42명)으로 되돌렸어요');
          /* 서버에도 같은 기본 명단을 올려 학생 PC와 어긋나지 않게 합니다 */
          const res = await CC.rosterDB.save(CC.roster);
          UI.toast(res && res.ok
            ? '기본 명단을 모든 PC에 적용했어요'
            : '이 PC만 기본 명단으로 바꿨어요 — 서버 저장 실패: ' + CC.rosterDB.message(res), 4000);
          UI.renderRosterStatus();
        };
      }
    });
  }

  /* ── CSV / 엑셀 파싱 ─────────────────────────────────── */
  function parseCSV(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c === '\r') { /* skip */ }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function buildRoster(rows) {
    if (!rows || !rows.length) return { classes: {} };
    const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
    let hIdx = -1, ci = { cls: -1, num: -1, name: -1 };
    for (let i = 0; i < Math.min(rows.length, 6); i++) {
      const r = rows[i].map(norm);
      const nameI = r.findIndex(c => c === '이름' || c === '학생이름' || c === 'name' || c === '학생');
      const numI = r.findIndex(c => c === '번호' || c === '번' || c === 'number' || c === 'no');
      const clsI = r.findIndex(c => c === '반' || c === '반명' || c === '학급' || c === 'class');
      if (nameI >= 0) { hIdx = i; ci = { cls: clsI, num: numI, name: nameI }; break; }
    }
    const classes = {};
    if (hIdx < 0) {
      const cn = CC.roster.activeClass || '우리반';
      classes[cn] = [];
      rows.forEach(r => {
        if (!r || r.length < 2) return;
        const num = parseInt(String(r[0]).replace(/[^\d]/g, ''), 10);
        const name = String(r[1] || '').trim();
        if (num && name) classes[cn].push({ num, name });
      });
      Object.keys(classes).forEach(k => classes[k].sort((a, b) => a.num - b.num));
      return { classes: wrapClasses(classes) };
    }
    const defCls = CC.roster.activeClass || '우리반';
    for (let i = hIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r) continue;
      const name = String(r[ci.name] == null ? '' : r[ci.name]).trim();
      if (!name) continue;
      const numRaw = ci.num >= 0 ? String(r[ci.num] == null ? '' : r[ci.num]) : '';
      let num = parseInt(numRaw.replace(/[^\d]/g, ''), 10);
      const cls = (ci.cls >= 0 && String(r[ci.cls] || '').trim()) || defCls;
      if (!classes[cls]) classes[cls] = [];
      if (!num) num = classes[cls].length + 1;
      if (classes[cls].some(s => s.num === num)) {
        num = classes[cls].reduce((m, s) => Math.max(m, s.num), 0) + 1;
      }
      classes[cls].push({ num, name: name.slice(0, 12) });
    }
    Object.keys(classes).forEach(k => classes[k].sort((a, b) => a.num - b.num));
    return { classes: wrapClasses(classes) };
  }

  function wrapClasses(raw) {
    const out = {};
    Object.keys(raw).forEach(k => {
      if (!raw[k] || !raw[k].length) return;
      out[k] = { teacher: CC.settings.teacherName || '선생님', students: raw[k] };
    });
    return out;
  }

  function downloadTemplate() {
    const lines = ['반,번호,이름'];
    CC.classList(CC.roster.activeClass).forEach(s => {
      lines.push(`${CC.roster.activeClass},${s.num},${s.name}`);
    });
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = '컴퓨터교실_명단양식.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    CC.sfx.click();
  }

  /* ══════════════════════════════════════════════════════════
     도움말
     ══════════════════════════════════════════════════════════ */
  UI.helpModal = function () {
    const html = `
      <div class="hint-box" style="margin-bottom:8px"><b>이동</b> 마우스로 바닥 클릭 · <code>WASD</code>/방향키 · 내 책상을 클릭하면 앉아요.</div>
      <div class="hint-box" style="margin-bottom:8px"><b>입장</b> 반을 고르고 이름을 입력하면 명단의 <b>번호 자리</b>로 안내해요. <b>명단에 없는 이름은 입장할 수 없어요</b> — 선생님께 명단 등록을 부탁해요.</div>
      <div class="hint-box" style="margin-bottom:8px"><b>출석 전광판</b> 그 반의 실제 수강인원 기준 <b>출석 N명 / 전체 T명 · 결석 M명</b>으로 표시돼요.</div>
      <div class="hint-box" style="margin-bottom:8px"><b>선생님</b> 상단 반 표시(▣)를 누르면 <b>반 이동</b> · 출석 명단에서 <b>[명단 수정]</b>으로 이름을 바로 고칠 수 있어요(교실을 나가지 않아도 됩니다).</div>
      <div class="hint-box"><b>미니게임</b> ▤ 블록코딩 미로 · ⚡ 타자대결 · 🌍 지구타이핑 · 그리고 오른쪽 위 <b>🎮 틈새 놀이터</b>에서 초성 퀴즈 · 타자 놀이 · 미로 · 숨은 그림 · 지오메트리 대시 · 공포 게임 3종과 <b>AI 그림 선생님</b>까지 즐길 수 있어요.</div>`;
    UI.openModal({
      icon: '?', title: '도움말', sub: 'AI 말랑 컴퓨터 교실 v4', size: 'sm', body: html,
      foot: `<span class="grow"></span><button class="btn btn-sm btn-gray" onclick="CC.ui.closeModal()">닫기</button>`
    });
  };
})();
