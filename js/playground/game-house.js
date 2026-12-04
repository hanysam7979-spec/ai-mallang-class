/* ══════════════════════════════════════════════════════════════
   playground/game-house.js — 🎃 귀여운 귀신의 집 퀴즈 탈출
   · 꼬마 유령 · 호박 · 관장 유령이 내는 오싹·재미 퀴즈를 맞히며 방 3개를 통과
   · 틀려도 다시 풀 수 있어요 (한 번에 맞히면 보너스)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const ROOMS = [
    {
      name: '꼬마 유령의 방', emoji: '👻', color: '#E8E2FF',
      say: '부우우~ 나는 꼬마 유령 삐롱이야. 내 질문에 답하면 지나갈 수 있어!',
      qs: [
        {
          q: '꼬마 유령 삐롱이 인사할 때 하는 말은 무엇일까요?',
          choices: ['부우우~', '야옹~', '멍멍!', '꿀꿀!'],
          a: 0, hint: '유령하면 떠오르는 소리예요.'
        },
        {
          q: '으스스한 밤하늘에 둥글게 떠 있는 것은?',
          choices: ['보름달', '전구', '피자', '모니터'],
          a: 0, hint: '밤에 가장 밝게 빛나는 것이에요.'
        }
      ]
    },
    {
      name: '호박 등불의 방', emoji: '🎃', color: '#FFE9C9',
      say: '안녕! 나는 호박 등불이야. 무서운 얼굴을 그려 두었지!',
      qs: [
        {
          q: '호박을 파서 만든 등불의 이름은 무엇일까요?',
          choices: ['잭오랜턴', '호박케이크', '수박등', '별랜턴'],
          a: 0, hint: '영어로 Jack-o\'-lantern 이라고 해요.'
        },
        {
          q: '귀신의 집 문이 "끼익-" 하고 열렸어요. 이 소리는?',
          choices: ['삐걱 소리', '찰칵 소리', '딸랑딸랑 소리', '뿅 소리'],
          a: 0, hint: '오래된 나무 문이 낼 법한 소리예요.'
        }
      ]
    },
    {
      name: '관장 유령의 방', emoji: '🕯️', color: '#D9F1FF',
      say: '후후… 마지막 방이란다. 여기까지 오다니 용감하구나!',
      qs: [
        {
          q: '유령이 지나간 자리에 남는 것은 무엇일까요?',
          choices: ['으스스한 바람', '반짝 사탕', '초콜릿', '숙제'],
          a: 0, hint: '목덜미가 서늘해지는 그것이에요.'
        },
        {
          q: '귀신의 집 마지막 문을 열면 어디로 나갈까요?',
          choices: ['집 밖 세상', '지하실', '옥상', '냉장고 속'],
          a: 0, hint: '탈출! 이제 밖으로 나가는 거예요.'
        }
      ]
    }
  ];

  const G = PG.games.house = {
    id: 'house',
    st: null,

    mount(root) {
      this.st = {
        playing: false, done: false,
        room: 0, qi: 0, idx: 0,
        correct: 0, firstTry: 0, tries: 0, hints: 0,
        startedAt: Date.now(), locked: false,
        best: PG.rank.personalBest('house')
      };

      root.innerHTML = PG.gameHead('house', `
        <span class="chip is-hot">🚪 방 <b id="hh-room">1/3</b></span>
        <span class="chip is-sky">❓ 문제 <b id="hh-q">1/6</b></span>
        <span class="chip is-mint">🏆 <b id="hh-best">${this.st.best}</b></span>
      `) + `
      <div class="hh-wrap">
        <div class="hh-stage" id="hh-stage">
          <div class="hh-ghost" id="hh-ghost">👻</div>
          <div class="hh-say" id="hh-say">부우우~</div>
          <div class="hh-progress" id="hh-progress"></div>
          <div class="ovl" id="hh-ovl"></div>
        </div>
        <div class="hh-card panel-white">
          <div class="hh-room-name" id="hh-room-name">꼬마 유령의 방</div>
          <h3 class="hh-q" id="hh-q-text">문제를 준비하고 있어요…</h3>
          <div class="hh-choices" id="hh-choices"></div>
          <div class="hh-foot">
            <button class="btn btn-sm btn-sky" id="hh-hint">💡 힌트</button>
            <span class="hh-note" id="hh-note">방 3개를 통과하면 탈출!</span>
          </div>
        </div>
      </div>`;

      PG.bindBack(root);
      this.el = {
        stage: PG.$('#hh-stage', root), ghost: PG.$('#hh-ghost', root),
        say: PG.$('#hh-say', root), prog: PG.$('#hh-progress', root),
        ovl: PG.$('#hh-ovl', root), roomName: PG.$('#hh-room-name', root),
        q: PG.$('#hh-q-text', root), choices: PG.$('#hh-choices', root),
        note: PG.$('#hh-note', root)
      };
      PG.$('#hh-hint', root).addEventListener('click', () => this.hint());
      this.paint();
      this.showStart();
    },

    unmount() {
      if (this._t) { clearTimeout(this._t); this._t = null; }
    },

    showStart() {
      this.st.playing = false;
      this.el.ovl.hidden = false;
      this.el.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🎃</span>
        <h3>귀여운 귀신의 집</h3>
        <p>꼬마 유령과 호박이 내는 <b>퀴즈 6개</b>를 맞히고 귀신의 집을 탈출해요!</p>
        <div class="oc-keys">· 방은 <b>3개</b>, 방마다 문제 <b>2개</b><br>· 틀려도 다시 풀 수 있어요<br>· 한 번에 맞히면 <b>보너스 점수</b></div>
        <div class="ovl-actions"><button class="btn btn-primary" id="hh-start">들어가기 →</button></div>
      </div>`;
      PG.$('#hh-start', this.el.ovl).addEventListener('click', () => this.start());
      this.el.choices.innerHTML = '';
      this.el.q.textContent = '시작하기를 눌러 주세요';
    },

    start() {
      const st = this.st;
      st.playing = true;
      st.done = false;
      st.room = 0; st.qi = 0; st.idx = 0;
      st.correct = 0; st.firstTry = 0; st.tries = 0; st.hints = 0;
      st.locked = false;
      st.startedAt = Date.now();
      this.el.ovl.hidden = true;
      PG.sfx.pop();
      this.enterRoom();
    },

    enterRoom() {
      const st = this.st;
      const room = ROOMS[st.room];
      if (!room) { this.finish(); return; }
      st.qi = 0;
      this.el.stage.style.background = `radial-gradient(circle at 50% 18%, ${room.color}, #221838 78%)`;
      this.el.ghost.textContent = room.emoji;
      this.el.ghost.classList.remove('hop');
      void this.el.ghost.offsetWidth;
      this.el.ghost.classList.add('hop');
      this.el.roomName.textContent = room.name;
      this.say(room.say);
      this.el.ovl.hidden = false;
      this.el.ovl.innerHTML = `<div class="ovl-card hh-enter">
        <span class="oc-emoji">${room.emoji}</span>
        <h3>${PG.esc(room.name)}</h3>
        <p>${PG.esc(room.say)}</p>
        <div class="ovl-actions"><button class="btn btn-primary" id="hh-go">문제 풀기 →</button></div>
      </div>`;
      PG.$('#hh-go', this.el.ovl).addEventListener('click', () => {
        PG.sfx.click();
        this.el.ovl.hidden = true;
        this.showQ();
      });
      this.paint();
    },

    showQ() {
      const st = this.st;
      const room = ROOMS[st.room];
      if (!room || !room.qs[st.qi]) { this.nextRoom(); return; }
      const q = room.qs[st.qi];
      st.locked = false;
      st.qTries = 0;
      st.qHinted = false;
      this.el.q.innerHTML = PG.esc(q.q);
      this.el.choices.innerHTML = q.choices.map((c, i) =>
        `<button class="hh-choice" data-i="${i}">${PG.esc(c)}</button>`).join('');
      PG.$$('.hh-choice', this.el.choices).forEach(b => {
        b.addEventListener('click', () => this.answer(parseInt(b.dataset.i, 10), b));
      });
      this.el.note.textContent = '정답이라고 생각하는 것을 눌러요!';
      this.paint();
      this.say(PG.pick(['부우~ 골라 봐!', '두근두근…', '이건 맞힐 수 있지?', '히히, 어려워?']));
    },

    answer(i, btn) {
      const st = this.st;
      if (!st.playing || st.locked) return;
      const room = ROOMS[st.room];
      const q = room.qs[st.qi];
      st.tries++;
      if (i === q.a) {
        st.locked = true;
        st.correct++;
        if (st.qTries === 0) st.firstTry++;
        btn.classList.add('is-ok');
        PG.sfx.correct();
        this.el.ghost.classList.add('hop');
        this.say(st.qTries === 0 ? '딩동댕! 정답이야~' : '맞았어! 다음엔 한 번에!');
        this.el.note.textContent = '정답! 다음 문제로 넘어가요…';
        this.paint();
        this._t = setTimeout(() => {
          if (!st.playing) return;
          st.qi++;
          if (st.qi >= room.qs.length) this.nextRoom();
          else this.showQ();
        }, 900);
      } else {
        st.qTries++;
        btn.classList.add('is-no');
        btn.disabled = true;
        PG.sfx.wrong();
        this.el.stage.classList.add('shake');
        setTimeout(() => { if (this.el) this.el.stage.classList.remove('shake'); }, 420);
        this.say(PG.pick(['으스스~ 틀렸어!', '히히, 다시 골라 봐!', '아깝다! 한 번 더!']));
        this.el.note.textContent = '아쉬워요! 다른 답을 골라 보세요.';
      }
    },

    hint() {
      const st = this.st;
      if (!st.playing || st.locked) return;
      const room = ROOMS[st.room];
      const q = room.qs[st.qi];
      if (!q) return;
      if (st.qHinted) { this.el.note.textContent = '힌트는 문제마다 한 번이에요.'; return; }
      st.qHinted = true;
      st.hints++;
      /* 틀린 보기 하나를 지워 줍니다 */
      const wrongs = Array.from(this.el.choices.querySelectorAll('.hh-choice'))
        .filter(b => parseInt(b.dataset.i, 10) !== q.a && !b.disabled);
      if (wrongs.length > 1) {
        const kill = wrongs[Math.floor(Math.random() * wrongs.length)];
        kill.disabled = true;
        kill.classList.add('is-out');
      }
      this.el.note.textContent = '💡 ' + q.hint;
      PG.sfx.click();
    },

    nextRoom() {
      const st = this.st;
      st.room++;
      this.paint();
      if (st.room >= ROOMS.length) { this.finish(); return; }
      this.el.ovl.hidden = false;
      this.el.ovl.innerHTML = `<div class="ovl-card hh-enter">
        <span class="oc-emoji">✨</span>
        <h3>방 하나 통과!</h3>
        <p>다음 방 문이 스르르 열렸어요. 무섭지? 히히.</p>
        <div class="ovl-actions"><button class="btn btn-primary" id="hh-next">다음 방으로 →</button></div>
      </div>`;
      PG.$('#hh-next', this.el.ovl).addEventListener('click', () => {
        PG.sfx.click();
        this.el.ovl.hidden = true;
        this.enterRoom();
      });
    },

    paint() {
      const st = this.st;
      if (!st) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('hh-room', Math.min(3, st.room + 1) + '/3');
      set('hh-q', Math.min(6, st.idx + 1) + '/6');
      set('hh-best', PG.rank.personalBest('house'));
      if (this.el && this.el.prog) {
        const total = 6;
        let done = 0;
        for (let r = 0; r < ROOMS.length; r++) {
          if (r < st.room) done += ROOMS[r].qs.length;
          else if (r === st.room) done += st.qi;
        }
        this.el.prog.innerHTML = Array.from({ length: total }).map((_, i) =>
          `<span class="hh-dot ${i < done ? 'is-done' : ''} ${i === done && st.playing ? 'is-now' : ''}"></span>`).join('');
        st.idx = done;
      }
    },

    say(text) {
      if (!this.el) return;
      this.el.say.textContent = text;
      this.el.say.classList.remove('is-pop');
      void this.el.say.offsetWidth;
      this.el.say.classList.add('is-pop');
    },

    finish() {
      const st = this.st;
      if (st.done) return;
      st.done = true;
      st.playing = false;
      const secs = Math.max(1, Math.round((Date.now() - st.startedAt) / 1000));
      const score = st.correct * 100 + st.firstTry * 50 + Math.max(0, 240 - secs) * 2;
      const prev = PG.rank.personalBest('house');
      PG.rank.add({
        game: 'house', score,
        detail: '6문제 · 한 번에 ' + st.firstTry + '개 · ' + secs + '초'
      });
      PG.sfx.win();
      this.paint();
      const best = PG.rank.personalBest('house');
      this.el.ovl.hidden = false;
      this.el.ovl.innerHTML = `<div class="ovl-card">
        <span class="oc-emoji">🎉👻</span>
        <h3>귀신의 집 탈출 성공!</h3>
        <p>꼬마 유령과 호박이 손을 흔들며 배웅해요. "또 놀러 와~"</p>
        <div class="oc-score">
          <span class="ocs"><b>${score}</b><i>점수</i></span>
          <span class="ocs"><b>${st.firstTry}/6</b><i>한 번에 정답</i></span>
          <span class="ocs"><b>${secs}초</b><i>시간</i></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="hh-again">한 판 더</button>
          <button class="btn" id="hh-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#hh-again', this.el.ovl).addEventListener('click', () => this.start());
      PG.$('#hh-home', this.el.ovl).addEventListener('click', () => PG.go('hub'));
    }
  };
})();
