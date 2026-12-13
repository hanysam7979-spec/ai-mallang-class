/* ══════════════════════════════════════════════════════════════
   playground/game-fruit.js — 🍉 과일 합치기
   · HTML5 canvas 2D 로 만든 작은 원형 물리 엔진 (외부 라이브러리 없음)
     - 중력, 벽/바닥 반사, 마찰, 원-원 충돌 밀어내기
     - 같은 단계 과일이 부딪히면 다음 단계 과일 하나로 합쳐져요
   · 체리 → 딸기 → 포도 → 귤 → 사과 → 배 → 복숭아 → 파인애플 → 멜론 → 수박 (10단계)
   · 마우스를 움직여 떨어뜨릴 자리를 조준하고, 클릭(터치)하면 낙하!
   · 위쪽 마감선을 넘긴 과일이 2.5초 버티면 게임 끝 → 최고 기록
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  /* ── 과일 10단계 (r 은 기준 화면 620×760 기준 반지름) ────── */
  const TIERS = [
    { n: 1, name: '체리', ico: '🍒', r: 16, c: '#D8435F', c2: '#F7879C', score: 1 },
    { n: 2, name: '딸기', ico: '🍓', r: 21, c: '#DE3F44', c2: '#FF8A85', score: 3 },
    { n: 3, name: '포도', ico: '🍇', r: 27, c: '#8352C4', c2: '#B78DE8', score: 6 },
    { n: 4, name: '귤', ico: '🍊', r: 34, c: '#E9801C', c2: '#FFB65E', score: 10 },
    { n: 5, name: '사과', ico: '🍎', r: 42, c: '#D2352F', c2: '#FF7568', score: 15 },
    { n: 6, name: '배', ico: '🍐', r: 51, c: '#9FB82A', c2: '#D6E86C', score: 21 },
    { n: 7, name: '복숭아', ico: '🍑', r: 61, c: '#EE6A86', c2: '#FFABC0', score: 28 },
    { n: 8, name: '파인애플', ico: '🍍', r: 72, c: '#CE9412', c2: '#FFD75C', score: 36 },
    { n: 9, name: '멜론', ico: '🍈', r: 84, c: '#6DB548', c2: '#B4E488', score: 45 },
    { n: 10, name: '수박', ico: '🍉', r: 97, c: '#2A7F44', c2: '#6EC97B', score: 55 }
  ];
  const DESIGN_W = 620, DESIGN_H = 760;
  const SPAWN_TIER_COUNT = 4;     /* 처음 나오는 과일: 체리~귤 */
  const GRAV = 2100;              /* 기준 좌표계 중력 */
  const DROP_COOL = 0.24;         /* 연속 낙하 최소 간격(초) */
  const OVER_LIMIT = 2500;        /* 마감선 위에서 버티는 시간(ms) */

  /* ══════════════════════════════════════════════════════════
     과일 그림 — 게임 캔버스와 옆 미리보기가 똑같은 벡터 그림을 씁니다.
     (이모지 글자는 PC·브라우저마다 모양이 달라지거나 캔버스에서
      아예 그려지지 않아 동그라미만 보이는 일이 있어 직접 그립니다.)
     각 함수는 반지름 1 인 단위 좌표계에서 그려요.
     ══════════════════════════════════════════════════════════ */
  const LEAF = '#63B24B', LEAF_L = '#A6DE7C', LEAF_D = '#3F8B39', STEM = '#8A5A3B';

  function shine(ctx, x, y, rx, ry, rot, a) {
    ctx.save();
    ctx.globalAlpha = a == null ? 0.5 : a;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  }

  function leafShape(ctx, x, y, w, h, rot, c, c2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w * 0.55, -h, w, 0);
    ctx.quadraticCurveTo(w * 0.5, h, 0, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, w, h);
    g.addColorStop(0, c2 || c);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(35,75,28,.28)';
    ctx.lineWidth = 0.028;
    ctx.stroke();
    ctx.restore();
  }

  function stemLine(ctx, x1, y1, x2, y2, w) {
    ctx.save();
    ctx.strokeStyle = STEM;
    ctx.lineCap = 'round';
    ctx.lineWidth = w || 0.07;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function ballGrad(ctx, cx, cy, r, cLight, cMid, cDark) {
    const g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.40, r * 0.10, cx, cy, r * 1.08);
    g.addColorStop(0, cLight);
    g.addColorStop(0.58, cMid);
    g.addColorStop(1, cDark);
    return g;
  }

  function circle(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  const ART = {};

  /* 1 · 체리 — 두 알 + 줄기 + 잎 */
  ART[1] = function (ctx) {
    ctx.save();
    ctx.strokeStyle = STEM; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.04, -0.66); ctx.bezierCurveTo(-0.18, -0.52, -0.34, -0.34, -0.38, -0.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.04, -0.66); ctx.bezierCurveTo(0.10, -0.48, 0.28, -0.30, 0.34, -0.24); ctx.stroke();
    ctx.restore();
    leafShape(ctx, 0.0, -0.70, 0.52, 0.20, -0.55, LEAF, LEAF_L);
    circle(ctx, -0.38, 0.20, 0.46, ballGrad(ctx, -0.38, 0.20, 0.46, '#FF98A8', '#D83C58', '#AE2740'));
    ctx.strokeStyle = 'rgba(95,20,38,.26)'; ctx.lineWidth = 0.028;
    ctx.beginPath(); ctx.arc(-0.38, 0.20, 0.46, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, 0.34, 0.34, 0.56, ballGrad(ctx, 0.34, 0.34, 0.56, '#FF98A8', '#D83C58', '#AE2740'));
    ctx.strokeStyle = 'rgba(95,20,38,.26)';
    ctx.beginPath(); ctx.arc(0.34, 0.34, 0.56, 0, Math.PI * 2); ctx.stroke();
    shine(ctx, -0.50, 0.04, 0.11, 0.07, -0.6, 0.55);
    shine(ctx, 0.20, 0.18, 0.13, 0.08, -0.6, 0.5);
  };

  /* 2 · 딸기 — 아래로 좁아지는 몸통 + 씨 + 꽃받침 */
  ART[2] = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 0.98);
    ctx.bezierCurveTo(-0.58, 0.74, -0.92, 0.20, -0.80, -0.20);
    ctx.bezierCurveTo(-0.66, -0.60, 0.66, -0.60, 0.80, -0.20);
    ctx.bezierCurveTo(0.92, 0.20, 0.58, 0.74, 0, 0.98);
    ctx.closePath();
    ctx.fillStyle = ballGrad(ctx, 0, 0.20, 1.0, '#FFA296', '#DE3F3F', '#B22B2E');
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,25,25,.28)'; ctx.lineWidth = 0.028; ctx.stroke();
    ctx.fillStyle = '#FFE7A0';
    [[-0.44, -0.10], [-0.16, -0.22], [0.14, -0.16], [0.44, -0.16],
     [-0.50, 0.18], [-0.24, 0.08], [0.06, 0.12], [0.34, 0.08],
     [-0.34, 0.44], [-0.06, 0.36], [0.22, 0.42], [0.00, 0.66], [-0.20, 0.64], [0.22, 0.66]].forEach(function (p) {
      ctx.beginPath(); ctx.ellipse(p[0], p[1], 0.042, 0.062, 0.25, 0, Math.PI * 2); ctx.fill();
    });
    stemLine(ctx, 0, -0.52, 0.02, -0.82, 0.07);
    [-2.62, -2.16, -1.62, -1.05, -0.55].forEach(function (a) {
      leafShape(ctx, 0, -0.44, 0.52, 0.17, a, LEAF, LEAF_L);
    });
    shine(ctx, -0.34, 0.10, 0.15, 0.09, -0.5, 0.4);
  };

  /* 3 · 포도 — 알송이 + 꼭지 + 잎 */
  ART[3] = function (ctx) {
    stemLine(ctx, -0.04, -0.60, -0.02, -0.90, 0.07);
    leafShape(ctx, 0.0, -0.86, 0.58, 0.22, -0.32, LEAF, LEAF_L);
    const pos = [[-0.44, -0.34], [-0.15, -0.40], [0.15, -0.38], [0.43, -0.30],
      [-0.56, -0.05], [-0.28, -0.07], [0.00, -0.10], [0.28, -0.07], [0.54, -0.03],
      [-0.42, 0.22], [-0.14, 0.20], [0.14, 0.22], [0.41, 0.25],
      [-0.28, 0.48], [0.00, 0.46], [0.26, 0.50], [-0.13, 0.70], [0.12, 0.72]];
    const r = 0.235;
    for (let i = 0; i < pos.length; i++) {
      const gx = pos[i][0], gy = pos[i][1];
      circle(ctx, gx, gy, r, ballGrad(ctx, gx, gy, r, '#CDA6F2', '#8752C8', '#63379F'));
      ctx.strokeStyle = 'rgba(55,22,90,.22)'; ctx.lineWidth = 0.022;
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.stroke();
    }
    shine(ctx, -0.30, -0.14, 0.13, 0.08, -0.5, 0.42);
  };

  /* 4 · 귤 — 껍질 무늬 + 꼭지 + 잎 */
  ART[4] = function (ctx) {
    circle(ctx, 0, 0.04, 0.95, ballGrad(ctx, 0, 0.04, 0.95, '#FFC978', '#EF8A1D', '#C9660A'));
    ctx.strokeStyle = 'rgba(150,75,5,.20)'; ctx.lineWidth = 0.026;
    ctx.beginPath(); ctx.arc(0, 0.04, 0.95, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(160,80,8,.16)';
    [[-0.50, -0.30], [-0.16, -0.58], [0.28, -0.48], [0.60, -0.06], [0.46, 0.40],
     [0.10, 0.64], [-0.32, 0.52], [-0.62, 0.18], [-0.06, 0.06], [0.24, 0.16],
     [-0.28, -0.12], [-0.72, -0.18], [-0.20, 0.34], [0.24, 0.44], [0.02, 0.36],
     [0.74, 0.18], [-0.46, 0.06], [0.38, -0.30], [0.06, -0.34], [-0.36, 0.30]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.042, 0, Math.PI * 2); ctx.fill();
    });
    stemLine(ctx, 0.02, -0.88, 0.05, -1.02, 0.07);
    leafShape(ctx, 0.06, -0.96, 0.40, 0.16, -0.34, LEAF, LEAF_L);
    shine(ctx, -0.36, -0.34, 0.20, 0.12, -0.55, 0.42);
  };

  /* 5 · 사과 — 오목한 꼭지 + 잎 */
  ART[5] = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.58);
    ctx.bezierCurveTo(-0.26, -0.88, -0.76, -0.84, -0.86, -0.28);
    ctx.bezierCurveTo(-0.96, 0.28, -0.54, 0.94, 0, 0.94);
    ctx.bezierCurveTo(0.54, 0.94, 0.96, 0.28, 0.86, -0.28);
    ctx.bezierCurveTo(0.76, -0.84, 0.26, -0.88, 0, -0.58);
    ctx.closePath();
    ctx.fillStyle = ballGrad(ctx, 0, 0.10, 0.95, '#FF8B7C', '#D8352F', '#A82422');
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,20,20,.28)'; ctx.lineWidth = 0.028; ctx.stroke();
    stemLine(ctx, 0, -0.60, 0.06, -0.94, 0.075);
    leafShape(ctx, 0.08, -0.86, 0.50, 0.20, -0.30, LEAF, LEAF_L);
    shine(ctx, -0.34, -0.14, 0.19, 0.12, -0.5, 0.46);
  };

  /* 6 · 배 — 좁은 위·넓은 아래 + 잎 */
  ART[6] = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.84);
    ctx.bezierCurveTo(0.20, -0.84, 0.34, -0.62, 0.36, -0.34);
    ctx.bezierCurveTo(0.38, -0.02, 0.86, 0.14, 0.86, 0.48);
    ctx.bezierCurveTo(0.86, 0.84, 0.44, 0.98, 0, 0.98);
    ctx.bezierCurveTo(-0.44, 0.98, -0.86, 0.84, -0.86, 0.48);
    ctx.bezierCurveTo(-0.86, 0.14, -0.38, -0.02, -0.36, -0.34);
    ctx.bezierCurveTo(-0.34, -0.62, -0.20, -0.84, 0, -0.84);
    ctx.closePath();
    ctx.fillStyle = ballGrad(ctx, 0, 0.30, 1.0, '#E4F585', '#A9C22C', '#7D951A');
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,100,10,.28)'; ctx.lineWidth = 0.028; ctx.stroke();
    ctx.fillStyle = 'rgba(120,140,20,.22)';
    [[-0.38, 0.26], [-0.12, 0.10], [0.16, 0.22], [0.40, 0.38], [-0.24, 0.52], [0.06, 0.60], [0.30, 0.66], [-0.46, 0.62], [0.00, 0.84]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.035, 0, Math.PI * 2); ctx.fill();
    });
    stemLine(ctx, 0, -0.80, 0.05, -1.02, 0.07);
    leafShape(ctx, 0.06, -0.94, 0.42, 0.17, -0.36, LEAF, LEAF_L);
    shine(ctx, -0.30, 0.22, 0.16, 0.11, -0.55, 0.45);
  };

  /* 7 · 복숭아 — 갈라진 골 + 잎 */
  ART[7] = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.78);
    ctx.bezierCurveTo(-0.34, -0.98, -0.90, -0.56, -0.90, 0.02);
    ctx.bezierCurveTo(-0.90, 0.64, -0.46, 0.94, 0, 0.88);
    ctx.bezierCurveTo(0.46, 0.94, 0.90, 0.64, 0.90, 0.02);
    ctx.bezierCurveTo(0.90, -0.56, 0.34, -0.98, 0, -0.78);
    ctx.closePath();
    ctx.fillStyle = ballGrad(ctx, 0, 0.10, 0.98, '#FFD9A6', '#F07B8E', '#D95470');
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,50,70,.26)'; ctx.lineWidth = 0.028; ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-0.02, -0.74);
    ctx.bezierCurveTo(-0.14, -0.28, 0.12, 0.18, 0.00, 0.84);
    ctx.strokeStyle = 'rgba(178,58,80,.30)'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.restore();
    leafShape(ctx, 0.02, -0.80, 0.52, 0.21, -0.34, LEAF, LEAF_L);
    shine(ctx, -0.44, -0.16, 0.20, 0.12, -0.5, 0.42);
  };

  /* 8 · 파인애플 — 왕관 잎 + 그물 무늬 */
  ART[8] = function (ctx) {
    /* 몸통보다 먼저 그려야 잎 아랫도리가 몸통에 가려져 자연스러워요 */
    const crown = [[-0.30, -0.34, -0.78], [-0.15, -0.40, -0.40], [0, -0.44, 0],
                   [0.15, -0.40, 0.40], [0.30, -0.34, 0.78]];
    crown.forEach(function (c) {
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.rotate(c[2]);
      ctx.beginPath();
      ctx.moveTo(-0.15, 0.06);
      ctx.quadraticCurveTo(-0.07, -0.38, 0.0, -0.58);
      ctx.quadraticCurveTo(0.09, -0.34, 0.15, 0.06);
      ctx.closePath();
      const cg = ctx.createLinearGradient(0, -0.58, 0, 0.06);
      cg.addColorStop(0, LEAF_L);
      cg.addColorStop(1, LEAF_D);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,75,25,.35)'; ctx.lineWidth = 0.022; ctx.stroke();
      ctx.restore();
    });
    ctx.beginPath();
    ctx.ellipse(0, 0.18, 0.66, 0.74, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(-0.66, -0.4, 0.66, 0.92);
    g.addColorStop(0, '#FFE486');
    g.addColorStop(0.5, '#F0B22B');
    g.addColorStop(1, '#C98910');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,92,8,.35)'; ctx.lineWidth = 0.028; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0.18, 0.66, 0.74, 0, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(146,86,4,.45)'; ctx.lineWidth = 0.034;
    for (let k = -6; k <= 6; k++) {
      ctx.beginPath(); ctx.moveTo(k * 0.26 - 1.0, -0.72); ctx.lineTo(k * 0.26 + 1.0, 1.06); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k * 0.26 + 1.0, -0.72); ctx.lineTo(k * 0.26 - 1.0, 1.06); ctx.stroke();
    }
    ctx.restore();
    shine(ctx, -0.26, -0.10, 0.16, 0.11, -0.5, 0.4);
  };

  /* 9 · 멜론 — 초록 바탕 + 그물 무늬 */
  ART[9] = function (ctx) {
    circle(ctx, 0, 0.02, 0.97, ballGrad(ctx, 0, 0.02, 0.97, '#C4EE95', '#7FBE55', '#548E37'));
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0.02, 0.97, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(250,255,230,.55)'; ctx.lineWidth = 0.04; ctx.lineCap = 'round';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 0.25, -1.05); ctx.quadraticCurveTo(i * 0.33, 0.02, i * 0.25, 1.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.05, i * 0.25); ctx.quadraticCurveTo(0, i * 0.33, 1.05, i * 0.25); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(55,95,35,.30)'; ctx.lineWidth = 0.028;
    ctx.beginPath(); ctx.arc(0, 0.02, 0.97, 0, Math.PI * 2); ctx.stroke();
    stemLine(ctx, 0.02, -0.92, 0.05, -1.06, 0.07);
    shine(ctx, -0.34, -0.38, 0.20, 0.12, -0.55, 0.4);
  };

  /* 10 · 수박 — 진초록 줄무늬 */
  ART[10] = function (ctx) {
    circle(ctx, 0, 0.02, 0.97, ballGrad(ctx, 0, 0.02, 0.97, '#79D07F', '#2E8B48', '#1B6330'));
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0.02, 0.97, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(14,66,28,.55)'; ctx.lineWidth = 0.13; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 0.44, -1.05);
      ctx.bezierCurveTo(i * 0.44 + 0.18, -0.4, i * 0.44 - 0.18, 0.4, i * 0.44, 1.05);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(12,55,25,.32)'; ctx.lineWidth = 0.028;
    ctx.beginPath(); ctx.arc(0, 0.02, 0.97, 0, Math.PI * 2); ctx.stroke();
    stemLine(ctx, 0.03, -0.92, 0.08, -1.06, 0.075);
    shine(ctx, -0.36, -0.36, 0.21, 0.12, -0.55, 0.38);
  };

  /* 캔버스 어디에든 과일 한 알을 그립니다 (화면·미리보기 공용) */
  function paintFruit(ctx, x, y, r, tier) {
    if (!ctx || !(r > 0)) return;
    const art = ART[tier] || ART[1];
    /* 바닥 그림자 */
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.92, r * 0.80, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6E4A38';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.lineJoin = 'round';
    art(ctx);
    ctx.restore();
  }

  const G = PG.games.fruit = {
    id: 'fruit',
    st: null,
    raf: 0,
    last: 0,

    mount(root) {
      const self = this;
      this.st = {
        playing: false, over: false, score: 0, merges: 0, maxTier: 1,
        fruits: [], pops: [], aimX: 0,
        queue: [this.rndTier(), this.rndTier()],
        dropCool: 0, overMs: 0, elapsed: 0, bonus: 0, best: PG.rank.personalBest('fruit')
      };

      root.innerHTML = PG.gameHead('fruit', `
        <span class="chip is-hot">🍉 <b id="fr-score">0</b></span>
        <span class="chip is-mint">🏆 <b id="fr-best">${this.st.best}</b></span>
        <span class="chip is-sky">⬆️ 최고 <b id="fr-tier">체리</b></span>
      `) + `
      <div class="fr-wrap">
        <aside class="fr-side fr-left">
          <b class="fr-side-t">🍉 과일 단계</b>
          <div class="fr-ladder" id="fr-ladder">
            ${TIERS.map(t => `
              <span class="fr-lrow" data-tier="${t.n}">
                <i>${t.ico}</i><b>${t.name}</b><em>${t.n}</em>
              </span>`).join('')}
          </div>
          <p class="fr-tip">같은 과일끼리 <b>붙으면</b> 한 단계 위로!</p>
        </aside>
        <div class="fr-stage stage-box" id="fr-stage">
          <canvas class="fr-canvas" id="fr-canvas"></canvas>
          <div class="ovl" id="fr-ovl"></div>
        </div>
        <aside class="fr-side fr-right">
          <div class="fr-next">
            <span>다음 과일</span>
            <canvas class="fr-nico" id="fr-next-art"></canvas>
            <i id="fr-next-name">체리</i>
          </div>
          <div class="fr-next is-small">
            <span>그다음</span>
            <canvas class="fr-nico" id="fr-next2-art"></canvas>
            <i id="fr-next2-name">딸기</i>
          </div>
          <div class="fr-stats">
            <div><span>합친 횟수</span><b id="fr-merges">0</b></div>
            <div><span>최고 과일</span><b id="fr-top">체리</b></div>
          </div>
          <p class="fr-tip">수박 두 개가 만나면 <b>보너스 +1500</b>!</p>
        </aside>
      </div>`;

      PG.bindBack(root);
      this.canvas = PG.$('#fr-canvas', root);
      this.ctx = this.canvas.getContext('2d');
      this.stage = PG.$('#fr-stage', root);
      this.ovl = PG.$('#fr-ovl', root);

      /* ── 조준 · 낙하 ───────────────────────────────────── */
      this._move = e => {
        const p = this.toWorld(e);
        if (p) this.st.aimX = p.x;
      };
      this._down = e => {
        if (e.target && e.target.closest && e.target.closest('.ovl')) return;
        const p = this.toWorld(e);
        if (p) this.st.aimX = p.x;
        if (e.cancelable) e.preventDefault();
        this.drop();
      };
      this.stage.addEventListener('pointermove', this._move);
      this.stage.addEventListener('pointerdown', this._down);

      /* ── 키보드 보조 (← → 이동, Space 낙하) ─────────────── */
      this._key = e => {
        if (PG.current !== 'fruit' || !this.st) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const step = Math.max(10, (this.stage.clientWidth || 600) * 0.04);
          this.st.aimX = PG.clamp(this.st.aimX + (e.key === 'ArrowLeft' ? -step : step), 4, this.W - 4);
        } else if (e.key === ' ' || e.key === 'Spacebar') {
          if (!this.st.playing) return;
          e.preventDefault();
          this.drop();
        }
      };
      window.addEventListener('keydown', this._key);

      this.resize();
      this._resize = () => this.resize();
      window.addEventListener('resize', this._resize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(this._resize);
        this.ro.observe(this.stage);
      }

      this.paintNext();
      this.last = 0;
      this._tick = t => this.tick(t);
      this.raf = requestAnimationFrame(this._tick);
      this.showStart();
    },

    unmount() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this._resize) window.removeEventListener('resize', this._resize);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      if (this.stage) {
        this.stage.removeEventListener('pointermove', this._move);
        this.stage.removeEventListener('pointerdown', this._down);
      }
      window.removeEventListener('keydown', this._key);
      if (this.st) this.st.playing = false;
    },

    /* ── 화면 크기에 맞춘 배율 ────────────────────────────── */
    resize() {
      if (!this.canvas || !this.stage) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.canvas.getBoundingClientRect();
      this.W = Math.max(280, r.width);
      this.H = Math.max(240, r.height);
      /* 세로 기준 배율을 우선해, 모니터가 커져도 '과일 크기 대 화면'이 같게 */
      this.s = Math.max(0.36, Math.min(this.W / DESIGN_W, this.H / DESIGN_H));
      this.lineY = Math.round(112 * this.s);
      this.dropY = Math.round(56 * this.s);
      this.canvas.width = Math.round(this.W * dpr);
      this.canvas.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!this.st.aimX) this.st.aimX = this.W / 2;
      this.st.aimX = PG.clamp(this.st.aimX, 6, this.W - 6);
      /* 창 크기가 바뀌어도 과일 크기가 화면 배율을 따라가게 */
      if (this.st.fruits) {
        this.st.fruits.forEach(f => {
          const r = this.radius(f.tier);
          f.r = r; f.m = r * r;
          f.x = PG.clamp(f.x, r, Math.max(r, this.W - r));
          f.y = Math.min(f.y, this.H - r);
        });
      }
      this.draw();
      if (this.st && this.st.queue) this.paintNext();
    },

    toWorld(e) {
      if (!this.canvas) return null;
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    },

    /* ── 과일 만들기 ─────────────────────────────────────── */
    rndTier() { return PG.randInt(1, SPAWN_TIER_COUNT); },

    radius(tier) { return TIERS[tier - 1].r * this.s; },

    makeFruit(tier, x, y) {
      const rad = this.radius(tier);
      return {
        tier, r: rad, m: rad * rad,
        x, y, vx: 0, vy: 0, age: 0, rot: Math.random() * 6.28, dead: false
      };
    },

    drop() {
      const st = this.st;
      if (!st || !st.playing || st.dropCool > 0) return;
      const tier = st.queue[0];
      const rad = this.radius(tier);
      const x = PG.clamp(st.aimX, rad + 2, this.W - rad - 2);
      const f = this.makeFruit(tier, x, this.dropY + rad);
      f.vy = 40 * this.s;
      st.fruits.push(f);
      st.queue.shift();
      st.queue.push(this.rndTier());
      st.dropCool = DROP_COOL;
      PG.sfx.click();
      this.paintNext();
    },

    paintNext() {
      const st = this.st;
      if (!st) return;
      const a = TIERS[st.queue[0] - 1], b = TIERS[st.queue[1] - 1];
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('fr-next-name', a.name);
      set('fr-next2-name', b.name);
      this.paintIcon('fr-next-art', a.n);
      this.paintIcon('fr-next2-art', b.n);
    },

    /* 옆 미리보기 과일도 게임 화면과 똑같은 그림으로 그립니다 */
    paintIcon(id, tier) {
      const c = document.getElementById(id);
      if (!c || !c.getContext) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(24, Math.round(c.clientWidth || 40));
      const H = Math.max(24, Math.round(c.clientHeight || W));
      const px = Math.round(W * dpr), py = Math.round(H * dpr);
      if (c.width !== px || c.height !== py) { c.width = px; c.height = py; }
      const ctx = c.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      paintFruit(ctx, c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.45, tier);
    },

    paintChips() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('fr-score', st.score.toLocaleString());
      set('fr-tier', TIERS[st.maxTier - 1].name);
      set('fr-merges', st.merges);
      set('fr-top', TIERS[st.maxTier - 1].ico + ' ' + TIERS[st.maxTier - 1].name);
      const ladder = document.getElementById('fr-ladder');
      if (ladder) PG.$$('.fr-lrow', ladder).forEach(el => {
        el.classList.toggle('is-on', +el.dataset.tier <= st.maxTier);
      });
    },

    /* ── 시작 · 결과 화면 ────────────────────────────────── */
    showStart() {
      const st = this.st;
      st.playing = false;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🍉</span>
        <h3>과일 합치기</h3>
        <p>마우스를 움직여 자리를 정하고 <b>클릭</b>하면 과일이 떨어져요.<br>
          같은 과일끼리 붙으면 <b>더 큰 과일</b>로 합쳐져요!</p>
        <div class="fr-table">
          ${TIERS.map(t => `<span class="fr-tcell"><i>${t.ico}</i>${t.name}</span>`).join('')}
        </div>
        <div class="oc-keys">
          · 위에서 <b>체리~귤</b>이 번갈아 나와요<br>
          · <b>수박</b>까지 키우면 최고! 수박 두 개는 <b>+1500점</b><br>
          · 과일이 <b>위쪽 점선</b>을 넘어 2.5초 지나면 게임 끝!
        </div>
        <div class="ovl-actions"><button class="btn btn-mint" id="fr-start">시작! →</button></div>
      </div>`;
      PG.$('#fr-start', this.ovl).addEventListener('click', () => this.start());
      this.draw();
    },

    start() {
      const st = this.st;
      st.playing = true;
      st.over = false;
      st.score = 0; st.merges = 0; st.maxTier = 1; st.bonus = 0;
      st.fruits = []; st.pops = [];
      st.dropCool = 0; st.overMs = 0; st.elapsed = 0;
      st.queue = [this.rndTier(), this.rndTier()];
      st.aimX = this.W / 2;
      this.ovl.hidden = true;
      this.paintNext();
      this.paintChips();
      PG.sfx.pop();
    },

    gameOver() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.over = true;
      const score = Math.round(st.score);
      const prev = PG.rank.personalBest('fruit');
      const top = TIERS[st.maxTier - 1];
      PG.rank.add({
        game: 'fruit', score,
        detail: '최고 ' + top.name + ' · 합치기 ' + st.merges + '번'
      });
      PG.sfx.heart();
      const best = Math.max(prev, score);
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🍉</span>
        <h3>${top.n >= 10 ? '수박 완성! 🏆' : '아이고, 그만!'}</h3>
        <p>${top.ico} <b>${top.name}</b>까지 키웠어요.</p>
        <div class="oc-score">
          <span class="ocs"><b>${score.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${st.merges}</b><i>합친 횟수</i></span>
          <span class="ocs"><b>${top.name}</b><i>최고 과일</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${score > prev ? ' · 신기록!' : ''}${st.bonus ? ' · 수박 보너스 ' + st.bonus + '번' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-mint" id="fr-again">한 판 더!</button>
          <button class="btn" id="fr-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#fr-again', this.ovl).addEventListener('click', () => this.start());
      PG.$('#fr-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    /* ══ 물리 ═════════════════════════════════════════════ */
    step(dt) {
      const st = this.st;
      const g = GRAV * this.s;
      const fruits = st.fruits;

      for (let i = 0; i < fruits.length; i++) {
        const f = fruits[i];
        f.age += dt;
        f.vy += g * dt;
        f.vx *= (1 - 0.6 * dt);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += (f.vx / (f.r || 1)) * dt;

        /* 벽 */
        if (f.x - f.r < 0) { f.x = f.r; f.vx = Math.abs(f.vx) * 0.22; }
        if (f.x + f.r > this.W) { f.x = this.W - f.r; f.vx = -Math.abs(f.vx) * 0.22; }
        /* 바닥 */
        if (f.y + f.r > this.H) {
          f.y = this.H - f.r;
          if (f.vy > 0) f.vy = -f.vy * 0.16;
          f.vx *= (1 - 3.2 * dt);
          if (Math.abs(f.vy) < 18 * this.s) f.vy = 0;
        }
        f.y = Math.min(f.y, this.H + f.r * 2);
      }

      /* 원-원 충돌 (여러 번 밀어내 안정적으로) */
      const merges = [];
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < fruits.length; i++) {
          const a = fruits[i];
          if (a.dead) continue;
          for (let j = i + 1; j < fruits.length; j++) {
            const b = fruits[j];
            if (b.dead) continue;
            let dx = b.x - a.x, dy = b.y - a.y;
            let d2 = dx * dx + dy * dy;
            const minD = a.r + b.r;
            if (d2 >= minD * minD) continue;
            let d = Math.sqrt(d2);
            if (d < 0.0001) { dx = 0.01; dy = 0; d = 0.01; }
            const nx = dx / d, ny = dy / d;
            const overlap = minD - d;
            const tot = a.m + b.m;
            a.x -= nx * overlap * (b.m / tot);
            a.y -= ny * overlap * (b.m / tot);
            b.x += nx * overlap * (a.m / tot);
            b.y += ny * overlap * (a.m / tot);

            const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.06;
              const jImp = -(1 + e) * vn / (1 / a.m + 1 / b.m);
              a.vx -= (jImp * nx) / a.m;
              a.vy -= (jImp * ny) / a.m;
              b.vx += (jImp * nx) / b.m;
              b.vy += (jImp * ny) / b.m;
            }

            if (a.tier === b.tier && !a.dead && !b.dead && it === 0) {
              merges.push([a, b]);
            }
          }
        }
      }

      /* 합치기 */
      for (let k = 0; k < merges.length; k++) {
        const a = merges[k][0], b = merges[k][1];
        if (a.dead || b.dead) continue;
        this.merge(a, b);
      }
      if (merges.length) {
        st.fruits = fruits.filter(f => !f.dead).concat(this.pending || []);
        this.pending = [];
      }
    },

    merge(a, b) {
      const st = this.st;
      a.dead = true; b.dead = true;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const t = a.tier;

      if (t >= TIERS.length) {
        /* 수박 + 수박 → 둘 다 사라지고 보너스 */
        st.score += 1500;
        st.bonus++;
        st.pops.push({ x: mx, y: my, r: a.r * 1.6, t: 0, big: true });
        PG.sfx.win();
        PG.toast('🏆 수박 두 개! 보너스 +1500점');
        this.paintChips();
        return;
      }

      const nf = this.makeFruit(t + 1, mx, my);
      nf.vx = (a.vx + b.vx) * 0.22;
      nf.vy = (a.vy + b.vy) * 0.22 - 55 * this.s;
      nf.age = 0.001;
      this.pending = this.pending || [];
      this.pending.push(nf);

      st.score += TIERS[t - 1].score * 10;
      st.merges++;
      st.maxTier = Math.max(st.maxTier, t + 1);
      st.pops.push({ x: mx, y: my, r: nf.r * 1.15, t: 0, big: t + 1 >= 9 });
      if (t + 1 >= 9) PG.sfx.level(); else PG.sfx.pop();
      if (t + 1 === TIERS.length) PG.toast('🍉 수박 완성! 정말 대단해요!');
      this.paintChips();
    },

    checkOver(dt) {
      const st = this.st;
      let danger = false;
      for (let i = 0; i < st.fruits.length; i++) {
        const f = st.fruits[i];
        if (f.age > 1.2 && f.y - f.r < this.lineY && f.vy > -20 * this.s) { danger = true; break; }
      }
      st.overMs = danger
        ? st.overMs + dt * 1000
        : Math.max(0, st.overMs - dt * 2600);
      if (st.overMs >= OVER_LIMIT) this.gameOver();
    },

    tick(now) {
      this.raf = requestAnimationFrame(this._tick);
      const st = this.st;
      if (!st) return;
      if (!this.last) this.last = now;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (st.playing) {
        st.elapsed += dt;
        st.dropCool = Math.max(0, st.dropCool - dt);
        const n = Math.max(1, Math.ceil(dt / 0.0084));
        const sub = dt / n;
        for (let i = 0; i < n; i++) this.step(sub);
        this.checkOver(dt);
        for (let i = st.pops.length - 1; i >= 0; i--) {
          st.pops[i].t += dt;
          if (st.pops[i].t > 0.45) st.pops.splice(i, 1);
        }
      } else {
        /* 멈춰 있어도 결과 화면 뒤에서 합쳐진 과일은 보이게 */
        for (let i = st.pops.length - 1; i >= 0; i--) {
          st.pops[i].t += dt;
          if (st.pops[i].t > 0.45) st.pops.splice(i, 1);
        }
      }
      this.draw();
    },

    /* ══ 그리기 ═══════════════════════════════════════════ */
    draw() {
      const ctx = this.ctx;
      if (!ctx) return;
      const W = this.W, H = this.H, s = this.s;
      const st = this.st;

      ctx.clearRect(0, 0, W, H);
      /* 배경 */
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#FFFDF7');
      bg.addColorStop(1, '#F2FAFF');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* 과일 단계 색이 은은하게 비치는 바닥 */
      const floor = ctx.createLinearGradient(0, H - 90 * s, 0, H);
      floor.addColorStop(0, 'rgba(255,235,206,0)');
      floor.addColorStop(1, 'rgba(255,226,192,.75)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, H - 90 * s, W, 90 * s);

      /* 마감선 */
      const danger = st && st.overMs > 0;
      ctx.save();
      ctx.setLineDash([9 * s, 7 * s]);
      ctx.lineWidth = Math.max(2, 2.4 * s);
      ctx.strokeStyle = danger ? 'rgba(228,105,74,.95)' : 'rgba(216,83,126,.32)';
      ctx.beginPath();
      ctx.moveTo(0, this.lineY);
      ctx.lineTo(W, this.lineY);
      ctx.stroke();
      ctx.restore();
      if (danger) {
        ctx.fillStyle = 'rgba(228,105,74,' + (0.08 + 0.06 * Math.sin(performance.now() / 120)) + ')';
        ctx.fillRect(0, 0, W, this.lineY);
      }

      /* 조준선 */
      if (st && st.playing) {
        ctx.save();
        ctx.setLineDash([5 * s, 8 * s]);
        ctx.lineWidth = Math.max(1, 1.6 * s);
        ctx.strokeStyle = 'rgba(140,120,180,.35)';
        ctx.beginPath();
        ctx.moveTo(st.aimX, this.lineY);
        ctx.lineTo(st.aimX, H);
        ctx.stroke();
        ctx.restore();
      }

      /* 과일 */
      if (st) {
        for (let i = 0; i < st.fruits.length; i++) this.drawFruit(st.fruits[i], 1);
        /* 다음 과일 미리보기 */
        if (st.playing) {
          const t = TIERS[st.queue[0] - 1];
          ctx.save();
          ctx.globalAlpha = st.dropCool > 0 ? 0.35 : 0.9;
          const pr = this.radius(st.queue[0]);
          this.drawBall(st.aimX, this.dropY + pr, pr, t);
          ctx.restore();
        }
        /* 합쳐질 때 터지는 링 */
        for (let i = 0; i < st.pops.length; i++) {
          const p = st.pops[i];
          const k = p.t / 0.45;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 0.5 * (1 - k));
          ctx.strokeStyle = p.big ? '#FFC94D' : '#FFB3C7';
          ctx.lineWidth = Math.max(2, (p.big ? 7 : 4) * s * (1 - k));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 + k * 0.8), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    },

    drawFruit(f, alpha) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;
      paintFruit(ctx, f.x, f.y, f.r, f.tier);
      ctx.restore();
    },

    /* 예전 이름 유지 (다른 곳에서 부를 수 있어요) */
    drawBall(x, y, r, t) {
      paintFruit(this.ctx, x, y, r, t.n);
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      return {
        playing: !!st.playing, over: !!st.over,
        score: Math.round(st.score || 0), merges: st.merges || 0,
        maxTier: st.maxTier || 1, count: (st.fruits || []).length,
        tiers: (st.fruits || []).map(f => f.tier),
        nextTier: st.queue ? st.queue[0] : 0, next2: st.queue ? st.queue[1] : 0, overMs: Math.round(st.overMs || 0),
        aimX: Math.round(st.aimX || 0), W: Math.round(this.W || 0), H: Math.round(this.H || 0),
        lineY: this.lineY, scale: +(this.s || 0).toFixed(3)
      };
    }
  };
})();
