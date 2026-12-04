/* ══════════════════════════════════════════════════════════════
   attendance.js — 출석 상태 저장 (2026-12-04)
   · 한 번 출석으로 잡힌 번호는 그날이 바뀌기 전까지 이 PC에 남습니다.
     → 자리에서 일어나 돌아다니거나, 새로고침·재입장하거나,
       틈새 놀이터에 다녀와도 출석이 풀리지 않습니다.
   · 선생님이 [출석 초기화]를 누르면 그 반의 오늘 출석이 지워집니다.
   · 서버(classroom_rosters)에는 쓰지 않고 이 PC(localStorage)에만 저장합니다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const ATT = (CC.attendance = {});
  ATT.KEY = 'cc.attendance.v3';

  function todayKey(d) {
    const t = d || new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  ATT.todayKey = todayKey;

  function blank() { return { date: todayKey(), classes: {} }; }

  /* 화면이 60프레임으로 물어봐도 매번 JSON 을 읽지 않도록 메모리에 둡니다. */
  let cache = null;

  function save(s) {
    cache = s;
    try { CC.store.set(ATT.KEY, s); } catch (e) {}
  }

  /* 오늘이 아니면 비우고 새로 시작 */
  ATT.state = function () {
    if (cache && cache.date === todayKey()) return cache;
    let s = null;
    try { s = CC.store.get(ATT.KEY, null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || !s.classes || typeof s.classes !== 'object' || s.date !== todayKey()) {
      s = blank();
      try { CC.store.set(ATT.KEY, s); } catch (e) {}
    }
    cache = s;
    return s;
  };

  ATT.list = function (classId) {
    const s = ATT.state();
    const arr = s.classes[classId];
    return Array.isArray(arr) ? arr.slice() : [];
  };

  ATT.has = function (classId, num) {
    return ATT.list(classId).indexOf(num) >= 0;
  };

  /* 번호 여러 개를 한 번에 출석으로 기록 */
  ATT.add = function (classId, nums) {
    if (!classId) return [];
    const s = ATT.state();
    const cur = new Set(Array.isArray(s.classes[classId]) ? s.classes[classId] : []);
    const before = cur.size;
    (nums || []).forEach(n => {
      const num = parseInt(n, 10);
      if (num > 0) cur.add(num);
    });
    if (cur.size === before) return Array.from(cur).sort((a, b) => a - b);
    s.classes[classId] = Array.from(cur).sort((a, b) => a - b);
    save(s);
    return s.classes[classId].slice();
  };

  /* 지금 접속해 있는 친구들을 출석으로 흡수 (선생님 PC에서도 출석이 쌓이도록) */
  ATT.absorb = function (classId, peers) {
    if (!classId || !Array.isArray(peers) || !peers.length) return [];
    const nums = peers.filter(p => p && p.num && !p.demo && !p.teacher).map(p => p.num);
    return ATT.add(classId, nums);
  };

  ATT.clear = function (classId) {
    const s = ATT.state();
    if (classId) delete s.classes[classId];
    else s.classes = {};
    save(s);
  };

  /* 다른 탭에서 바꾼 출석을 다시 읽고 싶을 때 */
  ATT.reload = function () { cache = null; return ATT.state(); };
})();
