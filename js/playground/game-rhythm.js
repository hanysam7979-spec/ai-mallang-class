/* ══════════════════════════════════════════════════════════════
   playground/game-rhythm.js — 🎵 리듬 펌프 (4레인 리듬게임)
   · 4레인 : ← · → · ↓ · ↑  방향키 (왼·오·아래·위 순서, e.code/e.key 판정)
   · 직접 작곡·합성한 오리지널 곡 4곡 (Web Audio, 외부 음원 없음)
       ① 캔디 팝 108 BPM   ② 네온 댄스 124 BPM
       ③ 스타라이트 136 BPM ④ 하이퍼 아케이드 150 BPM
   · 곡마다 쉬움 / 보통 / 어려움 3단계 · PERFECT·GOOD·MISS
   · 콤보 · 정확도 · S/A/B/C 등급 · 최고 기록(놀이터 랭킹)
   · 놀이터 상단 음소거(PG.sfx.on)와 연동 — 음소거 상태에서도 박자 플래시로
     완전히 플레이할 수 있고, 소리를 켜면 멜로디+드럼이 노트와 같은 시계로
     재생됩니다(오디오 컨텍스트는 시작 버튼/키 입력에서 resume).
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const PG = window.PG;

  const FONT = '"Galmuri11","Noto Sans KR","Apple SD Gothic Neo",monospace';
  const SANS = '"Noto Sans KR","Apple SD Gothic Neo",sans-serif';

  /* ── 레인 ───────────────────────────────────────────────── */
  /* 방향키 4개 — 왼 · 오 · 아래 · 위 순서(레인 0 ~ 3). 버튼에는 화살표와 함께
     한글 이름(왼·오·아래·위)을 작게 같이 보여 줍니다 */
  const LANE_KEYS = ['←', '→', '↓', '↑'];
  const LANE_TIP  = ['왼', '오', '아래', '위'];
  const LANE_SUB  = ['왼쪽', '오른쪽', '아래', '위'];
  const LANE_N = 4;
  /* e.code(물리 키) 우선, e.key도 같이 받습니다 — 한/영·입력 상태와 무관하게 눌립니다 */
  const KEY_LANE = {
    ArrowLeft: 0, ArrowRight: 1, ArrowDown: 2, ArrowUp: 3,
    Left: 0, Right: 1, Down: 2, Up: 3
  };
  function laneOfEvent(e) {
    if (!e) return null;
    if (e.code && KEY_LANE[e.code] != null) return KEY_LANE[e.code];
    return KEY_LANE[e.key] != null ? KEY_LANE[e.key] : null;
  }
  /* 음높이 → 레인 (낮은음 왼쪽, 높은음 오른쪽으로 퍼지게) */
  const LANE_OF = [0, 1, 1, 2, 2, 3, 3];

  /* ── 난이도 ─────────────────────────────────────────────── */
  const DIFF = {
    easy: {
      key: 'easy', label: '쉬움', ico: '🌱', grid: 4, minGap: 0.36,
      travel: 2.35, per: 0.135, good: 0.225, miss: 0.30, dbl: false,
      note: '한 박자에 하나 · 아주 천천히 내려와요'
    },
    normal: {
      key: 'normal', label: '보통', ico: '🌤', grid: 2, minGap: 0.19,
      travel: 1.85, per: 0.115, good: 0.200, miss: 0.27, dbl: false,
      note: '리듬에 맞춰 적당한 속도 · 겹치는 구간 적어요'
    },
    hard: {
      key: 'hard', label: '어려움', ico: '🔥', grid: 1, minGap: 0.175,
      travel: 1.50, per: 0.100, good: 0.175, miss: 0.24, dbl: true,
      note: '조금 빠르게 · 가끔 두 칸 함께 누르기'
    }
  };
  const DIFF_ORDER = ['easy', 'normal', 'hard'];

  /* ══════════════════════════════════════════════════════════
     오리지널 곡 — 16마디(4/4) · 16분음표 16칸 = 한 마디
     칸 글자 : '.' 쉼표 · '1'~'7' 음계 도수 · '8' 한 옥타브 위 으뜸음
     prog : 마디마다 반복되는 코드 [근음 반음, 화음종류]
     ══════════════════════════════════════════════════════════ */
  const SONGS = [
    {
      id: 'candy',
      title: '캔디 팝',
      sub: '딸기 사탕처럼 달콤한 신스팝',
      emoji: '🍬',
      bpm: 108,
      root: 65,                       /* F4 */
      scale: [0, 2, 4, 5, 7, 9, 11],  /* 장음계 */
      voice: 'triangle',
      prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']],
      bassPat: 'X.......X...X...',
      drums: {
        k: 'X.......X.......',
        s: '....X.......X...',
        h: '..X...X...X...X.'
      },
      burst: [8, 9, 10, 11],
      theme: {
        bg: ['#3A0E28', '#6B1745', '#190520'],
        glow: '#FF6FA8', note: '#FF8FB8', note2: '#FFD9E8', line: '#FFEAF2'
      },
      mel: [
        '1... 1... 5... 5...',
        '5... 5... 1... 3...',
        '5.5. 6.5. 3.3. 1...',
        '3.3. 4.3. 2.2. 1...',
        '5.5. 6.5. 3.3. 1...',
        '6.6. 5.5. 3.3. 2...',
        '1.2. 3.5. 6.5. 3...',
        '2.2. 3.4. 3.2. 7...',
        '5555 6666 5.3. 1...',
        '6666 5555 3.1. 2...',
        '3333 4444 3.2. 1...',
        '5555 6666 5.3. 1...',
        '1.1. 2.3. 5.3. 3...',
        '5.5. 6.5. 3.1. 2...',
        '3.3. 4.5. 3.2. 1...',
        '1... 5... 1... 5...'
      ]
    },
    {
      id: 'neon',
      title: '네온 댄스',
      sub: '네온사인 아래 클럽 댄스',
      emoji: '🌈',
      bpm: 124,
      root: 69,                       /* A4 */
      scale: [0, 2, 3, 5, 7, 8, 10],  /* 단음계 */
      voice: 'sawtooth',
      prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']],
      bassPat: 'X...X...X...X...',
      drums: {
        k: 'X...X...X...X...',
        s: '....X.......X...',
        h: '..X...X...X...X.',
        c: '....X.......X...'
      },
      burst: [8, 9, 10, 11],
      theme: {
        bg: ['#150A38', '#3B1160', '#08051C'],
        glow: '#9E7BFF', note: '#B49BFF', note2: '#DDF3FF', line: '#DFF4FF'
      },
      mel: [
        '1... 1... 3... 3...',
        '1... 3... 5... 3...',
        '1.5. 1.5. 3.1. 5...',
        '3.5. 3.5. 2.3. 5...',
        '1.5. 1.5. 3.1. 5...',
        '6.5. 6.5. 3.1. 1...',
        '5.5. 6.5. 7.6. 5...',
        '3.3. 5.3. 1.2. 1...',
        '1111 5555 3333 1111',
        '6666 5555 3333 2222',
        '1111 5555 3333 5555',
        '6666 5555 3.1. 2...',
        '5.6. 5.3. 1.5. 3...',
        '1.2. 3.5. 3.2. 1...',
        '5.6. 7.6. 5.3. 1...',
        '1... 1... 3... 1...'
      ]
    },
    {
      id: 'star',
      title: '스타라이트',
      sub: '별빛이 흐르는 일렉트로',
      emoji: '✨',
      bpm: 136,
      root: 62,                       /* D4 */
      scale: [0, 2, 3, 5, 7, 8, 10],
      voice: 'square',
      arp: true,
      prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']],
      bassPat: 'X..X..X...X..X..',
      drums: {
        k: 'X.......X.......',
        s: '....X.......X...',
        h: 'X.X.X.X.X.X.X.X.'
      },
      burst: [8, 9, 10, 11],
      theme: {
        bg: ['#08183E', '#1B2E70', '#03081A'],
        glow: '#7FD8FF', note: '#8FD3FF', note2: '#E6F7FF', line: '#EAF8FF'
      },
      mel: [
        '1... 8... 5... 3...',
        '5... 3... 1... 5...',
        '1.3. 5.3. 1.3. 5...',
        '6.5. 6.3. 1.3. 5...',
        '8.5. 3.5. 8.5. 3...',
        '1.3. 5.3. 6.5. 3...',
        '5.5. 6.5. 3.3. 1...',
        '1.2. 3.5. 3.2. 1...',
        '8888 5555 3333 1111',
        '6666 5555 3333 1111',
        '8888 5555 3333 5555',
        '6666 5555 3.5. 6...',
        '1.2. 3.5. 6.5. 3...',
        '5.6. 5.3. 1.3. 5...',
        '8.5. 3.1. 3.5. 8...',
        '1... 1... 5... 1...'
      ]
    },
    {
      id: 'hyper',
      title: '하이퍼 아케이드',
      sub: '동전 넣고 달려라! 초고속 아케이드',
      emoji: '👾',
      bpm: 150,
      root: 64,                       /* E4 */
      scale: [0, 2, 3, 5, 7, 8, 10],
      voice: 'square',
      arp: true,
      prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']],
      bassPat: 'X.XX..X.X.XX..X.',
      drums: {
        k: 'X...X.X.X...X.X.',
        s: '....X.......X...',
        h: 'X.X.X.X.X.X.X.X.'
      },
      burst: [2, 3, 10, 11],
      theme: {
        bg: ['#3A0E0A', '#6B1A12', '#180503'],
        glow: '#FFA24A', note: '#FFB36B', note2: '#FFE9C9', line: '#FFF0DC'
      },
      mel: [
        '1... 1... 8... 8...',
        '5... 5... 1... 1...',
        '1111 3333 5555 3333',
        '5555 3333 1111 3333',
        '8888 5555 3333 1111',
        '6666 5555 3333 2222',
        '1111 3333 5555 8888',
        '5555 3333 1111 5555',
        '1212 1212 3434 3434',
        '5656 5656 3232 3232',
        '1111 5555 3333 1111',
        '6666 5555 3333 2222',
        '1212 3434 5656 7878',
        '8765 4321 1234 5678',
        '1111 3333 5555 8888',
        '1... 5... 1... 5...'
      ]
    }
  ];

  function chordTones(root, q) {
    const third = q === 'm' ? 3 : 4;
    return [root, root + third, root + 7, root + 12, root + 7, root + third];
  }

  /* 한 곡의 소리 이벤트(초 단위)를 미리 만들어 둡니다 */
  function buildAudioEvents(s) {
    const stepDur = 60 / s.bpm / 4;
    const barDur = stepDur * 16;
    const ev = [];
    s.events.forEach(e => ev.push({ t: e.step * stepDur, k: 'mel', p: e.pitch, d: stepDur * 0.92 }));
    for (let bar = 0; bar < s.bars; bar++) {
      const ch = s.prog[bar % s.prog.length];
      const t0 = bar * barDur;
      const root = s.root - 24 + ch[0];
      for (let i = 0; i < 16; i++) {
        if (s.bassPat[i] === 'X') ev.push({ t: t0 + i * stepDur, k: 'bass', p: root, d: stepDur * 1.7 });
      }
      [0, 8].forEach(i => ev.push({ t: t0 + i * stepDur, k: 'stab', p: root + 12, q: ch[1], d: stepDur * 2.2 }));
      if (s.arp) {
        const tones = chordTones(root + 12, ch[1]);
        for (let i = 0; i < 16; i += 2) {
          ev.push({ t: t0 + i * stepDur, k: 'arp', p: tones[(i / 2) % tones.length], d: stepDur * 0.85 });
        }
      }
      for (let i = 0; i < 16; i++) {
        if (s.drums.k[i] === 'X') ev.push({ t: t0 + i * stepDur, k: 'kick' });
        if (s.drums.s[i] === 'X') ev.push({ t: t0 + i * stepDur, k: 'snare' });
        if (s.drums.h && s.drums.h[i] === 'X') ev.push({ t: t0 + i * stepDur, k: 'hat' });
        if (s.drums.c && s.drums.c[i] === 'X') ev.push({ t: t0 + i * stepDur, k: 'clap' });
      }
    }
    ev.sort((a, b) => a.t - b.t);
    return ev;
  }

  /* 멜로디 문자열 → 음 이벤트 (곡 로딩 시 한 번) */
  SONGS.forEach(s => {
    s.bars = s.mel.length;
    s.events = [];
    s.mel.forEach((line, bar) => {
      const str = line.replace(/\s+/g, '');
      for (let i = 0; i < 16; i++) {
        const ch = str.charAt(i) || '.';
        if (ch === '.') continue;
        const deg = ch === '8' ? 0 : ch === '9' ? 2 : parseInt(ch, 10) - 1;
        if (!(deg >= 0 && deg < 7)) continue;
        const oct = (ch === '8' || ch === '9') ? 12 : 0;
        s.events.push({
          step: bar * 16 + i, deg, oct,
          pitch: s.root + s.scale[deg] + oct
        });
      }
    });
    s.audioEvents = buildAudioEvents(s);
    s.duration = s.bars * 4 * (60 / s.bpm) + 1.3;
  });

  /* ══════════════════════════════════════════════════════════
     Web Audio 연주 엔진 — 곡 전체를 미리 예약(look-ahead) 재생
     ══════════════════════════════════════════════════════════ */
  const Mus = {
    ctx: null,
    bus: null,
    t0: 0,
    onSong: false,
    timer: 0,
    idx: 0,
    events: [],
    live: [],
    song: null,
    _nb: null,

    ensure() {
      if (this.ctx) return this.ctx;
      /* 놀이터 효과음과 같은 AudioContext를 쓰면 시계가 하나로 맞습니다 */
      try { this.ctx = PG.sfx.ensure(); } catch (e) { this.ctx = null; }
      if (this.ctx) return this.ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      } catch (e) { this.ctx = null; }
      return this.ctx;
    },
    midi(p) { return 440 * Math.pow(2, (p - 69) / 12); },

    /* 실제로 소리가 나고 있는지(live 확인·테스트용) */
    level() {
      if (!this.analyser) return 0;
      if (!this._buf) this._buf = new Float32Array(this.analyser.fftSize);
      try { this.analyser.getFloatTimeDomainData(this._buf); } catch (e) { return 0; }
      let sum = 0;
      for (let i = 0; i < this._buf.length; i++) sum += this._buf[i] * this._buf[i];
      return Math.sqrt(sum / this._buf.length);
    },

    /* delay: 지금부터 곡 0초까지의 시간(초) · offset: 곡 안에서 시작할 위치(초) */
    start(song, delay, offset) {
      const ctx = this.ensure();
      if (!ctx) return false;
      try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
      this.stop();
      this.song = song;
      this.events = song.audioEvents || [];
      this.idx = 0;
      this.bus = ctx.createGain();
      const now = ctx.currentTime;
      this.bus.gain.setValueAtTime(0.0001, now);
      this.bus.gain.linearRampToValueAtTime(0.9, now + 0.12);
      this.bus.connect(ctx.destination);
      try {
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.bus.connect(this.analyser);
      } catch (e) { this.analyser = null; }
      this._buf = null;
      this.t0 = now + (delay || 0) - (offset || 0);
      const from = (offset || 0) - 0.06;
      while (this.idx < this.events.length && this.events[this.idx].t < from) this.idx++;
      this.onSong = true;
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 40);
      this.tick();
      return true;
    },

    /* 소리를 켠 채로 중간부터 다시 맞추기 */
    resync(song, at) {
      this.start(song, 0, Math.max(0, at));
    },

    tick() {
      if (!this.onSong || !this.ctx || !this.bus) return;
      const now = this.ctx.currentTime - this.t0;
      const until = now + 0.35;
      const ctxNow = this.ctx.currentTime;
      while (this.idx < this.events.length && this.events[this.idx].t < until) {
        const e = this.events[this.idx++];
        if (e.t < now - 0.09) continue;
        const at = Math.max(this.t0 + e.t, ctxNow + 0.004);
        try { this.play(e, at); } catch (err) { /* 한 음 실패해도 곡은 계속 */ }
      }
    },

    stop() {
      clearInterval(this.timer);
      this.timer = 0;
      this.onSong = false;
      this.idx = 0;
      if (this.bus && this.ctx) {
        const b = this.bus, ctx = this.ctx, now = ctx.currentTime;
        try {
          b.gain.cancelScheduledValues(now);
          b.gain.setValueAtTime(0.9, now);
          b.gain.linearRampToValueAtTime(0.0001, now + 0.05);
        } catch (e) {}
        setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 130);
      }
      this.bus = null;
      this.analyser = null;
      for (let i = 0; i < this.live.length; i++) {
        try { this.live[i].stop(); } catch (e) {}
      }
      this.live.length = 0;
    },

    /* ── 악기 ─────────────────────────────────────────────── */
    blip(p, at, d, vol, voice) {
      const ctx = this.ctx, f = this.midi(p);
      const o = ctx.createOscillator(), o2 = ctx.createOscillator();
      const g = ctx.createGain(), g2 = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = voice || 'triangle';
      o.frequency.setValueAtTime(f, at);
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(f * 2, at);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(voice === 'sawtooth' ? 3000 : 5200, at);
      lp.Q.value = 0.6;
      const dur = Math.max(0.07, d);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      g2.gain.setValueAtTime(0.32, at);
      o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(this.bus);
      o.start(at); o2.start(at);
      o.stop(at + dur + 0.05); o2.stop(at + dur + 0.05);
      this.live.push(o, o2);
    },
    bass(p, at, d) {
      const ctx = this.ctx, f = this.midi(p);
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, at);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.20, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.1, d));
      o.connect(lp); lp.connect(g); g.connect(this.bus);
      o.start(at); o.stop(at + d + 0.06);
      this.live.push(o);
    },
    stab(p, at, d, q) {
      const ctx = this.ctx, lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1700, at); lp.Q.value = 0.8;
      const third = q === 'm' ? 3 : 4;
      [0, third, 7].forEach(off => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(this.midi(p + off), at);
        o.connect(lp);
        o.start(at); o.stop(at + d + 0.05);
        this.live.push(o);
      });
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.055, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.12, d));
      lp.connect(g); g.connect(this.bus);
    },
    noise(at, dur, type, freq, q, vol) {
      const ctx = this.ctx;
      if (!this._nb) {
        const len = Math.floor(ctx.sampleRate * 0.4);
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._nb = b;
      }
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = this._nb;
      f.type = type; f.frequency.setValueAtTime(freq, at);
      if (q) f.Q.value = q;
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(f); f.connect(g); g.connect(this.bus);
      src.start(at); src.stop(at + dur + 0.03);
      this.live.push(src);
    },
    kick(at) {
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(44, at + 0.16);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.5, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      o.connect(g); g.connect(this.bus);
      o.start(at); o.stop(at + 0.26);
      this.live.push(o);
    },
    snare(at) {
      this.noise(at, 0.13, 'highpass', 1200, 0.7, 0.17);
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.08, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
      o.connect(g); g.connect(this.bus);
      o.start(at); o.stop(at + 0.1);
      this.live.push(o);
    },
    hat(at) { this.noise(at, 0.042, 'highpass', 7200, 0.8, 0.05); },
    clap(at) { this.noise(at, 0.1, 'bandpass', 1600, 1.1, 0.12); },

    play(e, at) {
      switch (e.k) {
        case 'mel': this.blip(e.p, at, e.d, 0.15, this.song.voice); break;
        case 'arp': this.blip(e.p, at, e.d, 0.045, 'triangle'); break;
        case 'bass': this.bass(e.p, at, e.d); break;
        case 'stab': this.stab(e.p, at, e.d, e.q); break;
        case 'kick': this.kick(at); break;
        case 'snare': this.snare(at); break;
        case 'hat': this.hat(at); break;
        case 'clap': this.clap(at); break;
        default: break;
      }
    }
  };

  /* ── 색 도우미 ──────────────────────────────────────────── */
  function hexA(hex, a) {
    const h = String(hex || '#ffffff').replace('#', '');
    const n = h.length === 3
      ? [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)]
      : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    return 'rgba(' + n[0] + ',' + n[1] + ',' + n[2] + ',' + a + ')';
  }
  function roundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  const COUNTDOWN = 2.6;   /* 시작 전 3·2·1 (초) */

  /* ══════════════════════════════════════════════════════════
     게임 본체
     ══════════════════════════════════════════════════════════ */
  const G = PG.games.rhythm = {
    id: 'rhythm',
    st: null,
    raf: 0,
    W: 0, H: 0,
    geo: null,
    c: null,
    stars: [],
    fx: [],
    flash: [0, 0, 0, 0],

    /* ── 화면 만들기 ─────────────────────────────────────── */
    mount(root) {
      const savedSong = PG.store.get('cc.playground.rhythm.song.v1', 'candy');
      const savedDiff = PG.store.get('cc.playground.rhythm.diff.v1', 'normal');
      const song = SONGS.find(s => s.id === savedSong) || SONGS[0];
      this.st = {
        song, diff: DIFF[savedDiff] ? savedDiff : 'normal',
        phase: 'idle',
        chart: [], judged: [], total: 0,
        perfect: 0, good: 0, miss: 0, combo: 0, maxCombo: 0, score: 0,
        startAt: 0, lastCount: 0, missPtr: 0, lastHitAt: -9, acc: 100
      };
      this.fx = [];
      this.flash = [0, 0, 0, 0];

      root.innerHTML = PG.gameHead('rhythm', `
        <span class="chip is-hot">🔥 콤보 <b id="rp-combo">0</b></span>
        <span class="chip is-sky">🎯 <b id="rp-acc">100</b>%</span>
        <span class="chip is-mint">⭐ <b id="rp-score">0</b></span>
        <span class="chip">🏆 <b id="rp-best">0</b></span>
        <button class="rp-snd" id="rp-snd" type="button" aria-label="소리 켜기">🔇</button>
      `) + `
      <div class="rp-wrap">
        <div class="rp-stage stage-box" id="rp-stage">
          <canvas class="rp-canvas" id="rp-canvas"></canvas>
          <div class="rp-prog"><i id="rp-prog"></i></div>
          <div class="rp-top">
            <span class="rp-songinfo"><b id="rp-name">${PG.esc(song.title)}</b><i id="rp-sub">${PG.esc(song.sub)}</i></span>
            <span class="rp-badges">
              <span class="rp-badge" id="rp-bpm">${song.bpm} BPM</span>
              <span class="rp-badge" id="rp-diffb">${DIFF[this.st.diff].ico} ${DIFF[this.st.diff].label}</span>
            </span>
          </div>
          <div class="rp-pads" id="rp-pads">
            ${LANE_KEYS.map((k, i) => `
              <button class="rp-pad" data-lane="${i}" type="button" aria-label="${LANE_SUB[i]} 방향키 ${k}">
                <b>${k}</b><i>${LANE_TIP[i]}</i>
              </button>`).join('')}
          </div>
          <div class="ovl" id="rp-ovl"></div>
        </div>
      </div>`;

      this.stage = PG.$('#rp-stage', root);
      this.canvas = PG.$('#rp-canvas', root);
      this.c = this.canvas.getContext('2d');
      this.ovl = PG.$('#rp-ovl', root);
      this.padsEl = PG.$('#rp-pads', root);
      this.progEl = PG.$('#rp-prog', root);

      PG.bindBack(root);

      /* 하단 판정 버튼 — 마우스·터치 */
      PG.$$('.rp-pad', root).forEach(b => {
        const lane = parseInt(b.dataset.lane, 10);
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          this.press(lane);
          this.setPad(lane, true);
        });
        const up = () => this.setPad(lane, false);
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('pointerleave', up);
        b.addEventListener('contextmenu', e => e.preventDefault());
      });

      /* 키보드 — 방향키 ← → ↓ ↑ (게임 중에는 기본 동작(화면 스크롤)을 막습니다) */
      this._key = e => {
        const st = this.st;
        if (!st) return;
        if (st.phase === 'idle' && (e.code === 'Enter' || e.key === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          this.start();
          return;
        }
        if (st.phase !== 'play' && st.phase !== 'count') return;
        const lane = laneOfEvent(e);
        if (lane == null) return;
        e.preventDefault();
        if (e.repeat) return;
        this.press(lane);
        this.setPad(lane, true);
      };
      this._keyup = e => {
        const lane = laneOfEvent(e);
        if (lane != null) this.setPad(lane, false);
      };
      window.addEventListener('keydown', this._key);
      window.addEventListener('keyup', this._keyup);

      const snd = PG.$('#rp-snd', root);
      if (snd) snd.addEventListener('click', () => this.toggleSound());
      /* 놀이터 상단 음소거 버튼도 따라갑니다 */
      const topSnd = document.getElementById('t-sound');
      if (topSnd) {
        this._topSnd = () => this.watchSound();
        topSnd.addEventListener('click', this._topSnd);
      }
      this._soundOn = undefined;
      this.watchSound();

      /* 화면 크기 */
      this.resize();
      this._resize = () => this.resize();
      window.addEventListener('resize', this._resize);
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(() => this.resize());
        this.ro.observe(this.stage);
      }

      this.paintHud(true);
      this.showStart();
      this.draw();
    },

    unmount() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      Mus.stop();
      if (this._key) window.removeEventListener('keydown', this._key);
      if (this._keyup) window.removeEventListener('keyup', this._keyup);
      if (this._topSnd) {
        const t = document.getElementById('t-sound');
        if (t) t.removeEventListener('click', this._topSnd);
        this._topSnd = null;
      }
      if (this._resize) window.removeEventListener('resize', this._resize);
      if (this.ro) { try { this.ro.disconnect(); } catch (e) {} this.ro = null; }
      this._key = this._keyup = this._resize = null;
      if (this.st) this.st.phase = 'idle';
    },

    cfg() { return DIFF[this.st.diff] || DIFF.normal; },

    /* ── 크기·레인 배치 ──────────────────────────────────── */
    resize() {
      if (!this.canvas || !this.stage) return;
      const r = this.stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(300, Math.round(r.width));
      const H = Math.max(240, Math.round(r.height));
      this.W = W; this.H = H;
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      this.c.setTransform(dpr, 0, 0, dpr, 0, 0);

      const padH = Math.round(PG.clamp(H * 0.115, 44, 92));
      const laneW = Math.round(PG.clamp(Math.min(W * 0.19, H * 0.26), 60, 210));
      const hw = laneW * LANE_N;
      const left = Math.round((W - hw) / 2);
      const padTop = H - padH - Math.round(PG.clamp(H * 0.02, 8, 18));
      this.geo = { padH, laneW, hw, left, lineY: padTop - 2, padTop };
      this.pxPerSec = (this.geo.lineY + 80) / this.cfg().travel;

      /* 별(반짝이) — 화면 크기에 맞춰 새로 */
      const n = Math.round(PG.clamp(W * H / 26000, 18, 46));
      this.stars = [];
      for (let i = 0; i < n; i++) {
        this.stars.push({
          x: Math.random(), y: Math.random(),
          s: 0.6 + Math.random() * 1.9, sp: 0.004 + Math.random() * 0.012,
          ph: Math.random() * Math.PI * 2
        });
      }

      /* 판정 버튼 위치·글자 크기 */
      const pads = this.padsEl ? this.padsEl.children : [];
      for (let i = 0; i < LANE_N; i++) {
        const b = pads[i];
        if (!b) continue;
        b.style.left = (left + i * laneW + 2) + 'px';
        b.style.width = (laneW - 4) + 'px';
        b.style.top = padTop + 'px';
        b.style.height = padH + 'px';
        const cap = b.querySelector('b');
        if (cap) cap.style.fontSize = Math.round(Math.min(laneW * 0.44, padH * 0.52)) + 'px';
        const sub = b.querySelector('i');
        if (sub) sub.style.fontSize = Math.round(PG.clamp(Math.min(laneW * 0.16, padH * 0.20), 10, 18)) + 'px';
      }
      this.draw();
    },

    /* ── 시작 전 곡·난이도 고르기 ────────────────────────── */
    showStart() {
      const st = this.st;
      st.phase = 'idle';
      Mus.stop();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.fx = [];
      this.flash = [0, 0, 0, 0];
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card rp-card">
        <div class="rp-oc-head">
          <span class="oc-emoji">🎵</span>
          <div class="rp-oc-tx">
            <h3>리듬 펌프</h3>
            <p>노래에 맞춰 <b>← → ↓ ↑</b> 방향키 네 칸을 눌러 주세요!</p>
          </div>
        </div>
        <div class="rp-songs" id="rp-songs" role="group" aria-label="노래 고르기">
          ${SONGS.map(s => `<button class="rp-song${s.id === st.song.id ? ' is-on' : ''}" data-song="${s.id}" type="button"
              style="--c1:${s.theme.note};--c2:${s.theme.glow}">
              <b>${s.emoji} ${PG.esc(s.title)}</b><i>${s.bpm} BPM</i>
            </button>`).join('')}
        </div>
        <div class="rp-diffs" id="rp-diffs" role="group" aria-label="난이도 고르기">
          ${DIFF_ORDER.map(k => {
            const d = DIFF[k];
            return `<button class="rp-diff${k === st.diff ? ' is-on' : ''}" data-diff="${k}" type="button">
              <b>${d.ico} ${d.label}</b><i>${d.note}</i></button>`;
          }).join('')}
        </div>
        <div class="rp-keys">
          ${LANE_KEYS.map((k, i) => `<span class="rp-key"><b>${k}</b><i>${LANE_TIP[i]}</i></span>`).join('')}
          <span class="rp-keys-tx">키보드 방향키 <b>← · → · ↓ · ↑</b> · 아래 버튼을 눌러도 돼요</span>
        </div>
        <p class="rp-note" id="rp-note">${PG.esc(st.song.sub)} · ${PG.esc(this.cfg().note)}</p>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="rp-start">▶ ${PG.esc(st.song.title)} 시작! <span class="rp-mini">(Enter)</span></button>
        </div>
      </div>`;

      PG.$('#rp-start', this.ovl).addEventListener('click', () => this.start());
      PG.$$('[data-song]', this.ovl).forEach(b => b.addEventListener('click', () => {
        this.setSong(b.dataset.song);
      }));
      PG.$$('[data-diff]', this.ovl).forEach(b => b.addEventListener('click', () => {
        this.setDiff(b.dataset.diff);
      }));
      this.paintHud(true);
      this.draw();
    },

    setSong(id) {
      const s = SONGS.find(x => x.id === id);
      if (!s || !this.st || this.st.phase !== 'idle') return;
      this.st.song = s;
      PG.store.set('cc.playground.rhythm.song.v1', s.id);
      PG.sfx.click();
      this.showStart();
    },

    setDiff(key) {
      if (!DIFF[key] || !this.st || this.st.phase !== 'idle') return;
      this.st.diff = key;
      PG.store.set('cc.playground.rhythm.diff.v1', key);
      PG.sfx.click();
      this.showStart();
    },

    /* ── 소리 켜기/끄기 (놀이터 상단 음소거와 연동) ──────── */
    paintSound() {
      const b = document.getElementById('rp-snd');
      if (!b) return;
      const on = !!PG.sfx.on;
      b.textContent = on ? '🔊' : '🔇';
      b.classList.toggle('is-off', !on);
      b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    },

    toggleSound() {
      PG.sfx.setOn(!PG.sfx.on);
      this.watchSound();
      if (PG.sfx.on) PG.sfx.pop();
    },

    /* 놀이터 상단 🔊 버튼과 이 화면의 🔊 버튼을 모두 따라갑니다 */
    watchSound() {
      const on = !!PG.sfx.on;
      const before = this._soundOn;
      this._soundOn = on;
      this.paintSound();
      const snd = document.getElementById('t-sound');
      if (snd) {
        snd.classList.toggle('is-off', !on);
        snd.textContent = on ? '🔊' : '🔇';
      }
      if (before === undefined || before === on || !this.st) return;
      const st = this.st;
      if (!on) { Mus.stop(); return; }
      if (st.phase === 'count' && this.now() < 0) Mus.start(st.song, -this.now(), 0);
      else if (st.phase === 'play') Mus.resync(st.song, this.now());
    },

    /* ── 노트(채보) 만들기 ──────────────────────────────── */
    buildChart(song, cfg) {
      const stepDur = 60 / song.bpm / 4;
      const out = [];
      const laneUse = [0, 0, 0, 0];
      let lastLane = -1, lastT = -9;
      for (let i = 0; i < song.events.length; i++) {
        const ev = song.events[i];
        const bar = Math.floor(ev.step / 16);
        if (bar < 2) continue;                        /* 인트로 2마디는 준비 시간 */
        const burst = cfg.key === 'hard' && song.burst.indexOf(bar) >= 0;
        if (ev.step % (burst ? 1 : cfg.grid) !== 0) continue;
        const t = ev.step * stepDur;
        if (t - lastT < cfg.minGap - 1e-6) continue;
        /* 음높이 취향 칸을 기본으로, 네 칸을 고르게 쓰도록 가장 적게 쓴 칸을 고름 */
        const want = ev.oct ? LANE_N - 1 : LANE_OF[Math.min(6, ev.deg)];
        let lane = -1, bs = Infinity;
        for (let c = 0; c < LANE_N; c++) {
          if (c === lastLane) continue;
          const score = laneUse[c] * 10 + Math.abs(c - want);
          if (score < bs) { bs = score; lane = c; }
        }
        if (lane < 0) lane = want;
        laneUse[lane]++;
        out.push({ t, lane, deg: ev.deg });
        lastLane = lane;
        lastT = t;
      }
      /* 어려움 — 마디 첫 박에 두 칸 동시 누르기 */
      if (cfg.dbl) {
        const barDur = (60 / song.bpm) * 4;
        const starts = out.filter(n => Math.abs(n.t / barDur - Math.round(n.t / barDur)) < 0.02);
        starts.forEach(n => {
          let m = -1, bs = Infinity;
          for (let c = 0; c < LANE_N; c++) {
            if (c === n.lane) continue;
            if (laneUse[c] < bs) { bs = laneUse[c]; m = c; }
          }
          if (m < 0) return;
          const dup = out.some(o => o.lane === m && Math.abs(o.t - n.t) < 0.012);
          if (dup) return;
          laneUse[m]++;
          out.push({ t: n.t, lane: m, deg: n.deg, double: true });
        });
      }
      out.sort((a, b) => a.t - b.t || a.lane - b.lane);
      out.forEach((n, i) => { n.i = i; });
      return out;
    },

    /* ── 시작 ───────────────────────────────────────────── */
    start() {
      const st = this.st;
      if (!st) return;
      Mus.stop();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.fx = [];
      this.flash = [0, 0, 0, 0];

      const cfg = this.cfg();
      st.chart = this.buildChart(st.song, cfg);
      st.judged = new Array(st.chart.length).fill(0);
      st.total = st.chart.length;
      st.perfect = st.good = st.miss = 0;
      st.combo = 0; st.maxCombo = 0; st.score = 0;
      st.missPtr = 0; st.lastHitAt = -9; st.acc = 100;
      st.phase = 'count';
      st.lastCount = 0;
      st.startAt = performance.now() + COUNTDOWN * 1000;

      this.ovl.hidden = true;
      this.ovl.innerHTML = '';
      this.paintHud(true);

      /* 소리가 켜져 있으면 곡을 카운트다운에 맞춰 예약 재생 */
      if (PG.sfx.on) Mus.start(st.song, COUNTDOWN, 0);

      PG.sfx.pop();
      this.loop();
    },

    /* ── 시계 ───────────────────────────────────────────── */
    now() {
      const st = this.st;
      if (!st) return -99;
      if (Mus.onSong && Mus.ctx) return Mus.ctx.currentTime - Mus.t0;
      return (performance.now() - st.startAt) / 1000;
    },

    /* ── 프레임 ─────────────────────────────────────────── */
    loop() {
      const st = this.st;
      if (!st) return;
      const step = () => {
        if (!this.st || (st.phase !== 'count' && st.phase !== 'play')) return;
        this.watchSound();
        this.update();
        this.draw();
        this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    },

    update() {
      const st = this.st, cfg = this.cfg();
      const t = this.now();
      if (t < 0) {
        const n = Math.ceil(-t);
        if (n !== st.lastCount) {
          st.lastCount = n;
          PG.sfx.tone(700, 0.06, { vol: 0.08, type: 'square' });
        }
        this.paintHud();
        return;
      }
      if (st.phase === 'count') {
        st.phase = 'play';
        PG.sfx.tone(1046, 0.16, { vol: 0.11, type: 'triangle' });
      }
      /* 놓친 노트 */
      while (st.missPtr < st.chart.length && st.chart[st.missPtr].t < t - cfg.miss) {
        const i = st.missPtr++;
        if (!st.judged[i]) this.judge(i, 'miss');
      }
      this.paintHud();
      if (t > st.song.duration) this.finish();
    },

    /* ── 입력 ───────────────────────────────────────────── */
    press(lane) {
      const st = this.st;
      if (!st || (st.phase !== 'play' && st.phase !== 'count')) return;
      const t = this.now();
      if (t < -0.05) return;
      const cfg = this.cfg();
      let best = -1, bd = 9;
      for (let i = 0; i < st.chart.length; i++) {
        const n = st.chart[i];
        if (n.lane !== lane || st.judged[i]) continue;
        if (n.t - t > cfg.good + 0.14) break;      /* 정렬돼 있으니 더 볼 필요 없음 */
        const d = Math.abs(n.t - t);
        if (d < bd) { bd = d; best = i; }
      }
      this.flash[lane] = 1;
      if (best < 0) return;
      const n = st.chart[best];
      const d = t - n.t;
      if (Math.abs(d) <= cfg.per) this.judge(best, 'perfect');
      else if (Math.abs(d) <= cfg.good) this.judge(best, 'good');
      else if (Math.abs(d) <= cfg.good + 0.11) this.judge(best, 'miss');
    },

    judge(i, kind) {
      const st = this.st;
      if (!st || st.judged[i]) return;
      const n = st.chart[i];
      st.judged[i] = kind === 'perfect' ? 1 : kind === 'good' ? 2 : 3;
      const t = this.now();
      if (kind === 'miss') {
        st.miss++;
        st.combo = 0;
        this.pushFx(n.lane, 'MISS', 'miss');
        PG.sfx.tone(190, 0.12, { vol: 0.07, type: 'sine' });
      } else {
        if (kind === 'perfect') st.perfect++; else st.good++;
        st.combo++;
        if (st.combo > st.maxCombo) st.maxCombo = st.combo;
        const base = kind === 'perfect' ? 300 : 150;
        st.score += Math.round(base * (1 + Math.min(st.combo, 40) * 0.02));
        this.pushFx(n.lane, kind === 'perfect' ? 'PERFECT' : 'GOOD', kind);
        if (kind === 'perfect') PG.sfx.tone(1245, 0.055, { vol: 0.075, type: 'triangle' });
        else PG.sfx.tone(880, 0.055, { vol: 0.065, type: 'triangle' });
        st.lastHitAt = t;
      }
      this.paintHud();
    },

    pushFx(lane, text, kind) {
      this.fx.push({ lane, text, kind, at: this.now(), x: 0 });
      if (this.fx.length > 24) this.fx.shift();
    },

    setPad(lane, on) {
      const pads = this.padsEl ? this.padsEl.children : [];
      const b = pads[lane];
      if (b) b.classList.toggle('is-on', !!on);
    },

    accuracy() {
      const st = this.st;
      if (!st) return 100;
      const done = st.perfect + st.good + st.miss;
      if (!done) return 100;
      return (st.perfect + st.good * 0.65) / done * 100;
    },
    grade(acc) {
      return acc >= 95 ? 'S' : acc >= 85 ? 'A' : acc >= 70 ? 'B' : 'C';
    },

    paintHud(force) {
      const st = this.st;
      if (!st) return;
      const acc = this.accuracy();
      st.acc = acc;
      const set = (id, v) => {
        const el = document.getElementById(id);
        if (el && (force || el.textContent !== String(v))) el.textContent = v;
      };
      set('rp-combo', st.combo);
      set('rp-acc', Math.round(acc));
      set('rp-score', st.score.toLocaleString());
      set('rp-best', PG.rank.personalBest('rhythm').toLocaleString());
      const cfg = this.cfg();
      set('rp-name', st.song.title);
      set('rp-sub', st.song.sub);
      set('rp-bpm', st.song.bpm + ' BPM');
      set('rp-diffb', cfg.ico + ' ' + cfg.label);
      if (this.progEl) {
        const t = st.phase === 'idle' ? 0 : this.now();
        const p = PG.clamp(t / st.song.duration, 0, 1) * 100;
        this.progEl.style.width = p.toFixed(2) + '%';
      }
    },

    /* ── 결과 ───────────────────────────────────────────── */
    finish() {
      const st = this.st, cfg = this.cfg();
      if (st.phase === 'done') return;
      st.phase = 'done';
      Mus.stop();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      /* 남은 노트는 놓친 것으로 */
      for (let i = 0; i < st.chart.length; i++) {
        if (!st.judged[i]) {
          st.judged[i] = 3;
          st.miss++;
          st.combo = 0;
        }
      }
      const acc = this.accuracy();
      const score = st.score;
      const prev = PG.rank.personalBest('rhythm');
      const g = this.grade(acc);
      PG.rank.add({
        game: 'rhythm', score,
        detail: st.song.title + ' · ' + cfg.label + ' · 정확도 ' + Math.round(acc) + '%'
      });
      const best = PG.rank.personalBest('rhythm');
      this.paintHud(true);
      if (g === 'S') PG.sfx.win(); else PG.sfx.level();
      this.draw();

      const bad = !st.total || acc < 30;
      this.ovl.hidden = false;
      this.ovl.innerHTML = `<div class="ovl-card rp-card rp-result">
        <div class="rp-res-head">
          <div class="rp-grade" data-grade="${g}"><b>${g}</b><i>등급</i></div>
          <div class="rp-res-tx">
            <h3>${st.song.emoji} ${PG.esc(st.song.title)} · ${cfg.ico} ${cfg.label}</h3>
            <p>${bad ? '노트가 많이 지나갔어요. 한 번 더 해 볼까요?' : g === 'S' ? '완벽에 가까워요! 리듬 천재!' : g === 'A' ? '아주 잘했어요! 조금만 더!' : g === 'B' ? '좋아요! 다음엔 A등급 도전!' : '괜찮아요, 한 판 더 하면 늘어요!'}</p>
          </div>
        </div>
        <div class="oc-score">
          <span class="ocs"><b>${score.toLocaleString()}</b><i>점수</i></span>
          <span class="ocs"><b>${Math.round(acc)}%</b><i>정확도</i></span>
          <span class="ocs"><b>${st.maxCombo}</b><i>최대 콤보</i></span>
        </div>
        <div class="rp-judges">
          <span class="rp-j is-p">PERFECT <b>${st.perfect}</b></span>
          <span class="rp-j is-g">GOOD <b>${st.good}</b></span>
          <span class="rp-j is-m">MISS <b>${st.miss}</b></span>
          <span class="rp-j">노트 <b>${st.total}</b></span>
        </div>
        <div class="oc-best">🏆 내 최고 기록 ${best.toLocaleString()}점${score > prev ? ' · 신기록!' : ''}</div>
        <div class="ovl-actions">
          <button class="btn btn-primary" id="rp-again">한 판 더</button>
          <button class="btn" id="rp-pick">곡 고르기</button>
          <button class="btn" id="rp-home">놀이터로</button>
        </div>
      </div>`;
      PG.$('#rp-again', this.ovl).addEventListener('click', () => {
        PG.sfx.click();
        this.start();
      });
      PG.$('#rp-pick', this.ovl).addEventListener('click', () => { PG.sfx.click(); this.showStart(); });
      PG.$('#rp-home', this.ovl).addEventListener('click', () => { PG.sfx.click(); PG.go('hub'); });
    },

    /* ══════════════════════════════════════════════════════
       그리기
       ══════════════════════════════════════════════════════ */
    draw() {
      const c = this.c, g = this.geo, st = this.st;
      if (!c || !g || !st) return;
      const W = this.W, H = this.H;
      const th = st.song.theme;
      const t = this.now();
      const bt = 60 / st.song.bpm;
      const ph = ((t % bt) + bt) % bt / bt;
      const pulse = st.phase === 'play' ? Math.pow(1 - ph, 3) : 0.18;

      /* 배경 */
      const bg = c.createLinearGradient(0, 0, W * 0.35, H);
      bg.addColorStop(0, th.bg[0]);
      bg.addColorStop(0.58, th.bg[1]);
      bg.addColorStop(1, th.bg[2]);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      /* 가운데 빛무리 — 박자마다 밝아짐 */
      const rg = c.createRadialGradient(W / 2, g.lineY, 20, W / 2, g.lineY, Math.max(W, H) * 0.75);
      rg.addColorStop(0, hexA(th.glow, 0.26 + pulse * 0.20));
      rg.addColorStop(0.45, hexA(th.glow, 0.08 + pulse * 0.06));
      rg.addColorStop(1, hexA(th.glow, 0));
      c.fillStyle = rg;
      c.fillRect(0, 0, W, H);

      /* 별 반짝이 */
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const y = ((s.y + t * s.sp) % 1) * H;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + s.ph));
        c.fillStyle = hexA(th.note2, 0.30 + tw * 0.45 * (0.5 + pulse * 0.7));
        c.beginPath();
        c.arc(s.x * W, y, s.s * (0.7 + pulse * 0.5), 0, Math.PI * 2);
        c.fill();
      }

      /* 레인 — 어두운 하이웨이 바닥 위에 그려 노트가 또렷하게 */
      c.fillStyle = 'rgba(12,4,24,.34)';
      c.fillRect(g.left - 10, 0, g.hw + 20, g.lineY);
      for (let i = 0; i < LANE_N; i++) {
        const x = g.left + i * g.laneW;
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.075)';
        c.fillRect(x, 0, g.laneW, g.lineY);
        if (this.flash[i] > 0) {
          c.fillStyle = hexA(th.note, 0.10 * this.flash[i]);
          c.fillRect(x, 0, g.laneW, g.lineY);
        }
        c.fillStyle = 'rgba(255,255,255,.09)';
        c.fillRect(x, 0, 1.5, g.lineY);
      }
      c.fillStyle = hexA(th.line, 0.24);
      c.fillRect(g.left - 2, 0, 2.5, g.lineY);
      c.fillRect(g.left + g.hw - 0.5, 0, 2.5, g.lineY);

      /* 판정 버튼 뒤 어두운 바닥 */
      c.fillStyle = 'rgba(0,0,0,.34)';
      c.fillRect(g.left - 8, g.lineY + 2, g.hw + 16, H - g.lineY);

      /* 노트 */
      if (st.chart && st.chart.length) {
        const travel = this.cfg().travel;
        const nh = Math.round(PG.clamp(g.laneW * 0.32, 14, 44));
        const nw = Math.round(g.laneW * 0.80);
        for (let i = 0; i < st.chart.length; i++) {
          const n = st.chart[i];
          if (st.judged[i]) continue;
          const dt = n.t - t;
          if (dt > travel || dt < -0.12) continue;
          const y = g.lineY - dt * this.pxPerSec;
          if (y < -nh * 3) continue;
          const x = g.left + n.lane * g.laneW + (g.laneW - nw) / 2;
          this.drawNote(c, x, y - nh / 2, nw, nh, th, n.double, LANE_KEYS[n.lane]);
        }
      }

      /* 판정선 — 박자마다 빛남 */
      c.save();
      c.shadowColor = hexA(th.line, 0.9);
      c.shadowBlur = 12 + pulse * 26;
      c.fillStyle = hexA(th.line, 0.78 + pulse * 0.22);
      const lh = 4 + pulse * 5;
      roundRect(c, g.left - 6, g.lineY - lh / 2, g.hw + 12, lh, lh / 2);
      c.fill();
      c.restore();

      /* 콤보 */
      if (st.combo >= 2 && (st.phase === 'play' || st.phase === 'count')) {
        const age = Math.max(0, t - st.lastHitAt);
        const k = Math.min(1, age * 7);
        const size = Math.round(PG.clamp(g.laneW * 1.02, 22, 68) * (1 + (1 - k) * 0.16));
        const cx = W / 2, cy = g.lineY - g.laneW * 1.82;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 ' + size + 'px ' + FONT;
        c.fillStyle = hexA(th.note2, 0.96);
        c.shadowColor = hexA(th.glow, 0.9);
        c.shadowBlur = 18;
        c.fillText(String(st.combo), cx, cy);
        c.shadowBlur = 0;
        c.font = '900 ' + Math.round(size * 0.24) + 'px ' + FONT;
        c.fillStyle = hexA(th.note2, 0.8);
        c.fillText('COMBO', cx, cy - size * 0.74);
        c.restore();
      }

      /* 판정 글자·레이저 */
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i];
        const age = t - f.at;
        if (age > 0.6) { this.fx.splice(i, 1); continue; }
        const a = 1 - age / 0.6;
        const lx = g.left + f.lane * g.laneW;
        if (f.kind !== 'miss') {
          c.fillStyle = hexA(th.line, 0.16 * a);
          c.fillRect(lx, 0, g.laneW, g.lineY);
          c.strokeStyle = hexA(th.line, 0.7 * a);
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(lx + g.laneW / 2, g.lineY, 18 + age * 150, 0, Math.PI * 2);
          c.stroke();
        }
      }
      /* 판정 문구 (하나만 — 가장 최근) */
      const last = this.fx[this.fx.length - 1];
      if (last && t - last.at < 0.55) {
        const age = t - last.at;
        const a = 1 - age / 0.55;
        const col = last.kind === 'perfect' ? '#FFD93B' : last.kind === 'good' ? '#6FE3FF' : '#FF8F8F';
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.globalAlpha = Math.min(1, a * 1.6);
        c.font = '900 ' + Math.round(PG.clamp(g.laneW * 0.44, 15, 32)) + 'px ' + FONT;
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(20,6,30,.55)';
        c.strokeText(last.text, W / 2, g.lineY - g.laneW * 0.86 - age * 26);
        c.fillStyle = col;
        c.shadowColor = col;
        c.shadowBlur = 12;
        c.fillText(last.text, W / 2, g.lineY - g.laneW * 0.86 - age * 26);
        c.restore();
      }

      /* 레인 플래시 감쇠 */
      for (let i = 0; i < LANE_N; i++) if (this.flash[i] > 0) this.flash[i] = Math.max(0, this.flash[i] - 0.06);

      /* 카운트다운 */
      if (st.phase === 'count') {
        const left = -t;
        const num = Math.ceil(left);
        const frac = 1 - (left - Math.floor(left));
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const size = Math.round(PG.clamp(Math.min(W, H) * 0.24, 60, 180) * (0.85 + frac * 0.25));
        c.globalAlpha = 0.35 + 0.65 * Math.min(1, frac * 2);
        c.font = '900 ' + size + 'px ' + FONT;
        c.fillStyle = hexA(th.line, 0.95);
        c.shadowColor = hexA(th.glow, 0.9);
        c.shadowBlur = 24;
        c.fillText(num > 0 ? String(num) : 'GO!', W / 2, H * 0.42);
        c.shadowBlur = 0;
        c.font = '900 ' + Math.round(size * 0.16) + 'px ' + SANS;
        c.fillStyle = hexA(th.note2, 0.85);
        c.fillText('READY', W / 2, H * 0.42 - size * 0.78);
        c.restore();
      }
      /* 시작 직후 GO! */
      if (st.phase === 'play' && t < 0.7) {
        const a = 1 - t / 0.7;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.globalAlpha = a;
        c.font = '900 ' + Math.round(PG.clamp(Math.min(W, H) * 0.18, 48, 140)) + 'px ' + FONT;
        c.fillStyle = hexA(th.line, 0.95);
        c.fillText('GO!', W / 2, H * 0.40);
        c.restore();
      }

      /* 음소거 안내 — 판정 버튼 위, 가운데 */
      if (!PG.sfx.on && st.phase !== 'idle') {
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.globalAlpha = 0.6;
        c.font = '700 11px ' + SANS;
        c.fillStyle = '#fff';
        c.fillText('🔇 소리가 꺼져 있어요 — 박자 플래시만 보고 플레이해요', W / 2, g.lineY - 8);
        c.restore();
      }
    },

    drawNote(c, x, y, w, h, th, dbl, letter) {
      const gd = c.createLinearGradient(0, y, 0, y + h);
      gd.addColorStop(0, '#FFFFFF');
      gd.addColorStop(0.18, th.note2);
      gd.addColorStop(0.62, th.note);
      gd.addColorStop(1, th.glow);
      c.save();
      c.shadowColor = hexA(th.glow, 0.9);
      c.shadowBlur = 14;
      roundRect(c, x, y, w, h, Math.min(h * 0.42, 12));
      c.fillStyle = gd;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(255,255,255,.85)';
      c.stroke();
      c.restore();
      /* 윗면 하이라이트 */
      c.fillStyle = 'rgba(255,255,255,.55)';
      roundRect(c, x + w * 0.10, y + h * 0.16, w * 0.80, h * 0.22, h * 0.12);
      c.fill();
      /* 노트 가운데에 누를 키 글자를 써서 초등학생도 바로 알아보게 */
      if (letter && h >= 15) {
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 ' + Math.round(h * 0.62) + 'px ' + FONT;
        c.fillStyle = 'rgba(58,14,48,.66)';
        c.fillText(letter, x + w / 2, y + h * 0.60);
        c.restore();
      }
      if (dbl) {
        c.strokeStyle = 'rgba(255,255,255,.9)';
        c.lineWidth = 2;
        roundRect(c, x + 2, y + 2, w - 4, h - 4, Math.min(h * 0.36, 10));
        c.stroke();
      }
    },

    /* 테스트·점검용 상태 */
    state() {
      const st = this.st || {};
      const acc = this.accuracy();
      return {
        song: st.song ? st.song.id : null,
        title: st.song ? st.song.title : null,
        diff: st.diff, phase: st.phase,
        playing: st.phase === 'play',
        total: (st.chart || []).length,
        judged: (st.judged || []).filter(Boolean).length,
        perfect: st.perfect || 0, good: st.good || 0, miss: st.miss || 0,
        combo: st.combo || 0, maxCombo: st.maxCombo || 0, score: st.score || 0,
        accuracy: +acc.toFixed(1), grade: this.grade(acc),
        time: +(this.now()).toFixed(3),
        lanes: LANE_N,
        keys: LANE_KEYS.slice(),
        audio: !!(Mus.onSong && Mus.ctx),
        audioNodes: Mus.live.length,
        level: +Mus.level().toFixed(4),
        raf: !!this.raf,
        chart: (st.chart || []).slice(0, 8).map(n => ({ t: +n.t.toFixed(2), lane: n.lane }))
      };
    }
  };

  /* 노래 목록 (허브/안내용) */
  G.songs = SONGS;
})();
