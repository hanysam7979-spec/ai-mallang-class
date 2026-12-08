/* ══════════════════════════════════════════════════════════════
   playground/game-hidden.js — 🕵️ 숨은 그림 찾기
   · 우리 교실 / 학교 공원 / 내 방 3장면
   · 난이도 3단계: 쉬움(5개·큰 표시) / 보통(7개) / 어려움(9개·작게·시간 압박)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;
  const SVGNS = 'http://www.w3.org/2000/svg';

  const DIFF = {
    easy: { key: 'easy', label: '쉬움', ico: '🌱', maxLv: 1, hit: 30, hints: 3, scale: 1.12, per: 100, time: 0 },
    normal: { key: 'normal', label: '보통', ico: '🌤', maxLv: 2, hit: 22, hints: 2, scale: 1.0, per: 150, time: 0 },
    hard: { key: 'hard', label: '어려움', ico: '🔥', maxLv: 3, hit: 15, hints: 2, scale: 0.72, per: 230, time: 75 }
  };

  const G = PG.games.hidden = {
    id: 'hidden',
    st: null,
    iv: 0,

    mount(root) {
      const saved = PG.store.get('cc.playground.hidden.diff.v1', 'normal');
      const diff = DIFF[saved] ? saved : 'normal';
      this.st = {
        stage: 0, found: [], totalScore: 0, wrong: 0, hints: DIFF[diff].hints,
        startedAt: 0, elapsed: 0, playing: false, totalFound: 0, diff,
        timeLeft: 0, timedOut: false
      };
      root.innerHTML = PG.gameHead('hidden', `
        <span class="tp-lang hd-diff" id="hd-diff" role="group" aria-label="난이도 고르기">
          <button type="button" data-diff="easy">🌱 쉬움</button>
          <button type="button" data-diff="normal">🌤 보통</button>
          <button type="button" data-diff="hard">🔥 어려움</button>
        </span>
        <span class="chip">장면 <b id="hd-stage">1/3</b></span>
        <span class="chip is-hot">찾은 <b id="hd-found">0</b>/<b id="hd-total">7</b></span>
        <span class="chip is-mint">⭐ <b id="hd-score">0</b></span>
        <span class="chip is-sky">⏱ <b id="hd-time">0:00</b></span>
      `) + `
      <div class="hd-wrap">
        <div class="hd-stage stage-box" id="hd-stage">
          <div id="hd-scene"></div>
          <div class="ovl" id="hd-ovl"></div>
        </div>
        <div class="hd-side">
          <div class="hd-list">
            <h4>🕵️ 찾을 물건 <b id="hd-count">0/7</b></h4>
            <div class="hd-items" id="hd-items"></div>
          </div>
          <div class="hd-actions">
            <button id="hd-hint">💡 힌트 <b id="hd-hint-n">2</b></button>
            <button id="hd-retry">↺ 이 장면 다시</button>
          </div>
          <p class="hd-diff-note" id="hd-diff-note"></p>
        </div>
      </div>`;

      PG.bindBack(root);
      this.sceneEl = PG.$('#hd-scene', root);
      PG.$('#hd-hint', root).addEventListener('click', () => this.hint());
      PG.$('#hd-retry', root).addEventListener('click', () => this.loadStage(this.st.stage, true));
      const box = PG.$('#hd-diff', root);
      this.paintDiff();
      if (box) box.addEventListener('click', e => {
        const b = e.target.closest('[data-diff]');
        if (!b) return;
        this.setDiff(b.dataset.diff);
      });
      this.showStart();
    },

    unmount() {
      clearInterval(this.iv);
      this.iv = 0;
      if (this.st) this.st.playing = false;
    },

    diffCfg() { return DIFF[this.st.diff] || DIFF.normal; },

    setDiff(diff) {
      if (!DIFF[diff] || !this.st) return;
      if (this.st.diff === diff) return;
      this.st.diff = diff;
      this.st.hints = DIFF[diff].hints;
      this.st.totalScore = 0;
      this.st.totalFound = 0;
      this.st.wrong = 0;
      PG.store.set('cc.playground.hidden.diff.v1', diff);
      this.paintDiff();
      PG.sfx.click();
      PG.toast(DIFF[diff].ico + ' ' + DIFF[diff].label + ' 난이도로 바꿨어요!');
      if (this.st.playing) this.loadStage(this.st.stage, true);
      else this.showStart();
    },

    paintDiff() {
      const box = PG.$('#hd-diff');
      if (!box) return;
      PG.$$('[data-diff]', box).forEach(b => b.classList.toggle('is-on', b.dataset.diff === this.st.diff));
      const note = PG.$('#hd-diff-note');
      if (note) {
        const c = this.diffCfg();
        note.innerHTML = c.key === 'hard'
          ? '🔥 물건 9개 · 아주 작게 숨었어요 · 장면마다 <b>75초</b> 시간 제한!'
          : (c.key === 'easy'
            ? '🌱 물건 5개가 큼직하게 숨어 있어요 · 힌트 3번'
            : '🌤 물건 7개 · 힌트 2번');
      }
    },

    showStart() {
      const ovl = PG.$('#hd-ovl');
      const d = this.diffCfg();
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🕵️</span>
        <h3>숨은 그림 찾기</h3>
        <p>아기자기한 그림 속에 <b>교묘하게 숨은 물건</b>을 찾아요. 모두 3장면!</p>
        <div class="hd-pick" role="group" aria-label="난이도">
          ${Object.keys(DIFF).map(k => `<button class="hd-pick-btn${k === this.st.diff ? ' is-on' : ''}" data-pick="${k}">
            <b>${DIFF[k].ico} ${DIFF[k].label}</b><i>${k === 'easy' ? '5개 · 큼직하게' : k === 'normal' ? '7개 · 살짝 숨김' : '9개 · 작게 + 시간제한'}</i></button>`).join('')}
        </div>
        <div class="oc-keys">· 오른쪽 목록의 물건을 그림에서 찾아 콕!<br>· 찾으면 목록에서 지워져요<br>· 힌트는 장면마다 ${d.hints}번까지</div>
        <div class="ovl-actions"><button class="btn btn-primary" id="hd-start">시작하기 →</button></div>
      </div>`;
      PG.$$('[data-pick]', ovl).forEach(b => b.addEventListener('click', () => {
        this.st.diff = b.dataset.pick;
        this.st.hints = DIFF[this.st.diff].hints;
        PG.store.set('cc.playground.hidden.diff.v1', this.st.diff);
        this.paintDiff();
        this.showStart();
      }));
      PG.$('#hd-start', ovl).addEventListener('click', () => {
        this.st.playing = true;
        this.st.totalScore = 0;
        this.st.totalFound = 0;
        this.st.wrong = 0;
        PG.$('#hd-ovl').hidden = true;
        this.loadStage(0);
      });
      this.sceneEl.innerHTML = `<div style="aspect-ratio:520/380;display:grid;place-items:center;color:#C8BCD6;font-weight:800;font-size:13px;background:#FFFDF8">시작하기를 누르면 그림이 나타나요</div>`;
      PG.$('#hd-items').innerHTML = '';
    },

    sceneItems(idx) {
      const scene = PG.art.hiddenScenes[idx];
      const maxLv = this.diffCfg().maxLv;
      return scene.items.filter(it => (it.lv || 2) <= maxLv);
    },

    loadStage(idx, isRetry) {
      const st = this.st;
      const scene = PG.art.hiddenScenes[idx];
      if (!scene) { this.finish(); return; }
      const cfg = this.diffCfg();
      if (!isRetry) { st.hints = cfg.hints; st.wrong = 0; }
      st.stage = idx;
      st.found = [];
      st.startedAt = Date.now();
      st.elapsed = 0;
      st.timedOut = false;
      st.timeLeft = cfg.time ? cfg.time : 0;
      clearInterval(this.iv);
      const self = this;
      this.iv = setInterval(() => {
        if (!self.st.playing) return;
        self.st.elapsed = (Date.now() - self.st.startedAt) / 1000;
        if (cfg.time) {
          self.st.timeLeft = Math.max(0, cfg.time - self.st.elapsed);
          if (self.st.timeLeft <= 0) { self.timeUp(); return; }
        }
        self.updateChips();
      }, 250);

      this.items = this.sceneItems(idx);
      const art = this.items.map(it =>
        PG.art.placed(it.id, it.x, it.y, (it.s || 0.85) * cfg.scale, it.rot)).join('');
      this.sceneEl.innerHTML = PG.art.svg(scene.w, scene.h, scene.base + art + '<g class="marks"></g>');
      this.svg = this.sceneEl.querySelector('svg');
      this.svg.style.cursor = 'crosshair';
      this.svg.addEventListener('click', e => this.onClick(e));

      PG.$('#hd-items').innerHTML = this.items.map((it, i) =>
        `<div class="hd-item" data-i="${i}">${PG.art.iconSvg(it.id, 26)}<span>${PG.esc(it.name)}</span></div>`
      ).join('');
      PG.$('#hd-total').textContent = this.items.length;
      PG.$('#hd-hint-n').textContent = st.hints;
      PG.$('#hd-hint').disabled = st.hints <= 0;
      this.updateChips();
    },

    onClick(e) {
      const st = this.st;
      if (!st.playing) return;
      const cfg = this.diffCfg();
      const scene = PG.art.hiddenScenes[st.stage];
      const pt = this.toSvg(e);
      let hit = null, hitIdx = -1;
      this.items.forEach((it, i) => {
        if (st.found.indexOf(i) >= 0) return;
        const d = Math.hypot(pt.x - it.x, pt.y - it.y);
        if (d <= cfg.hit) { hit = it; hitIdx = i; }
      });
      if (!hit) {
        st.wrong++;
        PG.sfx.wrong();
        this.spark(pt, '✗', true);
        return;
      }
      st.found.push(hitIdx);
      st.totalFound++;
      PG.sfx.correct();
      this.mark(hit, cfg.hit);
      this.spark(hit, '+' + cfg.per);
      const li = PG.$(`.hd-item[data-i="${hitIdx}"]`);
      if (li) li.classList.add('is-found');
      this.updateChips();
      if (st.found.length === this.items.length) this.stageClear();
    },

    toSvg(e) {
      try {
        const pt = this.svg.createSVGPoint();
        pt.x = e.clientX; pt.y = e.clientY;
        const m = this.svg.getScreenCTM();
        if (!m) return { x: 0, y: 0 };
        const p = pt.matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
      } catch (err) { return { x: 0, y: 0 }; }
    },

    mark(it, r) {
      const g = this.svg.querySelector('g.marks');
      if (!g) return;
      const wrap = document.createElementNS(SVGNS, 'g');
      wrap.setAttribute('class', 'sd-mark');
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', it.x);
      c.setAttribute('cy', it.y);
      c.setAttribute('r', Math.max(12, r * 0.9));
      wrap.appendChild(c);
      g.appendChild(wrap);
    },

    spark(pt, text, bad) {
      const stage = PG.$('#hd-stage');
      const sp = document.createElement('span');
      sp.className = 'sd-spark';
      sp.textContent = text;
      sp.style.left = (pt.x / 520 * 100) + '%';
      sp.style.top = (pt.y / 380 * 100) + '%';
      sp.style.color = bad ? '#E4694A' : '#1E9F7C';
      sp.style.fontWeight = '900';
      stage.appendChild(sp);
      setTimeout(() => sp.remove(), 760);
    },

    hint() {
      const st = this.st;
      if (!st.playing) return;
      if (st.hints <= 0) { PG.toast('이 장면의 힌트를 다 썼어요'); return; }
      const rest = this.items.map((it, i) => ({ it, i })).filter(o => st.found.indexOf(o.i) < 0);
      if (!rest.length) return;
      st.hints--;
      PG.$('#hd-hint-n').textContent = st.hints;
      PG.$('#hd-hint').disabled = st.hints <= 0;
      const target = rest[0].it;
      const cfg = this.diffCfg();
      const g = this.svg.querySelector('g.marks');
      if (g) {
        const c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', target.x);
        c.setAttribute('cy', target.y);
        c.setAttribute('r', Math.max(16, cfg.hit * 1.5));
        c.setAttribute('class', 'sd-hintring');
        g.appendChild(c);
        setTimeout(() => c.remove(), 2000);
      }
      PG.sfx.pop();
      PG.toast('💡 ' + target.name + '이(가) 이 근처에 숨어 있어요!');
    },

    updateChips() {
      const st = this.st;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('hd-stage', (st.stage + 1) + '/3');
      set('hd-found', st.found.length);
      set('hd-total', this.items ? this.items.length : 0);
      set('hd-count', st.found.length + '/' + (this.items ? this.items.length : 0));
      set('hd-score', st.totalScore.toLocaleString());
      set('hd-time', this.diffCfg().time ? PG.fmtTime(st.timeLeft * 1000) : PG.fmtTime(st.elapsed * 1000));
    },

    timeUp() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.timedOut = true;
      clearInterval(this.iv);
      PG.sfx.wrong();
      const last = st.stage >= PG.art.hiddenScenes.length - 1;
      const ovl = PG.$('#hd-ovl');
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">⏰</span>
        <h3>시간 초과!</h3>
        <p>${this.items.length - st.found.length}개를 남겨 두고 시간이 끝났어요. 다음 장면은 더 빠르게!</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>지금까지 점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 물건</i></span>
        </div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="hd-next">${last ? '결과 보기' : '다음 장면 →'}</button>
        </div>
      </div>`;
      PG.$('#hd-next', ovl).addEventListener('click', () => {
        ovl.hidden = true;
        if (last) { this.finish(); return; }
        st.playing = true;
        this.loadStage(st.stage + 1);
      });
    },

    stageClear() {
      const st = this.st;
      const cfg = this.diffCfg();
      st.playing = false;
      clearInterval(this.iv);
      const timeBonus = cfg.time
        ? Math.round(st.timeLeft * 3)
        : Math.max(0, 150 - Math.floor(st.elapsed) * 2);
      const gain = st.found.length * cfg.per + 200 + timeBonus - st.wrong * 10 - (cfg.hints - st.hints) * 30;
      st.totalScore += Math.max(0, gain);
      this.updateChips();
      PG.sfx.win();
      const last = st.stage >= PG.art.hiddenScenes.length - 1;
      const ovl = PG.$('#hd-ovl');
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">${last ? '🏁' : '🎉'}</span>
        <h3>${st.stage + 1}번째 장면 완성!</h3>
        <p>${st.elapsed.toFixed(1)}초 만에 숨은 물건 ${this.items.length}개를 모두 찾았어요. +${Math.max(0, gain)}점</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>지금까지 점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 물건</i></span>
        </div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="hd-next">${last ? '결과 보기' : '다음 장면 →'}</button>
        </div>
      </div>`;
      PG.$('#hd-next', ovl).addEventListener('click', () => {
        ovl.hidden = true;
        if (last) { this.finish(); return; }
        st.playing = true;
        this.loadStage(st.stage + 1);
      });
    },

    finish() {
      const st = this.st;
      const cfg = this.diffCfg();
      st.playing = false;
      clearInterval(this.iv);
      const detail = cfg.label + ' · 3장면 · ' + st.totalFound + '개 · 실수 ' + st.wrong;
      const prev = PG.rank.personalBest('hidden');
      PG.rank.add({ game: 'hidden', score: st.totalScore, detail });
      const best = PG.rank.personalBest('hidden');
      PG.sfx.win();
      const ovl = PG.$('#hd-ovl');
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🏆</span>
        <h3>숨은 그림 찾기 완주!</h3>
        <p>${cfg.ico} ${cfg.label} 난이도에서 숨은 물건 ${st.totalFound}개를 찾았어요. 관찰력 최고!</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 물건</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${st.totalScore > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="hd-again">다시 하기</button>
          <button class="btn" id="hd-hard">${cfg.key === 'hard' ? '🔥 한 번 더' : '🔥 더 어렵게'}</button>
          <button class="btn" id="hd-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#hd-again', ovl).addEventListener('click', () => {
        this.st.totalScore = 0; this.st.totalFound = 0; this.st.wrong = 0;
        this.st.playing = true;
        ovl.hidden = true;
        this.loadStage(0);
      });
      PG.$('#hd-hard', ovl).addEventListener('click', () => {
        this.st.diff = 'hard';
        this.st.hints = DIFF.hard.hints;
        PG.store.set('cc.playground.hidden.diff.v1', 'hard');
        this.paintDiff();
        this.st.totalScore = 0; this.st.totalFound = 0; this.st.wrong = 0;
        this.st.playing = true;
        ovl.hidden = true;
        this.loadStage(0);
      });
      PG.$('#hd-home', ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
