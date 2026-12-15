/* ══════════════════════════════════════════════════════════════
   avatar.js — v5 귀여운 SD(치비) 파츠 아바타
   · stu01~08 고정 PNG 대신 캔버스에 직접 그리는 2.5등신 치비 캐릭터
   · 얼굴(피부톤 · 볼터치) · 머리(스타일 · 색) · 눈(모양 · 색) ·
     코 · 입 · 악세사리(머리장식 · 안경 · 소품 · 이름표 색) ·
     옷(스타일 · 색 · 프린트) · 신발(모양 · 색) — 8가지 탭
   · 따뜻한 진갈색 외곽선 · 부드러운 곡선 · 큰 반짝이 눈 · 볼록한 볼
   · 앞모습 / 뒷모습 / 걷기 / 앉기 / 박수 / 인사 / 손들기
   · 예전 저장값({sp,…} · {face,hair,shirt,style} · v3 파츠)도
     AV.norm 이 새 파츠로 자동 변환합니다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const AV = (CC.avatar = {});
  const TAU = Math.PI * 2;
  const INK = '#4A352E';          /* 따뜻한 진갈색 외곽선 */
  const INK2 = '#6B4A3C';         /* 부드러운 보조선 */
  const EYE_INK = '#3A2A26';
  const MOUTH_IN = '#9E4A4E';

  /* ══════════════════════════════════════════════════════════
     색 도우미
     ══════════════════════════════════════════════════════════ */
  function hex2rgb(h) {
    const s = String(h).replace('#', '');
    const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function mixHex(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    const r = Math.round(A.r + (B.r - A.r) * t);
    const g = Math.round(A.g + (B.g - A.g) * t);
    const bl = Math.round(A.b + (B.b - A.b) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  const lt = (c, t) => mixHex(c, '#FFFFFF', t);
  const dk = (c, t) => mixHex(c, '#2A1A14', t);
  function rgba(hex, a) {
    const c = hex2rgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  }
  AV.lt = lt; AV.dk = dk; AV.rgba = rgba;

  /* ══════════════════════════════════════════════════════════
     파츠 목록
     ══════════════════════════════════════════════════════════ */

  /* ① 얼굴 — 피부톤 6 */
  AV.SKINS = [
    { id: 'peach', name: '복숭아', c: '#FFE4CB', d: '#F0C09B', s: '#E9A87F' },
    { id: 'sand', name: '살구', c: '#FFD3A9', d: '#E8AB7C', s: '#DA9070' },
    { id: 'honey', name: '꿀', c: '#F7C794', d: '#DDA274', s: '#CE9064' },
    { id: 'amber', name: '앰버', c: '#E4AB76', d: '#C68B52', s: '#B47840' },
    { id: 'cocoa', name: '코코아', c: '#BF8455', d: '#9C643C', s: '#8A5430' },
    { id: 'choco', name: '초코', c: '#91603A', d: '#714726', s: '#5F391C' }
  ];
  /* ① 얼굴 — 볼터치 모양 · 색 */
  AV.BLUSHES = [
    { id: 'soft', name: '복숭아 홍조' },
    { id: 'circle', name: '핑크 동그라미' },
    { id: 'freckle', name: '주근깨 홍조' },
    { id: 'heart', name: '하트 홍조' },
    { id: 'none', name: '없음' }
  ];
  AV.BLUSH_COLORS = [
    { id: 'peach', name: '복숭아', c: '#FF9F86' },
    { id: 'pink', name: '분홍', c: '#FF89AE' },
    { id: 'coral', name: '코랄', c: '#FF7A6B' },
    { id: 'rose', name: '로즈', c: '#E4688A' },
    { id: 'lilac', name: '라일락', c: '#C08BE0' }
  ];

  /* ② 머리 — 스타일 10 · 색 10 */
  AV.HAIRS = [
    { id: 'short', name: '숏컷' },
    { id: 'dandy', name: '댄디컷' },
    { id: 'bob', name: '단발' },
    { id: 'wave', name: '웨이브 긴머리' },
    { id: 'twin', name: '양갈래' },
    { id: 'pony', name: '포니테일' },
    { id: 'bun', name: '똥머리' },
    { id: 'half', name: '반묶음' },
    { id: 'bang', name: '뱅헤어' },
    { id: 'curly', name: '곱슬 보브' }
  ];
  AV.HAIR_COLORS = [
    { id: 'black', name: '흑발', c: '#332B36', d: '#1C1622', l: '#5E5163' },
    { id: 'dbrown', name: '흑갈색', c: '#4E3527', d: '#33200F', l: '#7E5B42' },
    { id: 'brown', name: '갈색', c: '#7B4B27', d: '#553015', l: '#A9713F' },
    { id: 'chest', name: '밤색', c: '#B47A3C', d: '#8A5822', l: '#D8A468' },
    { id: 'blond', name: '금발', c: '#F0C878', d: '#C99A45', l: '#FCE7B4' },
    { id: 'red', name: '적갈색', c: '#A8453A', d: '#78271F', l: '#CF6C5E' },
    { id: 'pink', name: '분홍', c: '#F09CBB', d: '#C96A8F', l: '#FFCBDE' },
    { id: 'lav', name: '라벤더', c: '#A08AD8', d: '#7560B4', l: '#CBBBF2' },
    { id: 'ash', name: '은발', c: '#C6C8D2', d: '#9A9DA9', l: '#E9EBF3' },
    { id: 'mint', name: '민트', c: '#82D0B6', d: '#4E9C82', l: '#B7EDDB' }
  ];

  /* ③ 눈 — 모양 7 · 색 8 */
  AV.EYES = [
    { id: 'big', name: '초롱초롱' },
    { id: 'soft', name: '순한 눈' },
    { id: 'cat', name: '고양이 눈' },
    { id: 'wink', name: '윙크' },
    { id: 'happy', name: '웃는 눈' },
    { id: 'sparkle', name: '반짝이 눈' },
    { id: 'sleepy', name: '졸린 눈' }
  ];
  AV.EYE_COLORS = [
    { id: 'brown', name: '밤색', c: '#8A5530', d: '#4C2B16', l: '#D2A063' },
    { id: 'black', name: '흑안', c: '#564039', d: '#2A1C18', l: '#96796B' },
    { id: 'blue', name: '하늘', c: '#58A0DC', d: '#2A5C94', l: '#A8DCF8' },
    { id: 'green', name: '초록', c: '#58B180', d: '#2C6E4C', l: '#AEEBC8' },
    { id: 'purple', name: '보라', c: '#9575DA', d: '#5C4098', l: '#CCB6F7' },
    { id: 'pink', name: '분홍', c: '#E08CAC', d: '#A45070', l: '#F9C6DA' },
    { id: 'gold', name: '금빛', c: '#DCA93E', d: '#96681A', l: '#F8DE9C' },
    { id: 'teal', name: '청록', c: '#44ADAA', d: '#1F6E6C', l: '#9EE7E4' }
  ];

  /* ④ 코 — 모양 5 */
  AV.NOSES = [
    { id: 'dot', name: '점코' },
    { id: 'curve', name: '곡선코' },
    { id: 'tiny', name: '살짝코' },
    { id: 'round', name: '동글코' },
    { id: 'none', name: '없음' }
  ];

  /* ⑤ 입 — 모양 8 */
  AV.MOUTHS = [
    { id: 'beam', name: '방긋 웃음' },
    { id: 'smile', name: '미소' },
    { id: 'cat', name: '고양이 입' },
    { id: 'shy', name: '수줍은 입' },
    { id: 'wow', name: '놀란 입' },
    { id: 'tongue', name: '메롱' },
    { id: 'pout', name: '삐죽 입' },
    { id: 'grin', name: '씨익' }
  ];

  /* ⑥ 악세사리 */
  AV.HATS = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'cap', name: '야구모자', ico: '🧢' },
    { id: 'beanie', name: '곰돌이 비니', ico: '🧸' },
    { id: 'ribbon', name: '큰 리본', ico: '🎀' },
    { id: 'clip', name: '하트 집게핀', ico: '💗' },
    { id: 'crown', name: '왕관', ico: '👑' },
    { id: 'cat', name: '고양이귀', ico: '🐱' },
    { id: 'bunny', name: '토끼귀', ico: '🐰' },
    { id: 'star', name: '별핀', ico: '⭐' }
  ];
  AV.GLASSES = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'round', name: '동글안경', ico: '👓' },
    { id: 'sun', name: '선글라스', ico: '🕶️' },
    { id: 'heart', name: '하트안경', ico: '💖' }
  ];
  AV.PROPS = [
    { id: 'none', name: '없음', ico: '🚫' },
    { id: 'headset', name: '게이밍 헤드셋', ico: '🎧' },
    { id: 'neck', name: '목 헤드셋', ico: '🎵' },
    { id: 'tablet', name: '태블릿', ico: '📱' },
    { id: 'backpack', name: '백팩', ico: '🎒' },
    { id: 'cross', name: '크로스백', ico: '👜' },
    { id: 'tote', name: '에코백', ico: '🛍️' }
  ];
  AV.PLATES = [
    { id: 'cream', name: '크림', color: '#FFFAEC' },
    { id: 'gold', name: '노랑', color: '#FFF0B8' },
    { id: 'pink', name: '분홍', color: '#FFD9E6' },
    { id: 'sky', name: '하늘', color: '#D6EEFF' },
    { id: 'mint', name: '민트', color: '#D9FBE8' },
    { id: 'lav', name: '보라', color: '#E8DEFF' }
  ];

  /* ⑦ 옷 — 스타일 8 · 색 10 · 프린트 5 */
  AV.OUTFITS = [
    { id: 'hoodie', name: '후드티' },
    { id: 'sweat', name: '맨투맨' },
    { id: 'knit', name: '니트+체크치마' },
    { id: 'overall', name: '멜빵바지' },
    { id: 'jumper', name: '집업 점퍼' },
    { id: 'dress', name: '원피스' },
    { id: 'cargo', name: '카고팬츠' },
    { id: 'track', name: '체육복' }
  ];
  AV.OUTFIT_COLORS = [
    { id: 'sky', name: '하늘', c: '#9FD4F2', d: '#6FA9CE' },
    { id: 'mint', name: '민트', c: '#9FE3C6', d: '#68B394' },
    { id: 'cream', name: '크림', c: '#FBEBD2', d: '#DCC6A2' },
    { id: 'coral', name: '코랄', c: '#FFA791', d: '#DD7A60' },
    { id: 'lav', name: '라벤더', c: '#C6B6FF', d: '#9683DA' },
    { id: 'yellow', name: '노랑', c: '#FFD879', d: '#DCB044' },
    { id: 'gray', name: '회색', c: '#CBD2DC', d: '#9EA6B4' },
    { id: 'navy', name: '남색', c: '#55648C', d: '#37425F' },
    { id: 'pink', name: '분홍', c: '#FFB8CE', d: '#DE87A3' },
    { id: 'green', name: '연두', c: '#BCE084', d: '#8CAE52' }
  ];
  AV.PRINTS = [
    { id: 'none', name: '없음' },
    { id: 'heart', name: '픽셀 하트' },
    { id: 'game', name: '게임기' },
    { id: 'bunny', name: '토끼' },
    { id: 'star', name: '별' }
  ];

  /* ⑧ 신발 — 모양 6 · 색 7 */
  AV.SHOES = [
    { id: 'sneakers', name: '스니커즈' },
    { id: 'hightop', name: '하이탑' },
    { id: 'ugg', name: '털부츠' },
    { id: 'maryjane', name: '메리제인' },
    { id: 'slipon', name: '슬립온' },
    { id: 'crocs', name: '크록스' }
  ];
  AV.SHOE_COLORS = [
    { id: 'white', name: '흰색', c: '#FFFFFF', d: '#DCE2EA' },
    { id: 'black', name: '검정', c: '#4A4854', d: '#2E2C38' },
    { id: 'red', name: '빨강', c: '#F4705A', d: '#C74A36' },
    { id: 'blue', name: '파랑', c: '#6E9CF0', d: '#4368C0' },
    { id: 'yellow', name: '노랑', c: '#F7CE4C', d: '#D2A526' },
    { id: 'pink', name: '분홍', c: '#FFAFC6', d: '#DE7E9C' },
    { id: 'mint', name: '민트', c: '#8FE0C8', d: '#57B49A' }
  ];

  function ids(list) { return list.map(o => o.id); }
  function byId(list, id) { return list.find(o => o.id === id) || list[0]; }

  const IDS = {
    SKIN: ids(AV.SKINS), BLUSH: ids(AV.BLUSHES), BLUSH_COL: ids(AV.BLUSH_COLORS),
    HAIR: ids(AV.HAIRS), HAIR_COL: ids(AV.HAIR_COLORS),
    EYES: ids(AV.EYES), EYE_COL: ids(AV.EYE_COLORS), NOSE: ids(AV.NOSES),
    MOUTH: ids(AV.MOUTHS), HAT: ids(AV.HATS), GLASSES: ids(AV.GLASSES),
    PROP: ids(AV.PROPS), PLATE: ids(AV.PLATES), OUTFIT: ids(AV.OUTFITS),
    OUTFIT_COL: ids(AV.OUTFIT_COLORS), PRINT: ids(AV.PRINTS),
    SHOES: ids(AV.SHOES), SHOE_COL: ids(AV.SHOE_COLORS)
  };

  /* ══════════════════════════════════════════════════════════
     기본값 · 정규화(구버전 호환)
     ══════════════════════════════════════════════════════════ */
  AV.default = function () {
    return {
      skin: 'peach', blush: 'soft', blushColor: 'peach',
      hair: 'bob', hairColor: 'brown',
      eyes: 'big', eyeColor: 'brown', nose: 'curve', mouth: 'smile',
      hat: 'none', glasses: 'none', prop: 'none', plate: 'cream',
      outfit: 'hoodie', outfitColor: 'sky', print: 'heart',
      shoes: 'sneakers', shoeColor: 'white'
    };
  };

  /* 예전 stu01~08 스프라이트를 그대로 쓰던 학생의 파츠 조합 */
  const PRESETS = [
    { skin: 'peach', hair: 'short', hairColor: 'black', outfit: 'hoodie', outfitColor: 'sky', shoes: 'sneakers', shoeColor: 'white', print: 'game', eyes: 'sparkle' },
    { skin: 'sand', hair: 'bob', hairColor: 'dbrown', outfit: 'knit', outfitColor: 'cream', shoes: 'slipon', shoeColor: 'black', print: 'none', eyes: 'big' },
    { skin: 'peach', hair: 'bang', hairColor: 'brown', outfit: 'sweat', outfitColor: 'mint', shoes: 'sneakers', shoeColor: 'white', print: 'heart', eyes: 'big' },
    { skin: 'honey', hair: 'twin', hairColor: 'black', outfit: 'dress', outfitColor: 'coral', shoes: 'maryjane', shoeColor: 'white', print: 'none', eyes: 'happy' },
    { skin: 'amber', hair: 'pony', hairColor: 'chest', outfit: 'track', outfitColor: 'navy', shoes: 'sneakers', shoeColor: 'blue', print: 'none', eyes: 'wink' },
    { skin: 'sand', hair: 'wave', hairColor: 'blond', outfit: 'knit', outfitColor: 'lav', shoes: 'ugg', shoeColor: 'black', print: 'none', eyes: 'soft' },
    { skin: 'peach', hair: 'bun', hairColor: 'black', outfit: 'overall', outfitColor: 'sky', shoes: 'crocs', shoeColor: 'yellow', print: 'none', eyes: 'big' },
    { skin: 'cocoa', hair: 'wave', hairColor: 'dbrown', outfit: 'hoodie', outfitColor: 'yellow', shoes: 'sneakers', shoeColor: 'red', print: 'star', eyes: 'sparkle' }
  ];

  function pick(id, list, fallback) {
    return id != null && list.indexOf(id) >= 0 ? id : fallback;
  }
  /* 예전 파츠 이름 → 새 파츠 이름 (옷·신발 목록이 바뀌어도 옛 아바타가 그대로 보이게) */
  const RENAME = {
    shirt: 'sweat', coat: 'knit', track: 'track', overall: 'overall', dress: 'dress',
    long: 'wave', short: 'short', bang: 'bang', pony: 'pony', bun: 'bun', twin: 'twin',
    boots: 'ugg', crocs: 'crocs', slipon: 'slipon', maryjane: 'maryjane', sneakers: 'sneakers',
    star: 'star', bunny: 'bunny', cat: 'cat', crown: 'crown', ribbon: 'ribbon',
    backpack: 'backpack', cross: 'cross', tote: 'tote'
  };
  function pickPart(id, list, fallback) {
    const map = RENAME[id];
    return pick(map || id, list, fallback);
  }

  /* 예전 얼굴(face) → 눈 · 입 조합 */
  const FACE_MAP = {
    basic: { eyes: 'big', mouth: 'smile' },
    smile: { eyes: 'happy', mouth: 'beam' },
    sparkle: { eyes: 'sparkle', mouth: 'wow' },
    wink: { eyes: 'wink', mouth: 'grin' },
    surprise: { eyes: 'big', mouth: 'wow' },
    sleepy: { eyes: 'sleepy', mouth: 'shy' }
  };

  AV.norm = function (v) {
    const def = AV.default();
    if (!v || typeof v !== 'object') return def;
    const out = Object.assign({}, def);

    if (v.sp != null && v.hair == null && v.skin == null) {
      /* 구버전 ①: {sp:1~8, hat, glasses, plate} — 예전 스프라이트를 파츠로 변환 */
      const p = PRESETS[CC.clamp(Math.round(v.sp) || 1, 1, 8) - 1];
      Object.assign(out, p);
    } else if (v.skin == null && v.hair != null) {
      /* 구버전 ②: {face:0~5, hair:0~5, shirt:0~7, style:0~3} */
      const keys = ['basic', 'smile', 'sparkle', 'wink', 'surprise', 'sleepy'];
      const fm = FACE_MAP[keys[Math.abs(v.face | 0) % keys.length]] || { eyes: 'big', mouth: 'smile' };
      out.eyes = fm.eyes; out.mouth = fm.mouth;
      out.hair = AV.HAIRS[Math.abs(v.hair | 0) % AV.HAIRS.length].id;
      out.hairColor = AV.HAIR_COLORS[Math.abs((v.hair | 0) + 1) % AV.HAIR_COLORS.length].id;
      out.outfitColor = AV.OUTFIT_COLORS[Math.abs(v.shirt | 0) % AV.OUTFIT_COLORS.length].id;
      out.outfit = AV.OUTFITS[Math.abs(v.style | 0) % AV.OUTFITS.length].id;
    }

    /* v3 파츠(face: basic/smile/…) → 눈·입 */
    let legacyFace = null;
    if (v.face != null && IDS.EYES.indexOf(v.face) < 0) legacyFace = FACE_MAP[v.face] || null;
    if (v.face != null && IDS.EYES.indexOf(v.face) >= 0) out.eyes = v.face;  /* 이미 눈 이름이면 */

    out.skin = pick(v.skin, IDS.SKIN, out.skin);
    out.blush = pick(v.blush, IDS.BLUSH, out.blush);
    out.blushColor = pick(v.blushColor, IDS.BLUSH_COL, out.blushColor);
    out.hair = pickPart(v.hair, IDS.HAIR, out.hair);
    out.hairColor = pick(v.hairColor, IDS.HAIR_COL, out.hairColor);
    out.eyes = pick(v.eyes, IDS.EYES, legacyFace ? legacyFace.eyes : out.eyes);
    out.eyeColor = pick(v.eyeColor, IDS.EYE_COL, out.eyeColor);
    out.nose = pick(v.nose, IDS.NOSE, out.nose);
    out.mouth = pick(v.mouth, IDS.MOUTH, legacyFace ? legacyFace.mouth : out.mouth);
    out.hat = pickPart(v.hat, IDS.HAT, out.hat);
    out.glasses = pick(v.glasses, IDS.GLASSES, out.glasses);
    out.prop = pickPart(v.prop, IDS.PROP, out.prop);
    if (v.bag != null) out.prop = pickPart(v.bag, IDS.PROP, out.prop);
    out.plate = pick(v.plate, IDS.PLATE, out.plate);
    out.outfit = pickPart(v.outfit, IDS.OUTFIT, out.outfit);
    out.outfitColor = pick(v.outfitColor, IDS.OUTFIT_COL, out.outfitColor);
    out.print = pick(v.print, IDS.PRINT, out.print);
    out.shoes = pickPart(v.shoes, IDS.SHOES, out.shoes);
    out.shoeColor = pick(v.shoeColor, IDS.SHOE_COL, out.shoeColor);
    return out;
  };

  /* 같은 아바타인지 비교할 때 쓰는 서명 */
  AV.sig = function (v) {
    const n = AV.norm(v);
    return [n.skin, n.blush, n.blushColor, n.hair, n.hairColor, n.eyes, n.eyeColor,
      n.nose, n.mouth, n.hat, n.glasses, n.prop, n.plate,
      n.outfit, n.outfitColor, n.print, n.shoes, n.shoeColor].join('|');
  };

  /* 데모 친구 — 번호/순서로 자연스럽게 다른 파츠 배정 */
  AV.demo = function (i) {
    const n = Math.abs(i | 0);
    return AV.norm({
      skin: AV.SKINS[n % AV.SKINS.length].id,
      blush: AV.BLUSHES[(n + 1) % 4].id,
      blushColor: AV.BLUSH_COLORS[n % AV.BLUSH_COLORS.length].id,
      hair: AV.HAIRS[(n * 3 + 1) % AV.HAIRS.length].id,
      hairColor: AV.HAIR_COLORS[(n * 3 + 1) % AV.HAIR_COLORS.length].id,
      eyes: AV.EYES[(n * 2 + 1) % AV.EYES.length].id,
      eyeColor: AV.EYE_COLORS[(n * 3 + 2) % AV.EYE_COLORS.length].id,
      nose: AV.NOSES[n % 4].id,
      mouth: AV.MOUTHS[(n * 3 + 2) % AV.MOUTHS.length].id,
      outfit: AV.OUTFITS[(n * 3 + 2) % AV.OUTFITS.length].id,
      outfitColor: AV.OUTFIT_COLORS[(n * 4 + 1) % AV.OUTFIT_COLORS.length].id,
      print: AV.PRINTS[(n + 1) % AV.PRINTS.length].id,
      shoes: AV.SHOES[(n + 2) % AV.SHOES.length].id,
      shoeColor: AV.SHOE_COLORS[(n * 2 + 1) % AV.SHOE_COLORS.length].id,
      hat: n % 5 === 0 ? 'cap' : (n % 7 === 0 ? 'clip' : 'none'),
      glasses: n % 9 === 0 ? 'round' : 'none',
      prop: n % 6 === 0 ? 'backpack' : (n % 8 === 0 ? 'neck' : 'none')
    });
  };

  /* 하니쌤 — 선생님 기본 모습 (같은 SD 화풍 · 안경 · 민트 니트) */
  AV.teacher = function () {
    return AV.norm({
      skin: 'peach', blush: 'soft', blushColor: 'rose',
      hair: 'wave', hairColor: 'dbrown', eyes: 'soft', eyeColor: 'brown',
      nose: 'curve', mouth: 'smile',
      outfit: 'knit', outfitColor: 'mint', print: 'none',
      shoes: 'maryjane', shoeColor: 'white',
      hat: 'none', glasses: 'round', prop: 'none', plate: 'gold'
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
    return byId(AV.HAIRS, n.hair).name + ' · ' + byId(AV.OUTFITS, n.outfit).name +
      ' · ' + byId(AV.EYES, n.eyes).name;
  };

  /* ── 기본 크기: 발 기준 높이 150 (월드 px) ───────────────── */
  AV.H = 150;

  /* ── 2.5등신 치비 비율 (h = 1 기준, 발이 0 · 위가 음수) ───── */
  const M = {
    headCY: -0.700, headRX: 0.222, headRY: 0.198,
    eyeDX: 0.098, eyeDY: 0.030, eyeR: 0.060,
    noseY: -0.606, mouthY: -0.552,
    shY: -0.472, hipY: -0.228,
    armX: 0.148, legX: 0.064,
    ankleY: -0.058
  };
  AV.M = M;

  /* ══════════════════════════════════════════════════════════
     그리기 도우미
     ══════════════════════════════════════════════════════════ */
  function ellPath(ctx, cx, cy, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.4, rx), Math.max(0.4, ry), rot || 0, 0, TAU);
  }
  function paint(ctx, fill, ink, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (ink) { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.5, lw || 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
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
  /* 둥근 막대(캡슐) — 살찐 팔다리 */
    function limb(ctx, x1, y1, x2, y2, w1, w2, fill, ink, lw) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const a = Math.max(0.6, w1 / 2), b = Math.max(0.6, w2 / 2);
    const bulge = (a + b) * 0.34;
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -a);
    ctx.quadraticCurveTo(len * 0.55, -bulge, len, -b);
    ctx.arc(len, 0, b, -Math.PI / 2, Math.PI / 2, false);
    ctx.quadraticCurveTo(len * 0.55, bulge, 0, a);
    ctx.arc(0, 0, a, Math.PI / 2, Math.PI * 1.5, false);
    ctx.closePath();
    paint(ctx, fill, ink, lw);
    ctx.restore();
  }
  function capsule(ctx, x1, y1, x2, y2, w, fill, ink, lw) {
    limb(ctx, x1, y1, x2, y2, w, w, fill, ink, lw);
  }
  function starPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr2 = i % 2 ? r * 0.44 : r;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.72);
    ctx.bezierCurveTo(x - s * 1.24, y - s * 0.24, x - s * 0.52, y - s * 1.02, x, y - s * 0.42);
    ctx.bezierCurveTo(x + s * 0.52, y - s * 1.02, x + s * 1.24, y - s * 0.24, x, y + s * 0.72);
    ctx.closePath();
  }
  AV.heartPath = heartPath;
  AV.starPath = starPath;

  /* ══════════════════════════════════════════════════════════
     얼굴 · 머리 그리기
     ══════════════════════════════════════════════════════════ */
  /* 볼록한 볼과 말랑한 턱 — 달걀형 얼굴 */
  function headPath(ctx, h, grow) {
    const g = grow || 0;
    const rx = (M.headRX + g) * h, ry = (M.headRY + g) * h;
    const cy = M.headCY * h;
    ctx.beginPath();
    ctx.moveTo(0, cy - ry);
    ctx.bezierCurveTo(rx * 0.56, cy - ry * 1.01, rx * 1.00, cy - ry * 0.52, rx, cy + ry * 0.08);
    ctx.bezierCurveTo(rx * 1.00, cy + ry * 0.60, rx * 0.62, cy + ry * 0.99, 0, cy + ry);
    ctx.bezierCurveTo(-rx * 0.62, cy + ry * 0.99, -rx * 1.00, cy + ry * 0.60, -rx, cy + ry * 0.08);
    ctx.bezierCurveTo(-rx * 1.00, cy - ry * 0.52, -rx * 0.56, cy - ry * 1.01, 0, cy - ry);
    ctx.closePath();
  }

  function drawHead(ctx, h, skin, lw) {
    const cy = M.headCY * h, rx = M.headRX * h, ry = M.headRY * h;
    /* 귀 */
    [-1, 1].forEach(sgn => {
      ell(ctx, sgn * rx * 0.97, cy + ry * 0.14, 0.030 * h, 0.040 * h, skin.c, INK, lw * 0.9);
      ell(ctx, sgn * rx * 0.97, cy + ry * 0.14, 0.014 * h, 0.022 * h, rgba(skin.s, .55), null, 0);
    });
    /* 얼굴 — 위에서 내려오는 부드러운 빛 */
    const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    g.addColorStop(0, lt(skin.c, 0.30));
    g.addColorStop(0.55, skin.c);
    g.addColorStop(1, mixHex(skin.c, skin.d, 0.35));
    headPath(ctx, h, 0);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
    /* 턱 그늘 */
    ctx.save();
    headPath(ctx, h, 0);
    ctx.clip();
    const sg = ctx.createRadialGradient(0, cy + ry * 1.05, ry * 0.1, 0, cy + ry * 0.92, ry * 0.85);
    sg.addColorStop(0, rgba(skin.s, .20));
    sg.addColorStop(1, rgba(skin.s, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(-rx, cy, rx * 2, ry * 1.2);
    /* 이마 그늘 (앞머리 밑) */
    const fg = ctx.createLinearGradient(0, cy - ry * 0.95, 0, cy - ry * 0.05);
    fg.addColorStop(0, 'rgba(120,80,60,.16)');
    fg.addColorStop(1, 'rgba(120,80,60,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(-rx, cy - ry, rx * 2, ry * 0.95);
    ctx.restore();
  }

  /* ── 볼터치 ─────────────────────────────────────────────── */
  function drawBlush(ctx, h, v) {
    if (v.blush === 'none') return;
    const col = byId(AV.BLUSH_COLORS, v.blushColor).c;
    const cy = M.headCY * h, bx = 0.148 * h, by = cy + 0.082 * h;
    [-1, 1].forEach(sgn => {
      const x = sgn * bx;
      if (v.blush === 'circle') {
        ell(ctx, x, by, 0.044 * h, 0.031 * h, rgba(col, .40), null, 0);
      } else if (v.blush === 'freckle') {
        const g = ctx.createRadialGradient(x, by, 0, x, by, 0.060 * h);
        g.addColorStop(0, rgba(col, .38));
        g.addColorStop(1, rgba(col, 0));
        ellPath(ctx, x, by, 0.062 * h, 0.044 * h);
        ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = rgba(mixHex(col, '#7A4028', 0.55), .58);
        [[-0.020, -0.006], [0.004, -0.014], [0.022, 0.002], [-0.002, 0.012], [0.016, 0.018]].forEach(d => {
          ell(ctx, x + d[0] * h, by + d[1] * h, 0.0055 * h, 0.0055 * h, ctx.fillStyle, null, 0);
        });
      } else if (v.blush === 'heart') {
        heartPath(ctx, x, by, 0.026 * h);
        ctx.fillStyle = rgba(col, .55);
        ctx.fill();
        heartPath(ctx, x - sgn * 0.045 * h, by + 0.014 * h, 0.013 * h);
        ctx.fillStyle = rgba(col, .38);
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(x, by, 0, x, by, 0.064 * h);
        g.addColorStop(0, rgba(col, .48));
        g.addColorStop(0.65, rgba(col, .22));
        g.addColorStop(1, rgba(col, 0));
        ellPath(ctx, x, by, 0.066 * h, 0.046 * h);
        ctx.fillStyle = g; ctx.fill();
      }
    });
  }

  /* ── 눈 ─────────────────────────────────────────────────── */
    function eyePath(ctx, r, style) {
    ctx.beginPath();
    if (style === 'cat') {
      ctx.moveTo(-r * 0.98, r * 0.06);
      ctx.bezierCurveTo(-r * 0.52, -r * 1.14, r * 0.56, -r * 1.08, r * 1.02, -r * 0.30);
      ctx.bezierCurveTo(r * 0.98, r * 0.64, r * 0.30, r * 1.04, -r * 0.28, r * 0.82);
      ctx.bezierCurveTo(-r * 0.72, r * 0.62, -r * 0.96, r * 0.36, -r * 0.98, r * 0.06);
      ctx.closePath();
      return;
    }
    if (style === 'soft') { ctx.ellipse(0, 0, r * 0.99, r * 0.90, 0, 0, TAU); return; }
    ctx.ellipse(0, 0, r * 0.98, r * 1.00, 0, 0, TAU);
  }

  /* 눈 하나 — side: -1(왼눈) / +1(오른눈), 바깥쪽이 +x 가 되도록 뒤집어 그립니다 */
    function drawEye(ctx, cx, cy, r, style, ec, lw, side, skin) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side, 1);

    /* 웃는 눈 · 윙크의 감은 눈 */
    if (style === 'happy') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.94, r * 0.20);
      ctx.quadraticCurveTo(0, -r * 1.05, r * 0.94, r * 0.20);
      ctx.strokeStyle = EYE_INK;
      ctx.lineWidth = Math.max(1.4, lw * 1.5);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.84, r * 0.16);
      ctx.lineTo(r * 1.20, -r * 0.10);
      ctx.lineWidth = Math.max(1.1, lw * 1.1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const rot = style === 'soft' ? 0.15 : (style === 'cat' ? -0.12 : 0);
    ctx.rotate(rot);

    /* 흰자 (테두리 살짝) */
    eyePath(ctx, r * 1.02, style);
    ctx.fillStyle = '#FFF8F0';
    ctx.fill();

    /* 홍채 — 눈을 거의 가득 채웁니다 */
    ctx.save();
    eyePath(ctx, r * 1.02, style);
    ctx.clip();
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, ec.d);
    g.addColorStop(0.42, ec.c);
    g.addColorStop(0.86, ec.l);
    g.addColorStop(1, lt(ec.l, 0.30));
    ellPath(ctx, 0, r * 0.02, r * 0.99, r * 1.00);
    ctx.fillStyle = g;
    ctx.fill();
    /* 동공 */
    ellPath(ctx, 0, r * 0.06, r * 0.40, r * 0.44);
    ctx.fillStyle = 'rgba(38,22,18,.60)';
    ctx.fill();
    /* 윗눈꺼풀 그늘 */
    const tg = ctx.createLinearGradient(0, -r * 1.05, 0, r * 0.30);
    tg.addColorStop(0, 'rgba(44,24,18,.58)');
    tg.addColorStop(0.5, 'rgba(44,24,18,.12)');
    tg.addColorStop(1, 'rgba(44,24,18,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 1.65);
    /* 아래쪽 반사광 */
    const bg2 = ctx.createLinearGradient(0, r * 0.24, 0, r * 1.06);
    bg2.addColorStop(0, rgba(ec.l, 0));
    bg2.addColorStop(1, rgba(ec.l, .60));
    ellPath(ctx, 0, r * 0.10, r * 0.90, r * 0.96);
    ctx.fillStyle = bg2;
    ctx.fill();
    ctx.restore();

    /* 눈 윤곽 — 아래쪽은 가늘게 */
    eyePath(ctx, r * 1.02, style);
    ctx.strokeStyle = 'rgba(58,42,38,.55)';
    ctx.lineWidth = Math.max(0.8, lw * 0.62);
    ctx.stroke();

    /* 윗눈꺼풀 라인 — 위쪽만 두껍게 */
    ctx.beginPath();
    if (style === 'cat') {
      ctx.moveTo(-r * 0.92, r * 0.02);
      ctx.bezierCurveTo(-r * 0.50, -r * 1.06, r * 0.55, -r * 1.00, r * 1.02, -r * 0.28);
    } else if (style === 'soft') {
      ctx.ellipse(0, 0, r * 0.99, r * 0.90, 0, Math.PI * 1.02, Math.PI * 1.98);
    } else {
      ctx.ellipse(0, 0, r * 0.98, r * 1.00, 0, Math.PI * 1.04, Math.PI * 1.96);
    }
    ctx.strokeStyle = EYE_INK;
    ctx.lineWidth = Math.max(1.6, lw * 1.9);
    ctx.lineCap = 'round';
    ctx.stroke();

    /* 반짝이 */
    const hg = ctx.createRadialGradient(-r * 0.32, -r * 0.42, 0, -r * 0.32, -r * 0.42, r * 0.30);
    hg.addColorStop(0, 'rgba(255,255,255,1)');
    hg.addColorStop(0.7, 'rgba(255,255,255,.92)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ellPath(ctx, -r * 0.32, -r * 0.42, r * 0.30, r * 0.28);
    ctx.fillStyle = hg;
    ctx.fill();
    ell(ctx, r * 0.30, r * 0.36, r * 0.13, r * 0.12, 'rgba(255,255,255,.85)', null, 0);
    if (style === 'sparkle') {
      starPath(ctx, r * 0.40, -r * 0.34, r * 0.36);
      ctx.fillStyle = 'rgba(255,255,255,.96)';
      ctx.fill();
      starPath(ctx, -r * 0.06, r * 0.54, r * 0.16);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fill();
    } else {
      ell(ctx, -r * 0.02, r * 0.52, r * 0.09, r * 0.08, 'rgba(255,255,255,.55)', null, 0);
    }

    /* 속눈썹 — 바깥 위쪽으로 */
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.68);
    ctx.lineTo(r * 1.12, -r * 0.92);
    ctx.strokeStyle = EYE_INK;
    ctx.lineWidth = Math.max(1, lw * 1.0);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.94, -r * 0.24);
    ctx.lineTo(r * 1.22, -r * 0.36);
    ctx.stroke();

    /* 졸린 눈 — 윗눈꺼풀로 덮기 */
    if (style === 'sleepy') {
      ctx.beginPath();
      ctx.moveTo(-r * 1.06, -r * 0.52);
      ctx.quadraticCurveTo(0, r * 0.06, r * 1.06, -r * 0.44);
      ctx.lineTo(r * 1.10, -r * 1.30);
      ctx.lineTo(-r * 1.10, -r * 1.30);
      ctx.closePath();
      ctx.fillStyle = skin ? skin.c : '#FFE4CB';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, -r * 0.50);
      ctx.quadraticCurveTo(0, r * 0.08, r * 1.02, -r * 0.42);
      ctx.strokeStyle = EYE_INK;
      ctx.lineWidth = Math.max(1.2, lw * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.92, -r * 0.46);
      ctx.lineTo(r * 1.18, -r * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 윙크는 한쪽만 감습니다 */
  function drawEyes(ctx, h, v, lw, back, skin) {
    if (back) return;
    const ec = byId(AV.EYE_COLORS, v.eyeColor);
    const cy = M.headCY * h + M.eyeDY * h;
    const r = M.eyeR * h, dx = M.eyeDX * h;
    const st = v.eyes;
    if (st === 'wink') {
      drawEye(ctx, -dx, cy, r, 'big', ec, lw, -1, skin);
      drawEye(ctx, dx, cy + 0.004 * h, r, 'happy', ec, lw, 1, skin);
      return;
    }
    drawEye(ctx, -dx, cy, r, st, ec, lw, -1, skin);
    drawEye(ctx, dx, cy, r, st, ec, lw, 1, skin);
    /* 볼록한 눈두덩 아래 그늘 */
    [-1, 1].forEach(sgn => {
      ellPath(ctx, sgn * dx, cy + r * 1.02, r * 0.80, r * 0.22);
      ctx.fillStyle = 'rgba(196,138,104,.14)';
      ctx.fill();
    });
  }

  /* ── 코 ─────────────────────────────────────────────────── */
  function drawNose(ctx, h, v, skin, lw) {
    const y = M.noseY * h, x = 0;
    const c = mixHex(skin.d, '#A86A48', 0.35);
    if (v.nose === 'none') return;
    if (v.nose === 'dot') {
      ell(ctx, x, y, 0.011 * h, 0.009 * h, rgba(c, .85), null, 0);
    } else if (v.nose === 'curve') {
      ctx.beginPath();
      ctx.moveTo(-0.011 * h, y - 0.003 * h);
      ctx.quadraticCurveTo(0, y + 0.011 * h, 0.011 * h, y - 0.003 * h);
      ctx.strokeStyle = rgba(c, .80);
      ctx.lineWidth = Math.max(1, lw * 0.85);
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (v.nose === 'tiny') {
      ctx.beginPath();
      ctx.moveTo(0.002 * h, y - 0.012 * h);
      ctx.quadraticCurveTo(0.016 * h, y + 0.006 * h, -0.002 * h, y + 0.008 * h);
      ctx.strokeStyle = rgba(c, .85);
      ctx.lineWidth = Math.max(1, lw * 0.8);
      ctx.stroke();
      ell(ctx, 0.006 * h, y - 0.008 * h, 0.006 * h, 0.005 * h, 'rgba(255,255,255,.35)', null, 0);
    } else {
      ell(ctx, x, y, 0.018 * h, 0.013 * h, rgba(c, .55), null, 0);
      ell(ctx, x - 0.004 * h, y - 0.004 * h, 0.007 * h, 0.005 * h, 'rgba(255,255,255,.42)', null, 0);
    }
  }

  /* ── 입 ─────────────────────────────────────────────────── */
  function drawMouth(ctx, h, v, lw) {
    const y = M.mouthY * h;
    const k = v.mouth;
    const lwm = Math.max(1, lw * 0.95);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (k === 'beam') {
      /* 방긋 — 벌어진 웃음 */
      ctx.beginPath();
      ctx.moveTo(-0.036 * h, y - 0.006 * h);
      ctx.quadraticCurveTo(0, y - 0.012 * h, 0.036 * h, y - 0.006 * h);
      ctx.quadraticCurveTo(0.026 * h, y + 0.036 * h, 0, y + 0.038 * h);
      ctx.quadraticCurveTo(-0.026 * h, y + 0.036 * h, -0.036 * h, y - 0.006 * h);
      ctx.closePath();
      ctx.fillStyle = MOUTH_IN;
      ctx.fill();
      ctx.strokeStyle = '#7A3A3C';
      ctx.lineWidth = lwm * 0.8;
      ctx.stroke();
      /* 혀 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-0.036 * h, y - 0.006 * h);
      ctx.quadraticCurveTo(0, y - 0.012 * h, 0.036 * h, y - 0.006 * h);
      ctx.quadraticCurveTo(0.026 * h, y + 0.036 * h, 0, y + 0.038 * h);
      ctx.quadraticCurveTo(-0.026 * h, y + 0.036 * h, -0.036 * h, y - 0.006 * h);
      ctx.clip();
      ell(ctx, 0, y + 0.033 * h, 0.026 * h, 0.017 * h, '#E88A8E', null, 0);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(-0.036 * h, y - 0.012 * h, 0.072 * h, 0.010 * h);
      ctx.restore();
      return;
    }
    if (k === 'smile') {
      ctx.beginPath();
      ctx.moveTo(-0.026 * h, y - 0.002 * h);
      ctx.quadraticCurveTo(0, y + 0.024 * h, 0.026 * h, y - 0.002 * h);
      ctx.strokeStyle = '#8A4A48';
      ctx.lineWidth = lwm;
      ctx.stroke();
      return;
    }
    if (k === 'cat') {
      ctx.beginPath();
      ctx.moveTo(-0.030 * h, y - 0.004 * h);
      ctx.quadraticCurveTo(-0.016 * h, y + 0.018 * h, -0.002 * h, y - 0.004 * h);
      ctx.quadraticCurveTo(0.012 * h, y + 0.018 * h, 0.028 * h, y - 0.004 * h);
      ctx.strokeStyle = '#8A4A48';
      ctx.lineWidth = lwm;
      ctx.stroke();
      return;
    }
    if (k === 'shy') {
      ctx.beginPath();
      ctx.moveTo(-0.020 * h, y + 0.004 * h);
      ctx.quadraticCurveTo(-0.006 * h, y - 0.006 * h, 0.002 * h, y + 0.004 * h);
      ctx.quadraticCurveTo(0.010 * h, y + 0.012 * h, 0.020 * h, y + 0.002 * h);
      ctx.strokeStyle = '#8A4A48';
      ctx.lineWidth = lwm;
      ctx.stroke();
      return;
    }
    if (k === 'wow') {
      ell(ctx, 0, y + 0.014 * h, 0.019 * h, 0.025 * h, MOUTH_IN, '#7A3A3C', lwm * 0.8);
      ell(ctx, 0, y + 0.026 * h, 0.012 * h, 0.010 * h, '#E88A8E', null, 0);
      return;
    }
    if (k === 'tongue') {
      ctx.beginPath();
      ctx.moveTo(-0.026 * h, y - 0.004 * h);
      ctx.quadraticCurveTo(0, y + 0.016 * h, 0.026 * h, y - 0.004 * h);
      ctx.strokeStyle = '#8A4A48';
      ctx.lineWidth = lwm;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.014 * h, y + 0.008 * h);
      ctx.quadraticCurveTo(-0.012 * h, y + 0.044 * h, 0, y + 0.048 * h);
      ctx.quadraticCurveTo(0.014 * h, y + 0.044 * h, 0.014 * h, y + 0.008 * h);
      ctx.closePath();
      ctx.fillStyle = '#EE8C90';
      ctx.fill();
      ctx.strokeStyle = '#B65A5E';
      ctx.lineWidth = lwm * 0.75;
      ctx.stroke();
      return;
    }
    if (k === 'pout') {
      ctx.beginPath();
      ctx.moveTo(-0.016 * h, y + 0.008 * h);
      ctx.quadraticCurveTo(0, y - 0.008 * h, 0.016 * h, y + 0.008 * h);
      ctx.strokeStyle = '#8A4A48';
      ctx.lineWidth = lwm * 1.15;
      ctx.stroke();
      return;
    }
    /* grin — 씨익 */
    ctx.beginPath();
    ctx.moveTo(-0.030 * h, y - 0.002 * h);
    ctx.quadraticCurveTo(-0.004 * h, y + 0.026 * h, 0.030 * h, y - 0.010 * h);
    ctx.strokeStyle = '#8A4A48';
    ctx.lineWidth = lwm;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.026 * h, y - 0.012 * h);
    ctx.lineTo(0.034 * h, y - 0.020 * h);
    ctx.stroke();
  }

  /* ══════════════════════════════════════════════════════════
     머리카락
     ══════════════════════════════════════════════════════════ */
  /* 머리카락 세로 그라데이션 (canvas ctx 를 인자로) */
  function hairFill(ctx, col, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, lt(col.c, 0.22));
    g.addColorStop(0.42, col.c);
    g.addColorStop(1, col.d);
    return g;
  }

  /* 앞머리 아래 가장자리 — [x(rx 배수), y(cy 기준 h 배수)] 왼쪽 → 오른쪽 */
  const CAP = {
    short: { side: 0.045, edge: [[-1.00, 0.045], [-0.80, -0.125], [-0.56, -0.098], [-0.30, -0.140], [-0.04, -0.100], [0.22, -0.142], [0.48, -0.098], [0.74, -0.128], [1.00, 0.045]] },
    dandy: { side: 0.042, edge: [[-1.00, 0.042], [-0.82, -0.118], [-0.56, -0.092], [-0.26, -0.148], [0.04, -0.105], [0.34, -0.150], [0.62, -0.100], [0.84, -0.125], [1.00, 0.030]] },
    bob: { side: 0.080, edge: [[-1.00, 0.080], [-0.82, -0.120], [-0.58, -0.092], [-0.32, -0.142], [-0.02, -0.096], [0.28, -0.144], [0.56, -0.094], [0.82, -0.122], [1.00, 0.080]] },
    wave: { side: 0.090, edge: [[-1.00, 0.090], [-0.80, -0.112], [-0.54, -0.086], [-0.26, -0.140], [0.04, -0.090], [0.36, -0.142], [0.66, -0.092], [0.86, -0.118], [1.00, 0.090]] },
    twin: { side: 0.062, edge: [[-1.00, 0.062], [-0.82, -0.124], [-0.58, -0.096], [-0.30, -0.144], [0.00, -0.098], [0.30, -0.146], [0.58, -0.096], [0.82, -0.126], [1.00, 0.062]] },
    pony: { side: 0.052, edge: [[-1.00, 0.052], [-0.84, -0.126], [-0.62, -0.100], [-0.36, -0.146], [-0.06, -0.108], [0.24, -0.148], [0.52, -0.104], [0.80, -0.126], [1.00, 0.052]] },
    bun: { side: 0.050, edge: [[-1.00, 0.050], [-0.82, -0.122], [-0.62, -0.096], [-0.34, -0.144], [-0.04, -0.106], [0.26, -0.146], [0.54, -0.100], [0.80, -0.122], [1.00, 0.050]] },
    half: { side: 0.086, edge: [[-1.00, 0.086], [-0.80, -0.118], [-0.56, -0.090], [-0.28, -0.140], [0.02, -0.094], [0.32, -0.142], [0.60, -0.092], [0.84, -0.120], [1.00, 0.086]] },
    bang: { side: 0.095, edge: [[-1.00, 0.095], [-0.86, -0.110], [-0.66, -0.128], [-0.44, -0.106], [-0.20, -0.130], [0.04, -0.108], [0.28, -0.130], [0.52, -0.106], [0.76, -0.126], [1.00, 0.095]] },
    curly: { side: 0.092, edge: [[-1.00, 0.092], [-0.86, -0.106], [-0.64, -0.146], [-0.42, -0.104], [-0.18, -0.148], [0.06, -0.106], [0.30, -0.150], [0.54, -0.104], [0.78, -0.140], [1.00, 0.092]] }
  };

  /* 머리 뒤 덩어리 (몸보다 먼저) */
    function hairBack(ctx, h, v, col, lw) {
    const cy = M.headCY * h, rx = M.headRX * h, ry = M.headRY * h;
    const style = v.hair;
    const g = hairFill(ctx, col, cy - ry * 1.1, cy + ry * 1.2);

    /* 두상 덩어리 — 살짝만 두껍게 */
    ell(ctx, 0, cy - 0.004 * h, rx * 1.02, ry * 1.04, g, INK, lw);

    const LONG = { bob: -0.40, wave: -0.28, half: -0.38, curly: -0.40, twin: -0.42 };
    const bottom = LONG[style];
    if (bottom != null) {
      const spread = style === 'curly' ? 1.16 : (style === 'wave' ? 1.14 : 1.08);
      const by = bottom * h;
      const g2 = hairFill(ctx, col, cy, by + 0.04 * h);
      ctx.beginPath();
      ctx.moveTo(-rx * 1.00, cy + ry * 0.10);
      ctx.bezierCurveTo(-rx * spread, cy + ry * 1.10, -rx * 0.96, by, -rx * 0.50, by);
      ctx.quadraticCurveTo(0, by + 0.045 * h, rx * 0.50, by);
      ctx.bezierCurveTo(rx * 0.96, by, rx * spread, cy + ry * 1.10, rx * 1.00, cy + ry * 0.10);
      ctx.quadraticCurveTo(0, cy - ry * 1.0, -rx * 1.00, cy + ry * 0.10);
      ctx.closePath();
      ctx.fillStyle = g2;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
      /* 머리결 */
      ctx.strokeStyle = rgba(col.d, .30);
      ctx.lineWidth = Math.max(0.8, lw * 0.55);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * rx * 0.40, cy + ry * 1.0);
        ctx.quadraticCurveTo(i * rx * 0.50, (cy + by) / 2, i * rx * 0.42, by + 0.02 * h);
        ctx.stroke();
      }
    }
    if (style === 'twin') {
      /* 양갈래 — 양옆으로 묶은 큰 뭉치 */
      const g3 = hairFill(ctx, col, cy, cy + 0.34 * h);
      [-1, 1].forEach(sgn => {
        ctx.beginPath();
        ctx.moveTo(sgn * rx * 0.80, cy + ry * 0.05);
        ctx.bezierCurveTo(sgn * rx * 1.22, cy + ry * 0.25, sgn * rx * 1.18, cy + ry * 1.15, sgn * rx * 0.98, cy + ry * 1.62);
        ctx.bezierCurveTo(sgn * rx * 0.90, cy + ry * 1.82, sgn * rx * 0.72, cy + ry * 1.74, sgn * rx * 0.72, cy + ry * 1.42);
        ctx.bezierCurveTo(sgn * rx * 0.94, cy + ry * 1.10, sgn * rx * 0.92, cy + ry * 0.55, sgn * rx * 0.80, cy + ry * 0.05);
        ctx.closePath();
        ctx.fillStyle = g3;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw;
        ctx.stroke();
      });
    }
    if (style === 'pony') {
      const g4 = hairFill(ctx, col, cy, cy + 0.30 * h);
      ctx.beginPath();
      ctx.moveTo(rx * 0.36, cy - ry * 0.62);
      ctx.bezierCurveTo(rx * 1.30, cy - ry * 0.90, rx * 1.36, cy + ry * 1.5, rx * 0.80, cy + ry * 2.7);
      ctx.bezierCurveTo(rx * 0.96, cy + ry * 1.3, rx * 0.80, cy + ry * 0.35, rx * 0.24, cy + ry * 0.30);
      ctx.closePath();
      ctx.fillStyle = g4;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    if (style === 'half') {
      const g5 = hairFill(ctx, col, cy, cy + 0.34 * h);
      ctx.beginPath();
      ctx.moveTo(-rx * 0.26, cy + ry * 0.9);
      ctx.bezierCurveTo(-rx * 0.52, cy + ry * 1.8, -rx * 0.20, cy + ry * 2.5, rx * 0.10, cy + ry * 2.4);
      ctx.bezierCurveTo(rx * 0.30, cy + ry * 2.3, rx * 0.24, cy + ry * 1.5, rx * 0.26, cy + ry * 0.9);
      ctx.closePath();
      ctx.fillStyle = g5;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  /* 머리 앞 덮개 + 앞머리 + 옆머리 */
    function hairFront(ctx, h, v, col, lw, back) {
    const cy = M.headCY * h;
    const rx = (M.headRX + 0.012) * h, ry = (M.headRY + 0.014) * h;
    const style = v.hair;
    const cfg = CAP[style] || CAP.bob;

    /* ① 옆머리 (관자에서 볼 옆으로 흘러내리는 가닥) — 덮개보다 먼저 그려 겹침 */
    const drop = (style === 'short' || style === 'dandy' || style === 'pony' || style === 'bun') ? -1
      : (style === 'bang' ? 0.098 : 0.070);
    if (drop > 0) [-1, 1].forEach(sgn => {
      const y0 = cy - ry * 0.55, y1 = cy + drop * h;
      const g = hairFill(ctx, col, y0, y1);
      ctx.beginPath();
      ctx.moveTo(sgn * rx * 0.58, y0);
      ctx.quadraticCurveTo(sgn * rx * 1.06, cy - ry * 0.30, sgn * rx * 1.04, cy + drop * h * 0.45);
      ctx.quadraticCurveTo(sgn * rx * 1.00, y1 - ry * 0.05, sgn * rx * 0.86, y1);
      ctx.quadraticCurveTo(sgn * rx * 0.86, cy + ry * 0.35, sgn * rx * 0.74, y0);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.95;
      ctx.lineJoin = 'round';
      ctx.stroke();
    });

    /* ② 정수리 덮개 + 앞머리 */
    const capPath = () => {
      ctx.beginPath();
      ctx.moveTo(-rx, cy + cfg.side * h);
      /* 정수리 — 뭉침이 살아 있는 울퉁불퉁한 곡선 */
      ctx.lineTo(-rx * 1.02, cy - ry * 0.14);
      const N = 48;
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const a = Math.PI * (1 - t);
        const wob = 1 + 0.016 * Math.sin(t * Math.PI * 3.4 + 0.7) + 0.008 * Math.sin(t * Math.PI * 7.2);
        ctx.lineTo(Math.cos(a) * rx * 1.03 * wob, cy - Math.sin(a) * ry * 1.05 * wob);
      }
      ctx.lineTo(rx, cy + cfg.side * h);
      const pts = cfg.edge.slice().reverse().map(p => [p[0] * rx, cy + p[1] * h]);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1], p = pts[i];
        ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.closePath();
    };
    capPath();
    ctx.fillStyle = hairFill(ctx, col, cy - ry * 1.15, cy + 0.10 * h);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();

    /* ③ 윤기 · 머리결 */
    ctx.save();
    capPath();
    ctx.clip();
    ctx.strokeStyle = rgba(col.l, .58);
    ctx.lineWidth = Math.max(1, 0.014 * h);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.56, cy - ry * 0.62);
    ctx.quadraticCurveTo(-rx * 0.26, cy - ry * 0.98, rx * 0.10, cy - ry * 0.80);
    ctx.stroke();
    ctx.strokeStyle = rgba(col.l, .30);
    ctx.lineWidth = Math.max(1, 0.009 * h);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.24, cy - ry * 0.26);
    ctx.quadraticCurveTo(rx * 0.06, cy - ry * 0.58, rx * 0.36, cy - ry * 0.40);
    ctx.stroke();
    /* 가닥 결 */
    ctx.strokeStyle = rgba(col.d, .20);
    ctx.lineWidth = Math.max(0.7, lw * 0.5);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * rx * 0.46 + rx * 0.08, cy - ry * 1.0);
      ctx.quadraticCurveTo(i * rx * 0.54, cy - ry * 0.55, i * rx * 0.62, cy - ry * 0.25);
      ctx.stroke();
    }
    ctx.restore();

    /* ④ 스타일별 장식 */
    if (style === 'bun') {
      const gb = hairFill(ctx, col, cy - ry * 1.7, cy - ry * 1.0);
      ell(ctx, 0.004 * h, cy - ry * 1.36, 0.074 * h, 0.064 * h, gb, INK, lw);
      ctx.strokeStyle = rgba(col.d, .45);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      ctx.beginPath();
      ctx.arc(0.004 * h, cy - ry * 1.36, 0.048 * h, -0.5, 1.5);
      ctx.stroke();
      rr(ctx, -0.030 * h, cy - ry * 1.02, 0.060 * h, 0.022 * h, 0.010 * h, '#FF9CC0', INK, lw * 0.7);
    }
    if (style === 'twin') {
      [-1, 1].forEach(sgn => {
        ell(ctx, sgn * rx * 0.98, cy + ry * 0.16, 0.026 * h, 0.026 * h, '#FF9CC0', INK, lw * 0.7);
        ell(ctx, sgn * rx * 0.98, cy + ry * 0.16, 0.012 * h, 0.012 * h, '#FFC8DA', null, 0);
      });
    }
    if (style === 'pony') {
      ell(ctx, rx * 0.90, cy - ry * 0.74, 0.030 * h, 0.024 * h, '#8FD0F0', INK, lw * 0.7);
    }
    if (style === 'half') {
      rr(ctx, -0.034 * h, cy - ry * 0.96, 0.068 * h, 0.024 * h, 0.010 * h, '#FFD166', INK, lw * 0.7);
    }
    if (style === 'curly') {
      [[-0.84, 0.10], [0.84, 0.12], [-0.66, 0.40], [0.70, 0.36], [-0.30, 0.28], [0.36, 0.30]].forEach(([fx, fy]) => {
        ell(ctx, fx * rx, cy + fy * ry, 0.024 * h, 0.022 * h, col.c, INK, lw * 0.65);
      });
    }
    if (back) {
      ctx.strokeStyle = rgba(col.d, .22);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      ctx.beginPath();
      ctx.moveTo(0, cy - ry * 1.0);
      ctx.lineTo(0, cy + ry * 0.75);
      ctx.stroke();
    }
  }

  /* ══════════════════════════════════════════════════════════
     몸통 · 옷
     ══════════════════════════════════════════════════════════ */
    function torsoPath(ctx, h, wS, wH, hem, waist) {
    const sh = M.shY * h;
    const hemy = hem * h;
    const wa = sh + (hemy - sh) * 0.44;
    const wW = waist || 0.92;
    ctx.beginPath();
    ctx.moveTo(-wS * 0.78 * h, sh + 0.052 * h);
    ctx.quadraticCurveTo(-wS * 1.06 * h, sh + 0.002 * h, -wS * 0.44 * h, sh - 0.022 * h);
    ctx.quadraticCurveTo(0, sh - 0.054 * h, wS * 0.44 * h, sh - 0.022 * h);
    ctx.quadraticCurveTo(wS * 1.06 * h, sh + 0.002 * h, wS * 0.78 * h, sh + 0.052 * h);
    ctx.bezierCurveTo(wS * 1.04 * h, sh + 0.105 * h, wS * wW * 1.00 * h, wa, wH * h, hemy);
    ctx.quadraticCurveTo(0, hemy + 0.032 * h, -wH * h, hemy);
    ctx.bezierCurveTo(-wS * wW * 1.00 * h, wa, -wS * 1.04 * h, sh + 0.105 * h, -wS * 0.78 * h, sh + 0.052 * h);
    ctx.closePath();
  }

  function bodyGrad(ctx, col, topY, botY) {
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, lt(col.c, 0.20));
    g.addColorStop(0.5, col.c);
    g.addColorStop(1, mixHex(col.c, col.d, 0.55));
    return g;
  }

  /* 프린트 (픽셀 하트 · 게임기 · 토끼 · 별) */
  function drawPrint(ctx, h, kind, col, cx, cy, size) {
    if (kind === 'none') return;
    const s = size || 0.052 * h;
    const light = mixHex(lt(col.c, 0.92), '#FFFFFF', 0.35);
    const dark = mixHex(col.d, '#3A2A20', 0.12);
    if (kind === 'heart') {
      /* 픽셀 하트 — 작은 사각형 격자 */
      const px = s / 7;
      const grid = [
        [1, 1, 0, 1, 1],
        [1, 1, 1, 1, 1],
        [0, 1, 1, 1, 0],
        [0, 0, 1, 0, 0]
      ];
      grid.forEach((row, r) => row.forEach((v, c) => {
        if (!v) return;
        ctx.fillStyle = light;
        ctx.fillRect(cx - px * 2.5 + c * px, cy - px * 2 + r * px, px * 0.96, px * 0.96);
      }));
      return;
    }
    if (kind === 'game') {
      rr(ctx, cx - s * 0.62, cy - s * 0.42, s * 1.24, s * 0.84, s * 0.14, light, dark, Math.max(0.8, h * 0.004));
      ctx.fillStyle = dark;
      ctx.fillRect(cx - s * 0.40, cy - s * 0.12, s * 0.12, s * 0.34);
      ctx.fillRect(cx - s * 0.51, cy - s * 0.00, s * 0.34, s * 0.12);
      ell(ctx, cx + s * 0.30, cy - s * 0.12, s * 0.09, s * 0.09, dark, null, 0);
      ell(ctx, cx + s * 0.46, cy + s * 0.10, s * 0.09, s * 0.09, dark, null, 0);
      return;
    }
    if (kind === 'bunny') {
      ctx.fillStyle = light;
      ell(ctx, cx - s * 0.22, cy - s * 0.62, s * 0.13, s * 0.30, light, dark, Math.max(0.7, h * 0.004));
      ell(ctx, cx + s * 0.22, cy - s * 0.62, s * 0.13, s * 0.30, light, dark, Math.max(0.7, h * 0.004));
      ell(ctx, cx, cy + s * 0.10, s * 0.38, s * 0.34, light, dark, Math.max(0.7, h * 0.004));
      ell(ctx, cx - s * 0.13, cy + s * 0.06, s * 0.05, s * 0.06, dark, null, 0);
      ell(ctx, cx + s * 0.13, cy + s * 0.06, s * 0.05, s * 0.06, dark, null, 0);
      ell(ctx, cx, cy + s * 0.20, s * 0.05, s * 0.04, '#FF9FB0', null, 0);
      return;
    }
    /* 별 */
    starPath(ctx, cx, cy, s * 0.62);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(0.7, h * 0.004);
    ctx.stroke();
  }

  /* 상의 — 스타일별 실루엣 + 디테일 */
  function drawTop(ctx, h, v, ocol, skin, lw, back) {
    const kind = v.outfit;
    const sh = M.shY * h;
    let wS = 0.150, wH = 0.156, hem = M.hipY;

    if (kind === 'hoodie') { wS = 0.158; wH = 0.170; hem = -0.186; }
    else if (kind === 'sweat') { wS = 0.152; wH = 0.162; hem = -0.196; }
    else if (kind === 'knit') { wS = 0.150; wH = 0.156; hem = -0.262; }
    else if (kind === 'overall') { wS = 0.146; wH = 0.150; hem = -0.252; }
    else if (kind === 'jumper') { wS = 0.156; wH = 0.164; hem = -0.208; }
    else if (kind === 'dress') { wS = 0.148; wH = 0.152; hem = -0.268; }
    else if (kind === 'cargo') { wS = 0.148; wH = 0.152; hem = -0.252; }
    else if (kind === 'track') { wS = 0.152; wH = 0.160; hem = -0.206; }

    /* 후드 — 목 뒤로 올라오는 부분 */
    if (kind === 'hoodie') {
      ctx.beginPath();
      ctx.moveTo(-0.118 * h, sh + 0.010 * h);
      ctx.quadraticCurveTo(0, sh - 0.086 * h, 0.118 * h, sh + 0.010 * h);
      ctx.quadraticCurveTo(0, sh + 0.052 * h, -0.118 * h, sh + 0.010 * h);
      ctx.closePath();
      ctx.fillStyle = dk(ocol.c, 0.10);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    /* 원피스 치마 — 몸통보다 먼저 */
    if (kind === 'dress') {
      ctx.beginPath();
      ctx.moveTo(-0.140 * h, -0.268 * h);
      ctx.quadraticCurveTo(-0.205 * h, -0.210 * h, -0.196 * h, -0.128 * h);
      ctx.quadraticCurveTo(0, -0.098 * h, 0.196 * h, -0.128 * h);
      ctx.quadraticCurveTo(0.205 * h, -0.210 * h, 0.140 * h, -0.268 * h);
      ctx.closePath();
      const gd = ctx.createLinearGradient(0, -0.268 * h, 0, -0.10 * h);
      gd.addColorStop(0, ocol.c);
      gd.addColorStop(1, mixHex(ocol.c, ocol.d, 0.5));
      ctx.fillStyle = gd;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
      /* 주름 */
      ctx.strokeStyle = rgba(ocol.d, .45);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      [-0.10, 0, 0.10].forEach(fx => {
        ctx.beginPath();
        ctx.moveTo(fx * h, -0.250 * h);
        ctx.quadraticCurveTo(fx * 1.7 * h, -0.190 * h, fx * 1.9 * h, -0.108 * h);
        ctx.stroke();
      });
    }
    /* 니트 + 체크 치마 */
    if (kind === 'knit') {
      /* 흰 셔츠 깃 */
      rr(ctx, -0.070 * h, sh - 0.012 * h, 0.140 * h, 0.050 * h, 0.020 * h, '#FFFDF8', INK, lw * 0.85);
      /* 체크 치마 */
      const skirtTop = -0.262 * h, skirtBot = -0.150 * h;
      ctx.beginPath();
      ctx.moveTo(-0.128 * h, skirtTop);
      ctx.lineTo(-0.172 * h, skirtBot);
      ctx.quadraticCurveTo(0, skirtBot - 0.020 * h, 0.172 * h, skirtBot);
      ctx.lineTo(0.128 * h, skirtTop);
      ctx.closePath();
      const gs = ctx.createLinearGradient(0, skirtTop, 0, skirtBot);
      gs.addColorStop(0, dk(ocol.c, 0.06));
      gs.addColorStop(1, mixHex(ocol.c, '#7A5A40', 0.45));
      ctx.fillStyle = gs;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
      /* 체크 무늬 + 주름 */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-0.128 * h, skirtTop);
      ctx.lineTo(-0.172 * h, skirtBot);
      ctx.quadraticCurveTo(0, skirtBot - 0.020 * h, 0.172 * h, skirtBot);
      ctx.lineTo(0.128 * h, skirtTop);
      ctx.closePath();
      ctx.clip();
      ctx.strokeStyle = 'rgba(120,70,40,.30)';
      ctx.lineWidth = Math.max(0.8, h * 0.006);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 0.046 * h, skirtTop);
        ctx.lineTo(i * 0.062 * h, skirtBot);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = Math.max(0.7, h * 0.004);
      for (let i = 1; i <= 2; i++) {
        const yy = skirtTop + (skirtBot - skirtTop) * (i / 3);
        ctx.beginPath();
        ctx.moveTo(-0.160 * h, yy);
        ctx.lineTo(0.160 * h, yy);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 몸통 */
    torsoPath(ctx, h, wS, wH, hem);
    const gb = bodyGrad(ctx, kind === 'overall' ? { c: '#FFFCF4', d: '#E4D8C4' } : ocol, sh - 0.05 * h, hem * h);
    ctx.fillStyle = gb;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();

    /* ── 옷 디테일 ── */
    ctx.save();
    torsoPath(ctx, h, wS, wH, hem);
    ctx.clip();

    if (kind === 'hoodie' || kind === 'sweat') {
      /* 소매 이음선 · 밑단 밴딩 */
      ctx.strokeStyle = rgba(ocol.d, .55);
      ctx.lineWidth = Math.max(0.9, lw * 0.7);
      ctx.beginPath();
      ctx.moveTo(-wS * 0.92 * h, sh + 0.050 * h);
      ctx.quadraticCurveTo(-wS * 0.70 * h, sh + 0.100 * h, -wS * 0.62 * h, sh + 0.150 * h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wS * 0.92 * h, sh + 0.050 * h);
      ctx.quadraticCurveTo(wS * 0.70 * h, sh + 0.100 * h, wS * 0.62 * h, sh + 0.150 * h);
      ctx.stroke();
      /* 밴드 */
      ctx.fillStyle = rgba(ocol.d, .35);
      ctx.fillRect(-wH * h, (hem + 0.030) * h, wH * 2 * h, 0.030 * h);
      ctx.strokeStyle = rgba(ocol.d, .55);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      for (let x = -wH * h + 0.012 * h; x < wH * h; x += 0.024 * h) {
        ctx.beginPath();
        ctx.moveTo(x, (hem + 0.030) * h);
        ctx.lineTo(x, hem * h + 0.002 * h);
        ctx.stroke();
      }
      if (kind === 'hoodie') {
        /* 캥거루 주머니 */
        ctx.beginPath();
        ctx.moveTo(-0.084 * h, -0.250 * h);
        ctx.quadraticCurveTo(0, -0.236 * h, 0.084 * h, -0.250 * h);
        ctx.lineTo(0.074 * h, -0.192 * h);
        ctx.quadraticCurveTo(0, -0.180 * h, -0.074 * h, -0.192 * h);
        ctx.closePath();
        ctx.fillStyle = rgba(ocol.d, .22);
        ctx.fill();
        ctx.strokeStyle = rgba(ocol.d, .65);
        ctx.lineWidth = Math.max(1, lw * 0.8);
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      /* 프린트 */
      drawPrint(ctx, h, v.print, ocol, 0, sh + 0.098 * h, 0.062 * h);
    } else if (kind === 'knit') {
      /* 니트 세로 결 */
      ctx.strokeStyle = rgba(ocol.d, .40);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 0.040 * h, sh + 0.010 * h);
        ctx.lineTo(i * 0.040 * h, hem * h);
        ctx.stroke();
      }
      /* 단추 */
      ctx.fillStyle = '#FFF3D6';
      [ -0.150, -0.196 ].forEach(yy => {
        ell(ctx, 0.062 * h, yy * h, 0.012 * h, 0.012 * h, '#FFF3D6', INK, lw * 0.6);
      });
    } else if (kind === 'jumper') {
      /* 지퍼 */
      ctx.strokeStyle = rgba(ocol.d, .8);
      ctx.lineWidth = Math.max(1, lw * 0.9);
      ctx.beginPath();
      ctx.moveTo(0, sh - 0.03 * h);
      ctx.lineTo(0, hem * h);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = Math.max(0.8, lw * 0.5);
      for (let y = sh - 0.01 * h; y < hem * h; y += 0.020 * h) {
        ctx.beginPath();
        ctx.moveTo(-0.008 * h, y);
        ctx.lineTo(0.008 * h, y);
        ctx.stroke();
      }
      /* 밑단 밴드 */
      ctx.fillStyle = rgba(ocol.d, .35);
      ctx.fillRect(-wH * h, (hem + 0.026) * h, wH * 2 * h, 0.026 * h);
    } else if (kind === 'overall') {
      /* 멜빵 바지 위 — 가슴판 */
      ctx.fillStyle = ocol.c;
      ctx.beginPath();
      ctx.moveTo(-0.072 * h, sh + 0.020 * h);
      ctx.lineTo(0.072 * h, sh + 0.020 * h);
      ctx.lineTo(0.076 * h, -0.300 * h);
      ctx.lineTo(-0.076 * h, -0.300 * h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();
      ctx.strokeStyle = rgba(ocol.d, .7);
      ctx.lineWidth = Math.max(0.8, lw * 0.6);
      ctx.beginPath();
      ctx.moveTo(-0.070 * h, -0.302 * h);
      ctx.lineTo(0.070 * h, -0.302 * h);
      ctx.stroke();
    } else if (kind === 'track') {
      /* 옆 줄 */
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = .8;
      ctx.fillRect(-wS * 1.01 * h, sh + 0.040 * h, 0.016 * h, (hem - sh - 0.03) * h);
      ctx.fillRect(wS * 1.01 * h - 0.016 * h, sh + 0.040 * h, 0.016 * h, (hem - sh - 0.03) * h);
      ctx.globalAlpha = 1;
      /* 깃 */
      rr(ctx, -0.058 * h, sh - 0.036 * h, 0.116 * h, 0.040 * h, 0.016 * h, '#FFFFFF', INK, lw * 0.75);
    } else if (kind === 'dress') {
      /* 허리 리본 */
      ctx.fillStyle = '#FF9CC0';
      heartPath(ctx, 0, -0.276 * h, 0.020 * h);
      ctx.fillStyle = '#FF9CC0';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.6;
      ctx.stroke();
    } else if (kind === 'cargo') {
      /* 가슴 프린트 */
      drawPrint(ctx, h, v.print, ocol, 0, sh + 0.092 * h, 0.048 * h);
    }
    ctx.restore();

    /* 셔츠 깃 (니트 · 원피스) */
    if (kind === 'knit' || kind === 'dress') {
      ctx.beginPath();
      ctx.moveTo(-0.058 * h, sh - 0.020 * h);
      ctx.lineTo(0, sh + 0.030 * h);
      ctx.lineTo(0.058 * h, sh - 0.020 * h);
      ctx.strokeStyle = rgba(ocol.d, .7);
      ctx.lineWidth = Math.max(1, lw * 0.8);
      ctx.stroke();
    }
    /* 멜빵 끈 */
    if (kind === 'overall') {
      capsule(ctx, -0.078 * h, sh + 0.024 * h, -0.060 * h, -0.300 * h, 0.028 * h, ocol.c, INK, lw * 0.8);
      capsule(ctx, 0.078 * h, sh + 0.024 * h, 0.060 * h, -0.300 * h, 0.028 * h, ocol.c, INK, lw * 0.8);
      ell(ctx, -0.062 * h, -0.292 * h, 0.010 * h, 0.010 * h, '#FFD166', INK, lw * 0.6);
      ell(ctx, 0.062 * h, -0.292 * h, 0.010 * h, 0.010 * h, '#FFD166', INK, lw * 0.6);
    }
    /* 후드 끈 */
    if (kind === 'hoodie' && !back) {
      ctx.strokeStyle = '#FFFDF6';
      ctx.lineWidth = Math.max(1.2, 0.011 * h);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.030 * h, sh + 0.016 * h);
      ctx.quadraticCurveTo(-0.038 * h, sh + 0.060 * h, -0.032 * h, sh + 0.096 * h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.030 * h, sh + 0.016 * h);
      ctx.quadraticCurveTo(0.038 * h, sh + 0.060 * h, 0.032 * h, sh + 0.096 * h);
      ctx.stroke();
      ell(ctx, -0.032 * h, sh + 0.100 * h, 0.010 * h, 0.010 * h, '#FFFDF6', INK, lw * 0.5);
      ell(ctx, 0.032 * h, sh + 0.100 * h, 0.010 * h, 0.010 * h, '#FFFDF6', INK, lw * 0.5);
    }
  }

  /* 하의 — 바지 · 치마 · 반바지 */
  function drawLower(ctx, h, v, ocol, lw) {
    const kind = v.outfit;
    if (kind === 'dress' || kind === 'knit') return;   /* 원피스·치마는 위에서 그렸습니다 */
    const ankle = (M.ankleY + 0.012) * h;
    const hip = (M.hipY - 0.030) * h;
    if (kind === 'hoodie' || kind === 'sweat' || kind === 'jumper' || kind === 'track') {
      const pants = kind === 'track' ? dk(ocol.c, 0.30) : mixHex(ocol.d, '#5A4A62', 0.35);
      /* 긴 바지 */
      [-1, 1].forEach(sgn => {
        const x = sgn * M.legX * h;
        ctx.beginPath();
        ctx.moveTo(x - 0.055 * h, hip);
        ctx.quadraticCurveTo(x - 0.058 * h, (hip + ankle) / 2, x - 0.048 * h, ankle);
        ctx.lineTo(x + 0.048 * h, ankle);
        ctx.quadraticCurveTo(x + 0.062 * h, (hip + ankle) / 2, x + 0.058 * h, hip);
        ctx.closePath();
        ctx.fillStyle = pants;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw * 0.9;
        ctx.stroke();
      });
      if (kind === 'track') {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        [-1, 1].forEach(sgn => {
          ctx.fillRect(sgn * 0.052 * h - 0.007 * h, hip, 0.014 * h, (ankle - hip));
        });
        /* 발목 밴드 */
        [-1, 1].forEach(sgn => {
          ctx.fillStyle = 'rgba(255,255,255,.9)';
          ctx.fillRect(sgn * M.legX * h - 0.050 * h, ankle - 0.026 * h, 0.100 * h, 0.026 * h);
          ctx.strokeStyle = INK;
          ctx.lineWidth = lw * 0.6;
          ctx.strokeRect(sgn * M.legX * h - 0.050 * h, ankle - 0.026 * h, 0.100 * h, 0.026 * h);
        });
      }
      return;
    }
    if (kind === 'cargo' || kind === 'overall') {
      const pants = kind === 'overall' ? ocol.c : mixHex(ocol.d, '#6A5A62', 0.30);
      [-1, 1].forEach(sgn => {
        const x = sgn * M.legX * h;
        ctx.beginPath();
        ctx.moveTo(x - 0.058 * h, hip);
        ctx.quadraticCurveTo(x - 0.062 * h, (hip + ankle) / 2, x - 0.052 * h, ankle + 0.010 * h);
        ctx.lineTo(x + 0.052 * h, ankle + 0.010 * h);
        ctx.quadraticCurveTo(x + 0.066 * h, (hip + ankle) / 2, x + 0.060 * h, hip);
        ctx.closePath();
        ctx.fillStyle = pants;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw * 0.9;
        ctx.stroke();
      });
      if (kind === 'cargo') {
        /* 카고 주머니 */
        [-1, 1].forEach(sgn => {
          rr(ctx, sgn * 0.050 * h - 0.030 * h, -0.170 * h, 0.060 * h, 0.048 * h, 0.010 * h, null, rgba(ocol.d, .8), lw * 0.7);
        });
      }
      return;
    }
    /* 반바지 */
    const col = ocol.d;
    ctx.beginPath();
    ctx.moveTo(-0.100 * h, (M.hipY - 0.020) * h);
    ctx.lineTo(-0.096 * h, -0.168 * h);
    ctx.quadraticCurveTo(-0.048 * h, -0.158 * h, -0.014 * h, -0.182 * h);
    ctx.quadraticCurveTo(0, -0.192 * h, 0.014 * h, -0.182 * h);
    ctx.quadraticCurveTo(0.048 * h, -0.158 * h, 0.096 * h, -0.168 * h);
    ctx.lineTo(0.100 * h, (M.hipY - 0.020) * h);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 0.9;
    ctx.stroke();
  }

  /* ══════════════════════════════════════════════════════════
     다리 · 신발
     ══════════════════════════════════════════════════════════ */
  function drawLegs(ctx, h, skin, lw, pose, t) {
    const hip = M.hipY * h;
    const ankle = M.ankleY * h;
    const swing = pose === 'walk' ? Math.sin(t * 8.5) : 0;
    [-1, 1].forEach((sgn, i) => {
      const x = sgn * M.legX * h;
      const dy = swing * 0.022 * h * (i === 0 ? 1 : -1);
      limb(ctx, x, hip, x + sgn * 0.004 * h, ankle + dy, 0.094 * h, 0.078 * h, skin.c, INK, lw);
    });
  }

    function drawShoe(ctx, h, style, scol, lw, sgn, dy) {
    const x = sgn * M.legX * h;
    const yb = dy || 0;
    const w = 0.126 * h;
    const toe = sgn * 0.012 * h;
    const sole = 0.024 * h;
    const top = M.ankleY * h - 0.004 * h + yb;
    const topF = style === 'hightop' ? top - 0.030 * h : (style === 'ugg' ? top - 0.018 * h : top + 0.004 * h);

    /* 밑창 */
    const soleFill = style === 'ugg' ? lt(scol.c, 0.62)
      : (style === 'maryjane' ? mixHex(scol.d, '#4A352E', 0.18) : '#FFFCF6');
    rr(ctx, x - w * 0.54 + toe * 0.4, -sole, w * 1.08 + toe, sole, sole * 0.45, soleFill, INK, lw * 0.9);

    /* 갑피 */
    ctx.beginPath();
    ctx.moveTo(x - w * 0.50, -sole * 0.35);
    ctx.quadraticCurveTo(x - w * 0.56, topF + (top - topF) * 0.55, x - w * 0.38, topF);
    ctx.quadraticCurveTo(x - w * 0.05, topF - 0.010 * h, x + w * 0.26, topF + 0.004 * h);
    ctx.quadraticCurveTo(x + w * 0.52 + toe, topF + 0.022 * h, x + w * 0.54 + toe, -sole * 0.35);
    ctx.quadraticCurveTo(x, -sole * 0.55, x - w * 0.50, -sole * 0.35);
    ctx.closePath();
    ctx.fillStyle = scol.c;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (style === 'ugg') {
      /* 폭신한 털 목 */
      ctx.beginPath();
      ctx.moveTo(x - w * 0.50, topF - 0.004 * h);
      for (let i = 0; i <= 4; i++) {
        const fx = x - w * 0.50 + w * (i / 4);
        ctx.quadraticCurveTo(fx - w * 0.10, topF - 0.028 * h, fx, topF - 0.006 * h);
      }
      ctx.lineTo(x + w * 0.50, topF + 0.010 * h);
      ctx.lineTo(x - w * 0.50, topF + 0.010 * h);
      ctx.closePath();
      ctx.fillStyle = '#FFF8EC';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.9;
      ctx.stroke();
      ctx.fillStyle = rgba(scol.d, .30);
      ctx.fillRect(x - w * 0.46, -sole * 0.9, w * 0.92, 0.005 * h);
      return;
    }
    if (style === 'crocs') {
      ctx.fillStyle = 'rgba(120,90,70,.28)';
      [-0.20, 0, 0.20].forEach(f => ell(ctx, x + f * w, topF + 0.012 * h, 0.006 * h, 0.005 * h, ctx.fillStyle, null, 0));
      ctx.strokeStyle = rgba(scol.d, .55);
      ctx.lineWidth = Math.max(1, lw * 0.7);
      ctx.beginPath();
      ctx.arc(x - w * 0.30, -sole * 0.55, w * 0.30, 1.9, 3.6);
      ctx.stroke();
      return;
    }
    if (style === 'maryjane') {
      /* 스트랩 + 단추 */
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, topF + 0.008 * h);
      ctx.quadraticCurveTo(x, topF + 0.026 * h, x + w * 0.42, topF + 0.004 * h);
      ctx.strokeStyle = mixHex(scol.d, '#4A352E', 0.30);
      ctx.lineWidth = Math.max(1.4, 0.011 * h);
      ctx.stroke();
      ell(ctx, x + sgn * w * 0.28, topF + 0.014 * h, 0.008 * h, 0.007 * h, '#FFCE4A', INK, lw * 0.6);
      return;
    }
    if (style === 'slipon') {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.18, topF + 0.002 * h);
      ctx.lineTo(x, topF + 0.022 * h);
      ctx.lineTo(x + w * 0.18, topF + 0.002 * h);
      ctx.strokeStyle = rgba(scol.d, .75);
      ctx.lineWidth = Math.max(1, lw * 0.9);
      ctx.lineJoin = 'round';
      ctx.stroke();
      return;
    }
    /* 스니커즈 · 하이탑 — 흰 앞코 + 끈 */
    ell(ctx, x + toe * 0.5 + w * 0.16, -sole * 0.72, w * 0.32, 0.016 * h, '#FFFCF6', INK, lw * 0.75);
    ctx.strokeStyle = '#FFFCF6';
    ctx.lineWidth = Math.max(1, lw * 0.85);
    ctx.lineCap = 'round';
    for (let i = 0; i < (style === 'hightop' ? 3 : 2); i++) {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.12, topF + 0.010 * h + i * 0.011 * h);
      ctx.lineTo(x + w * 0.16, topF + 0.006 * h + i * 0.011 * h);
      ctx.stroke();
    }
    if (style === 'hightop') {
      ctx.fillStyle = rgba(scol.d, .50);
      ctx.fillRect(x - w * 0.44, topF + 0.020 * h, w * 0.88, 0.008 * h);
    }
  }

  /* ══════════════════════════════════════════════════════════
     팔
     ══════════════════════════════════════════════════════════ */
    function drawArm(ctx, h, v, ocol, skin, lw, sgn, pose, t) {
    const sh = M.shY * h + 0.020 * h;
    const sx = sgn * 0.106 * h;
    const short = (v.outfit === 'dress' || v.outfit === 'overall' || v.outfit === 'cargo');
    const sleeve = v.outfit === 'overall' ? '#FFFCF4' : ocol.c;
    const swing = (pose === 'walk') ? Math.sin(t * 8.5) * 0.026 * h : 0;

    let ex = sgn * 0.148 * h, ey = sh + 0.108 * h + swing;
    let hx = sgn * 0.152 * h, hy = sh + 0.196 * h + swing * 1.4;

    if (pose === 'clap') {
      const d = Math.abs(Math.sin(t * 9)) * 0.022 * h;
      ex = sgn * 0.152 * h; ey = sh + 0.086 * h;
      hx = sgn * (0.042 * h + d); hy = sh + 0.130 * h;
    } else if (pose === 'raise' && sgn > 0) {
      ex = sgn * 0.186 * h; ey = sh + 0.006 * h;
      hx = sgn * 0.196 * h; hy = sh - 0.136 * h;
    } else if (pose === 'wave' && sgn > 0) {
      const wv = Math.sin(t * 7) * 0.024 * h;
      ex = sgn * 0.190 * h; ey = sh + 0.012 * h;
      hx = sgn * (0.206 * h + wv); hy = sh - 0.100 * h;
    }

    /* 소매 */
    if (short) {
      limb(ctx, sx, sh - 0.026 * h, sx + (ex - sx) * 0.55, sh + (ey - sh) * 0.55, 0.114 * h, 0.092 * h, sleeve, INK, lw);
      limb(ctx, ex - (ex - sx) * 0.05, ey + 0.006 * h, hx, hy, 0.070 * h, 0.060 * h, skin.c, INK, lw);
    } else {
      limb(ctx, sx, sh - 0.030 * h, ex, ey, 0.118 * h, 0.088 * h, sleeve, INK, lw);
      /* 소매 끝 밴드 */
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(Math.atan2(hy - ey, hx - ex) + Math.PI / 2);
      rr(ctx, -0.046 * h, -0.011 * h, 0.092 * h, 0.022 * h, 0.010 * h, rgba(ocol.d, .50), null, 0);
      ctx.restore();
      limb(ctx, ex, ey + 0.006 * h, hx, hy, 0.070 * h, 0.060 * h, skin.c, INK, lw);
    }
    /* 손 */
    ell(ctx, hx, hy, 0.031 * h, 0.033 * h, skin.c, INK, lw);
    ell(ctx, hx - sgn * 0.010 * h, hy - 0.012 * h, 0.013 * h, 0.011 * h, 'rgba(255,255,255,.25)', null, 0);
  }

  /* ══════════════════════════════════════════════════════════
     머리장식 · 안경 · 소품
     ══════════════════════════════════════════════════════════ */
  function drawHat(ctx, h, kind, lw) {
    if (kind === 'none') return;
    const cy = M.headCY * h, rx = (M.headRX + 0.014) * h, ry = (M.headRY + 0.016) * h;
    const topY = cy - ry * 1.02;
    if (kind === 'cap') {
      /* 거꾸로 쓴 야구모자 — 챙은 뒤통수로 */
      const g = ctx.createLinearGradient(0, topY - 0.06 * h, 0, cy + 0.02 * h);
      g.addColorStop(0, '#5B84C4');
      g.addColorStop(1, '#3A5E96');
      ctx.beginPath();
      ctx.moveTo(-rx * 0.99, cy - ry * 0.58);
      ctx.bezierCurveTo(-rx * 1.02, cy - ry * 1.10, rx * 1.02, cy - ry * 1.10, rx * 0.99, cy - ry * 0.58);
      ctx.quadraticCurveTo(0, cy - ry * 0.46, -rx * 0.99, cy - ry * 0.58);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
      /* 뒤로 뻗은 챙 */
      ell(ctx, 0, cy - ry * 0.80, rx * 1.14, ry * 0.44, '#4A72AC', INK, lw);
      /* 앞쪽 스냅백 구멍 */
      rr(ctx, -0.030 * h, cy - ry * 0.74, 0.060 * h, 0.022 * h, 0.008 * h, '#2B4570', INK, lw * 0.6);
      /* 꼭지 단추 */
      ell(ctx, 0, topY - 0.004 * h, 0.014 * h, 0.010 * h, '#31517E', INK, lw * 0.6);
      return;
    }
    if (kind === 'beanie') {
      const g = ctx.createLinearGradient(0, topY - 0.05 * h, 0, cy + 0.02 * h);
      g.addColorStop(0, '#FBEBD8');
      g.addColorStop(1, '#E8D3BE');
      /* 곰돌이 귀 */
      [-1, 1].forEach(sgn => {
        ell(ctx, sgn * rx * 0.62, topY - 0.028 * h, 0.046 * h, 0.042 * h, '#F3DFC8', INK, lw);
        ell(ctx, sgn * rx * 0.62, topY - 0.028 * h, 0.024 * h, 0.022 * h, '#D9B79A', null, 0);
      });
      ctx.beginPath();
      ctx.moveTo(-rx * 1.00, cy - ry * 0.26);
      ctx.bezierCurveTo(-rx * 1.06, cy - ry * 1.22, rx * 1.06, cy - ry * 1.22, rx * 1.00, cy - ry * 0.26);
      ctx.quadraticCurveTo(0, cy - ry * 0.10, -rx * 1.00, cy - ry * 0.26);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
      /* 접힌 밴드 */
      rr(ctx, -rx * 1.02, cy - ry * 0.42, rx * 2.04, 0.038 * h, 0.014 * h, '#F7E6D2', INK, lw * 0.9);
      ctx.strokeStyle = 'rgba(180,140,110,.5)';
      ctx.lineWidth = Math.max(0.7, lw * 0.5);
      for (let x = -rx * 0.92; x < rx * 0.92; x += 0.020 * h) {
        ctx.beginPath();
        ctx.moveTo(x, cy - ry * 0.42);
        ctx.lineTo(x, cy - ry * 0.42 + 0.036 * h);
        ctx.stroke();
      }
      /* 곰 얼굴 프린트 */
      ell(ctx, 0, cy - ry * 0.78, 0.028 * h, 0.024 * h, '#C79A72', '#4A352E', lw * 0.6);
      ell(ctx, 0, cy - ry * 0.76, 0.009 * h, 0.008 * h, '#7A5540', null, 0);
      return;
    }
    if (kind === 'ribbon') {
      /* 옆에 큰 리본 */
      const bx = rx * 0.72, by = cy - ry * 0.60;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.18);
      [-1, 1].forEach(sgn => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(sgn * 0.070 * h, -0.058 * h, sgn * 0.130 * h, -0.030 * h, sgn * 0.108 * h, 0.016 * h);
        ctx.bezierCurveTo(sgn * 0.088 * h, 0.052 * h, sgn * 0.034 * h, 0.026 * h, 0, 0);
        ctx.closePath();
        ctx.fillStyle = '#FFA6C4';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw * 0.95;
        ctx.stroke();
      });
      ell(ctx, 0, 0.004 * h, 0.026 * h, 0.024 * h, '#FF8FB4', INK, lw * 0.9);
      ctx.restore();
      return;
    }
    if (kind === 'clip') {
      [-1, 1].forEach(sgn => {
        heartPath(ctx, sgn * rx * 0.60, cy - ry * 0.62, 0.024 * h);
        ctx.fillStyle = '#FF8FB4';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
      });
      return;
    }
    if (kind === 'crown') {
      const w = rx * 0.66;
      ctx.beginPath();
      ctx.moveTo(-w, cy - ry * 0.86);
      ctx.lineTo(-w * 0.86, cy - ry * 1.34);
      ctx.lineTo(-w * 0.42, cy - ry * 1.02);
      ctx.lineTo(0, cy - ry * 1.46);
      ctx.lineTo(w * 0.42, cy - ry * 1.02);
      ctx.lineTo(w * 0.86, cy - ry * 1.34);
      ctx.lineTo(w, cy - ry * 0.86);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, cy - ry * 1.4, 0, cy - ry * 0.8);
      g.addColorStop(0, '#FFE07A');
      g.addColorStop(1, '#E8B33C');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.stroke();
      ell(ctx, 0, cy - ry * 0.96, 0.010 * h, 0.010 * h, '#FF7A8A', INK, lw * 0.6);
      ell(ctx, -w * 0.55, cy - ry * 0.95, 0.008 * h, 0.008 * h, '#8FD0F0', INK, lw * 0.6);
      ell(ctx, w * 0.55, cy - ry * 0.95, 0.008 * h, 0.008 * h, '#8FD0F0', INK, lw * 0.6);
      return;
    }
    if (kind === 'cat') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * rx * 0.56;
        ctx.beginPath();
        ctx.moveTo(bx - 0.052 * h, cy - ry * 0.72);
        ctx.quadraticCurveTo(bx - 0.030 * h, cy - ry * 1.36, bx + 0.048 * h, cy - ry * 1.16);
        ctx.quadraticCurveTo(bx + 0.052 * h, cy - ry * 0.86, bx + 0.040 * h, cy - ry * 0.70);
        ctx.closePath();
        ctx.fillStyle = '#F6D3B8';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw * 0.95;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 0.026 * h, cy - ry * 0.82);
        ctx.quadraticCurveTo(bx - 0.014 * h, cy - ry * 1.16, bx + 0.026 * h, cy - ry * 1.04);
        ctx.closePath();
        ctx.fillStyle = '#FF9FB0';
        ctx.fill();
      });
      return;
    }
    if (kind === 'bunny') {
      [-1, 1].forEach(sgn => {
        const bx = sgn * rx * 0.42;
        ctx.save();
        ctx.translate(bx, cy - ry * 1.00);
        ctx.rotate(sgn * 0.18);
        ell(ctx, 0, -0.070 * h, 0.036 * h, 0.090 * h, '#FFF6FA', INK, lw);
        ell(ctx, 0, -0.070 * h, 0.016 * h, 0.060 * h, '#FFB7C8', null, 0);
        ctx.restore();
      });
      return;
    }
    /* 별핀 */
    starPath(ctx, rx * 0.66, cy - ry * 0.70, 0.040 * h);
    ctx.fillStyle = '#FFD166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 0.85;
    ctx.stroke();
  }

  function drawGlasses(ctx, h, kind, lw) {
    if (kind === 'none') return;
    const cy = M.headCY * h + M.eyeDY * h;
    const dx = M.eyeDX * h, r = M.eyeR * h;
    const lwg = Math.max(1.1, lw * 1.05);
    if (kind === 'sun') {
      [-1, 1].forEach(sgn => {
        rr(ctx, sgn * dx - r * 1.05, cy - r * 0.78, r * 2.1, r * 1.62, r * 0.42, 'rgba(46,40,58,.92)', INK, lwg);
        ctx.beginPath();
        ctx.moveTo(sgn * dx - r * 0.7, cy - r * 0.5);
        ctx.lineTo(sgn * dx - r * 0.1, cy - r * 0.62);
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = lwg * 0.9;
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(-dx + r * 1.05, cy - r * 0.2);
      ctx.lineTo(dx - r * 1.05, cy - r * 0.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lwg;
      ctx.stroke();
      return;
    }
    if (kind === 'heart') {
      [-1, 1].forEach(sgn => {
        heartPath(ctx, sgn * dx, cy, r * 1.18);
        ctx.fillStyle = 'rgba(255,150,180,.30)';
        ctx.fill();
        ctx.strokeStyle = '#C05070';
        ctx.lineWidth = lwg;
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(-dx + r * 1.0, cy - r * 0.16);
      ctx.lineTo(dx - r * 1.0, cy - r * 0.16);
      ctx.strokeStyle = '#C05070';
      ctx.lineWidth = lwg;
      ctx.stroke();
      return;
    }
    /* 동글 안경 */
    [-1, 1].forEach(sgn => {
      ell(ctx, sgn * dx, cy, r * 1.02, r * 0.96, 'rgba(214,238,255,.30)', INK, lwg);
      ctx.beginPath();
      ctx.moveTo(sgn * dx - r * 0.55, cy - r * 0.42);
      ctx.lineTo(sgn * dx - r * 0.10, cy - r * 0.55);
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = lwg * 0.9;
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(-dx + r * 1.02, cy - r * 0.10);
    ctx.quadraticCurveTo(0, cy - r * 0.34, dx - r * 1.02, cy - r * 0.10);
    ctx.strokeStyle = INK;
    ctx.lineWidth = lwg;
    ctx.stroke();
  }

  function drawProp(ctx, h, v, lw, layer) {
    const cy = M.headCY * h, rx = (M.headRX + 0.014) * h;
    const sh = M.shY * h;
    if (layer === 'back') {
      if (v.prop === 'backpack') {
        rr(ctx, -0.118 * h, sh + 0.020 * h, 0.236 * h, 0.230 * h, 0.055 * h, '#6E8CC0', INK, lw);
        rr(ctx, -0.086 * h, sh + 0.110 * h, 0.172 * h, 0.080 * h, 0.028 * h, '#5A76A8', INK, lw * 0.8);
        ell(ctx, 0, sh + 0.150 * h, 0.022 * h, 0.022 * h, '#FFD166', INK, lw * 0.7);
      }
      return;
    }
    if (layer === 'front') {
      if (v.prop === 'backpack') {
        capsule(ctx, -0.092 * h, sh + 0.014 * h, -0.070 * h, sh + 0.150 * h, 0.020 * h, '#5A76A8', INK, lw * 0.7);
        capsule(ctx, 0.092 * h, sh + 0.014 * h, 0.070 * h, sh + 0.150 * h, 0.020 * h, '#5A76A8', INK, lw * 0.7);
      } else if (v.prop === 'cross') {
        ctx.beginPath();
        ctx.moveTo(-0.092 * h, sh + 0.010 * h);
        ctx.lineTo(0.098 * h, -0.240 * h);
        ctx.strokeStyle = '#B08FC8';
        ctx.lineWidth = Math.max(1.8, 0.020 * h);
        ctx.stroke();
        rr(ctx, 0.062 * h, -0.268 * h, 0.096 * h, 0.086 * h, 0.020 * h, '#C3A4DA', INK, lw * 0.9);
        rr(ctx, 0.070 * h, -0.256 * h, 0.080 * h, 0.030 * h, 0.010 * h, '#B08FC8', null, 0);
      } else if (v.prop === 'neck') {
        /* 목에 건 헤드셋 */
        ctx.beginPath();
        ctx.moveTo(-0.120 * h, sh + 0.026 * h);
        ctx.quadraticCurveTo(0, sh + 0.080 * h, 0.120 * h, sh + 0.026 * h);
        ctx.strokeStyle = '#3E4658';
        ctx.lineWidth = Math.max(1.8, 0.012 * h);
        ctx.lineCap = 'round';
        ctx.stroke();
        [-1, 1].forEach(sgn => {
          ell(ctx, sgn * 0.126 * h, sh + 0.030 * h, 0.021 * h, 0.019 * h, '#4A5468', INK, lw * 0.75);
          ell(ctx, sgn * 0.126 * h, sh + 0.030 * h, 0.009 * h, 0.008 * h, '#8FD0F0', null, 0);
        });
      } else if (v.prop === 'tablet') {
        rr(ctx, -0.100 * h, -0.330 * h, 0.200 * h, 0.140 * h, 0.018 * h, '#4A5468', INK, lw);
        rr(ctx, -0.088 * h, -0.320 * h, 0.176 * h, 0.120 * h, 0.012 * h, '#CFEAFB', null, 0);
        heartPath(ctx, 0, -0.262 * h, 0.024 * h);
        ctx.fillStyle = '#8FD0F0';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(-0.086 * h, -0.318 * h, 0.050 * h, 0.116 * h);
      } else if (v.prop === 'tote') {
        rr(ctx, 0.104 * h, -0.250 * h, 0.100 * h, 0.104 * h, 0.014 * h, '#F2C46A', INK, lw * 0.9);
        ctx.beginPath();
        ctx.arc(0.154 * h, -0.250 * h, 0.030 * h, Math.PI, TAU);
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1, lw * 0.8);
        ctx.stroke();
      } else if (v.prop === 'headset') {
        /* 머리에 쓴 게이밍 헤드셋 */
        ctx.beginPath();
        ctx.moveTo(-rx * 1.06, cy - rx * 0.10);
        ctx.bezierCurveTo(-rx * 0.9, cy - rx * 0.95, rx * 0.9, cy - rx * 0.95, rx * 1.06, cy - rx * 0.10);
        ctx.strokeStyle = '#3E4658';
        ctx.lineWidth = Math.max(2, 0.016 * h);
        ctx.stroke();
        [-1, 1].forEach(sgn => {
          rr(ctx, sgn * rx * 0.96 - 0.026 * h, cy - rx * 0.16, 0.052 * h, 0.076 * h, 0.020 * h, '#4A5468', INK, lw * 0.85);
          ell(ctx, sgn * rx * 0.96, cy - rx * 0.12, 0.014 * h, 0.018 * h, '#7FD0F0', null, 0);
        });
        /* 마이크 */
        ctx.beginPath();
        ctx.moveTo(-rx * 0.96, cy - rx * 0.06);
        ctx.quadraticCurveTo(-rx * 0.92, cy + 0.030 * h, -rx * 0.42, cy + 0.030 * h);
        ctx.strokeStyle = '#3E4658';
        ctx.lineWidth = Math.max(1.4, 0.010 * h);
        ctx.stroke();
        ell(ctx, -rx * 0.40, cy + 0.030 * h, 0.014 * h, 0.012 * h, '#4A5468', INK, lw * 0.7);
      }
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
    const lw = Math.max(1, h * 0.0115);

    /* ① 뒤로 가는 머리 · 가방 */
    hairBack(ctx, h, v, hcol, lw);
    drawProp(ctx, h, v, lw, 'back');

    /* ② 다리 · 신발 */
    if (pose !== 'sit') {
      drawLegs(ctx, h, skin, lw, pose, t);
      const swing = pose === 'walk' ? Math.sin(t * 8.5) * 0.022 * h : 0;
      drawShoe(ctx, h, v.shoes, scol, lw, -1, swing);
      drawShoe(ctx, h, v.shoes, scol, lw, 1, -swing);
    }

    /* ③ 하의 · 상의 */
    drawLower(ctx, h, v, ocol, lw);

    /* 목 */
    rr(ctx, -0.046 * h, -0.526 * h, 0.092 * h, 0.086 * h, 0.028 * h, skin.c, INK, lw);

    drawTop(ctx, h, v, ocol, skin, lw, back);

    /* ④ 팔 */
    drawArm(ctx, h, v, ocol, skin, lw, -1, pose, t);
    drawArm(ctx, h, v, ocol, skin, lw, 1, pose, t);

    /* ⑤ 머리 · 얼굴 */
    drawHead(ctx, h, skin, lw);
    if (!back) {
      drawBlush(ctx, h, v);
      drawEyes(ctx, h, v, lw, back, skin);
      drawNose(ctx, h, v, skin, lw);
      drawMouth(ctx, h, v, lw);
    }
    hairFront(ctx, h, v, hcol, lw, back);

    /* ⑥ 안경 · 머리장식 · 소품 */
    if (!back) drawGlasses(ctx, h, v.glasses, lw);
    drawHat(ctx, h, v.hat, lw);
    drawProp(ctx, h, v, lw, 'front');
  }

  /* ══════════════════════════════════════════════════════════
     공개 API
     ══════════════════════════════════════════════════════════ */
    /* ── 스프라이트 캐시 — 앉아 있는 34명을 매 프레임 다시 그리지 않도록 ── */
  const SPRITE = new Map();
  let SPRITE_ORDER = [];
  AV.clearSpriteCache = function () { SPRITE.clear(); SPRITE_ORDER = []; };

  function getSprite(v, h, dir, pose) {
    const key = AV.sig(v) + '|' + Math.round(h) + '|' + dir + '|' + pose;
    const hit = SPRITE.get(key);
    if (hit) return hit;
    const H = Math.max(8, Math.round(h));
    const W2 = Math.ceil(H * 1.6), H2 = Math.ceil(H * 1.36);
    const cv = document.createElement('canvas');
    cv.width = W2; cv.height = H2;
    const g = cv.getContext('2d');
    const feetY = H2 - H * 0.04;
    g.translate(W2 / 2, feetY);
    drawFigure(g, v, H, { dir: dir, pose: pose, t: 0 });
    const item = { canvas: cv, w: W2, h: H2, feetY: feetY };
    SPRITE.set(key, item);
    SPRITE_ORDER.push(key);
    if (SPRITE_ORDER.length > 420) SPRITE.delete(SPRITE_ORDER.shift());
    return item;
  }

  AV.draw = function (ctx, o) {
    const v = AV.norm(o.v);
    const h = o.h || AV.H;
    const pose = o.pose || 'stand';
    const dir = o.dir === 'back' ? 'back' : 'front';
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (o.shadow) {
      const y = o.y + 2;
      if (CC.art && CC.art.shadow) CC.art.shadow(ctx, o.x, y, h * 0.28, h * 0.070, 0.20);
      else {
        ctx.beginPath();
        ctx.ellipse(o.x, y, h * 0.24, h * 0.055, 0, 0, TAU);
        ctx.fillStyle = 'rgba(70,50,40,.18)';
        ctx.fill();
      }
    }
    /* 서 있기 · 앉기는 한 번 그려 두고 재사용 (애니메이션은 매번 그립니다) */
    if (!o.bob && !o.tilt && !o.flip && !o.squash && (pose === 'stand' || pose === 'sit') && h >= 24) {
      const sp = getSprite(v, h, dir, pose);
      ctx.drawImage(sp.canvas, o.x - sp.w / 2, o.y - sp.feetY);
      ctx.restore();
      return;
    }
    ctx.translate(o.x, o.y + (o.bob || 0));
    if (o.tilt) ctx.rotate(o.tilt);
    if (o.flip) ctx.scale(-1, 1);
    if (o.squash) ctx.scale(1, o.squash);
    drawFigure(ctx, v, h, {
      dir: o.dir, pose: pose,
      t: o.t != null ? o.t : CC.now() / 1000
    });
    ctx.restore();
  };;

  /* 예전 이름 호환 */
  AV.drawDeco = function () { /* v5 에서는 AV.draw 안에서 함께 그립니다 */ };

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
    const H = Math.min(hh * 0.94, w * 1.9);
    AV.draw(ctx, {
      x: w / 2, y: hh * 0.96, h: H, v,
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
    const H = hh / 0.58;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, hh);
    ctx.clip();
    AV.draw(ctx, {
      x: w / 2, y: 0.905 * H + 0.05 * hh, h: H, v,
      pose: o.pose || 'stand', dir: o.dir || 'front',
      t: o.t != null ? o.t : 0
    });
    ctx.restore();
  };

  /* 카드·버튼 안에 넣을 작은 그림 */
  AV.iconCanvas = function (v, w, hh, dir, pose) {
    const cv = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hh * dpr);
    cv.style.width = w + 'px';
    cv.style.height = hh + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const H = Math.min(hh * 0.96, w * 2.0);
    AV.draw(ctx, { x: w / 2, y: hh * 0.99, h: H, v, dir: dir || 'front', pose: pose || 'stand', t: 0 });
    return cv;
  };

  /* <img> 로 넣을 수 있는 주소 (엔트리형 게임 화면용) */
  AV.dataURL = function (v, hh, dir) {
    const cv = AV.iconCanvas(v, Math.round(hh * 0.62), hh, dir);
    try { return cv.toDataURL(); } catch (e) { return ''; }
  };

  /* 부위만 크게 보는 미리보기 (꾸미기 카드용) */
    AV.paintPart = function (canvas, v, view) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.width || 60;
    const hh = canvas.clientHeight || canvas.height || 60;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    let H, y;
    if (view === 'face') {          /* 눈·코·입 — 얼굴만 크게 */
      H = hh / 0.30;
      y = hh * 0.52 + 0.70 * H;
    } else if (view === 'feet') {   /* 신발 — 발목과 신발만 크게 */
      H = hh / 0.30;
      y = hh * 0.94;
    } else if (view === 'hair') {   /* 헤어스타일 — 머리 + 어깨까지 */
      H = hh / 0.70;
      y = hh * 0.03 + 0.95 * H;
    } else if (view === 'head') {   /* 모자·안경 — 얼굴 + 머리 */
      H = hh / 0.50;
      y = hh * 0.96 + 0.52 * H;
    } else {                        /* 전신 */
      H = Math.min(hh * 0.98, w * 2.0);
      y = hh * 0.99;
    }
    AV.draw(ctx, { x: w / 2, y, h: H, v, pose: 'stand', dir: 'front', t: 0 });
  };
})();
