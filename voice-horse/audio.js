/* ══════════════════════════════════════════════════════════════════════
   HorseAudio — 『모두의 경마』 진행자(노트북) 전용 사운드
   · 외부 음원 파일 없음 · Web Audio 합성 (강연장에서 파일 로딩 실패 없음)
   · lobby : 입장 대기 — 경기장 관중 웅성거림 + 경쾌한 팡파르풍 BGM
   · race  : 질주 — 빠른 갤럽 리듬 + 말발굽 소리 + 브라스 스타브
   · end   : 종료 — 음악 정지(결과 버튼에서 팡파르/코믹 효과음)
   · SFX   : 카운트다운 비프, 출발 총성, 말발굽, 팡파르, 코믹, 환호
   · 음악 버스 / 효과음 버스를 분리해 말발굽이 음악을 덮지 않게 한다.
   ══════════════════════════════════════════════════════════════════════ */
window.HorseAudio = (function () {
  let ctx = null, master = null, comp = null, musicBus = null, sfxBus = null;
  let muted = false, vol = 0.8;
  let mode = "off", timer = null, step = 0, nextT = 0, tempo = 1;
  let crowdSrc = null, crowdGain = null, crowdLfo = null;

  /* ── 공통 음원 ─────────────────────────────────────────── */
  function noiseBuf(dur, decay) {
    const len = Math.ceil(ctx.sampleRate * dur);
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
    o.start(t); o.stop(t + dur + 0.03);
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
    o.start(t); o.stop(t + dur + 0.03);
  }
  function kick(t, gain) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.16);
    g.gain.setValueAtTime(gain || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.22);
  }
  function hat(t, gain) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.05, 2);
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7600;
    const g = ctx.createGain(); g.gain.value = gain || 0.02;
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t);
  }
  function clop(t, gain) {
    /* 말발굽 한 번 — 짧은 나무 두드림 */
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.055, 3);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1350; f.Q.value = 2.2;
    const g = ctx.createGain(); g.gain.value = gain || 0.09;
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
    toneAt(230, t, 0.05, "triangle", (gain || 0.09) * 0.7, sfxBus);
  }
  function noiseSweep(t, dur, gain, f0, f1, dest) {
    if (!ctx || muted) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(dur, 1.6);
    const f = ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(f0 || 1800, t);
    f.frequency.exponentialRampToValueAtTime(f1 || 240, t + dur);
    const g = ctx.createGain(); g.gain.value = gain || 0.1;
    s.connect(f); f.connect(g); g.connect(dest || sfxBus); s.start(t); s.stop(t + dur);
  }

  /* ── 패턴 ──────────────────────────────────────────────── */
  const PATTERNS = {
    /* 입장 대기 — 경기장 분위기 + 경쾌한 멜로디 (C장조) */
    lobby: {
      bpm: 116, len: 32,
      play: function (i, t) {
        const root = 261.63;
        const mel = [0, 4, 7, 12, 7, 4, 9, 7,  5, 9, 12, 16, 12, 9, 7, 4,
                     0, 4, 7, 12, 14, 12, 9, 7,  5, 4, 2, 4, 7, 9, 7, 4];
        const n = mel[i] != null ? mel[i] : 0;
        toneAt(root * Math.pow(2, n / 12), t, 0.19, "triangle", 0.07, musicBus);
        if (i % 4 === 0) toneAt(root / 2 * Math.pow(2, (i % 8 === 0 ? 0 : 7) / 12), t, 0.3, "sine", 0.075, musicBus);
        if (i % 4 === 0) kick(t, 0.14);
        if (i % 4 === 2) hat(t, 0.026);
        if (i % 8 === 6) toneAt(root * 2 * Math.pow(2, (n + 12) / 12), t + 0.05, 0.11, "sine", 0.025, musicBus);
      }
    },
    /* 질주 — 갤럽 4박 + 베이스 + 브라스 스타브 */
    race: {
      bpm: 152, len: 16,
      play: function (i, t) {
        const root = 110;
        /* 갤럽: 이 박 안에서 말발굽 4번 (다-다-다-둥) */
        const q = (60 / (152 * tempo)) / 4;
        clop(t, 0.055); clop(t + q * 0.5, 0.035); clop(t + q * 1.0, 0.04); clop(t + q * 1.5, 0.075);
        if (i % 4 === 0) kick(t, 0.2);
        if (i % 2 === 1) hat(t, 0.02);
        const bass = [0, 0, 3, 3, 5, 5, 7, 7, 0, 0, 3, 3, 5, 7, 10, 7];
        toneAt(root * Math.pow(2, bass[i % 16] / 12), t, 0.2, "sawtooth", 0.07, musicBus);
        if (i % 8 === 2 || i % 8 === 6) {
          [0, 4, 7].forEach(function (s) {
            toneAt(root * 4 * Math.pow(2, s / 12), t, 0.13, "square", 0.026, musicBus);
          });
        }
        if (i % 4 === 3) toneAt(root * 6, t, 0.09, "triangle", 0.022, musicBus);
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
    comp.threshold.value = -15; comp.ratio.value = 4;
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
    master.gain.setTargetAtTime(m * 0.5, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(m * 0.62, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(m * 1.0, ctx.currentTime, 0.05);
    if (crowdGain) crowdGain.gain.setTargetAtTime((muted ? 0 : m) * 0.055, ctx.currentTime, 0.2);
  }

  function crowdOn() {
    if (!ctx || crowdSrc) return;
    crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = noiseBuf(4, 0);
    crowdSrc.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 720; f.Q.value = 0.55;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = (muted ? 0 : vol) * 0.055;
    /* 관중 웅성거림의 느린 출렁임 */
    crowdLfo = ctx.createOscillator(); crowdLfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.022;
    crowdLfo.connect(lfoGain); lfoGain.connect(crowdGain.gain);
    crowdSrc.connect(f); f.connect(crowdGain); crowdGain.connect(master);
    crowdSrc.start(); crowdLfo.start();
  }
  function crowdOff() {
    try { if (crowdSrc) { crowdSrc.stop(); crowdSrc.disconnect(); } } catch (e) {}
    try { if (crowdLfo) { crowdLfo.stop(); crowdLfo.disconnect(); } } catch (e) {}
    crowdSrc = null; crowdLfo = null; crowdGain = null;
  }

  function tick() {
    if (!ctx || mode === "off" || mode === "end") return;
    const P = PATTERNS[mode];
    if (!P) return;
    const stepDur = 60 / (P.bpm * tempo) / 4;
    while (nextT < ctx.currentTime + 0.15) {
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
    nextT = ctx.currentTime + 0.08;
    if (timer) { clearInterval(timer); timer = null; }
    if (m === "lobby") { crowdOn(); timer = setInterval(tick, 40); tick(); }
    else if (m === "race") { crowdOn(); if (crowdGain) crowdGain.gain.setTargetAtTime((muted ? 0 : vol) * 0.03, ctx.currentTime, 0.3); timer = setInterval(tick, 40); tick(); }
    else { crowdOff(); }
  }

  /* ── 효과음 ────────────────────────────────────────────── */
  const sfx = {
    countdown: function (n) {
      if (!ctx) return;
      const t = ctx.currentTime;
      toneAt(n > 0 ? 680 : 940, t, n > 0 ? 0.15 : 0.34, "square", 0.07, sfxBus);
      if (n === 0) toneAt(1410, t + 0.02, 0.3, "triangle", 0.045, sfxBus);
    },
    gun: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 0.32, 0.3, 5200, 260, sfxBus);
      toneAt(120, t, 0.26, "sine", 0.2, sfxBus);
      toneAt(70, t + 0.01, 0.3, "sine", 0.16, sfxBus);
    },
    hoof: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      clop(t, 0.075); clop(t + 0.09, 0.05);
    },
    cheer: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 1.1, 0.12, 1200, 900, sfxBus);
      toneAt(880, t + 0.05, 0.5, "triangle", 0.03, sfxBus);
    },
    fanfare: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      /* 팡파르: 솔-도-미-솔-도 상승 + 마지막 화음 */
      const seq = [7, 12, 16, 19, 24];
      seq.forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, s / 12), t + i * 0.11, 0.4, "square", 0.055, sfxBus);
        toneAt(261.63 * Math.pow(2, s / 12) * 2, t + i * 0.11, 0.3, "triangle", 0.03, sfxBus);
      });
      [0, 4, 7, 12].forEach(function (s, i) {
        toneAt(261.63 * Math.pow(2, (s + 12) / 12), t + 0.58 + i * 0.012, 1.1, "triangle", 0.05, sfxBus);
      });
      kick(t + 0.58, 0.16);
      noiseSweep(t + 0.5, 0.9, 0.09, 3000, 900, sfxBus);
    },
    comical: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      /* 뿅- 와우와우 (트롬본 움직임) */
      for (let i = 0; i < 4; i++) {
        const t0 = t + i * 0.17;
        glide(330 - i * 26, 250 - i * 26, t0, 0.16, "sawtooth", 0.06, sfxBus);
        glide(328 - i * 26, 252 - i * 26, t0, 0.16, "square", 0.03, sfxBus);
      }
      glide(240, 96, t + 0.68, 0.6, "triangle", 0.07, sfxBus);
      toneAt(196, t + 0.02, 0.1, "triangle", 0.05, sfxBus);
    },
    whistle: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      glide(2200, 2600, t, 0.12, "sine", 0.045, sfxBus);
      glide(2400, 2000, t + 0.13, 0.14, "sine", 0.04, sfxBus);
    },
    finish: function () {
      if (!ctx) return;
      const t = ctx.currentTime;
      noiseSweep(t, 0.5, 0.16, 3400, 700, sfxBus);
      [0, 7, 12].forEach(function (s, i) {
        toneAt(392 * Math.pow(2, s / 12), t + i * 0.05, 0.5, "triangle", 0.06, sfxBus);
      });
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
    setVolume: function (v) { vol = Math.max(0, Math.min(1, v || 0)); applyGain(); },
    getVolume: function () { return vol; },
    setMuted: function (m) { muted = !!m; applyGain(); },
    isMuted: function () { return muted; },
    setTempo: function (v) { tempo = Math.max(0.8, Math.min(1.4, v || 1)); },
    sfx: sfx,
    ready: function () { return !!ctx; },
    state: function () { return ctx ? ctx.state : "none"; }
  };
})();
