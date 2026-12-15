/* ══════════════════════════════════════════════════════════════
   avatar.js — v3 아바타 = 세미 픽셀 스프라이트(stu01~08_front/back)
   · 서 있을 때: 앞모습 / 위로 걸어갈 때: 뒷모습
   · 박수 · 인사(손 흔들기) · 손들기 · 점프 모션을 스프라이트 + 효과로
   · 꾸미기: 모자/머리띠(hat) · 안경(glasses) · 이름표 색(plate)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const AV = (CC.avatar = {});
  const TAU = Math.PI * 2;

  AV.CHAR_NAMES = ['하늘이', '별이', '솔이', '단비', '누리', '초록이', '보라', '하람'];

  /* ── 꾸미기 목록 ───────────────────────────────────────── */
  AV.HATS = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'crown', name: '왕관', ico: '👑' },
    { id: 'bunny', name: '토끼귀', ico: '🐰' },
    { id: 'cat', name: '고양이귀', ico: '🐱' },
    { id: 'ribbon', name: '리본', ico: '🎀' },
    { id: 'star', name: '별핀', ico: '⭐' }
  ];
  AV.GLASSES = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'round', name: '동글안경', ico: '👓' },
    { id: 'sun', name: '선글라스', ico: '🕶️' }
  ];
  AV.PLATES = [
    { id: 'cream', name: '크림', color: '#FFFAEC' },
    { id: 'gold', name: '노랑', color: '#FFF0B8' },
    { id: 'pink', name: '분홍', color: '#FFD9E6' },
    { id: 'sky', name: '하늘', color: '#D6EEFF' },
    { id: 'mint', name: '민트', color: '#D9FBE8' },
    { id: 'lav', name: '보라', color: '#E8DEFF' }
  ];
  const HAT_IDS = AV.HATS.map(o => o.id);
  const GLASS_IDS = AV.GLASSES.map(o => o.id);
  const PLATE_IDS = AV.PLATES.map(o => o.id);

  AV.default = function () { return { sp: 3, hat: 'none', glasses: 'none', plate: 'cream' }; };
  AV.norm = function (v) {
    if (!v) return AV.default();
    let sp = v.sp;
    if (sp == null) {
      /* 예전 값(얼굴·머리·옷·스타일)도 1~8 스프라이트로 옮겨 준다 */
      const h = (v.hair | 0) || 0;
      sp = h + 1;
    }
    sp = CC.clamp(Math.round(sp) || 1, 1, 8);
    const hat = HAT_IDS.indexOf(v.hat) >= 0 ? v.hat : 'none';
    const glasses = GLASS_IDS.indexOf(v.glasses) >= 0 ? v.glasses : 'none';
    const plate = PLATE_IDS.indexOf(v.plate) >= 0 ? v.plate : 'cream';
    return { sp, hat, glasses, plate };
  };
  /* 교실 · 실시간 · 데모가 함께 쓰는 작은 도우미 */
  AV.demo = function (i) {
    const n = Math.abs(i | 0);
    return { sp: (n % 8) + 1, hat: 'none', glasses: 'none', plate: PLATE_IDS[n % PLATE_IDS.length] };
  };
  /* 하니쌤 — 교실에서는 teacher_front.png 로 그리므로 v 는 자리만 채웁니다 */
  AV.teacher = function () { return { sp: 1, hat: 'none', glasses: 'none', plate: 'gold' }; };
  /* 실시간 전송에서 '내 모습이 바뀌었는지' 비교할 짧은 서명 */
  AV.sig = function (v) {
    const n = AV.norm(v);
    return n.sp + ':' + n.hat + ':' + n.glasses + ':' + n.plate;
  };
  /* 이름표 배경색 */
  AV.plate = function (v) {
    const p = AV.norm(v).plate;
    const hit = AV.PLATES.find(o => o.id === p);
    return (hit && hit.color) || '#FFFAEC';
  };

  /* ── 기본 크기: 발 기준 높이 150 (월드 px) ───────────────── */
  AV.H = 150;

  /* ── 꾸미기 그리기 (발 기준 좌표계: 머리 위 = 음수) ───────── */
  function dot(ctx, x, y, w, hh, fill, ink, lw) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, hh);
    if (ink) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw || Math.max(1, hh * 0.12);
      ctx.strokeRect(x, y, w, hh);
    }
  }
  /* 머리띠처럼 납작한 띠 — 테두리를 얇게 그립니다 */
  function band(ctx, x, y, w, hh, fill, ink, lw) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, hh);
    if (ink) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw || Math.max(1, hh * 0.18);
      const o = ctx.lineWidth / 2;
      ctx.strokeRect(x + o, y + o, w - ctx.lineWidth, hh - ctx.lineWidth);
    }
  }
  function tri(ctx, x1, y1, x2, y2, x3, y3, fill, ink, lw) {
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = lw || Math.max(1, 2); ctx.stroke(); }
  }
  function circ(ctx, x, y, rx, ry, fill, ink, lw, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    ctx.fillStyle = fill; ctx.fill();
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = lw || Math.max(1, 2); ctx.stroke(); }
  }
  function starShape(ctx, x, y, r, fill, ink) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.44 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, r * 0.22); ctx.stroke(); }
  }

  function drawHat(ctx, hat, h) {
    const ink = CC.C.ink;
    const lw = Math.max(1, h * 0.016);
    const topY = -h * 0.92;
    if (hat === 'crown') {
      const w = h * 0.20;
      ctx.beginPath();
      ctx.moveTo(-w, topY);
      ctx.lineTo(-w * 0.80, topY - h * 0.055);
      ctx.lineTo(-w * 0.55, topY - h * 0.155);
      ctx.lineTo(-w * 0.26, topY - h * 0.055);
      ctx.lineTo(0, topY - h * 0.175);
      ctx.lineTo(w * 0.26, topY - h * 0.055);
      ctx.lineTo(w * 0.55, topY - h * 0.155);
      ctx.lineTo(w * 0.80, topY - h * 0.055);
      ctx.lineTo(w, topY);
      ctx.closePath();
      ctx.fillStyle = '#FFCE4A';
      ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
      /* 챙(밴드) */
      ctx.fillStyle = '#F2A93B';
      ctx.fillRect(-w, topY - h * 0.008, w * 2, h * 0.038);
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, h * 0.008);
      ctx.strokeRect(-w, topY - h * 0.008, w * 2, h * 0.038);
      circ(ctx, 0, topY + h * 0.011, h * 0.017, h * 0.017, '#FF7A60', ink, lw * 0.7);
    } else if (hat === 'bunny') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * h * 0.075;
        circ(ctx, bx, topY - h * 0.135, h * 0.062, h * 0.145, '#FFF6FA', ink, lw, sgn * 0.12);
        circ(ctx, bx, topY - h * 0.135, h * 0.026, h * 0.09, '#FFB7C8', null);
      });
      band(ctx, -h * 0.14, topY - h * 0.018, h * 0.28, h * 0.052, '#FFD9E6', ink, h * 0.012);
    } else if (hat === 'cat') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * h * 0.115;
        tri(ctx, bx - h * 0.085, topY + h * 0.01, bx + h * 0.085, topY + h * 0.01, bx, topY - h * 0.17, '#FFD166', ink, lw);
        tri(ctx, bx - h * 0.035, topY - h * 0.02, bx + h * 0.035, topY - h * 0.02, bx, topY - h * 0.11, '#FF9FB0', null);
      });
      band(ctx, -h * 0.14, topY - h * 0.018, h * 0.28, h * 0.052, '#FFD166', ink, h * 0.012);
    } else if (hat === 'ribbon') {
      tri(ctx, 0, topY, -h * 0.14, topY - h * 0.09, -h * 0.13, topY + h * 0.02, '#FF9CC0', ink, lw);
      tri(ctx, 0, topY, h * 0.14, topY - h * 0.09, h * 0.13, topY + h * 0.02, '#FF9CC0', ink, lw);
      circ(ctx, 0, topY - h * 0.005, h * 0.035, h * 0.035, '#FF7FA6', ink, lw);
    } else if (hat === 'star') {
      starShape(ctx, h * 0.15, topY - h * 0.02, h * 0.075, '#FFCE4A', ink);
    }
  }

  function drawGlasses(ctx, glasses, h) {
    const ink = CC.C.ink;
    const lw = Math.max(1, h * 0.014);
    const gy = -h * 0.63;
    const dx = h * 0.080;
    if (glasses === 'round') {
      circ(ctx, -dx, gy, h * 0.062, h * 0.056, 'rgba(214,238,255,.55)', ink, lw);
      circ(ctx, dx, gy, h * 0.062, h * 0.056, 'rgba(214,238,255,.55)', ink, lw);
      ctx.beginPath();
      ctx.moveTo(-dx + h * 0.05, gy);
      ctx.lineTo(dx - h * 0.05, gy);
      ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
    } else if (glasses === 'sun') {
      dot(ctx, -dx - h * 0.07, gy - h * 0.034, h * 0.14, h * 0.068, '#2A2140', ink);
      dot(ctx, dx - h * 0.07, gy - h * 0.034, h * 0.14, h * 0.068, '#2A2140', ink);
      ctx.beginPath();
      ctx.moveTo(-dx + h * 0.062, gy - h * 0.012);
      ctx.lineTo(dx - h * 0.062, gy - h * 0.012);
      ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-dx - h * 0.055, gy - h * 0.022);
      ctx.lineTo(-dx - h * 0.025, gy - h * 0.03);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = lw * 0.9; ctx.stroke();
    }
  }

  AV.draw = function (ctx, o) {
    const v = AV.norm(o.v);
    const pose = o.pose || 'stand';
    const back = o.dir === 'back';
    const h = o.h || AV.H;
    const b = o.bob || 0;

    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;

    if (o.shadow !== false) {
      ART_shadow(ctx, o.x, o.y + 2, h * 0.30, h * 0.09);
    }

    ctx.save();
    ctx.translate(o.x, o.y + b);

    /* 통통 튀는 느낌 — 점프/박수는 살짝 늘리고 줄인다 */
    let sq = 1, rot = 0;
    if (o.tilt) rot = o.tilt;
    if (pose === 'clap') sq = 0.98 + Math.abs(Math.sin(CC.now() / 120)) * 0.04;
    if (pose === 'jump') sq = 1.02;
    ctx.rotate(rot);
    ctx.scale(o.flip ? -1 : 1, sq);

    const key = back ? CC.art.stuBack(v.sp) : CC.art.stuFront(v.sp);
    CC.art.draw(ctx, key, 0, 0, { h: h, anchor: 'bottom' });

    /* 꾸미기 — 모자/머리띠는 앞·뒤 모두, 안경은 앞모습만 */
    AV.drawDeco(ctx, v, h, { back: back });

    /* 손 들기 — 머리 옆에 손을 살짝 그려 준다 */
    if (pose === 'raise' || pose === 'wave') {
      const hx = h * 0.33, hy = -h * 0.72;
      ctx.beginPath();
      ctx.ellipse(hx, hy, h * 0.055, h * 0.065, -0.3, 0, TAU);
      ctx.fillStyle = CC.C.skin;
      ctx.fill();
      ctx.lineWidth = Math.max(1, h * 0.012);
      ctx.strokeStyle = CC.C.skinD;
      ctx.stroke();
      if (pose === 'wave') {
        const t = Math.sin(CC.now() / 110) * 0.5;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(t);
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.055, h * 0.032, h * 0.05, 0, 0, TAU);
        ctx.fillStyle = CC.C.skin;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    /* 박수 — 양쪽에 손뼉 */
    if (pose === 'clap') {
      const t = Math.sin(CC.now() / 90);
      const d = h * (0.10 + Math.abs(t) * 0.03);
      [-1, 1].forEach(sgn => {
        ctx.beginPath();
        ctx.ellipse(sgn * (h * 0.20 + d * 0.2), -h * 0.46, h * 0.045, h * 0.055, 0, 0, TAU);
        ctx.fillStyle = CC.C.skin;
        ctx.fill();
        ctx.lineWidth = Math.max(1, h * 0.012);
        ctx.strokeStyle = CC.C.skinD;
        ctx.stroke();
      });
    }
    ctx.restore();
    ctx.restore();
  };

  /* 머리 꾸미기만 따로 그리기 — 앉은 학생(scene.drawSeated)도 같은 모자를 씁니다.
     좌표계: 발바닥 (0,0), 위쪽이 음수 */
  AV.drawDeco = function (ctx, v, h, opts) {
    const n = AV.norm(v);
    const back = !!(opts && opts.back);
    if (n.hat !== 'none') drawHat(ctx, n.hat, h);
    if (!back && n.glasses !== 'none') drawGlasses(ctx, n.glasses, h);
  };

  function ART_shadow(ctx, x, y, rx, ry) {
    if (CC.art && CC.art.shadow) CC.art.shadow(ctx, x, y, rx, ry, 0.24);
  }

  /* ── 미리보기 ──────────────────────────────────────────── */
  AV.paintPreview = function (canvas, v, opts) {
    const o = opts || {};
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.width || 90;
    const hh = canvas.clientHeight || canvas.height || 110;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    const H = Math.min(hh * 0.94, w * 2.1);
    AV.draw(ctx, {
      x: w / 2, y: hh * 0.97, h: H, v,
      pose: o.pose || 'stand', dir: o.dir || 'front', shadow: !!o.shadow
    });
  };

  AV.iconCanvas = function (v, w, hh, dir) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = hh;
    cv.style.width = w + 'px';
    cv.style.height = hh + 'px';
    const ctx = cv.getContext('2d');
    const H = Math.min(hh * 0.98, w * 2.2);
    AV.draw(ctx, { x: w / 2, y: hh, h: H, v, dir: dir || 'front', shadow: false });
    return cv;
  };
})();
