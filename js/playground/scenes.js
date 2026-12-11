/* ══════════════════════════════════════════════════════════════
   playground/scenes.js — 그림 도우미(PG.art)
   · 틀린 그림 찾기 3장면 (모두 손으로 그린 SVG — 선명·귀여운 납작 스타일, 교실 톤)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const INK = '#3A2C56';
  const A = PG.art = {};

  /* ── 기본 도형 ─────────────────────────────────────────── */
  function opt(o) { return o || {}; }
  A.sh = function (x, y, w, h, fill, o) {
    o = opt(o);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r == null ? 4 : o.r}"
      fill="${fill}" stroke="${o.stroke || INK}" stroke-width="${o.sw == null ? 2 : o.sw}"
      ${o.op != null ? `opacity="${o.op}"` : ''} ${o.rot ? `transform="rotate(${o.rot} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
  };
  A.ci = function (cx, cy, r, fill, o) {
    o = opt(o);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${o.stroke || INK}"
      stroke-width="${o.sw == null ? 2 : o.sw}" ${o.op != null ? `opacity="${o.op}"` : ''}/>`;
  };
  A.el = function (cx, cy, rx, ry, fill, o) {
    o = opt(o);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${o.stroke || INK}"
      stroke-width="${o.sw == null ? 2 : o.sw}" ${o.op != null ? `opacity="${o.op}"` : ''}
      ${o.rot ? `transform="rotate(${o.rot} ${cx} ${cy})"` : ''}/>`;
  };
  A.pa = function (d, fill, o) {
    o = opt(o);
    return `<path d="${d}" fill="${fill}" stroke="${o.stroke || INK}" stroke-width="${o.sw == null ? 2 : o.sw}"
      stroke-linejoin="round" stroke-linecap="round" ${o.op != null ? `opacity="${o.op}"` : ''}/>`;
  };
  A.ln = function (x1, y1, x2, y2, stroke, sw, o) {
    o = opt(o);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke || INK}"
      stroke-width="${sw == null ? 2 : sw}" stroke-linecap="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
  };
  A.tx = function (x, y, s, size, fill, o) {
    o = opt(o);
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill || INK}"
      font-family="${o.family || "'Galmuri11','Noto Sans KR',sans-serif"}" font-weight="${o.w || 700}"
      text-anchor="${o.anchor || 'middle'}" ${o.op != null ? `opacity="${o.op}"` : ''}>${s}</text>`;
  };
  function rnd(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  A.rnd = rnd;

  A.svg = function (w, h, body, defs) {
    return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img">
      ${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
  };

  /* ── 공통 소품 ─────────────────────────────────────────── */
  A.star5 = function (cx, cy, r, fill, o) {
    o = opt(o);
    let pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.45 : r;
      pts.push((cx + Math.cos(ang) * rr).toFixed(1) + ',' + (cy + Math.sin(ang) * rr).toFixed(1));
    }
    return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${o.stroke || INK}"
      stroke-width="${o.sw == null ? 1.8 : o.sw}" stroke-linejoin="round"/>`;
  };
  A.heart = function (cx, cy, s, fill, o) {
    o = opt(o);
    return A.pa(`M${cx} ${cy + s * 0.75} C${cx - s * 1.5} ${cy - s * 0.35} ${cx - s * 0.6} ${cy - s * 1.3} ${cx} ${cy - s * 0.45}
      C${cx + s * 0.6} ${cy - s * 1.3} ${cx + s * 1.5} ${cy - s * 0.35} ${cx} ${cy + s * 0.75} Z`,
      fill, { stroke: o.stroke || '#C4405E', sw: o.sw == null ? 1.8 : o.sw });
  };
  A.flower = function (x, y, s, petal) {
    let out = '';
    for (let i = 0; i < 5; i++) {
      const ang = i * Math.PI * 2 / 5 - Math.PI / 2;
      out += A.ci((x + Math.cos(ang) * s).toFixed(1), (y + Math.sin(ang) * s).toFixed(1),
        (s * 0.62).toFixed(1), petal, { sw: 1.4 });
    }
    out += A.ci(x, y, (s * 0.5).toFixed(1), '#FFD166', { sw: 1.4 });
    return out;
  };
  A.cloud = function (x, y, s, fill) {
    const f = fill || '#FFFFFF';
    return A.pa(`M${x - s * 0.98} ${y + s * 0.44}
      Q${x - s * 1.2} ${y - s * 0.06} ${x - s * 0.56} ${y - s * 0.16}
      Q${x - s * 0.52} ${y - s * 0.88} ${x + s * 0.1} ${y - s * 0.68}
      Q${x + s * 0.62} ${y - s * 0.92} ${x + s * 0.82} ${y - s * 0.2}
      Q${x + s * 1.22} ${y - s * 0.02} ${x + s * 0.94} ${y + s * 0.44} Z`, f, { sw: 2 });
  };
  A.fish = function (x, y, s, body, dir) {
    const d = dir === -1 ? -1 : 1;
    return `<g transform="translate(${x} ${y}) scale(${d} 1)">
      ${A.el(0, 0, s, s * 0.66, body, { sw: 2 })}
      ${A.pa(`M${-s * 0.86} 0 L${-s * 1.5} ${-s * 0.5} L${-s * 1.5} ${s * 0.5} Z`, body, { sw: 2 })}
      ${A.ci(s * 0.42, -s * 0.14, s * 0.17, '#FFFFFF', { sw: 1.4 })}
      ${A.ci(s * 0.46, -s * 0.14, s * 0.08, INK, { stroke: 'none' })}
      ${A.pa(`M${s * 0.1} ${-s * 0.62} Q${s * 0.3} ${-s * 1.05} ${s * 0.5} ${-s * 0.5}`, 'none', { sw: 2 })}
    </g>`;
  };
  A.tree = function (x, y, s, leaf) {
    return `<g>
      ${A.sh(x - s * 0.16, y - s * 0.1, s * 0.32, s * 0.9, '#C98F5C', { r: 4 })}
      ${A.ci(x, y - s * 0.62, s * 0.72, leaf || '#8FD98A', { sw: 2.4 })}
      ${A.ci(x - s * 0.42, y - s * 0.36, s * 0.44, leaf || '#8FD98A', { sw: 2.2 })}
      ${A.ci(x + s * 0.44, y - s * 0.34, s * 0.42, leaf || '#8FD98A', { sw: 2.2 })}
    </g>`;
  };
  A.bubble = function (x, y, r) {
    return A.ci(x, y, r, '#FFFFFF', { op: 0.55, stroke: '#BEE8FA', sw: 2 });
  };

  /* ══════════════════════════════════════════════════════════
     틀린 그림 찾기 장면 3종 (460 × 340)
     ══════════════════════════════════════════════════════════ */
  A.spotScenes = [];

  /* ── 1. 교실 풍경 ──────────────────────────────────────── */
  (function () {
    let b = '';
    b += A.sh(0, 0, 460, 340, '#FFF1D6', { r: 0, stroke: 'none' });
    b += A.sh(0, 236, 460, 18, '#F5E1C0', { r: 0, stroke: 'none' });
    b += A.sh(0, 254, 460, 86, '#F6DDBB', { r: 0, stroke: 'none' });
    for (let i = 0; i < 4; i++) b += A.ln(0, 268 + i * 20, 460, 268 + i * 20, '#EACBA4', 2);

    /* 칠판 */
    b += A.sh(24, 26, 202, 122, '#C68044', { r: 8 });
    b += A.sh(31, 33, 188, 106, '#3F7A55', { r: 4 });
    b += A.sh(44, 56, 112, 6, '#DDF3E1', { r: 3, op: 0.8, stroke: 'none' });
    b += A.sh(44, 74, 84, 6, '#DDF3E1', { r: 3, op: 0.7, stroke: 'none' });
    b += A.sh(44, 92, 130, 6, '#DDF3E1', { r: 3, op: 0.55, stroke: 'none' });
    b += A.star5(196, 108, 9, '#FFE9A8', { sw: 1.4, stroke: '#B7D8C2' });
    b += A.sh(24, 148, 202, 9, '#B0713C', { r: 4 });

    /* 창문 */
    b += A.sh(294, 28, 136, 106, '#FFFFFF', { r: 10 });
    b += A.sh(300, 34, 124, 94, '#CBEFFF', { r: 6 });
    b += A.ln(362, 34, 362, 128, '#FFFFFF', 6);
    b += A.ln(300, 81, 424, 81, '#FFFFFF', 6);
    b += A.cloud(322, 108, 16, '#FFFFFF');

    /* 시계 */
    b += A.ci(258, 74, 18, '#FFFFFF', { sw: 2.4 });
    b += A.ci(258, 74, 3, '#8A7A93', { stroke: 'none' });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      b += A.ln(258 + Math.cos(a) * 14, 74 + Math.sin(a) * 14,
        258 + Math.cos(a) * 16, 74 + Math.sin(a) * 16, '#C6BAD4', 2);
    }

    /* 게시판(포스터) */
    b += A.sh(238, 152, 48, 68, '#FFFFFF', { r: 7 });
    b += A.sh(243, 157, 38, 58, '#F4E9FF', { r: 5, sw: 1.6 });
    b += A.ln(252, 168, 272, 168, '#D8C8EE', 2.4);
    b += A.ln(252, 176, 266, 176, '#D8C8EE', 2.4);

    /* 글자 카드판 */
    b += A.sh(300, 150, 122, 68, '#FFFFFF', { r: 7 });
    const cards = ['#FFB3C7', '#FFD166', '#8FD3FF', '#9BDD8A', '#BDA9FF', '#FFB38A'];
    for (let r0 = 0; r0 < 3; r0++) for (let c0 = 0; c0 < 5; c0++) {
      b += A.sh(308 + c0 * 22, 158 + r0 * 19, 16, 13, cards[(r0 * 5 + c0) % 6], { r: 3, sw: 1.2 });
    }

    /* 책상 1 */
    b += A.sh(56, 262, 140, 16, '#F2B270', { r: 6 });
    b += A.sh(64, 278, 12, 28, '#DCA066', { r: 3 });
    b += A.sh(176, 278, 12, 28, '#DCA066', { r: 3 });
    /* 책상 2 */
    b += A.sh(224, 272, 126, 16, '#F2B270', { r: 6 });
    b += A.sh(232, 288, 12, 26, '#DCA066', { r: 3 });
    b += A.sh(330, 288, 12, 26, '#DCA066', { r: 3 });
    b += A.sh(244, 258, 52, 14, '#FFFFFF', { r: 4, sw: 1.8 });

    /* 의자 */
    b += A.sh(196, 272, 20, 26, '#9BDD8A', { r: 5, sw: 1.8 });
    b += A.sh(192, 292, 30, 7, '#8CCE7C', { r: 3, sw: 1.8 });
    b += A.sh(195, 299, 5, 12, '#6FBF5A', { r: 2, sw: 1.2 });
    b += A.sh(213, 299, 5, 12, '#6FBF5A', { r: 2, sw: 1.2 });
    /* 바닥 깔개 */
    b += A.el(300, 320, 58, 11, '#FBE7C6', { stroke: '#EACBA4', sw: 1.8 });

    /* 쓰레기통 */
    b += A.pa('M18 288 L50 288 L46 332 L22 332 Z', '#8FD3FF', { sw: 2.2 });
    b += A.ln(16, 288, 52, 288, INK, 3.4);
    b += A.ln(26, 300, 24, 320, '#BFE7FA', 2.4);
    b += A.ln(38, 300, 40, 320, '#BFE7FA', 2.4);

    /* 가방 */
    b += A.sh(344, 276, 48, 56, '#FFB3A7', { r: 12 });
    b += A.pa('M354 276 Q354 262 368 262 Q382 262 382 276', 'none', { sw: 3, stroke: '#C4736A' });
    b += A.sh(354, 296, 28, 20, '#FFD3C9', { r: 6, sw: 1.8 });

    /* 화분 */
    b += A.pa('M402 264 L448 264 L441 306 L409 306 Z', '#E8A87C', { sw: 2.2 });
    b += A.ln(400, 264, 450, 264, INK, 3.2);
    b += A.pa('M425 264 Q425 236 410 228', 'none', { sw: 3.4, stroke: '#4E9C46' });
    b += A.pa('M425 264 Q425 240 442 232', 'none', { sw: 3.4, stroke: '#4E9C46' });
    b += A.pa('M425 246 Q410 244 406 254 Q420 256 425 246 Z', '#8FD98A', { sw: 1.8 });
    b += A.pa('M425 240 Q441 238 445 248 Q431 250 425 240 Z', '#8FD98A', { sw: 2 });

    const base = b;

    /* 다른 곳 5개 */
    const diffs = [
      {
        id: 'clock', lv: 1, hot: { x: 258, y: 74, r: 23 },
        left: A.ln(258, 74, 258, 61, '#5B4D72', 3.2) + A.ln(258, 74, 269, 79, '#E4694A', 2.6),
        right: A.ln(258, 74, 247, 64, '#5B4D72', 3.2) + A.ln(258, 74, 268, 64, '#E4694A', 2.6)
      },
      {
        id: 'sun', lv: 1, hot: { x: 362, y: 62, r: 24 },
        left: A.ci(362, 62, 15, '#FFCE4A', { sw: 2 }) +
          [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
            const a = i * Math.PI / 4;
            return A.ln(362 + Math.cos(a) * 18, 62 + Math.sin(a) * 18,
              362 + Math.cos(a) * 24, 62 + Math.sin(a) * 24, '#FFB13B', 2);
          }).join(''),
        right: A.ci(362, 62, 13, '#FFF3C4', { sw: 2 }) + A.ci(372, 56, 11, '#CBEFFF', { sw: 2 })
      },
      {
        id: 'poster', lv: 1, hot: { x: 262, y: 184, r: 22 },
        left: A.star5(262, 184, 12, '#FFD166', { sw: 1.8 }),
        right: A.heart(262, 182, 11, '#FF9EB5', { sw: 1.8 })
      },
      {
        id: 'plant', lv: 2, hot: { x: 424, y: 238, r: 26 },
        left: A.flower(412, 232, 7, '#FFB3C7') + A.flower(436, 226, 7, '#FFD166') + A.flower(424, 244, 6, '#BDA9FF'),
        right: A.flower(412, 232, 7, '#FFB3C7') + A.flower(436, 226, 7, '#FFD166')
      },
      {
        id: 'laptop', lv: 1, hot: { x: 129, y: 240, r: 28 },
        left: laptop('#8FD3FF'), right: laptop('#FFC2D2')
      },
      /* ── 어려움 전용: 아주 작은 차이 ── */
      {
        id: 'h-eraser', lv: 3, hot: { x: 266, y: 260, r: 20 },
        left: '',
        right: A.sh(254, 254, 24, 10, '#FFD166', { r: 3, sw: 1.6, rot: -8 })
      },
      {
        id: 'h-sticker', lv: 3, hot: { x: 452, y: 212, r: 20 },
        left: '',
        right: A.heart(452, 212, 7, '#FF9EB5', { sw: 1.2 })
      }
    ];
    function laptop(screen) {
      return A.sh(96, 232, 66, 30, '#E4E9F2', { r: 5, sw: 2.2 })
        + A.sh(101, 236, 56, 20, screen, { r: 3, sw: 1.6 })
        + A.sh(92, 260, 74, 7, '#C6CCDC', { r: 3, sw: 2 });
    }
    A.spotScenes.push({ id: 'classroom', name: '교실 풍경', w: 460, h: 340, base, diffs });
  })();

  /* ── 2. 우주 탐험 ──────────────────────────────────────── */
  (function () {
    let b = '';
    b += A.sh(0, 0, 460, 340, '#241C46', { r: 0, stroke: 'none' });
    b += A.el(80, 52, 120, 62, '#3A2E6E', { stroke: 'none', op: 0.55 });
    b += A.el(372, 306, 130, 66, '#2E2A5E', { stroke: 'none', op: 0.6 });
    const r = rnd(77);
    for (let i = 0; i < 34; i++) {
      const x = (r() * 460).toFixed(1), y = (r() * 340).toFixed(1), rr = (0.7 + r() * 1.7).toFixed(1);
      b += A.ci(+x, +y, +rr, '#FFF8DC', { stroke: 'none', op: (0.45 + r() * 0.5).toFixed(2) });
    }
    b += A.star5(56, 210, 9, '#FFE9A8', { sw: 1.4 });
    b += A.star5(432, 168, 7, '#FFE9A8', { sw: 1.2 });
    b += A.star5(250, 40, 6, '#FFFFFF', { sw: 1.2 });

    /* 행성 */
    b += A.ci(84, 100, 52, '#B098FF', { sw: 2.4 });
    b += A.pa('M38 88 Q84 70 130 92', 'none', { stroke: '#D8C9FF', sw: 5, op: 0.85 });
    b += A.pa('M36 112 Q84 130 132 108', 'none', { stroke: '#8E74E8', sw: 5, op: 0.8 });
    b += A.ci(64, 86, 9, '#8E74E8', { stroke: '#8E74E8' });
    b += A.ci(102, 118, 7, '#8E74E8', { stroke: '#8E74E8' });

    /* 작은 별(달) */
    b += A.ci(392, 70, 26, '#E8E2FF', { sw: 2.2 });
    b += A.ci(383, 62, 6, '#CFC6F5', { stroke: '#CFC6F5' });
    b += A.ci(401, 80, 4.6, '#CFC6F5', { stroke: '#CFC6F5' });
    b += A.ci(398, 58, 3, '#CFC6F5', { stroke: '#CFC6F5' });

    /* 로켓 */
    b += A.pa('M186 196 L186 152 Q186 126 206 120 Q226 126 226 152 L226 196 Z', '#F2F3F8', { sw: 2.4 });
    b += A.pa('M186 168 L172 200 L186 194 Z', '#FF9C7A', { sw: 2.2 });
    b += A.pa('M226 168 L240 200 L226 194 Z', '#FF9C7A', { sw: 2.2 });
    b += A.pa('M198 200 L206 218 L214 200 Z', '#FFD166', { sw: 2 });

    /* 우주인 */
    b += A.sh(346, 210, 17, 36, '#7FA8F5', { r: 6, sw: 2 });
    b += A.el(334, 240, 21, 25, '#EEF3FF', { sw: 2.4 });
    b += A.ln(318, 232, 306, 250, '#EEF3FF', 9);
    b += A.ln(350, 232, 362, 250, '#EEF3FF', 9);
    b += A.ln(326, 262, 322, 282, '#EEF3FF', 9);
    b += A.ln(342, 262, 346, 282, '#EEF3FF', 9);
    b += A.ci(334, 206, 18, '#FFFFFF', { sw: 2.4 });
    b += A.star5(334, 246, 6, '#FFD166', { sw: 1.2 });

    /* UFO */
    b += A.pa('M112 272 Q112 252 112 252 Q136 244 112 236 Q88 244 112 252 Z', '#BFF3FF', { sw: 2 });
    b += A.el(112, 276, 46, 12, '#C9D2F0', { sw: 2.2 });

    /* 혜성 (꼬리는 '다른 곳'에서 그림) */
    b += A.ci(404, 296, 7, '#FFF3C4', { sw: 2 });

    const base = b;

    const diffs = [
      {
        id: 'ring', lv: 1, hot: { x: 84, y: 100, r: 54 },
        left: A.el(84, 104, 72, 20, 'none', { stroke: '#FFD166', sw: 5, rot: -14 }),
        right: `<g opacity="0"></g>`
      },
      {
        id: 'window', lv: 1, hot: { x: 206, y: 150, r: 20 },
        left: A.ci(206, 150, 11, '#8FD3FF', { sw: 2.2 }) + A.ci(202, 146, 3.4, '#FFFFFF', { stroke: 'none', op: 0.8 }),
        right: A.ci(206, 150, 11, '#FFB3C7', { sw: 2.2 }) + A.ci(202, 146, 3.4, '#FFFFFF', { stroke: 'none', op: 0.8 })
      },
      {
        id: 'visor', lv: 1, hot: { x: 334, y: 206, r: 19 },
        left: A.el(334, 206, 12, 10, '#3A5B8C', { sw: 1.8 }) + A.el(329, 202, 4, 3, '#FFFFFF', { stroke: 'none', op: 0.7 }),
        right: A.el(334, 206, 12, 10, '#FF9EC4', { sw: 1.8 }) + A.el(329, 202, 4, 3, '#FFFFFF', { stroke: 'none', op: 0.7 })
      },
      {
        id: 'lights', lv: 2, hot: { x: 112, y: 276, r: 40 },
        left: A.ci(88, 276, 4.6, '#FFD166', { sw: 1.6 }) + A.ci(112, 278, 4.6, '#FFD166', { sw: 1.6 }) + A.ci(136, 276, 4.6, '#FFD166', { sw: 1.6 }),
        right: A.ci(88, 276, 4.6, '#7FE3C0', { sw: 1.6 }) + A.ci(112, 278, 4.6, '#7FE3C0', { sw: 1.6 }) + A.ci(136, 276, 4.6, '#7FE3C0', { sw: 1.6 }) + A.ci(124, 280, 3, '#7FE3C0', { sw: 1.2 })
      },
      {
        id: 'comet', lv: 1, hot: { x: 428, y: 292, r: 26 },
        left: A.pa('M410 302 L440 288 L444 294 L414 308 Z', '#FFD166', { sw: 1.6, op: 0.9 }),
        right: A.pa('M410 302 L456 274 L460 282 L414 308 Z', '#FFB3C7', { sw: 1.6, op: 0.95 })
      },
      {
        id: 'h-stars', lv: 3, hot: { x: 168, y: 262, r: 22 },
        left: '',
        right: A.star5(164, 258, 4, '#FFF8DC', { sw: 0.8 }) + A.star5(176, 266, 3, '#FFF8DC', { sw: 0.8 })
      },
      {
        id: 'h-fin', lv: 3, hot: { x: 232, y: 186, r: 18 },
        left: '',
        right: A.ci(232, 186, 3.4, '#FFD166', { sw: 1 })
      }
    ];
    A.spotScenes.push({ id: 'space', name: '우주 탐험', w: 460, h: 340, base, diffs });
  })();

  /* ── 3. 바다 속 ────────────────────────────────────────── */
  (function () {
    let b = '';
    const defs = `<linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9FE7FF"/><stop offset="55%" stop-color="#57B8E8"/><stop offset="100%" stop-color="#2C7FBC"/>
    </linearGradient>`;
    b += A.sh(0, 0, 460, 340, 'url(#seaGrad)', { r: 0, stroke: 'none' });
    b += A.pa('M0 0 L90 0 L190 340 L60 340 Z', '#FFFFFF', { stroke: 'none', op: 0.08 });
    b += A.pa('M180 0 L250 0 L340 340 L250 340 Z', '#FFFFFF', { stroke: 'none', op: 0.06 });

    /* 모래 · 바위 */
    b += A.pa('M0 296 Q60 282 120 292 Q190 304 250 292 Q320 280 380 294 Q420 302 460 292 L460 340 L0 340 Z',
      '#FBE2B0', { sw: 2.4 });
    b += A.el(60, 318, 26, 13, '#E4CFAE', { sw: 2 });
    b += A.el(410, 322, 20, 10, '#E4CFAE', { sw: 2 });


    /* 산호 */
    b += A.pa('M400 300 Q400 274 386 260 M400 300 Q402 270 418 256 M400 284 Q386 288 378 296',
      'none', { stroke: '#FF9EB5', sw: 8 });
    b += A.ci(386, 258, 5, '#FFC2D2', { sw: 1.6 });
    b += A.ci(419, 254, 5, '#FFC2D2', { sw: 1.6 });

    /* 물고기 (가운데 물고기는 '다른 곳'에서 그림) */
    b += A.fish(150, 140, 34, '#FFB38A');
    b += A.fish(368, 196, 28, '#BDA9FF', -1);

    /* 해파리 */
    b += A.pa('M40 118 Q40 92 68 92 Q96 92 96 118 Z', '#FFC2D2', { sw: 2.2 });
    b += A.pa('M48 120 Q46 140 54 152', 'none', { stroke: '#FF9EB5', sw: 3 });
    b += A.pa('M64 120 Q64 144 60 156', 'none', { stroke: '#FF9EB5', sw: 3 });
    b += A.pa('M80 120 Q84 140 76 152', 'none', { stroke: '#FF9EB5', sw: 3 });

    /* 보물 상자 (뚜껑은 '다른 곳'에서 그림) */
    b += A.sh(330, 278, 62, 34, '#C68044', { r: 5 });
    b += A.sh(352, 288, 14, 16, '#FFD166', { r: 3, sw: 1.8 });
    b += A.ci(359, 294, 2, '#8A5C10', { stroke: 'none' });
    b += A.ci(66, 306, 3, '#E4CFAE', { stroke: 'none' });

    const base = b;

    const diffs = [
      {
        id: 'fish', lv: 1, hot: { x: 300, y: 92, r: 26 },
        left: A.fish(300, 92, 24, '#FFD166'),
        right: A.fish(300, 92, 24, '#7FE3C0')
      },
      {
        id: 'bubble', lv: 2, hot: { x: 308, y: 258, r: 26 },
        left: A.bubble(312, 268, 7) + A.bubble(300, 252, 5),
        right: A.bubble(312, 268, 7) + A.bubble(300, 252, 5) + A.bubble(292, 268, 4) + A.bubble(320, 248, 4)
      },
      {
        id: 'star', lv: 1, hot: { x: 240, y: 316, r: 24 },
        left: A.star5(240, 316, 18, '#FF9C7A', { sw: 2 }),
        right: A.star5(240, 316, 11, '#FF9C7A', { sw: 2 })
      },
      {
        id: 'weed', lv: 1, hot: { x: 56, y: 226, r: 40 },
        left: A.pa('M46 296 Q30 260 46 226 Q60 194 44 166', 'none', { stroke: '#4E9C46', sw: 9 }) +
          A.pa('M64 298 Q78 264 62 236 Q52 212 66 190', 'none', { stroke: '#6FBF5A', sw: 7 }),
        right: A.pa('M46 296 Q30 260 46 226 Q60 194 44 166', 'none', { stroke: '#4E9C46', sw: 9 }) +
          A.pa('M64 298 Q78 264 62 236 Q52 212 66 190', 'none', { stroke: '#6FBF5A', sw: 7 }) +
          A.pa('M80 300 Q90 272 78 250', 'none', { stroke: '#6FBF5A', sw: 6 })
      },
      {
        id: 'chest', lv: 1, hot: { x: 361, y: 286, r: 26 },
        left: A.sh(330, 278, 62, 13, '#A9682F', { r: 5 }),
        right: A.sh(330, 278, 62, 13, '#FFB3C7', { r: 5 })
      },
      {
        id: 'h-minifish', lv: 3, hot: { x: 86, y: 84, r: 20 },
        left: '',
        right: A.fish(86, 84, 8, '#FFD166')
      },
      {
        id: 'h-shell', lv: 3, hot: { x: 430, y: 318, r: 18 },
        left: '',
        right: A.pa('M422 320 Q430 308 438 320 Z', '#FFF3E0', { sw: 1.2 })
      }
    ];
    A.spotScenes.push({ id: 'ocean', name: '바다 속', w: 460, h: 340, base, diffs, defs });
  })();

})();
