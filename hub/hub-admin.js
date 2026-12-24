/* ══════════════════════════════════════════════════════════════
   관리자 모드 · 실시간 ON/OFF 통제 (비번 4016)
   · 비번을 넣으면 하단 통제 바와 카드별 체크박스/스위치가 열립니다.
   · 버튼을 누르면 Firebase RTDB rooms/hub_locks 에 즉시 기록되고,
     각 강연 앱 화면이 그 값을 실시간으로 따라갑니다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  var DB = "https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app";
  var NODE = DB + "/rooms/hub_locks.json";
  var PIN = "4016";
  var APPS = window.__HUB_APPS || [];
  var state = {};                /* slug → true(잠금/OFF) | false(열림/ON) */
  var admin = false;
  var busy = false;

  var btn = document.getElementById("adminBtn");
  var wrap = document.getElementById("pinWrap");
  var input = document.getElementById("pinInput");
  var errEl = document.getElementById("pinErr");
  var barCnt = document.getElementById("abCnt");
  var toastEl = document.getElementById("toast");
  var toastTimer = null;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2400);
  }

  var ids = function (s) { return document.querySelectorAll(s); };
  var arr = function (list) { return Array.prototype.slice.call(list); };

  /* ── 상태 → 화면 ─────────────────────────────────────────── */
  function syncSlug(slug) {
    var v = state[slug];
    if (typeof v !== "boolean") return;
    var closed = v;
    arr(document.querySelectorAll('[data-slug="' + slug + '"]')).forEach(function (box) {
      if (box.parentElement && box.parentElement.closest('[data-slug]')) return;
      var st = box.querySelector("[data-st]");
      if (st) {
        st.className = "st " + (closed ? "lock" : "open");
        st.textContent = closed ? "잠금" : "열림";
      }
      arr(box.querySelectorAll("[data-sw]")).forEach(function (sw) {
        sw.classList.toggle("on", !closed);
        sw.setAttribute("aria-pressed", closed ? "false" : "true");
        sw.title = closed ? "지금 잠김 — 눌러서 열기" : "지금 열림 — 눌러서 잠그기";
      });
    });
  }

  function counts() {
    var on = 0, off = 0, unk = 0;
    APPS.forEach(function (a) {
      var v = state[a.slug];
      if (v === false) on++;
      else if (v === true) off++;
      else unk++;
    });
    return { on: on, off: off, unk: unk };
  }

  function renderAll() {
    APPS.forEach(function (a) { syncSlug(a.slug); });
    var c = counts();
    if (barCnt) barCnt.innerHTML = 'ON <b class="onc">' + c.on + "</b> / OFF <b class=\"offc\">" + c.off + "</b>" + (c.unk ? ' <span style="opacity:.6">· 확인중 ' + c.unk + "</span>" : "");
    var sub = document.getElementById("subApps");
    if (sub) sub.textContent = "한 장 카탈로그와 같은 번호 · 열림 " + c.on + " / 잠금 " + c.off + (c.unk ? " / 확인중 " + c.unk : "");
    var live = document.getElementById("liveSub");
    if (live) {
      live.innerHTML = "지금 <b>" + c.on + "종 ON</b> · <b>" + c.off + "종 OFF</b> — 앱마다 실시간 반영됩니다. "
        + '진행자 허브 <b>🔒 관리자 모드</b>에서 한 번에 바꿀 수 있습니다.';
    }
  }

  /* ── 서버 읽기 + 실시간 구독 ─────────────────────────────── */
  function load() {
    fetch(NODE + "?ts=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (o) { if (o && typeof o === "object") { state = o; renderAll(); } })
      .catch(function () { toast("잠금 상태를 불러오지 못했어요 — 네트워크 확인"); });
  }

  function onMsg(ev) {
    if (!ev || !ev.data || ev.data === "null") return;
    var obj;
    try { obj = JSON.parse(ev.data); } catch (e) { return; }
    if (!obj || !obj.path) return;
    var isPatch = ev.type === "patch";
    if (obj.path === "/") {
      if (isPatch && obj.data && typeof obj.data === "object") {
        /* 부분 변경: 바뀐 키만 덮어쓰고 나머지는 그대로 둔다 */
        Object.keys(obj.data).forEach(function (k) {
          if (obj.data[k] === null) delete state[k];
          else state[k] = obj.data[k];
        });
      } else {
        state = obj.data || {};
      }
    } else {
      var seg = String(obj.path).replace(/^\//, "").split("/")[0];
      if (!seg) return;
      if (obj.data === null) delete state[seg];
      else state[seg] = obj.data;
    }
    renderAll();
  }

  function subscribe() {
    if (typeof EventSource !== "function") return;
    var es;
    var connect = function () {
      try { es = new EventSource(NODE); } catch (e) { return; }
      es.addEventListener("put", onMsg);
      es.addEventListener("patch", onMsg);
      es.onerror = function () { try { es.close(); } catch (e) {} setTimeout(connect, 6000); };
    };
    connect();
  }

  /* ── 서버 쓰기 ───────────────────────────────────────────── */
  function patch(map) {
    var keys = Object.keys(map);
    if (!keys.length) { toast("먼저 게임을 선택하세요"); return; }
    if (busy) return;
    busy = true;
    keys.forEach(function (k) { state[k] = map[k]; });
    renderAll();
    fetch(NODE, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(map)
    }).then(function (r) {
      busy = false;
      if (!r.ok) throw new Error("http");
      var onN = keys.filter(function (k) { return map[k] === false; }).length;
      var offN = keys.length - onN;
      var bits = [];
      if (onN) bits.push("ON " + onN);
      if (offN) bits.push("OFF " + offN);
      toast("실시간 반영 완료 · " + bits.join(" · ") + "종");
    }).catch(function () {
      busy = false;
      toast("서버 반영에 실패했어요 — 네트워크를 확인하세요");
      load();
    });
  }

  /* ── 선택 도우미 ─────────────────────────────────────────── */
  function rowChecks() { return arr(document.querySelectorAll("#rowsApps .rk")); }
  function checkedSlugs() {
    return rowChecks().filter(function (c) { return c.checked; }).map(function (c) {
      var b = c.closest("[data-slug]");
      return b ? b.getAttribute("data-slug") : "";
    }).filter(Boolean);
  }
  function allSlugs() { return APPS.map(function (a) { return a.slug; }); }
  function tabSlugs() {
    var panel = document.querySelector(".panel.on");
    var out = [];
    if (panel) {
      arr(panel.querySelectorAll("[data-slug]")).forEach(function (e) {
        if (e.parentElement && e.parentElement.closest("[data-slug]")) return;
        var s = e.getAttribute("data-slug");
        if (s && out.indexOf(s) < 0) out.push(s);
      });
    }
    return out.length ? out : allSlugs();
  }
  function mapOf(list, closed) {
    var m = {};
    list.forEach(function (s) { m[s] = closed; });
    return m;
  }

  /* ── 카드별 컨트롤 삽입 (코스 탭) ─────────────────────────── */
  function injectCards() {
    arr(document.querySelectorAll("article.card[data-path]")).forEach(function (card) {
      if (card.querySelector(".cardadm")) return;
      var slug = card.getAttribute("data-path");
      card.setAttribute("data-slug", slug);
      var strip = document.createElement("div");
      strip.className = "cardadm";
      var lb = document.createElement("span");
      lb.className = "lb"; lb.textContent = "실시간 제어";
      var rk = document.createElement("input");
      rk.type = "checkbox"; rk.className = "rk";
      rk.setAttribute("aria-label", slug + " 선택");
      var st = document.createElement("span");
      st.className = "st lock"; st.setAttribute("data-st", ""); st.textContent = "확인 중";
      var sw = document.createElement("button");
      sw.type = "button"; sw.className = "rsw"; sw.setAttribute("data-sw", "");
      sw.setAttribute("aria-label", slug + " 켜기/끄기");
      strip.appendChild(lb); strip.appendChild(rk); strip.appendChild(st); strip.appendChild(sw);
      card.insertBefore(strip, card.firstChild);
    });
  }

  /* ── 관리자 모드 열기/닫기 ───────────────────────────────── */
  function setAdmin(on) {
    admin = on;
    document.body.classList.toggle("admin", on);
    if (btn) {
      btn.classList.toggle("on", on);
      btn.innerHTML = on ? "🔓 관리자 모드 ON" : "🔒 관리자 모드";
    }
    try { sessionStorage.setItem("hubAdmin", on ? "1" : "0"); } catch (e) {}
    if (on) { injectCards(); renderAll(); toast("관리자 모드 — 통제 바에서 한 번에 바꿀 수 있어요"); }
  }

  function openPin() {
    if (!wrap) return;
    wrap.hidden = false;
    wrap.setAttribute("aria-hidden", "false");
    if (errEl) errEl.textContent = "";
    if (input) { input.value = ""; setTimeout(function () { try { input.focus(); } catch (e) {} }, 60); }
  }
  function closePin() {
    if (!wrap) return;
    wrap.hidden = true;
    wrap.setAttribute("aria-hidden", "true");
  }
  function tryPin() {
    var v = (input && input.value || "").replace(/\D/g, "");
    if (v === PIN) { closePin(); setAdmin(true); return; }
    if (errEl) errEl.textContent = "비밀번호가 맞지 않습니다";
    if (input) { input.value = ""; try { input.focus(); } catch (e) {} }
  }

  /* ── 이벤트 ──────────────────────────────────────────────── */
  if (btn) btn.addEventListener("click", function () {
    if (admin) setAdmin(false);
    else openPin();
  });
  var pinOk = document.getElementById("pinOk");
  var pinCancel = document.getElementById("pinCancel");
  if (pinOk) pinOk.addEventListener("click", tryPin);
  if (pinCancel) pinCancel.addEventListener("click", closePin);
  if (input) input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); tryPin(); }
    else if (e.key === "Escape") closePin();
  });
  if (wrap) wrap.addEventListener("click", function (e) { if (e.target === wrap) closePin(); });

  var wire = function (id, fn) {
    var b = document.getElementById(id);
    if (b) b.addEventListener("click", fn);
  };
  wire("abAllSel", function () { rowChecks().forEach(function (c) { c.checked = true; var r = c.closest(".row"); if (r) r.classList.add("sel"); }); toast("전체 " + rowChecks().length + "종 선택"); });
  wire("abNoneSel", function () { rowChecks().forEach(function (c) { c.checked = false; var r = c.closest(".row"); if (r) r.classList.remove("sel"); }); toast("선택 해제"); });
  wire("abSelOn", function () { var s = checkedSlugs(); if (!s.length) return toast("먼저 게임을 선택하세요"); patch(mapOf(s, false)); });
  wire("abSelOff", function () { var s = checkedSlugs(); if (!s.length) return toast("먼저 게임을 선택하세요"); patch(mapOf(s, true)); });
  wire("abAllOn", function () { patch(mapOf(allSlugs(), false)); });
  wire("abAllOff", function () { patch(mapOf(allSlugs(), true)); });
  wire("abTabOn", function () { patch(mapOf(tabSlugs(), false)); });
  wire("abTabOff", function () { patch(mapOf(tabSlugs(), true)); });

  /* ── 전체 방 비우기 (관리자 모드 전용) ────────────────────────
     · 강연 게임 앱들이 쓰는 rooms/<앱이름>/ 아래 "방 기록"만 지운다.
     · rooms/hub_locks(잠금 상태·설정)와 rooms/saju_*(사주·설문)는 절대 건드리지 않는다.
     · 100m 달리기(run-100m)는 rooms/<방코드> 구조라 허브 기본 방 JY100만 지운다. */
  var CLEAR_NS = [
    "ai-cider-reply", "ai-boss-defense", "ai-talk-face", "burnout-check", "horse-betting",
    "fake-money", "phishing-counter", "hit-run-chase", "lie-detector", "nvc-quiz",
    "nunchiZero", "goldenBell", "iq-team-quiz", "catch10", "monkeyTiming",
    "erasePrint", "shakeIt", "gugudan", "tableXman", "teacherWatch",
    "vote-answer", "blackHeart", "forbiddenWord", "face-draw", "thankWall",
    "harmlessQuestions", "heroBalloon", "boxStack", "penguin-sled", "voice-horse",
    "roulette-3d", "shout-battle", "burnout-story", "reality-fps", "emotion-receipt",
    "relayRooms", "real-or-ai"
  ];
  var CLEAR_ROOM_CODES = ["JY100"];
  var clearBtn = document.getElementById("abClearAll");
  var clearing = false;

  function clearTargets() {
    return CLEAR_NS.map(function (n) { return "rooms/" + n; })
      .concat(CLEAR_ROOM_CODES.map(function (c) { return "rooms/" + c; }));
  }

  function clearAllRooms() {
    if (!admin) { openPin(); return; }
    if (clearing) return;
    var targets = clearTargets();
    var total = targets.length;
    var msg1 = "정말 다 전체 비우기 하시나요?\n\n"
      + "강연 앱 방 " + total + "곳(게임 앱 " + CLEAR_NS.length + "개 + 100m 달리기 기본 방 " + CLEAR_ROOM_CODES.length + "개)의 "
      + "방·참가자·투표·진행 기록이 모두 삭제됩니다.\n"
      + "지금 켜져 있는 강연 화면의 실시간 데이터도 즉시 사라집니다.\n\n"
      + "(앱 잠금 상태·설정과 사주·설문 데이터는 그대로 유지됩니다.)";
    if (!window.confirm(msg1)) return;
    if (!window.confirm("한 번 더 확인합니다.\n\n되돌릴 수 없습니다. 정말 다 전체 비우기 하시겠습니까?")) return;

    clearing = true;
    if (clearBtn) { clearBtn.disabled = true; clearBtn.textContent = "🧹 비우는 중…"; }
    var ok = 0, fail = [], i = 0;

    function finish() {
      clearing = false;
      if (clearBtn) { clearBtn.disabled = false; clearBtn.textContent = "🧹 전체 방 비우기"; }
      if (fail.length) {
        toast("전체 방 비우기 " + ok + "곳 완료 · " + fail.length + "곳 실패 (" + fail.slice(0, 3).join(", ") + ")");
      } else {
        toast("🧹 전체 방 비우기 완료 · " + ok + "곳의 강연 방 기록을 비웠어요 (잠금 상태 유지)");
      }
    }

    function next() {
      if (i >= targets.length) { finish(); return; }
      var path = targets[i++];
      fetch(DB + "/" + path + ".json", { method: "DELETE", cache: "no-store" })
        .then(function (r) { if (r.ok) ok++; else fail.push(path.replace("rooms/", "") + " " + r.status); })
        .catch(function () { fail.push(path.replace("rooms/", "")); })
        .then(function () { setTimeout(next, 60); });
    }
    next();
  }
  if (clearBtn) clearBtn.addEventListener("click", clearAllRooms);

  document.addEventListener("change", function (e) {
    var c = e.target;
    if (c && c.classList && c.classList.contains("rk")) {
      var r = c.closest(".row");
      if (r) r.classList.toggle("sel", c.checked);
    }
  });

  document.addEventListener("click", function (e) {
    var sw = e.target.closest ? e.target.closest("[data-sw]") : null;
    if (!sw) return;
    var box = sw.closest("[data-slug]");
    if (!box) return;
    e.preventDefault();
    if (!admin) { openPin(); return; }
    var slug = box.getAttribute("data-slug");
    var m = {};
    m[slug] = state[slug] === true ? false : true;   /* 지금 잠김이면 열기, 아니면 잠그기 */
    patch(m);
  });

  /* ── 시작 ────────────────────────────────────────────────── */
  load();
  subscribe();
  try { if (sessionStorage.getItem("hubAdmin") === "1") setAdmin(true); } catch (e) {}
})();
