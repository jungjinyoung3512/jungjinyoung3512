/* =========================================================
   이상훈TV 토이뮤지엄 — app.js
   ========================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Archive data ---------- */
  var ARCHIVE = [
    {
      cat: 'SF', floor: '1F 메인존', title: 'SF 영화 병사 피규어 컬렉션',
      desc: '25년 수집 스토리의 핵심을 이루는 대형 SF 병사 컬렉션. 줄지어 선 모습이 그 자체로 압도적입니다.',
      img: 'assets/hero-museum.jpg', pos: '50% 45%'
    },
    {
      cat: '로봇', floor: '1F 메인존', title: '레트로 로봇 & 합체 로봇 군단',
      desc: '시대를 풍미한 특촬물·합체 로봇 희귀 완구 아카이브.',
      img: 'assets/hero-museum.jpg', pos: '14% 42%'
    },
    {
      cat: '로봇', floor: '1F 메인존', title: '추억의 만화 로봇',
      desc: '추억의 만화 속 감성을 그대로 간직한 대표 레트로 로봇.',
      img: 'assets/hero-museum.jpg', pos: '86% 55%'
    },
    {
      cat: '시제품', floor: '2F 스페셜존', title: '전 세계 유일 시제품',
      desc: '〈전지적 참견 시점〉에 공개된 희귀 피규어. 세상에 하나뿐이라 더 특별합니다.',
      img: 'assets/statue-gallery.jpg', pos: '52% 50%'
    },
    {
      cat: '스태츄', floor: '2F 스페셜존', title: '프리미엄 스태츄 라인',
      desc: '디테일과 존재감이 압도적인 한정판 스태츄 라인.',
      img: 'assets/statue-gallery.jpg', pos: '22% 52%'
    },
    {
      cat: '디오라마', floor: '2F 스페셜존', title: '애니메이션 시네마 디오라마',
      desc: '인기 애니·영화의 명장면을 입체로 옮긴 디오라마.',
      img: 'assets/floor-diorama.jpg', pos: '40% 45%'
    },
    {
      cat: '디오라마', floor: '4F 레고존', title: 'SF 명장면 브릭 디오라마',
      desc: '관람객 포토존으로 사랑받는 대형 브릭·SF 연출 작품.',
      img: 'assets/floor-diorama.jpg', pos: '72% 58%'
    },
    {
      cat: '레트로', floor: '1F 메인존', title: '추억의 패키지 토이 월',
      desc: '옛 장난감 패키지가 벽을 가득 채운 코너. 보는 순간 그 시절로 돌아갑니다.',
      img: 'assets/retro-toys.jpg', pos: '50% 50%'
    }
  ];

  /* ---------- Reveal observer ---------- */
  var revealObserver = null;
  if ('IntersectionObserver' in window && !reduceMotion) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  }

  function observeReveals(root) {
    var els = (root || document).querySelectorAll('.reveal:not(.in-view)');
    els.forEach(function (el) {
      if (revealObserver) revealObserver.observe(el);
      else el.classList.add('in-view');
    });
  }

  /* ---------- Archive ---------- */
  var grid = document.getElementById('archiveGrid');
  var emptyMsg = document.getElementById('archiveEmpty');
  var countEl = document.getElementById('archiveCount');
  var searchInput = document.getElementById('archiveSearch');
  var chipWrap = document.getElementById('filterChips');
  var activeCat = '전체';
  var firstRender = true;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function renderArchive() {
    if (!grid) return;
    var q = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase();
    var list = ARCHIVE.filter(function (it) {
      var okCat = activeCat === '전체' || it.cat === activeCat;
      var hay = (it.title + ' ' + it.desc + ' ' + it.cat + ' ' + it.floor).toLowerCase();
      return okCat && (!q || hay.indexOf(q) !== -1);
    });

    grid.innerHTML = list.map(function (it, i) {
      var delay = Math.min(i * 0.06, 0.42).toFixed(2) + 's';
      return '' +
        '<article class="arc-card reveal' + (firstRender ? '' : ' in-view') + '" style="--d:' + delay + '">' +
          '<div class="arc-media">' +
            '<img src="' + it.img + '" alt="' + esc(it.title) + '" loading="lazy" decoding="async" style="object-position:' + it.pos + '" />' +
            '<span class="arc-cat">' + esc(it.cat) + '</span>' +
            '<span class="arc-floor">' + esc(it.floor) + '</span>' +
          '</div>' +
          '<div class="arc-body">' +
            '<h3>' + esc(it.title) + '</h3>' +
            '<p>' + esc(it.desc) + '</p>' +
          '</div>' +
        '</article>';
    }).join('');

    if (countEl) countEl.textContent = (activeCat === '전체' && !q ? '전체 ' : '') + list.length + '점';
    if (emptyMsg) emptyMsg.hidden = list.length !== 0;

    if (firstRender) {
      observeReveals(grid);
      firstRender = false;
    }
  }

  if (chipWrap) {
    chipWrap.addEventListener('click', function (e) {
      var btn = e.target.closest('.chip');
      if (!btn) return;
      activeCat = btn.getAttribute('data-cat');
      chipWrap.querySelectorAll('.chip').forEach(function (c) {
        var on = c === btn;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderArchive();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', renderArchive);
  }
  renderArchive();

  /* ---------- Header scroll / progress / to-top ---------- */
  var header = document.getElementById('siteHeader');
  var progress = document.getElementById('scrollProgress');
  var toTop = document.getElementById('toTop');

  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop || 0;
    var doc = document.documentElement;
    var max = Math.max(1, doc.scrollHeight - window.innerHeight);
    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (progress) progress.style.width = Math.min(100, (y / max) * 100).toFixed(2) + '%';
    if (toTop) toTop.classList.toggle('is-visible', y > 720);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById('menuToggle');
  var menu = document.getElementById('mobileMenu');
  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    if (open) menu.removeAttribute('hidden');
    else menu.setAttribute('hidden', '');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1100) setMenu(false);
    });
  }

  /* ---------- Copy phone number ---------- */
  var toast = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2200);
  }
  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (err) { /* noop */ }
    document.body.removeChild(ta);
    done();
  }
  document.querySelectorAll('.copy-phone').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var phone = btn.getAttribute('data-phone') || '070-8287-2352';
      copyText(phone, function () { showToast('전화번호 ' + phone + ' 복사 완료'); });
    });
  });

  /* ---------- Count-up stats ---------- */
  var counters = document.querySelectorAll('.count');
  function runCounters() {
    counters.forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      if (reduceMotion) { el.textContent = String(target); return; }
      var start = null;
      var dur = 1500;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 4);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = String(target);
      }
      requestAnimationFrame(step);
    });
  }
  var statsEl = document.querySelector('.hero-stats');
  if (statsEl && 'IntersectionObserver' in window && !reduceMotion) {
    var statObserver = new IntersectionObserver(function (entries, obs) {
      if (entries[0].isIntersecting) {
        runCounters();
        obs.disconnect();
      }
    }, { threshold: 0.4 });
    statObserver.observe(statsEl);
  } else {
    counters.forEach(function (el) { el.textContent = String(el.getAttribute('data-count')); });
  }

  /* ---------- Review bars ---------- */
  var reviews = document.querySelector('.reviews');
  if (reviews) {
    if ('IntersectionObserver' in window && !reduceMotion) {
      var revObserver = new IntersectionObserver(function (entries, obs) {
        if (entries[0].isIntersecting) {
          reviews.querySelectorAll('.review-bar').forEach(function (bar, i) {
            setTimeout(function () { bar.classList.add('is-filled'); }, 180 + i * 110);
          });
          obs.disconnect();
        }
      }, { threshold: 0.25 });
      revObserver.observe(reviews);
    } else {
      reviews.querySelectorAll('.review-bar').forEach(function (bar) { bar.classList.add('is-filled'); });
    }
  }

  /* ---------- Boot ---------- */
  observeReveals(document);
})();
