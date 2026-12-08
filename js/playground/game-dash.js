/* ══════════════════════════════════════════════════════════════
   playground/game-dash.js — 🤖 지오메트리 대시 (로봇 리듬 점프)
   · 귀여운 로봇(사각/원형 선택 · 안테나 · 네온 테두리)이 달려요
   · 점프해서 공중에 뜨면 360도 빙글빙글 회전!
   · 가시 · 블록 · 공중 발판 · 움직이는 톱날 · 점프 발판
   · 뒤로 갈수록 빨라지고 패턴이 빽빽해져요 (100%까지)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const DESIGN_H = 300;
  const GROUND = 236;          /* 디자인 좌표에서 바닥 높이 */
  const TRACK = 18000;         /* 100% 까지의 거리 (디자인 px) */
  const PLAYER = 36;
  const GRAV = 2200;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  const G = PG.games.dash = {
    id: 'dash',
    st: null,
    raf: 0,

    mount(root) {
      const self = this;
      const shape = PG.store.get('cc.playground.dash.shape.v1', 'square') === 'round' ? 'round' : 'square';
      this.st = {
        playing: false, over: false, won: false,
        worldX: 0, speed: 390, py: 0, vy: 0, jumps: 0,
        obstacles: [], progress: 0, startedAt: 0, lastT: 0,
        holding: false, flash: 0, best: PG.rank.personalBest('dash'),
        shape, angle: 0, spinning: false, airT: 0, spinSpeed: 0, landed: 0
      };

      root.innerHTML = PG.gameHead('dash', `
        <span class="tp-lang dash-shape" id="dash-shape" role="group" aria-label="로봇 모양 고르기">
          <button type="button" data-shape="square">⬛ 사각 로봇</button>
          <button type="button" data-shape="round">⚪ 원형 로봇</button>
        </span>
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
          <b>누르고 있으면 계속 점프! 공중에서 한 번 더 누르면 2단 점프 · 뜨면 360도 회전!</b>
        </div>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#dash-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.stage = PG.$('#dash-stage', root);
      this.ovl = PG.$('#dash-ovl', root);
      this.bar = PG.$('#dash-bar', root);

      const shapeBox = PG.$('#dash-shape', root);
      this.paintShape();
      if (shapeBox) shapeBox.addEventListener('click', e => {
        const b = e.target.closest('[data-shape]');
        if (!b) return;
        this.setShape(b.dataset.shape);
      });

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

    setShape(shape) {
      const next = shape === 'round' ? 'round' : 'square';
      if (this.st.shape === next) return;
      this.st.shape = next;
      PG.store.set('cc.playground.dash.shape.v1', next);
      this.paintShape();
      PG.sfx.click();
      PG.toast(next === 'round' ? '⚪ 동그란 로봇으로 바꿨어요!' : '⬛ 네모난 로봇으로 바꿨어요!');
      this.draw(0);
    },

    paintShape() {
      const box = PG.$('#dash-shape');
      if (!box) return;
      PG.$$('[data-shape]', box).forEach(b => b.classList.toggle('is-on', b.dataset.shape === this.st.shape));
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
        <span class="oc-emoji">🤖</span>
        <h3>로봇 지오메트리 대시</h3>
        <p>가시·톱날·블록을 피해 <b>100%</b>까지 달려요!</p>
        <div class="oc-keys">· <b>SPACE</b> · 클릭 · 화면 터치 = 점프<br>· 점프하면 로봇이 <b>360도 회전</b>!<br>· 공중에서 한 번 더 = <b>2단 점프</b><br>· 파란 <b>점프 발판</b>을 밟으면 더 높이!</div>
        <div class="ovl-actions"><button class="btn btn-coral" id="dash-start">출발! →</button></div>
      </div>`;
      PG.$('#dash-start', this.ovl).addEventListener('click', () => this.start());
      this.paint();
    },

    /* ── 코스 만들기 (뒤로 갈수록 빽빽) ─────────────────── */
    buildTrack() {
      const list = [];
      let x = 880;
      while (x < TRACK - 520) {
        const prog = x / TRACK;                 /* 0 ~ 1 */
        const r = Math.random();
        if (r < 0.22) {
          list.push({ type: 'spike', x, w: 30, h: 34 });
          if (prog > 0.3) list.push({ type: 'spike', x: x + 34, w: 30, h: 34 });
          x += rnd(300, 420) - prog * 90;
        } else if (r < 0.40) {
          list.push({ type: 'block', x, w: 46, h: 42 });
          if (prog > 0.55 && Math.random() < 0.5) list.push({ type: 'spike', x: x + 120, w: 30, h: 34 });
          x += rnd(340, 470) - prog * 80;
        } else if (r < 0.56) {
          list.push({ type: 'platform', x, w: 100, h: 16, top: GROUND - 78 });
          list.push({ type: 'spike', x: x + 34, w: 30, h: 34 });
          x += rnd(380, 500) - prog * 70;
        } else if (r < 0.72) {
          /* 움직이는 톱날 */
          list.push({ type: 'saw', x, w: 36, h: 36, amp: 34 + prog * 40, sp: 1.5 + prog });
          x += rnd(400, 520) - prog * 80;
        } else if (r < 0.86) {
          /* 점프 발판 + 높은 가시 */
          list.push({ type: 'pad', x, w: 46, h: 12 });
          if (prog > 0.25) list.push({ type: 'spike', x: x + 120, w: 30, h: 52 });
          x += rnd(360, 470) - prog * 60;
        } else {
          /* 가시 3개 콤보 */
          list.push({ type: 'spike', x, w: 30, h: 34 });
          list.push({ type: 'spike', x: x + 66, w: 30, h: 34 });
          list.push({ type: 'spike', x: x + 132, w: 30, h: 34 });
          x += rnd(520, 640) - prog * 70;
        }
      }
      list.push({ type: 'goal', x: TRACK, w: 10, h: 300 });
      list.sort((a, b) => a.x - b.x);
      list.forEach(o => { o.cx = o.x; });
      return list;
    },

    start() {
      const st = this.st;
      st.playing = true;
      st.over = false;
      st.won = false;
      st.worldX = 0;
      st.speed = 390;
      st.py = 0;
      st.vy = 0;
      st.jumps = 0;
      st.progress = 0;
      st.flash = 0;
      st.holding = false;
      st.angle = 0;
      st.spinning = false;
      st.landed = 0;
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
        st.vy = 700;
        st.jumps = 1;
        st.py = 0.6;
        this.beginSpin(st.vy);
        PG.sfx.tone(520, 0.08, { vol: 0.06, type: 'square', slideTo: 760 });
      } else if (st.jumps < 2) {
        st.vy = 640;
        st.jumps = 2;
        this.beginSpin(st.vy);
        PG.sfx.tone(700, 0.08, { vol: 0.06, type: 'square', slideTo: 980 });
      }
    },

    /* 점프 한 번 = 360도 한 바퀴 (공중에 뜬 시간에 맞춰 회전) */
    beginSpin(vy) {
      const st = this.st;
      st.spinning = true;
      st.airT = Math.max(0.28, (2 * vy) / GRAV);
      st.spinSpeed = (Math.PI * 2) / st.airT;   /* rad/s */
      st.angle = 0;
    },

    step(t) {
      const st = this.st;
      const dt = Math.min(0.04, (t - st.lastT) / 1000 || 0.016);
      st.lastT = t;
      if (!st.playing) return;

      st.progress = Math.min(100, st.worldX / TRACK * 100);
      st.speed = 390 + st.progress * 2.5;
      st.worldX += st.speed * dt;

      /* 공중 회전 */
      if (st.spinning && st.py > 0) {
        st.angle += st.spinSpeed * dt;
        if (st.angle >= Math.PI * 2) st.angle -= Math.PI * 2;
      }

      /* 중력 · 착지 */
      const prevPy = st.py;
      st.vy -= GRAV * dt;
      st.py += st.vy * dt;
      if (st.py < 0) st.py = 0;

      const feetX = st.worldX;
      let support = 0;
      st.obstacles.forEach(o => {
        if (o.type !== 'platform' && o.type !== 'block' && o.type !== 'pad') return;
        const cx = o.cx != null ? o.cx : o.x;
        const top = o.type === 'platform' ? o.top : GROUND - o.h;
        const hgt = GROUND - top;
        const overX = feetX + PLAYER / 2 > cx + 2 && feetX - PLAYER / 2 < cx + o.w - 2;
        if (overX && prevPy >= hgt - 1 && st.py <= hgt && st.vy <= 0) support = Math.max(support, hgt);
      });
      if (st.vy <= 0 && st.py <= support) {
        if (st.py > 0.4 && st.spinning) { st.angle = 0; st.spinning = false; st.landed++; }
        st.py = support;
        st.vy = 0;
        st.jumps = 0;
        /* 점프 발판이면 한 번 더 높이 */
        st.obstacles.forEach(o => {
          if (o.type !== 'pad') return;
          const cx = o.cx != null ? o.cx : o.x;
          if (feetX + PLAYER / 2 > cx && feetX - PLAYER / 2 < cx + o.w && Math.abs(st.py - (GROUND - o.h)) < 2) {
            st.vy = 1020;
            st.jumps = 1;
            st.py = GROUND - o.h + 0.6;
            this.beginSpin(st.vy);
            PG.sfx.tone(880, 0.1, { vol: 0.07, type: 'square', slideTo: 1300 });
          }
        });
      }
      if (st.py === 0) {
        if (st.spinning) { st.angle = 0; st.spinning = false; }
        st.jumps = 0;
      }

      if (st.holding && st.py === 0) this.jump();

      /* 움직이는 톱날 위치 */
      const sec = (t - st.startedAt) / 1000;
      st.obstacles.forEach(o => {
        if (o.type === 'saw') o.cx = o.x + Math.sin(sec * o.sp) * o.amp;
      });

      /* 장애물 충돌 */
      const pL = feetX - PLAYER / 2 + 4, pR = feetX + PLAYER / 2 - 4;
      for (let i = 0; i < st.obstacles.length; i++) {
        const o = st.obstacles[i];
        const cx = o.cx != null ? o.cx : o.x;
        if (cx > feetX + 140 || cx + o.w < feetX - 100) continue;
        if (o.type === 'spike') {
          if (pR > cx + 9 && pL < cx + o.w - 9 && st.py < o.h - 9) { this.die(); return; }
        } else if (o.type === 'saw') {
          if (pR > cx + 7 && pL < cx + o.w - 7 && st.py < o.h - 6) { this.die(); return; }
        } else if (o.type === 'block') {
          if (pR > cx + 1 && pL < cx + o.w - 1 && st.py < o.h - 3) { this.die(); return; }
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
      set('dash-speed', (st.speed / 390).toFixed(1) + 'x');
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
        const cx = o.cx != null ? o.cx : o.x;
        const sx = px + (cx - st.worldX) * k;
        if (sx < -160 * k || sx > W + 160 * k) return;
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
        } else if (o.type === 'pad') {
          const bh = o.h * k;
          ctx.fillStyle = '#3FC7A0';
          ctx.fillRect(sx, gy - bh, o.w * k, bh);
          ctx.strokeStyle = '#B6F2DB';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(sx, gy - bh, o.w * k, bh);
          ctx.fillStyle = '#EAFFF7';
          for (let i = 0; i < 3; i++) ctx.fillRect(sx + (8 + i * 12) * k, gy - bh + 3 * k, 6 * k, 4 * k);
        } else if (o.type === 'saw') {
          const r = o.w / 2 * k;
          const cxr = sx + r;
          const cyr = gy - o.h / 2 * k;
          const spin = (st.worldX / 40);
          ctx.save();
          ctx.translate(cxr, cyr);
          ctx.rotate(spin);
          ctx.fillStyle = '#FF9E4A';
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a1 = i * Math.PI / 4;
            const a2 = a1 + Math.PI / 8;
            ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
            ctx.lineTo(Math.cos(a2) * r * 0.68, Math.sin(a2) * r * 0.68);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FFE0B8';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#3A2A1A';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (o.type === 'goal') {
          ctx.fillStyle = 'rgba(255,206,74,.35)';
          ctx.fillRect(sx, 0, 6 * k, H);
          ctx.fillStyle = '#FFCE4A';
          for (let i = 0; i < 7; i++) {
            ctx.fillRect(sx + ((i * 37) % 10) * k, ((i * 61 + st.worldX) % gy), 4 * k, 4 * k);
          }
        }
      });

      /* 로봇 */
      const py = gy - st.py * k - PLAYER * k;
      const size = PLAYER * k;
      this.drawRobot(ctx, px, py + size / 2, size, st);
    },

    /* 귀여운 로봇 (사각 / 원형) — 안테나 · 로봇 눈 · 금속 테두리 · 네온 */
    drawRobot(ctx, cx, cy, size, st) {
      const a = st.angle || 0;
      const round = st.shape === 'round';
      const r = size / 2;

      ctx.save();
      ctx.translate(cx, cy);

      /* 잔상 */
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.translate(-size * 0.55, 0);
      this.robotBody(ctx, 0, 0, r, round, '#7FE3C0');
      ctx.restore();

      /* 몸통 회전 (점프할 때 360도) */
      ctx.rotate(a);

      /* 네온 발광 */
      ctx.save();
      ctx.shadowColor = '#7FE3C0';
      ctx.shadowBlur = size * 0.5;

      /* 금속 몸통 */
      const bg = ctx.createLinearGradient(0, -r, 0, r);
      bg.addColorStop(0, '#F2F7FF');
      bg.addColorStop(0.5, '#C3CFE6');
      bg.addColorStop(1, '#8B99BB');
      this.robotBody(ctx, 0, 0, r, round, bg);
      ctx.shadowBlur = 0;

      /* 어두운 외곽선 + 네온 안쪽 선 */
      ctx.lineWidth = Math.max(1.8, size * 0.075);
      ctx.strokeStyle = '#20162C';
      this.robotPath(ctx, 0, 0, r, round);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, size * 0.03);
      ctx.strokeStyle = 'rgba(127,227,192,.9)';
      this.robotPath(ctx, 0, 0, r * 0.84, round);
      ctx.stroke();

      /* 옆쪽 귀(볼트) — 로봇 느낌 */
      ctx.fillStyle = '#6C7A94';
      ctx.strokeStyle = '#20162C';
      ctx.lineWidth = Math.max(1, size * 0.03);
      const earY = -r * 0.08, earW = r * 0.18, earH = r * 0.4;
      [-1, 1].forEach(sd => {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(sd * r * 0.96 - (sd > 0 ? 0 : earW), earY - earH / 2, earW, earH, earW * 0.4);
        else ctx.rect(sd * r * 0.96 - (sd > 0 ? 0 : earW), earY - earH / 2, earW, earH);
        ctx.fill();
        ctx.stroke();
      });

      /* 팔 (작은 금속 막대) */
      ctx.strokeStyle = '#20162C';
      ctx.lineWidth = Math.max(1.6, size * 0.07);
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, r * 0.1);
      ctx.lineTo(-r * 1.22, r * 0.36);
      ctx.moveTo(r * 0.92, r * 0.1);
      ctx.lineTo(r * 1.22, r * 0.36);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-r * 1.22, r * 0.36, Math.max(1.4, r * 0.13), 0, Math.PI * 2);
      ctx.arc(r * 1.22, r * 0.36, Math.max(1.4, r * 0.13), 0, Math.PI * 2);
      ctx.fill();

      /* 얼굴 visor */
      const vw = r * 1.16, vh = r * 0.56, vy = -r * 0.12;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-vw / 2, vy - vh / 2, vw, vh, Math.min(vh / 2, r * 0.26));
      else ctx.rect(-vw / 2, vy - vh / 2, vw, vh);
      ctx.fillStyle = '#1B2740';
      ctx.fill();
      ctx.lineWidth = Math.max(1, size * 0.035);
      ctx.strokeStyle = '#8FF6FF';
      ctx.stroke();

      /* 반짝이는 로봇 눈 */
      ctx.fillStyle = '#8FF6FF';
      ctx.shadowColor = '#8FF6FF';
      ctx.shadowBlur = size * 0.35;
      ctx.beginPath();
      ctx.arc(-r * 0.28, vy, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.28, vy, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      /* 입 (작은 홈) */
      ctx.strokeStyle = '#7B8AA6';
      ctx.lineWidth = Math.max(1, size * 0.045);
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.38);
      ctx.lineTo(r * 0.16, r * 0.38);
      ctx.stroke();

      /* 가슴 램프 */
      ctx.fillStyle = st.spinning ? '#FFD166' : '#7FE3C0';
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = size * 0.3;
      ctx.beginPath();
      ctx.arc(0, r * 0.62, Math.max(1.2, r * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      /* 안테나 */
      ctx.strokeStyle = '#20162C';
      ctx.lineWidth = Math.max(1.4, size * 0.055);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, -r * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#FF9EB5';
      ctx.shadowColor = '#FF9EB5';
      ctx.shadowBlur = size * 0.4;
      ctx.beginPath();
      ctx.arc(0, -r * 1.6, Math.max(2, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();   /* 네온 발광 끝 */
      ctx.restore();   /* 회전·이동 끝 */
    },

    robotPath(ctx, cx, cy, r, round) {
      ctx.beginPath();
      if (round) {
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      } else if (ctx.roundRect) {
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.34);
      } else {
        ctx.rect(cx - r, cy - r, r * 2, r * 2);
      }
    },
    robotBody(ctx, cx, cy, r, round, fill) {
      this.robotPath(ctx, cx, cy, r * 0.98, round);
      ctx.fillStyle = fill;
      ctx.fill();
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
        <p>${st.progress >= 80 ? '거의 다 왔어요! 한 번 더!' : '가시를 보고 미리 점프해 보세요. 톱날은 움직여요!'}</p>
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
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      return {
        playing: !!st.playing, progress: Math.round(st.progress || 0),
        py: +(st.py || 0).toFixed(2), angle: +(st.angle || 0).toFixed(3),
        shape: st.shape, obstacleTypes: (st.obstacles || []).map(o => o.type)
          .filter((t, i, a) => a.indexOf(t) === i)
      };
    }
  };
})();
