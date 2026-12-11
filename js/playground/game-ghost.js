/* ══════════════════════════════════════════════════════════════
   playground/game-ghost.js — 🕯️ 으스스 유령 피하기 (미로 열쇠 찾기)
   · 손전등 시야로 어두운 미로를 걸으며 열쇠 3개를 모아 출구로!
   · 방향키 / WASD / 화면 방향 버튼 · 유령에게 닿으면 촛불 하나가 꺼져요
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const COLS = 15, ROWS = 11;
  const DIRS = {
    up: { dx: 0, dy: -1, wall: 'n', back: 's' },
    down: { dx: 0, dy: 1, wall: 's', back: 'n' },
    left: { dx: -1, dy: 0, wall: 'w', back: 'e' },
    right: { dx: 1, dy: 0, wall: 'e', back: 'w' }
  };
  const DIRNAMES = Object.keys(DIRS);

  const G = PG.games.ghost = {
    id: 'ghost',
    st: null,
    raf: 0,

    mount(root) {
      const self = this;
      this.st = {
        playing: false, over: false, won: false,
        cells: [], keys: [], ghosts: [], candles: 3,
        player: null, elapsed: 0, invuln: 0, flash: 0,
        best: PG.rank.personalBest('ghost'), startedAt: 0
      };

      root.innerHTML = PG.gameHead('ghost', `
        <span class="chip is-hot">🔑 열쇠 <b id="gh-keys">0/3</b></span>
        <span class="chip is-sky">🕯️ <b id="gh-candles">3</b></span>
        <span class="chip is-mint">🏆 <b id="gh-best">${this.st.best}</b></span>
      `) + `
      <div class="gh-wrap">
        <div class="gh-stage stage-box" id="gh-stage">
          <canvas class="gh-canvas" id="gh-canvas"></canvas>
          <div class="ovl" id="gh-ovl"></div>
          <div class="gh-dpad" id="gh-dpad" aria-label="이동 버튼">
            <button data-dir="up" class="gh-up" aria-label="위">▲</button>
            <button data-dir="left" class="gh-left" aria-label="왼쪽">◀</button>
            <button data-dir="down" class="gh-down" aria-label="아래">▼</button>
            <button data-dir="right" class="gh-right" aria-label="오른쪽">▶</button>
          </div>
        </div>
        <div class="gh-side">
          <div class="gh-tip" id="gh-tip">
            <b>🕯️ 손전등이 비치는 곳만 보여요.</b>
            <p>열쇠 3개를 모두 모아 오른쪽 위 <b>출구 🚪</b>로 가면 탈출! 유령에게 닿으면 촛불이 하나 꺼져요.</p>
          </div>
          <div class="gh-legend">
            <span><i class="gl-key">🔑</i>열쇠</span>
            <span><i class="gl-exit">🚪</i>출구</span>
            <span><i class="gl-ghost">👻</i>유령</span>
          </div>
          <p class="gh-keys-hint">방향키 · <b>WASD</b> · 화면 버튼으로 움직여요.</p>
        </div>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#gh-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.stage = PG.$('#gh-stage', root);
      this.ovl = PG.$('#gh-ovl', root);
      this.tip = PG.$('#gh-tip', root);

      this._key = (e) => {
        if (PG.current !== 'ghost') return;
        const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
        const dir = map[e.key];
        if (!dir) return;
        e.preventDefault();
        self.move(dir);
      };
      window.addEventListener('keydown', this._key);
      PG.$$('#gh-dpad [data-dir]', root).forEach(b => {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); self.move(b.dataset.dir); });
      });

      this.resize();
      this._resize = () => self.resize();
      window.addEventListener('resize', this._resize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(this._resize);
        this.ro.observe(this.stage);
      }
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
      const r = this.canvas.getBoundingClientRect();   /* 테두리 안쪽 실제 캔버스 크기 */
      this.W = Math.max(320, r.width);
      this.H = Math.max(260, r.height);
      this.cell = Math.min(this.W / COLS, this.H / ROWS);
      this.ox = (this.W - this.cell * COLS) / 2;
      this.oy = (this.H - this.cell * ROWS) / 2;
      this.canvas.width = Math.round(this.W * dpr);
      this.canvas.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw(0);
    },

    showStart() {
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🕯️</span>
        <h3>으스스 유령 피하기</h3>
        <p>어두운 복도에서 <b>열쇠 3개</b>를 찾아 출구로 나가요.</p>
        <div class="oc-keys">· 방향키 · WASD · 화면 버튼으로 이동<br>· 유령에게 닿으면 <b>촛불</b>이 하나 꺼져요 (3개)<br>· 촛불이 다 꺼지면 처음부터!</div>
        <div class="ovl-actions"><button class="btn btn-lav" id="gh-start">들어가기 →</button></div>
      </div>`;
      PG.$('#gh-start', this.ovl).addEventListener('click', () => this.start());
    },

    /* ── 미로 만들기 (DFS) ─────────────────────────────── */
    buildMaze() {
      const cells = [];
      for (let y = 0; y < ROWS; y++) {
        cells.push([]);
        for (let x = 0; x < COLS; x++) cells[y].push({ n: true, e: true, s: true, w: true, v: false });
      }
      const stack = [[0, ROWS - 1]];
      cells[ROWS - 1][0].v = true;
      const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
      while (stack.length) {
        const [x, y] = stack[stack.length - 1];
        const opts = [];
        if (y > 0 && !cells[y - 1][x].v) opts.push(['n', 0, -1]);
        if (y < ROWS - 1 && !cells[y + 1][x].v) opts.push(['s', 0, 1]);
        if (x > 0 && !cells[y][x - 1].v) opts.push(['w', -1, 0]);
        if (x < COLS - 1 && !cells[y][x + 1].v) opts.push(['e', 1, 0]);
        if (!opts.length) { stack.pop(); continue; }
        const [d, dx, dy] = opts[Math.floor(Math.random() * opts.length)];
        cells[y][x][d] = false;
        cells[y + dy][x + dx][OPP[d]] = false;
        cells[y + dy][x + dx].v = true;
        stack.push([x + dx, y + dy]);
      }
      return cells;
    },

    farCells(fromX, fromY, n) {
      const out = [];
      const tried = new Set();
      let guard = 0;
      while (out.length < n && guard++ < 500) {
        const x = PG.randInt(0, COLS - 1), y = PG.randInt(0, ROWS - 1);
        const key = x + ',' + y;
        if (tried.has(key)) continue;
        if (Math.abs(x - fromX) + Math.abs(y - fromY) < 5) continue;
        if (x === 0 && y === ROWS - 1) continue;
        tried.add(key);
        out.push({ cx: x, cy: y });
      }
      return out;
    },

    start() {
      const st = this.st;
      st.cells = this.buildMaze();
      st.playing = true;
      st.over = false;
      st.won = false;
      st.candles = 3;
      st.elapsed = 0;
      st.invuln = 0;
      st.flash = 0;
      st.startedAt = performance.now();
      st.keys = this.farCells(0, ROWS - 1, 3);
      /* 출구 자리에 열쇠가 겹치지 않게 */
      st.keys = st.keys.map(k => (k.cx === COLS - 1 && k.cy === 0) ? { cx: COLS - 1, cy: ROWS - 1 } : k);
      /* 출구는 오른쪽 위 */
      st.exit = { cx: COLS - 1, cy: 0 };
      st.player = {
        cx: 0, cy: ROWS - 1, px: 0, py: ROWS - 1, moving: 0, face: 'up'
      };
      st.ghosts = this.farCells(0, ROWS - 1, 4).map((c, i) => ({
        cx: c.cx, cy: c.cy, px: c.cx, py: c.cy, moving: 0, wait: 0.4 + i * 0.35, face: 'down'
      }));
      this.ovl.hidden = true;
      this.tip.innerHTML = '<b>🕯️ 손전등이 비치는 곳만 보여요.</b><p>열쇠 3개를 모두 모아 오른쪽 위 <b>출구 🚪</b>로 가면 탈출! 유령에게 닿으면 촛불이 하나 꺼져요.</p>';
      this.paint();
      PG.sfx.pop();
      const self = this;
      cancelAnimationFrame(this.raf);
      let last = performance.now();
      const loop = (t) => {
        if (!st.playing) return;
        const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
        last = t;
        self.step(dt);
        self.draw(t);
        self.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    },

    move(dir) {
      const st = this.st;
      if (!st || !st.playing || st.over) return;
      const d = DIRS[dir];
      const p = st.player;
      if (!p || p.moving > 0) return;
      const cell = st.cells[p.cy][p.cx];
      p.face = dir;
      if (cell[d.wall]) {                                    /* 벽에 부딪힘 */
        PG.sfx.click();
        return;
      }
      const nx = p.cx + d.dx, ny = p.cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
      p.cx = nx; p.cy = ny;
      p.moving = 0.16;
      p.fromX = p.px; p.fromY = p.py;
    },

    step(dt) {
      const st = this.st;
      st.elapsed += dt;
      if (st.invuln > 0) st.invuln -= dt;

      /* 플레이어 이동 보간 */
      const p = st.player;
      if (p.moving > 0) {
        p.moving = Math.max(0, p.moving - dt);
        const t = 1 - p.moving / 0.16;
        p.px = PG.clamp(p.fromX + (p.cx - p.fromX) * t, 0, COLS - 1);
        p.py = PG.clamp(p.fromY + (p.cy - p.fromY) * t, 0, ROWS - 1);
        if (p.moving === 0) { p.px = p.cx; p.py = p.cy; this.arrive(); }
      }

      /* 유령 이동 */
      st.ghosts.forEach(g => {
        if (g.moving > 0) {
          g.moving = Math.max(0, g.moving - dt);
          const t = 1 - g.moving / 0.34;
          g.px = g.fromX + (g.cx - g.fromX) * t;
          g.py = g.fromY + (g.cy - g.fromY) * t;
          if (g.moving === 0) { g.px = g.cx; g.py = g.cy; }
          return;
        }
        g.wait -= dt;
        if (g.wait > 0) return;
        const cell = st.cells[g.cy][g.cx];
        const opts = DIRNAMES.filter(dn => !cell[DIRS[dn].wall]);
        let pick = opts[Math.floor(Math.random() * opts.length)];
        if (opts.length > 1 && g.lastDir) {
          const notBack = opts.filter(dn => dn !== DIRS[g.lastDir].back);
          if (notBack.length) pick = notBack[Math.floor(Math.random() * notBack.length)];
        }
        if (!pick) { g.wait = 0.5; return; }
        const d = DIRS[pick];
        g.fromX = g.px; g.fromY = g.py;
        g.cx += d.dx; g.cy += d.dy;
        g.lastDir = pick;
        g.moving = 0.34;
        g.wait = 0.55 + Math.random() * 0.5;
      });

      /* 유령 충돌 */
      if (st.invuln <= 0) {
        for (const g of st.ghosts) {
          const dx = (g.px - p.px), dy = (g.py - p.py);
          if (Math.hypot(dx, dy) < 0.62) { this.hit(g); break; }
        }
      }

      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2.4);
    },

    arrive() {
      const st = this.st;
      const p = st.player;
      const kidx = st.keys.findIndex(k => k.cx === p.cx && k.cy === p.cy);
      if (kidx >= 0) {
        st.keys.splice(kidx, 1);
        PG.sfx.correct();
        this.paint();
        this.tip.innerHTML = st.keys.length
          ? `<b>🔑 열쇠를 찾았어요!</b><p>남은 열쇠 <b>${st.keys.length}개</b>를 찾아 오른쪽 위 출구로!</p>`
          : '<b>🔑 열쇠 3개를 다 모았어요!</b><p>이제 오른쪽 위 <b>출구 🚪</b>로 가면 탈출!</p>';
      }
      if (p.cx === st.exit.cx && p.cy === st.exit.cy) {
        if (st.keys.length) {
          this.tip.innerHTML = '<b>🚪 문이 잠겨 있어요!</b><p>열쇠를 <b>' + st.keys.length + '개</b> 더 모아야 문이 열려요.</p>';
          PG.sfx.wrong();
        } else {
          this.win();
        }
      }
    },

    hit(g) {
      const st = this.st;
      st.candles -= 1;
      st.flash = 1;
      st.invuln = 1.6;
      PG.sfx.heart();
      this.paint();
      if (st.candles <= 0) { this.gameOver(); return; }
      /* 유령을 멀리 보내고 다시 시작할 수 있게 */
      const far = this.farCells(st.player.cx, st.player.cy, 1)[0];
      if (far) { g.cx = far.cx; g.cy = far.cy; g.px = far.cx; g.py = far.cy; g.moving = 0; }
      this.tip.innerHTML = '<b>👻 으악! 유령이 나타났어요!</b><p>촛불이 하나 꺼졌어요. 남은 촛불 <b>' + st.candles + '개</b>. 조심조심!</p>';
    },

    paint() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('gh-keys', (3 - st.keys.length) + '/3');
      set('gh-candles', st.candles);
      set('gh-best', PG.rank.personalBest('ghost'));
    },

    draw() {
      const ctx = this.ctx;
      if (!ctx) return;
      const st = this.st;
      if (!st || !st.cells || !st.cells.length) return;
      const c = this.cell, ox = this.ox, oy = this.oy;
      const W = this.W, H = this.H;

      ctx.fillStyle = '#07040F';
      ctx.fillRect(0, 0, W, H);

      /* 바닥 */
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#171029' : '#1B1330';
          ctx.fillRect(ox + x * c, oy + y * c, c + 0.5, c + 0.5);
        }
      }
      /* 벽 */
      ctx.strokeStyle = 'rgba(146,126,214,.5)';
      ctx.lineWidth = Math.max(2, c * 0.12);
      ctx.lineCap = 'round';
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const cell = st.cells[y][x];
          const X = ox + x * c, Y = oy + y * c;
          ctx.beginPath();
          if (cell.n) { ctx.moveTo(X, Y); ctx.lineTo(X + c, Y); }
          if (cell.s) { ctx.moveTo(X, Y + c); ctx.lineTo(X + c, Y + c); }
          if (cell.w) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + c); }
          if (cell.e) { ctx.moveTo(X + c, Y); ctx.lineTo(X + c, Y + c); }
          ctx.stroke();
        }
      }

      /* 출구 */
      const ex = ox + (st.exit.cx + 0.5) * c, ey = oy + (st.exit.cy + 0.5) * c;
      ctx.font = `${Math.round(c * 0.62)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(performance.now() / 500));
      ctx.fillText('🚪', ex, ey);
      ctx.globalAlpha = 1;

      /* 열쇠 */
      st.keys.forEach(k => {
        const kx = ox + (k.cx + 0.5) * c, ky = oy + (k.cy + 0.5) * c;
        ctx.globalAlpha = 0.75 + 0.25 * Math.abs(Math.sin(performance.now() / 420 + k.cx));
        ctx.fillStyle = 'rgba(255,206,74,.25)';
        ctx.beginPath();
        ctx.arc(kx, ky, c * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${Math.round(c * 0.46)}px serif`;
        ctx.fillText('🔑', kx, ky);
        ctx.globalAlpha = 1;
      });

      /* 어둠 (손전등) */
      const p = st.player;
      if (p) {
        const px = ox + (p.px + 0.5) * c, py = oy + (p.py + 0.5) * c;
        const g = ctx.createRadialGradient(px, py, c * 0.35, px, py, c * 3.9);
        g.addColorStop(0, 'rgba(6,3,14,0)');
        g.addColorStop(0.48, 'rgba(6,3,14,0.10)');
        g.addColorStop(0.76, 'rgba(6,3,14,0.80)');
        g.addColorStop(1, 'rgba(6,3,14,0.96)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        /* 손전등 불빛 원 */
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#FFE9A8';
        ctx.beginPath();
        ctx.arc(px, py, c * 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        /* 유령 — 어둠 위에 희미하게 보이게 */
        st.ghosts.forEach(gh => {
          const gx = ox + (gh.px + 0.5) * c, gy = oy + (gh.py + 0.5) * c;
          const dist = Math.hypot(gh.px - p.px, gh.py - p.py);
          const near = dist < 5;
          ctx.save();
          ctx.globalAlpha = near ? 0.9 : 0.42;
          ctx.fillStyle = near ? 'rgba(255,120,160,.28)' : 'rgba(180,160,255,.14)';
          ctx.beginPath();
          ctx.arc(gx, gy, c * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = `${Math.round(c * 0.5)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('👻', gx, gy);
          ctx.restore();
        });

        /* 내 모습 */
        ctx.save();
        if (st.invuln > 0) ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 90));
        ctx.font = `${Math.round(c * 0.6)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔦', px, py);
        ctx.restore();
      }

      /* 촛불이 꺼질 때 붉은 번짐 */
      if (st.flash > 0) {
        ctx.fillStyle = 'rgba(255,80,110,' + (st.flash * 0.3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    },

    win() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.over = true;
      st.won = true;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      const secs = Math.round(st.elapsed);
      const score = 1000 + st.candles * 200 + Math.max(0, 300 - secs) * 3;
      const prev = PG.rank.personalBest('ghost');
      PG.rank.add({ game: 'ghost', score, detail: '열쇠 3개 · ' + secs + '초 · 촛불 ' + st.candles });
      PG.sfx.win();
      this.paint();
      const best = PG.rank.personalBest('ghost');
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🚪✨</span>
        <h3>무사히 탈출했어요!</h3>
        <p>으스스한 복도를 지나 밖으로 나왔어요. 유령도 손을 흔들어요.</p>
        <div class="oc-score">
          <span class="ocs"><b>${score}</b><i>점수</i></span>
          <span class="ocs"><b>${secs}초</b><i>시간</i></span>
          <span class="ocs"><b>🕯️${st.candles}</b><i>남은 촛불</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-lav" id="gh-again">한 판 더</button>
          <button class="btn" id="gh-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#gh-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#gh-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    gameOver() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.over = true;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      const got = 3 - st.keys.length;
      const score = got * 150 + st.candles * 20;
      const prev = PG.rank.personalBest('ghost');
      PG.rank.add({ game: 'ghost', score, detail: '열쇠 ' + got + '개 · 촛불 0' });
      PG.sfx.tone(180, 0.5, { vol: 0.14, type: 'sine', slideTo: 90 });
      this.paint();
      const best = PG.rank.personalBest('ghost');
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🕯️</span>
        <h3>촛불이 모두 꺼졌어요</h3>
        <p>유령들이 인사하러 왔어요. 다시 도전해 볼까요?</p>
        <div class="oc-score">
          <span class="ocs"><b>${got}/3</b><i>모은 열쇠</i></span>
          <span class="ocs"><b>${score}</b><i>점수</i></span>
          <span class="ocs"><b>${best}</b><i>최고 기록</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-lav" id="gh-again">다시 도전</button>
          <button class="btn" id="gh-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#gh-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#gh-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
