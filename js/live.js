/* =========================================================
   live.js — living cut videos (H.264 MP4) composited through
   the alpha-baked WebP so every cut keeps its soft feathered
   edges (rectangle boundary 0%, no CSS mask-image).

   <canvas class="art art-live" data-video="…mp4" data-art-h="756"
           data-mask="…_shape.webp" data-ext="…_ext.webp"></canvas>
   <img class="art-fallback" src="…webp">   ← 알파 베이크 포스터(레이아웃·폴백)
   <video class="art-src" autoplay muted loop playsinline preload="metadata">

   캔버스 합성 (빌드의 알파 베이크와 동일한 결과):
     1) 영상을 아트 영역(0..artH)에 그림
     2) destination-in  : 아트 모양 알파 마스크(_shape.webp) — 컷 모양 그대로 페더링
     3) destination-over: 하단 연장 레이어(_ext.webp)를 뒤에 — 알파 곡선까지 원화와 동일
   ext 가 없는 컷은 포스터 알파를 그대로 마스크로 쓴다.

   - IntersectionObserver: 화면에 들어온 컷만 play()+draw, 나가면 pause().
   - 영상 미지원/디코드 실패 환경: 포스터가 그대로 보인다(무손실 폴백).
   ========================================================= */
(function () {
  'use strict';
  var doc = document;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var items = [];
  var rafId = 0;

  function loadImg(src) {
    if (!src) return null;
    var im = new Image();
    im.decoding = 'async';
    im.src = src;
    return im;
  }

  function readyImg(im) {
    return !im || (im.complete && im.naturalWidth > 0);
  }

  function sizeItem(it) {
    if (!it.IW) return;
    var r = it.cv.getBoundingClientRect();
    var cssW = r.width || it.box.clientWidth || 0;
    if (cssW < 2) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = Math.min(it.IW, Math.max(64, Math.round(cssW * dpr)));
    var ch = Math.max(64, Math.round(cw * it.IH / it.IW));
    it.cv.width = cw;
    it.cv.height = ch;
    it.sized = true;
    it.ready = false;
  }

  function draw(it) {
    var v = it.v, ctx = it.ctx, cv = it.cv;
    var W = cv.width, H = cv.height, IH = it.IH;
    if (!W || !H || !IH) return false;
    if (v.readyState < 2 || !v.videoWidth) return false;
    if (!readyImg(it.mask) || !readyImg(it.ext)) return false;
    ctx.clearRect(0, 0, W, H);
    var artHpx = Math.round(it.artH * H / IH);
    ctx.drawImage(v, 0, 0, W, artHpx);
    // 2) 아트 모양 알파(페더링) 마스크
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(it.mask, 0, 0, W, H);
    // 3) 하단 연장(ext) 레이어를 뒤에 — 알파 곡선은 원화 패널과 동일
    if (it.ext) {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(it.ext, 0, 0, W, H);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!it.ready) {
      it.ready = true;
      it.box.classList.add('is-video');
    }
    return true;
  }

  function tick() {
    rafId = 0;
    var any = false;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it.active) continue;
      any = true;
      if (!it.ctx) { try { it.ctx = it.cv.getContext('2d'); } catch (e) { it.ctx = null; } }
      if (!it.sized) sizeItem(it);
      var t = it.v.currentTime;
      if (it.ctx && (t !== it.lastT || !it.ready)) {
        if (draw(it)) it.lastT = t;
      }
    }
    if (any) rafId = requestAnimationFrame(tick);
  }

  function start(it, restart) {
    if (!it || reduced) return;
    if (restart) {
      try { it.v.currentTime = 0; } catch (e) {}
      it.lastT = -1; it.ready = false;
    }
    if (it.active) return;
    it.active = true;
    try {
      var p = it.v.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stop(it) {
    if (!it.active) return;
    it.active = false;
    try { it.v.pause(); } catch (e) {}
  }

  function init() {
    if (reduced) return;
    var canvases = doc.querySelectorAll('canvas.art-live, canvas.hero-art, canvas.sorrow-art');
    Array.prototype.forEach.call(canvases, function (cv) {
      var box = cv.parentNode;
      var img = box.querySelector('.art-fallback, .hero-art-fallback, .sorrow-fallback');
      var vid = box.querySelector('.art-src');
      if (!img || !vid) return;
      var maskSrc = cv.getAttribute('data-mask') || '';
      var extSrc = cv.getAttribute('data-ext') || '';
      var it = {
        cv: cv, img: img, v: vid, box: box, ctx: null,
        active: false, ready: false, sized: false,
        IW: 0, IH: 0,
        artH: parseFloat(cv.dataset.artH || '0') || 0,
        manual: cv.hasAttribute('data-manual'),   // main.js 가 제어 (sorrow)
        hold: cv.hasAttribute('data-hold'),       // 누르고 있는 동안만 재생 (ch4 고삐) — IO 자동재생 예외
        mask: maskSrc ? loadImg(maskSrc) : img,   // 마스크 없으면 포스터 알파 그대로
        ext: extSrc ? loadImg(extSrc) : null,     // ext 레이어 (하단 연장)
        lastT: -1
      };
      cv.__live = it;
      items.push(it);
      function onImg() {
        it.IW = img.naturalWidth || 0;
        it.IH = img.naturalHeight || 0;
        if (!it.artH) it.artH = it.IH;
        if (it.active) it.sized = false;
      }
      if (img.complete && img.naturalWidth) onImg();
      else img.addEventListener('load', onImg);
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var it = en.target.__live;
          if (!it || it.manual) return;
          if (it.hold) {
            // hold 컷: 화면 밖으로 나가면 반드시 정지 (평소엔 첫 프레임 대기)
            if (!en.isIntersecting) stop(it);
            return;
          }
          if (en.isIntersecting) start(it); else stop(it);
        });
      }, { rootMargin: '10% 0px 10% 0px', threshold: 0 });
      items.forEach(function (it) { if (!it.manual) io.observe(it.cv); });
    } else {
      items.forEach(function (it) { if (!it.manual && !it.hold) start(it); });
    }
    // hold 컷은 로드 직후 정지 상태 보장 (autoplay 속성 없음 + pause)
    items.forEach(function (it) {
      if (it.hold) { try { it.v.pause(); it.v.currentTime = 0; } catch (e) {} }
    });

    var rTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rTimer);
      rTimer = setTimeout(function () {
        items.forEach(function (it) { if (it.active) it.sized = false; });
      }, 180);
    }, { passive: true });
  }

  window.LiveVideo = {
    setActive: function (el, on) {
      var it = el && el.__live;
      if (!it) return;
      if (on) start(it); else stop(it);
    },
    play: function (el, restart) {
      var it = el && el.__live;
      if (it) start(it, !!restart);
    },
    pause: function (el) {
      var it = el && el.__live;
      if (it) stop(it);
    }
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
