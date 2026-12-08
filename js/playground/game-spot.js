/* ══════════════════════════════════════════════════════════════
   playground/game-spot.js — 🔍 틀린 그림 찾기
   · 교실 풍경 / 우주 탐험 / 바다 속 3장면
   · 난이도 3단계: 쉬움(4곳) / 보통(5곳) / 어려움(7곳 · 작은 차이 + 시간 압박)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const MAX_STAGE = 3;

  const DIFF = {
    easy: { key: 'easy', label: '쉬움', ico: '🌱', maxLv: 1, hitScale: 1.35, hints: 3, per: 100, time: 0 },
    normal: { key: 'normal', label: '보통', ico: '🌤', maxLv: 2, hitScale: 1.0, hints: 2, per: 140, time: 0 },
    hard: { key: 'hard', label: '어려움', ico: '🔥', maxLv: 3, hitScale: 0.74, hints: 1, per: 200, time: 100 }
  };

  const G = PG.games.spot = {
    id: 'spot',
    st: null,
    iv: 0,

    mount(root) {
      const saved = PG.store.get('cc.playground.spot.diff.v1', 'normal');
      const diff = DIFF[saved] ? saved : 'normal';
      this.st = {
        stage: 0, found: [], totalScore: 0, wrong: 0, diff,
        hints: DIFF[diff].hints, startedAt: 0, elapsed: 0, playing: false,
        totalFound: 0, timeLeft: 0
      };
      root.innerHTML = PG.gameHead('spot', `
        <span class="tp-lang sd-diff" id="sd-diff" role="group" aria-label="난이도 고르기">
          <button type="button" data-diff="easy">🌱 쉬움</button>
          <button type="button" data-diff="normal">🌤 보통</button>
          <button type="button" data-diff="hard">🔥 어려움</button>
        </span>
        <span class="chip">그림 <b id="sd-stage">1/3</b></span>
        <span class="chip is-hot">남은 <b id="sd-left">5</b>곳</span>
        <span class="chip is-mint">⭐ <b id="sd-score">0</b></span>
        <span class="chip is-sky">⏱ <b id="sd-time">0:00</b></span>
      `) + `
      <div class="sd-wrap">
        <div class="sd-stage stage-box" id="sd-stage">
          <div class="sd-pair" id="sd-pair"></div>
          <div class="ovl" id="sd-ovl"></div>
        </div>
        <div class="sd-foot">
          <div class="sd-left" id="sd-dots"></div>
          <span class="sd-msg" id="sd-msg">서로 다른 곳 5곳을 찾아 클릭!</span>
          <div class="sd-actions">
            <button class="btn btn-sm" id="sd-hint">💡 힌트 <b id="sd-hint-n">2</b></button>
            <button class="btn btn-sm" id="sd-retry">↺ 이 그림 다시</button>
          </div>
        </div>
        <p class="sd-diff-note" id="sd-diff-note"></p>
      </div>`;

      PG.bindBack(root);
      this.pair = PG.$('#sd-pair', root);
      PG.$('#sd-hint', root).addEventListener('click', () => this.hint());
      PG.$('#sd-retry', root).addEventListener('click', () => this.loadStage(this.st.stage, true));
      const box = PG.$('#sd-diff', root);
      this.paintDiff();
      if (box) box.addEventListener('click', e => {
        const b = e.target.closest('[data-diff]');
        if (!b) return;
        this.setDiff(b.dataset.diff);
      });
      this.showStart();
      this.updateChips();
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
      PG.store.set('cc.playground.spot.diff.v1', diff);
      this.paintDiff();
      PG.sfx.click();
      PG.toast(DIFF[diff].ico + ' ' + DIFF[diff].label + ' 난이도로 바꿨어요!');
      if (this.st.playing) this.loadStage(this.st.stage, true);
      else this.showStart();
    },

    paintDiff() {
      const box = PG.$('#sd-diff');
      if (!box) return;
      PG.$$('[data-diff]', box).forEach(b => b.classList.toggle('is-on', b.dataset.diff === this.st.diff));
      const note = PG.$('#sd-diff-note');
      if (note) {
        note.innerHTML = this.st.diff === 'hard'
          ? '🔥 작은 소품·색감·개수까지 7곳! 그림마다 <b>100초</b> 안에 찾아야 해요.'
          : (this.st.diff === 'easy'
            ? '🌱 크게 다른 4곳 · 힌트 3번 · 천천히 찾아도 돼요.'
            : '🌤 5곳 · 색과 모양을 잘 살펴보세요 · 힌트 2번');
      }
    },

    showStart() {
      const ovl = PG.$('#sd-ovl');
      const d = this.diffCfg();
      ovl.hidden = false;
      const easyCnt = this.diffCount(0);
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🔍</span>
        <h3>틀린 그림 찾기</h3>
        <p>두 그림에서 <b>서로 다른 곳</b>을 찾아 클릭해요. 그림은 모두 3장!</p>
        <div class="hd-pick" role="group" aria-label="난이도">
          ${Object.keys(DIFF).map(k => `<button class="hd-pick-btn${k === this.st.diff ? ' is-on' : ''}" data-pick="${k}">
            <b>${DIFF[k].ico} ${DIFF[k].label}</b><i>${k === 'easy' ? '4곳 · 크게 다름' : k === 'normal' ? '5곳 · 색과 모양' : '7곳 · 작은 차이 + 100초'}</i></button>`).join('')}
        </div>
        <div class="oc-keys">· 다르다고 생각하는 곳을 콕!<br>· 맞히면 빨간 동그라미가 그려져요<br>· 힌트는 그림마다 ${d.hints}번까지</div>
        <div class="ovl-actions"><button class="btn btn-lav" id="sd-start">시작하기 →</button></div>
      </div>`;
      PG.$$('[data-pick]', ovl).forEach(b => b.addEventListener('click', () => {
        this.st.diff = b.dataset.pick;
        this.st.hints = DIFF[this.st.diff].hints;
        PG.store.set('cc.playground.spot.diff.v1', this.st.diff);
        this.paintDiff();
        this.showStart();
      }));
      PG.$('#sd-start', ovl).addEventListener('click', () => {
        this.st.playing = true;
        this.st.totalScore = 0;
        this.st.totalFound = 0;
        this.st.wrong = 0;
        PG.$('#sd-ovl').hidden = true;
        this.loadStage(0);
      });
      PG.$('#sd-dots').innerHTML = '';
      this.pair.innerHTML = `<div class="sd-panel" style="grid-column:1/-1;aspect-ratio:460/340;display:grid;place-items:center;color:#C8BCD6;font-weight:800;font-size:13px">시작하기를 누르면 그림이 나타나요</div>`;
      this.sceneDiffs = [];
      this.updateChips();
    },

    diffCount(idx) {
      const scene = PG.art.spotScenes[idx];
      const maxLv = this.diffCfg().maxLv;
      return scene.diffs.filter(d => (d.lv || 2) <= maxLv).length;
    },

    loadStage(idx, isRetry) {
      const st = this.st;
      const scene = PG.art.spotScenes[idx];
      if (!scene) { this.finish(); return; }
      const cfg = this.diffCfg();
      if (!isRetry) { st.hints = cfg.hints; st.wrong = 0; }
      st.stage = idx;
      st.found = [];
      st.startedAt = Date.now();
      st.elapsed = 0;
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

      this.sceneDiffs = scene.diffs.filter(d => (d.lv || 2) <= cfg.maxLv);
      const build = side => {
        const diffSvg = this.sceneDiffs.map(d => (side === 'l' ? d.left : d.right)).join('');
        return PG.art.svg(scene.w, scene.h,
          scene.base + diffSvg + '<g class="marks"></g>', scene.defs);
      };
      this.pair.innerHTML = `
        <div class="sd-panel" data-side="l">${build('l')}<span class="sd-tag">왼쪽 그림</span></div>
        <div class="sd-panel" data-side="r">${build('r')}<span class="sd-tag">오른쪽 그림</span></div>`;
      this.panels = PG.$$('.sd-panel', this.pair);
      this.panels.forEach(p => {
        p.addEventListener('click', e => self.onClick(p, e));
      });
      PG.$('#sd-dots').innerHTML = this.sceneDiffs.map(() => '<span class="sdl-dot"></span>').join('');
      PG.$('#sd-msg').textContent = '서로 다른 곳 ' + this.sceneDiffs.length + '곳을 찾아 클릭!';
      PG.$('#sd-score').parentElement.style.display = '';
      PG.$('#sd-hint-n').textContent = st.hints;
      this.updateChips();
    },

    onClick(panel, e) {
      const st = this.st;
      if (!st.playing) return;
      const cfg = this.diffCfg();
      const svg = panel.querySelector('svg');
      if (!svg) return;
      const pt = this.toSvg(svg, e);
      let hit = null;
      this.sceneDiffs.forEach((d, i) => {
        if (st.found.indexOf(i) >= 0) return;
        const dist = Math.hypot(pt.x - d.hot.x, pt.y - d.hot.y);
        if (dist <= d.hot.r * cfg.hitScale) hit = { d, i };
      });
      if (hit) {
        st.found.push(hit.i);
        st.totalFound++;
        this.mark(hit.d, cfg.hitScale);
        PG.sfx.correct();
        this.spark(panel, hit.d.hot, '+' + cfg.per);
        this.updateChips();
        const left = this.sceneDiffs.length - st.found.length;
        PG.$('#sd-msg').textContent = left ? '좋아요! ' + left + '곳 남았어요' : '모두 찾았어요! 🎉';
        if (!left) this.stageClear();
      } else {
        st.wrong++;
        PG.sfx.wrong();
        panel.classList.remove('is-wrong');
        void panel.offsetWidth;
        panel.classList.add('is-wrong');
        this.spark(panel, pt, '✗', true);
      }
    },

    toSvg(svg, e) {
      try {
        const pt = svg.createSVGPoint();
        pt.x = e.clientX; pt.y = e.clientY;
        const m = svg.getScreenCTM();
        if (!m) return { x: 0, y: 0 };
        const p = pt.matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
      } catch (err) { return { x: 0, y: 0 }; }
    },

    mark(d, scale) {
      this.panels.forEach(p => {
        const g = p.querySelector('g.marks');
        if (!g) return;
        const c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', d.hot.x);
        c.setAttribute('cy', d.hot.y);
        c.setAttribute('r', Math.max(13, d.hot.r * (scale || 1) * 0.82).toFixed(1));
        c.setAttribute('class', 'sd-mark-circle');
        const wrap = document.createElementNS(SVGNS, 'g');
        wrap.setAttribute('class', 'sd-mark');
        wrap.appendChild(c);
        g.appendChild(wrap);
      });
    },

    spark(panel, hot, text, bad) {
      const svg = panel.querySelector('svg');
      if (!svg) return;
      const vb = svg.viewBox.baseVal;
      const sp = document.createElement('span');
      sp.className = 'sd-spark';
      sp.textContent = text;
      sp.style.left = (hot.x / (vb.width || 460) * 100) + '%';
      sp.style.top = (hot.y / (vb.height || 340) * 100) + '%';
      if (bad) sp.style.color = '#E4694A';
      else sp.style.color = '#1E9F7C';
      sp.style.fontWeight = '900';
      panel.appendChild(sp);
      setTimeout(() => sp.remove(), 760);
    },

    hint() {
      const st = this.st;
      if (!st.playing) return;
      if (st.hints <= 0) { PG.toast('이 그림의 힌트를 다 썼어요'); return; }
      const rest = this.sceneDiffs.map((d, i) => ({ d, i })).filter(o => st.found.indexOf(o.i) < 0);
      if (!rest.length) return;
      st.hints--;
      PG.$('#sd-hint-n').textContent = st.hints;
      const target = rest[0].d;
      PG.sfx.pop();
      this.panels.forEach(p => {
        const g = p.querySelector('g.marks');
        if (!g) return;
        const c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', target.hot.x);
        c.setAttribute('cy', target.hot.y);
        c.setAttribute('r', Math.max(20, target.hot.r).toFixed(1));
        c.setAttribute('class', 'sd-hintring');
        g.appendChild(c);
        setTimeout(() => c.remove(), 2000);
      });
      PG.toast('💡 여기를 살펴보세요!');
    },

    updateChips() {
      const st = this.st;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      const n = this.sceneDiffs ? this.sceneDiffs.length : 5;
      set('sd-stage', (st.stage + 1) + '/' + MAX_STAGE);
      set('sd-left', Math.max(0, n - st.found.length));
      set('sd-score', st.totalScore.toLocaleString());
      set('sd-time', this.diffCfg().time ? PG.fmtTime(st.timeLeft * 1000) : PG.fmtTime(st.elapsed * 1000));
      const dots = document.getElementById('sd-dots');
      if (dots) {
        Array.from(dots.children).forEach((d, i) => d.classList.toggle('found', st.found.indexOf(i) >= 0));
      }
      const hb = document.getElementById('sd-hint');
      if (hb) hb.disabled = st.hints <= 0;
    },

    timeUp() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      clearInterval(this.iv);
      PG.sfx.wrong();
      const last = st.stage >= MAX_STAGE - 1;
      const ovl = PG.$('#sd-ovl');
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">⏰</span>
        <h3>시간 초과!</h3>
        <p>${this.sceneDiffs.length - st.found.length}곳을 남기고 시간이 끝났어요. 다음 그림은 더 빠르게!</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>지금까지 점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 곳</i></span>
        </div>
        <div class="ovl-actions">
          <button class="btn btn-lav" id="sd-next">${last ? '결과 보기' : '다음 그림 →'}</button>
        </div>
      </div>`;
      PG.$('#sd-next', ovl).addEventListener('click', () => {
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
        : Math.max(0, 120 - Math.floor(st.elapsed));
      const gain = st.found.length * cfg.per + 150 + timeBonus - st.wrong * 10 - (cfg.hints - st.hints) * 30;
      st.totalScore += Math.max(0, gain);
      this.updateChips();
      PG.sfx.win();
      const ovl = PG.$('#sd-ovl');
      ovl.hidden = false;
      const last = st.stage >= MAX_STAGE - 1;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">${last ? '🏁' : '🎉'}</span>
        <h3>${st.stage + 1}번째 그림 클리어!</h3>
        <p>${st.elapsed.toFixed(1)}초 만에 ${this.sceneDiffs.length}곳을 모두 찾았어요. +${Math.max(0, gain)}점</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>지금까지 점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 곳</i></span>
        </div>
        <div class="ovl-actions">
          <button class="btn btn-lav" id="sd-next">${last ? '결과 보기' : '다음 그림 →'}</button>
        </div>
      </div>`;
      PG.$('#sd-next', ovl).addEventListener('click', () => {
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
      const detail = cfg.label + ' · 3장면 · ' + st.totalFound + '곳 · 실수 ' + st.wrong;
      const prev = PG.rank.personalBest('spot');
      PG.rank.add({ game: 'spot', score: st.totalScore, detail });
      const best = PG.rank.personalBest('spot');
      PG.sfx.win();
      const ovl = PG.$('#sd-ovl');
      ovl.hidden = false;
      ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🏆</span>
        <h3>틀린 그림 찾기 완주!</h3>
        <p>${cfg.ico} ${cfg.label} 난이도에서 모두 ${st.totalFound}곳을 찾았어요. 눈썰미가 정말 좋아요!</p>
        <div class="oc-score">
          <span class="ocs"><b>${st.totalScore.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${st.totalFound}</b><i>찾은 곳</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${st.totalScore > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-lav" id="sd-again">다시 하기</button>
          <button class="btn" id="sd-hard">${cfg.key === 'hard' ? '🔥 한 번 더' : '🔥 더 어렵게'}</button>
          <button class="btn" id="sd-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#sd-again', ovl).addEventListener('click', () => {
        this.st.totalScore = 0; this.st.totalFound = 0; this.st.wrong = 0;
        this.st.playing = true;
        ovl.hidden = true;
        this.loadStage(0);
      });
      PG.$('#sd-hard', ovl).addEventListener('click', () => {
        this.st.diff = 'hard';
        this.st.hints = DIFF.hard.hints;
        PG.store.set('cc.playground.spot.diff.v1', 'hard');
        this.paintDiff();
        this.st.totalScore = 0; this.st.totalFound = 0; this.st.wrong = 0;
        this.st.playing = true;
        ovl.hidden = true;
        this.loadStage(0);
      });
      PG.$('#sd-home', ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
