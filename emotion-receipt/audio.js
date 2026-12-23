/* ══════════════════════════════════════════════════════════════════════
   EmoAudio — 『🧾 감정 영수증』 진행자(노트북 · 무대 스피커) 전용 사운드
   · 외부 음원 파일 없음 · Web Audio 합성 (강연장에서 파일 로딩 실패 없음)
   · lobby : 영수증이 발행되는 동안 — 잔잔한 라운지 앰비언스 + 영수증 출력 틱
   · result: 결과 공개 팡파르 · 전액 환불(불꽃 · 재 · 캐시벨 · 도장)
   · SFX   : 영수증 발행 딩, 팡파르, 환불, 도장 쾅, 비프
   · 참가자 폰은 이 파일을 쓰지 않는다(청중 폰 무음).
   ══════════════════════════════════════════════════════════════════════ */
window.EmoAudio = (function () {
  let ctx = null, master = null, comp = null, musicBus = null, sfxBus = null;
  let muted = false, vol = 0.85;
  let mode = "off", timer = null, step = 0, nextT = 0;

  /* ── 공통 음원 ─────────────────────────────────────────── */
  function noiseBuf(dur, decay) {
    const len = Math.max(1, Math.ceil(ctx.sampleRate * dur));
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const v = Math.random() * 2 - 1;
      d[i] = decay ? v * Math.pow(1 - i / len, decay) : v;
    }
    return b;
  }
  function toneAt(freq, t, dur, type, gain, dest) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g); g.connect(dest || musicBus);
    o.start(t); o.stop(t + dur + 0.04);
  }
  function glide(f0, f1, t, dur, type, gain, dest) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.04);
  }
  function kick(t, gain) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.17);
    g.gain.setValueAtTime(gain || 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.24);
  }
  function noiseSweep(t, dur, gain, f0, f1, dest) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(dur, 1.5);
    const f = ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(f0 || 1800, t);
    f.frequency.exponentialRampToValueAtTime(f1 || 240, t + dur);
    const g = ctx.createGain(); g.gain.value = gain || 0.1;
    s.connect(f); f.connect(g); g.connect(dest || sfxBus); s.start(t); s.stop(t + dur);
  }
  function paperTick(t, gain) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.028, 2.2);
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 4200;
    const g = ctx.createGain(); g.gain.value = gain || 0.02;
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t);
  }
  function crackle(t, gain) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.05, 2.4);
    const f = ctx.createBiquadFilter(); f.type = "bandpass";
    f.frequency.value = 1300 + Math.random() * 3200; f.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.value = gain || 0.06;
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
  }
  function cashBell(t) {
    if (!ctx || muted) return;
    [2093, 2637, 3136, 4186].forEach(function (f, i) {
      toneAt(f, t + i * 0.008, 0.42, "sine", 0.035 - i * 0.005, sfxBus);
    });
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.09, 2.6);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 5200; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
  }

  /* ── 배경 패턴 (라운지 앰비언스) ───────────────────────── */
  const CH = [[0, 7, 12, 16], [-2, 5, 10, 14], [-4, 3, 8, 12], [-5, 2, 7, 11]];
  const PATTERNS = {
    lobby: {
      bpm: 72, len: 16,
      play: function (i, t) {
        const root = 174.61;                    /* F3 */
        if (i % 4 === 0) {
          const ch = CH[(i / 4) % CH.length];
          ch.forEach(function (s, k) {
            toneAt(root * Math.pow(2, s / 12), t + k * 0.035, 2.3, "sine", 0.022, musicBus);
          });
          toneAt(root / 2, t, 2.6, "sine", 0.034, musicBus);
        }
        const mel = [12, null, 16, null, 19, null, 16, null, 14, null, 17, null, 19, null, 24, null];
        if (mel[i] != null) toneAt(root * 2 * Math.pow(2, mel[i] / 12), t, 0.45, "triangle", 0.028, musicBus);
        if (i % 4 === 2) paperTick(t, 0.012);
      }
    }
  };

  /* ── 초기화 / 버스 ─────────────────────────────────────── */
  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    master.connect(comp); comp.connect(ctx.destination);
    applyGain();
    return ctx;
  }
  function applyGain() {
    if (!ctx) return;
    const m = muted ? 0 : vol;
    master.gain.setTargetAtTime(m * 0.55, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(m * 0.6, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(m * 1.0, ctx.currentTime, 0.05);
  }
  function tick() {
    if (!ctx || mode === "off" || mode === "result") return;
    const P = PATTERNS[mode];
    if (!P) return;
    const stepDur = 60 / P.bpm / 2;
    while (nextT < ctx.currentTime + 0.16) {
      if (!muted) P.play(step, nextT);
      nextT += stepDur;
      step = (step + 1) % P.len;
    }
  }
  function setMode(m) {
    if (!ctx) init();
    if (!ctx) return;
    if (m === mode) return;
    mode = m; step = 0; nextT = ctx.currentTime + 0.08;
    if (timer) { clearInterval(timer); timer = null; }
    if (m === "lobby") { timer = setInterval(tick, 40); tick(); }
  }

  /* ── 효과음 ────────────────────────────────────────────── */
  const sfx = {
    beep: function (n) {
      if (!ctx) return;
      const t = ctx.currentTime;
      toneAt(n > 0 ? 700 : 1050, t, n > 0 ? 0.14 : 0.26, "square", 0.06, sfxBus);
    },
    ding: function () {
      /* 영수증 한 장 발행 — 프린터 삐 + 종이 스르륵 */
      if (!ctx) return;
      const t = ctx.currentTime;
      toneAt(1318.5, t, 0.08, "sine", 0.05, sfxBus);
      toneAt(1760, t + 0.075, 0.16, "sine", 0.05, sfxBus);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.24, 1.4);
      const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2600;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + 0.02);
      g.gain.linearRampToValueAtTime(0.035, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t + 0.02);
    },
    drumroll: function (sec) {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime, dur = Math.max(0.3, sec || 1.0);
      let t = t0, gap = 0.07;
      while (t < t0 + dur) {
        crackle(t, 0.03 + 0.04 * ((t - t0) / dur));
        t += gap; gap = Math.max(0.025, gap * 0.96);
      }
    },
    fanfare: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      const seq = [7, 12, 16, 19, 24, 19, 24];
      seq.forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, s / 12), t + i * 0.115, 0.42, "square", 0.052, sfxBus);
        toneAt(261.63 * Math.pow(2, s / 12) * 2, t + i * 0.115, 0.32, "triangle", 0.028, sfxBus);
      });
      [0, 4, 7, 12, 16].forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, (s + 12) / 12), t + 0.86 + i * 0.012, 1.25, "triangle", 0.045, sfxBus);
      });
      kick(t + 0.86, 0.2);
      noiseSweep(t + 0.8, 1.0, 0.08, 3200, 900, sfxBus);
    },
    roll: function () {
      if (!ctx) return;
      toneAt(1150, ctx.currentTime, 0.025, "square", 0.015, sfxBus);
    },
    stamp: function (at) {
      if (!ctx) return;
      const t = at || ctx.currentTime;
      glide(130, 44, t, 0.22, "sine", 0.3, sfxBus);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.12, 2.6);
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 700;
      const g = ctx.createGain(); g.gain.value = 0.16;
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
    },
    refund: function () {
      /* 🔥 전액 환불 · 영수증 소각 — 화르륵 + 타닥타닥 + 카-칭 + 도장 쾅 + 환불 완료 차임 */
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 1.3, 0.34, 5400, 180, sfxBus);
      kick(t, 0.34);
      glide(90, 30, t, 0.9, "sine", 0.26, sfxBus);
      for (let i = 0; i < 30; i++) {
        const tt = t + 0.12 + Math.random() * 2.25;
        crackle(tt, 0.035 + Math.random() * 0.055);
      }
      noiseSweep(t + 2.1, 0.5, 0.1, 2400, 300, sfxBus);
      cashBell(t + 0.36);
      sfx.stamp(t + 2.34);
      [0, 4, 7, 12, 16, 19].forEach(function (s, i) {
        toneAt(523.25 * Math.pow(2, s / 12), t + 2.46 + i * 0.075, 0.5, "triangle", 0.05, sfxBus);
      });
      toneAt(1046.5, t + 3.0, 1.1, "sine", 0.04, sfxBus);
    },
    whoosh: function () {
      if (!ctx) return;
      noiseSweep(ctx.currentTime, 0.35, 0.12, 300, 3000, sfxBus);
    }
  };

  return {
    unlock: function () {
      init();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      applyGain();
    },
    setMode: setMode,
    getMode: function () { return mode; },
    setMuted: function (m) { muted = !!m; applyGain(); },
    isMuted: function () { return muted; },
    sfx: sfx,
    ready: function () { return !!ctx; }
  };
})();
