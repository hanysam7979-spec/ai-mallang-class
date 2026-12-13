/* ══════════════════════════════════════════════════════════════
   playground/game-tetris.js — 🧱 테트리스
   · canvas 로 그리는 10×20 판 · 표준 7종 블록(I O T S Z J L)
   · 다음 블록 미리보기 · 고스트 블록(떨어질 자리 그림자)
   · 단계제: 한 단계 = 10줄. 10줄을 채우면 게임을 멈추고
     춤추는 블록 친구 + 축하 멜로디가 나오는 클리어 화면을 띄웁니다.
     [▶ 다음 단계 시작] 을 누르면 판을 비우고 한 단계 빠르게 이어집니다.
   · 키보드 : ← → 이동 · ↑ 회전 · ↓ 소프트 드롭 · Space 하드 드롭 · P 일시정지
     (클리어 화면에서는 Enter·Space 로 다음 단계)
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

  /* ── 단계 규칙 ────────────────────────────────────────────
     한 단계 = 10줄. 줄을 10줄 채우면 그 자리에서 멈추고 클리어 축하,
     [다음 단계 시작]을 누르면 판을 비우고 조금 더 빠르게 이어집니다. */
  const STAGE_LINES = 10;
  const BONUS_PER_LEVEL = 100;
  const dropFor = lv => Math.max(120, 800 - (lv - 1) * 70);

  function rotCW(m) {
    const n = m.length;
    const out = [];
    for (let y = 0; y < n; y++) {
      out.push([]);
      for (let x = 0; x < n; x++) out[y].push(m[n - 1 - x][y]);
    }
    return out;
  }

  /* ══════════════════════════════════════════════════════════
     클리어 축하 멜로디 — Web Audio 로 만드는 오락실풍 칩튠 (132 BPM)
     · PG.sfx 가 켜져 있을 때만 울리고, 끄면 바로 멈춥니다.
     · 멜로디(스퀘어) + 베이스(트라이앵글) + 킥 · 클랩 · 하이햇
     ══════════════════════════════════════════════════════════ */
  const NF = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50
  };
  const MELODY = [
    'C5', 'E5', 'G5', 'C6', 'B5', 'G5', 'E5', 'G5',
    'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'A5', 'C6',
    'F5', 'A5', 'C6', 'A5', 'G5', 'E5', 'D5', 'E5',
    'C5', 'E5', 'G5', 'E5', 'C5', 'D5', 'E5', 'G5'
  ];
  const BASS = ['C3', 'C3', 'F3', 'G3'];

  const MUSIC = {
    step: 60 / 132 / 2,            /* 8분음표 길이 */
    playing: false, ctx: null, master: null, nodes: [], timer: 0, noise: null,

    start() {
      if (!PG.sfx.on) return;
      const ctx = PG.sfx.ensure();
      if (!ctx) return;
      try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
      this.stop();
      this.ctx = ctx;
      try {
        this.master = ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(ctx.destination);
      } catch (e) { this.master = null; return; }
      this.playing = true;
      const t0 = ctx.currentTime + 0.06;
      this.fanfare(t0);            /* 짧은 팡파레 */
      this.loop(t0 + 0.62);        /* 이어서 반복되는 댄스 멜로디 */
    },

    stop() {
      const ctx = this.ctx;
      clearTimeout(this.timer); this.timer = 0;
      this.playing = false;
      const nodes = this.nodes; this.nodes = [];
      const master = this.master; this.master = null;
      try {
        if (ctx && master) {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(0.0001, now + 0.09);
        }
      } catch (e) {}
      setTimeout(() => {
        for (let i = 0; i < nodes.length; i++) {
          try { nodes[i].stop(); } catch (e) {}
          try { nodes[i].disconnect(); } catch (e) {}
        }
        try { if (master) master.disconnect(); } catch (e) {}
      }, 140);
    },

    voice(at, dur, freq, type, vol) {
      const ctx = this.ctx;
      if (!ctx || !this.playing) return;
      try {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, at);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g);
        g.connect(this.master || ctx.destination);
        o.start(at); o.stop(at + dur + 0.02);
        this.nodes.push(o);
      } catch (e) {}
    },

    kick(at) {
      const ctx = this.ctx;
      if (!ctx || !this.playing) return;
      try {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(155, at);
        o.frequency.exponentialRampToValueAtTime(48, at + 0.13);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.22, at + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        o.connect(g);
        g.connect(this.master || ctx.destination);
        o.start(at); o.stop(at + 0.18);
        this.nodes.push(o);
      } catch (e) {}
    },

    noiseBuf() {
      const ctx = this.ctx;
      if (!ctx) return null;
      if (this.noise) return this.noise;
      try {
        const n = Math.floor(ctx.sampleRate * 0.2);
        const b = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      } catch (e) { this.noise = null; }
      return this.noise;
    },

    hit(at, freq, dur, vol) {
      const ctx = this.ctx;
      if (!ctx || !this.playing) return;
      const buf = this.noiseBuf();
      if (!buf) return;
      try {
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        src.connect(f); f.connect(g);
        g.connect(this.master || ctx.destination);
        src.start(at); src.stop(at + dur + 0.02);
        this.nodes.push(src);
      } catch (e) {}
    },

    clap(at) { this.hit(at, 1650, 0.12, 0.055); },
    hat(at) { this.hit(at, 7200, 0.045, 0.02); },

    fanfare(at) {
      [[0, 'C5'], [0.11, 'E5'], [0.22, 'G5'], [0.33, 'C6']].forEach(function (p) {
        MUSIC.voice(at + p[0], 0.2, NF[p[1]], 'square', 0.085);
        MUSIC.voice(at + p[0], 0.2, NF[p[1]] / 2, 'triangle', 0.06);
      });
      this.voice(at + 0.46, 0.3, NF.G5, 'triangle', 0.06);
      this.kick(at); this.kick(at + 0.33); this.kick(at + 0.46);
    },

    loop(at) {
      if (!this.playing) return;
      if (!PG.sfx.on) { this.stop(); return; }
      const S = this.step;
      /* 멜로디 */
      for (let i = 0; i < MELODY.length; i++) {
        const n = MELODY[i];
        this.voice(at + i * S, S * 0.86, NF[n], 'square', 0.072);
        if (i % 4 === 0) this.voice(at + i * S, S * 1.7, NF[n] / 2, 'triangle', 0.05);
      }
      /* 베이스 · 드럼 */
      for (let bar = 0; bar < 4; bar++) {
        const root = NF[BASS[bar]];
        for (let k = 0; k < 4; k++) {
          const s = bar * 8 + k * 2;
          this.voice(at + s * S, S * 0.9, k % 2 ? root * 2 : root, 'triangle', 0.08);
        }
        for (let s = 0; s < 8; s += 4) this.kick(at + (bar * 8 + s) * S);
        this.clap(at + (bar * 8 + 2) * S);
        this.clap(at + (bar * 8 + 6) * S);
        for (let s = 1; s < 8; s += 2) this.hat(at + (bar * 8 + s) * S);
      }
      if (this.nodes.length > 320) this.nodes = this.nodes.slice(-140);
      const dur = MELODY.length * S;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { if (this.playing) this.loop(at + dur); }, (dur - 0.25) * 1000);
    }
  };

  /* ══════════════════════════════════════════════════════════
     클리어 무대 — 귀여운 블록 친구가 박자에 맞춰 춤춥니다
     · 디자인 좌표 900×820 을 캔버스 크기에 맞춰 확대/축소
     · 색종이 · 음표 · 반짝이 · 햇살 · 박자 링이 함께 움직여요
     ══════════════════════════════════════════════════════════ */
  function ttr(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  let _seed = 20261213;
  function srand() {
    _seed = (_seed * 1664525 + 1013904223) % 4294967296;
    return _seed / 4294967296;
  }
  const CONF_C = ['#FFB3C7', '#C9B8FF', '#8FE3B8', '#FFD166', '#9BD8FF', '#FF9EB5', '#B7A4FF', '#9FE8D0'];
  const CONFETTI = [], NOTES = [], SPARKS = [];
  for (let i = 0; i < 46; i++) {
    CONFETTI.push({
      x: srand(), ph: srand(), v: 0.17 + srand() * 0.2, wf: 1.3 + srand() * 2.2,
      rot: (srand() - 0.5) * 7, w: 11 + srand() * 12, h: 7 + srand() * 8,
      c: CONF_C[i % CONF_C.length], round: srand() < 0.35
    });
  }
  for (let i = 0; i < 7; i++) {
    NOTES.push({
      x: 0.12 + srand() * 0.76, ph: srand(), v: 0.16 + srand() * 0.14,
      ch: ['♪', '♫', '♩', '♬'][i % 4],
      c: ['#9C83F0', '#E086A6', '#4FA8D8', '#3FAE8C'][i % 4],
      s: 42 + srand() * 26
    });
  }
  for (let i = 0; i < 9; i++) {
    SPARKS.push({ x: 0.1 + srand() * 0.8, y: 0.14 + srand() * 0.62, ph: srand(), s: 9 + srand() * 11 });
  }

  function ttStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rr = i % 2 ? r * 0.34 : r;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  function ttArm(ctx, x, y, ang) {
    const len = 132, hx = x + Math.cos(ang) * len, hy = y + Math.sin(ang) * len;
    ctx.save();
    ctx.strokeStyle = '#B49CF2';
    ctx.lineWidth = 40;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#E7DCFF';
    ctx.beginPath(); ctx.arc(hx, hy, 27, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function ttLeg(ctx, x, y0, lift, feet) {
    const y1 = feet - lift - 26;
    ctx.save();
    ctx.strokeStyle = '#9C86E0';
    ctx.lineWidth = 58;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + lift * 0.22, y1); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(120,95,180,.25)';
    ctx.lineWidth = 4;
    ttr(ctx, x + lift * 0.22 - 44, y1 - 8, 88, 40, 20);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function ttEye(ctx, x, y, blink) {
    ctx.save();
    if (blink) {
      ctx.strokeStyle = '#5A4779';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 17, y); ctx.quadraticCurveTo(x, y + 7, x + 17, y); ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(x, y, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4A3A6B';
      ctx.beginPath(); ctx.ellipse(x + 3, y + 3, 15, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(x - 2, y - 6, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function ttBuddy(ctx, t, ph) {
    const FEET = 700;
    const hop = Math.abs(Math.sin(Math.PI * ph)) * 52;
    const pop = 1 + Math.cos(Math.PI * ph * 2) * 0.045;
    const tilt = Math.sin(Math.PI * ph) * 0.07;
    const bodyW = 290 / pop, bodyH = 252 * pop;
    const hipY = FEET - 92 - hop;
    const bodyCy = hipY - bodyH / 2 + 10;

    /* 그림자 */
    ctx.save();
    ctx.globalAlpha = Math.max(0.12, 0.55 - hop / 150);
    ctx.fillStyle = 'rgba(150,120,180,.32)';
    ctx.beginPath();
    ctx.ellipse(450, FEET + 18, 162 - hop * 0.8, 24 - hop * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* 다리 — 좌우 번갈아 발을 듭니다 */
    const liftL = Math.max(0, Math.sin(Math.PI * ph)) * 44;
    const liftR = Math.max(0, -Math.sin(Math.PI * ph)) * 44;
    ttLeg(ctx, 450 - 66, hipY, liftL, FEET);
    ttLeg(ctx, 450 + 66, hipY, liftR, FEET);

    /* 팔 — 박자에 맞춰 흔들흔들 */
    const swing = Math.sin(Math.PI * ph);
    ttArm(ctx, 450 - bodyW / 2 + 10, bodyCy - 6, Math.PI + 0.5 + swing * 0.6);
    ttArm(ctx, 450 + bodyW / 2 - 10, bodyCy - 6, -0.5 - swing * 0.6);

    /* 몸통 */
    ctx.save();
    ctx.translate(450, bodyCy);
    ctx.rotate(tilt);
    const bgr = ctx.createLinearGradient(-bodyW / 2, -bodyH / 2, bodyW / 2, bodyH / 2);
    bgr.addColorStop(0, '#F4EEFF');
    bgr.addColorStop(0.45, '#C9B8FF');
    bgr.addColorStop(1, '#9FD4FF');
    ctx.fillStyle = bgr;
    ctx.shadowColor = 'rgba(120,95,180,.28)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ttr(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, Math.min(96, bodyH * 0.34));
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(110,80,170,.22)';
    ctx.lineWidth = 4;
    ttr(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, Math.min(96, bodyH * 0.34));
    ctx.stroke();
    /* 위쪽 광택 */
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-bodyW * 0.16, -bodyH * 0.3, bodyW * 0.3, bodyH * 0.12, -0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* 얼굴 */
    const blink = ((t + 1.2) % 3.4) < 0.11;
    const look = Math.sin(t * 1.6) * 6;
    ttEye(ctx, -58 + look, -30, blink);
    ttEye(ctx, 58 + look, -30, blink);
    ctx.fillStyle = 'rgba(255,140,175,.42)';
    ctx.beginPath(); ctx.ellipse(-106, 16, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(106, 16, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
    const open = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * ph));
    ctx.fillStyle = '#8E3B62';
    ctx.beginPath(); ctx.ellipse(0, 52, 30, 8 + 16 * open, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FF7D9E';
    ctx.beginPath(); ctx.ellipse(0, 56 + 8 * open, 18, 4 + 7 * open, 0, 0, Math.PI * 2); ctx.fill();

    /* 파티 모자 */
    ctx.save();
    ctx.translate(0, -bodyH / 2 + 8);
    ctx.rotate(tilt * 1.6 + Math.sin(t * 3.2) * 0.05);
    const hatW = 112, hatH = 112;
    const hg = ctx.createLinearGradient(0, -hatH, 0, 0);
    hg.addColorStop(0, '#FFC0D5');
    hg.addColorStop(1, '#FF7BA8');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-hatW / 2, 0); ctx.lineTo(hatW / 2, 0); ctx.lineTo(0, -hatH);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-hatW / 2, 0); ctx.lineTo(hatW / 2, 0); ctx.lineTo(0, -hatH);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 10;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 30 - 40, 10); ctx.lineTo(i * 30 + 26, -hatH); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#FFE9F1';
    ttr(ctx, -hatW / 2 - 6, -8, hatW + 12, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#FFE08A';
    ctx.beginPath(); ctx.arc(0, -hatH - 8, 17 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.restore();   /* 몸통 */
  }

  function drawDance(ctx, W, H, t) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bg.addColorStop(0, '#FFF4FA');
    bg.addColorStop(0.48, '#FFFAF1');
    bg.addColorStop(1, '#ECF6FF');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* 캐릭터가 있는 부분(디자인 좌표 y 220~760)이 화면 높이를 꽉 채우도록 */
    const S = Math.max(0.14, Math.min(W / 900, H / 560));
    ctx.save();
    ctx.translate((W - 900 * S) / 2, (H - 560 * S) / 2 - 220 * S);
    ctx.scale(S, S);

    const ph = (t * 2.1) % 1;        /* 126 BPM */

    /* 바닥 무대 */
    const fl = ctx.createRadialGradient(450, 690, 30, 450, 690, 470);
    fl.addColorStop(0, 'rgba(255,214,236,.92)');
    fl.addColorStop(0.5, 'rgba(226,219,255,.5)');
    fl.addColorStop(1, 'rgba(226,219,255,0)');
    ctx.fillStyle = fl;
    ctx.beginPath(); ctx.ellipse(450, 690, 470, 160, 0, 0, Math.PI * 2); ctx.fill();

    /* 돌아가는 햇살 */
    ctx.save();
    ctx.translate(450, 500);
    ctx.rotate(t * 0.12);
    for (let i = 0; i < 14; i += 2) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 700, i * Math.PI / 7, (i + 1) * Math.PI / 7);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,232,160,.17)';
      ctx.fill();
    }
    ctx.restore();

    /* 박자 링 */
    const rings = [0, 0.5];
    for (let r = 0; r < rings.length; r++) {
      const p = (ph + rings[r]) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.3;
      ctx.strokeStyle = '#FFB9D4';
      ctx.lineWidth = 10 * (1 - p) + 2;
      ctx.beginPath();
      ctx.ellipse(450, 640, 170 + p * 240, 60 + p * 90, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /* 색종이 */
    for (let i = 0; i < CONFETTI.length; i++) {
      const p = CONFETTI[i];
      const life = (t * p.v + p.ph) % 1;
      const x = p.x * 900 + Math.sin(t * p.wf + p.ph * 6.28) * 36;
      const y = -40 + life * 960;
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.sin(Math.PI * life) * 1.6);
      ctx.translate(x, y);
      ctx.rotate(t * p.rot + p.ph * 6.28);
      ctx.fillStyle = p.c;
      if (p.round) {
        ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ttr(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 3);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    /* 음표 */
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < NOTES.length; i++) {
      const n = NOTES[i];
      const life = (t * n.v + n.ph) % 1;
      const y = 720 - life * 640;
      const x = n.x * 900 + Math.sin(t * 1.6 + n.ph * 6.28) * 30;
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * life) * 0.95;
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 2 + i) * 0.22);
      ctx.fillStyle = n.c;
      ctx.font = '800 ' + n.s.toFixed(0) + 'px "Galmuri11","Noto Sans KR",sans-serif';
      ctx.fillText(n.ch, 0, 0);
      ctx.restore();
    }

    /* 반짝이 */
    for (let i = 0; i < SPARKS.length; i++) {
      const s = SPARKS[i];
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + s.ph * 6.28));
      ctx.translate(s.x * 900, s.y * 760);
      ctx.rotate(t * 0.7 + s.ph * 3);
      ctx.fillStyle = '#FFE08A';
      ttStar(ctx, s.s);
      ctx.restore();
    }

    ttBuddy(ctx, t, ph);
    ctx.restore();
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
        score: 0, lines: 0, level: 1, stageLines: 0,
        acc: 0, drop: 800, flash: 0, started: false,
        clear: false, bonus: 0
      };
      this.music = MUSIC;   /* 테스트·확인용 */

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
          <p class="tt-tip">가로줄을 <b>꽉 채우면</b> 그 줄이 사라져요.<br>한 번에 <b>4줄</b>을 지우면 보너스!<br>1단계에선 떨어질 자리를 <b>점선</b>으로 보여 줘요.</p>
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

        <!-- 단계 클리어 축하 — 판과 사이드 패널 위를 덮는 무대 -->
        <div class="tt-clear" id="tt-clear" hidden role="dialog" aria-label="단계 클리어">
          <div class="tt-clear-scene">
            <canvas class="tt-dance" id="tt-dance"></canvas>
          </div>
          <div class="tt-clear-card">
            <span class="tt-cl-badge">🎉 <b id="tt-cl-level">1</b>단계 클리어!</span>
            <span class="tt-cl-bonus">보너스 <b id="tt-cl-bonus">+100</b>점</span>
            <div class="tt-cl-stats">
              <span><i>점수</i><b id="tt-cl-score">0</b></span>
              <span><i>지운 줄</i><b id="tt-cl-lines">0</b></span>
              <span><i>다음 단계</i><b id="tt-cl-next">2</b></span>
            </div>
            <div class="tt-cl-actions">
              <button class="btn btn-mint tt-next-btn" id="tt-next" type="button">▶ 2단계 시작</button>
            </div>
            <button class="tt-cl-music" id="tt-music" type="button" aria-pressed="false">🔊 음악 켜기</button>
            <p class="tt-cl-hint"><b>Enter</b> 또는 <b>Space</b> 를 눌러도 시작해요</p>
          </div>
        </div>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#tt-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.nextCanvas = PG.$('#tt-nextcanvas', root);
      this.nctx = this.nextCanvas.getContext('2d');
      this.stage = PG.$('#tt-stage', root);
      this.ovl = PG.$('#tt-ovl', root);
      this.clearEl = PG.$('#tt-clear', root);
      this.dcanvas = PG.$('#tt-dance', root);
      this.dctx = this.dcanvas ? this.dcanvas.getContext('2d') : null;

      /* 클리어 화면 버튼 */
      const nextBtn = PG.$('#tt-next', root);
      if (nextBtn) nextBtn.addEventListener('click', () => this.nextStage());
      const musicBtn = PG.$('#tt-music', root);
      if (musicBtn) musicBtn.addEventListener('click', () => {
        const next = !PG.sfx.on;
        PG.sfx.setOn(next);
        if (next) { MUSIC.start(); PG.sfx.pop(); } else MUSIC.stop();
        this.paintMusic();
      });
      /* 위쪽 🔊 버튼을 눌러도 클리어 화면 음악이 함께 따라갑니다 */
      this._onTopSound = () => {
        if (!this.st || !this.st.clear) return;
        if (PG.sfx.on) MUSIC.start(); else MUSIC.stop();
        this.paintMusic();
      };
      const topSound = document.getElementById('t-sound');
      if (topSound) topSound.addEventListener('click', this._onTopSound);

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
        /* 클리어 화면에서는 Enter·Space 로 다음 단계 */
        if (this.st.clear) {
          if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
            e.preventDefault();
            if (!e.repeat) this.nextStage();
          }
          return;
        }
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
      this._dance = t => this.danceFrame(t);
      this.paintBest();
      this.showStart();
    },

    unmount() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      MUSIC.stop();
      this.stopDance();
      if (this._resize) window.removeEventListener('resize', this._resize);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      window.removeEventListener('keydown', this._key);
      if (this._onTopSound) {
        const ts = document.getElementById('t-sound');
        if (ts) ts.removeEventListener('click', this._onTopSound);
        this._onTopSound = null;
      }
      if (this.st) this.st.playing = false;
      this.clearEl = null; this.dcanvas = null; this.dctx = null;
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
      if (this.st && this.st.clear) this.sizeDance();
    },

    /* ── 시작 · 결과 ─────────────────────────────────────── */
    showStart() {
      const st = this.st;
      st.playing = false;
      st.paused = false;
      MUSIC.stop();
      this.stopDance();
      if (this.clearEl) this.clearEl.hidden = true;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🧱</span>
        <h3>테트리스 <em class="tt-lv-pill">1단계</em></h3>
        <p>떨어지는 블록을 쌓아 <b>가로줄을 꽉 채워</b> 지우세요.<br>
          <b>10줄</b>을 지우면 1단계 클리어! 블록 친구가 춤추며 축하해요 🎉</p>
        <div class="oc-keys">
          · <b>←</b> <b>→</b> 이동 &nbsp;· <b>↑</b> 회전<br>
          · <b>↓</b> 한 칸 내리기 &nbsp;· <b>Space</b> 바닥까지<br>
          · <b>P</b> 일시정지 &nbsp;· 화면의 버튼으로도 조작할 수 있어요
        </div>
        <div class="ovl-actions"><button class="btn btn-mint" id="tt-start">▶ 1단계 시작</button></div>
      </div>`;
      PG.$('#tt-start', this.ovl).addEventListener('click', () => this.start());
      this.draw();
    },

    start() {
      const st = this.st;
      MUSIC.stop();
      this.stopDance();
      if (this.clearEl) this.clearEl.hidden = true;
      st.board = [];
      for (let y = 0; y < ROWS; y++) st.board.push(new Array(COLS).fill(''));
      st.score = 0; st.lines = 0; st.level = 1; st.stageLines = 0; st.bonus = 0;
      st.clear = false;
      st.acc = 0; st.drop = dropFor(1); st.flash = 0;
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
      if (st.clear || st.over) return;   /* 단계 클리어면 다음 블록을 꺼내지 않아요 */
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
      st.stageLines += cleared;
      if (cleared === 4) PG.toast('🎉 4줄 한 번에! +' + pts + '점');
      else PG.sfx.correct();
      st.flash = 0.22;
      this.paintChips();
      /* 한 단계(10줄)를 채우면 자동으로 넘어가지 않고 그 자리에서 축하! */
      if (st.stageLines >= STAGE_LINES) this.stageClear();
    },

    /* ── 단계 클리어 · 다음 단계 ──────────────────────────── */
    stageClear() {
      const st = this.st;
      if (!st || st.clear) return;
      st.clear = true;
      st.playing = false;
      st.paused = false;
      st.piece = null;
      st.acc = 0;
      const bonus = st.level * BONUS_PER_LEVEL;
      st.bonus = bonus;
      st.score += bonus;
      const el = this.clearEl;
      if (el) {
        el.hidden = false;
        const set = (id, v) => { const n = PG.$('#' + id, el); if (n) n.textContent = v; };
        set('tt-cl-level', st.level);
        set('tt-cl-bonus', '+' + bonus.toLocaleString());
        set('tt-cl-score', Math.round(st.score).toLocaleString());
        set('tt-cl-lines', st.lines);
        set('tt-cl-next', st.level + 1);
        const btn = PG.$('#tt-next', el);
        if (btn) btn.textContent = '▶ ' + (st.level + 1) + '단계 시작';
      }
      this.ovl.hidden = true;
      this.paintChips();
      this.paintMusic();
      this.draw();
      this.startDance();
      if (PG.sfx.on) MUSIC.start(); else MUSIC.stop();
    },

    nextStage() {
      const st = this.st;
      if (!st || !st.clear) return;
      MUSIC.stop();
      this.stopDance();
      if (this.clearEl) this.clearEl.hidden = true;
      st.clear = false;
      st.level += 1;
      st.stageLines = Math.max(0, st.stageLines - STAGE_LINES);
      st.drop = dropFor(st.level);
      st.board = [];
      for (let y = 0; y < ROWS; y++) st.board.push(new Array(COLS).fill(''));
      st.piece = null;
      st.acc = 0; st.flash = 0;
      st.over = false; st.paused = false; st.playing = true;
      this.ovl.hidden = true;
      this.paintChips();
      this.spawn();
      this.draw();
      PG.sfx.pop();
      PG.toast('⚡ ' + st.level + '단계 시작! 더 빨라져요');
    },

    paintMusic() {
      const b = this.clearEl && PG.$('#tt-music', this.clearEl);
      if (!b) return;
      const on = !!PG.sfx.on;
      b.textContent = on ? '🔇 음악 끄기' : '🔊 음악 켜기';
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    },

    /* ── 클리어 무대 : 춤추는 블록 친구 애니메이션 ──────────── */
    sizeDance() {
      const c = this.dcanvas;
      if (!c || !this.dctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = c.getBoundingClientRect();
      this.dW = Math.max(80, Math.round(r.width || c.clientWidth || 320));
      this.dH = Math.max(80, Math.round(r.height || c.clientHeight || 320));
      const px = Math.round(this.dW * dpr), py = Math.round(this.dH * dpr);
      if (c.width !== px || c.height !== py) { c.width = px; c.height = py; }
      this.dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    startDance() {
      if (!this.dctx) return;
      this.dT0 = 0;
      this.sizeDance();
      cancelAnimationFrame(this.draf);
      this.draf = requestAnimationFrame(this._dance);
    },

    stopDance() {
      if (this.draf) cancelAnimationFrame(this.draf);
      this.draf = 0;
    },

    danceFrame(now) {
      this.draf = 0;
      const st = this.st;
      if (!st || !st.clear || !this.dctx) return;
      this.draf = requestAnimationFrame(this._dance);
      if (!this.dT0) this.dT0 = now;
      const t = (now - this.dT0) / 1000;
      if (!this.dW) this.sizeDance();
      drawDance(this.dctx, this.dW, this.dH, t);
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
      const shown = st.clear ? STAGE_LINES : PG.clamp(st.stageLines, 0, STAGE_LINES);
      if (gauge) gauge.style.width = (shown / STAGE_LINES * 100) + '%';
      const note = document.getElementById('tt-gauge-note');
      if (note) note.textContent = st.clear
        ? st.level + '단계 클리어! 🎉'
        : '다음 단계까지 ' + (STAGE_LINES - shown) + '줄';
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

      /* 고스트 블록(점선 가이드) + 현재 블록 — 가이드는 1단계에서만 */
      const p = st.piece;
      if (p) {
        if (st.level === 1) {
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
        }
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
        stageLines: st.stageLines || 0, clear: !!st.clear, bonus: st.bonus || 0,
        drop: st.drop, next: st.next,
        piece: p ? { type: p.type, x: p.x, y: p.y } : null,
        rows: (st.board || []).map(row => row.map(c => (c ? 1 : 0)).join('')),
        filled: (st.board || []).reduce((a, row) => a + row.filter(Boolean).length, 0),
        cell: +(this.cell || 0).toFixed(2),
        ghost: !!(p && st.level === 1)
      };
    }
  };
})();
