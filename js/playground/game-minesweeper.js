/* ══════════════════════════════════════════════════════════════
   playground/game-minesweeper.js — 🧨 지뢰 찾기
   · 난이도 3단계 : 쉬움 9×9/10 · 보통 12×12/22 · 어려움 16×12/35
   · 첫 클릭은 언제나 안전 (그 칸과 주변 8칸에는 지뢰가 없어요)
   · 좌클릭 = 칸 열기(0이면 주변 자동 열기) · 우클릭 = 🚩 깃발
     → 우클릭이 서툰 저학년을 위해 [🚩 깃발 모드] 버튼도 있어요
   · 남은 지뢰 · 걸린 시간 표시, 모두 열면 난이도·시간으로 점수
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const LEVELS = {
    easy: { id: 'easy', name: '쉬움', ico: '🌱', cols: 9, rows: 9, mines: 10, base: 120, note: '9×9 · 지뢰 10개' },
    normal: { id: 'normal', name: '보통', ico: '🔥', cols: 12, rows: 12, mines: 22, base: 260, note: '12×12 · 지뢰 22개' },
    hard: { id: 'hard', name: '어려움', ico: '💀', cols: 16, rows: 12, mines: 35, base: 420, note: '16×12 · 지뢰 35개' }
  };

  const G = PG.games.minesweeper = {
    id: 'minesweeper',
    st: null,
    tickIv: 0,

    mount(root) {
      const self = this;
      const savedLv = PG.store.get('cc.playground.mines.level.v1', 'easy');
      const lv = LEVELS[savedLv] ? savedLv : 'easy';
      this.st = {
        level: lv, cols: LEVELS[lv].cols, rows: LEVELS[lv].rows,
        mines: LEVELS[lv].mines,
        playing: false, over: false, win: false, started: false,
        cells: [], opened: 0, flags: 0, flagMode: false,
        startedAt: 0, elapsed: 0, firstClick: true, boomAt: -1
      };

      root.innerHTML = PG.gameHead('minesweeper', `
        <span class="tp-lang ms-levels" id="ms-levels" role="group" aria-label="난이도 고르기">
          ${Object.keys(LEVELS).map(k => `<button type="button" data-lv="${k}">${LEVELS[k].ico} ${LEVELS[k].name}</button>`).join('')}
        </span>
        <span class="chip is-hot">💣 <b id="ms-left">10</b></span>
        <span class="chip is-mint">⏱ <b id="ms-time">0:00</b></span>
      `) + `
      <div class="ms-wrap">
        <div class="ms-stage stage-box" id="ms-stage">
          <div class="ms-board" id="ms-board" role="grid" aria-label="지뢰 찾기 판"></div>
          <div class="ovl" id="ms-ovl"></div>
        </div>
        <aside class="ms-side">
          <button class="ms-flagbtn" id="ms-flag" type="button">
            <b>🚩 깃발 모드</b><i>켠 뒤에는 클릭이 전부 깃발!</i>
          </button>
          <button class="btn btn-sm ms-again" id="ms-again" type="button">↺ 새 게임</button>
          <div class="ms-legend">
            <span><b>좌클릭</b> 칸 열기</span>
            <span><b>우클릭</b> 깃발</span>
            <span><b>숫자</b> 주변 지뢰 수</span>
          </div>
          <p class="ms-tip">첫 칸은 <b>꼭 안전</b>해요.<br>숫자를 보고 지뢰를 피해 보세요!</p>
          <div class="ms-bestbox">
            <b id="ms-best">🏆 내 최고 0점</b>
            <i id="ms-note">9×9 · 지뢰 10개</i>
          </div>
        </aside>
      </div>`;

      PG.bindBack(root);
      this.stage = PG.$('#ms-stage', root);
      this.board = PG.$('#ms-board', root);
      this.ovl = PG.$('#ms-ovl', root);

      const lvBox = PG.$('#ms-levels', root);
      this.paintLevels();
      if (lvBox) lvBox.addEventListener('click', e => {
        const b = e.target.closest('[data-lv]');
        if (!b) return;
        this.setLevel(b.dataset.lv, true);
      });

      const flagBtn = PG.$('#ms-flag', root);
      if (flagBtn) flagBtn.addEventListener('click', () => this.toggleFlagMode(true));
      const again = PG.$('#ms-again', root);
      if (again) again.addEventListener('click', () => { PG.sfx.click(); this.newGame(); });

      /* 판 클릭 · 우클릭 */
      this.board.addEventListener('contextmenu', e => {
        e.preventDefault();
        const c = e.target.closest('.ms-cell');
        if (!c) return;
        this.revealOrFlag(+c.dataset.i, true);
      });
      this.board.addEventListener('pointerdown', e => {
        if (e.button === 2) return;                 /* 우클릭은 contextmenu 쪽에서 */
        const c = e.target.closest('.ms-cell');
        if (!c) return;
        e.preventDefault();
        this.revealOrFlag(+c.dataset.i, this.st.flagMode);
      });

      this._resize = () => this.fitBoard();
      window.addEventListener('resize', this._resize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(this._resize);
        this.ro.observe(this.stage);
      }

      this.newGame();
    },

    unmount() {
      clearInterval(this.tickIv);
      this.tickIv = 0;
      if (this._resize) window.removeEventListener('resize', this._resize);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      if (this.st) this.st.playing = false;
    },

    cfg() { return LEVELS[this.st.level]; },

    setLevel(lv, restart) {
      if (!LEVELS[lv] || !this.st) return;
      if (this.st.level === lv && !restart) return;
      this.st.level = lv;
      PG.store.set('cc.playground.mines.level.v1', lv);
      this.paintLevels();
      PG.sfx.click();
      if (restart) this.newGame();
    },

    paintLevels() {
      const box = document.getElementById('ms-levels');
      if (box) PG.$$('[data-lv]', box).forEach(b => b.classList.toggle('is-on', b.dataset.lv === this.st.level));
      const note = document.getElementById('ms-note');
      if (note) note.textContent = this.cfg().note;
    },

    toggleFlagMode(silent) {
      const st = this.st;
      st.flagMode = !st.flagMode;
      const b = document.getElementById('ms-flag');
      if (b) b.classList.toggle('is-on', st.flagMode);
      if (!silent) PG.sfx.click();
      if (st.flagMode) PG.toast('🚩 깃발 모드 — 클릭하면 깃발을 꽂아요');
    },

    /* ── 새 게임 ─────────────────────────────────────────── */
    newGame() {
      const st = this.st;
      const cfg = this.cfg();
      clearInterval(this.tickIv);
      this.tickIv = 0;
      st.cols = cfg.cols; st.rows = cfg.rows; st.mines = cfg.mines;
      st.playing = false; st.over = false; st.win = false;
      st.opened = 0; st.flags = 0; st.firstClick = true;
      st.startedAt = 0; st.elapsed = 0; st.boomAt = -1;
      st.cells = [];
      for (let i = 0; i < st.cols * st.rows; i++) {
        st.cells.push({ mine: false, open: false, flag: false, adj: 0 });
      }
      this.buildBoard();
      this.paintChips();
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🧨</span>
        <h3>지뢰 찾기</h3>
        <p>지뢰를 피해 <b>모든 안전한 칸</b>을 열면 이겨요.<br>첫 칸은 언제나 <b>안전</b>하니 걱정 마세요!</p>
        <div class="ms-pick">
          ${Object.keys(LEVELS).map(k => `
            <button class="ms-pick-btn${k === st.level ? ' is-on' : ''}" data-lv="${k}" type="button">
              <b>${LEVELS[k].ico} ${LEVELS[k].name}</b><i>${LEVELS[k].note}</i>
            </button>`).join('')}
        </div>
        <div class="oc-keys">
          · <b>좌클릭</b> = 칸 열기 &nbsp; · <b>우클릭</b> = 🚩 깃발<br>
          · 숫자는 <b>주변 8칸의 지뢰 수</b>예요<br>
          · 우클릭이 어려우면 <b>🚩 깃발 모드</b> 버튼을 켜세요!
        </div>
        <div class="ovl-actions"><button class="btn btn-mint" id="ms-start">시작! →</button></div>
      </div>`;
      PG.$('#ms-start', this.ovl).addEventListener('click', () => this.begin());
      PG.$$('[data-lv]', PG.$('.ms-pick', this.ovl)).forEach(b => b.addEventListener('click', () => {
        this.setLevel(b.dataset.lv, false);
        this.newGame();
      }));
      this.fitBoard();
    },

    begin() {
      const st = this.st;
      st.playing = true;
      this.ovl.hidden = true;
      PG.sfx.pop();
    },

    buildBoard() {
      const st = this.st;
      if (!this.board) return;
      this.board.style.setProperty('--cols', st.cols);
      this.board.style.setProperty('--rows', st.rows);
      this.board.innerHTML = st.cells.map((c, i) =>
        `<button class="ms-cell" data-i="${i}" type="button" role="gridcell" aria-label="${i + 1}번 칸"></button>`
      ).join('');
      this.cellEls = PG.$$('.ms-cell', this.board);
      this.fitBoard();
    },

    fitBoard() {
      const st = this.st;
      if (!st || !this.stage || !this.board) return;
      const pad = 14;
      const w = Math.max(120, this.stage.clientWidth - pad * 2);
      const h = Math.max(120, this.stage.clientHeight - pad * 2);
      const gap = st.cols > 12 ? 3 : 4;
      const cell = Math.floor(Math.min(
        (w - gap * (st.cols - 1)) / st.cols,
        (h - gap * (st.rows - 1)) / st.rows
      ));
      this.board.style.setProperty('--cell', Math.max(16, cell) + 'px');
      this.board.style.setProperty('--gap', gap + 'px');
    },

    idx(x, y) { return y * this.st.cols + x; },

    neighbors(i) {
      const st = this.st;
      const x = i % st.cols, y = Math.floor(i / st.cols);
      const out = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= st.cols || ny >= st.rows) continue;
          out.push(this.idx(nx, ny));
        }
      }
      return out;
    },

    /* 첫 클릭 뒤에 지뢰를 심어, 누른 칸과 그 주변은 반드시 비워 둡니다 */
    plantMines(safeIdx) {
      const st = this.st;
      const banned = new Set([safeIdx].concat(this.neighbors(safeIdx)));
      const pool = [];
      for (let i = 0; i < st.cells.length; i++) if (!banned.has(i)) pool.push(i);
      /* 판이 너무 작아 금지 구역이 크면, 누른 칸만 피합니다 */
      let list = pool;
      if (pool.length < st.mines) {
        list = [];
        for (let i = 0; i < st.cells.length; i++) if (i !== safeIdx) list.push(i);
      }
      const shuffled = PG.shuffle(list);
      for (let k = 0; k < st.mines && k < shuffled.length; k++) st.cells[shuffled[k]].mine = true;
      st.cells.forEach((c, i) => {
        c.adj = this.neighbors(i).filter(j => st.cells[j].mine).length;
      });
    },

    startTimer() {
      const st = this.st;
      st.startedAt = Date.now();
      clearInterval(this.tickIv);
      this.tickIv = setInterval(() => {
        if (!st.playing) return;
        st.elapsed = (Date.now() - st.startedAt) / 1000;
        this.paintChips();
      }, 200);
    },

    paintChips() {
      const st = this.st;
      if (!st) return;
      const left = document.getElementById('ms-left');
      const time = document.getElementById('ms-time');
      if (left) left.textContent = Math.max(0, st.mines - st.flags);
      if (time) time.textContent = PG.fmtTime((st.elapsed || 0) * 1000);
      const best = document.getElementById('ms-best');
      if (best) best.textContent = '🏆 내 최고 ' + PG.rank.personalBest('minesweeper').toLocaleString() + '점';
    },

    paintCell(i) {
      const st = this.st;
      const c = st.cells[i];
      const el = this.cellEls && this.cellEls[i];
      if (!el) return;
      el.className = 'ms-cell';
      el.textContent = '';
      if (c.open) {
        el.classList.add('is-open');
        if (c.mine) {
          el.classList.add('is-mine');
          el.textContent = '💣';
        } else if (c.adj > 0) {
          el.classList.add('is-n' + c.adj);
          el.textContent = String(c.adj);
        }
      } else if (c.flag) {
        el.classList.add('is-flag');
        el.textContent = '🚩';
      }
      el.disabled = c.open && !c.mine;
    },

    revealOrFlag(i, wantFlag) {
      const st = this.st;
      if (!st || st.over) return;
      if (!st.playing) {
        /* 시작 창이 떠 있으면 바로 시작 */
        if (PG.$('#ms-start', this.ovl)) this.begin();
        else return;
      }
      const c = st.cells[i];
      if (!c || c.open) return;

      if (wantFlag) {
        /* 깃발만 꽂은 것으로는 게임이 시작되지 않아요 (첫 '열기'에 지뢰를 심음) */
        if (!c.flag && st.flags >= st.mines) { PG.sfx.wrong(); PG.toast('🚩 깃발은 지뢰 수만큼만!'); return; }
        c.flag = !c.flag;
        st.flags += c.flag ? 1 : -1;
        PG.sfx.click();
        this.paintCell(i);
        this.paintChips();
        return;
      }

      if (c.flag) {                                  /* 깃발을 먼저 지우기 */
        c.flag = false;
        st.flags--;
        PG.sfx.click();
        this.paintCell(i);
        this.paintChips();
        return;
      }

      if (st.firstClick) {
        st.firstClick = false;
        this.plantMines(i);
        this.startTimer();
      }

      if (c.mine) { this.lose(i); return; }
      this.openFlood(i);
      this.paintChips();
      if (st.opened >= st.cells.length - st.mines) this.winGame();
    },

    openFlood(start) {
      const st = this.st;
      const stack = [start];
      const seen = new Set();
      while (stack.length) {
        const i = stack.pop();
        if (seen.has(i)) continue;
        seen.add(i);
        const c = st.cells[i];
        if (!c || c.open || c.flag || c.mine) continue;
        c.open = true;
        st.opened++;
        this.paintCell(i);
        if (c.adj === 0) this.neighbors(i).forEach(j => {
          const n = st.cells[j];
          if (n && !n.open && !n.flag && !n.mine) stack.push(j);
        });
      }
      PG.sfx.click();
    },

    lose(boomIdx) {
      const st = this.st;
      st.playing = false;
      st.over = true;
      clearInterval(this.tickIv);
      this.tickIv = 0;
      st.boomAt = boomIdx;
      st.cells.forEach((c, i) => {
        if (c.mine && !c.flag) { c.open = true; this.paintCell(i); }
        else if (!c.mine && c.flag) {
          const el = this.cellEls[i];
          if (el) { el.className = 'ms-cell is-open is-wrong'; el.textContent = '❌'; }
        }
      });
      this.paintCell(boomIdx);
      if (this.cellEls[boomIdx]) this.cellEls[boomIdx].classList.add('is-boom');
      PG.sfx.wrong();
      this.showResult(false);
    },

    winGame() {
      const st = this.st;
      st.playing = false;
      st.over = true;
      st.win = true;
      clearInterval(this.tickIv);
      this.tickIv = 0;
      st.elapsed = (Date.now() - st.startedAt) / 1000;
      st.cells.forEach((c, i) => {
        if (c.mine && !c.flag) { c.flag = true; st.flags++; this.paintCell(i); }
      });
      this.paintChips();

      const cfg = this.cfg();
      const sec = Math.max(1, st.elapsed);
      const fast = Math.max(0, 1 - Math.max(0, sec - 20) / 300);   /* 빨리 풀수록 최대 +100% */
      const score = Math.round(cfg.base * (1 + fast));
      const prev = PG.rank.personalBest('minesweeper');
      PG.rank.add({
        game: 'minesweeper', score,
        detail: cfg.name + ' ' + cfg.cols + '×' + cfg.rows + ' · ' + Math.round(sec) + '초'
      });
      PG.sfx.win();
      this.showResult(true, score, prev);
    },

    showResult(win, score, prev) {
      const st = this.st;
      const cfg = this.cfg();
      const sec = Math.round(st.elapsed || 0);
      const best = PG.rank.personalBest('minesweeper');
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">${win ? '🎉' : '💥'}</span>
        <h3>${win ? '모두 찾았어요! 클리어!' : '펑! 지뢰를 밟았어요'}</h3>
        <p>${win
          ? `<b>${cfg.ico} ${cfg.name}</b> 판을 <b>${sec}초</b> 만에 다 열었어요!`
          : `아쉬워요. <b>다시</b> 하면 첫 칸은 또 안전하답니다!`}</p>
        <div class="oc-score">
          <span class="ocs"><b>${cfg.name}</b><i>난이도</i></span>
          <span class="ocs"><b>${sec}초</b><i>걸린 시간</i></span>
          <span class="ocs"><b>${win ? (score || 0).toLocaleString() : 0}</b><i>점수</i></span>
        </div>
        ${win ? `<div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${score > prev ? ' · 신기록!' : ''}</div>` : ''}
        <div class="ovl-actions">
          <button class="btn btn-mint" id="ms-again2">${win ? '한 판 더!' : '다시 도전!'}</button>
          <button class="btn" id="ms-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#ms-again2', this.ovl).addEventListener('click', () => this.newGame());
      PG.$('#ms-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      return {
        level: st.level, cols: st.cols, rows: st.rows, mines: st.mines,
        playing: !!st.playing, over: !!st.over, win: !!st.win,
        opened: st.opened || 0, flags: st.flags || 0, flagMode: !!st.flagMode,
        firstClick: !!st.firstClick, elapsed: Math.round(st.elapsed || 0),
        minesAt: (st.cells || []).map((c, i) => (c.mine ? i : -1)).filter(i => i >= 0),
        openAt: (st.cells || []).map((c, i) => (c.open ? i : -1)).filter(i => i >= 0),
        cells: (st.cells || []).length
      };
    }
  };
})();
