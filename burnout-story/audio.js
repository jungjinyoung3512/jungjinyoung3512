/* ══════════════════════════════════════════════════════════════════════════
   StoryAudio — 『오늘도 버티는 나의 하루』 진행자(무대 스피커) 전용 사운드
   · 외부 음원 파일 없음 — Web Audio 합성(강연장에서 로딩 실패 없음)
   · 장면 BGM 모드
       dawn   : 08:40 아침 출근 — 따뜻한 신스/피아노 패드, 84bpm
       tension: 10:30 오전 긴장/갈등 — 낮은 펄스·시계 틱, 98bpm (루트별 조·템포 변화)
       noon   : 12:30 점심 — 숨고르기(밝음) / 과부하(무겁게) 변형
       storm  : 15:20 오후 위기 폭발 — 몰아치는 비트, 124bpm (calm 변형 포함)
       dusk   : 18:40 퇴근길 — 노을빛 미니멀 펄스, 86bpm
       night  : 21:20 밤 집 — 잔잔한 피아노·패드, 66bpm
       hope   : 밤 회복(따뜻한 차) — 72bpm 메이저
       vote   : 🗳️ 투표/선택 대기 — 두근두근 저음 2연타 + 서스펜스 틱/패드
   · 선택 확정/결과 공개/다음 장면 전환 시: sfx.reveal()/sfx.advance() 로
     두근두근을 멈추고 다음 장면의 분위기 BGM 으로 이어진다.
   · 청중 폰(index.html)은 이 파일을 쓰지 않는다 — 청중 폰 무음.
   ══════════════════════════════════════════════════════════════════════════ */
window.StoryAudio = (function () {
  "use strict";

  var ctx = null, master = null, music = null, sfxBus = null, comp = null;
  var muted = false, ready = false;
  var mode = "off", variant = {};
  var timer = null, step = 0, nextT = 0, gen = 0;
  var pending = null;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function now() { return ctx ? ctx.currentTime : 0; }

  function init() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.86;
      comp = ctx.createDynamicsCompressor();
      try {
        comp.threshold.value = -18; comp.knee.value = 20; comp.ratio.value = 5;
        comp.attack.value = 0.004; comp.release.value = 0.22;
      } catch (e) {}
      music = ctx.createGain(); music.gain.value = 1;
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9;
      music.connect(master); sfxBus.connect(master);
      master.connect(comp); comp.connect(ctx.destination);
      ready = true;
      return true;
    } catch (e) { ctx = null; ready = false; return false; }
  }

  function unlock() {
    if (!init()) return;
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    if (pending) { var p = pending; pending = null; setMode(p.mode, p.variant); }
  }

  function setMuted(m) {
    muted = !!m;
    if (!ctx) return;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0.0001 : 0.86, ctx.currentTime, 0.04);
    } catch (e) {}
  }
  function isMuted() { return muted; }

  /* ── 기본 음원 ─────────────────────────────────────────── */
  function env(g, t, a, peak, dur, rel) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, dur));
  }

  function tone(freq, t, dur, gain, type, dest, opt) {
    if (!ctx) return;
    opt = opt || {};
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opt.toFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.toFreq), t + dur);
    if (opt.detune) o.detune.value = opt.detune;
    env(g, t, opt.attack != null ? opt.attack : 0.008, gain, dur, 0);
    var last = g;
    if (opt.cutoff) {
      var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(opt.cutoff, t);
      if (opt.cutoffTo) f.frequency.exponentialRampToValueAtTime(Math.max(80, opt.cutoffTo), t + dur);
      g.connect(f); last = f;
    }
    o.connect(g); last.connect(dest || music);
    o.start(t); o.stop(t + dur + 0.06);
  }

  function pluck(freq, t, dur, gain, type, cutoff) {
    tone(freq, t, dur, gain, type || "triangle", music, { attack: 0.004, cutoff: cutoff || 0 });
  }

  function pad(freqs, t, dur, gainEach, cutoff, type) {
    if (!ctx) return;
    freqs.forEach(function (fr) {
      [0, 6, -6].forEach(function (det, i) {
        var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = type || "triangle";
        o.frequency.setValueAtTime(fr, t);
        o.detune.value = det;
        f.type = "lowpass"; f.frequency.setValueAtTime(cutoff || 1000, t); f.Q.value = 0.4;
        var pk = gainEach * (i === 0 ? 1 : 0.55);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(pk, t + Math.min(0.9, dur * 0.3));
        g.gain.setValueAtTime(pk, t + dur * 0.68);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
        o.connect(f); f.connect(g); g.connect(music);
        o.start(t); o.stop(t + dur + 0.45);
      });
    });
  }

  function noiseBuf(dur, decay) {
    var len = Math.max(1, Math.ceil(ctx.sampleRate * dur));
    var b = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) {
      var v = Math.random() * 2 - 1;
      d[i] = decay ? v * Math.pow(1 - i / len, decay) : v;
    }
    return b;
  }

  function hat(t, gain, hp) {
    if (!ctx) return;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf(0.05, 2.4);
    var f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp || 8200;
    var g = ctx.createGain(); g.gain.value = gain || 0.016;
    s.connect(f); f.connect(g); g.connect(music); s.start(t);
  }

  function rim(t, gain, freq) {
    tone(freq || 1500, t, 0.045, gain || 0.03, "square", music, { attack: 0.002, cutoff: freq ? 6000 : 5000 });
  }

  function kick(t, gain, f0, f1) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f0 || 150, t);
    o.frequency.exponentialRampToValueAtTime(f1 || 44, t + 0.16);
    g.gain.setValueAtTime(gain || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.26);
  }

  function snare(t, gain) {
    if (!ctx) return;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf(0.13, 2.2);
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.value = gain || 0.07;
    s.connect(f); f.connect(g); g.connect(music); s.start(t);
    tone(190, t, 0.07, (gain || 0.07) * 0.5, "triangle", music, { attack: 0.003 });
  }

  function sweep(t0, dur, f0, f1, gain, dest) {
    if (!ctx) return;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf(dur, 1.6);
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxBus); s.start(t0);
  }

  /* 두근두근 — 저음 2연타(lub-dub) */
  function heartbeat(t, gain) {
    if (!ctx) return;
    var g0 = gain == null ? 0.26 : gain;
    tone(66, t, 0.13, g0, "sine", music, { toFreq: 40, attack: 0.012 });
    tone(58, t + 0.155, 0.11, g0 * 0.62, "sine", music, { toFreq: 34, attack: 0.012 });
    /* 아주 은은한 몸통 노이즈 */
    var s = ctx.createBufferSource(); s.buffer = noiseBuf(0.09, 3);
    var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 180;
    var g = ctx.createGain(); g.gain.value = g0 * 0.16;
    s.connect(f); f.connect(g); g.connect(music); s.start(t);
  }

  /* ── 모드 정의 ─────────────────────────────────────────── */
  var CH = {
    dawn:    [[50, 54, 57, 61], [47, 50, 54, 57], [43, 47, 50, 54], [45, 49, 52, 54]],
    tension: [[45, 48, 52, 55], [41, 45, 48, 52], [38, 41, 45, 48], [40, 44, 47, 50]],
    noon:    [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 57]],
    storm:   [[50, 53, 57, 62], [46, 50, 53, 58], [43, 46, 50, 55], [45, 49, 52, 57]],
    dusk:    [[52, 55, 59, 62], [48, 52, 55, 59], [55, 59, 62, 66], [50, 54, 57, 59]],
    night:   [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]],
    hope:    [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]]
  };

  var MODES = {
    dawn: {
      bpm: 84,
      step: function (i, t, sd, bar, v) {
        var ch = CH.dawn[bar], tr = v.tr || 0;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + 12 + tr); }), t, sd * 16, 0.020, 1500, "triangle");
          tone(mtof(ch[0] - 12 + tr), t, sd * 13, 0.095, "sine", music, { attack: 0.03, cutoff: 400 });
          kick(t, 0.05, 90, 45);
        }
        if (sw % 2 === 0) {
          var e = (sw / 2) | 0;
          var pat = [0, 2, 1, 3, 2, 1, 3, 2];
          var n = ch[pat[e % 8]] + 12 + tr;
          pluck(mtof(n), t, 1.05, (e % 4 === 0) ? 0.085 : 0.062, "triangle", 2400);
          pluck(mtof(n + 12), t, 0.6, 0.018, "sine");
        }
        if (sw % 8 === 4) hat(t, 0.012, 9000);
        if (bar === 3 && sw === 12) pluck(mtof(ch[3] + 24 + tr), t, 0.9, 0.03, "sine");
      }
    },
    tension: {
      bpm: 98,
      step: function (i, t, sd, bar, v) {
        var ch = CH.tension[bar], tr = v.tr || 0;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + tr); }), t, sd * 16, 0.018, 720, "sawtooth");
          tone(mtof(ch[0] - 12 + tr), t, sd * 9, 0.11, "triangle", music, { attack: 0.02, cutoff: 320 });
          kick(t, 0.07, 110, 46);
        }
        if (sw === 8) tone(mtof(ch[0] - 12 + tr), t, sd * 5.5, 0.085, "triangle", music, { attack: 0.02, cutoff: 320 });
        if (sw % 4 === 0) rim(t, sw === 0 ? 0.026 : 0.018, 1700);
        if (sw === 3 || sw === 6 || sw === 11 || sw === 14) pluck(mtof(ch[(sw + bar) % 4] + 24 + tr), t, 0.55, 0.036, "sawtooth", 1900);
        if (sw === 10) kick(t, 0.055, 95, 42);
        if (sw % 2 === 0 && sw !== 0) hat(t, 0.007, 9500);
      }
    },
    noon: {
      bpm: 76,
      step: function (i, t, sd, bar, v) {
        var ch = CH.noon[bar], tr = (v.tr || 0), heavy = !!v.heavy;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + tr + (heavy ? 0 : 12)); }), t, sd * 16, heavy ? 0.024 : 0.020, heavy ? 680 : 1500, "triangle");
          tone(mtof(ch[0] - 12 + tr), t, sd * 13, 0.085, "sine", music, { attack: 0.04, cutoff: 380 });
          if (heavy) tone(mtof(ch[0] - 24 + tr), t, sd * 15, 0.05, "sine", music, { attack: 0.08, cutoff: 220 });
        }
        if (sw % 2 === 0) {
          var e = (sw / 2) | 0;
          var pat = heavy ? [0, 2, 1, 2, 0, 1, 2, 1] : [0, 1, 2, 3, 2, 1, 2, 3];
          pluck(mtof(ch[pat[e % 8]] + 12 + tr), t, 1.2, heavy ? 0.048 : 0.06, "triangle", heavy ? 1300 : 2300);
        }
        if (!heavy && sw === 8) pluck(mtof(ch[3] + 24 + tr), t, 0.9, 0.028, "sine");
        if (!heavy && sw % 8 === 4) hat(t, 0.011, 9000);
        if (heavy && sw % 8 === 6) rim(t, 0.012, 900);
      }
    },
    storm: {
      bpm: 124,
      step: function (i, t, sd, bar, v) {
        var ch = CH.storm[bar], tr = v.tr || 0, calm = !!v.calm;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + 12 + tr); }), t, sd * 16, 0.016, calm ? 1100 : 850, "sawtooth");
        }
        if (sw % 4 === 0) kick(t, calm ? 0.07 : 0.17, 140, 42);
        if (!calm && (sw === 4 || sw === 12)) snare(t, 0.07);
        if (sw % 2 === 1) hat(t, calm ? 0.008 : 0.017, 8800);
        if (sw % 2 === 0) {
          var b = ch[0] - 24 + tr + ((sw % 4 === 2) ? 12 : 0);
          tone(mtof(b), t, sd * 1.7, calm ? 0.055 : 0.09, "sawtooth", music, { attack: 0.006, cutoff: 300 });
        }
        if (calm ? (sw % 2 === 0) : true) {
          var e = calm ? (sw / 2) | 0 : sw;
          var pat = [0, 1, 2, 3, 2, 3, 1, 2, 0, 2, 3, 1, 2, 3, 1, 2];
          pluck(mtof(ch[pat[e % 16]] + 12 + tr), t, 0.34, calm ? 0.03 : 0.042, "sawtooth", calm ? 1500 : 2400);
        }
      }
    },
    dusk: {
      bpm: 86,
      step: function (i, t, sd, bar, v) {
        var ch = CH.dusk[bar], tr = v.tr || 0;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + tr); }), t, sd * 16, 0.02, 950, "triangle");
          tone(mtof(ch[0] - 12 + tr), t, sd * 8, 0.09, "sine", music, { attack: 0.03, cutoff: 360 });
        }
        if (sw === 8) tone(mtof(ch[0] - 12 + tr), t, sd * 6, 0.07, "sine", music, { attack: 0.03, cutoff: 360 });
        if (sw % 2 === 0) {
          var e = (sw / 2) | 0;
          var pat = [0, 1, 2, 3, 2, 1, 2, 3];
          pluck(mtof(ch[pat[e % 8]] + 12 + tr), t, 1.0, 0.05, "triangle", 2000);
        }
        if (sw === 4 || sw === 12) rim(t, 0.016, 1400);
        if (sw % 8 === 6) hat(t, 0.009, 8000);
      }
    },
    night: {
      bpm: 66,
      step: function (i, t, sd, bar, v) {
        var ch = CH.night[bar], tr = v.tr || 0;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + tr); }), t, sd * 16, 0.022, 1100, "triangle");
          tone(mtof(ch[0] - 12 + tr), t, sd * 14, 0.075, "sine", music, { attack: 0.06, cutoff: 340 });
        }
        var mel = { 0: 0, 4: 2, 6: 1, 10: 3, 12: 2 };
        if (mel[sw] != null) {
          var n = ch[mel[sw]] + 12 + tr;
          pluck(mtof(n), t, 1.7, 0.058, "triangle", 2200);
          pluck(mtof(n + 12), t, 1.0, 0.016, "sine");
        }
        if (sw === 8 && bar % 2 === 1) pluck(mtof(ch[3] + 24 + tr), t, 1.4, 0.022, "sine");
        if (sw % 8 === 4) hat(t, 0.006, 7500);
      }
    },
    hope: {
      bpm: 72,
      step: function (i, t, sd, bar, v) {
        var ch = CH.hope[bar], tr = v.tr || 0;
        var sw = i % 16;
        if (sw === 0) {
          pad(ch.map(function (n) { return mtof(n + tr); }), t, sd * 16, 0.024, 1600, "triangle");
          tone(mtof(ch[0] - 12 + tr), t, sd * 13, 0.08, "sine", music, { attack: 0.05, cutoff: 380 });
          pluck(mtof(ch[3] + 12 + tr), t, 1.5, 0.026, "sine");
        }
        if (sw % 2 === 0) {
          var e = (sw / 2) | 0;
          var pat = [0, 1, 2, 3, 2, 1, 2, 3];
          pluck(mtof(ch[pat[e % 8]] + 12 + tr), t, 1.0, 0.055, "triangle", 2500);
        }
        if (sw === 8) pluck(mtof(ch[1] + 24 + tr), t, 1.2, 0.024, "sine");
        if (sw % 8 === 4) hat(t, 0.009, 9000);
      }
    },
    vote: {
      bpm: 70,
      step: function (i, t, sd, bar, v) {
        var sw = i % 16;
        var inten = v.intensity != null ? v.intensity : 1;
        if (sw % 4 === 0) heartbeat(t, (sw % 8 === 0 ? 0.3 : 0.23) * inten);
        if (sw === 0) {
          /* 서스펜스 패드 — 단2도 + 트라이톤이 은은하게 */
          pad([mtof(45 + (v.tr || 0)), mtof(46 + (v.tr || 0)), mtof(52 + (v.tr || 0))], t, sd * 16, 0.022, 520, "sawtooth");
          pad([mtof(69 + (v.tr || 0)), mtof(70 + (v.tr || 0))], t, sd * 16, 0.008, 1800, "triangle");
        }
        /* 은은한 서스펜스 틱 — 8분 음표 + 강박 클릭 */
        if (sw % 2 === 0) rim(t, sw % 8 === 0 ? 0.022 : 0.011, 2100);
        if (sw === 12 && bar % 2 === 1) sweep(t, sd * 4, 500, 2200, 0.02, music);
      }
    }
  };

  function stepDurOf(m, v) {
    var def = MODES[m] || MODES.dawn;
    var bpm = def.bpm * ((v && v.tempo) || 1);
    bpm = Math.max(40, Math.min(170, bpm));
    return 60 / bpm / 4;
  }

  function schedule() {
    if (!ctx || mode === "off" || !MODES[mode]) return;
    var sd = stepDurOf(mode, variant);
    if (nextT < ctx.currentTime - 0.4) nextT = ctx.currentTime + 0.05;
    var guard = 0;
    while (nextT < ctx.currentTime + 0.26 && guard < 24) {
      var bar = Math.floor(step / 16) % 4;
      try { MODES[mode].step(step, nextT, sd, bar, variant || {}); } catch (e) {}
      step++; nextT += sd; guard++;
    }
  }

  function startMode(m, v) {
    if (!ctx) return;
    mode = (m && MODES[m]) ? m : "dawn";
    variant = v || {};
    step = 0;
    nextT = ctx.currentTime + 0.03;
    try {
      music.gain.cancelScheduledValues(ctx.currentTime);
      music.gain.setValueAtTime(0.0001, ctx.currentTime);
      music.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.7);
    } catch (e) {}
    clearInterval(timer);
    timer = setInterval(schedule, 55);
    schedule();
  }

  function setMode(m, v) {
    if (!m || m === "off") {
      gen++;
      mode = "off"; variant = {};
      clearInterval(timer); timer = null;
      if (ctx) { try { music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); } catch (e) {} }
      return;
    }
    if (!ctx || ctx.state === "suspended") {
      if (!init()) { pending = { mode: m, variant: v || {} }; return; }
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    }
    var g = ++gen;
    try { music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); } catch (e) {}
    setTimeout(function () { if (g !== gen) return; startMode(m, v || {}); }, 230);
  }

  function currentMode() { return mode; }

  /* ── 효과음 ────────────────────────────────────────────── */
  function sTone(freq, t, dur, gain, type, toFreq) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }

  var sfx = {
    /* 결과 공개 — 두근두근을 멈추고 울리는 반짝 확인음 */
    reveal: function () {
      if (!ctx) return; var t = now() + 0.01;
      sweep(t, 0.22, 800, 4200, 0.045, sfxBus);
      [76, 81, 88].forEach(function (n, i) { sTone(mtof(n), t + i * 0.085, 0.55, 0.075, "sine"); sTone(mtof(n + 12), t + i * 0.085, 0.3, 0.02, "triangle"); });
      sTone(mtof(52), t, 0.35, 0.08, "sine", 40);
    },
    /* 다음 장면 전환 — 스토리 전환음(올라가는 3음 + 스와이프) */
    advance: function () {
      if (!ctx) return; var t = now() + 0.01;
      sweep(t, 0.3, 400, 2600, 0.05, sfxBus);
      sTone(mtof(42), t, 0.3, 0.12, "sine", 36);
      [62, 66, 69, 74].forEach(function (n, i) { sTone(mtof(n), t + 0.06 + i * 0.07, 0.34, 0.05, "triangle"); });
    },
    start: function () {
      if (!ctx) return; var t = now() + 0.01;
      sweep(t, 0.5, 300, 5200, 0.05, sfxBus);
      [57, 61, 64, 69, 73, 76].forEach(function (n, i) { sTone(mtof(n), t + i * 0.07, 0.6, 0.065, "triangle"); });
      sTone(mtof(38), t, 0.5, 0.14, "sine", 32);
    },
    ending: function () {
      if (!ctx) return; var t = now() + 0.01;
      [60, 64, 67, 71, 74].forEach(function (n, i) { sTone(mtof(n), t + i * 0.06, 1.7, 0.055, "sine"); });
      sTone(mtof(48), t, 1.5, 0.09, "sine", 44);
      sweep(t, 0.8, 300, 3000, 0.028, sfxBus);
    },
    diag: function () {
      if (!ctx) return; var t = now() + 0.01;
      [72, 76, 79, 84, 88].forEach(function (n, i) { sTone(mtof(n), t + i * 0.09, 0.9, 0.06, "sine"); });
      sweep(t, 0.35, 1200, 6000, 0.03, sfxBus);
    },
    tick: function () { if (!ctx) return; rim(now() + 0.01, 0.03, 1800); },
    ui: function () { if (!ctx) return; var t = now() + 0.01; sTone(mtof(78), t, 0.09, 0.035, "sine"); }
  };

  return {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    setMode: setMode,
    currentMode: currentMode,
    sfx: sfx,
    _debug: function () { return { ctx: !!ctx, state: ctx && ctx.state, mode: mode, variant: variant, muted: muted, step: step }; }
  };
})();
