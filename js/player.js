/* ══════════════════════════════════════════════════════════════
   player.js — 플레이어 모델 · 이동 · 충돌 · 착석 (v3 좌표)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  const P = (CC.player = {});

  const R_BODY = 16;
  const SPEED = 230;
  const BOUND = { x0: 40, x1: CC.W - 40, y0: 326, y1: CC.H - 10 };

  P.make = function (o) {
    const seat = o.num ? CC.seat(o.num) : null;
    return {
      id: o.id || CC.uid(),
      num: o.num || 0,
      name: o.name || '친구',
      teacher: !!o.teacher,
      v: CC.avatar.norm(o.v),
      x: o.x != null ? o.x : (seat ? seat.x : 700),
      y: o.y != null ? o.y : (seat ? seat.y : 700),
      seatRow: o.seated === false ? null : (seat && !o.teacher ? seat.row : null),
      seated: !!(seat && !o.teacher && o.seated !== false),
      pose: o.teacher ? 'stand' : (seat ? 'sit' : 'stand'),
      dir: 'front',
      walk: 0,
      speed: SPEED,
      target: null,
      onArrive: null,
      anim: null,
      bubble: null,
      showName: false,
      isMe: !!o.isMe
    };
  };

  P.sit = function (p, seat) {
    if (!seat) return;
    p.x = seat.x;
    p.y = seat.y;
    p.seatRow = seat.row;
    p.seated = true;
    p.pose = 'sit';
    p.target = null;
    p.onArrive = null;
    p.path = null;
  };

  P.stand = function (p) {
    if (!p.seated) return;
    p.seated = false;
    p.seatRow = null;
    p.pose = 'stand';
    p.x = CC.clamp(p.x, BOUND.x0, BOUND.x1);
    p.y = CC.clamp(p.y + 30, BOUND.y0, BOUND.y1);
  };

  P.walkTo = function (p, x, y, onArrive) {
    if (p.seated) P.stand(p);
    if (!grid) buildGrid();
    let tx = CC.clamp(x, BOUND.x0, BOUND.x1);
    let ty = CC.clamp(y, BOUND.y0, BOUND.y1);
    /* 목표가 책상 안이면(내 책상 클릭·앉기) 걸을 수 있는 가장 가까운 칸으로 바꿉니다.
       그대로 두면 책상에 막혀 도착하지 못해 앉기 콜백이 사라집니다. */
    if (!cellFree(Math.floor(tx / CELL), Math.floor(ty / CELL))) {
      const nf = nearestFree(Math.floor(tx / CELL), Math.floor(ty / CELL));
      if (nf) { tx = nf.gx * CELL + CELL / 2; ty = nf.gy * CELL + CELL / 2; }
    }
    const path = findPath(p.x, p.y, tx, ty);
    p.path = path && path.length ? path : null;
    p._stuck = 0; p._lx = null; p._ly = null;
    p.onArrive = onArrive || null;
    if (p.path) p.target = p.path.shift();
    else p.target = { x: tx, y: ty };
  };

  /* ══════════════════════════════════════════════════════════
     길찾기 — 24px 격자 A*
     ══════════════════════════════════════════════════════════ */
  const CELL = 24;
  const GW = Math.ceil(CC.W / CELL) + 2;
  const GH = Math.ceil(CC.H / CELL) + 2;
  let grid = null;

  function buildGrid() {
    /* 칸의 '가운데'가 책상(+여유) 안에 들어가는지만 봅니다.
       범위를 칸 단위로 올림하면 좁은 복도(60px)의 빈 칸까지 막혀 길찾기가 실패합니다. */
    grid = new Uint8Array(GW * GH).fill(1);
    const bx = deskBoxes();
    const pad = R_BODY;      /* 칸 가운데에서 책상까지 몸 반지름만큼은 비워야 실제로 걸어갈 수 있습니다 */
    for (let gy = 0; gy < GH; gy++) {
      const cy = gy * CELL + CELL / 2;
      for (let gx = 0; gx < GW; gx++) {
        const cx = gx * CELL + CELL / 2;
        let free = !(cx < BOUND.x0 || cx > BOUND.x1 || cy < BOUND.y0 || cy > BOUND.y1);
        if (free) {
          for (let i = 0; i < bx.length; i++) {
            const b = bx[i];
            if (cx > b.x0 - pad && cx < b.x1 + pad && cy > b.y0 - pad && cy < b.y1 + pad) { free = false; break; }
          }
        }
        grid[gy * GW + gx] = free ? 1 : 0;
      }
    }
  }
  function cellFree(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return false;
    return grid[gy * GW + gx] === 1;
  }
  function nearestFree(gx, gy) {
    if (cellFree(gx, gy)) return { gx, gy };
    for (let r = 1; r < 14; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (cellFree(gx + dx, gy + dy)) return { gx: gx + dx, gy: gy + dy };
        }
      }
    }
    return null;
  }

  function findPath(sx, sy, tx, ty) {
    if (!grid) buildGrid();
    const a = nearestFree(Math.floor(sx / CELL), Math.floor(sy / CELL));
    const b = nearestFree(Math.floor(tx / CELL), Math.floor(ty / CELL));
    if (!a || !b) return null;
    if (a.gx === b.gx && a.gy === b.gy) return [];
    const N = GW * GH;
    const gScore = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const open = [];
    const key = (gx, gy) => gy * GW + gx;
    const h = (gx, gy) => Math.hypot(gx - b.gx, gy - b.gy);
    const start = key(a.gx, a.gy), goal = key(b.gx, b.gy);
    gScore[start] = 0;
    open.push({ k: start, f: h(a.gx, a.gy) });
    const closed = new Uint8Array(N);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let guard = 0;
    while (open.length && guard++ < 26000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur.k === goal) break;
      if (closed[cur.k]) continue;
      closed[cur.k] = 1;
      const cx = cur.k % GW, cy = Math.floor(cur.k / GW);
      for (let d = 0; d < DIRS.length; d++) {
        const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
        if (!cellFree(nx, ny)) continue;
        if (d >= 4 && (!cellFree(cx + DIRS[d][0], cy) || !cellFree(cx, cy + DIRS[d][1]))) continue;
        const nk = key(nx, ny);
        if (closed[nk]) continue;
        const step = d >= 4 ? 1.4142 : 1;
        const ng = gScore[cur.k] + step;
        if (ng < gScore[nk]) {
          gScore[nk] = ng;
          came[nk] = cur.k;
          open.push({ k: nk, f: ng + h(nx, ny) });
        }
      }
    }
    if (came[goal] < 0 && start !== goal) return null;
    const cells = [];
    let k = goal;
    while (k !== start && k >= 0) { cells.push(k); k = came[k]; }
    cells.reverse();
    const pts = cells.map(kk => ({
      x: (kk % GW) * CELL + CELL / 2,
      y: Math.floor(kk / GW) * CELL + CELL / 2
    }));
    pts.push({ x: tx, y: ty });
    pts.unshift({ x: sx, y: sy });
    const out = [];
    let cur = 0;
    while (cur < pts.length - 1) {
      let j = pts.length - 1;
      for (; j > cur + 1; j--) if (losClear(pts[cur].x, pts[cur].y, pts[j].x, pts[j].y)) break;
      out.push(pts[j]);
      cur = j;
    }
    if (!out.length) out.push(pts[pts.length - 1]);
    /* 마지막 지점이 책상 안(막힌 칸)이면 걷다가 책상에 막혀 멈추므로,
       그 앞의 갈 수 있는 지점에서 멈추게 합니다. (앉기 콜백도 그때 불립니다) */
    while (out.length > 1) {
      const last = out[out.length - 1];
      if (cellFree(Math.floor(last.x / CELL), Math.floor(last.y / CELL))) break;
      out.pop();
    }
    return out;
  }

  function losClear(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 1) return true;
    const steps = Math.ceil(d / 10);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (t * d < 34) continue;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      if (!cellFree(Math.floor(x / CELL), Math.floor(y / CELL))) return false;
    }
    return true;
  }

  P.rebuildGrid = function () { grid = null; buildGrid(); };

  P.bubble = function (p, text, ttl, size) {
    p.bubble = { text, life: 0, ttl: ttl || 2.4, size: size || 15 };
  };

  P.animate = function (p, type, dur) {
    p.anim = { type, life: 0, dur: dur || 1.1 };
  };

  /* ── 충돌 박스 (2인용 책상 한 개 = 한 덩어리) ──────────────── */
  let boxes = null;
  function deskBoxes() {
    if (boxes) return boxes;
    boxes = [];
    CC.ROW_DEF.forEach(r => {
      r.desks.forEach(cx => {
        const s = r.s;
        boxes.push({
          x0: cx - CC.DESK_HALF * s,
          x1: cx + CC.DESK_HALF * s,
          y0: r.y - 26 * s,      /* 모니터 뒤쪽 */
          y1: r.y + 58 * s       /* 책상 앞판 */
        });
      });
    });
    return boxes;
  }
  P.refreshBoxes = function () { boxes = null; grid = null; };

  function resolveCircle(p) {
    const bx = deskBoxes();
    for (let i = 0; i < bx.length; i++) {
      const b = bx[i];
      if (p.x + R_BODY < b.x0 || p.x - R_BODY > b.x1 || p.y + R_BODY < b.y0 || p.y - R_BODY > b.y1) continue;
      const cx = CC.clamp(p.x, b.x0, b.x1);
      const cy = CC.clamp(p.y, b.y0, b.y1);
      const dx = p.x - cx, dy = p.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > R_BODY * R_BODY) continue;
      if (d2 > 0.001) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * (R_BODY + 0.5);
        p.y = cy + (dy / d) * (R_BODY + 0.5);
      } else {
        const l = p.x - b.x0, r = b.x1 - p.x, t = p.y - b.y0, bo = b.y1 - p.y;
        const m = Math.min(l, r, t, bo);
        if (m === l) p.x = b.x0 - R_BODY - 0.5;
        else if (m === r) p.x = b.x1 + R_BODY + 0.5;
        else if (m === t) p.y = b.y0 - R_BODY - 0.5;
        else p.y = b.y1 + R_BODY + 0.5;
      }
    }
    p.x = CC.clamp(p.x, BOUND.x0, BOUND.x1);
    p.y = CC.clamp(p.y, BOUND.y0, BOUND.y1);
  }

  /* ── 업데이트 ─────────────────────────────────────────── */
  P.update = function (p, dt) {
    if (p.bubble) {
      p.bubble.life += dt;
      if (p.bubble.life > p.bubble.ttl) p.bubble = null;
    }
    if (p.anim) {
      p.anim.life += dt;
      if (p.anim.life >= p.anim.dur) p.anim = null;
    }

    if (p.target) {
      const dx = p.target.x - p.x, dy = p.target.y - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      /* 책상에 막혀 제자리걸음이면 다음 지점으로 넘어갑니다 (멈춰 서는 것 방지) */
      if (dist > step) {
        const moved = Math.hypot(p.x - (p._lx == null ? p.x : p._lx), p.y - (p._ly == null ? p.y : p._ly));
        p._stuck = moved < step * 0.25 ? (p._stuck || 0) + dt : 0;
        p._lx = p.x; p._ly = p.y;
        if (p._stuck > 0.45) {
          p._stuck = 0;
          if (p.path && p.path.length) { p.target = p.path.shift(); }
          else { p.target = null; p.onArrive = null; p.path = null; p._lx = null; p._ly = null; return; }
        }
      } else { p._stuck = 0; }
      if (dist <= step || dist < 3) {
        p.x = p.target.x; p.y = p.target.y;
        if (p.path && p.path.length) {
          p.target = p.path.shift();
        } else {
          const cb = p.onArrive;
          p.target = null; p.onArrive = null; p.path = null;
          if (cb) cb();
        }
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        p.walk = Math.sin(CC.now() / 95) * 1;
        p.dir = dy < -6 ? 'back' : 'front';
      }
      if (!p.seated) resolveCircle(p);
    } else {
      p.walk = 0;
    }

    if (p.seatRow == null) {
      let d = 0;
      for (let i = 0; i < CC.ROW_Y.length; i++) if (CC.ROW_Y[i] < p.y - 8) d++;
      p.depth = d;
    } else {
      p.depth = p.seatRow;
    }
  };

  /* ── 그리기 순서(깊이) 계산 — 원격 친구에게도 써야 서 있는 모습이 그려집니다 ── */
  P.updateDepth = function (p) {
    if (p.seatRow == null) {
      let d = 0;
      for (let i = 0; i < CC.ROW_Y.length; i++) if (CC.ROW_Y[i] < p.y - 8) d++;
      p.depth = d;
    } else {
      p.depth = p.seatRow;
    }
  };

  /* ── WASD 이동 ─────────────────────────────────────────── */
  P.keyMove = function (p, keys, dt) {
    let dx = 0, dy = 0;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (!dx && !dy) return false;

    if (p.seated) P.stand(p);
    p.target = null; p.onArrive = null; p.path = null;
    const len = Math.hypot(dx, dy) || 1;
    const sp = p.speed * 0.85 * dt;
    p.x += (dx / len) * sp;
    p.y += (dy / len) * sp;
    p.dir = dy < 0 ? 'back' : 'front';
    p.walk = Math.sin(CC.now() / 90) * 1;
    resolveCircle(p);
    return true;
  };

  /* 클릭한 지점의 책상 찾기 (2인용 책상 안에서 가까운 자리 하나) */
  P.deskAt = function (wx, wy) {
    let best = null, bestD = 1e9;
    for (let i = 0; i < CC.SEATS.length; i++) {
      const s = CC.SEATS[i];
      const cx = s.deskCx;
      const hw = CC.DESK_HALF * s.s + 8 * s.s;
      if (wx > cx - hw && wx < cx + hw && wy > s.y - 36 * s.s && wy < s.y + 64 * s.s) {
        const d = Math.hypot((wx - s.x) / 1.6, wy - (s.y - 4 * s.s));
        if (d < bestD) { bestD = d; best = s; }
      }
    }
    return best;
  };

  P.BOUND = BOUND;
})();
