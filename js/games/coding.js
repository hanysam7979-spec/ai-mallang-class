/* ══════════════════════════════════════════════════════════════
   games/coding.js — 초등용 블록 코딩 「미로 탈출」
   · 🐣 저학년(1~2학년) / 🚀 고학년(3~6학년) 두 가지 수준
     - 저학년: 곧장 가기 · 한 번 꺾기 · 별 줍기 · 짧은 반복
     - 고학년: 긴 미로 · 보석 · 반복 겹치기 · 조건(벽이면 오른쪽)
   · 격자 미로 + 별/보석 + 깃발(목표)
   · ▶ 실행하면 캐릭터가 한 칸씩 움직이며 미로를 탈출
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CC = window.CC;
  CC.games = CC.games || {};

  /*STAGES-BEGIN*/
  const STAGES_LOW = [
    { name: "첫걸음", tip: "⬆️ 앞으로 가기 블록을 네 번 놓고 ▶ 실행! 깃발까지 곧장 가요.", sol: "FFFF",
      grid: ["#####", "#####", "S...G", "#####", "#####"] },
    { name: "한 번 꺾어요", tip: "길이 꺾이면 ↩️ 왼쪽 / ↪️ 오른쪽으로 돌기로 방향을 바꿔요.", sol: "FFFLFRF",
      grid: ["#####", "##..G", "S...#", "#####", "#####"] },
    { name: "별 하나", tip: "별(⭐)은 지나가기만 해도 자동으로 주워져요. 별을 지나 깃발까지!", sol: "FFFLFRF",
      grid: ["#####", "##..G", "S*..#", "#####", "#####"] },
    { name: "지그재그", tip: "아래로 내려갔다가 다시 오른쪽으로! 회전 방향을 잘 세어 보세요.", sol: "FFFRFFLF",
      grid: ["#######", "#S.*..#", "####.##", "#....G#", "#######"] },
    { name: "좁은 길", tip: "벽을 피해 돌아가요. 실행 전에 길을 손으로 짚어 보면 좋아요.", sol: "FFRFFLFFLFF",
      grid: ["#######", "#S..#G#", "###.#.#", "#.....#", "#######"] },
    { name: "반복으로 쭉", tip: "🔁 2번 반복 안에 ⬆️ 앞으로를 넣으면 두 칸씩! 블록을 아껴 봐요.", sol: "FFFFFFFF",
      grid: ["#########", "#########", "S.......G", "#########", "#########"] },
    { name: "보물 두 개", tip: "보석(💎)과 별(⭐)을 모두 주우면 완벽! 길을 먼저 살펴보세요.", sol: "FFFFRFFRFFFF",
      grid: ["#######", "#S...o#", "#####.#", "#G.*..#", "#######"] },
    { name: "동굴 탈출", tip: "동굴 속 길을 따라 깃발까지! 마지막 저학년 미로예요.", sol: "RFFLFFRFFRFF",
      grid: ["#####", "#S#.#", "#.#.#", "#..*#", "###.#", "#G..#", "#####"] }
  ];

  const STAGES_HIGH = [
    { name: "긴 복도", tip: "🔁 반복 블록으로 긴 길을 짧게! 몇 번 반복해야 할까요?", sol: "FFFFFFFFFF",
      grid: ["###########", "###########", "S.........G", "###########", "###########"] },
    { name: "별의 미로", tip: "별 두 개를 모으고 깃발까지. 돌아가는 길을 먼저 설계해요.", sol: "RFFLFFFFFFRFFRFFFFFF",
      grid: ["#########", "#S#.....#", "#.#####.#", "#...*...#", "#######.#", "#G..*...#", "#########"] },
    { name: "두 갈래 길", tip: "갈림길에서 막다른 길을 피해요. 몇 칸 더 갈지 미리 세어 보세요.", sol: "FFRFFFFFFLFFLFFFFRFFRFFFF",
      grid: ["#########", "#S..#...#", "###.###.#", "#.#.#...#", "#.#.#.#.#", "#.#.#.#.#", "#.#.#.#.#", "#....*#G#", "#########"] },
    { name: "반복 두 번", tip: "반복 블록을 두 번 겹쳐 쓸 수 있어요. 블록 수를 최소로!", sol: "FFFFFFFFFFFF",
      grid: ["#############", "#############", "S...........G", "#############", "#############"] },
    { name: "나선 탈출", tip: "바깥을 돌고 안으로 들어가요. 🔁 반복이 큰 힘이 돼요!", sol: "FFFFFFRFFRFFLFFFFLFFFFLFFFFFF",
      grid: ["###########", "#S......#G#", "#######.#.#", "#...#*..#.#", "#.###.###*#", "#...#.#...#", "#.#.#.###.#", "#.#.......#", "###########"] },
    { name: "벽을 만나면", tip: "💡 벽이면 오른쪽으로 블록을 쓰면 복도를 알아서 돌아요.", sol: "FFFFRFFFFFFRFFRFFLFFRFFRFF",
      grid: ["#########", "#S....#.#", "#####.#.#", "#..G#.#.#", "#.###.#.#", "#...#.#.#", "#.#*#.#.#", "#.#.....#", "#########"] },
    { name: "보석 미로", tip: "보석 세 개를 모두 주우면 완벽! 지름길보다 보물길.", sol: "FFFFRFFFFFFLFFLFFFFRFFRFFFF",
      grid: ["###########", "#S....#...#", "#####.###.#", "#...#*#...#", "#.#.#.#.#.#", "#.#.#.#*#.#", "#.#.#.#.#*#", "#.#..o..#G#", "###########"] },
    { name: "미로 공장", tip: "좁은 길을 지나요. 실행해서 확인하고 다시 고치면 돼요.", sol: "RFFFFLFFFFFFFFRFFRFFFFFFLFFLFFFFFF",
      grid: ["###########", "#S#.......#", "#.#.###.###", "#.#...#...#", "#.#######.#", "#......*..#", "#########.#", "#.#.......#", "#.#.#######", "#...*....G#", "###########"] },
    { name: "보물 창고", tip: "별과 보석을 모두 모아요. 반복 블록 없이는 블록이 아주 많아져요!", sol: "FFFFFFRFFFFFFLFFFFLFFFFLFFRFFRFF",
      grid: ["#############", "#S......#..G#", "#######.#*###", "#.....#*#...#", "#.#####.#.#.#", "#.....#.#.#.#", "#.###.#.###.#", "#...#..o..*.#", "#############"] },
    { name: "마지막 탈출", tip: "지금까지 배운 블록을 모두 써 보세요. 최종 미로!", sol: "FFRFFLFFFFRFFFFFFLFFLFFFFFFRFFLFFLFFFFFF",
      grid: ["#############", "#S..#G.....*#", "###.#######.#", "#.#....*#...#", "#.#####.#o#.#", "#.....#.#.#.#", "#.###.#.#.#.#", "#...#.#.#.#.#", "###.#.#.#.#.#", "#...#....*#.#", "#############"] }
  ];
  /*STAGES-END*/

  const LEVELS = {
    low: {
      key: 'low', label: '🐣 저학년 (1~2학년)', short: '저학년',
      stages: STAGES_LOW,
      blocks: ['f', 'l', 'r', 'rep2', 'rep3'],
      tip: '기초 이동·회전·아이템 줍기 — 한 칸씩 천천히!'
    },
    high: {
      key: 'high', label: '🚀 고학년 (3~6학년)', short: '고학년',
      stages: STAGES_HIGH,
      blocks: ['f', 'l', 'r', 'rep2', 'rep3', 'rep4', 'rep6', 'ifr'],
      tip: '반복·조건·여러 갈래 길 — 블록 수를 줄여서 도전!'
    }
  };

  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   /* E S W N */

  let view = null;   /* { root, level, stage, char, program, armed, running, timer, stars, totalStars } */

  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  /* ══════════════════════════════════════════════════════════
     미로 그리기
     ══════════════════════════════════════════════════════════ */
  function parseStage(stage) {
    const grid = stage.grid.map(r => r.split(''));
    const n = grid.length, m = grid[0].length;
    let start = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
    const stars = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < m; x++) {
        const c = grid[y][x];
        if (c === 'S') start = { x, y };
        else if (c === 'G') goal = { x, y };
        else if (c === '*' || c === 'o') stars.push(x + ',' + y);
      }
    }
    return {
      n, m, cells: grid, start, goal, stars,
      isWall(x, y) {
        if (y < 0 || y >= n || x < 0 || x >= m) return true;
        return this.cells[y][x] === '#';
      }
    };
  }

  /* 내 세미 픽셀 아바타 스프라이트 (앞모습) + 방향 표시 */
  function charHTML(dir) {
    const v = CC.avatar.norm(CC.me ? CC.me.v : CC.myAvatar);
    const url = CC.avatar.dataURL(v, 64, (dir || 0) === 1 ? 'back' : 'front');
    const flip = (dir || 0) === 2 ? 'transform:scaleX(-1);' : '';
    const arrow = ['→', '↓', '←', '↑'][dir || 0];
    return `<img src="${url}" alt="내 캐릭터" style="${flip}"><span class="mz-dir">${arrow}</span>`;
  }

  function renderMaze(root) {
    const v = view;
    const st = v.stageData;
    const gridEl = root.querySelector('#mz-grid');
    gridEl.style.gridTemplateColumns = `repeat(${st.m}, 1fr)`;
    let html = '';
    for (let y = 0; y < st.n; y++) {
      for (let x = 0; x < st.m; x++) {
        const c = st.cells[y][x];
        const cls = ['cell'];
        if (c === '#') cls.push('wall');
        else {
          if (x === st.goal.x && y === st.goal.y) cls.push('goal');
          if (!v.collected.has(x + ',' + y)) {
            if (c === 'o') cls.push('gem');
            else if (c === '*') cls.push('star');
          }
          if (x === st.start.x && y === st.start.y) cls.push('start');
        }
        html += `<div class="${cls.filter(Boolean).join(' ')}" data-x="${x}" data-y="${y}"></div>`;
      }
    }
    gridEl.innerHTML = html;

    /* 캐릭터 */
    let ch = root.querySelector('#mz-char');
    if (!ch) {
      ch = document.createElement('div');
      ch.id = 'mz-char';
      ch.className = 'mz-char';
      gridEl.appendChild(ch);
    }
    ch.innerHTML = `<div class="body">${charHTML(v.char.d)}</div>`;
    moveChar(root);
  }

  function moveChar(root) {
    const v = view, st = v.stageData;
    const ch = root.querySelector('#mz-char');
    if (!ch) return;
    ch.style.width = (100 / st.m) + '%';
    ch.style.height = (100 / st.n) + '%';
    ch.style.left = ((v.char.x + 0.5) * 100 / st.m) + '%';
    ch.style.top = ((v.char.y + 0.5) * 100 / st.n) + '%';
    ch.style.transform = 'translate(-50%,-50%)';
    const body = ch.querySelector('.body');
    if (body) body.innerHTML = charHTML(v.char.d);
  }

  /* ══════════════════════════════════════════════════════════
     프로그램(블록 목록)
     ══════════════════════════════════════════════════════════ */
  const BLOCKS = {
    f: { ico: '⬆️', label: '앞으로 가기' },
    l: { ico: '↩️', label: '왼쪽으로 돌기' },
    r: { ico: '↪️', label: '오른쪽으로 돌기' },
    ifr: { ico: '🧱', label: '벽이면 오른쪽' },
    rep2: { ico: '🔁', label: '2번 반복', n: 2 },
    rep3: { ico: '🔁', label: '3번 반복', n: 3 },
    rep4: { ico: '🔁', label: '4번 반복', n: 4 },
    rep6: { ico: '🔁', label: '6번 반복', n: 6 }
  };

  function nodeAt(list, path) {
    let node = null, arr = list;
    for (let i = 0; i < path.length; i++) {
      node = arr[path[i]];
      if (!node) return null;
      arr = node.kids || [];
    }
    return node;
  }

  function addBlock(type, root) {
    if (!view || view.running) return;
    if (type.startsWith('rep')) {
      const node = { t: 'rep', n: BLOCKS[type].n, kids: [] };
      view.program.push(node);
      view.armed = null;
      CC.sfx.click();
      renderProgram(root);
      return;
    }
    const node = { t: type };
    if (view.armed) {
      const target = nodeAt(view.program, view.armed);
      if (target && target.kids) target.kids.push(node);
    } else {
      view.program.push(node);
    }
    CC.sfx.pop();
    renderProgram(root);
  }

  function cmdHTML(node, path) {
    const key = path.join('.');
    const arrowBtns = `
      <button class="cbtn" data-act="up" data-p="${key}" title="위로">▲</button>
      <button class="cbtn" data-act="down" data-p="${key}" title="아래로">▼</button>
      <button class="cbtn del" data-act="del" data-p="${key}" title="지우기">✕</button>`;
    if (node.t === 'rep') {
      const kids = node.kids.length
        ? node.kids.map((k, i) => cmdHTML(k, path.concat(i))).join('')
        : `<div class="mz-empty" style="padding:8px">여기에 넣을 블록을 누르세요</div>`;
      return `<div class="cmd rep ${view.armed && view.armed.join('.') === key ? 'armed' : ''}" data-rep="${key}">
        <div class="rep-head">
          <span class="cb-ico">🔁</span>
          <span class="cb-t">${node.n}번 반복</span>
          <button class="cbtn" data-act="up" data-p="${key}">▲</button>
          <button class="cbtn" data-act="down" data-p="${key}">▼</button>
          <button class="cbtn del" data-act="del" data-p="${key}">✕</button>
        </div>
        <div class="kids">${kids}</div>
      </div>`;
    }
    const b = BLOCKS[node.t];
    return `<div class="cmd">
      <span class="cb-ico">${b.ico}</span>
      <span class="cb-t">${b.label}</span>
      ${arrowBtns}
    </div>`;
  }

  function renderProgram(root) {
    const list = root.querySelector('#mz-code');
    if (!list || !view) return;
    if (!view.program.length) {
      list.innerHTML = `<div class="mz-empty">왼쪽 블록을 눌러 코드를 만들어 보세요!<br>반복 블록을 누른 뒤 다른 블록을 누르면 그 안에 담겨요.</div>`;
      return;
    }
    list.innerHTML = view.program.map((n, i) => cmdHTML(n, [i])).join('');
  }

  function countBlocks(list) {
    let n = 0;
    list.forEach(x => { n++; if (x.kids) n += countBlocks(x.kids); });
    return n;
  }

  function flatten(list, out, depth) {
    if (depth > 4) return out;
    list.forEach(n => {
      if (n.t === 'rep') {
        for (let i = 0; i < n.n && out.length < 240; i++) flatten(n.kids, out, depth + 1);
      } else if (out.length < 240) out.push(n);
    });
    return out;
  }

  /* ══════════════════════════════════════════════════════════
     실행
     ══════════════════════════════════════════════════════════ */
  async function run(root) {
    if (!view || view.running) return;
    const v = view, st = v.stageData;
    const cmds = flatten(v.program, [], 0);
    if (!cmds.length) { tip(root, '먼저 블록을 놓아 주세요! 어디로 갈지 정해야 해요 🙂'); CC.sfx.err(); return; }

    v.running = true;
    setRunningUI(root, true);
    v.char = { x: st.start.x, y: st.start.y, d: 0 };
    moveChar(root);
    await sleep(260);

    let ok = true, crashed = false;
    for (let i = 0; i < cmds.length; i++) {
      if (!v.running) { ok = false; break; }
      const c = cmds[i];
      if (c.t === 'f') {
        const [dx, dy] = DIRS[v.char.d];
        const nx = v.char.x + dx, ny = v.char.y + dy;
        if (st.isWall(nx, ny)) {
          CC.sfx.err();
          const ch = root.querySelector('#mz-char');
          if (ch) { ch.classList.add('bump'); setTimeout(() => ch.classList.remove('bump'), 320); }
          tip(root, '쿵! 벽이에요. 블록 순서를 다시 생각해 보세요 🧱');
          crashed = true;
          await sleep(520);
          break;
        }
        v.char.x = nx; v.char.y = ny;
        moveChar(root);
        CC.sfx.type();
        const key = nx + ',' + ny;
        if (st.stars.includes(key) && !v.collected.has(key)) {
          v.collected.add(key);
          CC.sfx.pop();
          const cell = root.querySelector(`.cell[data-x="${nx}"][data-y="${ny}"]`);
          if (cell) cell.classList.remove('star', 'gem');
          tip(root, `⭐ 별을 주웠어요! (${v.collected.size}/${st.stars.length})`);
          updateHud(root);
        }
        await sleep(210);
        if (nx === st.goal.x && ny === st.goal.y) break;
      } else if (c.t === 'ifr') {
        /* 조건 블록 — 앞이 벽이면 오른쪽으로 돌기 */
        const [dx, dy] = DIRS[v.char.d];
        if (st.isWall(v.char.x + dx, v.char.y + dy)) {
          v.char.d = (v.char.d + 1) % 4;
          moveChar(root);
          tip(root, '🧱 앞이 벽이라 오른쪽으로 돌았어요!');
          CC.sfx.tick();
          await sleep(200);
        } else {
          tip(root, '길이 뚫려 있어서 그냥 지나갔어요 ➡️');
          await sleep(120);
        }
      } else {
        v.char.d = c.t === 'l' ? (v.char.d + 3) % 4 : (v.char.d + 1) % 4;
        moveChar(root);
        CC.sfx.tick();
        await sleep(190);
      }
      v.current = i;
      highlight(root, i);
    }

    v.running = false;
    setRunningUI(root, false);
    highlight(root, -1);

    const atGoal = v.char.x === st.goal.x && v.char.y === st.goal.y;
    if (atGoal) {
      const gotAll = st.stars.length > 0 && v.collected.size === st.stars.length;
      CC.sfx.cheer();
      const ch = root.querySelector('#mz-char');
      if (ch) { ch.classList.add('cheer'); setTimeout(() => ch.classList.remove('cheer'), 2600); }
      burst(root);
      const stageNo = v.stage + 1;
      const bestKey = v.level === 'high' ? 'mazeHigh' : 'mazeLow';
      if (stageNo > (CC.best[bestKey] || 1)) CC.saveBest({ [bestKey]: stageNo });
      if (stageNo > (CC.best.maze || 1)) CC.saveBest({ maze: stageNo });
      win(root, gotAll, stageNo);
    } else if (!crashed) {
      tip(root, ok ? '아직 깃발에 닿지 않았어요. 블록을 더 붙여 볼까요? 🚩' : '멈췄어요.');
    }
  }

  function highlight(root, idx) {
    const rows = root.querySelectorAll('#mz-code .cmd');
    rows.forEach(r => r.classList.remove('running'));
  }

  function burst(root) {
    const frame = root.querySelector('.maze-frame');
    if (!frame) return;
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('div');
      s.textContent = CC.pick(['⭐', '✨', '🎉', '💫']);
      s.style.cssText = `position:absolute;left:${CC.rand(6, 94)}%;top:${CC.rand(10, 80)}%;font-size:${CC.rand(14, 26)}px;pointer-events:none;z-index:6;transition:transform 1s ease-out, opacity 1s;`;
      frame.appendChild(s);
      requestAnimationFrame(() => {
        s.style.transform = `translate(${CC.rand(-40, 40)}px, ${CC.rand(-60, -10)}px) rotate(${CC.rand(-60, 60)}deg)`;
        s.style.opacity = '0';
      });
      setTimeout(() => s.remove(), 1200);
    }
  }

  function setRunningUI(root, on) {
    const runBtn = root.querySelector('#mz-run');
    const stop = root.querySelector('#mz-stop');
    if (runBtn) { runBtn.disabled = on; runBtn.textContent = on ? '⏳ 실행 중…' : '▶ 실행하기'; }
    if (stop) stop.disabled = !on;
    root.querySelectorAll('.blk').forEach(b => { b.disabled = on; });
  }

  function tip(root, msg) {
    const el = root.querySelector('#mz-tip');
    if (el) el.innerHTML = msg;
  }

  function updateHud(root) {
    const el = root.querySelector('#mz-hud');
    if (!el || !view) return;
    const lv = LEVELS[view.level];
    el.textContent = `${lv.short} ${view.stage + 1} / ${lv.stages.length} · ⭐ ${view.collected.size} / ${view.stageData.stars.length}`;
  }

  function win(root, perfect, stageNo) {
    const v = view;
    const lv = LEVELS[v.level];
    const noStars = !(v.stageData.stars.length);
    tip(root, perfect
      ? '<b>완벽해요!</b> 별까지 모두 모았어요 🏆'
      : (noStars ? '<b>탈출 성공!</b> 깃발에 도착했어요 🚩' : '<b>탈출 성공!</b> 별을 다 모으면 더 좋아요 ⭐'));
    const box = root.querySelector('#mz-code');
    const isLast = stageNo >= lv.stages.length;
    const card = document.createElement('div');
    card.className = 'result-card';
    card.style.marginTop = '10px';
    card.innerHTML = `
      <h3>${perfect ? '🏆 완벽 클리어!' : '🎉 클리어!'}</h3>
      <p>${lv.short} ${stageNo} / ${lv.stages.length} 스테이지 · 사용한 블록 ${countBlocks(v.program)}개</p>
      <div style="margin-top:11px;display:flex;gap:7px;justify-content:center;flex-wrap:wrap">
        <button class="btn btn-sm btn-yellow" id="mz-again">다시 하기</button>
        ${isLast ? (v.level === 'low' ? '<button class="btn btn-sm btn-lav" id="mz-levelup">🚀 고학년에 도전!</button>' : '')
          : `<button class="btn btn-sm btn-mint" id="mz-next">다음 스테이지 →</button>`}
      </div>
      ${isLast ? `<p style="margin-top:8px">${v.level === 'low'
        ? '저학년 미로를 모두 탈출했어요! 이제 고학년 미로에 도전해 볼까요? 🌟'
        : '고학년 미로 10개를 모두 끝냈어요! 정말 대단해요 🌟'}</p>` : ''}`;
    const old = box.querySelector('.result-card');
    if (old) old.remove();
    box.appendChild(card);
    box.scrollTop = box.scrollHeight;
    const again = card.querySelector('#mz-again');
    if (again) again.onclick = () => { CC.sfx.click(); startStage(root, stageNo - 1); };
    const next = card.querySelector('#mz-next');
    if (next) next.onclick = () => { CC.sfx.click(); startStage(root, stageNo); };
    const up = card.querySelector('#mz-levelup');
    if (up) up.onclick = () => { CC.sfx.click(); setLevel(root, 'high', 0); };
  }

  /* ══════════════════════════════════════════════════════════
     수준 · 스테이지
     ══════════════════════════════════════════════════════════ */
  function paintLevel(root) {
    if (!view) return;
    const lv = LEVELS[view.level];
    const best = (CC.best[view.level === 'high' ? 'mazeHigh' : 'mazeLow'] || 1);
    root.querySelectorAll('[data-lv]').forEach(b => {
      b.classList.toggle('is-on', b.dataset.lv === view.level);
    });
    const list = root.querySelector('#mz-stages');
    if (list) {
      list.innerHTML = lv.stages.map((s, i) =>
        `<button class="mz-stage${i < best - 1 ? ' done' : ''}${i === view.stage ? ' is-on' : ''}"
          data-i="${i}" title="${CC.esc(s.name)}">${i + 1}</button>`).join('');
    }
    const pal = root.querySelector('#mz-pal');
    if (pal) {
      pal.innerHTML = lv.blocks.map(b => {
        const B = BLOCKS[b];
        const isRep = b.startsWith('rep');
        return `<button class="blk ${isRep ? 'blk-rep' : 'blk-' + b}" data-b="${b}"><span class="b-ico">${B.ico}</span>${B.label}</button>`;
      }).join('');
    }
    const desc = root.querySelector('#mz-lv-desc');
    if (desc) desc.textContent = lv.tip;
    const bestEl = root.querySelector('#mz-best');
    if (bestEl) bestEl.innerHTML = `최고 <b>${best}</b> 스테이지`;
  }

  function setLevel(root, level, stageIdx) {
    if (!view || !LEVELS[level]) return;
    view.level = level;
    try { CC.store.set('cc.coding.level', level); } catch (e) {}
    paintLevel(root);
    startStage(root, stageIdx || 0);
  }

  function startStage(root, idx) {
    if (!view) return;
    const lv = LEVELS[view.level];
    idx = CC.clamp(idx, 0, lv.stages.length - 1);
    view.stage = idx;
    view.stageData = parseStage(lv.stages[idx]);
    view.char = { x: view.stageData.start.x, y: view.stageData.start.y, d: 0 };
    view.program = [];
    view.armed = null;
    view.collected = new Set();
    view.running = false;
    renderMaze(root);
    renderProgram(root);
    updateHud(root);
    tip(root, `<b>${CC.esc(lv.stages[idx].name)}</b> — ${lv.stages[idx].tip}`);
    root.querySelectorAll('.mz-stage').forEach((b, i) => {
      const best = (CC.best[view.level === 'high' ? 'mazeHigh' : 'mazeLow'] || 1);
      b.classList.toggle('is-on', i === idx);
      b.classList.toggle('done', i < best - 1);
    });
    const runBtn = root.querySelector('#mz-run');
    if (runBtn) { runBtn.disabled = false; runBtn.textContent = '▶ 실행하기'; }
    const stop = root.querySelector('#mz-stop');
    if (stop) stop.disabled = true;
    root.querySelectorAll('.blk').forEach(b => { b.disabled = false; });
  }

  /* ══════════════════════════════════════════════════════════
     모달
     ══════════════════════════════════════════════════════════ */
  CC.games.coding = {
    open() {
      let savedLevel = 'low';
      try { savedLevel = CC.store.get('cc.coding.level', 'low') || 'low'; } catch (e) {}
      if (!LEVELS[savedLevel]) savedLevel = 'low';
      const lv = LEVELS[savedLevel];

      const html = `
        <div class="mz-head">
          <span class="badge badge-ok" id="mz-hud">${lv.short} 1 / ${lv.stages.length}</span>
          <span style="flex:1"></span>
          <span class="badge badge-warn" id="mz-best">최고 <b>${(CC.best[savedLevel === 'high' ? 'mazeHigh' : 'mazeLow'] || 1)}</b> 스테이지</span>
        </div>
        <div class="mz-head">
          <div class="mz-levels" id="mz-levels">
            <button class="mz-lv${savedLevel === 'low' ? ' is-on' : ''}" data-lv="low">🐣 저학년 <small>1~2학년</small></button>
            <button class="mz-lv${savedLevel === 'high' ? ' is-on' : ''}" data-lv="high">🚀 고학년 <small>3~6학년</small></button>
          </div>
          <span class="mz-lv-desc" id="mz-lv-desc">${lv.tip}</span>
        </div>
        <div class="mz-head">
          <span style="font-size:11px;font-weight:900;color:#8A9A78">단계</span>
          <div class="mz-stages" id="mz-stages">
            ${lv.stages.map((s, i) => `<button class="mz-stage${i === 0 ? ' is-on' : ''}" data-i="${i}" title="${CC.esc(s.name)}">${i + 1}</button>`).join('')}
          </div>
        </div>

        <div class="mz-body">
          <div class="mz-left">
            <div class="maze-frame">
              <div class="maze" id="mz-grid"></div>
            </div>
            <div class="mz-controls">
              <button class="btn btn-sm btn-coral" id="mz-run">▶ 실행하기</button>
              <button class="btn btn-sm btn-gray" id="mz-stop" disabled>⏹ 멈추기</button>
              <button class="btn btn-sm btn-sky" id="mz-clear">↺ 코드 지우기</button>
              <button class="btn btn-sm btn-yellow" id="mz-reset">🧹 처음부터</button>
            </div>
            <div class="mz-tip" id="mz-tip"></div>
          </div>

          <div class="mz-right">
            <div class="mz-palette" id="mz-pal"></div>
            <div class="mz-code" id="mz-code"></div>
            <div class="mz-tip" style="font-size:10.5px">
              🔁 반복 블록을 누르면 <b>주황 테두리</b>가 켜져요. 그다음 블록을 누르면 반복 안에 담겨요!
            </div>
          </div>
        </div>`;

      CC.ui.openModal({
        icon: '▤', title: '블록 코딩 미로 탈출', sub: '🐣 저학년 · 🚀 고학년 — 블록을 쌓아 깃발까지!',
        size: 'lg', body: html,
        onMount(root) {
          view = {
            root, level: savedLevel, stage: 0, stageData: null, char: { x: 0, y: 0, d: 0 },
            program: [], armed: null, running: false, collected: new Set()
          };

          root.querySelector('#mz-levels').addEventListener('click', (e) => {
            const b = e.target.closest('[data-lv]');
            if (!b || !view || view.running) return;
            if (b.dataset.lv === view.level) return;
            CC.sfx.click();
            const best = (CC.best[b.dataset.lv === 'high' ? 'mazeHigh' : 'mazeLow'] || 1);
            setLevel(root, b.dataset.lv, Math.max(0, best - 1));
          });

          root.querySelector('#mz-pal').addEventListener('click', (e) => {
            const b = e.target.closest('[data-b]');
            if (!b || !view) return;
            addBlock(b.dataset.b, root);
          });

          root.querySelector('#mz-code').addEventListener('click', (e) => {
            if (!view || view.running) return;
            const rep = e.target.closest('[data-rep]');
            const btn = e.target.closest('[data-act]');
            if (btn) {
              const path = btn.dataset.p.split('.').map(Number);
              const act = btn.dataset.act;
              const parentPath = path.slice(0, -1);
              const siblings = parentPath.length ? (nodeAt(view.program, parentPath) || {}).kids : view.program;
              if (!siblings) return;
              const i = path[path.length - 1];
              if (act === 'del') { siblings.splice(i, 1); CC.sfx.click(); }
              else if (act === 'up' && i > 0) { const t = siblings[i - 1]; siblings[i - 1] = siblings[i]; siblings[i] = t; CC.sfx.tick(); }
              else if (act === 'down' && i < siblings.length - 1) { const t = siblings[i + 1]; siblings[i + 1] = siblings[i]; siblings[i] = t; CC.sfx.tick(); }
              view.armed = null;
              renderProgram(root);
              return;
            }
            if (rep) {
              const key = rep.dataset.rep;
              if (view.armed && view.armed.join('.') === key) view.armed = null;
              else view.armed = key.split('.').map(Number);
              CC.sfx.pop();
              renderProgram(root);
            }
          });

          root.querySelector('#mz-stages').addEventListener('click', (e) => {
            const b = e.target.closest('.mz-stage');
            if (!b || !view) return;
            CC.sfx.click();
            startStage(root, parseInt(b.dataset.i, 10));
          });

          root.querySelector('#mz-run').onclick = () => run(root);
          root.querySelector('#mz-stop').onclick = () => {
            if (view) view.running = false;
            tip(root, '실행을 멈췄어요. 블록을 고쳐서 다시 실행해 보세요.');
          };
          root.querySelector('#mz-clear').onclick = () => {
            if (!view) return;
            CC.sfx.click();
            view.program = []; view.armed = null;
            renderProgram(root);
          };
          root.querySelector('#mz-reset').onclick = () => {
            if (!view) return;
            CC.sfx.click();
            startStage(root, view.stage);
          };

          const bestNow = (CC.best[savedLevel === 'high' ? 'mazeHigh' : 'mazeLow'] || 1);
          startStage(root, Math.max(0, Math.min(bestNow - 1, lv.stages.length - 1)));
          paintLevel(root);
        },
        onClose() { view = null; }
      });
    }
  };

  /* 테스트/검증용 내보내기 */
  CC.games.coding.__stages = { low: STAGES_LOW, high: STAGES_HIGH };
  CC.games.coding.__levels = LEVELS;
})();
