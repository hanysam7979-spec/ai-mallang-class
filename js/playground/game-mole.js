/* ══════════════════════════════════════════════════════════════
   playground/game-mole.js — 🐹 두더지 잡기 (마우스 클릭 연습)
   · 3×3 구멍에서 두더지가 쏙! 올라오면 마우스로 콕!
   · 1단계 → 2단계 → 3단계 → 4단계 → 5단계 (목표 점수·출현 속도·동시 출현 수가 점점 ↑)
   · 폭탄(💣)을 누르면 -1점 · 단계를 깨면 다음 단계 도전!
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const STAGES = [
    { n: 1, ico: '🌱', name: '연습', target: 10, every: 950, maxUp: 1, up: 1200, bomb: 0, note: '두더지가 한 마리씩, 천천히 올라와요' },
    { n: 2, ico: '🐣', name: '조금 빠르게', target: 15, every: 820, maxUp: 2, up: 1050, bomb: 0.08, note: '조금 빨라지고, 가끔 폭탄도 나와요' },
    { n: 3, ico: '🔥', name: '동시에 둘', target: 20, every: 720, maxUp: 2, up: 900, bomb: 0.12, note: '두 마리가 동시에 올라와요' },
    { n: 4, ico: '⚡', name: '동시에 셋', target: 25, every: 620, maxUp: 3, up: 780, bomb: 0.15, note: '세 마리까지 동시에! 손이 바빠져요' },
    { n: 5, ico: '💀', name: '두더지 지옥', target: 30, every: 520, maxUp: 3, up: 680, bomb: 0.18, note: '가장 빠른 두더지! 폭탄도 자주 나와요' }
  ];
  const MAX_STAGE = STAGES.length;
  const HOLES = 9;

  /* ── 두더지 · 폭탄 그림 (SVG) ───────────────────────────── */
  const MOLE_SVG = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="24" cy="34" rx="10" ry="10" fill="#7A5236" stroke="#3E2718" stroke-width="3"/>
    <ellipse cx="76" cy="34" rx="10" ry="10" fill="#7A5236" stroke="#3E2718" stroke-width="3"/>
    <ellipse cx="50" cy="62" rx="36" ry="36" fill="#93693F" stroke="#3E2718" stroke-width="3.4"/>
    <ellipse cx="50" cy="60" rx="26" ry="24" fill="#A87B4E" stroke="none"/>
    <ellipse cx="50" cy="78" rx="19" ry="13" fill="#E9C6A6" stroke="#3E2718" stroke-width="2.4"/>
    <ellipse cx="50" cy="72" rx="6.5" ry="5" fill="#4A2A1E" stroke="#2A1610" stroke-width="1.6"/>
    <circle cx="35" cy="53" r="6" fill="#FFFFFF" stroke="#3E2718" stroke-width="2"/>
    <circle cx="65" cy="53" r="6" fill="#FFFFFF" stroke="#3E2718" stroke-width="2"/>
    <circle cx="36.5" cy="54" r="3" fill="#241812"/>
    <circle cx="63.5" cy="54" r="3" fill="#241812"/>
    <path d="M43 84 L43 90 L47 90 L47 84 Z" fill="#FFFFFF" stroke="#3E2718" stroke-width="1.6"/>
    <path d="M53 84 L53 90 L57 90 L57 84 Z" fill="#FFFFFF" stroke="#3E2718" stroke-width="1.6"/>
    <path d="M22 70 L8 64 M22 76 L6 76 M78 70 L92 64 M78 76 L94 76" stroke="#3E2718" stroke-width="2" stroke-linecap="round"/>
    <circle cx="26" cy="86" r="3.4" fill="#F0B9A0" opacity=".55"/>
    <circle cx="74" cy="86" r="3.4" fill="#F0B9A0" opacity=".55"/>
  </svg>`;

  const BOMB_SVG = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="50" cy="60" r="31" fill="#3A3A48" stroke="#171722" stroke-width="3.4"/>
    <circle cx="39" cy="49" r="8" fill="#6E6E86" opacity=".8"/>
    <path d="M74 38 Q82 26 76 16" fill="none" stroke="#8A5C10" stroke-width="5" stroke-linecap="round"/>
    <path d="M76 16 L84 10 M76 16 L86 18 M76 16 L78 6" stroke="#FFB13B" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="76" cy="16" r="5" fill="#FFE082"/>
    <text x="50" y="70" font-size="30" font-weight="900" text-anchor="middle" fill="#FFFFFF" font-family="'Galmuri11','Noto Sans KR',sans-serif">!</text>
  </svg>`;

  const G = PG.games.mole = {
    id: 'mole',
    st: null,
    spawnIv: 0,
    sweepIv: 0,
    tickIv: 0,
    swingT: 0,

    mount(root) {
      const saved = parseInt(PG.store.get('cc.playground.mole.stage.v1', 1), 10);
      const stage = STAGES[saved - 1] ? saved : 1;
      this.st = {
        stage, cfg: STAGES[stage - 1],
        playing: false, cleared: false,
        hits: 0, misses: 0, bombs: 0, combo: 0, maxCombo: 0,
        runHits: 0, runBombs: 0, holes: [],
        stageStartedAt: 0, elapsed: 0, lastScore: 0
      };
      for (let i = 0; i < HOLES; i++) this.st.holes.push({ up: false, type: '', until: 0 });

      root.innerHTML = PG.gameHead('mole', `
        <span class="tp-lang ml-lv" id="ml-stages" role="group" aria-label="단계 고르기">
          ${STAGES.map(s => `<button type="button" data-stage="${s.n}">${s.n}단계</button>`).join('')}
        </span>
        <span class="chip is-hot">🎯 <b id="ml-goal">0/10</b></span>
        <span class="chip is-sky">🔥 연속 <b id="ml-combo">0</b></span>
        <span class="chip">💣 <b id="ml-bomb">0</b></span>
        <span class="chip is-mint">⏱ <b id="ml-time">0:00</b></span>
      `) + `
      <div class="ml-wrap">
        <div class="ml-stage" id="ml-stage">
          <div class="ml-deco" aria-hidden="true"><span class="ml-sun">☀️</span><span class="ml-cloud ml-c1"></span><span class="ml-cloud ml-c2"></span></div>
          <div class="ml-grid" id="ml-grid">
            ${Array.from({ length: HOLES }, (_, i) => `
              <button class="ml-hole" data-i="${i}" type="button" aria-label="${i + 1}번 구멍">
                <span class="ml-mole">${MOLE_SVG}</span>
                <span class="ml-rim"></span>
                <span class="ml-hit"></span>
              </button>`).join('')}
          </div>
          <div class="ovl" id="ml-ovl"></div>
        </div>
        <div class="ml-foot">
          <span class="ml-foot-tip">🐹 두더지를 <b>뿅망치</b>로 콕! &nbsp;·&nbsp; 💣 폭탄은 누르지 마세요!</span>
          <span class="ml-foot-stage" id="ml-foot-stage">1단계 · 목표 10마리</span>
        </div>
      </div>`;

      PG.bindBack(root);
      this.grid = PG.$('#ml-grid', root);
      this.ovl = PG.$('#ml-ovl', root);
      this.stageEl = PG.$('#ml-stage', root);

      const stageBox = PG.$('#ml-stages', root);
      this.paintStages();
      if (stageBox) stageBox.addEventListener('click', e => {
        const b = e.target.closest('[data-stage]');
        if (!b) return;
        this.setStage(parseInt(b.dataset.stage, 10), true);
      });

      this.grid.addEventListener('pointerdown', e => {
        const hole = e.target.closest('.ml-hole');
        if (!hole) return;
        e.preventDefault();
        this.swing(e);                                   /* 뿅망치 손맛(판정과 무관) */
        this.hit(parseInt(hole.dataset.i, 10), e);
      });

      this.showStart();
    },

    unmount() {
      this.stopLoops();
      clearTimeout(this.swingT);
      if (this.st) this.st.playing = false;
    },

    /* 뿅망치를 톡! 내려친 손맛 — 누른 자리에 짧은 타격 이펙트를 남기고
       커서를 잠깐 '내려치는 뿅망치'로 바꾼다. 클릭 판정은 hit() 가 그대로 한다. */
    swing(ev) {
      const stage = this.stageEl;
      if (!stage || !ev) return;
      const r = stage.getBoundingClientRect();
      const thump = document.createElement('div');
      thump.className = 'ml-thump';
      thump.style.left = (ev.clientX - r.left) + 'px';
      thump.style.top = (ev.clientY - r.top) + 'px';
      stage.appendChild(thump);
      setTimeout(() => thump.remove(), 360);
      if (this.grid) {
        this.grid.classList.add('is-swing');
        clearTimeout(this.swingT);
        this.swingT = setTimeout(() => this.grid.classList.remove('is-swing'), 140);
      }
    },

    stopLoops() {
      clearInterval(this.spawnIv);
      clearInterval(this.sweepIv);
      clearInterval(this.tickIv);
      this.spawnIv = this.sweepIv = this.tickIv = 0;
    },

    cfg() { return STAGES[this.st.stage - 1] || STAGES[0]; },

    setStage(n, restart) {
      if (!STAGES[n - 1] || !this.st) return;
      this.st.stage = n;
      this.st.cfg = STAGES[n - 1];
      PG.store.set('cc.playground.mole.stage.v1', n);
      this.paintStages();
      PG.sfx.click();
      if (restart || this.st.playing) {
        PG.toast(this.cfg().ico + ' ' + n + '단계로 바꿨어요!');
        this.start(n, true);
      } else {
        this.showStart();
      }
    },

    paintStages() {
      const box = PG.$('#ml-stages');
      if (box) PG.$$('[data-stage]', box).forEach(b => {
        b.classList.toggle('is-on', +b.dataset.stage === this.st.stage);
      });
      const foot = PG.$('#ml-foot-stage');
      if (foot) foot.textContent = this.st.stage + '단계 · 목표 ' + this.cfg().target + '마리';
      this.paintChips();
    },

    paintChips() {
      const st = this.st;
      if (!st) return;
      const cfg = this.cfg();
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('ml-goal', st.cleared ? cfg.target + '/' + cfg.target : st.hits + '/' + cfg.target);
      set('ml-combo', st.combo);
      set('ml-bomb', st.runBombs);
      set('ml-time', PG.fmtTime(st.elapsed));
    },

    showStart() {
      const st = this.st;
      const cfg = this.cfg();
      st.playing = false;
      st.cleared = false;
      this.stopLoops();
      this.resetHoles();
      st.hits = 0; st.bombs = 0; st.combo = 0; st.misses = 0;
      st.runHits = 0; st.runBombs = 0;
      st.stageStartedAt = 0; st.elapsed = 0;
      this.paintStages();
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🐹</span>
        <h3>두더지 잡기</h3>
        <p>두더지가 <b>쏙!</b> 올라오면 마우스로 <b>콕!</b> 눌러 잡아요.<br>마우스 클릭 연습을 하면서 단계를 하나씩 깨 보세요!</p>
        <div class="ml-pick" id="ml-pick" role="group" aria-label="단계 고르기">
          ${STAGES.map(s => `<button class="ml-pick-btn${s.n === st.stage ? ' is-on' : ''}" data-stage="${s.n}" type="button">
            <b>${s.ico} ${s.n}단계</b><i>목표 ${s.target}마리</i></button>`).join('')}
        </div>
        <div class="oc-keys">· 🐹 두더지 = <b>+1</b> &nbsp;· 💣 폭탄 = <b>-1</b><br>· 목표 마리를 잡으면 <b>다음 단계</b>로!<br>· 한 단계는 <b>5단계</b>까지 있어요</div>
        <p class="ml-note" id="ml-note">${cfg.ico} ${cfg.name} — ${cfg.note}</p>
        <div class="ovl-actions"><button class="btn btn-mint" id="ml-start">${cfg.n}단계 시작! →</button></div>
      </div>`;
      PG.$('#ml-start', this.ovl).addEventListener('click', () => this.start(this.st.stage));
      PG.$$('[data-stage]', PG.$('#ml-pick', this.ovl)).forEach(b => b.addEventListener('click', () => {
        this.setStage(parseInt(b.dataset.stage, 10), false);
      }));
    },

    start(n, fresh) {
      const st = this.st;
      if (STAGES[n - 1]) { st.stage = n; st.cfg = STAGES[n - 1]; }
      const cfg = this.cfg();
      this.stopLoops();
      this.resetHoles();
      st.playing = true;
      st.cleared = false;
      st.hits = 0; st.misses = 0; st.bombs = 0; st.combo = 0;
      if (fresh) { st.runHits = 0; st.runBombs = 0; }
      st.stageStartedAt = performance.now();
      st.elapsed = 0;
      PG.store.set('cc.playground.mole.stage.v1', st.stage);
      this.paintStages();
      this.ovl.hidden = true;
      PG.sfx.pop();

      const self = this;
      this.spawnIv = setInterval(() => self.spawn(), cfg.every);
      this.sweepIv = setInterval(() => self.sweep(), 90);
      this.tickIv = setInterval(() => {
        if (!st.playing) return;
        st.elapsed = performance.now() - st.stageStartedAt;
        self.paintChips();
      }, 250);
      /* 시작하자마자 한 마리 */
      setTimeout(() => self.spawn(), 220);
    },

    resetHoles() {
      const st = this.st;
      if (!st) return;
      st.holes.forEach((h, i) => {
        h.up = false; h.type = ''; h.until = 0;
        const el = this.holeEl(i);
        if (el) {
          el.classList.remove('is-up', 'is-mole', 'is-bomb', 'is-hit', 'is-bad');
          const hit = el.querySelector('.ml-hit');
          if (hit) { hit.textContent = ''; hit.className = 'ml-hit'; }
        }
      });
    },

    holeEl(i) { return this.grid && this.grid.children[i]; },

    freeHoles() {
      const list = [];
      this.st.holes.forEach((h, i) => { if (!h.up) list.push(i); });
      return list;
    },

    upCount() {
      return this.st.holes.filter(h => h.up).length;
    },

    spawn() {
      const st = this.st;
      if (!st.playing) return;
      const cfg = this.cfg();
      if (this.upCount() >= cfg.maxUp) return;
      const free = this.freeHoles();
      if (!free.length) return;
      const i = PG.pick(free);
      const h = st.holes[i];
      const hasMoleUp = st.holes.some(x => x.up && x.type === 'mole');
      const isBomb = cfg.bomb > 0 && hasMoleUp && Math.random() < cfg.bomb;
      h.up = true;
      h.type = isBomb ? 'bomb' : 'mole';
      h.until = performance.now() + cfg.up * (0.9 + Math.random() * 0.25);
      const el = this.holeEl(i);
      if (!el) return;
      el.classList.remove('is-hit', 'is-bad');
      el.classList.add('is-up', isBomb ? 'is-bomb' : 'is-mole');
      const figure = el.querySelector('.ml-mole');
      if (figure) figure.innerHTML = isBomb ? BOMB_SVG : MOLE_SVG;
    },

    sweep() {
      const st = this.st;
      if (!st.playing) return;
      const now = performance.now();
      st.holes.forEach((h, i) => {
        if (!h.up || now < h.until) return;
        if (h.type === 'mole') st.misses++;
        h.up = false;
        h.type = '';
        h.until = 0;
        const el = this.holeEl(i);
        if (el) el.classList.remove('is-up', 'is-mole', 'is-bomb');
      });
      this.paintChips();
    },

    hit(i, ev) {
      const st = this.st;
      if (!st.playing) return;
      const h = st.holes[i];
      const el = this.holeEl(i);
      if (!h || !h.up || !el) return;
      const type = h.type;
      h.up = false;
      h.type = '';
      h.until = 0;
      el.classList.remove('is-mole', 'is-bomb');

      const hitEl = el.querySelector('.ml-hit');
      if (type === 'mole') {
        st.hits++;
        st.runHits++;
        st.combo++;
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        PG.sfx.pop();
        el.classList.add('is-hit');
        if (hitEl) { hitEl.textContent = '+1'; hitEl.className = 'ml-hit is-plus show'; }
        setTimeout(() => {
          el.classList.remove('is-up', 'is-hit');
          if (hitEl) hitEl.className = 'ml-hit';
        }, 220);
        this.paintChips();
        if (st.hits >= this.cfg().target) this.clearStage();
        return;
      }

      /* 폭탄을 눌렀어요 */
      st.bombs++;
      st.runBombs++;
      st.combo = 0;
      st.hits = Math.max(0, st.hits - 1);
      PG.sfx.wrong();
      el.classList.add('is-bad');
      if (hitEl) { hitEl.textContent = '-1'; hitEl.className = 'ml-hit is-minus show'; }
      if (this.stageEl) {
        this.stageEl.classList.remove('shake');
        void this.stageEl.offsetWidth;
        this.stageEl.classList.add('shake');
      }
      setTimeout(() => {
        el.classList.remove('is-up', 'is-bad');
        if (hitEl) hitEl.className = 'ml-hit';
      }, 300);
      this.paintChips();
    },

    stars() {
      const st = this.st;
      const seen = st.hits + st.misses;
      const rate = seen ? st.hits / seen : 1;
      if (rate >= 0.85 && st.bombs === 0) return 3;
      if (rate >= 0.6) return 2;
      return 1;
    },

    clearStage() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.cleared = true;
      this.stopLoops();
      st.elapsed = performance.now() - st.stageStartedAt;
      this.sweep();
      this.paintChips();
      const score = st.stage * 100 + st.runHits;
      const prev = PG.rank.personalBest('mole');
      const cfg = this.cfg();
      PG.rank.add({
        game: 'mole', score,
        detail: st.stage + '단계 클리어 · 두더지 ' + st.runHits + '마리'
      });
      PG.sfx.level();
      const stars = this.stars();
      const best = PG.rank.personalBest('mole');
      const next = st.stage < MAX_STAGE ? STAGES[st.stage] : null;
      const avg = st.hits ? st.elapsed / 1000 / st.hits : 0;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card ml-win">
        <span class="oc-emoji">${next ? '🎉' : '🏆'}</span>
        <div class="mp-stars" aria-label="별 ${stars}개">${[1, 2, 3].map(n => `<i class="${n <= stars ? 'is-on' : ''}">★</i>`).join('')}</div>
        <h3>${cfg.n}단계 목표 ${cfg.target}마리 달성!</h3>
        <p>${(st.elapsed / 1000).toFixed(1)}초 동안 두더지 <b>${st.hits}마리</b>를 잡았어요.${next ? ` 이제 <b>${next.n}단계(${next.name})</b>에 도전!` : ' <b>5단계까지 모두 통과!</b> 정말 빠른 손이에요!'}</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.hits}마리</b><i>이번 단계</i></span>
          <span class="ocs"><b>${(st.elapsed / 1000).toFixed(1)}초</b><i>걸린 시간</i></span>
          <span class="ocs"><b>${avg.toFixed(2)}초</b><i>한 마리당</i></span>
          <span class="ocs"><b>${score}</b><i>점수</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}${st.bombs ? ' · 폭탄 ' + st.bombs + '번' : ''}</div>
        <div class="ovl-actions">
          ${next ? `<button class="btn btn-mint" id="ml-next">다음 단계(${next.n}단계) 도전! →</button>` : ''}
          <button class="btn ${next ? '' : 'btn-mint'}" id="ml-again">${st.stage}단계 다시</button>
          <button class="btn" id="ml-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#ml-again', this.ovl).addEventListener('click', () => this.start(st.stage, true));
      const nx = PG.$('#ml-next', this.ovl);
      if (nx) nx.addEventListener('click', () => this.start(next.n, false));
      PG.$('#ml-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      const cfg = STAGES[(st.stage || 1) - 1];
      return {
        stage: st.stage, target: cfg.target, every: cfg.every, maxUp: cfg.maxUp,
        playing: !!st.playing, cleared: !!st.cleared,
        hits: st.hits || 0, misses: st.misses || 0, bombs: st.bombs || 0,
        combo: st.combo || 0, runHits: st.runHits || 0,
        up: (st.holes || []).map(h => (h.up ? h.type : '')),
        elapsed: Math.round(st.elapsed || 0)
      };
    }
  };
})();
