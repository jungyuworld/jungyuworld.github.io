/* =========================================================
   main.js — scroll life, interactions, 『준규세트』 link, audio glue
   (full-bleed scroll webtoon v3)
   ========================================================= */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ================= 0. opening boot (iris of starlight) ================= */
  function boot() { root.classList.add('ready'); }
  var heroImg = $('.hero-art-fallback') || $('.hero-art');
  if (heroImg) {
    var booted = false;
    var once = function () { if (!booted) { booted = true; setTimeout(boot, 60); } };
    if (heroImg.complete) once();
    else { heroImg.addEventListener('load', once); heroImg.addEventListener('error', once); }
    setTimeout(once, 1100);
  } else boot();

  /* ================= 1. reveal on scroll ================= */
  var revealEls = $$('.reveal, .silence-line');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) {
      var sibs = el.parentNode ? Array.prototype.slice.call(el.parentNode.children).filter(function (c) {
        return c.classList.contains('reveal');
      }) : [];
      var idx = sibs.indexOf(el);
      if (idx > 0) el.style.transitionDelay = (Math.min(idx, 4) * 0.14).toFixed(2) + 's';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ================= 2. scroll state, zones, moods ================= */
  var sections = $$('[data-zone]');
  var activeZone = 'opening';
  var scrollY = window.pageYOffset || 0;
  var vh = window.innerHeight;

  var MOODS = {
    opening: 'night', riders: 'night', parchment: 'ember', sleep: 'rose', gallop: 'violet',
    freedom: 'gold', ruins: 'eclipse', wake: 'rose', weathered: 'ash', set: 'radiance',
    finale: 'moon', silence: 'void', reveal: 'moon'
  };
  var COSMOS_TINT = {
    night: [0.9, 0.95, 1.1], ember: [1.16, 1.02, 0.84], violet: [1.0, 0.9, 1.12],
    gold: [1.16, 1.06, 0.84], eclipse: [1.22, 0.82, 0.78], rose: [1.12, 1.0, 0.98],
    ash: [0.88, 0.94, 1.0], radiance: [1.2, 1.08, 0.84], moon: [1.0, 1.06, 1.1], void: [0.72, 0.78, 0.95]
  };
  var moodEls = $$('.mood i');
  function setMood(zone) {
    var m = MOODS[zone] || 'night';
    moodEls.forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-m') === m); });
    var t = COSMOS_TINT[m];
    if (window.Cosmos && window.Cosmos.setMood) window.Cosmos.setMood(t[0], t[1], t[2]);
  }
  setMood('opening');

  function updateActiveZone() {
    var mid = scrollY + vh * 0.5;
    var best = null;
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      var top = s.offsetTop;
      if (mid >= top && mid < top + s.offsetHeight) { best = s; break; }
    }
    if (!best) {
      var bd = Infinity;
      for (var j = 0; j < sections.length; j++) {
        var c = sections[j].offsetTop + sections[j].offsetHeight / 2;
        var d = Math.abs(c - mid);
        if (d < bd) { bd = d; best = sections[j]; }
      }
    }
    var z = best ? best.getAttribute('data-zone') : 'opening';
    if (z !== activeZone) {
      activeZone = z;
      if (window.FX) window.FX.setZone(z);
      setMood(z);
    }
  }

  /* ================= 3. scroll arrow ================= */
  var scrollArrow = doc.getElementById('scrollArrow');
  function updateArrow() {
    if (!scrollArrow) return;
    scrollArrow.classList.toggle('gone', scrollY > 40);
  }

  /* ================= 4. cut measure (scroll-linked life) ================= */
  var cutEls = $$('.cut');
  var measured = [];
  function measure() {
    vh = window.innerHeight;
    var sy = window.pageYOffset || doc.documentElement.scrollTop;
    measured = cutEls.map(function (el, i) {
      var r = el.getBoundingClientRect();
      return { el: el, art: el.querySelector('.art'), top: r.top + sy, h: r.height, i: i, lp: null, lsc: null };
    });
  }
  measure();
  window.addEventListener('resize', function () { measure(); onScroll(); }, { passive: true });
  window.addEventListener('orientationchange', function () { setTimeout(measure, 300); }, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(measure);
  setTimeout(measure, 700);
  setTimeout(measure, 2200);

  /* ================= 4b. '그 슬픔은,' 배경 — 르네상스 우는 얼굴 스크롤 줌인 ================= */
  var sorrowBg = doc.getElementById('sorrowBg');
  var sorrowCv = doc.querySelector('.sorrow-art');
  var silenceSec = doc.getElementById('silence');
  var revealSec = doc.getElementById('revealStage');
  var lastSorrowKey = '';
  function updateSorrow() {
    if (!sorrowBg || !silenceSec) return;
    var vhNow = window.innerHeight || vh;
    var sTop = silenceSec.offsetTop;
    var sH = silenceSec.offsetHeight;
    var sMid = sTop + sH * 0.5;
    /* A: silence가 화면 아래에서 막 보이기 시작 → '그 슬픔은,'이 아랫쪽에 걸릴 때(peak)
       B: peak → revealStage가 화면에 올라오기 시작할 때 (0.52 → 0.12, 1.04 → 1.16)
       C: reveal 진입 → 서서히 0 (p11 반전에 자리를 비켜준다) */
    var startY = sTop - vhNow * 0.95;
    var peakY = sMid - vhNow * 0.78;
    var endY = (revealSec ? revealSec.offsetTop : sTop + sH) - vhNow * 0.55;
    if (endY < peakY + vhNow * 0.3) endY = peakY + vhNow * 0.3;
    var goneY = endY + vhNow * 0.45;
    var op, sc;
    if (scrollY <= peakY) {
      var a = clamp((scrollY - startY) / Math.max(1, peakY - startY), 0, 1);
      a = a * a * (3 - 2 * a);
      op = 0.52 * a;
      sc = 0.88 + 0.16 * a;
    } else if (scrollY <= endY) {
      var b = clamp((scrollY - peakY) / Math.max(1, endY - peakY), 0, 1);
      b = b * b * (3 - 2 * b);
      op = 0.52 - 0.40 * b;
      sc = 1.04 + 0.12 * b;
    } else {
      var c = clamp((scrollY - endY) / Math.max(1, goneY - endY), 0, 1);
      c = c * c * (3 - 2 * c);
      op = 0.12 * (1 - c);
      sc = 1.16 + 0.04 * c;
    }
    var key = op.toFixed(3) + '|' + sc.toFixed(3);
    if (key !== lastSorrowKey) {
      var wasOn = lastSorrowKey !== '' && sorrowBg.classList.contains('on');
      lastSorrowKey = key;
      sorrowBg.style.opacity = op.toFixed(3);
      sorrowBg.style.transform = 'translate(-51%,-41%) scale(' + sc.toFixed(3) + ')';
      var isOn = op > 0.004;
      sorrowBg.classList.toggle('on', isOn);
      if (isOn !== wasOn && window.LiveVideo) window.LiveVideo.setActive(sorrowCv, isOn);
    }
  }

  /* ================= 5. scroll handler ================= */
  var heroStage = $('.hero-stage');
  function onScroll() {
    scrollY = window.pageYOffset || doc.documentElement.scrollTop;
    vh = window.innerHeight;
    var max = doc.documentElement.scrollHeight - vh;
    var p = max > 0 ? scrollY / max : 0;
    if (window.Cosmos) window.Cosmos.setScroll(p);
    updateActiveZone();
    updateArrow();
    updateSorrow();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ================= 6. pointer tracking ================= */
  doc.addEventListener('pointermove', function (e) {
    if (window.FX) window.FX.setPointer(e.clientX, e.clientY, true);
  }, { passive: true });
  doc.addEventListener('pointerleave', function () {
    if (window.FX) window.FX.setPointer(-999, -999, false);
  }, { passive: true });

  /* ================= 7. opening — star burst on touch ================= */
  var opening = doc.getElementById('opening');
  if (opening) {
    opening.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button, a')) return;
      if (window.FX) window.FX.starBurst(e.clientX, e.clientY);
      if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxWhoosh();
    });
  }

  /* ================= 8. parchment scratch ================= */
  $$('.scratch-frame').forEach(function (frame) {
    var cv = frame.querySelector('.dust');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var revealed = false, clears = 0;
    function initDust() {
      var r = cv.getBoundingClientRect();
      if (r.width < 10) return;
      cv.width = Math.round(r.width); cv.height = Math.round(r.height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.68;
      var g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
      g.addColorStop(0, '#6e5b43'); g.addColorStop(0.5, '#907a59'); g.addColorStop(1, '#5c4b35');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.globalAlpha = 1;
      var n = Math.floor(cv.width * cv.height / 700);
      for (var i = 0; i < n; i++) {
        var x = Math.random() * cv.width, y = Math.random() * cv.height;
        var rr = Math.random() * 2.4 + 0.4;
        ctx.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '28,20,10' : '216,196,152') + ',' + (Math.random() * 0.28 + 0.05).toFixed(3) + ')';
        ctx.fillRect(x, y, rr, rr);
      }
      var hz = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.width * 0.08, cv.width / 2, cv.height / 2, cv.width * 0.76);
      hz.addColorStop(0, 'rgba(120,100,72,0)'); hz.addColorStop(1, 'rgba(38,28,14,.66)');
      ctx.fillStyle = hz; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = 'destination-out';
      for (var k = 0; k < 14; k++) {
        var hx = Math.random() * cv.width, hy = Math.random() * cv.height;
        var hr = 26 + Math.random() * 70;
        var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
        hg.addColorStop(0, 'rgba(0,0,0,.16)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // v4: 먼지 레이어도 컷 알파 모양(사선 + 아치 돌출)과 똑같이 잘라 '사각 먼지 판'이 보이지 않게 한다
      try {
        var data = ctx.getImageData(0, 0, cv.width, cv.height);
        var Wc = cv.width, Hc = cv.height;
        var IW = parseFloat(cv.dataset.w || '1344'), IH = parseFloat(cv.dataset.h || '756');
        var dg = (cv.dataset.diag || '').split(',').map(Number);
        var dm = (cv.dataset.dome || '').split(',').map(Number);
        var fw = parseFloat(cv.dataset.fw || '36');
        var tp = parseFloat(cv.dataset.top || '0');
        var sd = parseFloat(cv.dataset.sides || '0');
        var sst = function (e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
        for (var py = 0; py < Hc; py++) {
          var iy = py / Hc * IH;
          for (var px = 0; px < Wc; px++) {
            var ix = px / Wc * IW;
            var b = dg.length === 2 ? dg[0] + (dg[1] - dg[0]) * (ix / (IW - 1)) : IH;
            if (dm.length === 4) {
              var wgt = sst(dm[0], dm[0] + dm[3], ix) * (1 - sst(dm[1] - dm[3], dm[1], ix));
              b = b + (dm[2] - b) * wgt;
            }
            var av = 1 - sst(b - fw, b + fw, iy);
            // v4.1: 패널(WEBP)과 똑같이 상단·좌우 알파 페더도 적용 — 먼지 판의 사각 윗변/옆변이 보이지 않는다
            if (tp > 0) av *= sst(0, tp, iy);
            if (sd > 0) av *= sst(0, sd, ix) * (1 - sst(IW - sd, IW, ix));
            if (av < 1) {
              var oi = (py * Wc + px) * 4 + 3;
              data.data[oi] = Math.round(data.data[oi] * av);
            }
          }
        }
        ctx.putImageData(data, 0, 0);
      } catch (e) {}
    }
    initDust();
    window.addEventListener('resize', function () { if (!revealed) initDust(); }, { passive: true });
    var drawing = false;
    function erase(x, y) {
      var r = cv.getBoundingClientRect();
      var cx = x - r.left, cy = y - r.top;
      ctx.globalCompositeOperation = 'destination-out';
      var rad = 52;
      var g = ctx.createRadialGradient(cx, cy, rad * 0.25, cx, cy, rad);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 6.283); ctx.fill();
      clears++;
      if (clears % 14 === 0 && window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxTick();
      if (!revealed && clears > 24) {
        revealed = true;
        frame.classList.add('revealed', 'is-unrolling');
        var hint = frame.querySelector('.hint-mark');
        if (hint) hint.classList.add('done');
        if (window.AudioEngine && window.AudioEngine.unlocked) {
          window.AudioEngine.sfxSparkle();
          window.AudioEngine.sfxWhoosh();
        }
        // 말려 있던 양피지가 좌우로 확 펼쳐지는 순간 — living 영상도 처음부터 재생
        if (window.LiveVideo) window.LiveVideo.play(frame.querySelector('canvas.art-live'), true);
        setTimeout(function () { frame.classList.remove('is-unrolling'); }, 1150);
      }
    }
    cv.addEventListener('pointerdown', function (e) {
      drawing = true;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      erase(e.clientX, e.clientY);
    });
    cv.addEventListener('pointermove', function (e) { if (drawing) erase(e.clientX, e.clientY); });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      cv.addEventListener(ev, function () { drawing = false; });
    });
  });

  /* ================= 9. gallop ================= */
  var gallopFrame = doc.getElementById('gallopFrame');
  var gallopCv = gallopFrame ? gallopFrame.querySelector('canvas.art-live') : null;
  var gState = { energy: 0, dragging: false, lastX: 0, lastT: 0, lastHoof: 0, hint: null };
  function setGallopEnergy(v) {
    gState.energy = clamp(v, 0, 1);
    if (gallopFrame) gallopFrame.style.setProperty('--energy', gState.energy.toFixed(3));
    if (window.FX) window.FX.setGallop(gState.energy);
    if (gallopFrame) gallopFrame.classList.toggle('is-galloping', gState.energy > 0.12);
  }
  if (gallopFrame) {
    var gHold = gallopFrame.querySelector('.art-hold');
    gState.hint = gallopFrame.querySelector('.hint-mark');
    gHold.addEventListener('pointerdown', function (e) {
      gState.dragging = true;
      gState.lastX = e.clientX; gState.lastT = performance.now();
      setGallopEnergy(Math.max(gState.energy, 0.45));
      try { gHold.setPointerCapture(e.pointerId); } catch (err) {}
      // 누르고 있는 동안만 말이 질주한다 — living 영상 즉시 재생 + 힌트 소멸
      if (window.LiveVideo) window.LiveVideo.play(gallopCv);
      if (gState.hint && !gState.hint.classList.contains('done')) gState.hint.classList.add('done');
      if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxWhoosh();
    });
    gHold.addEventListener('pointermove', function (e) {
      if (!gState.dragging) return;
      var now = performance.now();
      var dx = e.clientX - gState.lastX;
      var dt = Math.max(8, now - gState.lastT);
      var speed = Math.abs(dx) / dt * 1000;
      gState.lastX = e.clientX; gState.lastT = now;
      setGallopEnergy(clamp(gState.energy * 0.78 + Math.min(1, speed / 650) * 0.7, 0, 1));
      if (gState.energy > 0.35 && gState.hint && !gState.hint.classList.contains('done')) gState.hint.classList.add('done');
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      gHold.addEventListener(ev, function () {
        gState.dragging = false;
        // 손을 떼면 질주 영상 정지 (속도선·발굽·먼지는 기존 에너지 감쇠로 자연스럽게 사그라든다)
        if (window.LiveVideo) window.LiveVideo.pause(gallopCv);
      });
    });
  }

  /* ================= 10. silent altar — gold burst on tap ================= */
  var setReveal = doc.getElementById('setReveal');
  function setBurst(x, y) {
    if (window.FX) { window.FX.goldBurst(x, y, 36); window.FX.setPlush(x, y); }
    if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxSparkle();
  }
  if (setReveal) {
    setReveal.addEventListener('pointerdown', function (e) { setBurst(e.clientX, e.clientY); });
    setReveal.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        var r = setReveal.getBoundingClientRect();
        setBurst(r.left + r.width / 2, r.top + r.height / 2);
      }
    });
  }

  /* ================= 11. REVEAL — slam-in + gold flash ================= */
  var revealStage = doc.getElementById('revealStage');
  if (revealStage && 'IntersectionObserver' in window) {
    var revealFig = revealStage.querySelector('.reveal-figure');
    var revealFired = false;
    function fireReveal() {
      if (revealFired) return;
      revealFired = true;
      revealStage.classList.add('is-live');
      var flash = doc.createElement('div');
      flash.className = 'flashfx'; flash.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(flash);
      requestAnimationFrame(function () { flash.classList.add('go'); });
      setTimeout(function () { if (flash.parentNode) flash.parentNode.removeChild(flash); }, 1200);
      if (window.FX) {
        var cx = window.innerWidth / 2, cy = window.innerHeight * 0.42;
        window.FX.goldBurst(cx, cy, 46);
        window.FX.setPlush(cx, cy);
      }
      if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxChime();
    }
    var ioR = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { ioR.disconnect(); fireReveal(); }
      });
    }, { threshold: 0.3, rootMargin: '0px 0px -16% 0px' });
    ioR.observe(revealFig || revealStage);
  } else if (revealStage) {
    revealStage.classList.add('is-live');
  }

  /* ================= 12. 『준규세트』 CTA / modal ================= */
  var toastEl = doc.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  var CFG = window.JUNGYU_CONFIG || {};
  var SET_URL = (CFG.JUNGYU_SET_URL || '').trim();
  var setModal = doc.getElementById('setModal');
  var setCta = doc.getElementById('jungyu-set-cta');
  function openSetModal() {
    if (!setModal) return;
    setModal.hidden = false;
    requestAnimationFrame(function () { setModal.classList.add('open'); });
    showToast('『준규세트』 1,990원 — 스마트스토어 오픈 준비 중');
    if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxChime();
    var c = setModal.querySelector('.modal-close');
    if (c) c.focus({ preventScroll: true });
  }
  function closeSetModal() {
    if (!setModal) return;
    setModal.classList.remove('open');
    setTimeout(function () { setModal.hidden = true; }, 280);
  }
  if (setCta) {
    if (SET_URL) {
      setCta.setAttribute('href', SET_URL);
      setCta.setAttribute('target', '_blank');
      setCta.setAttribute('rel', 'noopener noreferrer');
      setCta.removeAttribute('aria-haspopup');
      setCta.removeAttribute('role');
      setCta.setAttribute('aria-label', '『준규세트』 보러가기 · 1,990원 (새 탭에서 열림)');
    } else {
      setCta.setAttribute('href', '#');
      setCta.addEventListener('click', function (e) { e.preventDefault(); openSetModal(); });
      setCta.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSetModal(); }
      });
    }
  }
  if (setModal) {
    setModal.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.getAttribute && t.getAttribute('data-close')) closeSetModal();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !setModal.hidden) closeSetModal();
    });
  }

  /* ================= 13. share (tiny text link) ================= */
  var SITE_URL = (CFG.SITE_URL || 'https://jungyuworld.github.io/').trim();
  function fallbackCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    doc.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }
  var shareBtn = doc.getElementById('shareBtn');
  if (shareBtn) {
    var shareLabel = shareBtn.textContent;
    var shareTimer = null;
    var showCopied = function () {
      shareBtn.textContent = '복사됨';
      clearTimeout(shareTimer);
      shareTimer = setTimeout(function () { shareBtn.textContent = shareLabel; }, 1500);
    };
    shareBtn.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: '초원의 별', url: SITE_URL }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(SITE_URL).then(showCopied).catch(function () {
          if (fallbackCopy(SITE_URL)) showCopied(); else showToast('주소를 길게 눌러 복사해 주세요');
        });
      } else if (fallbackCopy(SITE_URL)) {
        showCopied();
      } else {
        showToast('주소를 길게 눌러 복사해 주세요');
      }
    });
  }

  /* ================= 14. audio ================= */
  var bgmToggle = doc.getElementById('bgmToggle');
  if (bgmToggle) {
    bgmToggle.addEventListener('click', function () {
      if (window.AudioEngine) window.AudioEngine.toggle();
    });
  }
  if (window.AudioEngine) {
    window.AudioEngine.bindGesture();
    window.AudioEngine.init();
  }

  /* ================= 14b. lossless offscreen pause ================= */
  if ('IntersectionObserver' in window) {
    var pauseEls = $$('.cut, .opening, .reveal-stage');
    // 화면 밖: CSS 애니메이션 일시정지 (.is-off) — 화면에 들어오면 즉시 100% 재개
    var ioOff = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.classList.toggle('is-off', !en.isIntersecting);
      });
    }, { rootMargin: '12% 0px 12% 0px', threshold: 0 });
    // 화면 근처(±35%): 그때만 will-change:transform 으로 레이어 승격 (.is-near)
    var ioNear = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.classList.toggle('is-near', en.isIntersecting);
      });
    }, { rootMargin: '35% 0px 35% 0px', threshold: 0 });
    pauseEls.forEach(function (el) { ioOff.observe(el); ioNear.observe(el); });
  }

  /* ================= 15. rAF life loop ================= */
  var lastNow = performance.now();
  var hbLast = 0;
  var setCenterTick = 0;
  var lineHeart = doc.querySelector('.line-heart');
  var lastHeroKey = '';
  var lastHeroOp = '';

  function frame(now) {
    requestAnimationFrame(frame);
    if (doc.hidden) { lastNow = now; return; }
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    var vhNow = window.innerHeight || vh;

    if (!reduced) {
      /* opening hero — lag + zoom-in = pulled into the painting */
      if (heroStage) {
        var hp = clamp(scrollY / vhNow, 0, 1.5);
        var heroKey = scrollY.toFixed(1) + '|' + hp.toFixed(4);
        if (heroKey !== lastHeroKey) {
          lastHeroKey = heroKey;
          heroStage.style.transform = 'translate3d(0,' + (scrollY * 0.06).toFixed(1) + 'px,0) scale(' + (1 + hp * 0.04).toFixed(4) + ')';
          var heroOp = clamp(1 - Math.max(0, hp - 0.45) / 0.36, 0, 1).toFixed(3);
          if (heroOp !== lastHeroOp) { lastHeroOp = heroOp; heroStage.style.opacity = heroOp; }
        }
      }
      /* cuts — scroll-linked life: breathing scale, collapsing statue, light shifts */
      for (var i = 0; i < measured.length; i++) {
        var m = measured[i];
        var screenTop = m.top - scrollY;
        if (screenTop > vhNow * 1.4 || screenTop + m.h < -vhNow * 0.5) continue;
        var mid = scrollY + vhNow / 2;
        var p = clamp((mid - (m.top + m.h / 2)) / ((m.h + vhNow) / 2), -1, 1);
        if (m.lp === null || Math.abs(p - m.lp) > 0.008) {
          m.lp = p;
          m.el.style.setProperty('--p', p.toFixed(3));
          if (m.art) {
            if (m.el.classList.contains('cut--ch6')) {
              /* 거상이 스크롤에 따라 고개를 젖히며 우하단으로 무너져 내린다
                 rotate -2.2°→+5.8°, translateY 0→46px(+우측 0→10px), scale 1.02→1.07
                 (명암·일식 그림자 깊어짐은 CSS --fall 로 처리) */
              var fall = (p + 1) * 0.5;
              var ease = fall * fall * (3 - 2 * fall);
              var tilt = -2.2 + ease * 8.0;
              var dy = ease * ease * 46;
              var dx = ease * 10;
              var sc = 1.02 + 0.05 * ease;
              m.art.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) rotate(' + tilt.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
              m.el.style.setProperty('--fall', (fall * 10).toFixed(2));
              m.el.style.setProperty('--tilt', tilt.toFixed(2));
            } else if (!m.el.classList.contains('cut--ch8b')) {
              var sc = 1.002 + 0.014 * (1 - Math.abs(p));
              if (m.lsc === null || Math.abs(sc - m.lsc) > 0.0006) {
                m.lsc = sc;
                m.art.style.transform = 'scale(' + sc.toFixed(4) + ')';
              }
            }
          }
        }
      }
    }

    /* gallop decay + hoofbeat audio */
    if (gallopFrame) {
      if (!gState.dragging && gState.energy > 0) {
        setGallopEnergy(gState.energy - dt * 0.5);
      }
      if (gState.energy > 0.3 && now - gState.lastHoof > 195 && window.AudioEngine && window.AudioEngine.unlocked) {
        gState.lastHoof = now;
        window.AudioEngine.sfxHoof();
      }
    }

    /* heartbeat in the wake chapter */
    if (activeZone === 'wake' && now - hbLast > 1500 && window.AudioEngine && window.AudioEngine.unlocked) {
      hbLast = now;
      window.AudioEngine.sfxHeartbeat();
    }
    if (activeZone === 'wake' && lineHeart && lineHeart.classList.contains('in')) {
      var s = 1 + 0.015 * Math.pow(Math.max(0, Math.sin(now * 0.0042)), 8);
      lineHeart.style.textShadow = '0 0 ' + (16 + 26 * s) + 'px rgba(255,140,120,' + (0.22 + 0.3 * (s - 1) * 40).toFixed(2) + '), 0 2px 14px rgba(0,0,0,.85)';
    }

    /* altar center for orbiting gold (only near CH IX) */
    if (setReveal && activeZone === 'set') {
      setCenterTick += dt;
      if (setCenterTick > 0.25) {
        setCenterTick = 0;
        var pr = setReveal.getBoundingClientRect();
        if (window.FX) window.FX.setPlush(pr.left + pr.width / 2, pr.top + pr.height / 2);
      }
    }
  }
  requestAnimationFrame(frame);
})();
