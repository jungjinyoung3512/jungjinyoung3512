/* ══════════════════════════════════════════════════════════════════
   BXAudio — 박스 쌓기 60초 전용 사운드 (외부 음원 파일 없음 · Web Audio 합성)
   · lobby : 입장·대기 음악 (느린 아르페지오)
   · play  : 게임 중 음악 (밝고 가벼운 비트) — 높이·속도에 따라 템포 상승
   · tense : 긴박 구간 (박스 낙하·탑 위기) — 단조·빠른 템포
   · end   : 종료 징글 (성공/붕괴) · 결과 음악
   · SFX   : 착지(thud), 놓침, 붕괴, 카운트다운 비프, 신기록
   음악 버스와 효과음 버스를 분리해 음악이 게임 판단을 방해하지 않게 한다.
   ══════════════════════════════════════════════════════════════════ */
window.BXAudio = (function () {
  let ctx = null, master = null, comp = null, musicBus = null, sfxBus = null;
  let muted = false, vol = 0.7;            // 기본 음량: 강연장 스피커에서도 들리는 '조금 크게'
  let mode = "off", timer = null, step = 0, nextT = 0, tempo = 1, tension = 0, useTense = false;

  /* ── 패턴 ───────────────────────────────────────────── */
  const PATTERNS = {
    /* 입장·대기: 신나고 귀여운 통통 튀는 멜로디 */
    lobby: {
      bpm: 108, len: 32,
      play: function (i, t) {
        const root = 261.63;                        // C4
        const mel = [0, 4, 7, 12, 7, 4, 0, 7,  9, 7, 4, 0, 4, 7, 12, 16,
                     12, 7, 4, 0, 4, 7, 9, 12,  7, 4, 0, 4, 7, 12, 7, 4];
        const n = mel[i] != null ? mel[i] : 0;
        tone(root * Math.pow(2, n / 12), t, 0.17, "triangle", 0.075, musicBus);
        if (i % 4 === 0) tone(root / 2 * Math.pow(2, (i % 8 === 0 ? 0 : 7) / 12), t, 0.26, "sine", 0.06, musicBus);
        if (i % 2 === 1) hat(t, 0.012);
        if (i % 8 === 4) tone(root * 2 * Math.pow(2, (n + 12) / 12), t + 0.06, 0.10, "sine", 0.028, musicBus);
      }
    },
    play: {
      bpm: 126, len: 16,
      play: function (i, t) {
        const root = 110;
        if (i % 4 === 0) kick(t, 0.19);
        if (i % 4 === 2) hat(t, 0.032);
        if (i % 2 === 1) hat(t, 0.018);
        if (i % 8 === 0) tone(root, t, 0.32, "sawtooth", 0.062, musicBus);
        if (i % 8 === 3) tone(root * 1.498, t, 0.24, "square", 0.034, musicBus);
        if (i % 8 === 6) tone(root * 2, t, 0.22, "square", 0.032, musicBus);
        const mel = [0, 3, 7, 10, 12, 10, 7, 3];
        if (i % 2 === 0) tone(root * 4 * Math.pow(2, mel[(i / 2) % 8] / 12), t, 0.16, "triangle", 0.028, musicBus);
      }
    },
    tense: {
      bpm: 152, len: 16,
      play: function (i, t) {
        const root = 98;                       // G2 — 단조
        if (i % 2 === 0) kick(t, 0.21);
        hat(t, i % 4 === 2 ? 0.036 : 0.022);
        const bass = [0, 0, 1, 0, 6, 0, 1, 0];
        if (i % 2 === 0) tone(root * Math.pow(2, bass[(i / 2) % 8] / 12), t, 0.18, "sawtooth", 0.075, musicBus);
        if (i % 4 === 0) tone(root * 2 * 1.06, t, 0.5, "triangle", 0.05, musicBus);   // 단2도 불협
        if (i % 8 === 7) tone(root * 4 * 1.059, t, 0.2, "square", 0.04, musicBus);
      }
    }
  };

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    master.connect(comp); comp.connect(ctx.destination);
    master.gain.value = 0;
    applyGain();
    return ctx;
  }
  function applyGain() {
    if (!ctx || !master) return;
    const m = muted ? 0 : vol;
    master.gain.setTargetAtTime(m * 0.42, ctx.currentTime, 0.05);   // 전체
    musicBus.gain.setTargetAtTime(m * 0.55, ctx.currentTime, 0.05); // 음악은 한 단계 낮게
    sfxBus.gain.setTargetAtTime(m * 1.0, ctx.currentTime, 0.05);    // 효과음은 또렷하게
  }
  function unlock() {
    init();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    applyGain();
  }
  function setVolume(v) { vol = Math.max(0, Math.min(1, v || 0)); applyGain(); }
  function getVolume() { return vol; }
  function setMuted(m) { muted = !!m; applyGain(); }
  function isMuted() { return muted; }
  function setTempo(v) { tempo = Math.max(0.75, Math.min(1.7, v || 1)); }
  function setTension(k) { tension = Math.max(0, Math.min(1, k || 0)); }

  function tone(freq, t, dur, type, gain, dest) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || musicBus);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function kick(t, gain) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(152, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    g.gain.setValueAtTime(gain || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.22);
  }
  function hat(t, gain) {
    if (!ctx || muted) return;
    const len = 0.05;
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7200;
    const g = ctx.createGain(); g.gain.value = gain || 0.022;
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t);
  }
  function noiseSweep(t, dur, gain, f0, f1) {
    if (!ctx || muted) return;
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.4);
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(f0 || 1600, t);
    f.frequency.exponentialRampToValueAtTime(f1 || 240, t + dur);
    const g = ctx.createGain(); g.gain.value = gain || 0.1;
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur);
  }

  function tick() {
    if (!ctx || mode === "off" || mode === "end") return;
    const tenseNow = mode === "play" && (tension > 0.5 || useTense);
    const P = tenseNow ? PATTERNS.tense : PATTERNS[mode];
    if (!P) return;
    const stepDur = 60 / (P.bpm * tempo) / 4;
    while (nextT < ctx.currentTime + 0.14) {
      if (!muted) P.play(step, nextT);
      nextT += stepDur;
      step = (step + 1) % P.len;
    }
  }

  function setMode(m) {
    if (m === mode) return;
    if (!ctx) init();
    if (!ctx) return;
    mode = m;
    step = 0;
    nextT = ctx.currentTime + 0.06;
    if (timer) { clearInterval(timer); timer = null; }
    if (m === "lobby" || m === "play") { timer = setInterval(tick, 40); tick(); }
  }

  /* ── 효과음 (음악과 다른 버스) ───────────────────────── */
  const sfx = {
    land: function (height) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const base = 150 + Math.min(90, (height || 0) * 4);
      tone(base, t, 0.13, "sine", 0.12, sfxBus);
      tone(base * 2.02, t + 0.005, 0.08, "triangle", 0.042, sfxBus);
      noiseSweep(t, 0.09, 0.05, 900, 200);
    },
    miss: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone(330, t, 0.16, "sine", 0.06, sfxBus);
      tone(247, t + 0.1, 0.22, "sine", 0.05, sfxBus);
    },
    wobble: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone(196, t, 0.3, "triangle", 0.05, sfxBus);
      tone(207.6, t, 0.3, "triangle", 0.045, sfxBus);
    },
    collapse: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 0.85, 0.18, 2400, 120);
      [0, 0.12, 0.26, 0.44].forEach(function (d, i) {
        tone(220 - i * 26, t + d, 0.34, "triangle", 0.075, sfxBus);
      });
    },
    countdown: function (n) {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone(n > 0 ? 620 : 900, t, n > 0 ? 0.14 : 0.32, "square", 0.065, sfxBus);
    },
    start: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      [0, 4, 7, 12].forEach(function (s, i) {
        tone(523.25 * Math.pow(2, s / 12), t + i * 0.07, 0.36, "triangle", 0.07, sfxBus);
      });
    },
    win: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      [0, 4, 7, 12, 16, 19].forEach(function (s, i) {
        tone(392 * Math.pow(2, s / 12), t + i * 0.11, 0.5, "triangle", 0.075, sfxBus);
      });
    },
    lose: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      [7, 3, 0, -5].forEach(function (s, i) {
        tone(392 * Math.pow(2, s / 12), t + i * 0.16, 0.55, "triangle", 0.07, sfxBus);
      });
    },
    record: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone(880, t, 0.16, "square", 0.06, sfxBus);
      tone(1174, t + 0.11, 0.28, "square", 0.055, sfxBus);
    }
  };

  return {
    unlock: unlock,
    setMode: setMode,
    setTempo: setTempo,
    setTension: setTension,
    setVolume: setVolume,
    getVolume: getVolume,
    setMuted: setMuted,
    isMuted: isMuted,
    sfx: sfx,
    ready: function () { return !!ctx; }
  };
})();
