/* ══════════════════════════════════════════════════════════════
   playground/game-escape.js — 👻 학교 괴담 방탈출 (컴퓨터실 탈출)
   · 불 꺼진 컴퓨터실을 클릭해 단서 4개를 찾고, 4자리 비밀번호로 문을 열어요
   · 잔인한 요소 없이 오싹+귀여운 분위기 · 힌트 · 다시 하기
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const CODE = '7429';
  const CLUES = {
    monitor: { ico: '🖥️', name: '모니터', digit: '7', text: '전원이 꺼진 모니터에 숫자 <b>7</b>이 깜빡였어요. "일곱 번째…" 라고 쓰여 있어요.' },
    board: { ico: '🧑‍🏫', name: '칠판', digit: '4', text: '칠판에 분필로 <b>4</b>가 크게 적혀 있어요. 지우려 해도 지워지지 않아요.' },
    clock: { ico: '🕰️', name: '시계', digit: '2', text: '시계가 <b>2시</b>에 멈춰 있어요. 초침만 조용히 떨리고 있어요.' },
    locker: { ico: '🗄️', name: '사물함', digit: '9', text: '사물함 문 안쪽에 <b>9</b> 스티커가 붙어 있어요. 누가 남긴 걸까요?' }
  };
  const ORDER = ['monitor', 'board', 'clock', 'locker'];

  const G = PG.games.escape = {
    id: 'escape',
    st: null,

    mount(root) {
      const best = PG.rank.personalBest('escape');
      this.st = {
        found: {}, entered: '', tries: 0, hints: 0, done: false,
        startedAt: Date.now(), best
      };

      root.innerHTML = PG.gameHead('escape', `
        <span class="chip is-hot">🔎 단서 <b id="esc-count">0/4</b></span>
        <span class="chip is-sky">🔒 비밀번호 <b id="esc-try">0번</b></span>
        <span class="chip is-mint">🏆 <b id="esc-best">${best}</b></span>
      `) + `
      <div class="esc-wrap">
        <div class="esc-scene" id="esc-scene">
          <div class="esc-window"><span class="esc-moon">🌕</span><span class="esc-bat">🦇</span></div>
          <div class="esc-board" data-obj="board" role="button" tabindex="0" aria-label="칠판 살펴보기">
            <span class="esc-chalk">4</span><span class="esc-tag">칠판</span>
          </div>
          <div class="esc-clock" data-obj="clock" role="button" tabindex="0" aria-label="시계 살펴보기">
            <span class="esc-clock-face">2:00</span><span class="esc-tag">시계</span>
          </div>
          <div class="esc-locker" data-obj="locker" role="button" tabindex="0" aria-label="사물함 살펴보기">
            <span class="esc-locker-door">🗄️</span><span class="esc-tag">사물함</span>
          </div>
          <div class="esc-desk">
            <button class="esc-monitor" data-obj="monitor" aria-label="모니터 살펴보기">
              <span class="esc-screen">7</span>
            </button>
            <span class="esc-desk-top"></span>
          </div>
          <div class="esc-door ${'is-locked'}" id="esc-door">
            <span class="esc-door-sign">🚪 컴퓨터실 문</span>
            <span class="esc-door-lock" id="esc-lock">🔒</span>
          </div>
          <div class="esc-ghost" id="esc-ghost" aria-hidden="true">
            <span class="eg-body">👻</span><span class="eg-say" id="esc-say">부우우~</span>
          </div>
        </div>

        <aside class="esc-side">
          <div class="esc-note" id="esc-note">
            <b>👻 학교 괴담: 컴퓨터실 탈출</b>
            <p>불이 꺼진 컴퓨터실에 갇혔어요. <b>물건을 눌러 단서 4개</b>를 찾고, 4자리 비밀번호로 문을 열어요.</p>
          </div>
          <div class="esc-clues" id="esc-clues"></div>
          <div class="esc-pad">
            <div class="esc-display" id="esc-display"><span></span><span></span><span></span><span></span></div>
            <div class="esc-keys" id="esc-keys">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
              <button data-k="back" class="k-fn">←</button>
              <button data-k="0">0</button>
              <button data-k="open" class="k-open">열기</button>
            </div>
          </div>
          <div class="esc-tools">
            <button class="btn btn-sm btn-sky" id="esc-hint">💡 힌트</button>
            <button class="btn btn-sm btn-gray" id="esc-reset">↺ 처음부터</button>
          </div>
        </aside>
        <div class="ovl esc-ovl" id="esc-ovl" hidden></div>
      </div>`;

      PG.bindBack(root);
      this.el = {
        count: PG.$('#esc-count', root), try: PG.$('#esc-try', root),
        best: PG.$('#esc-best', root), note: PG.$('#esc-note', root),
        clues: PG.$('#esc-clues', root), display: PG.$('#esc-display', root),
        ghost: PG.$('#esc-ghost', root), say: PG.$('#esc-say', root),
        lock: PG.$('#esc-lock', root), door: PG.$('#esc-door', root),
        ovl: PG.$('#esc-ovl', root)
      };

      root.querySelectorAll('[data-obj]').forEach(el => {
        const go = () => this.inspect(el.dataset.obj);
        el.addEventListener('click', go);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      PG.$$('#esc-keys [data-k]', root).forEach(b => {
        b.addEventListener('click', () => this.key(b.dataset.k));
      });
      PG.$('#esc-hint', root).addEventListener('click', () => this.hint());
      PG.$('#esc-reset', root).addEventListener('click', () => this.reset());
      this.render();
      this.say('부우우~ 무서워?', 1400);
    },

    unmount() {
      if (this._sayT) { clearTimeout(this._sayT); this._sayT = null; }
    },

    say(text, ms) {
      if (!this.el) return;
      this.el.ghost.classList.add('is-on');
      this.el.say.textContent = text;
      clearTimeout(this._sayT);
      this._sayT = setTimeout(() => {
        this.el.ghost.classList.remove('is-on');
      }, ms || 1600);
    },

    inspect(id) {
      const st = this.st;
      const c = CLUES[id];
      if (!c || st.done) return;
      const first = !st.found[id];
      st.found[id] = true;
      PG.sfx.pop();
      if (first) PG.sfx.correct();
      this.el.note.innerHTML = `<b>${c.ico} ${c.name}</b><p>${c.text}</p>`;
      this.el.clues.querySelector('[data-clue="' + id + '"]').classList.add('is-found');
      this.render();
      if (first) {
        const n = Object.keys(st.found).length;
        this.say(n === 4 ? '네 개 다 찾았어! 이제 문을 열어 봐~' : '히히, 하나 찾았네~', 1800);
      }
    },

    key(k) {
      const st = this.st;
      if (st.done) return;
      if (k === 'back') {
        st.entered = st.entered.slice(0, -1);
        PG.sfx.click();
      } else if (k === 'open') {
        this.tryOpen();
        return;
      } else {
        if (st.entered.length >= 4) return;
        st.entered += k;
        PG.sfx.tone(520 + Number(k) * 40, 0.05, { vol: 0.05, type: 'triangle' });
      }
      this.render();
    },

    tryOpen() {
      const st = this.st;
      if (st.done) return;
      if (st.entered.length < 4) {
        this.say('네 자리를 다 채워야 열려!', 1500);
        PG.sfx.wrong();
        return;
      }
      st.tries++;
      if (st.entered === CODE) {
        this.escape();
        return;
      }
      PG.sfx.wrong();
      this.el.display.classList.add('is-bad');
      setTimeout(() => { if (this.el) this.el.display.classList.remove('is-bad'); }, 500);
      this.say(PG.pick(['히히, 땡~', '그게 아니야~', '한 번 더 생각해 봐!']), 1600);
      st.entered = '';
      this.render();
    },

    hint() {
      const st = this.st;
      if (st.done) return;
      const next = ORDER.find(id => !st.found[id]);
      if (!next) {
        this.el.note.innerHTML = '<b>💡 힌트</b><p>단서 4개를 모두 찾았어요! 숫자를 순서대로 넣고 <b>[열기]</b>를 눌러 보세요. (모니터 → 칠판 → 시계 → 사물함)</p>';
        PG.sfx.click();
        this.say('네 자리 숫자를 잘 모아 봐~', 1600);
        return;
      }
      st.hints++;
      const c = CLUES[next];
      this.el.note.innerHTML = `<b>💡 힌트</b><p><b>${c.name}</b>을(를) 눌러 보세요. 거기서 단서를 찾을 수 있어요.</p>`;
      const el = document.querySelector('[data-obj="' + next + '"]');
      if (el) {
        el.classList.add('is-hot');
        setTimeout(() => { if (el) el.classList.remove('is-hot'); }, 1800);
      }
      PG.sfx.click();
    },

    reset() {
      this.st = {
        found: {}, entered: '', tries: 0, hints: 0, done: false,
        startedAt: Date.now(), best: PG.rank.personalBest('escape')
      };
      if (this.el) {
        this.el.note.innerHTML = '<b>👻 학교 괴담: 컴퓨터실 탈출</b><p>불이 꺼진 컴퓨터실에 갇혔어요. <b>물건을 눌러 단서 4개</b>를 찾고, 4자리 비밀번호로 문을 열어요.</p>';
        this.el.ghost.classList.remove('is-on');
        this.el.door.classList.remove('is-open');
        this.el.lock.textContent = '🔒';
        this.el.ovl.hidden = true;
        this.el.ovl.innerHTML = '';
      }
      [...document.querySelectorAll('[data-clue]')].forEach(el => el.classList.remove('is-found'));
      PG.sfx.click();
      this.render();
    },

    render() {
      const st = this.st;
      const n = Object.keys(st.found).length;
      if (this.el.count) this.el.count.textContent = n + '/4';
      if (this.el.try) this.el.try.textContent = st.tries + '번';
      if (this.el.best) this.el.best.textContent = PG.rank.personalBest('escape');
      if (this.el.clues) {
        this.el.clues.innerHTML = ORDER.map(id => {
          const c = CLUES[id];
          const on = !!st.found[id];
          return `<span class="esc-clue ${on ? 'is-found' : ''}" data-clue="${id}">
            <i>${on ? c.digit : '?'}</i><b>${c.name}</b></span>`;
        }).join('');
      }
      if (this.el.display) {
        const chars = st.entered.split('');
        Array.from(this.el.display.children).forEach((sp, i) => {
          sp.textContent = chars[i] || '';
          sp.classList.toggle('is-on', !!chars[i]);
        });
      }
    },

    escape() {
      const st = this.st;
      st.done = true;
      const secs = Math.max(1, Math.round((Date.now() - st.startedAt) / 1000));
      const wrong = Math.max(0, st.tries - 1);
      const score = Math.max(200, 1000 - wrong * 60 - st.hints * 40);
      const prev = PG.rank.personalBest('escape');
      PG.rank.add({ game: 'escape', score, detail: '단서 4개 · ' + secs + '초 · 시도 ' + st.tries + '번' });
      const best = PG.rank.personalBest('escape');
      PG.sfx.win();
      this.say('탈출 성공! 다음에 또 만나~', 2600);
      this.el.door.classList.add('is-open');
      this.el.door.classList.remove('is-locked');
      this.el.lock.textContent = '🔓';
      this.render();
      this.el.ovl.hidden = false;
      this.el.ovl.innerHTML = `<div class="ovl-card esc-win">
        <span class="oc-emoji">🚪✨</span>
        <h3>탈출 성공!</h3>
        <p>컴퓨터실 문이 열렸어요. 꼬마 유령이 손을 흔들어요.</p>
        <div class="oc-score">
          <span class="ocs"><b>${score}</b><i>점수</i></span>
          <span class="ocs"><b>${st.tries}</b><i>시도</i></span>
          <span class="ocs"><b>${secs}초</b><i>시간</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="esc-again">한 판 더</button>
          <button class="btn" id="esc-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#esc-again', this.el.ovl).addEventListener('click', () => this.reset());
      PG.$('#esc-home', this.el.ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
