/* ══════════════════════════════════════════════════════════════
   playground/game-tetris.js — 🧱 테트리스
   · canvas 로 그리는 10×20 판 · 표준 7종 블록(I O T S Z J L)
   · 다음 블록 미리보기 · 고스트 블록(떨어질 자리 그림자)
   · 키보드 : ← → 이동 · ↑ 회전 · ↓ 소프트 드롭 · Space 하드 드롭 · P 일시정지
     (게임 중 화살표·스페이스의 브라우저 기본 스크롤을 막습니다)
   · 마우스·터치용 보조 버튼도 있어요
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const COLS = 10, ROWS = 20;
  const SHAPES = {
    I: { m: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], c: '#7FD6F5', c2: '#CDEFFF' },
    O: { m: [[1, 1], [1, 1]], c: '#FFD166', c2: '#FFF0BE' },
    T: { m: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], c: '#C9B8FF', c2: '#EDE4FF' },
    S: { m: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], c: '#8FE3B8', c2: '#D8F8E9' },
    Z: { m: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], c: '#FF9EB5', c2: '#FFDCE5' },
    J: { m: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], c: '#8FB3FF', c2: '#DAE7FF' },
    L: { m: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], c: '#FFB27F', c2: '#FFE3CC' }
  };
  const KEYS = Object.keys(SHAPES);

  function rotCW(m) {
    const n = m.length;
    const out = [];
    for (let y = 0; y < n; y++) {
      out.push([]);
      for (let x = 0; x < n; x++) out[y].push(m[n - 1 - x][y]);
    }
    return out;
  }

  const G = PG.games.tetris = {
    id: 'tetris',
    st: null,
    raf: 0,
    last: 0,

    mount(root) {
      const self = this;
      this.st = {
        playing: false, paused: false, over: false,
        board: Array.from({ length: ROWS }, () => new Array(COLS).fill('')),
        piece: null, next: null,
        score: 0, lines: 0, level: 1,
        acc: 0, drop: 800, flash: 0, started: false
      };

      root.innerHTML = PG.gameHead('tetris', `
        <span class="chip is-hot">🧱 <b id="tt-score">0</b></span>
        <span class="chip is-sky">📏 <b id="tt-lines">0</b></span>
        <span class="chip is-mint">⚡ <b id="tt-level">1</b>단계</span>
      `) + `
      <div class="tt-wrap">
        <aside class="tt-side tt-left">
          <b class="tt-side-t">🧱 레벨 진행</b>
          <div class="tt-gauge"><i id="tt-gauge"></i></div>
          <span class="tt-gauge-note" id="tt-gauge-note">다음 단계까지 10줄</span>
          <div class="tt-stats">
            <div><span>점수</span><b id="tt-score2">0</b></div>
            <div><span>지운 줄</span><b id="tt-lines2">0</b></div>
            <div><span>단계</span><b id="tt-level2">1</b></div>
          </div>
          <p class="tt-best" id="tt-best">🏆 내 최고 0점</p>
          <p class="tt-tip">가로줄을 <b>꽉 채우면</b> 그 줄이 사라져요.<br>한 번에 <b>4줄</b>을 지우면 보너스!</p>
        </aside>
        <div class="tt-stage stage-box" id="tt-stage">
          <canvas class="tt-canvas" id="tt-canvas"></canvas>
          <div class="ovl" id="tt-ovl"></div>
        </div>
        <aside class="tt-side tt-right">
          <div class="tt-nextbox">
            <span>다음 블록</span>
            <canvas class="tt-nextcanvas" id="tt-nextcanvas" width="150" height="150"></canvas>
          </div>
          <div class="tt-pad" id="tt-pad">
            <button type="button" data-act="left" aria-label="왼쪽으로">←</button>
            <button type="button" data-act="rot" aria-label="회전">⟳</button>
            <button type="button" data-act="right" aria-label="오른쪽으로">→</button>
            <button type="button" class="is-wide" data-act="drop" aria-label="한 칸 내리기">↓ 내리기</button>
            <button type="button" class="is-wide" data-act="hard" aria-label="바닥까지">⤓ 한 번에</button>
            <button type="button" data-act="pause" aria-label="일시정지">⏸</button>
          </div>
          <div class="tt-keys">
            <span><b>←</b><b>→</b> 이동</span>
            <span><b>↑</b> 회전</span>
            <span><b>↓</b> 내리기</span>
            <span><b>Space</b> 한 번에</span>
            <span><b>P</b> 일시정지</span>
          </div>
        </aside>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#tt-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.nextCanvas = PG.$('#tt-nextcanvas', root);
      this.nctx = this.nextCanvas.getContext('2d');
      this.stage = PG.$('#tt-stage', root);
      this.ovl = PG.$('#tt-ovl', root);

      /* 보조 버튼 */
      const pad = PG.$('#tt-pad', root);
      if (pad) pad.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        e.preventDefault();
        this.act(b.dataset.act);
      });

      /* 키보드 — 게임 중에는 브라우저 기본 스크롤을 막습니다 */
      this._key = e => {
        if (PG.current !== 'tetris' || !this.st) return;
        const k = e.key;
        const scrollKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar', 'PageDown', 'PageUp'];
        if (scrollKeys.indexOf(k) >= 0) e.preventDefault();
        if (e.repeat) {
          /* 꾹 누르면 계속 움직이도록 (좌우·아래만) */
          if (k === 'ArrowLeft') this.move(-1);
          else if (k === 'ArrowRight') this.move(1);
          else if (k === 'ArrowDown') this.softDrop();
          return;
        }
        if (k === 'ArrowLeft') this.move(-1);
        else if (k === 'ArrowRight') this.move(1);
        else if (k === 'ArrowUp') this.rotate();
        else if (k === 'ArrowDown') this.softDrop();
        else if (k === ' ' || k === 'Spacebar') this.hardDrop();
        else if (k === 'p' || k === 'P') this.togglePause();
      };
      window.addEventListener('keydown', this._key);

      this.resize();
      this._resize = () => this.resize();
      window.addEventListener('resize', this._resize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(this._resize);
        this.ro.observe(this.stage);
      }

      this.last = 0;
      this._tick = t => this.tick(t);
      this.raf = requestAnimationFrame(this._tick);
      this.paintBest();
      this.showStart();
    },

    unmount() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this._resize) window.removeEventListener('resize', this._resize);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      window.removeEventListener('keydown', this._key);
      if (this.st) this.st.playing = false;
    },

    resize() {
      if (!this.canvas || !this.stage) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.canvas.getBoundingClientRect();
      this.W = Math.max(180, r.width);
      this.H = Math.max(240, r.height);
      this.cell = Math.max(10, Math.min(this.W / COLS, this.H / ROWS));
      this.bw = this.cell * COLS;
      this.bh = this.cell * ROWS;
      this.ox = (this.W - this.bw) / 2;
      this.oy = (this.H - this.bh) / 2;
      this.canvas.width = Math.round(this.W * dpr);
      this.canvas.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw();
      this.drawNext();
    },

    /* ── 시작 · 결과 ─────────────────────────────────────── */
    showStart() {
      const st = this.st;
      st.playing = false;
      st.paused = false;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🧱</span>
        <h3>테트리스</h3>
        <p>떨어지는 블록을 쌓아 <b>가로줄을 꽉 채워</b> 지우세요.<br>한 번에 <b>4줄</b>을 지우면 큰 점수!</p>
        <div class="oc-keys">
          · <b>←</b> <b>→</b> 이동 &nbsp;· <b>↑</b> 회전<br>
          · <b>↓</b> 한 칸 내리기 &nbsp;· <b>Space</b> 바닥까지<br>
          · <b>P</b> 일시정지 &nbsp;· 화면의 버튼으로도 조작할 수 있어요
        </div>
        <div class="ovl-actions"><button class="btn btn-mint" id="tt-start">시작! →</button></div>
      </div>`;
      PG.$('#tt-start', this.ovl).addEventListener('click', () => this.start());
      this.draw();
    },

    start() {
      const st = this.st;
      st.board = [];
      for (let y = 0; y < ROWS; y++) st.board.push(new Array(COLS).fill(''));
      st.score = 0; st.lines = 0; st.level = 1;
      st.acc = 0; st.drop = 800; st.flash = 0;
      st.over = false; st.paused = false; st.playing = true; st.started = true;
      st.next = PG.pick(KEYS);
      this.spawn();
      this.ovl.hidden = true;
      this.paintChips();
      PG.sfx.pop();
    },

    spawn() {
      const st = this.st;
      const type = st.next || PG.pick(KEYS);
      st.next = PG.pick(KEYS);
      const shape = SHAPES[type];
      const m = shape.m.map(row => row.slice());
      const p = { type, m, x: Math.floor((COLS - m.length) / 2), y: type === 'I' ? -1 : 0 };
      st.piece = p;
      this.drawNext();
      if (this.collide(p.m, p.x, p.y)) this.gameOver();
    },

    collide(m, px, py) {
      const st = this.st;
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m.length; x++) {
          if (!m[y][x]) continue;
          const bx = px + x, by = py + y;
          if (bx < 0 || bx >= COLS || by >= ROWS) return true;
          if (by >= 0 && st.board[by][bx]) return true;
        }
      }
      return false;
    },

    act(a) {
      if (a === 'left') this.move(-1);
      else if (a === 'right') this.move(1);
      else if (a === 'rot') this.rotate();
      else if (a === 'drop') this.softDrop();
      else if (a === 'hard') this.hardDrop();
      else if (a === 'pause') this.togglePause();
    },

    move(dx) {
      const st = this.st;
      if (!st || !st.playing || st.paused || !st.piece) return;
      if (!this.collide(st.piece.m, st.piece.x + dx, st.piece.y)) {
        st.piece.x += dx;
        PG.sfx.click();
        this.draw();
      }
    },

    rotate() {
      const st = this.st;
      if (!st || !st.playing || st.paused || !st.piece) return;
      const m = rotCW(st.piece.m);
      const kicks = [0, -1, 1, -2, 2];
      for (let i = 0; i < kicks.length; i++) {
        if (!this.collide(m, st.piece.x + kicks[i], st.piece.y)) {
          st.piece.m = m;
          st.piece.x += kicks[i];
          PG.sfx.click();
          this.draw();
          return;
        }
      }
      /* 벽에 붙어 있으면 한 칸 위로 올려 회전 시도 */
      if (!this.collide(m, st.piece.x, st.piece.y - 1)) {
        st.piece.m = m;
        st.piece.y -= 1;
        PG.sfx.click();
        this.draw();
      }
    },

    stepDown() {
      const st = this.st;
      if (!st.piece) return false;
      if (!this.collide(st.piece.m, st.piece.x, st.piece.y + 1)) {
        st.piece.y += 1;
        return true;
      }
      this.lock();
      return false;
    },

    softDrop() {
      const st = this.st;
      if (!st || !st.playing || st.paused) return;
      if (this.stepDown()) { st.score += 1; this.paintChips(); }
      this.draw();
    },

    hardDrop() {
      const st = this.st;
      if (!st || !st.playing || st.paused || !st.piece) return;
      let d = 0;
      while (!this.collide(st.piece.m, st.piece.x, st.piece.y + 1)) {
        st.piece.y += 1;
        d++;
      }
      st.score += d * 2;
      PG.sfx.pop();
      this.lock();
      this.paintChips();
      this.draw();
    },

    lock() {
      const st = this.st;
      const p = st.piece;
      if (!p) return;
      for (let y = 0; y < p.m.length; y++) {
        for (let x = 0; x < p.m.length; x++) {
          if (!p.m[y][x]) continue;
          const by = p.y + y, bx = p.x + x;
          if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) st.board[by][bx] = p.type;
        }
      }
      st.piece = null;
      this.clearLines();
      this.spawn();
    },

    clearLines() {
      const st = this.st;
      let cleared = 0;
      for (let y = ROWS - 1; y >= 0; y--) {
        if (st.board[y].every(v => v)) {
          st.board.splice(y, 1);
          st.board.unshift(new Array(COLS).fill(''));
          cleared++;
          y++;
        }
      }
      if (!cleared) return;
      const pts = [0, 100, 300, 500, 800][cleared] * st.level;
      st.score += pts;
      st.lines += cleared;
      const lv = 1 + Math.floor(st.lines / 10);
      if (lv !== st.level) {
        st.level = lv;
        st.drop = Math.max(120, 800 - (lv - 1) * 70);
        PG.sfx.level();
        PG.toast('⚡ ' + lv + '단계! 더 빨라져요');
      } else {
        PG.sfx.correct();
      }
      if (cleared === 4) PG.toast('🎉 4줄 한 번에! +' + pts + '점');
      st.flash = 0.22;
      this.paintChips();
    },

    togglePause() {
      const st = this.st;
      if (!st || !st.playing || st.over) return;
      st.paused = !st.paused;
      if (st.paused) {
        this.ovl.hidden = false;
        this.ovl.innerHTML = `<div class="ovl-card">
          <span class="oc-emoji">⏸</span>
          <h3>잠깐 쉬는 중</h3>
          <p>다시 하려면 <b>계속</b>을 눌러요.</p>
          <div class="ovl-actions">
            <button class="btn btn-mint" id="tt-resume">계속 →</button>
            <button class="btn" id="tt-quit">그만두기</button>
          </div>
        </div>`;
        PG.$('#tt-resume', this.ovl).addEventListener('click', () => this.togglePause());
        PG.$('#tt-quit', this.ovl).addEventListener('click', () => { this.ovl.hidden = true; PG.go('hub'); });
      } else {
        this.ovl.hidden = true;
      }
      this.paintChips();
    },

    gameOver() {
      const st = this.st;
      if (st.over) return;
      st.playing = false;
      st.over = true;
      const score = Math.round(st.score);
      const prev = PG.rank.personalBest('tetris');
      PG.rank.add({
        game: 'tetris', score,
        detail: st.lines + '줄 · ' + st.level + '단계'
      });
      PG.sfx.heart();
      const best = Math.max(prev, score);
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🧱</span>
        <h3>게임 끝!</h3>
        <p>블록이 위까지 쌓였어요. 한 판 더 해 볼까요?</p>
        <div class="oc-score">
          <span class="ocs"><b>${score.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${st.lines}</b><i>지운 줄</i></span>
          <span class="ocs"><b>${st.level}</b><i>단계</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-mint" id="tt-again">한 판 더!</button>
          <button class="btn" id="tt-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#tt-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#tt-home', this.ovl).addEventListener('click', () => PG.go('hub'));
      this.paintBest();
    },

    paintChips() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('tt-score', Math.round(st.score).toLocaleString());
      set('tt-lines', st.lines);
      set('tt-level', st.level);
      set('tt-score2', Math.round(st.score).toLocaleString());
      set('tt-lines2', st.lines);
      set('tt-level2', st.level);
      const gauge = document.getElementById('tt-gauge');
      if (gauge) gauge.style.width = ((st.lines % 10) / 10 * 100) + '%';
      const note = document.getElementById('tt-gauge-note');
      if (note) note.textContent = '다음 단계까지 ' + (10 - (st.lines % 10)) + '줄';
      this.paintBest();
    },

    paintBest() {
      const el = document.getElementById('tt-best');
      if (el) el.textContent = '🏆 내 최고 ' + PG.rank.personalBest('tetris').toLocaleString() + '점';
    },

    tick(now) {
      this.raf = requestAnimationFrame(this._tick);
      const st = this.st;
      if (!st) return;
      if (!this.last) this.last = now;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (st.playing && !st.paused) {
        if (st.flash > 0) st.flash = Math.max(0, st.flash - dt);
        st.acc += dt * 1000;
        while (st.acc >= st.drop) {
          st.acc -= st.drop;
          if (!this.stepDown()) break;
        }
        this.draw();
      }
    },

    /* ══ 그리기 ═══════════════════════════════════════════ */
    draw() {
      const ctx = this.ctx;
      const st = this.st;
      if (!ctx || !st || !this.cell) return;
      if (!st.board || !st.board.length) return;
      const c = this.cell, ox = this.ox, oy = this.oy;
      ctx.clearRect(0, 0, this.W, this.H);

      /* 판 배경 */
      const bg = ctx.createLinearGradient(0, 0, 0, this.H);
      bg.addColorStop(0, '#FBFAFF');
      bg.addColorStop(1, '#F1F6FF');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.W, this.H);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, this.bw, this.bh);
      ctx.fillStyle = '#FFFDF8';
      ctx.fill();
      ctx.restore();

      /* 격자 */
      ctx.strokeStyle = 'rgba(150,135,170,.14)';
      ctx.lineWidth = 1;
      for (let x = 1; x < COLS; x++) {
        ctx.beginPath(); ctx.moveTo(ox + x * c, oy); ctx.lineTo(ox + x * c, oy + this.bh); ctx.stroke();
      }
      for (let y = 1; y < ROWS; y++) {
        ctx.beginPath(); ctx.moveTo(ox, oy + y * c); ctx.lineTo(ox + this.bw, oy + y * c); ctx.stroke();
      }

      /* 쌓인 블록 */
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const t = st.board[y][x];
          if (t) this.block(ox + x * c, oy + y * c, c, SHAPES[t]);
        }
      }

      /* 고스트 블록 + 현재 블록 */
      const p = st.piece;
      if (p) {
        let gy = p.y;
        while (!this.collide(p.m, p.x, gy + 1)) gy++;
        ctx.save();
        ctx.globalAlpha = 0.28;
        for (let y = 0; y < p.m.length; y++) {
          for (let x = 0; x < p.m.length; x++) {
            if (!p.m[y][x]) continue;
            const by = gy + y;
            if (by < 0) continue;
            this.block(ox + (p.x + x) * c, oy + by * c, c, SHAPES[p.type], true);
          }
        }
        ctx.restore();
        for (let y = 0; y < p.m.length; y++) {
          for (let x = 0; x < p.m.length; x++) {
            if (!p.m[y][x]) continue;
            const by = p.y + y;
            if (by < 0) continue;
            this.block(ox + (p.x + x) * c, oy + by * c, c, SHAPES[p.type]);
          }
        }
      }

      /* 판 테두리 */
      ctx.strokeStyle = 'rgba(150,135,170,.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, this.bw, this.bh);

      /* 줄 지울 때 반짝 */
      if (st.flash > 0) {
        ctx.fillStyle = 'rgba(255,246,214,' + (st.flash * 2.6) + ')';
        ctx.fillRect(ox, oy, this.bw, this.bh);
      }

      /* 일시정지 중이면 흐리게 */
      if (st.paused) {
        ctx.fillStyle = 'rgba(255,251,243,.55)';
        ctx.fillRect(ox, oy, this.bw, this.bh);
      }
    },

    block(x, y, size, shape, ghost) {
      const ctx = this.ctx;
      const inset = Math.max(1, size * 0.06);
      const r = Math.max(2, size * 0.16);
      const w = size - inset * 2;
      ctx.beginPath();
      if (ghost) {
        ctx.setLineDash([Math.max(3, size * 0.16), Math.max(2, size * 0.12)]);
        ctx.strokeStyle = shape.c;
        ctx.lineWidth = Math.max(1.5, size * 0.08);
        this.roundRect(x + inset, y + inset, w, w, r);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      const g = ctx.createLinearGradient(x, y, x + size, y + size);
      g.addColorStop(0, shape.c2);
      g.addColorStop(0.45, shape.c);
      g.addColorStop(1, shape.c);
      ctx.fillStyle = g;
      this.roundRect(x + inset, y + inset, w, w, r);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,70,110,.28)';
      ctx.lineWidth = Math.max(1, size * 0.05);
      this.roundRect(x + inset, y + inset, w, w, r);
      ctx.stroke();
      /* 하이라이트 */
      ctx.beginPath();
      ctx.arc(x + size * 0.34, y + size * 0.32, size * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fill();
    },

    roundRect(x, y, w, h, r) {
      const ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    },

    drawNext() {
      const ctx = this.nctx;
      const st = this.st;
      if (!ctx || !st || !this.nextCanvas) return;
      /* 캔버스 논리 크기를 화면에 보이는 정사각형 크기 × 화소밀도로 맞춥니다.
         (고정 150px 비트맵을 늘이면 흐려지고, CSS 비율이 틀어지면 블록이 납작해져요) */
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = this.nextCanvas.getBoundingClientRect();
      const W = Math.max(40, Math.round(box.width || this.nextCanvas.clientWidth || 100));
      const H = Math.max(40, Math.round(box.height || box.width || 100));
      const px = Math.round(W * dpr), py = Math.round(H * dpr);
      if (this.nextCanvas.width !== px || this.nextCanvas.height !== py) {
        this.nextCanvas.width = px;
        this.nextCanvas.height = py;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = st.next;
      if (!t) return;
      const shape = SHAPES[t];
      const m = shape.m;
      let minX = 9, maxX = -1, minY = 9, maxY = -1;
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m.length; x++) {
          if (!m[y][x]) continue;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
      }
      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      /* 정사각형 셀 — 가로·세로에 같은 size 를 씁니다 */
      const size = Math.min(W / (bw + 0.7), H / (bh + 0.7));
      const dx = (W - bw * size) / 2, dy = (H - bh * size) / 2;
      const saved = this.ctx;
      this.ctx = ctx;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!m[y][x]) continue;
          this.block(dx + (x - minX) * size, dy + (y - minY) * size, size, shape);
        }
      }
      this.ctx = saved;
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      const p = st.piece;
      return {
        playing: !!st.playing, paused: !!st.paused, over: !!st.over,
        score: Math.round(st.score || 0), lines: st.lines || 0, level: st.level || 1,
        drop: st.drop, next: st.next,
        piece: p ? { type: p.type, x: p.x, y: p.y } : null,
        rows: (st.board || []).map(row => row.map(c => (c ? 1 : 0)).join('')),
        filled: (st.board || []).reduce((a, row) => a + row.filter(Boolean).length, 0),
        cell: +(this.cell || 0).toFixed(2)
      };
    }
  };
})();
