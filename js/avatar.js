/* ══════════════════════════════════════════════════════════════
   avatar.js — v4 파츠 아바타
   · stu01~08 고정 PNG 대신 캔버스에 직접 그리는 카툰 캐릭터
   · 얼굴(피부톤 + 표정) · 머리(스타일 + 색) · 옷(스타일 + 색)
     · 신발(스타일 + 색) · 악세사리(머리장식 · 안경 · 가방 · 이름표 색)
   · 앞모습 / 뒷모습 / 걷기 / 앉기 / 박수 / 인사 / 손들기
   · 예전 저장값({sp,hat,glasses,plate} · {face,hair,shirt,style})도
     AV.norm 이 새 파츠로 자동 변환합니다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const AV = (CC.avatar = {});
  const TAU = Math.PI * 2;
  const INK = '#3A2A48';

  /* ══════════════════════════════════════════════════════════
     파츠 목록
     ══════════════════════════════════════════════════════════ */

  /* ① 얼굴 — 피부톤 6 */
  AV.SKINS = [
    { id: 'peach', name: '복숭아', c: '#FFE2C6', d: '#EDB98F' },
    { id: 'sand', name: '살구', c: '#FFD3A8', d: '#E2A774' },
    { id: 'honey', name: '꿀', c: '#F5C08C', d: '#D79A62' },
    { id: 'amber', name: '앰버', c: '#E0A76C', d: '#B77C44' },
    { id: 'cocoa', name: '코코아', c: '#B98052', d: '#8F5A32' },
    { id: 'choco', name: '초코', c: '#8B5A34', d: '#63391D' }
  ];
  /* ① 얼굴 — 표정 6 */
  AV.FACES = [
    { id: 'basic', name: '기본' },
    { id: 'smile', name: '웃음' },
    { id: 'sparkle', name: '반짝눈' },
    { id: 'wink', name: '윙크' },
    { id: 'surprise', name: '놀람' },
    { id: 'sleepy', name: '졸림' }
  ];

  /* ② 머리 — 스타일 8 */
  AV.HAIRS = [
    { id: 'bob', name: '단발' },
    { id: 'long', name: '긴머리' },
    { id: 'short', name: '숏컷' },
    { id: 'twin', name: '양갈래' },
    { id: 'wave', name: '웨이브' },
    { id: 'pony', name: '포니테일' },
    { id: 'bang', name: '뱅헤어' },
    { id: 'bun', name: '올림머리' }
  ];
  /* ② 머리 — 색 8 */
  AV.HAIR_COLORS = [
    { id: 'black', name: '흑발', c: '#2C2434', d: '#1A1421' },
    { id: 'dbrown', name: '흑갈색', c: '#4B3324', d: '#33200F' },
    { id: 'brown', name: '갈색', c: '#7B4B27', d: '#5A3315' },
    { id: 'chest', name: '밤색', c: '#B47A3C', d: '#8C5622' },
    { id: 'blond', name: '금발', c: '#F1C978', d: '#CFA149' },
    { id: 'red', name: '적갈색', c: '#A8453A', d: '#7C2A22' },
    { id: 'pink', name: '분홍', c: '#F09CBB', d: '#CF6D92' },
    { id: 'lav', name: '라벤더', c: '#9E8AD8', d: '#7A66B8' }
  ];

  /* ③ 옷 — 스타일 6 */
  AV.OUTFITS = [
    { id: 'hoodie', name: '후드티' },
    { id: 'shirt', name: '셔츠·니트' },
    { id: 'overall', name: '멜빵' },
    { id: 'track', name: '체육복' },
    { id: 'dress', name: '원피스' },
    { id: 'coat', name: '가디건' }
  ];
  /* ③ 옷 — 색 8 */
  AV.OUTFIT_COLORS = [
    { id: 'sky', name: '하늘', c: '#8FD0F0', d: '#5FA9CE' },
    { id: 'mint', name: '민트', c: '#8FE0C0', d: '#5BB795' },
    { id: 'cream', name: '크림', c: '#FBEDD3', d: '#E0CCA9' },
    { id: 'coral', name: '코랄', c: '#FF9C86', d: '#E0745C' },
    { id: 'lav', name: '라벤더', c: '#BFAEFF', d: '#9A85DC' },
    { id: 'yellow', name: '노랑', c: '#FFD166', d: '#DEAC3C' },
    { id: 'gray', name: '회색', c: '#C6CDD8', d: '#9EA6B4' },
    { id: 'navy', name: '남색', c: '#4C5C82', d: '#35415F' }
  ];

  /* ④ 신발 — 스타일 5 */
  AV.SHOES = [
    { id: 'sneakers', name: '운동화' },
    { id: 'boots', name: '부츠' },
    { id: 'slipon', name: '슬립온' },
    { id: 'maryjane', name: '메리제인' },
    { id: 'crocs', name: '크록스' }
  ];
  /* ④ 신발 — 색 6 */
  AV.SHOE_COLORS = [
    { id: 'white', name: '흰색', c: '#FFFFFF', d: '#DDE2EA' },
    { id: 'black', name: '검정', c: '#43414F', d: '#2B2937' },
    { id: 'red', name: '빨강', c: '#F0654F', d: '#C94A38' },
    { id: 'blue', name: '파랑', c: '#5B8DEF', d: '#3C6AC4' },
    { id: 'yellow', name: '노랑', c: '#F5C63C', d: '#D4A526' },
    { id: 'pink', name: '분홍', c: '#F9A8C0', d: '#DA7E9C' }
  ];

  /* ⑤ 악세사리 */
  AV.HATS = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'ribbon', name: '리본', ico: '🎀' },
    { id: 'crown', name: '왕관', ico: '👑' },
    { id: 'star', name: '별핀', ico: '⭐' },
    { id: 'cat', name: '고양이귀', ico: '🐱' },
    { id: 'bunny', name: '토끼귀', ico: '🐰' }
  ];
  AV.GLASSES = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'round', name: '동글안경', ico: '👓' },
    { id: 'sun', name: '선글라스', ico: '🕶️' }
  ];
  AV.BAGS = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'backpack', name: '백팩', ico: '🎒' },
    { id: 'cross', name: '크로스백', ico: '👜' },
    { id: 'tote', name: '손가방', ico: '🛍️' }
  ];
  AV.PLATES = [
    { id: 'cream', name: '크림', color: '#FFFAEC' },
    { id: 'gold', name: '노랑', color: '#FFF0B8' },
    { id: 'pink', name: '분홍', color: '#FFD9E6' },
    { id: 'sky', name: '하늘', color: '#D6EEFF' },
    { id: 'mint', name: '민트', color: '#D9FBE8' },
    { id: 'lav', name: '보라', color: '#E8DEFF' }
  ];

  function ids(list) { return list.map(o => o.id); }
  function byId(list, id) { return list.find(o => o.id === id) || list[0]; }
  const SKIN_IDS = ids(AV.SKINS), FACE_IDS = ids(AV.FACES), HAIR_IDS = ids(AV.HAIRS),
    HCOL_IDS = ids(AV.HAIR_COLORS), OUTFIT_IDS = ids(AV.OUTFITS), OCOL_IDS = ids(AV.OUTFIT_COLORS),
    SHOE_IDS = ids(AV.SHOES), SCOL_IDS = ids(AV.SHOE_COLORS), HAT_IDS = ids(AV.HATS),
    GLASS_IDS = ids(AV.GLASSES), BAG_IDS = ids(AV.BAGS), PLATE_IDS = ids(AV.PLATES);

  /* ══════════════════════════════════════════════════════════
     데이터 — 기본값 · 정규화(구버전 호환)
     ══════════════════════════════════════════════════════════ */
  /* 예전 stu01~08 스프라이트를 그대로 쓰던 학생이 쓰던 파츠 조합 */
  const PRESETS = [
    { skin: 'peach', face: 'sparkle', hair: 'short', hairColor: 'black', outfit: 'hoodie', outfitColor: 'sky', shoes: 'sneakers', shoeColor: 'white' },
    { skin: 'sand', face: 'smile', hair: 'bob', hairColor: 'dbrown', outfit: 'shirt', outfitColor: 'cream', shoes: 'slipon', shoeColor: 'black' },
    { skin: 'peach', face: 'basic', hair: 'bang', hairColor: 'brown', outfit: 'shirt', outfitColor: 'mint', shoes: 'sneakers', shoeColor: 'white' },
    { skin: 'honey', face: 'smile', hair: 'twin', hairColor: 'black', outfit: 'dress', outfitColor: 'coral', shoes: 'maryjane', shoeColor: 'white' },
    { skin: 'amber', face: 'wink', hair: 'pony', hairColor: 'chest', outfit: 'track', outfitColor: 'navy', shoes: 'sneakers', shoeColor: 'blue' },
    { skin: 'sand', face: 'surprise', hair: 'wave', hairColor: 'blond', outfit: 'coat', outfitColor: 'lav', shoes: 'boots', shoeColor: 'black' },
    { skin: 'peach', face: 'basic', hair: 'bun', hairColor: 'black', outfit: 'overall', outfitColor: 'sky', shoes: 'crocs', shoeColor: 'yellow' },
    { skin: 'cocoa', face: 'sparkle', hair: 'long', hairColor: 'dbrown', outfit: 'hoodie', outfitColor: 'yellow', shoes: 'sneakers', shoeColor: 'red' }
  ];

  AV.default = function () {
    return {
      skin: 'peach', face: 'basic', hair: 'bob', hairColor: 'brown',
      outfit: 'hoodie', outfitColor: 'sky', shoes: 'sneakers', shoeColor: 'white',
      hat: 'none', glasses: 'none', bag: 'none', plate: 'cream'
    };
  };

  function pick(id, list, fallback) {
    return id != null && list.indexOf(id) >= 0 ? id : fallback;
  }

  AV.norm = function (v) {
    const def = AV.default();
    if (!v || typeof v !== 'object') return def;
    const out = Object.assign({}, def);

    if (v.sp != null && v.hair == null && v.skin == null) {
      /* 구버전 ①: {sp:1~8, hat, glasses, plate} — 예전 스프라이트를 파츠로 변환 */
      const p = PRESETS[(CC.clamp(Math.round(v.sp) || 1, 1, 8) - 1)];
      Object.assign(out, p);
    } else if (v.skin == null && v.hair != null) {
      /* 구버전 ②: {face:0~5, hair:0~5, shirt:0~7, style:0~3} (옛 데모 친구) */
      out.face = AV.FACES[Math.abs(v.face | 0) % AV.FACES.length].id;
      out.hair = AV.HAIRS[Math.abs(v.hair | 0) % AV.HAIRS.length].id;
      out.outfitColor = AV.OUTFIT_COLORS[Math.abs(v.shirt | 0) % AV.OUTFIT_COLORS.length].id;
      out.outfit = AV.OUTFITS[Math.abs(v.style | 0) % AV.OUTFITS.length].id;
      out.hairColor = AV.HAIR_COLORS[Math.abs((v.hair | 0) + 1) % AV.HAIR_COLORS.length].id;
    } else {
      out.skin = pick(v.skin, SKIN_IDS, def.skin);
      out.face = pick(v.face, FACE_IDS, def.face);
      out.hair = pick(v.hair, HAIR_IDS, def.hair);
      out.hairColor = pick(v.hairColor, HCOL_IDS, def.hairColor);
      out.outfit = pick(v.outfit, OUTFIT_IDS, def.outfit);
      out.outfitColor = pick(v.outfitColor, OCOL_IDS, def.outfitColor);
      out.shoes = pick(v.shoes, SHOE_IDS, def.shoes);
      out.shoeColor = pick(v.shoeColor, SCOL_IDS, def.shoeColor);
    }
    out.hat = pick(v.hat, HAT_IDS, 'none');
    out.glasses = pick(v.glasses, GLASS_IDS, 'none');
    out.bag = pick(v.bag, BAG_IDS, 'none');
    out.plate = pick(v.plate, PLATE_IDS, 'cream');
    return out;
  };

  /* 같은 아바타인지 비교할 때 쓰는 서명 */
  AV.sig = function (v) {
    const n = AV.norm(v);
    return [n.skin, n.face, n.hair, n.hairColor, n.outfit, n.outfitColor,
      n.shoes, n.shoeColor, n.hat, n.glasses, n.bag, n.plate].join('|');
  };

  /* 데모 친구 — 번호/순서로 자연스럽게 다른 파츠 배정 */
  AV.demo = function (i) {
    const n = Math.abs(i | 0);
    return AV.norm({
      skin: AV.SKINS[n % AV.SKINS.length].id,
      face: AV.FACES[(n * 3 + 1) % AV.FACES.length].id,
      hair: AV.HAIRS[(n * 5 + 2) % AV.HAIRS.length].id,
      hairColor: AV.HAIR_COLORS[(n * 3) % AV.HAIR_COLORS.length].id,
      outfit: AV.OUTFITS[(n * 2 + 1) % AV.OUTFITS.length].id,
      outfitColor: AV.OUTFIT_COLORS[(n * 5 + 3) % AV.OUTFIT_COLORS.length].id,
      shoes: AV.SHOES[(n + 2) % AV.SHOES.length].id,
      shoeColor: AV.SHOE_COLORS[(n * 2) % AV.SHOE_COLORS.length].id,
      plate: 'cream'
    });
  };

  /* 하니쌤 — 선생님 기본 모습 (안경 · 민트 가디건) */
  AV.teacher = function () {
    return AV.norm({
      skin: 'peach', face: 'smile', hair: 'long', hairColor: 'dbrown',
      outfit: 'coat', outfitColor: 'mint', shoes: 'maryjane', shoeColor: 'white',
      hat: 'none', glasses: 'round', bag: 'none', plate: 'gold'
    });
  };

  /* 이름표 배경색 */
  AV.plate = function (v) {
    const p = AV.norm(v).plate;
    const hit = AV.PLATES.find(o => o.id === p);
    return (hit && hit.color) || '#FFFAEC';
  };

  /* 파츠 이름 (미리보기 설명) */
  AV.label = function (v) {
    const n = AV.norm(v);
    return byId(AV.FACES, n.face).name + ' · ' + byId(AV.HAIRS, n.hair).name + ' · ' +
      byId(AV.OUTFITS, n.outfit).name;
  };

  /* ── 기본 크기: 발 기준 높이 150 (월드 px) ───────────────── */
  AV.H = 150;

  /* ══════════════════════════════════════════════════════════
     그리기 도우미 (발 기준 좌표: 위쪽이 음수)
     ══════════════════════════════════════════════════════════ */
  /* 인체 비율 (h = 1 일 때) */
  const M = {
    headCY: -0.730, headRX: 0.196, headRY: 0.186,
    shY: -0.495, hipY: -0.242, waistY: -0.360,
    shoulderX: 0.132, hipX: 0.062,
    legEnd: -0.062
  };

  function ellPath(ctx, cx, cy, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.4, rx), Math.max(0.4, ry), rot || 0, 0, TAU);
  }
  function paint(ctx, fill, ink, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.6, lw || 1); ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function ell(ctx, cx, cy, rx, ry, fill, ink, lw, rot) {
    ellPath(ctx, cx, cy, rx, ry, rot);
    paint(ctx, fill, ink, lw);
  }
  function rrPath(ctx, x, y, w, hh, r) {
    const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(hh) / 2));
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, hh, rad);
    else {
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + hh, rad);
      ctx.arcTo(x + w, y + hh, x, y + hh, rad);
      ctx.arcTo(x, y + hh, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
  }
  function rr(ctx, x, y, w, hh, r, fill, ink, lw) {
    rrPath(ctx, x, y, w, hh, r);
    paint(ctx, fill, ink, lw);
  }
  /* 테두리가 있는 막대(캡슐) — 선을 두 번 그려 외곽선을 만듭니다 */
  function capsule(ctx, x1, y1, x2, y2, w, fill, ink, lw) {
    ctx.save();
    ctx.lineCap = 'round';
    if (ink) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = w + Math.max(1.2, (lw || 1) * 2);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }
  function tri(ctx, p1, p2, p3, fill, ink, lw) {
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]);
    ctx.closePath();
    paint(ctx, fill, ink, lw);
  }
  function starShape(ctx, x, y, r, fill, ink, lw) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr2 = i % 2 ? r * 0.44 : r;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    paint(ctx, fill, ink, Math.max(1, (lw || 1) * 1.2));
  }

  /* ══════════════════════════════════════════════════════════
     머리카락
     ══════════════════════════════════════════════════════════ */
  /* 앞머리 — 스타일별 [시작각, 끝각, c1x,c1y,c2x,c2y,끝y] (h 단위, y 는 cy 기준) */
  const HAIRCAP = {
    bob: [0.86, 2.14, 0.170, 0.030, 0.090, -0.030, -0.030],
    long: [0.80, 2.20, 0.175, 0.010, 0.095, -0.040, -0.042],
    short: [0.94, 2.06, 0.160, -0.020, 0.080, -0.050, -0.062],
    twin: [0.86, 2.14, 0.170, 0.028, 0.090, -0.032, -0.034],
    wave: [0.82, 2.18, 0.180, 0.010, 0.100, -0.030, -0.036],
    pony: [0.86, 2.14, 0.185, -0.010, 0.080, -0.070, -0.050],
    bang: [0.90, 2.10, 0.160, -0.010, 0.070, -0.055, -0.058],
    bun: [0.90, 2.10, 0.175, 0.020, 0.095, -0.032, -0.040]
  };

  /* 머리카락 덮개 — 머리 둘레를 따라 내려와 얼굴만 남기는 모양 */
  function hairCap(ctx, h, style, col, lw, back) {
    const rx = (M.headRX + 0.008) * h, ry = (M.headRY + 0.007) * h;
    const cy = M.headCY * h;
    const cfg = HAIRCAP[style] || HAIRCAP.bob;
    if (back) {
      ell(ctx, 0, cy - 0.004 * h, rx, ry, col.c, INK, lw);
      return;
    }
    const a0 = cfg[0] * Math.PI, a1 = cfg[1] * Math.PI;
    const lx = Math.cos(a0) * rx, ly = cy + Math.sin(a0) * ry;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx, ry, 0, a0, a1, false);
    /* 오른쪽 끝 → 이마 가운데 */
    ctx.bezierCurveTo(cfg[2] * h, cy + cfg[3] * h, cfg[4] * h, cy + cfg[5] * h, 0, cy + cfg[6] * h);
    /* 이마 가운데 → 왼쪽 끝 */
    ctx.bezierCurveTo(-cfg[4] * h, cy + cfg[5] * h, -cfg[2] * h, cy + cfg[3] * h, lx, ly);
    ctx.closePath();
    paint(ctx, col.c, INK, lw);
  }

  /* 몸 뒤로 길게 내려오는 머리 (몸통보다 먼저) */
  function hairBehind(ctx, h, style, col, lw, back) {
    const cy = M.headCY * h;
    const rx = (M.headRX + 0.014) * h;
    if (style === 'long' || style === 'wave') {
      const bx = 0.185 * h, bottom = (style === 'wave' ? -0.230 : -0.265) * h;
      ctx.beginPath();
      ctx.moveTo(-bx, cy + 0.02 * h);
      ctx.bezierCurveTo(-bx - 0.02 * h, cy + 0.18 * h, -bx - 0.005 * h, bottom + 0.05 * h, -bx + 0.055 * h, bottom);
      ctx.quadraticCurveTo(0, bottom + (style === 'wave' ? 0.055 : 0.03) * h, bx - 0.055 * h, bottom);
      ctx.bezierCurveTo(bx + 0.005 * h, bottom + 0.05 * h, bx + 0.02 * h, cy + 0.18 * h, bx, cy + 0.02 * h);
      ctx.quadraticCurveTo(0, cy - 0.10 * h, -bx, cy + 0.02 * h);
      ctx.closePath();
      paint(ctx, col.c, INK, lw);
      return;
    }
    if (style === 'twin') {
      [-1, 1].forEach(sgn => {
        const tx = sgn * (M.headRX + 0.045) * h;
        ell(ctx, tx, cy + 0.11 * h, 0.052 * h, 0.115 * h, col.c, INK, lw, sgn * 0.16);
        ell(ctx, sgn * (M.headRX + 0.012) * h, cy + 0.03 * h, 0.030 * h, 0.028 * h, col.d, INK, lw);
      });
      ell(ctx, 0, cy + 0.005 * h, rx, (M.headRY + 0.012) * h, col.c, INK, lw);
      return;
    }
    if (style === 'pony') {
      ell(ctx, (M.headRX + 0.055) * h, cy + 0.14 * h, 0.048 * h, 0.115 * h, col.c, INK, lw, -0.35);
      ell(ctx, (M.headRX + 0.012) * h, cy + 0.02 * h, 0.032 * h, 0.026 * h, col.d, INK, lw);
      ell(ctx, 0, cy + 0.005 * h, rx, (M.headRY + 0.012) * h, col.c, INK, lw);
      return;
    }
    /* bob · short · bang · bun — 머리 뒤 덮개 없음(앞머리 덮개로 충분) */
  }

  function hairTop(ctx, h, style, col, lw, back) {
    if (style === 'bun') {
      ell(ctx, 0.005 * h, M.headCY * h - (M.headRY + 0.075) * h, 0.072 * h, 0.062 * h, col.c, INK, lw);
      ell(ctx, 0.005 * h, M.headCY * h - (M.headRY + 0.030) * h, 0.052 * h, 0.020 * h, col.d, INK, lw * 0.8);
    }
    if (style === 'twin') {
      [-1, 1].forEach(sgn => {
        ell(ctx, sgn * (M.headRX + 0.012) * h, M.headCY * h + 0.028 * h, 0.032 * h, 0.028 * h, '#FF9CC0', INK, lw * 0.8);
      });
    }
    if (style === 'pony') {
      ell(ctx, (M.headRX + 0.010) * h, M.headCY * h + 0.020 * h, 0.034 * h, 0.026 * h, '#8FD0F0', INK, lw * 0.8);
    }

  }

  /* ══════════════════════════════════════════════════════════
     얼굴
     ══════════════════════════════════════════════════════════ */
  function eye(ctx, cx, cy, r, kind, lw, h) {
    const ink = '#2B2036';
    if (kind === 'closed') {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.95, cy);
      ctx.quadraticCurveTo(cx, cy - r * 0.85, cx + r * 0.95, cy);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, lw * 1.25);
      ctx.lineCap = 'round';
      ctx.stroke();
      return;
    }
    if (kind === 'half') {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.95, cy + r * 0.1);
      ctx.quadraticCurveTo(cx, cy - r * 0.15, cx + r * 0.95, cy + r * 0.1);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, lw * 1.25);
      ctx.lineCap = 'round';
      ctx.stroke();
      return;
    }
    if (kind === 'open') {
      ell(ctx, cx, cy, r * 0.95, r * 0.95, '#FFFFFF', ink, lw * 0.9);
      ell(ctx, cx, cy + r * 0.08, r * 0.58, r * 0.62, ink, null, 0);
      ell(ctx, cx - r * 0.22, cy - r * 0.24, r * 0.22, r * 0.22, '#FFFFFF', null, 0);
      return;
    }
    /* 기본 — 크고 반짝이는 눈 */
    ell(ctx, cx, cy, r * 0.86, r, ink, null, 0);
    ell(ctx, cx - r * 0.26, cy - r * 0.30, r * 0.30, r * 0.30, '#FFFFFF', null, 0);
    ell(ctx, cx + r * 0.28, cy + r * 0.32, r * 0.14, r * 0.14, '#FFFFFF', null, 0);
  }

  function mouth(ctx, cx, cy, kind, lw, h) {
    const ink = '#8A4A48';
    ctx.lineCap = 'round';
    if (kind === 'open') {
      ctx.beginPath();
      ctx.moveTo(cx - 0.022 * h, cy);
      ctx.quadraticCurveTo(cx, cy + 0.048 * h, cx + 0.022 * h, cy);
      ctx.closePath();
      paint(ctx, '#C4585C', ink, lw * 0.8);
      return;
    }
    if (kind === 'o') {
      ell(ctx, cx, cy + 0.012 * h, 0.016 * h, 0.020 * h, '#C4585C', ink, lw * 0.7);
      return;
    }
    if (kind === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(cx - 0.018 * h, cy + 0.004 * h);
      ctx.quadraticCurveTo(cx + 0.004 * h, cy + 0.026 * h, cx + 0.022 * h, cy - 0.004 * h);
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, lw); ctx.stroke();
      return;
    }
    if (kind === 'line') {
      ctx.beginPath();
      ctx.moveTo(cx - 0.016 * h, cy + 0.006 * h);
      ctx.quadraticCurveTo(cx, cy + 0.002 * h, cx + 0.016 * h, cy + 0.006 * h);
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, lw); ctx.stroke();
      return;
    }
    /* 기본 — 살짝 웃는 입 */
    ctx.beginPath();
    ctx.moveTo(cx - 0.020 * h, cy - 0.002 * h);
    ctx.quadraticCurveTo(cx, cy + 0.024 * h, cx + 0.020 * h, cy - 0.002 * h);
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, lw); ctx.stroke();
  }

  function faceFeatures(ctx, h, faceId, skin, lw) {
    const cy = M.headCY * h;
    const ey = cy + 0.016 * h;
    const ex = 0.082 * h;
    const r = 0.044 * h;
    const my = cy + 0.100 * h;

    /* 볼터치 */
    ell(ctx, -0.132 * h, cy + 0.062 * h, 0.030 * h, 0.020 * h, 'rgba(255,138,130,.45)', null, 0);
    ell(ctx, 0.132 * h, cy + 0.062 * h, 0.030 * h, 0.020 * h, 'rgba(255,138,130,.45)', null, 0);

    switch (faceId) {
      case 'smile':
        eye(ctx, -ex, ey, r, 'closed', lw, h);
        eye(ctx, ex, ey, r, 'closed', lw, h);
        mouth(ctx, 0, my, 'open', lw, h);
        break;
      case 'sparkle':
        eye(ctx, -ex, ey, r * 1.05, 'basic', lw, h);
        eye(ctx, ex, ey, r * 1.05, 'basic', lw, h);
        starShape(ctx, -ex - 0.016 * h, ey - 0.036 * h, 0.014 * h, '#FFFFFF', null, 0);
        starShape(ctx, ex + 0.018 * h, ey - 0.034 * h, 0.011 * h, '#FFFFFF', null, 0);
        mouth(ctx, 0, my, 'o', lw, h);
        break;
      case 'wink':
        eye(ctx, -ex, ey, r, 'closed', lw, h);
        eye(ctx, ex, ey, r, 'basic', lw, h);
        mouth(ctx, 0, my, 'smirk', lw, h);
        break;
      case 'surprise':
        eye(ctx, -ex, ey, r * 1.1, 'open', lw, h);
        eye(ctx, ex, ey, r * 1.1, 'open', lw, h);
        mouth(ctx, 0, my, 'o', lw, h);
        break;
      case 'sleepy':
        eye(ctx, -ex, ey, r, 'half', lw, h);
        eye(ctx, ex, ey, r, 'half', lw, h);
        mouth(ctx, 0, my, 'line', lw, h);
        break;
      default:
        eye(ctx, -ex, ey, r, 'basic', lw, h);
        eye(ctx, ex, ey, r, 'basic', lw, h);
        mouth(ctx, 0, my, 'smile', lw, h);
    }
    /* 코 */
    ell(ctx, 0, cy + 0.060 * h, 0.012 * h, 0.009 * h, skin.d, null, 0, 0);
  }

  function glasses(ctx, h, kind, lw) {
    const cy = M.headCY * h + 0.012 * h;
    const ex = 0.084 * h;
    const lw2 = Math.max(1.2, lw * 1.1);
    if (kind === 'sun') {
      rr(ctx, -ex - 0.048 * h, cy - 0.030 * h, 0.096 * h, 0.060 * h, 0.018 * h, '#2E2838', INK, lw2);
      rr(ctx, ex - 0.048 * h, cy - 0.030 * h, 0.096 * h, 0.060 * h, 0.018 * h, '#2E2838', INK, lw2);
      ctx.beginPath();
      ctx.moveTo(-ex + 0.048 * h, cy - 0.008 * h);
      ctx.lineTo(ex - 0.048 * h, cy - 0.008 * h);
      ctx.strokeStyle = INK; ctx.lineWidth = lw2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-ex - 0.040 * h, cy - 0.016 * h);
      ctx.lineTo(-ex - 0.012 * h, cy - 0.024 * h);
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = lw2; ctx.stroke();
      return;
    }
    ell(ctx, -ex, cy, 0.048 * h, 0.042 * h, 'rgba(214,238,255,.55)', INK, lw2);
    ell(ctx, ex, cy, 0.048 * h, 0.042 * h, 'rgba(214,238,255,.55)', INK, lw2);
    ctx.beginPath();
    ctx.moveTo(-ex + 0.048 * h, cy);
    ctx.lineTo(ex - 0.048 * h, cy);
    ctx.strokeStyle = INK; ctx.lineWidth = lw2; ctx.stroke();
  }

  /* ══════════════════════════════════════════════════════════
     옷
     ══════════════════════════════════════════════════════════ */
  function torsoPath(ctx, h) {
    const wS = 0.134 * h, wH = 0.150 * h;
    const yS = M.shY * h, yH = M.hipY * h;
    const midY = (yS + yH) / 2;
    ctx.beginPath();
    ctx.moveTo(-wS, yS + 0.030 * h);
    ctx.quadraticCurveTo(-wS, yS - 0.010 * h, -wS * 0.52, yS - 0.014 * h);
    ctx.quadraticCurveTo(0, yS - 0.022 * h, wS * 0.52, yS - 0.014 * h);
    ctx.quadraticCurveTo(wS, yS - 0.010 * h, wS, yS + 0.030 * h);
    ctx.quadraticCurveTo(wS * 1.02, midY, wH, yH);
    ctx.quadraticCurveTo(0, yH + 0.032 * h, -wH, yH);
    ctx.quadraticCurveTo(-wS * 1.02, midY, -wS, yS + 0.030 * h);
    ctx.closePath();
  }

  function outfit(ctx, h, v, col, skin, lw, back) {
    const yS = M.shY * h, yH = M.hipY * h, yW = M.waistY * h;
    const kind = v.outfit;

    /* 후드/코트 — 목 뒤로 올라오는 부분 */
    if (kind === 'hoodie') {
      ctx.beginPath();
      ctx.moveTo(-0.105 * h, yS + 0.006 * h);
      ctx.quadraticCurveTo(0, yS - 0.075 * h, 0.105 * h, yS + 0.006 * h);
      ctx.quadraticCurveTo(0, yS + 0.045 * h, -0.105 * h, yS + 0.006 * h);
      ctx.closePath();
      paint(ctx, col.d, INK, lw);
    }

    /* 원피스 — 치마가 몸통보다 먼저(뒤) */
    if (kind === 'dress') {
      ctx.beginPath();
      ctx.moveTo(-0.135 * h, yW);
      ctx.quadraticCurveTo(-0.180 * h, -0.20 * h, -0.145 * h, -0.135 * h);
      ctx.quadraticCurveTo(0, -0.105 * h, 0.145 * h, -0.135 * h);
      ctx.quadraticCurveTo(0.180 * h, -0.20 * h, 0.135 * h, yW);
      ctx.closePath();
      paint(ctx, col.c, INK, lw);
    }

    torsoPath(ctx, h);
    paint(ctx, kind === 'overall' ? '#FBF3E4' : col.c, INK, lw);

    /* ── 스타일별 디테일 ── */
    ctx.save();
    torsoPath(ctx, h);
    ctx.clip();

    if (kind === 'hoodie') {
      /* 배색 라인 + 주머니 */
      rr(ctx, -0.105 * h, yH - 0.075 * h, 0.210 * h, 0.062 * h, 0.022 * h, null, col.d, lw * 0.9);
      ctx.fillStyle = col.d;
      ctx.fillRect(-0.150 * h, yH - 0.012 * h, 0.300 * h, 0.020 * h);
    } else if (kind === 'shirt') {
      /* 니트 결 + 단추 */
      ctx.strokeStyle = col.d;
      ctx.lineWidth = Math.max(1, lw * 0.8);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 0.042 * h, yS + 0.055 * h);
        ctx.lineTo(i * 0.042 * h + 0.02 * h, yH);
        ctx.stroke();
      }
      ctx.fillStyle = col.d;
      ctx.fillRect(-0.004 * h, yS + 0.030 * h, 0.008 * h, (yH - yS - 0.03 * h));
    } else if (kind === 'track') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-0.004 * h, yS + 0.01 * h, 0.008 * h, (yH - yS));
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-0.134 * h, yS + 0.02 * h, 0.016 * h, (yH - yS));
      ctx.fillRect(0.118 * h, yS + 0.02 * h, 0.016 * h, (yH - yS));
      ctx.globalAlpha = 1;
    } else if (kind === 'coat') {
      /* 안쪽 셔츠 */
      ctx.fillStyle = '#FFF8EC';
      ctx.beginPath();
      ctx.moveTo(-0.048 * h, yS - 0.01 * h);
      ctx.lineTo(0.048 * h, yS - 0.01 * h);
      ctx.lineTo(0.030 * h, yH + 0.02 * h);
      ctx.lineTo(-0.030 * h, yH + 0.02 * h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col.d;
      ctx.lineWidth = Math.max(1, lw * 0.9);
      ctx.stroke();
      /* 단추 */
      ctx.fillStyle = col.d;
      ctx.beginPath(); ctx.arc(0.052 * h, yW + 0.03 * h, 0.010 * h, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0.052 * h, yW + 0.08 * h, 0.010 * h, 0, TAU); ctx.fill();
    } else if (kind === 'overall') {
      /* 멜빵 바지 */
      ctx.fillStyle = col.c;
      ctx.fillRect(-0.098 * h, yW - 0.02 * h, 0.196 * h, (yH - yW + 0.05 * h));
      ctx.beginPath();
      ctx.moveTo(-0.062 * h, yS - 0.012 * h);
      ctx.lineTo(0.062 * h, yS - 0.012 * h);
      ctx.lineTo(0.058 * h, yW);
      ctx.lineTo(-0.058 * h, yW);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col.d;
      ctx.lineWidth = Math.max(1, lw);
      ctx.stroke();
      ctx.fillStyle = col.d;
      ctx.beginPath(); ctx.arc(-0.045 * h, yW + 0.012 * h, 0.009 * h, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0.045 * h, yW + 0.012 * h, 0.009 * h, 0, TAU); ctx.fill();
    }
    ctx.restore();

    /* 멜빵 끈 (몸통 밖으로 보이게) */
    if (kind === 'overall') {
      capsule(ctx, -0.085 * h, yS + 0.045 * h, -0.062 * h, yW, 0.026 * h, col.c, INK, lw * 0.8);
      capsule(ctx, 0.085 * h, yS + 0.045 * h, 0.062 * h, yW, 0.026 * h, col.c, INK, lw * 0.8);
    }

    /* 셔츠 깃 · 리본 */
    if (kind === 'shirt' || kind === 'dress' || kind === 'coat') {
      tri(ctx, [-0.052 * h, yS + 0.002 * h], [0, yS + 0.055 * h], [-0.012 * h, yS - 0.014 * h], '#FFFFFF', INK, lw * 0.8);
      tri(ctx, [0.052 * h, yS + 0.002 * h], [0, yS + 0.055 * h], [0.012 * h, yS - 0.014 * h], '#FFFFFF', INK, lw * 0.8);
    }
    if (kind === 'track') {
      rr(ctx, -0.062 * h, yS - 0.020 * h, 0.124 * h, 0.038 * h, 0.016 * h, col.d, INK, lw * 0.8);
    }
    if (kind === 'hoodie' && !back) {
      /* 후드 끈 */
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, 0.010 * h);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.030 * h, yS + 0.020 * h); ctx.lineTo(-0.034 * h, yS + 0.085 * h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.030 * h, yS + 0.020 * h); ctx.lineTo(0.034 * h, yS + 0.085 * h); ctx.stroke();
      ell(ctx, -0.034 * h, yS + 0.090 * h, 0.009 * h, 0.009 * h, '#FFFFFF', null, 0);
      ell(ctx, 0.034 * h, yS + 0.090 * h, 0.009 * h, 0.009 * h, '#FFFFFF', null, 0);
    }
  }

  /* ══════════════════════════════════════════════════════════
     다리 · 신발
     ══════════════════════════════════════════════════════════ */
  /* y = 신발 바닥(땅) 높이. 위로 그립니다. */
  function shoe(ctx, h, style, col, lw, x, y) {
    const w = 0.112 * h;
    if (style === 'boots') {
      rr(ctx, x - w / 2 + 0.006 * h, y - 0.105 * h, w - 0.012 * h, 0.085 * h, 0.024 * h, col.c, INK, lw);
      rr(ctx, x - w / 2, y - 0.032 * h, w, 0.032 * h, 0.014 * h, col.c, INK, lw);
      rr(ctx, x - w / 2 - 0.004 * h, y - 0.014 * h, w + 0.008 * h, 0.016 * h, 0.008 * h, col.d, INK, lw * 0.8);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, lw * 0.7);
      ctx.beginPath(); ctx.moveTo(x - w / 2 + 0.014 * h, y - 0.070 * h); ctx.lineTo(x + w / 2 - 0.014 * h, y - 0.070 * h); ctx.stroke();
      return;
    }
    if (style === 'crocs') {
      rr(ctx, x - w / 2, y - 0.052 * h, w, 0.040 * h, 0.018 * h, col.c, INK, lw);
      rr(ctx, x - w / 2 - 0.003 * h, y - 0.016 * h, w + 0.006 * h, 0.016 * h, 0.008 * h, col.d, INK, lw * 0.8);
      ell(ctx, x - 0.024 * h, y - 0.036 * h, 0.008 * h, 0.008 * h, '#FFFFFF', null, 0);
      ell(ctx, x, y - 0.040 * h, 0.008 * h, 0.008 * h, '#FFFFFF', null, 0);
      ell(ctx, x + 0.024 * h, y - 0.036 * h, 0.008 * h, 0.008 * h, '#FFFFFF', null, 0);
      return;
    }
    /* 운동화 · 슬립온 · 메리제인 */
    rr(ctx, x - w / 2 + 0.004 * h, y - 0.058 * h, w - 0.008 * h, 0.040 * h, 0.016 * h, col.c, INK, lw);
    rr(ctx, x - w / 2, y - 0.028 * h, w, 0.028 * h, 0.012 * h, col.c, INK, lw);
    rr(ctx, x - w / 2 - 0.004 * h, y - 0.012 * h, w + 0.008 * h, 0.014 * h, 0.007 * h, '#FFFFFF', INK, lw * 0.8);
    if (style === 'sneakers') {
      ctx.strokeStyle = col.d; ctx.lineWidth = Math.max(1, lw * 0.8);
      ctx.beginPath(); ctx.moveTo(x - 0.026 * h, y - 0.046 * h); ctx.lineTo(x + 0.004 * h, y - 0.046 * h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 0.020 * h, y - 0.036 * h); ctx.lineTo(x + 0.012 * h, y - 0.036 * h); ctx.stroke();
      ell(ctx, x, y - 0.062 * h, 0.014 * h, 0.010 * h, col.d, INK, lw * 0.7);
    } else if (style === 'maryjane') {
      ctx.strokeStyle = col.d; ctx.lineWidth = Math.max(1.4, lw);
      ctx.beginPath(); ctx.moveTo(x - 0.030 * h, y - 0.050 * h); ctx.lineTo(x + 0.030 * h, y - 0.056 * h); ctx.stroke();
      ell(ctx, x + 0.028 * h, y - 0.052 * h, 0.007 * h, 0.007 * h, '#FFCE4A', INK, lw * 0.6);
    } else if (style === 'slipon') {
      ctx.strokeStyle = col.d; ctx.lineWidth = Math.max(1, lw * 0.8);
      ctx.beginPath(); ctx.moveTo(x, y - 0.056 * h); ctx.lineTo(x, y - 0.020 * h); ctx.stroke();
    }
  }

  /* 반바지 — 다리 위쪽을 덮습니다 (원피스는 맨다리) */
  function shorts(ctx, h, ocol, lw, style) {
    if (style === 'dress') return;
    const yH = M.hipY * h;
    const col = style === 'track' ? '#42527A' : ocol.d;
    ctx.beginPath();
    ctx.moveTo(-0.100 * h, yH + 0.012 * h);
    ctx.lineTo(-0.096 * h, yH + 0.098 * h);
    ctx.quadraticCurveTo(-0.050 * h, yH + 0.104 * h, -0.014 * h, yH + 0.075 * h);
    ctx.quadraticCurveTo(0, yH + 0.062 * h, 0.014 * h, yH + 0.075 * h);
    ctx.quadraticCurveTo(0.050 * h, yH + 0.104 * h, 0.096 * h, yH + 0.098 * h);
    ctx.lineTo(0.100 * h, yH + 0.012 * h);
    ctx.closePath();
    paint(ctx, col, INK, lw);
  }

  function legs(ctx, h, v, skin, scol, lw, pose, t) {
    const hipY = M.hipY * h;
    const swing = pose === 'walk' ? Math.sin(t * 8.5) : 0;
    const arms = [
      { sgn: -1, ang: swing * 0.42 },
      { sgn: 1, ang: -swing * 0.42 }
    ];
    arms.forEach(a => {
      ctx.save();
      ctx.translate(a.sgn * M.hipX * h, hipY);
      ctx.scale(a.sgn, 1);
      ctx.rotate(a.ang);
      capsule(ctx, 0, 0, 0.006 * h, 0.200 * h, 0.074 * h, skin.c, INK, lw);
      shoe(ctx, h, v.shoes, scol, lw, 0.006 * h, 0.242 * h);
      ctx.restore();
    });
  }

  /* ══════════════════════════════════════════════════════════
     팔
     ══════════════════════════════════════════════════════════ */
  function arm(ctx, h, ocol, skin, lw, sgn, rot, bend) {
    const sx = sgn * (M.shoulderX - 0.028) * h, sy = M.shY * h + 0.020 * h;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sgn, 1);
    ctx.rotate(rot);
    /* 위팔(소매) */
    capsule(ctx, 0, 0, 0, (0.122 - bend) * h, 0.072 * h, ocol.c, INK, lw);
    /* 아래팔(살색) */
    capsule(ctx, 0, (0.112 - bend) * h, 0, (0.196 - bend) * h, 0.046 * h, skin.c, INK, lw);
    /* 손 */
    ell(ctx, 0, (0.208 - bend) * h, 0.031 * h, 0.033 * h, skin.c, INK, lw);
    ctx.restore();
  }

  function armSpecial(ctx, h, ocol, skin, lw, sgn, pts) {
    /* pts: [팔꿈치x, 팔꿈치y, 손x, 손y] (h 단위, sgn 곱해 사용) */
    const sx = sgn * (M.shoulderX - 0.028) * h, sy = M.shY * h + 0.020 * h;
    const ex = sgn * pts[0] * h, ey = pts[1] * h;
    const hx = sgn * pts[2] * h, hy = pts[3] * h;
    capsule(ctx, sx, sy, ex, ey, 0.072 * h, ocol.c, INK, lw);
    capsule(ctx, ex, ey, hx, hy, 0.046 * h, skin.c, INK, lw);
    ell(ctx, hx, hy, 0.031 * h, 0.033 * h, skin.c, INK, lw);
  }

  function arms(ctx, h, v, ocol, skin, lw, pose, t) {
    const sway = pose === 'walk' ? Math.sin(t * 8.5) * 0.10 : 0;
    if (pose === 'clap') {
      const d = Math.abs(Math.sin(t * 9)) * 0.022;
      armSpecial(ctx, h, ocol, skin, lw, -1, [-0.150, -0.340, -0.045 - d, -0.430]);
      armSpecial(ctx, h, ocol, skin, lw, 1, [-0.150, -0.340, 0.045 + d, -0.430]);
      return;
    }
    if (pose === 'raise') {
      arm(ctx, h, ocol, skin, lw, -1, 0.12, 0);
      armSpecial(ctx, h, ocol, skin, lw, 1, [0.190, -0.610, 0.205, -0.760]);
      return;
    }
    if (pose === 'wave') {
      const w = Math.sin(t * 7) * 0.16;
      arm(ctx, h, ocol, skin, lw, -1, 0.12, 0);
      armSpecial(ctx, h, ocol, skin, lw, 1, [0.165, -0.600, 0.235 + w * 0.10, -0.690]);
      return;
    }
    arm(ctx, h, ocol, skin, lw, -1, 0.10 + sway, 0);
    arm(ctx, h, ocol, skin, lw, 1, 0.10 - sway, 0);
  }

  /* ══════════════════════════════════════════════════════════
     머리장식 · 가방
     ══════════════════════════════════════════════════════════ */
  function hat(ctx, h, kind, lw) {
    const cy = M.headCY * h;
    const topY = cy - (M.headRY + 0.020) * h;
    if (kind === 'crown') {
      const w = 0.105 * h;
      ctx.beginPath();
      ctx.moveTo(-w, topY);
      ctx.lineTo(-w * 0.80, topY - 0.062 * h);
      ctx.lineTo(-w * 0.45, topY - 0.020 * h);
      ctx.lineTo(0, topY - 0.085 * h);
      ctx.lineTo(w * 0.45, topY - 0.020 * h);
      ctx.lineTo(w * 0.80, topY - 0.062 * h);
      ctx.lineTo(w, topY);
      ctx.closePath();
      paint(ctx, '#FFCE4A', INK, lw);
      ctx.fillStyle = '#F2A93B';
      ctx.fillRect(-w, topY - 0.010 * h, w * 2, 0.026 * h);
      ell(ctx, 0, topY - 0.020 * h, 0.012 * h, 0.012 * h, '#FF7A60', INK, lw * 0.7);
    } else if (kind === 'ribbon') {
      tri(ctx, [0, topY + 0.010 * h], [-0.115 * h, topY - 0.060 * h], [-0.100 * h, topY + 0.030 * h], '#FF9CC0', INK, lw);
      tri(ctx, [0, topY + 0.010 * h], [0.115 * h, topY - 0.060 * h], [0.100 * h, topY + 0.030 * h], '#FF9CC0', INK, lw);
      ell(ctx, 0, topY + 0.006 * h, 0.028 * h, 0.028 * h, '#FF7FA6', INK, lw);
    } else if (kind === 'star') {
      starShape(ctx, 0.105 * h, topY + 0.020 * h, 0.058 * h, '#FFCE4A', INK, lw);
    } else if (kind === 'cat') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * 0.105 * h;
        tri(ctx, [bx - 0.070 * h, topY + 0.020 * h], [bx + 0.070 * h, topY + 0.020 * h], [bx, topY - 0.105 * h], '#FFD166', INK, lw);
        tri(ctx, [bx - 0.030 * h, topY + 0.006 * h], [bx + 0.030 * h, topY + 0.006 * h], [bx, topY - 0.055 * h], '#FF9FB0', null, 0);
      });
    } else if (kind === 'bunny') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * 0.062 * h;
        ell(ctx, bx, topY - 0.075 * h, 0.042 * h, 0.100 * h, '#FFF6FA', INK, lw, sgn * 0.14);
        ell(ctx, bx, topY - 0.075 * h, 0.020 * h, 0.062 * h, '#FFB7C8', null, 0);
      });
    }
  }

  function bag(ctx, h, kind, lw, back) {
    const yS = M.shY * h;
    if (kind === 'none') return;
    if (kind === 'backpack') {
      if (back) {
        rr(ctx, -0.105 * h, yS + 0.045 * h, 0.210 * h, 0.200 * h, 0.045 * h, '#6E8CC0', INK, lw);
        rr(ctx, -0.075 * h, yS + 0.115 * h, 0.150 * h, 0.070 * h, 0.024 * h, '#5A76A8', INK, lw * 0.8);
      } else {
        capsule(ctx, -0.070 * h, yS + 0.020 * h, -0.052 * h, yS + 0.150 * h, 0.026 * h, '#5A76A8', INK, lw * 0.7);
        capsule(ctx, 0.070 * h, yS + 0.020 * h, 0.052 * h, yS + 0.150 * h, 0.026 * h, '#5A76A8', INK, lw * 0.7);
      }
      return;
    }
    if (kind === 'cross') {
      ctx.strokeStyle = '#8A6BA8';
      ctx.lineWidth = Math.max(1.6, 0.020 * h);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.085 * h, yS + 0.020 * h);
      ctx.lineTo(0.095 * h, yS + 0.185 * h);
      ctx.stroke();
      rr(ctx, 0.055 * h, yS + 0.150 * h, 0.090 * h, 0.075 * h, 0.018 * h, '#B08FC8', INK, lw * 0.9);
      return;
    }
    if (kind === 'tote') {
      rr(ctx, 0.100 * h, yS + 0.150 * h, 0.105 * h, 0.090 * h, 0.016 * h, '#F2C46A', INK, lw * 0.9);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, lw * 0.7);
      ctx.beginPath();
      ctx.arc(0.152 * h, yS + 0.150 * h, 0.028 * h, Math.PI, TAU);
      ctx.stroke();
    }
  }

  /* ══════════════════════════════════════════════════════════
     캐릭터 한 명 그리기
     ══════════════════════════════════════════════════════════ */
  function drawFigure(ctx, v, h, st) {
    const back = st.dir === 'back';
    const pose = st.pose || 'stand';
    const t = st.t || 0;
    const skin = byId(AV.SKINS, v.skin);
    const hcol = byId(AV.HAIR_COLORS, v.hairColor);
    const ocol = byId(AV.OUTFIT_COLORS, v.outfitColor);
    const scol = byId(AV.SHOE_COLORS, v.shoeColor);
    const lw = Math.max(1.1, h * 0.0115);

    hairBehind(ctx, h, v.hair, hcol, lw, back);
    if (v.bag === 'backpack' && back) bag(ctx, h, 'backpack', lw, true);

    if (pose !== 'sit') {
      legs(ctx, h, v, skin, scol, lw, pose, t);
      shorts(ctx, h, ocol, lw, v.outfit);
    }

    /* 목 */
    rr(ctx, -0.045 * h, M.shY * h - 0.055 * h, 0.090 * h, 0.075 * h, 0.020 * h, skin.c, INK, lw);

    outfit(ctx, h, v, ocol, skin, lw, back);
    arms(ctx, h, v, ocol, skin, lw, pose, t);

    /* 머리 */
    ell(ctx, 0, M.headCY * h, M.headRX * h, M.headRY * h, skin.c, INK, lw);

    if (!back) {
      faceFeatures(ctx, h, v.face, skin, lw);
    }
    hairCap(ctx, h, v.hair, hcol, lw, back);
    hairTop(ctx, h, v.hair, hcol, lw, back);

    if (!back && v.glasses !== 'none') glasses(ctx, h, v.glasses, lw);
    if (v.hat !== 'none') hat(ctx, h, v.hat, lw);
    if (v.bag !== 'none' && !(v.bag === 'backpack' && back)) bag(ctx, h, v.bag, lw, back);
  }

  /* ══════════════════════════════════════════════════════════
     공개 API
     ══════════════════════════════════════════════════════════ */
  AV.draw = function (ctx, o) {
    const v = AV.norm(o.v);
    const h = o.h || AV.H;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (o.shadow) {
      const y = o.y + 2;
      if (CC.art && CC.art.shadow) CC.art.shadow(ctx, o.x, y, h * 0.30, h * 0.085, 0.22);
    }
    ctx.translate(o.x, o.y + (o.bob || 0));
    if (o.tilt) ctx.rotate(o.tilt);
    if (o.flip) ctx.scale(-1, 1);
    if (o.squash) ctx.scale(1, o.squash);
    drawFigure(ctx, v, h, {
      dir: o.dir, pose: o.pose,
      t: o.t != null ? o.t : CC.now() / 1000
    });
    ctx.restore();
  };

  /* 예전 이름 호환 — 모자/안경만 따로 그리는 호출 */
  AV.drawDeco = function () { /* v4 에서는 AV.draw 안에서 함께 그립니다 */ };

  /* ── 미리보기 (전신) ──────────────────────────────────── */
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
    const H = Math.min(hh * 0.96, w * 2.4);
    AV.draw(ctx, {
      x: w / 2, y: hh * 0.98, h: H, v,
      pose: o.pose || 'stand', dir: o.dir || 'front',
      t: o.t != null ? o.t : 0, shadow: !!o.shadow
    });
  };

  /* ── 미리보기 (얼굴 + 어깨) — 상단 미니 아바타 ─────────── */
  AV.paintBust = function (canvas, v, opts) {
    const o = opts || {};
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.width || 30;
    const hh = canvas.clientHeight || canvas.height || 34;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    const span = 0.62;                        /* 머리끝 ~ 어깨까지 보이는 높이 비율 */
    const H = hh / span;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, hh);
    ctx.clip();
    AV.draw(ctx, {
      x: w / 2, y: hh + 0.40 * H - (o.bob || 0), h: H, v,
      pose: o.pose || 'stand', dir: o.dir || 'front',
      t: o.t != null ? o.t : 0
    });
    ctx.restore();
  };

  /* 카드·버튼 안에 넣을 작은 그림 */
  AV.iconCanvas = function (v, w, hh, dir) {
    const cv = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hh * dpr);
    cv.style.width = w + 'px';
    cv.style.height = hh + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const H = Math.min(hh * 0.96, w * 2.4);
    AV.draw(ctx, { x: w / 2, y: hh * 0.99, h: H, v, dir: dir || 'front', t: 0 });
    return cv;
  };

  /* <img> 로 넣을 수 있는 주소 (엔트리형 게임 화면용) */
  AV.dataURL = function (v, hh, dir) {
    const cv = AV.iconCanvas(v, Math.round(hh * 0.6), hh, dir);
    try { return cv.toDataURL(); } catch (e) { return ''; }
  };
})();
