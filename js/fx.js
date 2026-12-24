/* =========================================================
   fx.js — foreground living particles (embers, dust, ash,
   shooting stars, speed streaks, golden bursts, crows).
   One full-screen canvas layered above the story.
   ========================================================= */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.createElement('canvas');
  canvas.id = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:25;pointer-events:none;';
  document.body.appendChild(canvas);

  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  var isMobile = W < 720;
  var MAX = isMobile ? 130 : 230;
  var particles = [];
  var zone = 'opening';
  var zoneClip = null;   // c04 질주 이펙트(속도선·흙먼지) 전용 클립 사각형(뷰포트 px) — null 이면 아무것도 그리지 않는다
  var energy = 0, targetEnergy = 0;
  var pointer = { x: -999, y: -999, active: false };
  var plush = { x: W / 2, y: H / 2 };
  var acc = 0;
  var last = performance.now();
  var nextShoot = 1500;
  var nextCrow = 4000;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function add(p) {
    if (particles.length >= MAX) return;
    p.age = 0;
    particles.push(p);
  }

  /* ---------- spawners ---------- */
  function spawnDust() {
    add({ k: 'dust', x: rand(0, W), y: rand(H * 0.15, H * 1.02), vx: rand(-6, 6), vy: rand(-14, -3),
      r: rand(0.7, 2.1), life: rand(5, 10), hue: pick(['255,232,190', '200,215,255', '255,245,220']), sway: rand(0.3, 1.2), ph: rand(0, 6.28) });
  }
  function spawnEmber() {
    add({ k: 'ember', x: rand(0, W), y: rand(H * 0.55, H * 1.02), vx: rand(-10, 14), vy: rand(-34, -12),
      r: rand(0.8, 2.0), life: rand(3.5, 7), sway: rand(0.4, 1.4), ph: rand(0, 6.28) });
  }
  function spawnPollen() {
    add({ k: 'pollen', x: rand(0, W), y: rand(H * 0.5, H * 1.05), vx: rand(-8, 22), vy: rand(-20, -5),
      r: rand(0.9, 2.4), life: rand(5, 9), sway: rand(0.5, 1.6), ph: rand(0, 6.28), gold: true });
  }
  function spawnAsh() {
    add({ k: 'ash', x: rand(-40, W), y: rand(0, H), vx: rand(-70, -22), vy: rand(8, 34),
      r: rand(0.8, 2.3), life: rand(4, 8), rot: rand(0, 6.28), vr: rand(-2, 2), a: rand(0.25, 0.6) });
  }
  function spawnMote() {
    add({ k: 'dust', x: rand(W * 0.1, W * 0.9), y: rand(H * 0.25, H * 0.9), vx: rand(-4, 4), vy: rand(-9, -1),
      r: rand(0.6, 1.7), life: rand(5, 9), hue: '255,238,205', sway: rand(0.3, 1.0), ph: rand(0, 6.28) });
  }
  function spawnStreak() {
    if (!zoneClip) return;
    var r = zoneClip;
    var y = rand(r.top + r.h * 0.06, r.top + r.h * 0.94);
    add({ k: 'streak', x: r.left + r.w + 24, y: y, vx: rand(-1500, -900), vy: rand(-12, 12), life: rand(0.25, 0.5), len: rand(90, 220), a: rand(0.18, 0.46) });
  }
  function spawnShootingStar() {
    // 저프레임 환경에서 유성이 우적 쌓이지 않도록 동시 2개로 제한 (60fps 에서는 영향 없음)
    var alive = 0;
    for (var si = 0; si < particles.length; si++) if (particles[si].k === 'shoot') alive++;
    if (alive >= 2) return;
    var x = rand(W * 0.1, W * 0.9), y = rand(0, H * 0.35);
    var ang = rand(0.35, 0.65); // radians downward-left or right
    var dir = Math.random() < 0.5 ? 1 : -1;
    var sp = rand(700, 1100);
    add({ k: 'shoot', x: x, y: y, vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp, life: rand(0.5, 0.85), len: rand(120, 220), a: 0.9 });
  }
  function spawnGold(x, y, n, power) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, 6.283), sp = rand(30, 220) * (power || 1);
      add({ k: 'gold', x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(10, 60),
        r: rand(1.2, 3.4), life: rand(0.7, 1.8), rot: rand(0, 6.28), vr: rand(-4, 4), drag: 0.93 });
    }
  }
  function spawnPuff(x, y, n, gallop) {
    for (var i = 0; i < n; i++) {
      add({ k: 'puff', x: x + rand(-30, 30), y: y + rand(-8, 8), vx: rand(-60, 20), vy: rand(-28, -4),
        r: rand(8, 20), life: rand(0.5, 1.1), grow: rand(18, 42), a: rand(0.12, 0.28), g: gallop ? 1 : 0 });
    }
  }
  // c04 질주 흙먼지 — 클립 사각형(말 사진) 안쪽에서만 생성
  function spawnGallopPuff(n) {
    if (!zoneClip) return;
    var r = zoneClip;
    spawnPuff(rand(r.left + r.w * 0.12, r.left + r.w * 0.88), rand(r.top + r.h * 0.64, r.top + r.h * 0.94), n, true);
  }
  function spawnStarBurst(x, y) {
    add({ k: 'ring', x: x, y: y, r: 6, vr: 300, life: 0.7, a: 0.9, hue: '190,215,255' });
    for (var i = 0; i < 20; i++) {
      var a = rand(0, 6.283), sp = rand(50, 330);
      add({ k: 'burst', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: rand(1.2, 3.2), life: rand(0.5, 1.3), drag: 0.94, hue: pick(['230,240,255', '255,236,190', '170,200,255']) });
    }
    // little comet tail
    var ang = rand(-0.6, 0.6);
    add({ k: 'shoot', x: x, y: y, vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900 + 120, life: 0.45, len: 140, a: 0.95 });
  }
  function spawnWindLine() {
    add({ k: 'wind', x: rand(-140, W * 0.55), y: rand(H * 0.10, H * 0.92), vx: rand(230, 430), vy: rand(-16, 20),
      life: rand(1.7, 3.4), len: rand(150, 340), a: rand(0.06, 0.16), curve: rand(-22, 22) });
  }
  function spawnSnowStreak() {
    add({ k: 'snow', x: rand(-120, W * 0.85), y: rand(-60, H), vx: rand(170, 360), vy: rand(90, 230),
      life: rand(0.9, 1.8), len: rand(36, 120), a: rand(0.22, 0.55) });
  }
  function spawnDebris() {
    // ch6 거상 무너짐 체감: 재·돌가루가 더 많이, 더 빠르게 떨어져 내린다
    var n = Math.random() < 0.45 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      add({ k: 'debris', x: rand(0, W), y: rand(H * 0.02, H * 0.42), vx: rand(-55, 65), vy: rand(45, 150),
        r: rand(1.2, 3.4), life: rand(1.8, 3.6), rot: rand(0, 6.28), vr: rand(-4.5, 4.5), a: rand(0.4, 0.78) });
    }
  }
  function spawnCrow() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    add({ k: 'crow', x: dir > 0 ? -30 : W + 30, y: rand(H * 0.12, H * 0.5), vx: dir * rand(70, 130), vy: rand(-12, 10),
      life: 9, wing: rand(0, 6.28), flap: rand(6, 10), size: rand(7, 13), dir: dir });
  }

  /* ---------- update & draw ---------- */
  var ZONE_TABLE = {
    opening:   { rate: isMobile ? 7 : 11, spawn: function () { Math.random() < 0.72 ? spawnDust() : spawnDust(); }, shoot: true },
    riders:    { rate: isMobile ? 9 : 13, spawn: function () { var r = Math.random(); if (r < 0.18) spawnWindLine(); else if (r < 0.58) spawnEmber(); else spawnDust(); }, shoot: true },
    parchment: { rate: 4, spawn: spawnMote },
    sleep:     { rate: 4, spawn: spawnMote },
    gallop:    { rate: 4, spawn: function () { spawnGallopPuff(1); } },
    freedom:   { rate: isMobile ? 9 : 13, spawn: function () { var r = Math.random(); if (r < 0.14) spawnWindLine(); else spawnPollen(); }, shoot: true },
    ruins:     { rate: isMobile ? 18 : 26, spawn: function () { var r = Math.random(); if (r < 0.10) spawnWindLine(); else if (r < 0.58) spawnDebris(); else spawnAsh(); }, crow: true },
    wake:      { rate: 5, spawn: spawnMote },
    weathered: { rate: isMobile ? 22 : 32, spawn: function () { var r = Math.random(); if (r < 0.5) spawnSnowStreak(); else spawnAsh(); } },
    finale:    { rate: isMobile ? 7 : 11, spawn: function () { Math.random() < 0.6 ? spawnPollen() : spawnGoldDust(); }, shoot: true },
    silence:   { rate: isMobile ? 2 : 3, spawn: spawnDust, shoot: true },
    reveal:    { rate: isMobile ? 10 : 16, spawn: function () { Math.random() < 0.55 ? spawnGoldDust() : spawnPollen(); } }
  };
  function spawnOrbitGold() {
    var a = rand(0, 6.283), rad = rand(60, 220);
    add({ k: 'gold', x: plush.x + Math.cos(a) * rad, y: plush.y + Math.sin(a) * rad * 0.8,
      vx: Math.cos(a + 1.57) * rand(10, 34), vy: Math.sin(a + 1.57) * rand(10, 34) - rand(6, 22),
      r: rand(1, 2.8), life: rand(1.4, 3), rot: rand(0, 6.28), vr: rand(-2, 2), drag: 0.985 });
  }
  function spawnGoldDust() {
    add({ k: 'dust', x: rand(0, W), y: rand(H * 0.2, H * 1.0), vx: rand(-8, 8), vy: rand(-22, -4),
      r: rand(0.8, 2.4), life: rand(5, 10), hue: '255,226,160', sway: rand(0.4, 1.4), ph: rand(0, 6.28), gold: true });
  }

  function update(dt, now) {
    var z = ZONE_TABLE[zone] || ZONE_TABLE.opening;
    // energy easing
    energy += (targetEnergy - energy) * Math.min(1, dt * 6);
    if (zone === 'gallop') energy = Math.max(energy, 0.12 + 0.1 * Math.sin(now / 700));
    // ambient emission
    var rate = z.rate * (zone === 'gallop' ? 1 + energy * 6 : 1);
    acc += rate * dt;
    while (acc >= 1) { acc -= 1; z.spawn(); }
    // occasional shooting star
    if (z.shoot && now > nextShoot) {
      nextShoot = now + rand(2600, 7000);
      spawnShootingStar();
    }
    if (z.crow && now > nextCrow) {
      nextCrow = now + rand(3200, 6800);
      spawnCrow();
    }
    // gallop streaks & puffs
    if (zone === 'gallop' && energy > 0.2 && Math.random() < energy * dt * 22) spawnStreak();
    if (zone === 'gallop' && Math.random() < energy * dt * 9) spawnGallopPuff(2);

    // integrate
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      if (p.k === 'dust' || p.k === 'ember' || p.k === 'pollen') {
        p.ph += dt * 1.4;
        p.x += (p.vx + Math.sin(p.ph) * p.sway * 14) * dt;
        p.y += p.vy * dt;
        // warm current for embers
        if (p.k === 'ember') p.vy += 2 * dt;
      } else if (p.k === 'ash') {
        p.x += (p.vx + Math.sin(p.age * 2 + p.rot) * 16) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      } else if (p.k === 'streak' || p.k === 'shoot') {
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (p.k === 'wind') {
        p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.age * 2.2) * 14) * dt;
      } else if (p.k === 'snow') {
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (p.k === 'debris') {
        p.x += (p.vx + Math.sin(p.age * 3) * 18) * dt; p.y += (p.vy + p.age * 26) * dt; p.rot += p.vr * dt;
      } else if (p.k === 'burst' || p.k === 'gold') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.pow(p.drag || 0.94, dt * 60);
        p.vy *= Math.pow(p.drag || 0.94, dt * 60);
        if (p.k === 'gold') p.vy -= 12 * dt;
        p.rot += (p.vr || 0) * dt;
      } else if (p.k === 'puff') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.r += (p.grow || 20) * dt;
        p.vx *= 0.98;
      } else if (p.k === 'ring') {
        p.r += p.vr * dt;
      } else if (p.k === 'crow') {
        p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.age * 1.8) * 8) * dt;
      }
      // pointer repulsion (finale / freedom / plush)
      if (pointer.active && (zone === 'finale' || zone === 'freedom')) {
        var dx = p.x - pointer.x, dy = p.y - pointer.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 12100 && d2 > 0.01) {
          var d = Math.sqrt(d2), f = (110 - d) / 110 * 240 * dt;
          p.x += (dx / d) * f; p.y += (dy / d) * f;
        }
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var k = p.age / p.life;
      var fade = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1;
      if (fade < 0) fade = 0;
      // c04 질주 파티클(속도선·흙먼지)은 말 사진 클립 사각형 밖으로 절대 나가지 않는다
      var gallopFx = (p.k === 'streak' || p.g === 1);
      if (gallopFx) {
        if (!zoneClip) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(zoneClip.left, zoneClip.top, zoneClip.w, zoneClip.h);
        ctx.clip();
      }

      if (p.k === 'dust') {
        ctx.globalCompositeOperation = 'lighter';
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.2);
        g.addColorStop(0, 'rgba(' + p.hue + ',' + (0.75 * fade) + ')');
        g.addColorStop(1, 'rgba(' + p.hue + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.2, 0, 6.283); ctx.fill();
      } else if (p.k === 'ember') {
        ctx.globalCompositeOperation = 'lighter';
        var ge = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        ge.addColorStop(0, 'rgba(255,190,110,' + (0.9 * fade) + ')');
        ge.addColorStop(0.4, 'rgba(255,120,50,' + (0.45 * fade) + ')');
        ge.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = ge;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 5, 0, 6.283); ctx.fill();
      } else if (p.k === 'pollen') {
        ctx.globalCompositeOperation = 'lighter';
        var gp = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.6);
        gp.addColorStop(0, 'rgba(255,230,150,' + (0.85 * fade) + ')');
        gp.addColorStop(0.35, 'rgba(255,210,120,' + (0.35 * fade) + ')');
        gp.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = gp;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.6, 0, 6.283); ctx.fill();
      } else if (p.k === 'ash') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(200,206,222,' + (p.a * fade) + ')';
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.6, p.r * 0.7, 0, 0, 6.283); ctx.fill();
        ctx.restore();
      } else if (p.k === 'wind') {
        ctx.globalCompositeOperation = 'lighter';
        var gw = ctx.createLinearGradient(p.x, p.y, p.x - p.len, p.y - p.curve);
        gw.addColorStop(0, 'rgba(214,226,255,0)');
        gw.addColorStop(0.55, 'rgba(214,226,255,' + (p.a * fade) + ')');
        gw.addColorStop(1, 'rgba(214,226,255,0)');
        ctx.strokeStyle = gw; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x - p.len * 0.5, p.y - p.curve * 0.3 + Math.sin(p.age * 3) * 6, p.x - p.len, p.y - p.curve);
        ctx.stroke();
      } else if (p.k === 'snow') {
        ctx.globalCompositeOperation = 'lighter';
        var spd = Math.max(1, Math.hypot(p.vx, p.vy));
        var sx2 = p.x - p.vx / spd * p.len, sy2 = p.y - p.vy / spd * p.len;
        var gsn = ctx.createLinearGradient(p.x, p.y, sx2, sy2);
        gsn.addColorStop(0, 'rgba(240,246,255,' + (p.a * fade) + ')');
        gsn.addColorStop(1, 'rgba(225,235,255,0)');
        ctx.strokeStyle = gsn; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(sx2, sy2); ctx.stroke();
      } else if (p.k === 'debris') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(74,66,58,' + (p.a * fade) + ')';
        ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        ctx.restore();
      } else if (p.k === 'streak') {
        ctx.globalCompositeOperation = 'lighter';
        var sl = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        sl.addColorStop(0, 'rgba(255,244,214,' + (p.a * fade) + ')');
        sl.addColorStop(1, 'rgba(255,244,214,0)');
        ctx.strokeStyle = sl; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.08, p.y - p.vy * 0.08); ctx.stroke();
      } else if (p.k === 'shoot') {
        ctx.globalCompositeOperation = 'lighter';
        var tailX = p.x - p.vx * (p.len / Math.max(1, Math.hypot(p.vx, p.vy)));
        var tailY = p.y - p.vy * (p.len / Math.max(1, Math.hypot(p.vx, p.vy)));
        var gs = ctx.createLinearGradient(p.x, p.y, tailX, tailY);
        gs.addColorStop(0, 'rgba(235,242,255,' + (p.a * fade) + ')');
        gs.addColorStop(0.3, 'rgba(190,210,255,' + (0.5 * p.a * fade) + ')');
        gs.addColorStop(1, 'rgba(150,180,255,0)');
        ctx.strokeStyle = gs; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tailX, tailY); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,' + (p.a * fade) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.0, 0, 6.283); ctx.fill();
      } else if (p.k === 'burst') {
        ctx.globalCompositeOperation = 'lighter';
        var gb = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.6);
        gb.addColorStop(0, 'rgba(' + p.hue + ',' + (0.95 * fade) + ')');
        gb.addColorStop(0.4, 'rgba(' + p.hue + ',' + (0.35 * fade) + ')');
        gb.addColorStop(1, 'rgba(' + p.hue + ',0)');
        ctx.fillStyle = gb;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.6, 0, 6.283); ctx.fill();
      } else if (p.k === 'gold') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        var gg = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r * 4.4);
        gg.addColorStop(0, 'rgba(255,240,190,' + (0.95 * fade) + ')');
        gg.addColorStop(0.35, 'rgba(255,205,110,' + (0.4 * fade) + ')');
        gg.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(0, 0, p.r * 4.4, 0, 6.283); ctx.fill();
        // 4-point sparkle
        ctx.fillStyle = 'rgba(255,250,225,' + (0.9 * fade) + ')';
        ctx.beginPath();
        var s = p.r * 2.2;
        ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .18, -s * .18, s, 0);
        ctx.quadraticCurveTo(s * .18, s * .18, 0, s);
        ctx.quadraticCurveTo(-s * .18, s * .18, -s, 0);
        ctx.quadraticCurveTo(-s * .18, -s * .18, 0, -s);
        ctx.fill();
        ctx.restore();
      } else if (p.k === 'puff') {
        ctx.globalCompositeOperation = 'source-over';
        var gp2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gp2.addColorStop(0, 'rgba(208,196,170,' + (p.a * fade) + ')');
        gp2.addColorStop(1, 'rgba(190,180,160,0)');
        ctx.fillStyle = gp2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      } else if (p.k === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        var kk = p.age / p.life;
        ctx.strokeStyle = 'rgba(' + p.hue + ',' + (p.a * (1 - kk)) + ')';
        ctx.lineWidth = 2.2 * (1 - kk) + 0.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke();
      } else if (p.k === 'crow') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(p.x, p.y);
        var fl = Math.sin(p.age * p.flap + p.wing);
        ctx.strokeStyle = 'rgba(10,12,22,' + (0.72 * fade) + ')';
        ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.size, -fl * p.size * 0.55);
        ctx.quadraticCurveTo(-p.size * 0.4, -p.size * 0.15, 0, 0);
        ctx.quadraticCurveTo(p.size * 0.4, -p.size * 0.15, p.size, -fl * p.size * 0.55);
        ctx.stroke();
        ctx.restore();
      }
      if (gallopFx) ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now);
    draw();
  }
  requestAnimationFrame(frame);

  /* ---------- public API ---------- */
  var CLEAN_ON_ENTER = { silence: true, reveal: true, finale: true, wake: true };
  window.FX = {
    setZone: function (z) {
      if (!ZONE_TABLE[z]) return;
      if (CLEAN_ON_ENTER[z] && z !== zone) {
        for (var ci = particles.length - 1; ci >= 0; ci--) {
          var k = particles[ci].k;
          if (k === 'crow' || k === 'ash' || k === 'streak') particles.splice(ci, 1);
        }
      }
      zone = z;
    },
    getZone: function () { return zone; },
    setGallop: function (v) { targetEnergy = Math.max(0, Math.min(1, v)); },
    setZoneClip: function (r) { zoneClip = (r && r.w > 0 && r.h > 0) ? r : null; },
    setPlush: function (x, y) { plush.x = x; plush.y = y; },
    setPointer: function (x, y, active) { pointer.x = x; pointer.y = y; pointer.active = !!active; if (window.Cosmos) window.Cosmos.setPointer((x / W - 0.5) * 2, (0.5 - y / H) * 2); },
    starBurst: function (x, y) { spawnStarBurst(x, y); },
    goldBurst: function (x, y, n) { spawnGold(x, y, n || 26, 1); add({ k: 'ring', x: x, y: y, r: 8, vr: 420, life: 0.75, a: 0.95, hue: '255,220,150' }); },
    puff: function (x, y, n) { spawnPuff(x, y, n || 4); }
  };
})();
