/* ══════════════════════════════════════════════════════════════════════
   🎡 대형 3D 룰렛 — 사운드 엔진 (Web Audio · 진행자 노트북 전용)
   · 회전 BGM : 박진감 드럼 + 베이스 + 신스 아르페지오 + 상승 라이저
   · 핀 틱틱 : 칸이 포인터를 지날 때마다
   · 당첨 팡파르 : 금관 화음 + 팀파니 + 심벌
   · 강연장 스피커에서 크게 들리도록 DynamicsCompressor + 높은 마스터 게인
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  var ctx = null, comp = null, master = null, bgmBus = null, sfxBus = null;
  var soundOn = true;
  var bgmPlaying = false, bgmTimer = null, nextTime = 0, step = 0, bgmStartedAt = 0;
  var BPM = 136, SPB = 60 / BPM, STEP = SPB / 4;   /* 16분음표 · 긴장 서바이벌 템포 */
  var LOUD_MASTER = 2.65;                           /* 마스터 게인 — 크게 */
  var baseGain = 1.0;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    /* 마스터 체인: 소스 → comp → master → 출력 */
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -19;
    comp.knee.value = 3;
    comp.ratio.value = 9;
    comp.attack.value = 0.003;
    comp.release.value = 0.16;

    master = ctx.createGain();
    master.gain.value = LOUD_MASTER;

    /* 리미터 역할 한 번 더 */
    var limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;

    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.72;
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.95;

    bgmBus.connect(comp);
    sfxBus.connect(comp);
    comp.connect(limiter);
    limiter.connect(master);
    master.connect(ctx.destination);

    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function envGain(t0, peak, dur, curve) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    return g;
  }

  function noiseBuffer(sec) {
    var len = Math.floor(ctx.sampleRate * sec);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  var NOISE = null;
  function noise(sec) { if (!NOISE) NOISE = noiseBuffer(Math.max(2.0, sec || 2)); return NOISE; }

  /* ── 악기 ─────────────────────────────────────────────────────── */
  function kick(t, gain, bus) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.30);
    o.connect(g); g.connect(bus || bgmBus);
    o.start(t); o.stop(t + 0.34);
    /* 클릭 */
    var n = ctx.createBufferSource(); n.buffer = noise();
    var nf = ctx.createBiquadFilter(); nf.type = "lowpass"; nf.frequency.value = 1800;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.10, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    n.connect(nf); nf.connect(ng); ng.connect(bus || bgmBus);
    n.start(t); n.stop(t + 0.05);
  }

  function snare(t, gain) {
    var n = ctx.createBufferSource(); n.buffer = noise();
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.9;
    var g = envGain(t, gain, 0.19);
    n.connect(f); f.connect(g); g.connect(bgmBus);
    n.start(t); n.stop(t + 0.21);
    var o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 190;
    var og = envGain(t, gain * 0.55, 0.09);
    o.connect(og); og.connect(bgmBus); o.start(t); o.stop(t + 0.1);
  }

  function hat(t, gain, open) {
    var n = ctx.createBufferSource(); n.buffer = noise();
    var f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7200;
    var g = envGain(t, gain, open ? 0.16 : 0.045);
    n.connect(f); f.connect(g); g.connect(bgmBus);
    n.start(t); n.stop(t + (open ? 0.18 : 0.06));
  }

  function bass(t, freq, dur, gain) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = freq;
    f.type = "lowpass"; f.frequency.setValueAtTime(420, t);
    f.frequency.exponentialRampToValueAtTime(190, t + dur * 0.9);
    f.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bgmBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function arp(t, freq, dur, gain) {
    var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = "square"; o.frequency.value = freq;
    f.type = "lowpass"; f.frequency.value = 2600; f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bgmBus);
    o.start(t); o.stop(t + dur + 0.01);
    var o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = "triangle"; o2.frequency.value = freq * 2;
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(gain * 0.5, t + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.8);
    o2.connect(g2); g2.connect(bgmBus); o2.start(t); o2.stop(t + dur);
  }

  function riser(t, dur) {
    var n = ctx.createBufferSource(); n.buffer = noise(2.2);
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 3.2;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(5200, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(bgmBus);
    n.start(t); n.stop(t + dur + 0.05);
  }

  function clockTick(t, accent, gain) {
    var n = ctx.createBufferSource(); n.buffer = noise();
    var f = ctx.createBiquadFilter(); f.type = "bandpass";
    f.frequency.value = accent ? 2900 : 2100; f.Q.value = 5.5;
    var g = envGain(t, gain, 0.035);
    n.connect(f); f.connect(g); g.connect(bgmBus);
    n.start(t); n.stop(t + 0.045);
  }

  function tensionPulse(t, freq, dur, gain, bright) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator();
    var f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = freq;
    o2.type = "sawtooth"; o2.frequency.value = freq * 1.007; /* 약간의 디튠으로 서스펜스 */
    f.type = "lowpass";
    f.frequency.setValueAtTime(600 + bright * 2200, t);
    f.frequency.exponentialRampToValueAtTime(280 + bright * 900, t + dur);
    f.Q.value = 4.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(bgmBus);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  /* ── 4마디 긴장감 서바이벌 루프 (D Phrygian / 반음계 서스펜스) ── */
  var ROOTS = [36.71, 38.89, 36.71, 34.65];    /* D1 · Eb1 · D1 · C#1 */
  var TENSION_NOTES = [
    [146.83, 155.56, 220.00, 233.08],          /* D3 Eb3 A3 Bb3 */
    [155.56, 174.61, 233.08, 261.63],          /* Eb3 F3 Bb3 C4 */
    [146.83, 164.81, 220.00, 277.18],          /* D3 E3 A3 C#4 */
    [138.59, 174.61, 207.65, 293.66]           /* C#3 F3 G#3 D4 */
  ];

  function scheduleStep(t, s) {
    var prog = bgmStartedAt ? Math.max(0, Math.min(1, (t - bgmStartedAt) / 10.5)) : 0;
    var bar = Math.floor(s / 16) % 4;
    var inBar = s % 16;
    var root = ROOTS[bar];

    /* 심장박동 더블 킥 (두-둠... 두-둠...) — 후반부일수록 묵직하게 */
    if (inBar === 0 || inBar === 2 || inBar === 8 || inBar === 10) {
      var kGain = (inBar === 0 || inBar === 8) ? (0.85 + prog * 0.25) : (0.52 + prog * 0.22);
      kick(t, kGain);
    }
    /* 긴장 스네어 롤 (후반부에 점점 촘촘해짐) */
    if (inBar === 4 || inBar === 12) snare(t, 0.28 + prog * 0.18);
    if (prog > 0.55 && (inBar === 14 || inBar === 15)) snare(t, 0.20 + prog * 0.22);

    /* 16분음표 타이머 틱 (똑-딱-똑-딱) */
    clockTick(t, inBar % 4 === 0, (inBar % 2 === 0 ? 0.14 : 0.08) + prog * 0.08);
    if (inBar % 2 === 1) hat(t, 0.035 + prog * 0.04, false);

    /* 반음계 저음 베이스 펄스 */
    if (inBar % 2 === 0) {
      var bn = root * (inBar === 14 ? 1.06 : 1);
      bass(t, bn, STEP * 1.6, 0.52 + prog * 0.15);
    }

    /* 시간이 갈수록 반음 위로 조여오는 서스펜스 신스 */
    var tn = TENSION_NOTES[bar];
    var pitchBoost = prog > 0.65 ? 2.0 : 1.0;
    if (inBar % 2 === 0) {
      var note = tn[(inBar / 2) % 4] * pitchBoost;
      tensionPulse(t, note, STEP * 1.45, 0.09 + prog * 0.06, prog);
    }

    /* 고조 라이저 */
    if (s % 32 === 16) riser(t, STEP * 16);
  }

  function scheduler() {
    if (!ctx || !bgmPlaying) return;
    var horizon = now() + 0.14;
    while (nextTime < horizon) {
      try { scheduleStep(nextTime, step); } catch (e) {}
      nextTime += STEP;
      step++;
    }
  }

  /* ── 공개 API ─────────────────────────────────────────────────── */
  var api = {
    unlock: function () {
      var c = ensure();
      if (!c) return false;
      if (c.state === "suspended") c.resume();
      return true;
    },
    isOn: function () { return soundOn; },
    setSound: function (on) {
      soundOn = !!on;
      if (!soundOn) api.stopBgm();
      if (ctx && master) master.gain.value = soundOn ? LOUD_MASTER : 0.0001;
      return soundOn;
    },
    setVolume: function (v) {
      baseGain = Math.max(0.1, Math.min(1.6, v));
      if (ctx && master && soundOn) master.gain.value = LOUD_MASTER * baseGain;
    },

    tick: function (strong) {
      if (!soundOn) return;
      var c = ensure(); if (!c) return;
      var t = now();
      if (api._lastTick && t - api._lastTick < 0.024) return;   /* 초당 ~40회 상한 */
      api._lastTick = t;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(strong ? 0.44 : 0.30, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      /* 클릭 노이즈 */
      var n = ctx.createBufferSource(); n.buffer = noise();
      var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3400; f.Q.value = 4;
      n.connect(f); f.connect(g); g.connect(sfxBus);
      n.start(t); n.stop(t + 0.05);
      /* 짧은 톤 */
      var o = ctx.createOscillator(); o.type = "square"; o.frequency.setValueAtTime(1750, t);
      o.frequency.exponentialRampToValueAtTime(950, t + 0.03);
      var g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.22, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      o.connect(g2); g2.connect(sfxBus); o.start(t); o.stop(t + 0.04);
    },

    whoosh: function () {
      if (!soundOn) return;
      var c = ensure(); if (!c) return;
      var t = now();
      var n = ctx.createBufferSource(); n.buffer = noise(2.4);
      var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.4;
      f.frequency.setValueAtTime(360, t);
      f.frequency.exponentialRampToValueAtTime(4200, t + 1.15);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      n.connect(f); f.connect(g); g.connect(sfxBus);
      n.start(t); n.stop(t + 1.3);
    },

    startBgm: function () {
      if (!soundOn) return;
      var c = ensure(); if (!c) return;
      if (bgmPlaying) return;
      bgmPlaying = true;
      step = 0;
      bgmStartedAt = now();
      nextTime = bgmStartedAt + 0.06;
      bgmBus.gain.cancelScheduledValues(now());
      bgmBus.gain.setValueAtTime(0.0001, now());
      bgmBus.gain.exponentialRampToValueAtTime(0.78, now() + 0.35);
      scheduler();
      clearInterval(bgmTimer);
      bgmTimer = setInterval(scheduler, 25);
    },

    stopBgm: function (fade) {
      if (!ctx) return;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      bgmPlaying = false;
      if (bgmBus) {
        var t = now();
        bgmBus.gain.cancelScheduledValues(t);
        bgmBus.gain.setValueAtTime(bgmBus.gain.value || 0.78, t);
        bgmBus.gain.exponentialRampToValueAtTime(0.0001, t + (fade || 0.16));
      }
    },

    fanfare: function () {
      if (!soundOn) return;
      var c = ensure(); if (!c) return;
      var t = now() + 0.02;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      /* 금관 화음 3연타 */
      for (var r = 0; r < 3; r++) {
        var tt = t + r * 0.16;
        for (var i = 0; i < notes.length; i++) {
          var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
          o.type = r === 2 ? "square" : "sawtooth";
          o.frequency.value = notes[i] * (r === 2 ? 1 : 1);
          f.type = "lowpass"; f.frequency.setValueAtTime(4200, tt);
          f.frequency.exponentialRampToValueAtTime(2200, tt + 0.5);
          g.gain.setValueAtTime(0.0001, tt);
          g.gain.exponentialRampToValueAtTime(0.17, tt + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, tt + (r === 2 ? 1.5 : 0.3));
          o.connect(f); f.connect(g); g.connect(sfxBus);
          o.start(tt); o.stop(tt + 1.6);
        }
      }
      /* 팀파니 */
      [0, 0.32, 0.64].forEach(function (d, k) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(k === 2 ? 98 : 130, t + d);
        o.frequency.exponentialRampToValueAtTime(k === 2 ? 70 : 82, t + d + 0.4);
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.55, t + d + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + (k === 2 ? 1.1 : 0.4));
        o.connect(g); g.connect(sfxBus);
        o.start(t + d); o.stop(t + d + 1.2);
      });
      /* 심벌 */
      var n = ctx.createBufferSource(); n.buffer = noise(2.4);
      var f2 = ctx.createBiquadFilter(); f2.type = "highpass"; f2.frequency.value = 5200;
      var g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.exponentialRampToValueAtTime(0.28, t + 0.03);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      n.connect(f2); f2.connect(g2); g2.connect(sfxBus);
      n.start(t); n.stop(t + 2.0);

      /* 반짝임 */
      for (var s = 0; s < 14; s++) {
        var st = t + 0.1 + s * 0.055;
        var so = ctx.createOscillator(), sg = ctx.createGain();
        so.type = "triangle";
        so.frequency.value = 1400 + (s % 5) * 420;
        sg.gain.setValueAtTime(0.0001, st);
        sg.gain.exponentialRampToValueAtTime(0.09, st + 0.005);
        sg.gain.exponentialRampToValueAtTime(0.0001, st + 0.22);
        so.connect(sg); sg.connect(sfxBus);
        so.start(st); so.stop(st + 0.24);
      }
    },

    /** 짧은 확인음 */
    blip: function (freq, dur) {
      if (!soundOn) return;
      var c = ensure(); if (!c) return;
      var t = now();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = freq || 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.12));
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + (dur || 0.12) + 0.02);
    },

    suspend: function () { if (ctx && ctx.state === "running") ctx.suspend(); },
    resume: function () { if (ctx && ctx.state === "suspended") ctx.resume(); }
  };

  global.RLAudio = api;
})(window);
