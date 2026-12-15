/* ══════════════════════════════════════════════════════════════
   scene.js — AI 말랑 컴퓨터 교실 v4 (모던 컴퓨터 교실)
   · 배경 이미지(bg_classroom.png) 없이 캔버스에 직접 그립니다.
   · 앞(위) 중앙: 대형 TV · 왼쪽 앞: 강의대(교사 PC) + 하니쌤
   · 출입문은 오른쪽에만 · 책상은 4분단(가로로 긴 2인용 책상 4개) × 세로 6행 = 42석
   · 한 자리 그리는 순서: ① 의자(뒤) ② 앉은 학생 ③ 2인용 책상 + 모니터 2대 + 번호표(앞)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const S = (CC.scene = {});
  const W = CC.W, H = CC.H;
  const TAU = Math.PI * 2;
  const F_TXT = '"Noto Sans KR","Galmuri11","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const F_PIX = '"Galmuri11","Galmuri9","DungGeunMo","Noto Sans KR",sans-serif';

  /* ── 교실 색 ───────────────────────────────────────────── */
  const CL = {
    wallTop: '#F8F3EB', wallBot: '#E8E0D3', seam: 'rgba(188,175,156,.20)',
    base: '#D6CBB9', baseLine: 'rgba(255,255,255,.65)',
    floorA: '#F0DAB9', floorB: '#E6CCA7', floorC: '#DFC29A',
    plank: 'rgba(178,146,106,.28)',
    wood: '#F5DFC0', woodMid: '#E8CBA2', woodDeep: '#D3AE7C', woodEdge: '#B48A5C',
    metal: '#5A6478', metalDark: '#3C4456', metalLite: '#818CA2',
    chair: '#72809A', chairLite: '#8B99B0', chairDark: '#4A5468',
    glass: '#D8EFF9', ink: '#3B2B4A'
  };

  /* ══════════════════════════════════════════════════════════
     그리기 도우미
     ══════════════════════════════════════════════════════════ */
  function box(ctx, x, y, w, h, fill) {
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  }
  function rrPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad);
    else {
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
  }
  function rr(ctx, x, y, w, h, r, fill, stroke, lw) {
    rrPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function ell(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function txt(ctx, s, x, y, size, color, align, font) {
    ctx.font = `normal ${size}px ${font || F_TXT}`;
    ctx.fillStyle = color || CL.ink;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = '';
    words.forEach(w => {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  /* 3×5 도트 숫자 (번호표) */
  const DIGIT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111']
  };
  function dotNum(ctx, str, x, y, px, color) {
    let cx = x;
    for (let i = 0; i < String(str).length; i++) {
      const g = DIGIT[String(str)[i]];
      if (!g) { cx += px * 4; continue; }
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          if (g[r][c] === '1') { ctx.fillStyle = color; ctx.fillRect(cx + c * px, y + r * px, px, px); }
        }
      }
      cx += px * 4;
    }
    return cx - x;
  }

  /* ══════════════════════════════════════════════════════════
     벽 · 창문 · 시계 · 게시판 · 출입문 · TV (정적 배경)
     ══════════════════════════════════════════════════════════ */
  function drawWall(g) {
    const wg = g.createLinearGradient(0, 0, 0, CC.FLOOR_TOP);
    wg.addColorStop(0, CL.wallTop);
    wg.addColorStop(1, CL.wallBot);
    g.fillStyle = wg;
    g.fillRect(0, 0, W, CC.FLOOR_TOP);

    /* 벽 패널 이음새 */
    for (let x = 90; x < W; x += 164) {
      g.fillStyle = CL.seam;
      g.fillRect(x, 0, 2, CC.FLOOR_TOP - 18);
    }
    /* 위쪽 LED 라인 조명 */
    const lg = g.createLinearGradient(0, 10, 0, 54);
    lg.addColorStop(0, 'rgba(255,247,224,.0)');
    lg.addColorStop(0.45, 'rgba(255,246,219,.85)');
    lg.addColorStop(1, 'rgba(255,247,224,0)');
    g.fillStyle = lg;
    g.fillRect(0, 10, W, 44);
    g.fillStyle = 'rgba(255,255,245,.95)';
    g.fillRect(0, 30, W, 4);

    /* 걸레받이 */
    g.fillStyle = CL.base;
    g.fillRect(0, CC.FLOOR_TOP - 16, W, 16);
    g.fillStyle = CL.baseLine;
    g.fillRect(0, CC.FLOOR_TOP - 18, W, 3);
  }

  function drawWindow(g) {
    const b = CC.WINDOW;
    /* 창틀 그림자 */
    g.fillStyle = 'rgba(120,104,84,.10)';
    g.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 14);
    /* 바깥 풍경 */
    const sky = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    sky.addColorStop(0, '#8FCCF5');
    sky.addColorStop(0.55, '#C6E9FF');
    sky.addColorStop(1, '#E8F7EC');
    g.fillStyle = sky;
    g.fillRect(b.x, b.y, b.w, b.h);
    /* 구름 */
    g.fillStyle = 'rgba(255,255,255,.92)';
    [[0.22, 0.26, 26, 12], [0.32, 0.30, 20, 10], [0.68, 0.18, 22, 10], [0.76, 0.22, 16, 8]].forEach(c => {
      ell(g, b.x + b.w * c[0], b.y + b.h * c[1], c[2], c[3]);
    });
    /* 나무 · 언덕 */
    g.fillStyle = '#B6DCB0';
    ell(g, b.x + b.w * 0.18, b.y + b.h * 0.92, 46, 26);
    ell(g, b.x + b.w * 0.72, b.y + b.h * 0.95, 56, 28);
    g.fillStyle = '#8FC98B';
    ell(g, b.x + b.w * 0.44, b.y + b.h * 0.86, 22, 16);
    g.fillStyle = '#6F5A3E';
    g.fillRect(b.x + b.w * 0.44 - 2, b.y + b.h * 0.86, 4, 18);
    /* 유리 반사 */
    g.save();
    g.globalAlpha = 0.10;
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.moveTo(b.x + b.w * 0.06, b.y + b.h);
    g.lineTo(b.x + b.w * 0.44, b.y);
    g.lineTo(b.x + b.w * 0.62, b.y);
    g.lineTo(b.x + b.w * 0.24, b.y + b.h);
    g.closePath();
    g.fill();
    g.restore();
    /* 창틀 (흰 프레임 + 가운데 기둥) */
    const f = 7;
    g.fillStyle = '#FFFFFF';
    g.fillRect(b.x, b.y, b.w, f);
    g.fillRect(b.x, b.y + b.h - f, b.w, f);
    g.fillRect(b.x, b.y, f, b.h);
    g.fillRect(b.x + b.w - f, b.y, f, b.h);
    g.fillRect(b.x + b.w / 2 - f / 2, b.y, f, b.h);
    g.fillRect(b.x, b.y + b.h / 2 - f / 3, b.w, f / 1.6);
    g.strokeStyle = 'rgba(150,138,120,.45)';
    g.lineWidth = 1.5;
    g.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
    /* 창턱 + 화분 */
    rr(g, b.x - 10, b.y + b.h, b.w + 20, 13, 4, '#FFFFFF', 'rgba(150,138,120,.35)', 1.5);
    const px = b.x + b.w - 34;
    rr(g, px - 13, b.y + b.h - 6, 26, 20, 5, '#E9A678', 'rgba(120,90,60,.35)', 1.5);
    ell(g, px - 7, b.y + b.h - 12, 10, 8, '#7BC47F');
    ell(g, px + 6, b.y + b.h - 15, 11, 9, '#8FD293');
    ell(g, px, b.y + b.h - 20, 9, 8, '#6FB673');
  }

  function drawClock(g) {
    const cx = 452, cy = 104, r = 27;
    g.fillStyle = 'rgba(120,104,84,.14)';
    ell(g, cx + 1, cy + 3, r, r);
    ell(g, cx, cy, r, r, '#FFFFFF');
    g.strokeStyle = '#B9AE9C'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(cx, cy, r, r, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#4B5568'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI / 6) * i;
      const x1 = cx + Math.cos(a) * (r - 7), y1 = cy + Math.sin(a) * (r - 7);
      const x2 = cx + Math.cos(a) * (r - 4), y2 = cy + Math.sin(a) * (r - 4);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    /* 10시 10분 */
    const ha = -Math.PI / 2 + (10 + 10 / 60) / 12 * TAU;
    const ma = -Math.PI / 2 + (10 / 60) * TAU;
    g.strokeStyle = '#3E4658'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ha) * (r * 0.52), cy + Math.sin(ha) * (r * 0.52)); g.stroke();
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ma) * (r * 0.76), cy + Math.sin(ma) * (r * 0.76)); g.stroke();
    ell(g, cx, cy, 3, 3, '#FF9C7A');
  }

  function drawNoticeBoard(g) {
    const b = CC.BOARDBOARD;
    g.fillStyle = 'rgba(120,104,84,.12)';
    rr(g, b.x - 4, b.y + 4, b.w + 8, b.h + 6, 12);
    rr(g, b.x, b.y, b.w, b.h, 10, '#C89E66', '#A87C46', 3);
    /* 코르크 질감 */
    g.save();
    g.globalAlpha = 0.16;
    for (let i = 0; i < 90; i++) {
      const x = b.x + 8 + Math.random() * (b.w - 16);
      const y = b.y + 8 + Math.random() * (b.h - 16);
      g.fillStyle = Math.random() > 0.5 ? '#8A6236' : '#E6C288';
      g.fillRect(x, y, 2.5, 2.5);
    }
    g.restore();
    /* 게시물 3장 */
    const notes = [
      { x: 0.05, y: 0.10, w: 0.42, h: 0.52, c: '#FFFFFF', line: '#7EC8F2' },
      { x: 0.51, y: 0.14, w: 0.42, h: 0.44, c: '#FFF6DA', line: '#FFB45C' },
      { x: 0.20, y: 0.62, w: 0.58, h: 0.30, c: '#EAFBF1', line: '#5BC79B' }
    ];
    notes.forEach(n => {
      const x = b.x + b.w * n.x, y = b.y + b.h * n.y, w = b.w * n.w, hh = b.h * n.h;
      rr(g, x, y, w, hh, 4, n.c, 'rgba(120,100,70,.35)', 1.2);
      g.fillStyle = n.line;
      g.fillRect(x + 7, y + 7, w - 14, 5);
      g.fillStyle = 'rgba(90,80,70,.35)';
      for (let i = 0; i < 3; i++) g.fillRect(x + 8, y + 20 + i * 9, w - 16 - i * 8, 3);
      ell(g, x + w - 9, y + 9, 3.5, 3.5, '#FF9C7A');
    });
    txt(g, '오늘의 수업', b.x + b.w / 2, b.y - 14, 14, '#7A6A52', 'center', F_TXT);
  }

  function drawDoor(g) {
    const b = CC.DOORBOX;
    /* 오른쪽 코너 — 벽이 살짝 꺾여 보이게 */
    const corner = g.createLinearGradient(W - 46, 0, W, 0);
    corner.addColorStop(0, 'rgba(196,182,162,0)');
    corner.addColorStop(1, 'rgba(178,162,140,.42)');
    g.fillStyle = corner;
    g.fillRect(W - 46, 0, 46, CC.FLOOR_TOP);

    /* 문틀 */
    const f = 9;
    g.fillStyle = 'rgba(110,96,78,.16)';
    rr(g, b.x - 8, b.y - 8, b.w + 16, b.h + 12, 8);
    rr(g, b.x - f, b.y - f, b.w + f * 2, b.h + f + 6, 6, '#E9E2D6', '#BCAF9A', 2);
    /* 문짝 — 유리 도어 */
    const dg = g.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    dg.addColorStop(0, '#E7F5FC');
    dg.addColorStop(0.45, '#CFEAF7');
    dg.addColorStop(1, '#B9DDEF');
    rr(g, b.x, b.y, b.w, b.h, 4, dg, '#8FA3B4', 2);
    /* 유리 반사 */
    g.save();
    rrPath(g, b.x, b.y, b.w, b.h, 4);
    g.clip();
    g.globalAlpha = 0.45;
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.moveTo(b.x - 10, b.y + b.h);
    g.lineTo(b.x + b.w * 0.5, b.y);
    g.lineTo(b.x + b.w * 0.78, b.y);
    g.lineTo(b.x + b.w * 0.18, b.y + b.h);
    g.closePath();
    g.fill();
    g.globalAlpha = 0.3;
    g.beginPath();
    g.moveTo(b.x + b.w * 0.55, b.y + b.h);
    g.lineTo(b.x + b.w * 0.95, b.y);
    g.lineTo(b.x + b.w, b.y + b.h * 0.35);
    g.lineTo(b.x + b.w * 0.78, b.y + b.h);
    g.closePath();
    g.fill();
    g.restore();
    /* 가운데 창살 + 하단 판 */
    g.fillStyle = '#B9C6D2';
    g.fillRect(b.x, b.y + b.h * 0.62, b.w, 5);
    g.fillStyle = '#9FB0C0';
    g.fillRect(b.x, b.y + b.h * 0.92, b.w, 7);
    /* 손잡이 */
    rr(g, b.x + 12, b.y + b.h * 0.40, 7, b.h * 0.22, 3.5, '#8B98A8', '#5E6A7A', 1.5);
    /* 문패 */
    rr(g, b.x + b.w / 2 - 46, b.y - 44, 92, 30, 8, '#FFFFFF', '#C0B49E', 2);
    txt(g, '컴퓨터실', b.x + b.w / 2, b.y - 28, 15, '#4C5A6E', 'center', F_TXT);
    /* 문턱 */
    g.fillStyle = 'rgba(120,105,86,.18)';
    rr(g, b.x - 10, CC.FLOOR_TOP - 4, b.w + 20, 14, 4);
    g.fillStyle = '#CBBCA6';
    g.fillRect(b.x - 6, CC.FLOOR_TOP - 2, b.w + 12, 8);
  }

  function drawTV(g) {
    const b = CC.TV;
    const bz = { x: b.x - 10, y: b.y - 10, w: b.w + 20, h: b.h + 20 };
    /* 벽면 빛 번짐 */
    const glow = g.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 40, b.x + b.w / 2, b.y + b.h / 2, 300);
    glow.addColorStop(0, 'rgba(150,200,255,.20)');
    glow.addColorStop(1, 'rgba(150,200,255,0)');
    g.fillStyle = glow;
    g.fillRect(b.x - 300, b.y - 240, b.w + 600, b.h + 480);
    /* 벽걸이 브라켓 */
    g.fillStyle = '#B9AE9C';
    g.fillRect(b.x + b.w / 2 - 34, b.y + b.h + 10, 68, 12);
    /* 베젤 */
    g.fillStyle = 'rgba(60,50,40,.22)';
    rr(g, bz.x + 3, bz.y + 6, bz.w, bz.h, 10);
    const bg = g.createLinearGradient(0, bz.y, 0, bz.y + bz.h);
    bg.addColorStop(0, '#3A4150');
    bg.addColorStop(0.5, '#232936');
    bg.addColorStop(1, '#1A1F29');
    rr(g, bz.x, bz.y, bz.w, bz.h, 9, bg, '#151A22', 2);
    /* 화면(내용은 매 프레임) */
    g.fillStyle = '#0E1622';
    g.fillRect(b.x, b.y, b.w, b.h);
    /* 베젤 하이라이트 */
    g.fillStyle = 'rgba(255,255,255,.10)';
    g.fillRect(bz.x + 8, bz.y + 2, bz.w - 16, 2);
    ell(g, b.x + b.w / 2, bz.y + bz.h - 4, 4, 2, 'rgba(150,170,200,.55)');
    /* 사운드바 */
    const sb = { x: b.x + 46, y: bz.y + bz.h + 16, w: b.w - 92, h: 16 };
    g.fillStyle = 'rgba(60,50,40,.18)';
    rr(g, sb.x + 2, sb.y + 4, sb.w, sb.h, 8);
    rr(g, sb.x, sb.y, sb.w, sb.h, 8, '#2C323E', '#151A22', 2);
    g.fillStyle = 'rgba(160,175,196,.45)';
    for (let x = sb.x + 10; x < sb.x + sb.w - 8; x += 7) g.fillRect(x, sb.y + 6, 3, 4);
  }

  function drawFloor(g) {
    const top = CC.FLOOR_TOP;
    const fg = g.createLinearGradient(0, top, 0, H);
    fg.addColorStop(0, CL.floorA);
    fg.addColorStop(0.55, CL.floorB);
    fg.addColorStop(1, CL.floorC);
    g.fillStyle = fg;
    g.fillRect(0, top, W, H - top);

    /* 나무 바닥 결 — 가로 줄 */
    for (let y = top + 16; y < H; y += 22) {
      const t = (y - top) / (H - top);
      g.fillStyle = 'rgba(178,146,106,' + (0.08 + 0.10 * t).toFixed(3) + ')';
      g.fillRect(0, y, W, 1.6);
    }
    /* 세로 이음새 (엇갈리게) */
    for (let row = 0, y = top; y < H; row++, y += 22) {
      const off = (row % 2) ? 120 : 0;
      g.fillStyle = 'rgba(178,146,106,.16)';
      for (let x = off; x < W; x += 260) g.fillRect(x, y, 1.6, 22);
    }
    /* 벽 그림자 */
    const sg = g.createLinearGradient(0, top, 0, top + 40);
    sg.addColorStop(0, 'rgba(112,92,68,.22)');
    sg.addColorStop(1, 'rgba(112,92,68,0)');
    g.fillStyle = sg;
    g.fillRect(0, top, W, 40);

    /* 창문 빛 */
    g.save();
    g.globalAlpha = 0.10;
    g.fillStyle = '#FFFDF2';
    g.beginPath();
    g.moveTo(20, top);
    g.lineTo(300, top);
    g.lineTo(420, H);
    g.lineTo(-40, H);
    g.closePath();
    g.fill();
    g.restore();

    /* TV 빛 (바닥 반사) */
    const tg = g.createRadialGradient(750, top + 40, 30, 750, top + 40, 460);
    tg.addColorStop(0, 'rgba(150,200,255,.16)');
    tg.addColorStop(1, 'rgba(150,200,255,0)');
    g.fillStyle = tg;
    g.fillRect(300, top, 900, 480);

    /* 천장 조명이 바닥에 만드는 은은한 빛 웅덩이 */
    [[750, 380, 420], [330, 640, 300], [1160, 640, 300], [750, 900, 460]].forEach(([x, y, r]) => {
      const lg2 = g.createRadialGradient(x, y, 20, x, y, r);
      lg2.addColorStop(0, 'rgba(255,250,232,.16)');
      lg2.addColorStop(1, 'rgba(255,250,232,0)');
      g.fillStyle = lg2;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.55);
      g.translate(-x, -y);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.restore();
    });

    /* 좌우 가장자리 어둡게 */
    const vg = g.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(90,70,50,.10)');
    vg.addColorStop(0.12, 'rgba(90,70,50,0)');
    vg.addColorStop(0.88, 'rgba(90,70,50,0)');
    vg.addColorStop(1, 'rgba(90,70,50,.10)');
    g.fillStyle = vg;
    g.fillRect(0, top, W, H - top);
  }

  /* 화분 (바닥 소품) */
  function drawPlant(g, x, y, s) {
    g.fillStyle = 'rgba(80,60,40,.16)';
    ell(g, x, y + 4 * s, 30 * s, 9 * s);
    rr(g, x - 20 * s, y - 34 * s, 40 * s, 36 * s, 8 * s, '#E3A277', '#B4784F', 3 * s);
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.fillRect(x - 15 * s, y - 30 * s, 6 * s, 26 * s);
    ell(g, x - 10 * s, y - 52 * s, 20 * s, 14 * s, '#69B96D');
    ell(g, x + 12 * s, y - 60 * s, 17 * s, 13 * s, '#7FCB82');
    ell(g, x + 2 * s, y - 76 * s, 15 * s, 13 * s, '#5EA862');
    g.strokeStyle = '#4E8C52';
    g.lineWidth = 2.4 * s;
    g.beginPath(); g.moveTo(x, y - 34 * s); g.lineTo(x - 2 * s, y - 64 * s); g.stroke();
  }

  let bgCv = null;
  function buildBg() {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    drawWall(g);
    drawWindow(g);
    drawClock(g);
    drawNoticeBoard(g);
    drawDoor(g);
    drawFloor(g);
    drawTV(g);
    drawPlant(g, 296, 622, 0.92);
    drawPlant(g, 1462, 372, 1.06);
    return cv;
  }
  S.getBg = function () { if (!bgCv) bgCv = buildBg(); return bgCv; };

  /* ══════════════════════════════════════════════════════════
     대형 TV 화면 (매 프레임)
     ══════════════════════════════════════════════════════════ */
  function drawScreen(ctx, now, st) {
    const b = CC.TV;
    const scr = (st && st.screen) || { mode: 'welcome' };
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();

    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    g.addColorStop(0, '#182742');
    g.addColorStop(0.55, '#121C31');
    g.addColorStop(1, '#0C1424');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);

    /* 은은한 격자 */
    ctx.strokeStyle = 'rgba(140,190,255,.07)';
    ctx.lineWidth = 1;
    for (let x = b.x + 12; x < b.x + b.w; x += 18) {
      ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
    }
    for (let y = b.y + 12; y < b.y + b.h; y += 18) {
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
    }

    /* 왼쪽 코드 라인 (은은한 코딩 화면) */
    ctx.save();
    ctx.globalAlpha = 0.55;
    const codeCols = ['#7FE3C0', '#8FD0F0', '#FFD166', '#FFA9C4', '#BFAEFF'];
    for (let i = 0; i < 9; i++) {
      const y = b.y + 18 + i * 16;
      const w = 24 + ((i * 37) % 58);
      ctx.fillStyle = codeCols[i % codeCols.length];
      ctx.globalAlpha = 0.26;
      ctx.fillRect(b.x + 14, y, w, 6);
      if (i % 2 === 0) ctx.fillRect(b.x + 20 + w, y, 14 + (i * 7) % 20, 6);
    }
    ctx.restore();

    /* 상단 메뉴 바 */
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    ctx.fillRect(b.x, b.y, b.w, 14);
    ['#FF8A7A', '#FFD166', '#7FE3C0'].forEach((c, i) => {
      ell(ctx, b.x + 10 + i * 9, b.y + 7, 3, 3, c);
    });

    function fitSize(text, maxW, size) {
      let s2 = size;
      ctx.font = `800 ${s2}px ${F_TXT}`;
      while (s2 > 9 && ctx.measureText(text).width > maxW) {
        s2 -= 1;
        ctx.font = `800 ${s2}px ${F_TXT}`;
      }
      return s2;
    }
    function center(text, y, size, color, weight) {
      const s2 = fitSize(text, b.w - 90, size);
      ctx.font = `${weight || 800} ${s2}px ${F_TXT}`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 6;
      ctx.fillText(text, b.x + b.w / 2, y);
      ctx.shadowBlur = 0;
    }

    const cx = b.x + b.w / 2;
    if (scr.mode === 'race' || scr.mode === 'race-wait') {
      center('⚡ 타자 대결', b.y + 36, 26, '#8FD0F0');
      if (scr.mode === 'race-wait') {
        const running = scr.phase === 'running';
        const a = running ? 0.85 + 0.15 * Math.abs(Math.sin(now / 420)) : 0.7 + 0.3 * Math.abs(Math.sin(now / 360));
        ctx.globalAlpha = a;
        center(running ? '대결 중!' : '곧 시작!', b.y + b.h * 0.55, 40, '#FFFFFF');
        ctx.globalAlpha = 1;
        const lead = (scr.rank || [])[0];
        const sub = running
          ? (lead && lead.clears ? '현재 1등 ' + lead.name + ' · ' + lead.clears + '개' : '낱말을 쳐서 터뜨려요!')
          : '모두 키보드에 손을 올려요';
        center(sub, b.y + b.h - 26, 15, '#9FD8FF', 700);
      } else if (scr.winner) {
        center('🏆 1등 ' + scr.winner.name, b.y + b.h * 0.48, 30, '#FFD166');
        center('낱말 ' + (scr.winner.clears || 0) + '개 · ' + (scr.winner.score || 0) + '점',
          b.y + b.h * 0.66, 16, '#BFE6FF', 700);
        (scr.rank || []).slice(1, 3).forEach((r, i) => {
          center((i + 2) + '위 ' + r.name + ' ' + (r.clears || 0) + '개',
            b.y + b.h - 30 + i * 0, 14, '#8FD0F0', 700);
        });
      } else {
        center('대결 준비 중…', b.y + b.h * 0.55, 26, '#FFFFFF');
      }
    } else if (scr.mode === 'notice') {
      center('📢 오늘의 공지', b.y + 34, 22, '#FFD166');
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fillRect(b.x + 30, b.y + 50, b.w - 60, 1.5);
      ctx.font = `700 17px ${F_TXT}`;
      const lines = wrap(ctx, scr.notice || '', b.w - 70).slice(0, 4);
      lines.forEach((ln, i) => {
        const s2 = fitSize(ln, b.w - 60, 17);
        ctx.font = `700 ${s2}px ${F_TXT}`;
        ctx.fillStyle = '#F2F8FF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ln, cx, b.y + 78 + i * 26);
      });
    } else {
      /* 환영 인사 */
      const bob = Math.sin(now / 900) * 2;
      center('AI 말랑 컴퓨터 교실', b.y + b.h * 0.40 + bob, 27, '#FFFFFF');
      center('오신 것을 환영합니다!', b.y + b.h * 0.40 + 34 + bob, 22, '#7FE3C0');
      /* 밑줄 */
      ctx.fillStyle = 'rgba(146,224,255,.55)';
      const uw = Math.min(b.w - 90, 210);
      ctx.fillRect(cx - uw / 2, b.y + b.h * 0.40 + 56 + bob, uw, 2);
      /* 오른쪽 반짝이 */
      [[b.x + b.w - 40, b.y + 40], [b.x + 34, b.y + 46]].forEach(([sx, sy], i) => {
        ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(now / 700 + i * 1.4));
        star(ctx, sx, sy, 6, '#FFD166');
        ctx.globalAlpha = 1;
      });
      center((CC.roster && CC.roster.activeClass ? CC.roster.activeClass + ' 교실' : ''), b.y + b.h - 20, 14, '#8FD0F0', 700);
    }

    /* 화면 유리 반사 */
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(b.x + 40, b.y + b.h);
    ctx.lineTo(b.x + b.w * 0.55, b.y);
    ctx.lineTo(b.x + b.w * 0.72, b.y);
    ctx.lineTo(b.x + b.w * 0.3, b.y + b.h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function star(ctx, cx, cy, r, color) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i - Math.PI / 2;
      const rr2 = i % 2 ? r * 0.42 : r;
      const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  /* ══════════════════════════════════════════════════════════
     강의대 (교사 책상 · 모니터 · 마이크)
     ══════════════════════════════════════════════════════════ */
  const POD = { x0: 18, y0: 236, x1: 300, y1: 430 };
  /* 강의대를 통째로 아래로 내립니다 (2026-12-15: 하니쌤 얼굴·이름표가 상단에 걸리지 않게) */
  const POD_DY = CC.PODIUM_DY || 0;
  let podCv = null;
  function buildPodium() {
    const cv = document.createElement('canvas');
    cv.width = POD.x1 - POD.x0;
    cv.height = POD.y1 - POD.y0;
    const g = cv.getContext('2d');
    g.translate(-POD.x0, -POD.y0);

    /* 바닥 그림자 */
    g.fillStyle = 'rgba(90,70,50,.16)';
    ell(g, 152, 416, 128, 18);

    /* 책상 앞면 */
    const fy = 344, fb = 408;
    rr(g, 28, fy, 248, fb - fy, 6, CL.woodMid, CL.woodEdge, 2.5);
    /* 상판 (원근) */
    g.beginPath();
    g.moveTo(36, 318); g.lineTo(268, 318); g.lineTo(284, fy + 2); g.lineTo(20, fy + 2);
    g.closePath();
    g.fillStyle = CL.wood; g.fill();
    g.strokeStyle = CL.woodEdge; g.lineWidth = 2.5; g.stroke();
    /* 상판 하이라이트 */
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.moveTo(44, 322); g.lineTo(260, 322); g.lineTo(266, 330); g.lineTo(38, 330); g.closePath(); g.fill();
    /* 서랍 손잡이 */
    rr(g, 120, fy + 26, 64, 10, 5, '#C79E6E', null, 0);
    /* 다리 */
    g.fillStyle = CL.metal;
    g.fillRect(34, fb - 4, 8, 10);
    g.fillRect(262, fb - 4, 8, 10);

    /* 교사 모니터 */
    rr(g, 176, 250, 78, 62, 6, '#2C3344', '#161B26', 2.5);
    const sg = g.createLinearGradient(0, 254, 0, 308);
    sg.addColorStop(0, '#3D6E96');
    sg.addColorStop(1, '#25506F');
    rr(g, 181, 255, 68, 52, 3, sg, null, 0);
    /* 모니터 속 코드 창 */
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 4; i++) g.fillRect(186, 262 + i * 10, 22 + (i * 13) % 34, 3);
    g.fillStyle = 'rgba(143,224,192,.9)';
    g.fillRect(186, 292, 30, 3);
    /* 받침 */
    g.fillStyle = '#39414F';
    g.fillRect(210, 312, 10, 8);
    rr(g, 194, 318, 42, 6, 3, '#39414F', null, 0);
    /* 모니터 빛 */
    g.save();
    g.globalAlpha = 0.22;
    const mg = g.createRadialGradient(215, 280, 10, 215, 280, 90);
    mg.addColorStop(0, '#BFE6FF'); mg.addColorStop(1, 'rgba(191,230,255,0)');
    g.fillStyle = mg; g.fillRect(120, 200, 200, 200);
    g.restore();

    /* 키보드 */
    rr(g, 78, 326, 76, 18, 3, '#2E3546', '#181D27', 1.8);
    g.fillStyle = 'rgba(200,214,232,.55)';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) g.fillRect(82 + c * 8, 329 + r * 7, 5, 3);
    /* 마우스 */
    ell(g, 166, 336, 7, 9, '#39414F');
    /* 서류 */
    g.save();
    g.translate(66, 318); g.rotate(-0.06);
    rr(g, 0, 0, 34, 24, 2, '#FFFFFF', 'rgba(150,140,120,.5)', 1);
    g.fillStyle = 'rgba(120,140,170,.5)';
    for (let i = 0; i < 3; i++) g.fillRect(4, 5 + i * 5, 24 - i * 5, 2);
    g.restore();
    /* 연필꽂이 */
    rr(g, 112, 296, 16, 26, 4, '#8FD0F0', '#5A9DBE', 1.6);
    g.strokeStyle = '#FFCE4A'; g.lineWidth = 2.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(116, 296); g.lineTo(113, 284); g.stroke();
    g.strokeStyle = '#FF9C7A';
    g.beginPath(); g.moveTo(124, 296); g.lineTo(128, 286); g.stroke();
    /* 마이크 */
    g.fillStyle = '#39414F';
    g.fillRect(42, 300, 4, 44);
    rr(g, 30, 296, 30, 6, 3, '#39414F', null, 0);
    ell(g, 44, 288, 10, 13, '#4A5468');
    g.fillStyle = 'rgba(200,214,232,.45)';
    for (let i = 0; i < 3; i++) g.fillRect(39, 283 + i * 5, 10, 1.5);
    /* 책상 위 이름 카드 */
    rr(g, 176, 384, 74, 20, 4, '#FFFFFF', '#CBBEA8', 1.6);
    return cv;
  }
  S.getPodium = function () { if (!podCv) podCv = buildPodium(); return podCv; };

  /* ══════════════════════════════════════════════════════════
     책상 · 의자 · 번호표
     ══════════════════════════════════════════════════════════ */
  function drawChair(g, x, y, s) {
    g.fillStyle = 'rgba(90,70,50,.13)';
    ell(g, x, y + 10 * s, 27 * s, 6 * s);
    /* 기둥 · 받침 */
    g.fillStyle = CL.metalDark;
    g.fillRect(x - 3 * s, y + 2 * s, 6 * s, 9 * s);
    rr(g, x - 18 * s, y + 9 * s, 36 * s, 5 * s, 2.5 * s, CL.metalDark, null, 0);
    /* 좌판 */
    rr(g, x - 23 * s, y - 9 * s, 46 * s, 12 * s, 5 * s, '#AEB8C7', '#8D98AA', 2 * s);
    /* 등받이 — 책상 뒤로 살짝만 보이는 낮은 패드 */
    const bg = g.createLinearGradient(0, y - 8 * s, 0, y + 6 * s);
    bg.addColorStop(0, '#CDD7E4');
    bg.addColorStop(1, '#A6B1C2');
    rr(g, x - 18 * s, y - 8 * s, 36 * s, 14 * s, 7 * s, bg, '#8D98AA', 1.8 * s);
    g.fillStyle = 'rgba(255,255,255,.30)';
    rr(g, x - 12 * s, y - 6 * s, 24 * s, 3.5 * s, 1.8 * s, null, null, 0);
  }

  function drawPlate(g, x, y, s, num, state) {
    const w = 36 * s, h = 19 * s;
    const fill = state === 'mine' ? '#FF8A73' : (state === 'empty' ? '#DCD5C8' : '#FFFFFF');
    const edge = state === 'mine' ? '#D9614B' : (state === 'empty' ? '#C3BAA9' : '#CDBF9E');
    rr(g, x - w / 2, y - h / 2, w, h, 5 * s, fill, edge, 1.8 * s);
    rr(g, x - w / 2 + 3 * s, y - h / 2 + 3 * s, w - 6 * s, h - 6 * s, Math.max(1, 3.4 * s),
      null, state === 'mine' ? '#FFD8CC' : '#E4D9BE', Math.max(1, 1.2 * s));
    const px = Math.max(1.8, 2.2 * s);
    const str = String(num);
    const tw = str.length * 4 * px - px;
    dotNum(g, str, x - tw / 2, y - 2.5 * px, px,
      state === 'mine' ? '#FFFFFF' : (state === 'empty' ? '#9A9080' : '#4A3F5C'));
  }

  /* ── 2인용 책상 — 가로로 긴 책상 하나에 PC(모니터·키보드·마우스) 2대 ──
     2026-12-15: 상판·앞판·다리를 두껍게, PC 를 1.8배 큼직하게 다시 그렸습니다.
     세로 위치는 좌석 y 기준 (y = 의자에 앉은 발 높이) —
       상판 뒤 -2 · 상판 앞 +38 · 앞판 +36~+58 · 다리 끝 +74
       모니터 -22~+18 (높이 40) · 키보드 +22~+34 · 번호표 -2(모니터 아래) */
  const DK = {
    topBack: -2, topFront: 38,
    apronTop: 36, apronBottom: 58,
    legBottom: 74, shadow: 76,
    monTop: -22, monH: 40, monW: 58,
    plateY: -2
  };
  function drawDeskPair(g, cx, y, s, seats) {
    const hw = CC.DESK_HALF * s;                       /* 상판 절반 폭 */
    const topY = y + DK.topBack * s, botY = y + DK.topFront * s;
    const apronY = y + DK.apronTop * s, apronB = y + DK.apronBottom * s;
    const legB = y + DK.legBottom * s;

    /* 책상 그림자 */
    g.fillStyle = 'rgba(90,70,50,.16)';
    ell(g, cx, y + DK.shadow * s, hw * 1.02, 7 * s);

    /* 다리 — 양 끝·가운데 4개 + 가로 연결대 */
    g.fillStyle = CL.metal;
    [-hw + 12 * s, -hw * 0.34, hw * 0.34, hw - 12 * s].forEach(dx => {
      g.fillRect(cx + dx - 4 * s, apronY + 16 * s, 8 * s, legB - apronY - 16 * s);
    });
    g.fillStyle = CL.metalDark;
    g.fillRect(cx - hw + 12 * s, legB - 11 * s, (hw - 12 * s) * 2, 3 * s);
    /* 발밑 받침 */
    [-hw + 6 * s, hw - 6 * s].forEach(dx => {
      rr(g, cx + dx - 9 * s, legB - 4 * s, 18 * s, 4.5 * s, 2 * s, CL.metalDark, null, 0);
    });

    /* 앞판 (책상 앞 두꺼운 옆면) */
    const pg2 = g.createLinearGradient(0, apronY, 0, apronB);
    pg2.addColorStop(0, '#C79463');
    pg2.addColorStop(0.22, CL.woodMid);
    pg2.addColorStop(1, '#D3A876');
    rr(g, cx - hw - 5 * s, apronY, (hw + 5 * s) * 2, apronB - apronY, 4 * s, pg2, CL.woodEdge, 2.4 * s);
    /* 앞판 아래 그늘 */
    g.fillStyle = 'rgba(120,86,52,.20)';
    g.fillRect(cx - hw - 5 * s, apronB - 6 * s, (hw + 5 * s) * 2, 5 * s);

    /* 상판 (원근 사다리꼴 — 뒤보다 앞이 조금 넓습니다) */
    g.beginPath();
    g.moveTo(cx - hw, topY);
    g.lineTo(cx + hw, topY);
    g.lineTo(cx + hw + 7 * s, botY);
    g.lineTo(cx - hw - 7 * s, botY);
    g.closePath();
    const wg = g.createLinearGradient(cx, topY, cx, botY);
    wg.addColorStop(0, '#F3DDBC');
    wg.addColorStop(0.35, '#F7E3C6');
    wg.addColorStop(1, CL.woodMid);
    g.fillStyle = wg;
    g.fill();
    g.strokeStyle = CL.woodEdge;
    g.lineWidth = 2.4 * s;
    g.stroke();
    /* 상판 하이라이트 (뒤 모서리) */
    g.fillStyle = 'rgba(255,255,255,.34)';
    g.beginPath();
    g.moveTo(cx - hw + 9 * s, topY + 2.5 * s);
    g.lineTo(cx + hw - 9 * s, topY + 2.5 * s);
    g.lineTo(cx + hw - 5 * s, topY + 8 * s);
    g.lineTo(cx - hw + 5 * s, topY + 8 * s);
    g.closePath();
    g.fill();
    /* 나뭇결 */
    g.strokeStyle = 'rgba(150,104,62,.14)';
    g.lineWidth = 1.1 * s;
    for (let i = 1; i <= 4; i++) {
      const yy = topY + (botY - topY) * (i / 5);
      g.beginPath();
      g.moveTo(cx - hw + 6 * s, yy);
      g.lineTo(cx + hw - 6 * s, yy);
      g.stroke();
    }
    /* 상판 앞 모서리 마감 (밝은 띄) */
    g.fillStyle = 'rgba(255,252,240,.58)';
    g.fillRect(cx - hw - 6.4 * s, botY - 2.2 * s, (hw + 6.4 * s) * 2, 2.6 * s);

    /* 자리마다 — 모니터 · 키보드 · 마우스 */
    seats.forEach(seat => {
      const dir = seat.side === 0 ? -1 : 1;      /* 바깥쪽을 향해 놓습니다 */
      const mx = seat.x + dir * 6 * s;
      const mTop = y + DK.monTop * s, mBot = mTop + DK.monH * s;

      /* 모니터 받침 — 목 + 넓은 발 */
      g.fillStyle = CL.metalDark;
      g.fillRect(mx - 3.5 * s, mBot - 2 * s, 7 * s, 8 * s);
      ell(g, mx, mBot + 6 * s, 15 * s, 3.6 * s, CL.metalDark);

      /* 모니터 본체 (58 × 40) */
      g.fillStyle = 'rgba(40,34,30,.18)';
      rr(g, mx - 29 * s + 2 * s, mTop + 3 * s, 58 * s, 40 * s, 5 * s, '#2A2E38');
      rr(g, mx - 29 * s, mTop, 58 * s, 40 * s, 5 * s, '#2F3646', '#151A22', 2 * s);
      const sg = g.createLinearGradient(0, mTop + 3 * s, 0, mTop + 34 * s);
      sg.addColorStop(0, '#6EA6CC');
      sg.addColorStop(0.55, '#4A83AC');
      sg.addColorStop(1, '#2C5878');
      rr(g, mx - 25 * s, mTop + 3 * s, 50 * s, 32 * s, 3 * s, sg, null, 0);
      /* 화면 속 코드 줄 */
      g.fillStyle = 'rgba(214,240,255,.72)';
      g.fillRect(mx - 21 * s, mTop + 6 * s, 15 * s, 3 * s);
      g.fillRect(mx - 21 * s, mTop + 11 * s, 24 * s, 3 * s);
      g.fillStyle = 'rgba(160,255,220,.9)';
      g.fillRect(mx + 7 * s, mTop + 11 * s, 9 * s, 3 * s);
      /* 화면 반사 + 베젤 하이라이트 */
      g.save();
      g.globalAlpha = 0.16;
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.moveTo(mx - 22 * s, mTop + 31 * s);
      g.lineTo(mx - 4 * s, mTop + 4 * s);
      g.lineTo(mx + 6 * s, mTop + 4 * s);
      g.lineTo(mx - 12 * s, mTop + 31 * s);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fillRect(mx - 26 * s, mTop + 0.8 * s, 52 * s, 2.4 * s);
      /* 전원 램프 */
      ell(g, mx + 24 * s, mBot - 4 * s, 1.8 * s, 1.8 * s, '#7FE3C0');

      /* 키보드 (42 × 12) */
      const kx = seat.x + dir * 3 * s;
      rr(g, kx - 21 * s, y + 22 * s, 42 * s, 12 * s, 2.4 * s, '#39414F', '#1B2029', 1.3 * s);
      g.fillStyle = 'rgba(205,218,234,.55)';
      for (let r0 = 0; r0 < 3; r0++) {
        for (let c0 = 0; c0 < 11; c0++) {
          g.fillRect(kx - 17.5 * s + c0 * 3.4 * s, y + 24 * s + r0 * 3.2 * s, 2.5 * s, 1.6 * s);
        }
      }
      g.fillStyle = 'rgba(205,218,234,.35)';
      g.fillRect(kx - 8 * s, y + 24 * s + 3 * 3.2 * s, 16 * s, 1.6 * s);
      /* 마우스 */
      ell(g, seat.x + dir * 27 * s, y + 28 * s, 4.6 * s, 5.6 * s, '#3D4657');
      g.strokeStyle = 'rgba(20,24,32,.6)';
      g.lineWidth = 1 * s;
      g.beginPath();
      g.moveTo(seat.x + dir * 27 * s, y + 23 * s);
      g.lineTo(seat.x + dir * 27 * s, y + 26 * s);
      g.stroke();
    });

    /* 가운데 — 상판 위의 작은 겁통 (아기자기한 소품) */
    rr(g, cx - 6 * s, y + 18 * s, 12 * s, 14 * s, 3 * s, '#8FD0F0', '#4E92B4', 1.5 * s);
    g.strokeStyle = '#FFCE4A'; g.lineWidth = 2 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 2 * s, y + 18 * s); g.lineTo(cx - 4.5 * s, y + 6 * s); g.stroke();
    g.strokeStyle = '#FF9C7A';
    g.beginPath(); g.moveTo(cx + 2 * s, y + 18 * s); g.lineTo(cx + 5 * s, y + 7 * s); g.stroke();

    /* 번호표 — 자리마다 모니터 아래쪽에 붙은 이름표 (멀리서도 번호가 보이게) */
    seats.forEach(seat => {
      const dir2 = seat.side === 0 ? -1 : 1;
      drawPlate(g, seat.x + dir2 * 6 * s, y + DK.plateY * s, s, seat.num, seat.state);
    });
  }

  /* ── 한 줄(6행 중 한 줄) 레이어 ────────────────────────── */
  function buildRowLayer(rowIdx) {
    const seats = CC.SEATS.filter(s => s.row === rowIdx);
    const s0 = seats[0].s;
    const top = seats[0].y - 110 * s0;
    const bottom = seats[0].y + 88 * s0;
    const mk = () => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = Math.ceil(bottom - top);
      const g = cv.getContext('2d');
      g.translate(0, -top);
      return { canvas: cv, ctx: g };
    };
    const A = mk(), B = mk();
    /* 분단별 2인용 책상 — 한 책상의 두 자리를 한 번에 그립니다 */
    const desks = [];
    seats.forEach(seat => {
      let d = desks.find(o => o.cx === seat.deskCx);
      if (!d) { d = { cx: seat.deskCx, seats: [] }; desks.push(d); }
      const occupied = !S.occupied || S.occupied.has(seat.num);
      const mine = S.meNum === seat.num;
      d.seats.push({
        x: seat.x, num: seat.num, side: seat.side,
        state: mine ? 'mine' : (occupied ? 'on' : 'empty')
      });
    });
    desks.forEach(d => drawDeskPair(B.ctx, d.cx, seats[0].y, s0, d.seats));
    /* 의자 — 책상에 가려 보이지 않게 뒤쪽에만 그립니다 (빈자리가 어색하지 않도록) */
    seats.forEach(seat => drawChair(A.ctx, seat.x, seat.y + 14 * seat.s, seat.s * 0.92));
    return { chair: A, desk: B, top };
  }

  S.layers = [];
  S.occupied = null;
  S.meNum = 0;

  S.build = function (occupiedSet, meNum, dynamic) {
    if (occupiedSet !== undefined) S.occupied = occupiedSet;
    if (meNum !== undefined) S.meNum = meNum || 0;
    S.dynamic = dynamic !== false;
    S.layers = CC.ROW_DEF.map((r, i) => buildRowLayer(i));
  };
  S.invalidate = function () { S.layers = []; bgCv = null; podCv = null; };

  /* ══════════════════════════════════════════════════════════
     학생 · 걷는 사람 · 선생님
     ══════════════════════════════════════════════════════════ */
  const SEAT_STU_H = 126;      /* 앉은 학생 키 (좌석 배율 곱) */
  const SEAT_STU_FOOT = 38;    /* 좌석 기준 발 높이 */

  function poseOf(p, now) {
    let pose = 'stand', bob = 0;
    if (p.anim && p.anim.life < p.anim.dur) {
      const t = p.anim.life / p.anim.dur;
      if (p.anim.type === 'clap') { pose = 'clap'; bob = -Math.abs(Math.sin(p.anim.life * 14)) * 4; }
      else if (p.anim.type === 'jump') { pose = 'stand'; bob = -Math.sin(t * Math.PI) * 16; }
      else if (p.anim.type === 'hand') { pose = 'raise'; bob = -Math.sin(Math.min(1, t * 5) * Math.PI / 2) * 4; }
      else if (p.anim.type === 'hi') { pose = 'wave'; }
    }
    return { pose, bob };
  }

  function drawSeated(ctx, p, now) {
    const seat = CC.seat(p.num);
    if (!seat) return;
    const s = seat.s;
    const a = poseOf(p, now);
    const idle = Math.sin(now / 1200 + p.num * 1.7) * 1.1 * s;
    const h = SEAT_STU_H * s;
    CC.avatar.draw(ctx, {
      x: seat.x, y: seat.y + SEAT_STU_FOOT * s + idle + a.bob * s,
      h, v: p.v, pose: a.pose, dir: 'front', shadow: false
    });
    if (p.showName) {
      S.drawName(ctx, seat.x, seat.y - h * 0.86, p.name,
        { bg: p.isMe ? '#FFF0B8' : CC.avatar.plate(p.v), size: 12 });
    }
  }

  function scaleAt(y) {
    return CC.clamp(0.72 + (y - 340) / (1000 - 340) * 0.30, 0.70, 1.06);
  }
  S.scaleAt = scaleAt;

  function drawWalker(ctx, p, now) {
    const s = scaleAt(p.y);
    const a = poseOf(p, now);
    let bob = a.bob * s;
    const walking = p.target || p.walk;
    const t = now / 1000;
    if (walking) bob += Math.abs(Math.sin(now / 130)) * -2.5 * s;
    if (p.teacher) {
      /* 선생님이 걸어 다닐 때도 하니쌤 PNG 그대로 */
      CC.art.shadow(ctx, p.x, p.y + 3, 34 * s, 9 * s, 0.22);
      CC.art.draw(ctx, 'teacher', p.x, p.y + bob, { h: 172 * s, anchor: 'bottom' });
    } else {
      CC.avatar.draw(ctx, {
        x: p.x, y: p.y + bob, h: CC.avatar.H * s, v: p.v,
        pose: walking ? 'walk' : a.pose,
        dir: p.dir === 'back' ? 'back' : 'front',
        t, shadow: true
      });
    }
    if (p.isMe) {
      const ay = p.y - CC.avatar.H * s - 10 - Math.sin(now / 320) * 4;
      ctx.beginPath();
      ctx.moveTo(p.x - 8, ay);
      ctx.lineTo(p.x + 8, ay);
      ctx.lineTo(p.x, ay + 11);
      ctx.closePath();
      ctx.fillStyle = '#FFCE4A';
      ctx.fill();
      ctx.strokeStyle = CL.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (p.showName) {
      S.drawName(ctx, p.x, p.y + 20, p.name, { bg: p.isMe ? '#FFF0B8' : CC.avatar.plate(p.v), size: 12 });
    }
  }

  const TEACHER_H = 178;
  function drawTeacher(ctx, now, t) {
    const x = CC.TEACHER.x, y = CC.TEACHER.y;
    const bob = Math.sin(now / 1000) * 1.4;
    /* 하니쌤 — 귀여운 teacher_front.png 그대로 */
    CC.art.shadow(ctx, x, y + 4, 40, 11, 0.22);
    CC.art.draw(ctx, 'teacher', x, y + bob, { h: TEACHER_H, anchor: 'bottom' });
    S.drawName(ctx, x, y - TEACHER_H - 10,
      t.name || ((CC.settings && CC.settings.teacherName ? CC.settings.teacherName : '하니쌤') + ' 선생님'),
      { bg: '#FFF0B8', size: 13 });
  }

  /* ══════════════════════════════════════════════════════════
     말풍선 · 이름표
     ══════════════════════════════════════════════════════════ */
  S.drawBubble = function (ctx, x, y, text, opts) {
    const o = opts || {};
    const size = o.size || 15;
    ctx.font = `800 ${size}px ${F_TXT}`;
    const tw = ctx.measureText(text).width;
    const padX = 11, padY = 7;
    const w = tw + padX * 2, h = size + padY * 2;
    const bx = Math.round(x - w / 2), by = Math.round(y - h);
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.beginPath();
    ctx.moveTo(x - 7, by + h - 2);
    ctx.lineTo(x + 7, by + h - 2);
    ctx.lineTo(x, by + h + 9);
    ctx.closePath();
    ctx.fillStyle = o.bg || '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = CL.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    rr(ctx, bx, by, w, h, 9, o.bg || '#FFFFFF', CL.ink, 2);
    ctx.fillStyle = o.color || CL.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${size}px ${F_TXT}`;
    ctx.fillText(text, x, by + h / 2 + 1);
    ctx.restore();
  };

  S.drawName = function (ctx, x, y, name, opts) {
    const o = opts || {};
    const size = o.size || 12;
    ctx.font = `800 ${size}px ${F_TXT}`;
    const w = ctx.measureText(name).width + 16;
    const h = size + 9;
    rr(ctx, x - w / 2, y - h / 2, w, h, 6, o.bg || '#FFFFFF', CL.ink, 1.8);
    ctx.fillStyle = o.color || CL.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${size}px ${F_TXT}`;
    ctx.fillText(name, x, y + 1);
  };

  /* ══════════════════════════════════════════════════════════
     반짝이 · 먼지
     ══════════════════════════════════════════════════════════ */
  S.particles = [];
  S.spawnSparkle = function (x, y, n, opts) {
    const o = opts || {};
    for (let i = 0; i < (n || 14); i++) {
      const a = CC.rand(0, TAU);
      const sp = CC.rand(20, 110);
      S.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
        life: 0, max: CC.rand(0.55, 1.2), r: CC.rand(3, 5),
        color: o.color || CC.pick(['#FFCE4A', '#6EE2B2', '#78CEFF', '#FF9CC0', '#FFFFFF'])
      });
    }
  };
  S.updateParticles = function (dt) {
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life += dt;
      if (p.life > p.max) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 150 * dt; p.vx *= 0.98;
    }
  };
  function drawParticles(ctx) {
    S.particles.forEach(p => {
      const t = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      const r = Math.max(2, p.r * (1 - t * 0.5));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r);
      ctx.restore();
    });
  }

  const MOTES = [];
  for (let i = 0; i < 18; i++) {
    MOTES.push({ x: CC.rand(120, W - 120), y: CC.rand(320, 960), r: CC.rand(1.6, 3), ph: CC.rand(0, TAU), sp: CC.rand(4, 12) });
  }
  function drawMotes(ctx, now) {
    ctx.save();
    MOTES.forEach(m => {
      const y = m.y - ((now * 0.004 * m.sp) % 80);
      const x = m.x + Math.sin(now / 2400 + m.ph) * 10;
      ctx.globalAlpha = 0.10 + 0.16 * Math.abs(Math.sin(now / 1100 + m.ph));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, m.r, m.r);
    });
    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════
     메인 렌더
     ══════════════════════════════════════════════════════════ */
  S.render = function (ctx, now, st) {
    const players = st.players || [];
    const teacher = st.teacher;

    ctx.drawImage(S.getBg(), 0, 0, W, H);
    drawScreen(ctx, now, st);
    drawMotes(ctx, now);

    if (!S.layers.length) S.build();

    /* ① 맨 안쪽(뒤) 줄보다 더 뒤에 서 있는 사람 */
    players.forEach(p => { if (!p.seated && p.depth === 0) drawWalker(ctx, p, now); });

    /* 선생님 + 강의대 */
    if (teacher) drawTeacher(ctx, now, teacher);
    const pod = S.getPodium();
    ctx.drawImage(pod, POD.x0, POD.y0 + POD_DY);

    /* ② 줄 하나씩: 의자 → 앉은 학생 → 책상 → 그 앞을 걷는 사람 */
    for (let r = 0; r < S.layers.length; r++) {
      const layer = S.layers[r];
      if (layer) ctx.drawImage(layer.chair.canvas, 0, layer.top);
      players.forEach(p => {
        if (p.seated && p.seatRow === r) drawSeated(ctx, p, now);
      });
      if (layer) ctx.drawImage(layer.desk.canvas, 0, layer.top);
      players.forEach(p => {
        if (p.seated || p.depth !== r + 1) return;
        drawWalker(ctx, p, now);
      });
    }
    players.forEach(p => {
      if (p.seated || p.depth !== S.layers.length) return;
      drawWalker(ctx, p, now);
    });

    /* ③ 말풍선 */
    players.forEach(p => {
      if (!p.bubble || !p.bubble.text) return;
      const b = p.bubble;
      const alpha = CC.clamp(b.life / 0.18, 0, 1) * CC.clamp((b.ttl - b.life) / 0.3, 0, 1);
      if (alpha <= 0) return;
      const s = p.seated ? 1 : scaleAt(p.y);
      const yy = p.y - (p.seated ? 150 : 130) * s + (b.life < 0.18 ? (0.18 - b.life) * 40 : 0);
      S.drawBubble(ctx, p.x, yy, b.text, { alpha, size: b.size || 15 });
    });

    drawParticles(ctx);

    /* ④ 가장자리 비네트 */
    const vg = ctx.createRadialGradient(750, 620, 420, 750, 620, 980);
    vg.addColorStop(0, 'rgba(40,30,20,0)');
    vg.addColorStop(1, 'rgba(40,26,12,.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  };

  S.hitPlayer = function (wx, wy, players) {
    let best = null, bestD = 1e9;
    players.forEach(p => {
      const s = p.seated ? 1 : scaleAt(p.y);
      const dx = Math.abs(wx - p.x), dy = wy - (p.y - 55 * s);
      if (dx < 32 * s && Math.abs(dy) < 60 * s) {
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = p; }
      }
    });
    return best;
  };
})();
