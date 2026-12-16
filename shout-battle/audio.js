/* ══════════════════════════════════════════════════════════════════════
   ShoutAudio — 『함성 데시벨 대결』 진행자(노트북·무대 스피커) 전용 사운드
   · 외부 음원 파일 없음 · Web Audio 합성 (강연장에서 파일 로딩 실패 없음)
   · lobby : 입장 대기 — 관중 웅성거림 + 느린 박자
   · live  : 함성 대결 — 몰아치는 드럼 + 상승 아르페지오 + (함성 크기에 따라 커지는) 관중 함성
   · result: 시상 — 팡파르 · 환호
   · SFX   : 카운트다운 비프, 출발 함성, 초읽기 틱, 드럼롤, 팡파르, 환호
   · 참가자 폰은 이 파일을 쓰지 않는다(청중 폰 무음).
   ══════════════════════════════════════════════════════════════════════ */
window.ShoutAudio = (function () {
  let ctx = null, master = null, comp = null, musicBus = null, sfxBus = null;
  let muted = false, vol = 0.85;
  let mode = "off", timer = null, step = 0, nextT = 0;
  let crowdSrc = null, crowdGain = null, crowdFilter = null, crowdLfo = null;
  let roar = 0, roarTo = 0;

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
    o.type = type || "sawtooth";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || musicBus);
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
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.24);
  }
  function snare(t, gain) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.12, 2.4);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2100; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = gain || 0.09;
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t);
    toneAt(210, t, 0.07, "triangle", (gain || 0.09) * 0.5, musicBus);
  }
  function hat(t, gain) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.045, 2.6);
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 8200;
    const g = ctx.createGain(); g.gain.value = gain || 0.024;
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t);
  }
  function clap(t, gain) {
    if (!ctx || muted) return;
    for (let k = 0; k < 3; k++) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.055, 2.2);
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1650; f.Q.value = 1.4;
      const g = ctx.createGain(); g.gain.value = (gain || 0.05) * (1 - k * 0.22);
      s.connect(f); f.connect(g); g.connect(musicBus); s.start(t + k * 0.012);
    }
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

  /* ── 패턴 ──────────────────────────────────────────────── */
  const PATTERNS = {
    lobby: {
      bpm: 100, len: 16,
      play: function (i, t) {
        const root = 130.81;                     /* C3 */
        if (i % 4 === 0) kick(t, 0.14);
        if (i % 4 === 2) clap(t, 0.035);
        if (i % 2 === 1) hat(t, 0.016);
        const mel = [0, 0, 7, 0, 5, 5, 3, 3, 0, 0, 7, 7, 10, 10, 7, 5];
        toneAt(root * Math.pow(2, mel[i] / 12), t, 0.28, "triangle", 0.045, musicBus);
        if (i % 8 === 0) toneAt(root / 2, t, 0.55, "sine", 0.07, musicBus);
      }
    },
    live: {
      bpm: 152, len: 16,
      play: function (i, t) {
        const root = 110;                        /* A2 */
        kick(t, i % 4 === 0 ? 0.26 : 0.18);
        if (i % 4 === 2) snare(t, 0.085);
        hat(t, i % 2 === 0 ? 0.02 : 0.012);
        const bass = [0, 0, 0, 3, 5, 5, 3, 3, 0, 0, 7, 7, 5, 3, 0, 0];
        toneAt(root * Math.pow(2, bass[i] / 12), t, 0.19, "sawtooth", 0.055, musicBus);
        const arp = [12, 19, 24, 19, 12, 19, 26, 24, 12, 19, 24, 27, 24, 19, 17, 15];
        toneAt(root * 2 * Math.pow(2, arp[i] / 12), t, 0.1, "square", 0.017, musicBus);
        if (i % 8 === 4) clap(t, 0.05);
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
    musicBus.gain.setTargetAtTime(m * 0.62, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(m * 1.0, ctx.currentTime, 0.05);
    if (crowdGain) crowdGain.gain.setTargetAtTime((muted ? 0 : m) * (0.05 + roar * 0.5), ctx.currentTime, 0.25);
  }

  function crowdOn() {
    if (!ctx || crowdSrc) return;
    crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = noiseBuf(3, 0);
    crowdSrc.loop = true;
    crowdFilter = ctx.createBiquadFilter(); crowdFilter.type = "bandpass";
    crowdFilter.frequency.value = 780; crowdFilter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = (muted ? 0 : vol) * (0.05 + roar * 0.5);
    crowdLfo = ctx.createOscillator(); crowdLfo.frequency.value = 0.17;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.02;
    crowdLfo.connect(lfoGain); lfoGain.connect(crowdGain.gain);
    crowdSrc.connect(crowdFilter); crowdFilter.connect(crowdGain); crowdGain.connect(master);
    crowdSrc.start(); crowdLfo.start();
  }
  function crowdOff() {
    try { if (crowdSrc) { crowdSrc.stop(); crowdSrc.disconnect(); } } catch (e) {}
    try { if (crowdLfo) { crowdLfo.stop(); crowdLfo.disconnect(); } } catch (e) {}
    crowdSrc = null; crowdLfo = null; crowdGain = null; crowdFilter = null;
  }

  function tick() {
    if (!ctx || mode === "off" || mode === "result") return;
    const P = PATTERNS[mode];
    if (!P) return;
    const stepDur = 60 / P.bpm / 4;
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
    if (m === "lobby") { crowdOn(); timer = setInterval(tick, 40); tick(); }
    else if (m === "live") { crowdOn(); timer = setInterval(tick, 40); tick(); }
    else { crowdOff(); }
  }

  /* 함성 크기(0~1)에 따라 관중 함성 볼륨이 커진다 — 무대에서 화면과 소리가 같이 터짐 */
  function setRoar(v) {
    roarTo = Math.max(0, Math.min(1, v || 0));
  }
  function swing() {
    roar += (roarTo - roar) * 0.08;
    if (ctx && crowdGain) {
      const m = muted ? 0 : vol;
      crowdGain.gain.setTargetAtTime(m * (0.05 + roar * 0.5), ctx.currentTime, 0.18);
      if (crowdFilter) crowdFilter.frequency.setTargetAtTime(700 + roar * 1100, ctx.currentTime, 0.2);
    }
  }

  /* ── 효과음 ────────────────────────────────────────────── */
  const sfx = {
    beep: function (n) {
      if (!ctx) return;
      const t = ctx.currentTime;
      toneAt(n > 0 ? 700 : 1050, t, n > 0 ? 0.16 : 0.3, "square", 0.07, sfxBus);
      if (n > 0) toneAt(350, t, 0.14, "sine", 0.05, sfxBus);
    },
    start: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 0.5, 0.3, 6000, 400, sfxBus);
      kick(t, 0.3); kick(t + 0.1, 0.2);
      [0, 7, 12, 19].forEach(function (s, i) {
        toneAt(196 * Math.pow(2, s / 12), t + i * 0.02, 0.6, "square", 0.05, sfxBus);
      });
      /* 출발 함성 */
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(1.5, 1.2);
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
    },
    tickUrgent: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      toneAt(1180, t, 0.07, "square", 0.045, sfxBus);
    },
    drumroll: function (sec) {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime, dur = Math.max(0.4, sec || 1.6);
      let t = t0, gap = 0.075;
      while (t < t0 + dur) {
        snare(t, 0.03 + 0.05 * ((t - t0) / dur));
        t += gap; gap = Math.max(0.026, gap * 0.965);
      }
    },
    fanfare: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      const seq = [7, 12, 16, 19, 24, 19, 24];
      seq.forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, s / 12), t + i * 0.115, 0.42, "square", 0.055, sfxBus);
        toneAt(261.63 * Math.pow(2, s / 12) * 2, t + i * 0.115, 0.32, "triangle", 0.028, sfxBus);
      });
      [0, 4, 7, 12, 16].forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, (s + 12) / 12), t + 0.86 + i * 0.012, 1.25, "triangle", 0.045, sfxBus);
      });
      kick(t + 0.86, 0.2);
      noiseSweep(t + 0.8, 1.0, 0.08, 3200, 900, sfxBus);
    },
    cheer: function (strong) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(1.8, 0.9);
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1200; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(strong ? 0.2 : 0.1, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
      toneAt(880, t + 0.04, 0.4, "triangle", 0.03, sfxBus);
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
    setRoar: setRoar,
    swing: swing,
    setVolume: function (v) { vol = Math.max(0, Math.min(1, v || 0)); applyGain(); },
    getVolume: function () { return vol; },
    setMuted: function (m) { muted = !!m; applyGain(); },
    isMuted: function () { return muted; },
    sfx: sfx,
    ready: function () { return !!ctx; },
    state: function () { return ctx ? ctx.state : "none"; }
  };
})();
