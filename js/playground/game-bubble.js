/* ══════════════════════════════════════════════════════════════
   playground/game-bubble.js — 🫧 보글보글 (오락실 스타일 미니 게임)
   · 귀여운 초록 공룡이 비눗방울을 쏴서 적을 가두고 팡! 터뜨려요
   · 터진 방울에서 떨어진 과일을 먹으면 보너스 점수! (연속 콤보!)
   · 5단계 : 민트 동산 → 노랑 언덕 → 핑크 계단 → 보라 통로 → 별빛 성(보스)
   · ← → / A D 이동 · ↑ / W 점프(원웨이 발판) · Space 방울 발사 · P 일시정지
   · 최고 기록은 PG.rank('bubble') · 효과음은 놀이터 기본 음소거 설정을 따름
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  /* ── 설계 좌표 (16:9) ─────────────────────────────────────── */
  const DW = 1024, DH = 576;
  const GROUND = 524;
  const GRAV = 1750;
  const P_SPEED = 268;
  const P_JUMP = 650;
  const PW = 38, PH = 48;
  const SHOOT_CD = 0.24;
  const BUB_R = 15;
  const BUB_FLY_T = 0.42;
  const BUB_FLY_V = 520;
  const TRAP_TIME = 8.0;
  const COMBO_WIN = 2.4;
  const EMPTY_LIFE = 4.5;
  const FRUIT_LIFE = 12.0;
  const MAX_BUBBLES = 26;
  const MAX_LIVES = 3;

  const FONT = '"Galmuri11","Noto Sans KR","Malgun Gothic",sans-serif';

  const FRUITS = [
    { id: 'cherry', name: '체리', value: 200, w: 3 },
    { id: 'straw',  name: '딸기', value: 300, w: 3 },
    { id: 'banana', name: '바나나', value: 300, w: 2 },
    { id: 'grape',  name: '포도', value: 400, w: 2 },
    { id: 'melon',  name: '수박', value: 500, w: 1 }
  ];

  const MTYPE = {
    slime:  { w: 38, h: 36, mul: 1.0,  jump: false, crown: false },
    wind:   { w: 38, h: 38, mul: 1.0,  jump: false, crown: false },
    jumper: { w: 36, h: 38, mul: 1.0,  jump: true,  crown: false },
    crown:  { w: 38, h: 38, mul: 1.35, jump: false, crown: true, king: true },
    boss:   { w: 54, h: 52, mul: 1.15, jump: false, crown: true, king: true, boss: true }
  };

  /* ── 5단계 (발판은 모두 아래에서 통과하는 원웨이 발판) ────── */
  const STAGES = [
    {
      no: 1, name: '민트 동산', tag: '입문', ico: '🌱',
      pal: {
        sky: ['#D8F5FF', '#F2FFF5'], hill: 'rgba(150,222,196,.42)', hill2: 'rgba(127,227,192,.30)',
        brick: '#7FE3C0', brickTop: '#C2FAE8', brickEdge: '#2FAE8C', seam: 'rgba(22,112,90,.20)',
        floor: '#8FDDC2', floorTop: '#69CFAF', floorEdge: '#2A9E80', floorSeam: 'rgba(22,112,90,.20)',
        cloud: 'rgba(255,255,255,.75)'
      },
      platforms: [[80, 428, 220], [724, 428, 220], [392, 330, 240]],
      spawn: { x: 512, y: GROUND },
      monsters: [
        { type: 'slime', x: 256, y: GROUND, dir: 1, speed: 62 },
        { type: 'wind', x: 768, y: GROUND, dir: -1, speed: 66 }
      ]
    },
    {
      no: 2, name: '노랑 언덕', tag: '한 걸음', ico: '🌼',
      pal: {
        sky: ['#FFF3D2', '#FFF2F8'], hill: 'rgba(255,214,120,.38)', hill2: 'rgba(255,190,150,.25)',
        brick: '#FFD166', brickTop: '#FFEEB5', brickEdge: '#C98F1E', seam: 'rgba(150,98,12,.20)',
        floor: '#F6D584', floorTop: '#EDC25A', floorEdge: '#BF8A24', floorSeam: 'rgba(150,98,12,.20)',
        cloud: 'rgba(255,255,255,.8)'
      },
      platforms: [[60, 436, 210], [754, 436, 210], [412, 408, 200], [412, 298, 200], [110, 340, 190], [724, 340, 190]],
      spawn: { x: 512, y: GROUND },
      monsters: [
        { type: 'slime', x: 176, y: GROUND, dir: 1, speed: 66 },
        { type: 'wind', x: 848, y: GROUND, dir: -1, speed: 70 },
        { type: 'slime', x: 512, y: 408, dir: 1, speed: 62 }
      ]
    },
    {
      no: 3, name: '핑크 계단', tag: '점프 점프', ico: '🎢',
      pal: {
        sky: ['#FFE3F0', '#F4E8FF'], hill: 'rgba(255,169,196,.35)', hill2: 'rgba(189,169,255,.28)',
        brick: '#FFA9C4', brickTop: '#FFD3E1', brickEdge: '#D4577F', seam: 'rgba(150,40,80,.18)',
        floor: '#F7B6CB', floorTop: '#F28FAE', floorEdge: '#C44E74', floorSeam: 'rgba(150,40,80,.18)',
        cloud: 'rgba(255,255,255,.8)'
      },
      platforms: [[40, 444, 200], [230, 376, 190], [420, 308, 190], [610, 240, 190], [800, 308, 190], [824, 444, 170]],
      spawn: { x: 512, y: GROUND },
      monsters: [
        { type: 'slime', x: 132, y: GROUND, dir: 1, speed: 68 },
        { type: 'wind', x: 325, y: 376, dir: 1, speed: 66 },
        { type: 'jumper', x: 515, y: 308, dir: -1, speed: 66 },
        { type: 'wind', x: 895, y: 308, dir: -1, speed: 72 }
      ]
    },
    {
      no: 4, name: '보라 통로', tag: '세 줄 통로', ico: '🏰',
      pal: {
        sky: ['#E6E0FF', '#E4F2FF'], hill: 'rgba(185,167,255,.40)', hill2: 'rgba(143,211,255,.30)',
        brick: '#B9A7FF', brickTop: '#DCD2FF', brickEdge: '#6A4FC4', seam: 'rgba(60,36,140,.20)',
        floor: '#C7B8FA', floorTop: '#A995F2', floorEdge: '#6449BC', floorSeam: 'rgba(60,36,140,.20)',
        cloud: 'rgba(255,255,255,.78)'
      },
      platforms: [[30, 440, 290], [704, 440, 290], [110, 332, 260], [654, 332, 260], [30, 224, 280], [714, 224, 280], [440, 414, 144], [440, 306, 144], [440, 198, 144]],
      spawn: { x: 512, y: GROUND },
      monsters: [
        { type: 'slime', x: 150, y: GROUND, dir: 1, speed: 70 },
        { type: 'wind', x: 874, y: GROUND, dir: -1, speed: 74 },
        { type: 'slime', x: 240, y: 332, dir: 1, speed: 66 },
        { type: 'wind', x: 784, y: 332, dir: -1, speed: 70 },
        { type: 'jumper', x: 170, y: 224, dir: 1, speed: 66 }
      ]
    },
    {
      no: 5, name: '별빛 성', tag: '최종 보스', ico: '👑', night: true,
      pal: {
        sky: ['#342A66', '#6B4A9E'], hill: 'rgba(110,76,203,.45)', hill2: 'rgba(255,158,181,.18)',
        brick: '#FF8FAB', brickTop: '#FFC2D4', brickEdge: '#B83461', seam: 'rgba(110,20,60,.28)',
        floor: '#7A5AB8', floorTop: '#9B7BD8', floorEdge: '#4A3187', floorSeam: 'rgba(30,16,80,.30)',
        cloud: 'rgba(255,255,255,.22)'
      },
      platforms: [[40, 448, 190], [794, 448, 190], [110, 352, 200], [714, 352, 200], [40, 260, 220], [764, 260, 220], [412, 408, 200], [372, 188, 280]],
      spawn: { x: 512, y: GROUND },
      monsters: [
        { type: 'boss', x: 700, y: GROUND, dir: 1, speed: 72 },
        { type: 'slime', x: 135, y: 448, dir: 1, speed: 68 },
        { type: 'wind', x: 889, y: 448, dir: -1, speed: 70 },
        { type: 'jumper', x: 814, y: 352, dir: -1, speed: 70 },
        { type: 'crown', x: 150, y: 260, dir: 1, speed: 78 },
        { type: 'wind', x: 512, y: 188, dir: -1, speed: 70 }
      ]
    }
  ];
  const MAX_STAGE = STAGES.length;

  /* ── 작은 도우미 ──────────────────────────────────────────── */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function wrapX(x) { x = x % DW; return x < 0 ? x + DW : x; }
  function wrapDx(a, b) { let d = a - b; if (d > DW / 2) d -= DW; else if (d < -DW / 2) d += DW; return d; }
  function inSpan(x, px, pw) {
    return (x >= px && x <= px + pw) || (x + DW >= px && x + DW <= px + pw) || (x - DW >= px && x - DW <= px + pw);
  }
  function rr(ctx, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }
  function drawWrappedX(x, fn) {
    fn(x);
    if (x < 70) fn(x + DW);
    else if (x > DW - 70) fn(x - DW);
  }

  /* ══════════════════════════════════════════════════════════════ */
  const G = PG.games.bubble = {
    id: 'bubble',
    st: null,
    raf: 0,

    /* ── 화면 만들기 ───────────────────────────────────────── */
    mount(root) {
      const self = this;
      this.root = root;
      root.innerHTML = PG.gameHead('bubble', `
        <span class="chip is-sky">🌊 <b id="bb-stage">1단계</b></span>
        <span class="chip is-hot">⭐ 점수 <b id="bb-score">0</b></span>
        <span class="chip is-mint">❤️ 목숨 <b id="bb-lives">❤️❤️❤️</b></span>
        <span class="chip">🏆 최고 <b id="bb-best">0</b></span>
      `) + `
      <div class="bb-wrap">
        <div class="bb-main">
          <div class="bb-stage stage-box" id="bb-arena">
            <canvas class="bb-canvas" id="bb-canvas"></canvas>
            <div class="ovl" id="bb-ovl"></div>
          </div>
        </div>
        <div class="bb-foot">
          <div class="bb-keys">
            <span class="bb-key"><b>←</b><b>→</b> 이동</span>
            <span class="bb-key"><b>↑</b> 점프</span>
            <span class="bb-key"><b>Space</b> 방울</span>
            <span class="bb-key"><b>P</b> 일시정지</span>
          </div>
          <div class="bb-pad" id="bb-pad" aria-label="화면 조작 버튼">
            <button type="button" data-act="left" aria-label="왼쪽으로 이동" title="왼쪽">◀</button>
            <button type="button" data-act="right" aria-label="오른쪽으로 이동" title="오른쪽">▶</button>
            <button type="button" data-act="jump" aria-label="점프" title="점프">▲ 점프</button>
            <button type="button" data-act="shoot" aria-label="방울 발사" title="방울">🫧 방울</button>
          </div>
          <div class="bb-bar">
            <button type="button" class="bb-tbtn" id="bb-pause">⏸ 일시정지</button>
            <button type="button" class="bb-tbtn" id="bb-restart">↺ 다시하기</button>
          </div>
        </div>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#bb-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.stage = PG.$('#bb-arena', root);
      this.ovl = PG.$('#bb-ovl', root);

      const best = PG.rank.personalBest('bubble');
      this.st = {
        stageNo: 1, stage: STAGES[0],
        score: 0, lives: MAX_LIVES, stageStartScore: 0,
        p: { x: 512, y: GROUND, vy: 0, dir: 1, onGround: true, sup: 'floor', invuln: 0, walk: 0, moving: false, shootCd: 0, shootT: 0, coyote: 0 },
        bubbles: [], monsters: [], fruits: [], particles: [], popups: [], rings: [],
        keys: { left: false, right: false, shoot: false, shootTap: false, jump: false },
        playing: false, paused: false, over: false, cleared: false,
        clearing: false, clearT: -1,
        time: 0, lastT: 0, combo: 0, lastPop: -99, pops: 0, fruitsEaten: 0,
        flash: 0, stageClears: 0, best: best
      };
      this.buildStage(1);
      this.syncHud();

      /* 화면 조작 버튼 (마우스·터치) */
      this._padDown = (e) => {
        const b = e.target.closest ? e.target.closest('[data-act]') : null;
        if (!b) return;
        e.preventDefault();
        if (b.setPointerCapture && e.pointerId != null) { try { b.setPointerCapture(e.pointerId); } catch (err) {} }
        const act = b.dataset.act;
        b.classList.add('is-down');
        if (act === 'left') this.st.keys.left = true;
        else if (act === 'right') this.st.keys.right = true;
        else if (act === 'shoot') { this.st.keys.shoot = true; this.st.keys.shootTap = true; }
        else if (act === 'jump') this.st.keys.jump = true;
      };
      this._padUp = (e) => {
        const b = e.target.closest ? e.target.closest('[data-act]') : null;
        if (b) {
          b.classList.remove('is-down');
          const act = b.dataset.act;
          if (act === 'left') this.st.keys.left = false;
          else if (act === 'right') this.st.keys.right = false;
          else if (act === 'shoot') this.st.keys.shoot = false;
        }
      };
      const pad = PG.$('#bb-pad', root);
      if (pad) {
        pad.addEventListener('pointerdown', this._padDown);
        pad.addEventListener('pointerup', this._padUp);
        pad.addEventListener('pointercancel', this._padUp);
        pad.addEventListener('pointerleave', this._padUp);
      }
      this._winUp = () => {
        if (!this.st) return;
        this.st.keys.left = false; this.st.keys.right = false; this.st.keys.shoot = false;
        PG.$$('.bb-pad button', root).forEach(x => x.classList.remove('is-down'));
      };
      window.addEventListener('pointerup', this._winUp);

      const pauseBtn = PG.$('#bb-pause', root);
      if (pauseBtn) pauseBtn.addEventListener('click', () => { PG.sfx.click(); this.togglePause(); });
      const restartBtn = PG.$('#bb-restart', root);
      if (restartBtn) restartBtn.addEventListener('click', () => { PG.sfx.click(); this.retryStage(true); });

      /* 키보드 */
      this._key = (e) => {
        if (PG.current !== 'bubble' || !this.st) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); this.st.keys.left = true; }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); this.st.keys.right = true; }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
          e.preventDefault();
          if (!e.repeat) this.st.keys.jump = true;
        } else if (k === ' ' || k === 'Spacebar' || k === 'Space') {
          e.preventDefault();
          this.st.keys.shoot = true;
          if (!e.repeat) this.st.keys.shootTap = true;
        } else if (k === 'p' || k === 'P') {
          if (!e.repeat) this.togglePause();
        }
      };
      this._keyup = (e) => {
        if (!this.st) return;
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.st.keys.left = false;
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.st.keys.right = false;
        else if (k === ' ' || k === 'Spacebar' || k === 'Space') this.st.keys.shoot = false;
      };
      this._blur = () => {
        if (!this.st) return;
        this.st.keys.left = false; this.st.keys.right = false; this.st.keys.shoot = false; this.st.keys.shootTap = false; this.st.keys.jump = false;
      };
      window.addEventListener('keydown', this._key);
      window.addEventListener('keyup', this._keyup);
      window.addEventListener('blur', this._blur);

      this.resize();
      this._resize = () => this.resize();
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
      window.removeEventListener('resize', this._resize);
      window.removeEventListener('keydown', this._key);
      window.removeEventListener('keyup', this._keyup);
      window.removeEventListener('blur', this._blur);
      if (this._winUp) window.removeEventListener('pointerup', this._winUp);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      if (this.st) { this.st.playing = false; this.st.paused = false; }
    },

    /* ── 캔버스 크기 맞춤 (contain · 16:9 설계 좌표) ──────── */
    resize() {
      if (!this.canvas || !this.stage || !this.st) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.canvas.getBoundingClientRect();
      const W = Math.max(300, r.width || 0);
      const H = Math.max(180, r.height || 0);
      this.dpr = dpr;
      this.W = W; this.H = H;
      this.k = Math.min(W / DW, H / DH);
      this.ox = (W - DW * this.k) / 2;
      this.oy = (H - DH * this.k) / 2;
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      this.draw();
    },

    /* ── 단계 준비 ─────────────────────────────────────────── */
    makeMonsters(stage) {
      return stage.monsters.map(d => {
        const mt = MTYPE[d.type] || MTYPE.slime;
        let sup = null;
        if (d.y >= GROUND) sup = 'floor';
        else {
          for (const pl of stage.platforms) {
            if (Math.abs(pl[1] - d.y) < 0.5 && d.x >= pl[0] && d.x <= pl[0] + pl[2]) { sup = pl; break; }
          }
        }
        const base = d.speed * mt.mul;
        return {
          type: d.type, x: d.x, y: d.y, dir: d.dir || 1,
          w: mt.w, h: mt.h, speed: base, baseSpeed: base,
          vy: 0, onGround: true, sup: sup, anim: Math.random() * 6.28,
          jumpT: rnd(0.9, 1.7), trapped: false, escap: 0
        };
      });
    },

    buildStage(no) {
      const st = this.st;
      const stage = STAGES[PG.clamp(no, 1, MAX_STAGE) - 1];
      st.stageNo = stage.no;
      st.stage = stage;
      st.p.x = stage.spawn.x; st.p.y = stage.spawn.y;
      st.p.vy = 0; st.p.dir = 1; st.p.onGround = true; st.p.sup = 'floor';
      st.p.invuln = 1.5; st.p.walk = 0; st.p.moving = false; st.p.shootCd = 0; st.p.shootT = 0; st.p.coyote = 0;
      st.bubbles = [];
      st.monsters = this.makeMonsters(stage);
      st.fruits = [];
      st.particles = [];
      st.popups = [];
      st.rings = [];
      st.combo = 0; st.lastPop = -99;
      st.clearing = false; st.clearT = -1;
      st.flash = 0;
      st.keys.left = false; st.keys.right = false; st.keys.shoot = false; st.keys.shootTap = false; st.keys.jump = false;
      this.syncHud();
      this.draw();
    },

    /* ── 시작 / 일시정지 / 다시하기 / 다음 단계 ─────────────── */
    startGame() {
      const st = this.st;
      st.score = 0; st.lives = MAX_LIVES; st.stageStartScore = 0;
      st.pops = 0; st.fruitsEaten = 0; st.stageClears = 0;
      st.over = false; st.cleared = false; st.paused = false;
      this.buildStage(1);
      st.score = 0; this.syncHud();
      this.beginPlay();
    },

    nextStage() {
      const st = this.st;
      if (st.stageNo >= MAX_STAGE) { this.startGame(); return; }
      st.stageStartScore = st.score;
      st.lives = Math.min(MAX_LIVES, st.lives + 1);
      st.over = false; st.cleared = false; st.paused = false;
      this.buildStage(st.stageNo + 1);
      this.beginPlay();
    },

    retryStage(fromBtn) {
      const st = this.st;
      if (!st) return;
      cancelAnimationFrame(this.raf); this.raf = 0;
      st.score = st.stageStartScore;
      st.lives = MAX_LIVES;
      st.over = false; st.cleared = false; st.paused = false;
      this.buildStage(st.stageNo);
      st.score = st.stageStartScore; this.syncHud();
      this.beginPlay();
      if (fromBtn) PG.toast(st.stageNo + '단계를 처음부터 다시 시작해요!');
    },

    beginPlay() {
      const st = this.st;
      st.playing = true; st.paused = false;
      st.cleared = false; st.over = false;
      st.time = 0; st.lastT = 0;
      this.ovl.hidden = true; this.ovl.innerHTML = '';
      if (document.activeElement && document.activeElement.blur) { try { document.activeElement.blur(); } catch (e) {} }
      PG.sfx.pop();
      this.addPopup(st.p.x, st.p.y - PH - 20, '출발!', '#1E9C7C', 24);
      const self = this;
      cancelAnimationFrame(this.raf);
      const loop = (t) => {
        if (!st.playing) { self.raf = 0; return; }
        const now = t / 1000;
        const dt = st.lastT ? Math.min(0.05, Math.max(0.001, now - st.lastT)) : 1 / 60;
        st.lastT = now;
        if (!st.paused) self.step(dt);
        self.draw();
        self.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    },

    togglePause() {
      const st = this.st;
      if (!st || !st.playing || st.cleared || st.over) return;
      st.paused = !st.paused;
      st.lastT = 0;
      if (st.paused) this.showPause(); else { this.ovl.hidden = true; this.ovl.innerHTML = ''; }
    },

    /* ── 상단 칩 ───────────────────────────────────────────── */
    syncHud() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('bb-stage', st.stageNo + '단계');
      set('bb-score', st.score.toLocaleString());
      set('bb-lives', st.lives > 0 ? '❤️'.repeat(st.lives) : '💔');
      const best = Math.max(PG.rank.personalBest('bubble'), st.score);
      set('bb-best', best.toLocaleString());
    },

    /* ── 오버레이들 ─────────────────────────────────────────── */
    showStart() {
      const st = this.st;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🫧</span>
        <h3>보글보글</h3>
        <p>방울을 쏴서 적을 <b>가두고</b> 팡! 터뜨려요.<br>떨어진 <b>과일</b>을 먹으면 보너스 점수!</p>
        <div class="bb-steps" aria-hidden="true">${STAGES.map(s => `<i class="${s.no === 1 ? 'is-on' : ''}"></i>`).join('')}</div>
        <div class="oc-keys">
          · <b>← →</b> (A·D) 이동 · <b>↑</b> (W) 점프<br>
          · <b>Space</b> 앞으로 비눗방울 발사<br>
          · 발판은 <b>아래에서 위로</b> 통과해서 올라가요<br>
          · 가둔 방울을 <b>닿으면 팡! +100</b> (연속 콤보 보너스)<br>
          · 떨어진 과일 먹기 <b>+200 ~ +500</b> · 빈 방울 밟으면 톡!
        </div>
        <p class="bb-note">1단계부터 5단계까지 · 목숨 ❤️ 3개 · ${TRAP_TIME | 0}초 지나면 적이 도망쳐요!</p>
        <div class="ovl-actions"><button class="btn btn-primary" id="bb-start">▶ 1단계 시작!</button></div>
      </div>`;
      const b = PG.$('#bb-start', this.ovl);
      if (b) b.addEventListener('click', () => { PG.sfx.click(); this.startGame(); });
    },

    showPause() {
      const st = this.st;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">⏸</span>
        <h3>일시정지</h3>
        <p><b>${st.stageNo}단계 · ${st.stage.name}</b> 에서 잠깐 쉬는 중이에요.</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.score.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${'❤️'.repeat(Math.max(0, st.lives)) || '💔'}</b><i>목숨</i></span>
          <span class="ocs"><b>${st.monsters.length}</b><i>남은 적</i></span>
        </div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="bb-resume">▶ 계속하기</button>
          <button class="btn" id="bb-p-retry">↺ 이 단계 다시하기</button>
          <button class="btn" id="bb-p-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#bb-resume', this.ovl).addEventListener('click', () => { PG.sfx.click(); this.togglePause(); });
      PG.$('#bb-p-retry', this.ovl).addEventListener('click', () => { PG.sfx.click(); this.retryStage(true); });
      PG.$('#bb-p-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    stageClear() {
      const st = this.st;
      const stage = st.stage;
      st.playing = false; st.cleared = true; st.clearing = false;
      st.keys.left = false; st.keys.right = false; st.keys.shoot = false; st.keys.shootTap = false; st.keys.jump = false;
      cancelAnimationFrame(this.raf); this.raf = 0;
      const bonus = 200 * stage.no + (stage.no === MAX_STAGE ? 2000 : 0);
      st.score += bonus;
      st.stageClears += 1;
      const isAll = stage.no === MAX_STAGE;
      const prev = PG.rank.personalBest('bubble');
      PG.rank.add({ game: 'bubble', score: st.score, detail: stage.no + '단계 ' + (isAll ? '올클리어' : '클리어') });
      const best = PG.rank.personalBest('bubble');
      st.best = best;
      PG.sfx.win();
      this.syncHud();
      this.addPopup(st.p.x, st.p.y - PH - 24, isAll ? '올클리어! 🎉' : '클리어! 🎉', '#C79018', 28);
      this.draw();

      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">${isAll ? '🏆' : '🎉'}</span>
        <h3>${isAll ? '5단계 올클리어!' : stage.no + '단계 클리어!'}</h3>
        <p>${isAll
          ? '<b>별빛 성의 보스를 물리쳤어요!</b> 보글보글 5단계를 모두 통과했어요. 정말 대단해요!'
          : `<b>${stage.name}</b> 의 적을 모두 물리쳤어요.${stage.no < MAX_STAGE ? ' 다음 단계에 도전해 볼까요?' : ''}`}</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.score.toLocaleString()}</b><i>점수 (보너스 +${bonus})</i></span>
          <span class="ocs"><b>${st.pops}</b><i>터뜨린 방울</i></span>
          <span class="ocs"><b>${st.fruitsEaten}</b><i>먹은 과일</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${st.score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          ${isAll
            ? '<button class="btn btn-primary" id="bb-again">🫧 한 판 더!</button>'
            : `<button class="btn btn-primary" id="bb-next">${stage.no + 1}단계 도전! →</button>`}
          <button class="btn" id="bb-home">놀이터로</button>
        </div>
      </div>`;
      const nx = PG.$('#bb-next', this.ovl);
      if (nx) nx.addEventListener('click', () => { PG.sfx.click(); this.nextStage(); });
      const ag = PG.$('#bb-again', this.ovl);
      if (ag) ag.addEventListener('click', () => { PG.sfx.click(); this.startGame(); });
      PG.$('#bb-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    gameOver() {
      const st = this.st;
      st.playing = false; st.over = true;
      cancelAnimationFrame(this.raf); this.raf = 0;
      st.keys.left = false; st.keys.right = false; st.keys.shoot = false;
      const prev = PG.rank.personalBest('bubble');
      PG.rank.add({ game: 'bubble', score: st.score, detail: st.stageNo + '단계 · 게임 오버' });
      const best = PG.rank.personalBest('bubble');
      st.best = best;
      PG.sfx.heart();
      this.syncHud();
      this.draw();
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">💔</span>
        <h3>게임 오버</h3>
        <p><b>${st.stageNo}단계 (${st.stage.name})</b> 에서 목숨을 모두 잃었어요. 한 번 더 도전해 볼까요?</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.score.toLocaleString()}</b><i>최종 점수</i></span>
          <span class="ocs"><b>${st.stageNo}단계</b><i>도달 단계</i></span>
          <span class="ocs"><b>${st.pops}</b><i>터뜨린 방울</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${st.score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="bb-again">↺ 1단계부터 다시 도전</button>
          <button class="btn" id="bb-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#bb-again', this.ovl).addEventListener('click', () => { PG.sfx.click(); this.startGame(); });
      PG.$('#bb-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    /* ── 게임 규칙 ─────────────────────────────────────────── */
    shoot() {
      const st = this.st, p = st.p;
      p.shootCd = SHOOT_CD; p.shootT = 0.16;
      st.bubbles.push({
        x: wrapX(p.x + p.dir * (PW * 0.64)), y: p.y - PH * 0.74,
        dir: p.dir, phase: 'fly', t: 0, sway: Math.random() * 6.283,
        trapped: null, dead: false
      });
      PG.sfx.tone(620, 0.07, { vol: 0.055, type: 'sine', slideTo: 900 });
    },

    touchTrapped(b) {
      const p = this.st.p;
      return Math.abs(wrapDx(p.x, b.x)) < PW * 0.42 + BUB_R &&
             Math.abs((p.y - PH * 0.5) - b.y) < PH * 0.46 + BUB_R;
    },

    trapMonster(b, m) {
      const st = this.st;
      b.trapped = m; b.phase = 'trapped'; b.t = 0; b.x = wrapX(b.x);
      const i = st.monsters.indexOf(m);
      if (i >= 0) st.monsters.splice(i, 1);
      m.trapped = true; m.vy = 0;
      PG.sfx.tone(520, 0.09, { vol: 0.08, type: 'sine', slideTo: 980 });
      this.addPopup(m.x, m.y - m.h - 12, '갇혔다!', '#4E9ADE', 18);
    },

    popTrapped(b) {
      const st = this.st;
      b.dead = true;
      const now = st.time;
      if (now - st.lastPop <= COMBO_WIN && st.combo > 0) st.combo += 1; else st.combo = 1;
      st.lastPop = now;
      const bonus = Math.min((st.combo - 1) * 50, 250);
      const gain = 100 + bonus;
      st.score += gain;
      st.pops += 1;
      const cx = b.x, cy = b.y;
      this.addPopup(cx, cy - 14, st.combo > 1 ? `콤보 x${st.combo}! +${gain}` : `팡! +${gain}`, st.combo > 1 ? '#E8930C' : '#E86A8C', st.combo > 1 ? 27 : 25);
      this.burst(cx, cy, ['#FF9EB5', '#FFD166', '#8FD3FF', '#FFFFFF'], 14);
      this.addRing(cx, cy, 56, 'rgba(255,158,181,.85)');
      this.spawnFruit(cx, Math.max(60, cy - 4));
      if (st.combo > 1) {
        PG.sfx.tone(1046, 0.1, { vol: 0.13, type: 'triangle' });
        PG.sfx.tone(1318, 0.16, { vol: 0.12, type: 'triangle', delay: 0.08 });
        PG.sfx.tone(1568, 0.2, { vol: 0.11, type: 'triangle', delay: 0.16 });
      } else {
        PG.sfx.pop();
        PG.sfx.tone(880, 0.1, { vol: 0.1, type: 'triangle', slideTo: 1320 });
      }
      this.syncHud();
    },

    popEmpty(b, label) {
      b.dead = true;
      if (label === 'bounce') {
        this.st.score += 20;
        this.addPopup(b.x, b.y - 18, '톡! +20', '#2E8CC4', 20);
        this.syncHud();
      }
      this.burst(b.x, b.y, ['#8FD3FF', '#FFFFFF', '#BDEBFF'], 8);
      this.addRing(b.x, b.y, 38, 'rgba(143,211,255,.85)');
      PG.sfx.tone(700, 0.07, { vol: 0.06, type: 'sine', slideTo: 1000 });
    },

    escapeBubble(b) {
      const st = this.st;
      const m = b.trapped;
      b.dead = true;
      if (!m) return;
      m.trapped = false;
      m.escap = (m.escap || 0) + 1;
      m.speed = m.baseSpeed * Math.min(2.1, 1 + 0.14 * m.escap);
      m.x = PG.clamp(b.x, 26, DW - 26);
      m.y = PG.clamp(b.y + BUB_R + 4, 70, GROUND);
      m.vy = 0; m.onGround = false; m.sup = null;
      m.dir = (st.p.x < m.x) ? 1 : -1;
      st.monsters.push(m);
      this.addPopup(m.x, m.y - m.h - 12, '앗! 도망쳤다!', '#E4694A', 20);
      this.addRing(b.x, b.y, 46, 'rgba(255,122,122,.8)');
      this.burst(b.x, b.y, ['#FF9EB5', '#FFFFFF'], 8);
      PG.sfx.wrong();
    },

    spawnFruit(x, y) {
      const st = this.st;
      let total = 0;
      FRUITS.forEach(f => { total += f.w; });
      let r = Math.random() * total, pick = FRUITS[0];
      for (const f of FRUITS) { r -= f.w; if (r <= 0) { pick = f; break; } }
      const cx = PG.clamp(wrapX(x), 26, DW - 26);
      st.fruits.push({ x: cx, y: Math.min(y, GROUND - 30), vx: rnd(-60, 60), vy: -190, type: pick, t: 0, rest: false, dead: false, eatDelay: 0.42 });
    },

    hurtPlayer() {
      const st = this.st, p = st.p;
      if (p.invuln > 0 || st.paused || !st.playing) return;
      st.lives -= 1;
      st.combo = 0;
      st.flash = 1;
      PG.sfx.heart();
      this.burst(p.x, p.y - PH * 0.5, ['#FF8FAB', '#FFD166', '#FFFFFF'], 12);
      this.addRing(p.x, p.y - PH * 0.5, 50, 'rgba(255,122,156,.85)');
      if (st.lives <= 0) { this.gameOver(); return; }
      p.x = st.stage.spawn.x; p.y = st.stage.spawn.y;
      p.vy = 0; p.dir = 1; p.onGround = true; p.sup = 'floor'; p.invuln = 2.2;
      this.addPopup(p.x, p.y - PH - 18, '앗! 다시 도전!', '#E86A8C', 22);
      this.syncHud();
    },

    /* ── 효과 도우미 ───────────────────────────────────────── */
    addPopup(x, y, text, color, size) {
      const st = this.st;
      st.popups.push({ x: PG.clamp(x, 80, DW - 80), y: PG.clamp(y, 30, DH - 20), text: text, color: color || '#E86A8C', size: size || 22, t: 0, dur: 1.0 });
    },
    addRing(x, y, max, color) {
      this.st.rings.push({ x: x, y: y, max: max, color: color || 'rgba(255,255,255,.9)', t: 0, dur: 0.42 });
    },
    burst(x, y, colors, n) {
      const st = this.st;
      for (let i = 0; i < (n || 8); i++) {
        const a = (Math.PI * 2 * i) / (n || 8) + rnd(-0.3, 0.3);
        const sp = rnd(70, 230);
        st.particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          r: rnd(2.4, 5.2), life: rnd(0.35, 0.65), max: 0.65,
          color: colors[i % colors.length], star: i % 3 === 0
        });
      }
    },

    /* ── 한 프레임 진행 ────────────────────────────────────── */
    step(dt) {
      const st = this.st, stage = st.stage, p = st.p, k = st.keys;
      st.time += dt;
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2.2);
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.shootT > 0) p.shootT = Math.max(0, p.shootT - dt);
      if (p.shootCd > 0) p.shootCd -= dt;
      if (st.combo > 0 && st.time - st.lastPop > COMBO_WIN) st.combo = 0;

      /* ── 공룡 좌우 이동 ── */
      const mx = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      p.moving = mx !== 0;
      if (mx !== 0) {
        p.dir = mx;
        p.x = wrapX(p.x + mx * P_SPEED * dt);
        p.walk += dt * 11.5;
      }

      /* ── 점프 (코요테 타임 0.09초) ── */
      if (p.onGround) p.coyote = 0.09; else if (p.coyote > 0) p.coyote -= dt;
      if (k.jump) {
        if (p.onGround || p.coyote > 0) {
          p.vy = -P_JUMP; p.onGround = false; p.sup = null; p.coyote = 0;
          PG.sfx.tone(430, 0.09, { vol: 0.06, type: 'square', slideTo: 660 });
        }
        k.jump = false;
      }

      /* ── 방울 발사 (Space 꾹 누르면 연발) ── */
      st.bubbles = st.bubbles.filter(b => !b.dead);
      if ((k.shoot || k.shootTap) && p.shootCd <= 0 && st.bubbles.length < MAX_BUBBLES) this.shoot();
      k.shootTap = false;

      /* ── 공룡 세로 물리 · 원웨이 발판 · 빈 방울 발판 ── */
      const prevY = p.y;
      p.vy += GRAV * dt;
      p.y += p.vy * dt;
      let bounced = false;
      if (p.vy > 0) {
        for (const b of st.bubbles) {
          if (b.dead || b.trapped) continue;
          const top = b.y - BUB_R;
          if (Math.abs(wrapDx(p.x, b.x)) < BUB_R + PW * 0.34 && prevY <= top && p.y >= top) {
            p.y = top; p.vy = -P_JUMP * 0.94; p.onGround = false; p.sup = null;
            bounced = true;
            this.popEmpty(b, 'bounce');
            PG.sfx.tone(500, 0.08, { vol: 0.07, type: 'sine', slideTo: 880 });
            break;
          }
        }
      }
      if (!bounced && p.vy >= 0) {
        let land = null;
        if (p.y >= GROUND) land = { y: GROUND, sup: 'floor' };
        for (const pl of stage.platforms) {
          if (prevY <= pl[1] + 0.01 && p.y >= pl[1] && inSpan(p.x, pl[0], pl[2])) {
            if (!land || pl[1] < land.y) land = { y: pl[1], sup: pl };
          }
        }
        if (land) { p.y = land.y; p.vy = 0; p.onGround = true; p.sup = land.sup; }
        else p.onGround = false;
      } else if (!bounced) {
        p.onGround = false;
      }

      /* ── 방울들 ── */
      const aliveB = [];
      for (const b of st.bubbles) {
        if (b.dead) continue;
        b.t += dt;
        if (b.phase === 'fly') {
          const f = 0.25 + 0.75 * Math.max(0, 1 - b.t / BUB_FLY_T);
          b.x = wrapX(b.x + b.dir * BUB_FLY_V * f * dt);
          b.y -= 16 * dt;
          if (b.t >= BUB_FLY_T) { b.phase = 'float'; b.t = 0; }
        } else {
          const rise = b.trapped ? 30 : 44;
          const sway = Math.sin(b.t * 2.5 + b.sway) * 16;
          b.x = wrapX(b.x + sway * dt);
          b.y -= rise * dt;
          if (b.y < 48) b.y = 48 + Math.sin(b.t * 3.2 + b.sway) * 3;
        }
        if (b.trapped) {
          if (b.t >= TRAP_TIME) { this.escapeBubble(b); continue; }
          if (this.touchTrapped(b)) { this.popTrapped(b); continue; }
        } else {
          if (b.phase === 'float' && b.t >= EMPTY_LIFE) { this.popEmpty(b, 'auto'); continue; }
          let hit = null;
          for (const m of st.monsters) {
            if (Math.abs(wrapDx(b.x, m.x)) < BUB_R + m.w * 0.42 &&
                Math.abs((m.y - m.h * 0.5) - b.y) < BUB_R + m.h * 0.48) { hit = m; break; }
          }
          if (hit) this.trapMonster(b, hit);
        }
        aliveB.push(b);
      }
      st.bubbles = aliveB;

      /* ── 몬스터들 ── */
      const mts = st.monsters.slice();
      for (const m of mts) {
        if (!st.playing) break;
        const mt = MTYPE[m.type] || MTYPE.slime;
        m.anim += dt;
        const hw = m.w * 0.36;
        if (m.onGround) {
          if (m.sup === 'floor' || !m.sup) {
            if (m.x - hw < 14) { m.x = 14 + hw; m.dir = 1; }
            if (m.x + hw > DW - 14) { m.x = DW - 14 - hw; m.dir = -1; }
          } else {
            const pl = m.sup;
            if (m.x - hw < pl[0] + 2) { m.x = pl[0] + 2 + hw; m.dir = 1; }
            if (m.x + hw > pl[0] + pl[2] - 2) { m.x = pl[0] + pl[2] - 2 - hw; m.dir = -1; }
          }
        }
        m.x += m.dir * m.speed * dt;
        if (m.onGround) {
          if (mt.jump) {
            m.jumpT -= dt;
            if (m.jumpT <= 0) { m.vy = -P_JUMP * 0.8; m.jumpT = rnd(1.15, 2.0); m.onGround = false; m.sup = null; }
          }
        } else {
          const prevMY = m.y;
          m.vy += GRAV * dt;
          m.y += m.vy * dt;
          if (m.vy >= 0) {
            let landY = null, sup = null;
            if (m.y >= GROUND) { landY = GROUND; sup = 'floor'; }
            else {
              for (const pl of stage.platforms) {
                if (prevMY <= pl[1] + 0.01 && m.y >= pl[1] && m.x >= pl[0] - 4 && m.x <= pl[0] + pl[2] + 4) {
                  if (landY === null || pl[1] < landY) { landY = pl[1]; sup = pl; }
                }
              }
            }
            if (landY !== null) { m.y = landY; m.vy = 0; m.onGround = true; m.sup = sup; }
          }
        }
        /* 공룡과 부딪힘 */
        if (st.playing && p.invuln <= 0) {
          if (Math.abs(wrapDx(p.x, m.x)) < PW * 0.38 + m.w * 0.36 &&
              Math.abs((p.y - PH * 0.5) - (m.y - m.h * 0.5)) < PH * 0.42 + m.h * 0.38) {
            this.hurtPlayer();
          }
        }
      }

      /* ── 과일들 ── */
      const aliveF = [];
      for (const f of st.fruits) {
        if (f.dead) continue;
        f.t += dt;
        if (f.eatDelay > 0) f.eatDelay -= dt;
        if (f.t > FRUIT_LIFE) {
          f.dead = true;
          this.burst(f.x, f.y, ['#FFD166', '#FFFFFF'], 5);
          continue;
        }
        if (!f.rest) {
          f.vy += 1500 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.x < 22) { f.x = 22; f.vx = Math.abs(f.vx) * 0.45; }
          if (f.x > DW - 22) { f.x = DW - 22; f.vx = -Math.abs(f.vx) * 0.45; }
          const fy = GROUND - 15;
          if (f.y >= fy) {
            f.y = fy;
            if (f.vy > 170) { f.vy = -f.vy * 0.42; f.vx *= 0.65; }
            else { f.vy = 0; f.vx = 0; f.rest = true; }
          }
        }
        if (f.eatDelay <= 0 && Math.abs(wrapDx(p.x, f.x)) < PW * 0.55 + 15 &&
            Math.abs((p.y - PH * 0.5) - (f.y - 2)) < PH * 0.6 + 12) {
          f.dead = true;
          st.score += f.type.value;
          st.fruitsEaten += 1;
          this.addPopup(f.x, f.y - 26, '+' + f.type.value + ' ' + f.type.name + '!', '#E8930C', 24);
          this.burst(f.x, f.y, ['#FFD166', '#FF9EB5', '#FFFFFF', '#7FE3C0'], 10);
          this.addRing(f.x, f.y, 42, 'rgba(255,209,102,.9)');
          if (f.type.id === 'melon') PG.sfx.win(); else PG.sfx.correct();
          this.syncHud();
          continue;
        }
        aliveF.push(f);
      }
      st.fruits = aliveF;

      /* ── 효과 업데이트 ── */
      for (const pt of st.particles) {
        pt.life -= dt;
        pt.vy += 420 * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= Math.max(0, 1 - 2.4 * dt);
      }
      st.particles = st.particles.filter(pt => pt.life > 0);
      for (const pp of st.popups) { pp.t += dt; pp.y -= 44 * dt; }
      st.popups = st.popups.filter(pp => pp.t < pp.dur);
      for (const rg of st.rings) rg.t += dt;
      st.rings = st.rings.filter(rg => rg.t < rg.dur);

      /* ── 스테이지 클리어 확인 ── */
      if (st.playing && !st.clearing && st.monsters.length === 0 && !st.bubbles.some(b => b.trapped && !b.dead)) {
        st.clearing = true;
        st.clearT = 0.6;
      }
      if (st.clearing && st.playing) {
        st.clearT -= dt;
        if (st.clearT <= 0) this.stageClear();
      }
    },

    /* ══════════════════════════════════════════════════════════
       그리기 (설계 좌표 1024 × 576)
       ══════════════════════════════════════════════════════════ */
    draw() {
      const st = this.st;
      if (!st || !this.ctx || !this.canvas || !this.k) return;
      const ctx = this.ctx, W = this.W, H = this.H, k = this.k;
      const pal = st.stage.pal;
      const t = st.time;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = pal.sky[0];
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(this.ox, this.oy);
      ctx.scale(k, k);
      ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();

      this.drawSky(ctx, st, t);
      this.drawPlatforms(ctx, st, t);
      this.drawFloor(ctx, st, t);

      for (const f of st.fruits) this.drawFruit(ctx, f, t);
      for (const m of st.monsters) this.drawMonster(ctx, m, t);
      for (const b of st.bubbles) this.drawBubble(ctx, b, t);
      this.drawDino(ctx, st.p, t);
      this.drawFx(ctx, st);

      if (st.flash > 0) {
        ctx.fillStyle = 'rgba(255,90,120,' + (st.flash * 0.22).toFixed(3) + ')';
        ctx.fillRect(0, 0, DW, DH);
      }
      ctx.restore();
    },

    drawSky(ctx, st, t) {
      const pal = st.stage.pal;
      const g = ctx.createLinearGradient(0, 0, 0, DH);
      g.addColorStop(0, pal.sky[0]); g.addColorStop(1, pal.sky[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);

      if (st.stage.night) {
        for (let i = 0; i < 46; i++) {
          const sx = (i * 197 + (i * i * 37) % 101) % DW;
          const sy = ((i * 83 + (i * i * 17) % 67) % 360) + 12;
          const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
          ctx.fillStyle = 'rgba(255,246,200,' + (0.3 + 0.6 * tw).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, 1.2 + (i % 3) * 0.7, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,244,200,.92)';
        ctx.beginPath(); ctx.arc(DW - 130, 92, 42, 0, 6.283); ctx.fill();
        ctx.fillStyle = pal.sky[0];
        ctx.beginPath(); ctx.arc(DW - 114, 82, 36, 0, 6.283); ctx.fill();
      } else {
        const sg = ctx.createRadialGradient(880, 80, 10, 880, 80, 130);
        sg.addColorStop(0, 'rgba(255,255,255,.75)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillRect(700, -40, 340, 260);
        ctx.fillStyle = pal.cloud || 'rgba(255,255,255,.75)';
        const cloud = (cx, cy, s) => {
          ctx.beginPath();
          ctx.ellipse(cx, cy, 42 * s, 16 * s, 0, 0, 6.283);
          ctx.ellipse(cx - 26 * s, cy + 4 * s, 24 * s, 12 * s, 0, 0, 6.283);
          ctx.ellipse(cx + 28 * s, cy + 4 * s, 26 * s, 13 * s, 0, 0, 6.283);
          ctx.ellipse(cx + 4 * s, cy - 10 * s, 22 * s, 14 * s, 0, 0, 6.283);
          ctx.fill();
        };
        const drift = (t * 6) % (DW + 240);
        cloud((160 + drift) % (DW + 240) - 110, 104, 1.0);
        cloud((620 + drift * 0.6) % (DW + 240) - 110, 66, 0.8);
        cloud((980 + drift * 0.4) % (DW + 240) - 110, 150, 0.7);
      }

      ctx.fillStyle = pal.hill2;
      ctx.beginPath(); ctx.ellipse(170, 566, 360, 205, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(850, 566, 400, 230, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = pal.hill;
      ctx.beginPath(); ctx.ellipse(520, 574, 420, 170, 0, Math.PI, 0); ctx.fill();

      for (let i = 0; i < 10; i++) {
        const bx = ((i * 137.5 + Math.sin(t * 0.5 + i) * 24) % DW + DW) % DW;
        const span = DH + 80;
        const by = span - ((t * (16 + i * 4) + i * 97) % span) - 40;
        const r = 5 + (i % 4) * 3;
        ctx.fillStyle = 'rgba(255,255,255,.15)';
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.arc(bx - r * 0.3, by - r * 0.35, r * 0.22, 0, 6.283); ctx.fill();
      }
    },

    drawPlatforms(ctx, st, t) {
      const pal = st.stage.pal;
      for (const pl of st.stage.platforms) {
        const x = pl[0], y = pl[1], w = pl[2], h = 20;
        ctx.fillStyle = 'rgba(40,30,70,.14)';
        rr(ctx, x + 3, y + 6, w, h, 10); ctx.fill();
        ctx.fillStyle = pal.brick;
        rr(ctx, x, y, w, h, 10); ctx.fill();
        ctx.fillStyle = pal.brickTop;
        rr(ctx, x + 4, y + 2.5, w - 8, 6, 3); ctx.fill();
        ctx.fillStyle = pal.brickEdge;
        rr(ctx, x + 3, y + h - 5, w - 6, 3.5, 1.75); ctx.fill();
        ctx.strokeStyle = pal.seam; ctx.lineWidth = 2;
        for (let sx = x + 30; sx < x + w - 12; sx += 32) {
          ctx.beginPath(); ctx.moveTo(sx, y + 9); ctx.lineTo(sx, y + h - 3); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath();
        ctx.arc(x + 15, y + 5.2, 1.6, 0, 6.283);
        ctx.arc(x + w - 15, y + 5.2, 1.6, 0, 6.283);
        ctx.fill();
      }
    },

    drawFloor(ctx, st) {
      const pal = st.stage.pal;
      const fh = DH - GROUND;
      const g = ctx.createLinearGradient(0, GROUND, 0, DH);
      g.addColorStop(0, pal.floorTop); g.addColorStop(0.4, pal.floor); g.addColorStop(1, pal.floorEdge);
      ctx.fillStyle = g; ctx.fillRect(0, GROUND, DW, fh);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, GROUND, DW, 3);
      ctx.strokeStyle = pal.floorSeam; ctx.lineWidth = 2;
      for (let row = 0; row < 3; row++) {
        const y0 = GROUND + 15 + row * 13;
        if (row > 0) { ctx.beginPath(); ctx.moveTo(0, y0 - 1); ctx.lineTo(DW, y0 - 1); ctx.stroke(); }
        const off = (row % 2) * 34;
        for (let sx = off; sx < DW; sx += 68) {
          ctx.beginPath(); ctx.moveTo(sx, y0 - 1); ctx.lineTo(sx, y0 + 12); ctx.stroke();
        }
      }
      ctx.fillStyle = pal.floorEdge;
      ctx.fillRect(0, GROUND, DW, 3);
    },

    /* ── 공룡 ── */
    drawDino(ctx, p, t) {
      drawWrappedX(p.x, x => this.drawDinoAt(ctx, p, x, t));
    },

    drawDinoAt(ctx, p, x, t) {
      const moving = p.moving && p.onGround;
      const air = !p.onGround;
      const bob = moving ? Math.abs(Math.sin(p.walk)) * 2.2 : Math.sin(t * 2.2) * 1.2;
      const blink = p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0;
      ctx.save();
      ctx.translate(x, p.y);
      ctx.fillStyle = 'rgba(30,40,60,.16)';
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 6, 0, 0, 6.283); ctx.fill();
      if (blink) ctx.globalAlpha = 0.35;
      ctx.scale(p.dir, 1);
      ctx.translate(0, -bob);
      const OUT = '#2A7A39', G1 = '#7ADC72', G2 = '#57C75F', BELLY = '#FFF1B8', SPIKE = '#FFB347';
      const lw = 2.6;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';

      /* 꼬리 */
      const wag = Math.sin(p.walk) * 3;
      ctx.fillStyle = G2; ctx.strokeStyle = OUT; ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-10, -22);
      ctx.quadraticCurveTo(-30, -22 + wag, -35, -10 + wag);
      ctx.quadraticCurveTo(-22, -9, -10, -13);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      /* 등 가시 */
      ctx.fillStyle = SPIKE;
      for (let i = 0; i < 3; i++) {
        const sx = -12 - i * 5, sy = -36 + i * 8;
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy - 5);
        ctx.lineTo(sx - 5 - i * 1.5, sy);
        ctx.lineTo(sx + 4, sy + 5);
        ctx.closePath(); ctx.fill();
      }

      /* 발 */
      const step = moving ? Math.sin(p.walk) * 6 : 0;
      const f1 = air ? { x: 6, y: -7 } : { x: 7 + step, y: -3 };
      const f2 = air ? { x: -6, y: -5 } : { x: -7 - step, y: -3 };
      ctx.fillStyle = '#3EAE4C'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      [[f1.x, f1.y], [f2.x, f2.y]].forEach(([fx, fy]) => {
        ctx.beginPath(); ctx.ellipse(fx, fy, 8, 4.4, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      });

      /* 몸통 */
      ctx.fillStyle = G1; ctx.strokeStyle = OUT; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(0, -24, 18, 17, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      /* 배 */
      ctx.fillStyle = BELLY;
      ctx.beginPath(); ctx.ellipse(5, -20, 10.5, 11.5, -0.12, 0, 6.283); ctx.fill();

      /* 팔 */
      const shooting = p.shootT > 0;
      ctx.fillStyle = G1; ctx.strokeStyle = OUT; ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(12 + (shooting ? 5 : 0), -26 - (shooting ? 2 : 0), 6.5, 4.2, -0.3, 0, 6.283);
      ctx.fill(); ctx.stroke();

      /* 머리 */
      const hx = 6, hy = -41;
      ctx.fillStyle = G1; ctx.strokeStyle = OUT; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(hx, hy, 16, 0, 6.283); ctx.fill(); ctx.stroke();
      /* 주둥이 */
      ctx.beginPath(); ctx.ellipse(hx + 13, hy + 4, 10, 8, 0.08, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = G1;
      ctx.beginPath(); ctx.ellipse(hx + 8, hy + 3, 9, 8, 0, 0, 6.283); ctx.fill();
      /* 머리 뿔 */
      ctx.fillStyle = SPIKE;
      ctx.beginPath(); ctx.moveTo(hx - 4, hy - 14); ctx.lineTo(hx - 11, hy - 24); ctx.lineTo(hx + 2, hy - 16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + 4, hy - 15); ctx.lineTo(hx + 2, hy - 24); ctx.lineTo(hx + 10, hy - 13); ctx.closePath(); ctx.fill();
      /* 눈 */
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx + 6, hy - 4, 6.2, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2A2A3A';
      ctx.beginPath(); ctx.arc(hx + 8.2, hy - 4, 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(hx + 9.4, hy - 5.4, 1.2, 0, 6.283); ctx.fill();
      /* 볼 */
      ctx.fillStyle = 'rgba(255,138,170,.55)';
      ctx.beginPath(); ctx.ellipse(hx + 2, hy + 8, 4.2, 2.6, 0, 0, 6.283); ctx.fill();
      /* 입 */
      if (shooting) {
        ctx.fillStyle = '#7A2E4A';
        ctx.beginPath(); ctx.ellipse(hx + 20, hy + 5, 4.6, 5.6, 0, 0, 6.283); ctx.fill();
        const pr = 5 + (0.16 - p.shootT) * 90;
        ctx.strokeStyle = 'rgba(143,211,255,.9)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(hx + 26 + pr * 0.4, hy + 5, pr * 0.55, 0, 6.283); ctx.stroke();
      } else {
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(hx + 16, hy + 6, 5, 0.15, Math.PI - 0.4); ctx.stroke();
      }
      ctx.restore();
    },

    /* ── 몬스터 ── */
    drawMonster(ctx, m, t) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.fillStyle = 'rgba(30,40,60,.15)';
      ctx.beginPath(); ctx.ellipse(0, 0, m.w * 0.4, 4.5, 0, 0, 6.283); ctx.fill();
      ctx.translate(0, -m.h * 0.5);
      this.drawMonsterShape(ctx, m, t);
      ctx.restore();
    },

    drawMonsterShape(ctx, m, t) {
      const type = m.type, w = m.w, h = m.h, hw = w / 2, hh = h / 2, dir = m.dir || 1;
      const anim = m.anim || 0;
      const bob = (m.onGround !== false) ? Math.sin(t * 5 + anim) * 1.4 : 0;
      ctx.save();
      ctx.translate(0, bob);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';

      if (type === 'slime' || type === 'crown' || type === 'boss') {
        const boss = type === 'boss', king = type === 'crown' || boss;
        const cTop = boss ? '#D6C8FF' : king ? '#FFC2D4' : '#A6EE9C';
        const cBot = boss ? '#7B5BD6' : king ? '#E05A86' : '#52BE60';
        const dark = boss ? '#44268F' : king ? '#972A52' : '#2B7B3A';
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, cTop); g.addColorStop(1, cBot);
        ctx.fillStyle = g; ctx.strokeStyle = dark; ctx.lineWidth = 2.8;
        const wob = Math.sin(t * 6 + anim * 1.3) * 1.3;
        ctx.beginPath();
        ctx.moveTo(-hw, hh - 5);
        ctx.bezierCurveTo(-hw - 3, -hh * 0.2, -hw * 0.72, -hh, 0, -hh);
        ctx.bezierCurveTo(hw * 0.72, -hh, hw + 3, -hh * 0.2, hw, hh - 5);
        ctx.quadraticCurveTo(hw * 0.55, hh + 2 + wob, 0, hh - 1);
        ctx.quadraticCurveTo(-hw * 0.55, hh + 2 - wob, -hw, hh - 5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.ellipse(-hw * 0.42, -hh * 0.46, hw * 0.26, hh * 0.16, -0.5, 0, 6.283); ctx.fill();
        const ey = -hh * 0.08, ex = hw * 0.34, er = boss ? 7 : 5.8;
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = dark; ctx.lineWidth = 2;
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * ex + dir * 2, ey, er, 0, 6.283); ctx.fill(); ctx.stroke();
        });
        ctx.fillStyle = '#26233A';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * ex + dir * 3.4, ey + 0.4, er * 0.5, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#FFFFFF';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * ex + dir * 3.4 - 1, ey - 1, er * 0.2, 0, 6.283); ctx.fill();
        });
        if (king) {
          ctx.strokeStyle = dark; ctx.lineWidth = 2.6;
          [-1, 1].forEach(s => {
            ctx.beginPath();
            ctx.moveTo(s * ex + dir * 2 - 6, ey - er - 4);
            ctx.lineTo(s * ex + dir * 2 + 5, ey - er - 1.5);
            ctx.stroke();
          });
        }
        ctx.strokeStyle = dark; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(dir * 2, ey + er + (boss ? 3 : 1), boss ? 5 : 4, 0.2, Math.PI - 0.2);
        ctx.stroke();
        if (boss) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.moveTo(-4 + dir * 2, ey + er + 6); ctx.lineTo(-2 + dir * 2, ey + er + 11); ctx.lineTo(0 + dir * 2, ey + er + 6); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(2 + dir * 2, ey + er + 6); ctx.lineTo(4 + dir * 2, ey + er + 11); ctx.lineTo(6 + dir * 2, ey + er + 6); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,120,150,.35)';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.ellipse(s * (ex + 6) + dir, ey + 6, 3.4, 2.2, 0, 0, 6.283); ctx.fill();
        });
        if (king) {
          const cs = boss ? 1.12 : 0.88;
          this.drawCrown(ctx, dir * 3, -hh - 5 * cs, cs);
        }
      } else if (type === 'wind') {
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#B9C8FF'); g.addColorStop(1, '#5F76DA');
        ctx.fillStyle = g; ctx.strokeStyle = '#2F3F92'; ctx.lineWidth = 2.8;
        rr(ctx, -hw, -hh + 4, w, h - 6, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.32)';
        rr(ctx, -hw + 5, -hh + 8, w - 10, h * 0.5, 8); ctx.fill();
        ctx.save();
        ctx.translate(0, -hh + 2);
        ctx.rotate(t * 3.2 + anim);
        ctx.strokeStyle = '#2F3F92'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.stroke();
        ctx.fillStyle = '#FFD166'; ctx.strokeStyle = '#B07E12'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-5.5, -11, 4.6, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(5.5, -11, 4.6, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#2F3F92'; ctx.lineWidth = 2;
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 2, -3, 5.4, 0, 6.283); ctx.fill(); ctx.stroke();
        });
        ctx.fillStyle = '#22233A';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 3.6, -3, 2.6, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#FFFFFF';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 3.6 - 0.9, -4, 1.0, 0, 6.283); ctx.fill();
        });
        ctx.strokeStyle = '#2F3F92'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(dir * 2, 6, 4, 0.2, Math.PI - 0.2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,120,150,.3)';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.ellipse(s * 13 + dir, 6, 3, 2, 0, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#3E4FA8';
        ctx.beginPath();
        ctx.ellipse(-7, hh - 2, 6, 3, 0, 0, 6.283);
        ctx.ellipse(7, hh - 2, 6, 3, 0, 0, 6.283);
        ctx.fill();
      } else { /* jumper — 용수철 몬스터 */
        const comp = Math.sin(t * 8 + anim) * 2;
        ctx.strokeStyle = '#8C99B8'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const yy = hh - 1 - i * 2.2 + comp * 0.3;
          const xx = (i % 2 === 0 ? -1 : 1) * 7;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#FFE082'); g.addColorStop(1, '#EE9B2E');
        ctx.fillStyle = g; ctx.strokeStyle = '#9A5A10'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.ellipse(0, -4 + comp, hw - 2, hh - 8, 0, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#3E9A48'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(0, -hh + 3 + comp); ctx.lineTo(0, -hh - 3 + comp); ctx.stroke();
        ctx.fillStyle = '#7ED473';
        ctx.beginPath(); ctx.ellipse(4.5, -hh - 3 + comp, 4.5, 2.6, -0.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#9A5A10'; ctx.lineWidth = 2;
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 2, -6 + comp, 5.4, 0, 6.283); ctx.fill(); ctx.stroke();
        });
        ctx.fillStyle = '#3A2A14';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 3.6, -6 + comp, 2.6, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#FFFFFF';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.arc(s * 7 + dir * 3.6 - 0.9, -7 + comp, 1.0, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#9A5A10';
        ctx.beginPath(); ctx.ellipse(dir * 2, 4 + comp, 2.8, 3.4, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,120,150,.4)';
        [-1, 1].forEach(s => {
          ctx.beginPath(); ctx.ellipse(s * 13 + dir, 2 + comp, 3, 2, 0, 0, 6.283); ctx.fill();
        });
      }
      ctx.restore();
    },

    drawCrown(ctx, cx, cy, s) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.fillStyle = '#FFD166'; ctx.strokeStyle = '#C79018'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 5);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-6, -2);
      ctx.lineTo(0, -11);
      ctx.lineTo(6, -2);
      ctx.lineTo(14, -8);
      ctx.lineTo(12, 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF8FAB';
      ctx.beginPath(); ctx.arc(0, 0.5, 2.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#8FD3FF';
      ctx.beginPath(); ctx.arc(-6.5, 1.2, 1.9, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#7FE3C0';
      ctx.beginPath(); ctx.arc(6.5, 1.2, 1.9, 0, 6.283); ctx.fill();
      ctx.restore();
    },

    /* ── 비눗방울 ── */
    drawBubble(ctx, b, t) {
      drawWrappedX(b.x, x => this.drawBubbleAt(ctx, b, x, t));
    },

    drawBubbleAt(ctx, b, x, t) {
      const R = BUB_R + Math.sin(t * 5 + b.sway) * 0.9;
      const trapped = !!b.trapped;
      ctx.save();
      ctx.translate(x, b.y);
      if (trapped) {
        ctx.shadowColor = 'rgba(255,110,165,' + (0.55 + 0.35 * Math.sin(t * 9 + b.sway)).toFixed(2) + ')';
        ctx.shadowBlur = 16;
      } else {
        ctx.shadowColor = 'rgba(143,211,255,.55)';
        ctx.shadowBlur = 8;
      }
      const g = ctx.createRadialGradient(-R * 0.32, -R * 0.36, R * 0.12, 0, 0, R);
      if (trapped) {
        g.addColorStop(0, 'rgba(255,255,255,.98)');
        g.addColorStop(0.55, 'rgba(255,214,232,.92)');
        g.addColorStop(1, 'rgba(255,143,188,.75)');
      } else {
        g.addColorStop(0, 'rgba(255,255,255,.95)');
        g.addColorStop(0.55, 'rgba(196,238,255,.62)');
        g.addColorStop(1, 'rgba(125,205,255,.5)');
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = trapped ? '#FF6BA6' : '#5FBBF2';
      ctx.lineWidth = trapped ? 2.8 : 2.4;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.stroke();

      if (trapped) {
        const m = b.trapped, mt = MTYPE[m.type] || MTYPE.slime;
        ctx.save();
        const sc = Math.min(0.7, (R * 1.5) / Math.max(m.w, m.h));
        ctx.scale(sc, sc);
        ctx.translate(0, 2);
        this.drawMonsterShape(ctx, { type: m.type, w: mt.w, h: mt.h, dir: 1, anim: m.anim || 0, onGround: true }, t);
        ctx.restore();
        const remain = Math.max(0, 1 - b.t / TRAP_TIME);
        ctx.strokeStyle = remain > 0.45 ? '#7FE3C0' : remain > 0.2 ? '#FFD166' : '#FF7A7A';
        ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, R + 5.5, -Math.PI / 2, -Math.PI / 2 + 6.283 * remain); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, R - 3.4, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(-R * 0.36, -R * 0.4, R * 0.14, 0, 6.283); ctx.fill();
      ctx.restore();
    },

    /* ── 과일 ── */
    drawFruit(ctx, f, t) {
      const fade = f.t > FRUIT_LIFE - 2.5 ? (0.4 + 0.6 * Math.abs(Math.sin(f.t * 9))) : 1;
      const bobY = f.rest ? Math.sin(t * 4 + f.x * 0.05) * 2 : 0;
      ctx.save();
      ctx.translate(f.x, f.y + bobY);
      ctx.globalAlpha = fade;
      /* 노란 빛망울 */
      const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      gl.addColorStop(0, 'rgba(255,236,150,.55)'); gl.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      this.drawFruitShape(ctx, f.type.id);
      ctx.restore();
    },

    drawFruitShape(ctx, id) {
      if (id === 'cherry') {
        ctx.strokeStyle = '#5FB850'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-3, -9, 3, -13);
        ctx.moveTo(6, 1); ctx.quadraticCurveTo(6, -7, 3, -13);
        ctx.stroke();
        ctx.fillStyle = '#74CE64';
        ctx.beginPath(); ctx.ellipse(8, -12, 5, 2.6, -0.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#FF5E78'; ctx.strokeStyle = '#B72445'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-6.5, 4, 7.5, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(6.5, 3.5, 7.5, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.arc(-9, 1.5, 1.8, 0, 6.283); ctx.arc(4, 1, 1.8, 0, 6.283); ctx.fill();
      } else if (id === 'straw') {
        ctx.fillStyle = '#FF4D6D'; ctx.strokeStyle = '#A61B3A'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 13);
        ctx.bezierCurveTo(-12, 5, -13, -4, -7, -8);
        ctx.bezierCurveTo(-3, -10, 0, -8, 0, -7);
        ctx.bezierCurveTo(0, -8, 3, -10, 7, -8);
        ctx.bezierCurveTo(13, -4, 12, 5, 0, 13);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFE08A';
        [[-5, 0], [3, -1], [-2, 5], [5, 4], [0, -4]].forEach(([sx, sy]) => {
          ctx.beginPath(); ctx.ellipse(sx, sy, 1.1, 1.7, 0, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = '#6BCB5B'; ctx.strokeStyle = '#3E8F35'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(-4, -9.5, 4.4, 2.2, 0.5, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(4, -9.5, 4.4, 2.2, -0.5, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -11.5, 2.6, 3.4, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      } else if (id === 'banana') {
        ctx.fillStyle = '#FFD84D'; ctx.strokeStyle = '#C99A1E'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-11, -6);
        ctx.bezierCurveTo(-6, -13, 6, -13, 12, -5);
        ctx.bezierCurveTo(5, -7, -3, -3, -6, 6);
        ctx.bezierCurveTo(-10, 3, -12, -2, -11, -6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#8C6A1C'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-6.5, 6.5); ctx.lineTo(-5.5, 8.5); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath(); ctx.ellipse(-4, -7.5, 4, 1.5, 0.5, 0, 6.283); ctx.fill();
      } else if (id === 'grape') {
        ctx.strokeStyle = '#5FB850'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(1, -14); ctx.stroke();
        ctx.fillStyle = '#74CE64';
        ctx.beginPath(); ctx.ellipse(6, -13, 4.5, 2.4, -0.4, 0, 6.283); ctx.fill();
        const pos = [[0, -5], [-5.2, -3.5], [5.2, -3.5], [-2.6, 1.5], [2.6, 1.5], [-6.4, 4.5], [6.4, 4.5], [0, 6]];
        pos.forEach(([gx, gy], i) => {
          ctx.fillStyle = i % 2 ? '#A679E8' : '#9665E0';
          ctx.strokeStyle = '#5E38A8'; ctx.lineWidth = 1.7;
          ctx.beginPath(); ctx.arc(gx, gy, 4.3, 0, 6.283); ctx.fill(); ctx.stroke();
        });
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath(); ctx.arc(-1.2, -6.2, 1.2, 0, 6.283); ctx.arc(3.8, 0.3, 1.2, 0, 6.283); ctx.fill();
      } else { /* melon */
        ctx.fillStyle = '#4FBF5C'; ctx.strokeStyle = '#2B7D3C'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 3, 12.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FF6B7A';
        ctx.beginPath(); ctx.arc(0, 3, 9.4, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3A2A3A';
        [[-4.5, -1], [0.5, -3], [4.6, -0.5], [-1.5, 1.5]].forEach(([sx, sy]) => {
          ctx.beginPath(); ctx.ellipse(sx, sy - 2, 1.2, 1.8, 0, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.beginPath(); ctx.ellipse(-5, -2, 3, 1.2, -0.4, 0, 6.283); ctx.fill();
      }
    },

    /* ── 효과(파티클 · 고리 · 점수 팝업) ── */
    drawFx(ctx, st) {
      for (const rg of st.rings) {
        const u = rg.t / rg.dur;
        ctx.strokeStyle = rg.color;
        ctx.globalAlpha = Math.max(0, 1 - u);
        ctx.lineWidth = 5 * (1 - u) + 1.5;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.max * (0.3 + 0.7 * u), 0, 6.283); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const pt of st.particles) {
        const a = Math.max(0, pt.life / pt.max);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        if (pt.star) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.life * 6);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rr2 = i % 2 === 0 ? pt.r * 1.6 : pt.r * 0.7;
            const an = (Math.PI / 4) * i;
            if (i === 0) ctx.moveTo(Math.cos(an) * rr2, Math.sin(an) * rr2);
            else ctx.lineTo(Math.cos(an) * rr2, Math.sin(an) * rr2);
          }
          ctx.closePath(); ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const pp of st.popups) {
        const u = pp.t / pp.dur;
        const scale = u < 0.16 ? 0.7 + (u / 0.16) * 0.42 : 1.12 - Math.min(0.12, (u - 0.16) * 0.6);
        const a = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(pp.x, pp.y);
        ctx.scale(scale, scale);
        ctx.font = '900 ' + pp.size + 'px ' + FONT;
        ctx.lineWidth = Math.max(4, pp.size * 0.22);
        ctx.strokeStyle = 'rgba(255,255,255,.96)';
        ctx.lineJoin = 'round';
        ctx.strokeText(pp.text, 0, 0);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },

    /* 테스트용 상태 */
    state() {
      const st = this.st || {};
      const b = st.bubbles || [];
      return {
        stage: st.stageNo, score: st.score, lives: st.lives, combo: st.combo,
        playing: !!st.playing, paused: !!st.paused, over: !!st.over, cleared: !!st.cleared,
        monsters: (st.monsters || []).length,
        trapped: b.filter(x => x.trapped && !x.dead).length,
        bubbles: b.filter(x => !x.dead).length,
        fruits: (st.fruits || []).length,
        pops: st.pops || 0, fruitsEaten: st.fruitsEaten || 0,
        px: Math.round(st.p ? st.p.x : 0), py: Math.round(st.p ? st.p.y : 0),
        dir: st.p ? st.p.dir : 1, onGround: !!(st.p && st.p.onGround),
        invuln: st.p ? +st.p.invuln.toFixed(2) : 0,
        stageClears: st.stageClears || 0
      };
    }
  };
})();
