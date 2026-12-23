/* =========================================================
   main.js — scroll life, interactions, 『준규세트』 CTA, audio glue
   ========================================================= */
(function () {
  'use strict';
  var doc = document;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ================= 1. reveal on scroll ================= */
  var revealEls = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.16, rootMargin: '0px 0px -5% 0px' });
    revealEls.forEach(function (el) {
      var sibs = el.parentNode ? Array.prototype.slice.call(el.parentNode.children).filter(function (c) { return c.classList.contains('reveal'); }) : [];
      var idx = sibs.indexOf(el);
      if (idx > 0) el.style.transitionDelay = (Math.min(idx, 4) * 0.13).toFixed(2) + 's';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ================= 2. progress & zones ================= */
  var progressBar = doc.getElementById('progressBar');
  var sections = $$('[data-zone]');
  var activeZone = 'opening';
  var scrollY = window.pageYOffset || 0;
  var vh = window.innerHeight;

  function updateActiveZone() {
    var mid = scrollY + vh * 0.5;
    var best = null;
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      if (mid >= s.offsetTop && mid < s.offsetTop + s.offsetHeight) { best = s; break; }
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
    }
  }

  function onScroll() {
    scrollY = window.pageYOffset || doc.documentElement.scrollTop;
    vh = window.innerHeight;
    var max = doc.documentElement.scrollHeight - vh;
    var p = max > 0 ? scrollY / max : 0;
    if (progressBar) progressBar.style.width = (p * 100).toFixed(2) + '%';
    if (window.Cosmos) window.Cosmos.setScroll(p);
    updateActiveZone();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { vh = window.innerHeight; onScroll(); }, { passive: true });
  onScroll();

  /* ================= 3. pointer tracking ================= */
  var pointer = { x: -999, y: -999, active: false };
  doc.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    if (window.FX) window.FX.setPointer(e.clientX, e.clientY, true);
  }, { passive: true });
  doc.addEventListener('pointerleave', function () {
    pointer.active = false;
    if (window.FX) window.FX.setPointer(-999, -999, false);
  }, { passive: true });

  /* ================= 4. opening interactions ================= */
  var opening = doc.getElementById('opening');
  var enterBtn = doc.getElementById('enterBtn');
  if (opening) {
    opening.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button, a')) return;
      if (window.FX) window.FX.starBurst(e.clientX, e.clientY);
      if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxWhoosh();
    });
  }
  if (enterBtn) {
    enterBtn.addEventListener('click', function () {
      if (window.AudioEngine) window.AudioEngine.requestPlayFromGesture();
      var ch1 = doc.getElementById('ch1');
      if (ch1) ch1.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ================= 5. parchment scratch ================= */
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
      ctx.globalAlpha = 0.94;
      var g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
      g.addColorStop(0, '#5b4a33'); g.addColorStop(0.5, '#7a664a'); g.addColorStop(1, '#493a27');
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
      hz.addColorStop(0, 'rgba(120,100,72,0)'); hz.addColorStop(1, 'rgba(38,28,14,.8)');
      ctx.fillStyle = hz; ctx.fillRect(0, 0, cv.width, cv.height);
      // faint hints peeking through the dust
      ctx.globalCompositeOperation = 'destination-out';
      for (var k = 0; k < 14; k++) {
        var hx = Math.random() * cv.width, hy = Math.random() * cv.height;
        var hr = 26 + Math.random() * 70;
        var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
        hg.addColorStop(0, 'rgba(0,0,0,.16)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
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
        frame.classList.add('revealed');
        var hint = frame.querySelector('.hint');
        if (hint) hint.classList.add('done');
        if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxSparkle();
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

  /* ================= 6. gallop ================= */
  var gallopFrame = doc.getElementById('gallopFrame');
  var gState = { energy: 0, dragging: false, lastX: 0, lastT: 0, lastHoof: 0, hint: null };
  function setGallopEnergy(v) {
    gState.energy = clamp(v, 0, 1);
    if (gallopFrame) gallopFrame.style.setProperty('--energy', gState.energy.toFixed(3));
    if (window.FX) window.FX.setGallop(gState.energy);
    if (gallopFrame) gallopFrame.classList.toggle('is-galloping', gState.energy > 0.12);
  }
  if (gallopFrame) {
    var gHold = gallopFrame.querySelector('.art-hold');
    gState.hint = gallopFrame.querySelector('.hint');
    gHold.addEventListener('pointerdown', function (e) {
      gState.dragging = true;
      gState.lastX = e.clientX; gState.lastT = performance.now();
      setGallopEnergy(Math.max(gState.energy, 0.45));
      try { gHold.setPointerCapture(e.pointerId); } catch (err) {}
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
      if (gState.energy > 0.35 && gState.hint) gState.hint.classList.add('done');
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      gHold.addEventListener(ev, function () { gState.dragging = false; });
    });
  }

  /* ================= 7. CH IX · 『준규세트』 reveal + flash ================= */
  var setReveal = doc.getElementById('setReveal');
  var setTaps = 0;
  function setBurst(x, y) {
    if (window.FX) { window.FX.goldBurst(x, y, 36); window.FX.setPlush(x, y); }
    if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxSparkle();
    setTaps++;
    if (setTaps === 3) showToast('빛이 쏟아진다 — 『준규세트』');
    else if (setTaps === 8) showToast('이제, 성물을 영접하러 가실 시간');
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
  var ch9 = doc.getElementById('ch9');
  if (ch9 && 'IntersectionObserver' in window) {
    var flashed = false;
    var flash = doc.createElement('div');
    flash.className = 'flashfx'; flash.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(flash);
    var io9 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !flashed) {
          flashed = true;
          io9.disconnect();
          flash.classList.add('go');
          setTimeout(function () { flash.classList.remove('go'); }, 1000);
          if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxSparkle();
        }
      });
    }, { threshold: 0.32 });
    io9.observe(ch9);
  }

  /* ================= 8. 『준규세트』 CTA / modal ================= */
  var toastEl = doc.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2500);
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
      setCta.setAttribute('aria-label', '『준규세트』 1,990원 구매하러 가기 (새 탭에서 열림)');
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

  /* ================= 9. copy / share ================= */
  var SITE_URL = (CFG.SITE_URL || 'https://jungyuworld.github.io/').trim();
  var shareUrlEl = doc.getElementById('shareUrl');
  if (shareUrlEl) shareUrlEl.textContent = SITE_URL;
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
  var copyBtn = doc.getElementById('copyBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var done = function () { showToast('링크를 복사했어요 — ' + SITE_URL); if (window.AudioEngine && window.AudioEngine.unlocked) window.AudioEngine.sfxChime(); };
      var fail = function () { if (fallbackCopy(SITE_URL)) done(); else showToast('주소를 길게 눌러 복사해 주세요'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(SITE_URL).then(done).catch(fail);
      } else fail();
    });
  }
  var shareBtn = doc.getElementById('shareBtn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({
          title: '내 영혼에는 초원의 별이 흐릅니다',
          text: '그들을 구하려면 여러분이 제 사이트에서 『준규세트』를 잔뜩 사야합니다. 부디 도와주세요.',
          url: SITE_URL
        }).catch(function () {});
      } else if (fallbackCopy(SITE_URL)) {
        showToast('링크를 복사했어요 — ' + SITE_URL);
      } else {
        showToast('주소를 길게 눌러 복사해 주세요');
      }
    });
  }

  /* ================= 10. audio ================= */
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

  /* ================= 11. rAF life loop ================= */
  var frames = $$('.frame');
  var lastNow = performance.now();
  var hbLast = 0;
  var setCenterTick = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (doc.hidden) { lastNow = now; return; }
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    var vhNow = window.innerHeight;

    /* breathing ken-burns parallax for framed art */
    if (!reduced) {
      for (var i = 0; i < frames.length; i++) {
        var f = frames[i];
        var r = f.getBoundingClientRect();
        if (r.bottom < -120 || r.top > vhNow + 120) continue;
        var art = f.querySelector('.art');
        if (!art) continue;
        var sp = parseFloat(f.getAttribute('data-parallax') || '0.1');
        var cd = (r.top + r.height / 2 - vhNow / 2) / vhNow;
        var amp = 30 * (sp / 0.1);
        var py = clamp(-cd * amp, -amp, amp);
        var zoom = 1.05 + 0.022 * Math.sin(now * 0.00042 + i * 1.7);
        f.style.setProperty('--py', py.toFixed(2) + 'px');
        f.style.setProperty('--zoom', zoom.toFixed(4));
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
    if (activeZone === 'wake') {
      var hl = doc.querySelector('.line-heart');
      if (hl && hl.classList.contains('in')) {
        var s = 1 + 0.015 * Math.pow(Math.max(0, Math.sin(now * 0.0042)), 8);
        hl.style.textShadow = '0 0 ' + (18 + 26 * s) + 'px rgba(255,140,120,' + (0.25 + 0.35 * (s - 1) * 40).toFixed(2) + ')';
      }
    }

    /* set reveal center for orbiting gold (only near CH IX) */
    if (setReveal && activeZone === 'set') {
      setCenterTick += dt;
      if (setCenterTick > 0.25) {
        setCenterTick = 0;
        var pr = setReveal.getBoundingClientRect();
        if (window.FX) window.FX.setPlush(pr.left + pr.width / 2, pr.top + pr.height / 2);
      }
    }
  }
  requestAnimationFrame(loop);
})();
