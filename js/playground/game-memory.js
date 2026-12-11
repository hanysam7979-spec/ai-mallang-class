/* ══════════════════════════════════════════════════════════════
   playground/game-memory.js — 🃏 메모리즈 게임 (카드 짝 맞추기)
   · 쉬움 3×4=12장(6쌍) / 보통 4×4=16장(8쌍) / 어려움 4×6=24장(12쌍)
   · 귀여운 이모지 카드 뒤집기 애니메이션 · 걸린 시간 · 시도 횟수
   · 다 맞히면 별 1~3개와 함께 클리어 축하 화면
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const DIFF = {
    easy: {
      key: 'easy', label: '쉬움', ico: '🌱', cols: 4, rows: 3, pairs: 6, base: 300,
      note: '12장 · 6쌍 · 처음에 1.6초 동안 카드를 살짝 보여 줘요'
    },
    normal: {
      key: 'normal', label: '보통', ico: '🌤', cols: 4, rows: 4, pairs: 8, base: 450,
      note: '16장 · 8쌍 · 이모지가 조금 더 많아요'
    },
    hard: {
      key: 'hard', label: '어려움', ico: '🔥', cols: 6, rows: 4, pairs: 12, base: 650,
      note: '24장 · 12쌍 · 6줄로 넓게 펼쳐져요'
    }
  };
  const NEXT_DIFF = { easy: 'normal', normal: 'hard', hard: null };

  const SYMBOLS = [
    '🐶', '🐱', '🐰', '🐼', '🦊', '🐸', '🐥', '🦄',
    '🐙', '🦋', '🍎', '🍓', '🍩', '⭐', '🌈', '🎈',
    '🚀', '🐳', '🍄', '🐢', '🌸', '🍦', '🎃', '🧸'
  ];

  const G = PG.games.memory = {
    id: 'memory',
    st: null,
    iv: 0,
    hideT: 0,
    lockT: 0,

    mount(root) {
      const saved = PG.store.get('cc.playground.memory.diff.v1', 'normal');
      const diff = DIFF[saved] ? saved : 'normal';
      this.st = {
        diff, playing: false, done: false, lock: false, preview: false,
        deck: [], first: -1, matched: 0, attempts: 0, wrong: 0,
        startedAt: 0, elapsed: 0, best: PG.rank.personalBest('memory'),
        lastScore: 0
      };

      root.innerHTML = PG.gameHead('memory', `
        <span class="tp-lang mp-diff" id="mp-diffs" role="group" aria-label="난이도 고르기">
          <button type="button" data-diff="easy">🌱 쉬움</button>
          <button type="button" data-diff="normal">🌤 보통</button>
          <button type="button" data-diff="hard">🔥 어려움</button>
        </span>
        <span class="chip is-sky">⏱ <b id="mp-time">0:00</b></span>
        <span class="chip is-hot">🎯 시도 <b id="mp-tries">0</b></span>
        <span class="chip is-mint">⭐ 짝 <b id="mp-pairs">0/6</b></span>
        <span class="chip">🏆 <b id="mp-best">${this.st.best}</b></span>
      `) + `
      <div class="mp-wrap">
        <div class="mp-stage stage-box" id="mp-stage">
          <div class="mp-board" id="mp-board"></div>
          <div class="ovl" id="mp-ovl"></div>
        </div>
        <p class="mp-tip">카드를 두 장씩 눌러 <b>같은 그림</b>을 찾아요. 다 맞히면 걸린 시간과 시도 횟수가 기록돼요!</p>
      </div>`;

      PG.bindBack(root);
      this.board = PG.$('#mp-board', root);
      this.ovl = PG.$('#mp-ovl', root);
      this.stage = PG.$('#mp-stage', root);

      const diffBox = PG.$('#mp-diffs', root);
      this.paintDiff();
      if (diffBox) diffBox.addEventListener('click', e => {
        const b = e.target.closest('[data-diff]');
        if (!b) return;
        this.setDiff(b.dataset.diff);
      });

      if (this.board) this.board.addEventListener('click', e => {
        const card = e.target.closest('.mp-card');
        if (card) this.flip(parseInt(card.dataset.i, 10));
      });

      /* 화면이 커지면 카드도 판 전체에 맞춰 큼직하게 */
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(() => this.fit());
        this.ro.observe(this.stage);
      }

      this.showStart();
      this.fit();
    },

    /* 카드 한 장의 크기를 스테이지에 맞춰 계산 (정사각형 유지) */
    fit() {
      if (!this.board || !this.stage || !this.st) return;
      const cfg = this.cfg();
      const cs = getComputedStyle(this.stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const r = this.stage.getBoundingClientRect();
      const availW = Math.max(140, r.width - padX);
      const availH = Math.max(140, r.height - padY);
      const gap = Math.round(PG.clamp(Math.min(availW, availH) * 0.016, 6, 16));
      const card = Math.max(48, Math.floor(Math.min(
        (availW - gap * (cfg.cols - 1)) / cfg.cols,
        (availH - gap * (cfg.rows - 1)) / cfg.rows
      )));
      this.board.style.setProperty('--card', card + 'px');
      this.board.style.setProperty('--gap', gap + 'px');
    },

    unmount() {
      clearInterval(this.iv);
      clearTimeout(this.hideT);
      clearTimeout(this.lockT);
      this.iv = 0;
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      if (this.st) this.st.playing = false;
    },

    cfg() { return DIFF[this.st.diff] || DIFF.normal; },

    setDiff(diff) {
      if (!DIFF[diff] || !this.st) return;
      if (this.st.diff === diff) return;
      this.st.diff = diff;
      PG.store.set('cc.playground.memory.diff.v1', diff);
      this.paintDiff();
      PG.sfx.click();
      PG.toast(DIFF[diff].ico + ' ' + DIFF[diff].label + ' 난이도로 바꿨어요!');
      this.showStart();
    },

    paintDiff() {
      const box = PG.$('#mp-diffs');
      if (!box) return;
      PG.$$('[data-diff]', box).forEach(b => b.classList.toggle('is-on', b.dataset.diff === this.st.diff));
    },

    /* ── 카드판 그리기 ──────────────────────────────────── */
    buildDeck() {
      const cfg = this.cfg();
      const picked = PG.shuffle(SYMBOLS).slice(0, cfg.pairs);
      this.st.deck = PG.shuffle(picked.concat(picked)).map((sym, i) => ({
        i, sym, up: false, done: false
      }));
    },

    paintBoard() {
      const cfg = this.cfg();
      const deck = this.st.deck;
      this.board.style.setProperty('--cols', cfg.cols);
      this.board.className = 'mp-board mp-board-' + cfg.key;
      this.board.innerHTML = deck.map((c, i) => `
        <button class="mp-card${c.up ? ' is-up' : ''}${c.done ? ' is-done' : ''}" data-i="${i}" type="button" aria-label="카드 ${i + 1}">
          <span class="mp-inner">
            <span class="mp-face mp-back"><i>?</i></span>
            <span class="mp-face mp-front">${c.sym}</span>
          </span>
        </button>`).join('');
      this.paintChips();
      this.fit();
    },

    paintChips() {
      const st = this.st, cfg = this.cfg();
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('mp-time', PG.fmtTime(st.elapsed));
      set('mp-tries', st.attempts);
      set('mp-pairs', st.matched + '/' + cfg.pairs);
      set('mp-best', PG.rank.personalBest('memory'));
    },

    updateCard(i) {
      const c = this.st.deck[i];
      const el = this.board && this.board.children[i];
      if (!el || !c) return;
      el.classList.toggle('is-up', c.up && !c.done);
      el.classList.toggle('is-done', c.done);
    },

    showStart() {
      const st = this.st;
      const cfg = this.cfg();
      st.playing = false;
      st.done = false;
      st.lock = false;
      st.matched = 0;
      st.attempts = 0;
      st.wrong = 0;
      st.first = -1;
      st.elapsed = 0;
      clearInterval(this.iv);
      this.buildDeck();
      /* 시작 화면에서는 카드를 모두 뒷면으로 깔아 둡니다 */
      this.st.deck.forEach(c => { c.up = false; c.done = false; });
      this.paintBoard();
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🃏</span>
        <h3>메모리즈 게임</h3>
        <p>같은 그림 카드 <b>두 장</b>을 찾아 짝을 맞춰요. 다 맞히면 걸린 시간이 기록돼요!</p>
        <div class="hd-pick mp-pick" id="mp-pick" role="group" aria-label="난이도 고르기">
          ${['easy', 'normal', 'hard'].map(k => {
            const d = DIFF[k];
            return `<button class="hd-pick-btn${k === st.diff ? ' is-on' : ''}" data-diff="${k}" type="button">
              <b>${d.ico} ${d.label}</b><i>${d.cols}×${d.rows} · ${d.pairs}쌍</i></button>`;
          }).join('')}
        </div>
        <div class="oc-keys">· 카드 두 장을 차례로 클릭!<br>· 짝이 맞으면 <b>초록색</b>으로 남아요<br>· 시간이 짧고 시도가 적을수록 높은 점수!<br>· 👀 시작하면 잠깐 카드를 보여 줘요</div>
        <p class="mp-note" id="mp-note">${cfg.note}</p>
        <div class="ovl-actions"><button class="btn btn-primary" id="mp-start">${cfg.ico} ${cfg.label} 시작! →</button></div>
      </div>`;
      PG.$('#mp-start', this.ovl).addEventListener('click', () => this.start());
      PG.$$('[data-diff]', PG.$('#mp-pick', this.ovl)).forEach(b => b.addEventListener('click', () => {
        this.setDiff(b.dataset.diff);
      }));
    },

    start() {
      const st = this.st;
      const cfg = this.cfg();
      clearInterval(this.iv);
      clearTimeout(this.hideT);
      clearTimeout(this.lockT);
      this.buildDeck();
      st.playing = true;
      st.done = false;
      st.lock = true;
      st.preview = true;
      st.matched = 0;
      st.attempts = 0;
      st.wrong = 0;
      st.first = -1;
      st.elapsed = 0;
      st.startedAt = performance.now();
      st.lastScore = 0;
      this.paintBoard();
      this.ovl.hidden = true;
      PG.sfx.pop();

      /* 살짝 미리보기 — 잠깐 카드를 보여 주고 다시 뒤집어요 */
      st.deck.forEach(c => { c.up = true; });
      this.board.classList.add('is-preview');
      this.st.deck.forEach((c, i) => this.updateCard(i));
      this.hideT = setTimeout(() => {
        st.deck.forEach(c => { c.up = false; });
        this.board.classList.remove('is-preview');
        this.st.deck.forEach((c, i) => this.updateCard(i));
        st.preview = false;
        st.lock = false;
        const self = this;
        clearInterval(this.iv);
        this.iv = setInterval(() => {
          if (!st.playing) return;
          st.elapsed = performance.now() - st.startedAt;
          self.paintChips();
        }, 250);
      }, 1600);
    },

    flip(i) {
      const st = this.st;
      if (!st.playing || st.lock || st.preview) return;
      const c = st.deck[i];
      if (!c || c.up || c.done) return;

      c.up = true;
      this.updateCard(i);
      PG.sfx.click();

      if (st.first < 0) {
        st.first = i;
        return;
      }
      const a = st.first;
      const b = i;
      st.first = -1;
      st.attempts++;
      this.paintChips();

      if (st.deck[a].sym === st.deck[b].sym) {
        st.deck[a].done = true;
        st.deck[b].done = true;
        st.deck[a].up = false;
        st.deck[b].up = false;
        st.matched++;
        this.updateCard(a);
        this.updateCard(b);
        this.paintChips();
        PG.sfx.correct();
        if (st.matched >= this.cfg().pairs) this.win();
        return;
      }

      /* 짝이 아니면 잠깐 보여 주고 다시 뒤집기 */
      st.wrong++;
      st.lock = true;
      PG.sfx.wrong();
      [a, b].forEach(k => {
        const el = this.board && this.board.children[k];
        if (el) el.classList.add('is-wrong');
      });
      this.lockT = setTimeout(() => {
        [a, b].forEach(k => {
          st.deck[k].up = false;
          this.updateCard(k);
          const el = this.board && this.board.children[k];
          if (el) el.classList.remove('is-wrong');
        });
        st.lock = false;
      }, 700);
    },

    stars() {
      const st = this.st;
      const pairs = this.cfg().pairs;
      const per = st.attempts / pairs;
      if (per <= 1.4) return 3;
      if (per <= 2.1) return 2;
      return 1;
    },

    score() {
      const st = this.st;
      const cfg = this.cfg();
      const secs = Math.round(st.elapsed / 1000);
      const wrongTries = Math.max(0, st.attempts - cfg.pairs);
      return Math.max(10, cfg.base - secs - wrongTries * 8);
    },

    win() {
      const st = this.st;
      if (!st.playing) return;
      st.playing = false;
      st.done = true;
      st.lock = true;
      clearInterval(this.iv);
      st.elapsed = performance.now() - st.startedAt;
      const secs = st.elapsed / 1000;
      const score = this.score();
      const prev = PG.rank.personalBest('memory');
      const cfg = this.cfg();
      PG.rank.add({
        game: 'memory', score,
        detail: cfg.label + ' · ' + (cfg.cols * cfg.rows) + '장 · ' + secs.toFixed(1) + '초'
      });
      this.paintChips();
      PG.sfx.win();
      const stars = this.stars();
      const best = PG.rank.personalBest('memory');
      const next = NEXT_DIFF[st.diff];
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card mp-win">
        <span class="oc-emoji">🎉</span>
        <div class="mp-stars" aria-label="별 ${stars}개">${[1, 2, 3].map(n => `<i class="${n <= stars ? 'is-on' : ''}">★</i>`).join('')}</div>
        <h3>${cfg.pairs}쌍 모두 맞혔어요!</h3>
        <p>${cfg.ico} ${cfg.label} 난이도를 <b>${secs.toFixed(1)}초</b> 만에 끝냈어요. 시도는 <b>${st.attempts}번</b>!</p>
        <div class="oc-score">
          <span class="ocs"><b>${secs.toFixed(1)}초</b><i>걸린 시간</i></span>
          <span class="ocs"><b>${st.attempts}번</b><i>시도</i></span>
          <span class="ocs"><b>${score}</b><i>점수</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          ${next ? `<button class="btn btn-primary" id="mp-next">다음 난이도(${DIFF[next].label}) 도전! →</button>` : ''}
          <button class="btn ${next ? '' : 'btn-primary'}" id="mp-again">한 판 더</button>
          <button class="btn" id="mp-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#mp-again', this.ovl).addEventListener('click', () => this.start());
      const nx = PG.$('#mp-next', this.ovl);
      if (nx) nx.addEventListener('click', () => {
        this.st.diff = next;
        PG.store.set('cc.playground.memory.diff.v1', next);
        this.paintDiff();
        this.start();
      });
      PG.$('#mp-home', this.ovl).addEventListener('click', () => PG.go('hub'));
    },

    /* 테스트용 */
    state() {
      const st = this.st || {};
      const cfg = DIFF[st.diff] || DIFF.normal;
      return {
        diff: st.diff, cols: cfg.cols, rows: cfg.rows, cards: cfg.cols * cfg.rows,
        playing: !!st.playing, done: !!st.done, preview: !!st.preview, lock: !!st.lock,
        matched: st.matched || 0, attempts: st.attempts || 0,
        symbols: (st.deck || []).map(c => c.sym),
        ups: (st.deck || []).map(c => !!c.up), dones: (st.deck || []).map(c => !!c.done)
      };
    }
  };
})();
