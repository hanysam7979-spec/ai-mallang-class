/* ══════════════════════════════════════════════════════════════
   playground/game-dash.js — 🚀 지오메트리 대시 (리듬 점프)
   · 스페이스바 / 마우스 클릭 / 화면 터치로 점프 (누르고 있으면 연속 점프)
   · 공중에서 한 번 더 = 2단 점프 · 가시 · 블록 · 공중 발판
   · 진행률(%) 저장 · 기본 음소거(PG.sfx.on)를 따르는 점프 효과음
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const DESIGN_H = 300;
  const GROUND = 236;          /* 디자인 좌표에서 바닥 높이 */
  const TRACK = 16000;         /* 100% 까지의 거리 (디자인 px) */
  const PLAYER = 26;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  const G = PG.games.dash = {
    id: 'dash',
    st: null,
    raf: 0,

    mount(root) {
      const self = this;
      this.st = {
        playing: false, over: false, won: false,
        worldX: 0, speed: 340, py: 0, vy: 0, jumps: 0,
        obstacles: [], progress: 0, startedAt: 0, lastT: 0,
        holding: false, flash: 0, best: PG.rank.personalBest('dash')
      };

      root.innerHTML = PG.gameHead('dash', `
        <span class="chip is-hot">🚀 <b id="dash-prog">0%</b></span>
        <span class="chip is-sky">⚡ <b id="dash-speed">1.0</b>x</span>
        <span class="chip is-mint">🏆 <b id="dash-best">${this.st.best}</b></span>
      `) + `
      <div class="dash-wrap">
        <div class="dash-stage stage-box" id="dash-stage">
          <canvas class="dash-canvas" id="dash-canvas"></canvas>
          <div class="dash-hud"><i id="dash-bar"></i></div>
          <div class="ovl" id="dash-ovl"></div>
        </div>
        <div class="dash-foot">
          <span class="dash-key">SPACE</span><span class="dash-key">클릭</span><span class="dash-key">화면 터치</span>
          <b>누르고 있으면 계속 점프! 공중에서 한 번 더 누르면 2단 점프</b>
        </div>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#dash-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.stage = PG.$('#dash-stage', root);
      this.ovl = PG.$('#dash-ovl', root);
      this.bar = PG.$('#dash-bar', root);

      /* 점프 입력 */
      this._down = (e) => {
        if (e && e.cancelable) e.preventDefault();
        self.press(e);
      };
      this._up = () => { self.st.holding = false; };
      this.stage.addEventListener('pointerdown', this._down);
      window.addEventListener('pointerup', this._up);
      this._key = (e) => {
        const k = e.key;
        if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
          if (PG.current !== 'dash') return;
          e.preventDefault();
          if (e.repeat) return;
          self.st.holding = true;
          self.jump();
        }
      };
      this._keyup = (e) => {
        const k = e.key;
        if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') self.st.holding = false;
      };
      window.addEventListener('keydown', this._key);
      window.addEventListener('keyup', this._keyup);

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
      if (this.stage) this.stage.removeEventListener('pointerdown', this._down);
      window.removeEventListener('pointerup', this._up);
      window.removeEventListener('keydown', this._key);
      window.removeEventListener('keyup', this._keyup);
      if (this.st) this.st.playing = false;
    },

    resize() {
      if (!this.canvas || !this.stage) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.stage.getBoundingClientRect();
      this.W = Math.max(320, r.width);
      this.H = Math.max(220, r.height);
      this.k = this.H / DESIGN_H;
      this.canvas.width = Math.round(this.W * dpr);
      this.canvas.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw(0);
    },

    showStart() {
      const st = this.st;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🚀</span>
        <h3>지오메트리 대시</h3>
        <p>가시와 블록을 피해 <b>100%</b>까지 달려요!</p>
        <div class="oc-keys">· <b>SPACE</b> · 클릭 · 화면 터치 = 점프<br>· 누르고 있으면 <b>연속 점프</b><br>· 공중에서 한 번 더 = <b>2단 점프</b></div>
        <div class="ovl-actions"><button class="btn btn-coral" id="dash-start">출발! →</button></div>
      </div>`;
      PG.$('#dash-start', this.ovl).addEventListener('click', () => this.start());
      this.paint();
    },

    buildTrack() {
      const list = [];
      let x = 900;
      while (x < TRACK - 420) {
        const r = Math.random();
        if (r < 0.40) {
          /* 가시 1~2개 */
          list.push({ type: 'spike', x, w: 30, h: 34 });
          if (Math.random() < 0.34) list.push({ type: 'spike', x: x + 32, w: 30, h: 34 });
          x += rnd(280, 400);
        } else if (r < 0.70) {
          /* 블록 (뛰어넘기) */
          list.push({ type: 'block', x, w: 46, h: 42 });
          x += rnd(340, 460);
        } else if (r < 0.88) {
          /* 공중 발판 + 아래 가시 */
          list.push({ type: 'platform', x, w: 96, h: 16, top: GROUND - 76 });
          if (Math.random() < 0.5) list.push({ type: 'spike', x: x + 30, w: 30, h: 34 });
          x += rnd(360, 470);
        } else {
          /* 가시 + 블록 콤보 */
          list.push({ type: 'spike', x, w: 30, h: 34 });
          list.push({ type: 'block', x: x + 220, w: 46, h: 42 });
          x += rnd(500, 620);
        }
      }
      list.push({ type: 'goal', x: TRACK, w: 10, h: 300 });
      return list.sort((a, b) => a.x - b.x);
    },

    start() {
      const st = this.st;
      st.playing = true;
      st.over = false;
      st.won = false;
      st.worldX = 0;
      st.speed = 340;
      st.py = 0;
      st.vy = 0;
      st.jumps = 0;
      st.progress = 0;
      st.flash = 0;
      st.holding = false;
      st.obstacles = this.buildTrack();
      st.startedAt = performance.now();
      st.lastT = st.startedAt;
      this.ovl.hidden = true;
      this.paint();
      PG.sfx.pop();
      const self = this;
      cancelAnimationFrame(this.raf);
      const loop = (t) => {
        if (!st.playing) return;
        self.step(t);
        self.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    },

    press() {
      const st = this.st;
      if (!st) return;
      if (!st.playing) {
        if (st.over) this.start();
        return;
      }
      st.holding = true;
      this.jump();
    },

    jump() {
      const st = this.st;
      if (!st.playing || st.over) return;
      if (st.py <= 0.5) {
        st.vy = 690;
        st.jumps = 1;
        st.py = 0.6;
        PG.sfx.tone(520, 0.08, { vol: 0.06, type: 'square', slideTo: 760 });
      } else if (st.jumps < 2) {
        st.vy = 610;
        st.jumps = 2;
        PG.sfx.tone(700, 0.08, { vol: 0.06, type: 'square', slideTo: 980 });
      }
    },

    step(t) {
      const st = this.st;
      const dt = Math.min(0.04, (t - st.lastT) / 1000 || 0.016);
      st.lastT = t;
      if (!st.playing) return;

      st.progress = Math.min(100, st.worldX / TRACK * 100);
      st.speed = 340 + st.progress * 1.7;
      st.worldX += st.speed * dt;

      /* 중력 · 착지 (이전 높이와 지금 높이를 함께 봐서 블록을 뚫고 지나가지 않게) */
      const prevPy = st.py;
      st.vy -= 2100 * dt;
      st.py += st.vy * dt;
      if (st.py < 0) st.py = 0;

      const feetX = st.worldX;
      let support = 0;
      st.obstacles.forEach(o => {
        if (o.type !== 'platform' && o.type !== 'block') return;
        const top = o.type === 'platform' ? o.top : GROUND - o.h;
        const hgt = GROUND - top;
        const overX = feetX + PLAYER / 2 > o.x + 2 && feetX - PLAYER / 2 < o.x + o.w - 2;
        if (overX && prevPy >= hgt - 1 && st.py <= hgt && st.vy <= 0) support = Math.max(support, hgt);
      });
      if (st.vy <= 0 && st.py <= support) {
        st.py = support;
        st.vy = 0;
        st.jumps = 0;
      }
      if (st.py === 0) st.jumps = 0;

      if (st.holding && st.py === 0) this.jump();

      /* 장애물 충돌 (높이는 모두 '바닥에서 띄운 높이' 기준) */
      const pL = feetX - PLAYER / 2 + 4, pR = feetX + PLAYER / 2 - 4;
      for (let i = 0; i < st.obstacles.length; i++) {
        const o = st.obstacles[i];
        if (o.x > feetX + 120 || o.x + o.w < feetX - 80) continue;
        if (o.type === 'spike') {
          if (pR > o.x + 9 && pL < o.x + o.w - 9 && st.py < o.h - 9) { this.die(); return; }
        } else if (o.type === 'block') {
          /* 블록 윗면에 올라서면 통과, 옆면에 부딪히면 실패 */
          if (pR > o.x + 1 && pL < o.x + o.w - 1 && st.py < o.h - 3) { this.die(); return; }
        }
      }

      if (st.progress >= 100) { this.win(); return; }
      this.paint();
      this.draw(t);
    },

    paint() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('dash-prog', Math.round(st.progress) + '%');
      set('dash-speed', (st.speed / 340).toFixed(1) + 'x');
      set('dash-best', PG.rank.personalBest('dash'));
      if (this.bar) this.bar.style.width = st.progress + '%';
    },

    draw() {
      const ctx = this.ctx;
      if (!ctx) return;
      const st = this.st;
      const W = this.W, H = this.H, k = this.k;
      const gy = GROUND * k;
      const px = W * 0.24;

      /* 하늘 · 별 */
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1B1438');
      g.addColorStop(0.62, '#3A2A6A');
      g.addColorStop(1, '#241A48');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 26; i++) {
        const sx = ((i * 97 + 31) % 1000) / 1000 * W;
        const sy = ((i * 53 + 17) % 420) / 420 * gy * 0.85;
        const tw = 1 + Math.abs(Math.sin((st.worldX + i * 40) / 400)) * 1.6;
        ctx.fillRect(sx, sy, tw, tw);
      }

      /* 바닥 */
      ctx.fillStyle = '#120E26';
      ctx.fillRect(0, gy, W, H - gy);
      ctx.strokeStyle = '#8E7CFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
      /* 움직이는 바닥 줄무늬 */
      ctx.strokeStyle = 'rgba(142,124,255,.28)';
      ctx.lineWidth = 2;
      const step = 64 * k;
      const off = (st.worldX * k) % step;
      for (let x = -off; x < W + step; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x - 22 * k, H);
        ctx.stroke();
      }

      /* 장애물 */
      st.obstacles.forEach(o => {
        const sx = px + (o.x - st.worldX) * k;
        if (sx < -140 * k || sx > W + 140 * k) return;
        if (o.type === 'spike') {
          ctx.beginPath();
          ctx.moveTo(sx, gy);
          ctx.lineTo(sx + o.w / 2 * k, gy - o.h * k);
          ctx.lineTo(sx + o.w * k, gy);
          ctx.closePath();
          ctx.fillStyle = '#FF7A9C';
          ctx.fill();
          ctx.strokeStyle = '#FFD1DE';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (o.type === 'block') {
          const bh = o.h * k, bw = o.w * k;
          ctx.fillStyle = '#4E3F8E';
          ctx.fillRect(sx, gy - bh, bw, bh);
          ctx.strokeStyle = '#A796FF';
          ctx.lineWidth = 3;
          ctx.strokeRect(sx, gy - bh, bw, bh);
          ctx.fillStyle = 'rgba(167,150,255,.25)';
          ctx.fillRect(sx + 6, gy - bh + 6, bw - 12, 5);
        } else if (o.type === 'platform') {
          const top = o.top * k;
          ctx.fillStyle = '#2E6FA8';
          ctx.fillRect(sx, top, o.w * k, o.h * k);
          ctx.strokeStyle = '#8FD3FF';
          ctx.lineWidth = 3;
          ctx.strokeRect(sx, top, o.w * k, o.h * k);
        } else if (o.type === 'goal') {
          ctx.fillStyle = 'rgba(255,206,74,.35)';
          ctx.fillRect(sx, 0, 6 * k, H);
          ctx.fillStyle = '#FFCE4A';
          for (let i = 0; i < 7; i++) {
            ctx.fillRect(sx + ((i * 37) % 10) * k, ((i * 61 + st.worldX) % gy), 4 * k, 4 * k);
          }
        }
      });

      /* 플레이어 */
      const py = gy - st.py * k - PLAYER * k;
      const size = PLAYER * k;
      ctx.save();
      ctx.translate(px, py + size / 2);
      const spin = st.py > 0 ? Math.sin((gy - py) / (60 * k)) * 0.18 : 0;
      ctx.rotate(spin);
      /* 잔상 */
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#FFCE4A';
      ctx.fillRect(-size * 0.75, -size / 2, size, size);
      ctx.globalAlpha = 1;
      const pg = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
      pg.addColorStop(0, '#FFE9A8');
      pg.addColorStop(1, '#FFB03A');
      ctx.fillStyle = pg;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.strokeStyle = '#20162C';
      ctx.lineWidth = Math.max(1.5, size * 0.09);
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      /* 눈 */
      ctx.fillStyle = '#20162C';
      ctx.fillRect(size * 0.02, -size * 0.16, size * 0.13, size * 0.2);
      ctx.fillRect(size * 0.24, -size * 0.16, size * 0.13, size * 0.2);
      ctx.restore();

      /* 화면 깜빡임 */
      if (st.flash > 0) {
        ctx.fillStyle = 'rgba(255,90,120,' + (st.flash * 0.35) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    },

    die() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.over = true;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      PG.sfx.tone(240, 0.32, { vol: 0.14, type: 'sawtooth', slideTo: 80 });
      st.flash = 1;
      this.draw();
      const prev = PG.rank.personalBest('dash');
      const score = Math.round(st.progress);
      PG.rank.add({ game: 'dash', score, detail: '진행 ' + Math.round(st.progress) + '%' });
      const best = PG.rank.personalBest('dash');
      this.paint();
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">💥</span>
        <h3>${Math.round(st.progress)}% 에서 멈췄어요</h3>
        <p>${st.progress >= 80 ? '거의 다 왔어요! 한 번 더!' : '가시를 보고 미리 점프해 보세요.'}</p>
        <div class="oc-score">
          <span class="ocs"><b>${Math.round(st.progress)}%</b><i>진행</i></span>
          <span class="ocs"><b>${best}</b><i>최고 기록</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-coral" id="dash-again">다시 도전</button>
          <button class="btn" id="dash-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#dash-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#dash-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    win() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.over = true;
      st.won = true;
      st.progress = 100;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      const secs = (performance.now() - st.startedAt) / 1000;
      const score = 125;
      const prev = PG.rank.personalBest('dash');
      PG.rank.add({ game: 'dash', score, detail: '클리어 ' + secs.toFixed(1) + '초' });
      PG.sfx.win();
      this.paint();
      this.draw();
      const best = PG.rank.personalBest('dash');
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🏁</span>
        <h3>100% 클리어!</h3>
        <p>${secs.toFixed(1)}초 만에 결승선을 통과했어요.</p>
        <div class="oc-score">
          <span class="ocs"><b>100%</b><i>진행</i></span>
          <span class="ocs"><b>${secs.toFixed(1)}초</b><i>기록</i></span>
          <span class="ocs"><b>${best}</b><i>최고 점수</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-coral" id="dash-again">한 판 더</button>
          <button class="btn" id="dash-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#dash-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#dash-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
