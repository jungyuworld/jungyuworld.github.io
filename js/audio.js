/* =========================================================
   audio.js — BGM (YouTube IFrame API, hidden 1px player)
   + lightweight Web Audio SFX + generative fallback music
   ========================================================= */
(function () {
  'use strict';

  var VIDEO_ID = 'hG1gbOjWWdI'; // Norihiro Tsuru - Last Carnival (Acoustic Cafe)

  var AudioEngine = {
    ctx: null,
    unlocked: false,
    desired: true,
    player: null,
    ytReady: false,
    ytFailed: false,
    ytState: 'loading',
    ambientOn: false,
    lastAttempt: 0,
    _blockTimer: null,
    _ambTimer: null,
    _ambStep: 0,
    _noise: null,
    _master: null,
    _fbAudio: undefined,
    _fbAudioFailed: false,

    /* ---------- context ---------- */
    ensureCtx: function () {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
        this._master = this.ctx.createGain();
        this._master.gain.value = 0.9;
        this._master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
      this.unlocked = true;
      return this.ctx;
    },
    _noiseBuffer: function () {
      if (this._noise) return this._noise;
      var ctx = this.ctx; if (!ctx) return null;
      var len = Math.floor(ctx.sampleRate * 1.2);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
      return buf;
    },

    /* ---------- SFX primitives ---------- */
    _beep: function (o) {
      var ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
      var t0 = ctx.currentTime + (o.delay || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0, t0);
      if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t0 + o.dur);
      var gain = o.gain || 0.1;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + (o.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(this._master);
      osc.start(t0); osc.stop(t0 + o.dur + 0.06);
    },
    _noiseBurst: function (o) {
      var ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
      var buf = this._noiseBuffer(); if (!buf) return;
      var t0 = ctx.currentTime + (o.delay || 0);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var flt = ctx.createBiquadFilter();
      flt.type = o.type || 'bandpass';
      flt.frequency.setValueAtTime(o.f0 || 800, t0);
      if (o.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
      flt.Q.value = o.q || 1.0;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.gain || 0.08, t0 + (o.attack || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      src.connect(flt); flt.connect(g); g.connect(this._master);
      src.start(t0); src.stop(t0 + o.dur + 0.05);
    },

    /* ---------- SFX ---------- */
    sfxWhoosh: function () {
      this._noiseBurst({ dur: 0.55, f0: 260, f1: 2200, q: 1.3, gain: 0.075, type: 'bandpass' });
      this._beep({ type: 'sine', f0: 980, f1: 1560, dur: 0.4, gain: 0.035, delay: 0.05 });
    },
    sfxChime: function () {
      this._beep({ type: 'sine', f0: 1318.5, dur: 1.1, gain: 0.07 });
      this._beep({ type: 'sine', f0: 1975.5, dur: 0.8, gain: 0.03, delay: 0.03 });
      this._beep({ type: 'sine', f0: 2637.0, dur: 0.6, gain: 0.018, delay: 0.06 });
    },
    sfxSparkle: function () {
      var base = 1568;
      var self = this;
      [1, 1.25, 1.5, 2].forEach(function (m, i) {
        self._beep({ type: 'sine', f0: base * m, dur: 0.45, gain: 0.035, delay: i * 0.05 });
      });
    },
    sfxPop: function () {
      this._beep({ type: 'sine', f0: 330, f1: 1080, dur: 0.19, gain: 0.16 });
      this._beep({ type: 'triangle', f0: 620, f1: 1480, dur: 0.12, gain: 0.05, delay: 0.015 });
      this._noiseBurst({ dur: 0.05, f0: 3200, f1: 1200, q: 0.8, gain: 0.03 });
    },
    sfxHoof: function () {
      var p = 0.85 + Math.random() * 0.35;
      this._beep({ type: 'sine', f0: 120 * p, f1: 44, dur: 0.12, gain: 0.16 });
      this._noiseBurst({ dur: 0.075, f0: 520, f1: 160, q: 0.7, gain: 0.09, type: 'lowpass' });
    },
    sfxHeartbeat: function () {
      this._beep({ type: 'sine', f0: 72, f1: 36, dur: 0.17, gain: 0.2 });
      this._beep({ type: 'sine', f0: 62, f1: 32, dur: 0.14, gain: 0.13, delay: 0.2 });
    },
    sfxTick: function () {
      this._noiseBurst({ dur: 0.045, f0: 2400, f1: 900, q: 1.4, gain: 0.03 });
    },

    /* ---------- state ---------- */
    _setState: function (s) {
      this.ytState = s;
      try { document.documentElement.setAttribute('data-bgm', s); } catch (e) {}
      var btn = document.getElementById('bgmToggle');
      if (btn) {
        var pressed = (s === 'playing' || s === 'fallback');
        btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        btn.classList.toggle('is-blocked', s === 'blocked' || s === 'error');
      }
    },

    /* ---------- YouTube ---------- */
    init: function () {
      this._setState('loading');
      var self = this;
      if (window.YT && window.YT.Player) { self._createPlayer(); return; }
      window.onYouTubeIframeAPIReady = function () { self._createPlayer(); };
      var tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = function () { self._ytError('script'); };
      var first = document.getElementsByTagName('script')[0];
      first.parentNode.insertBefore(tag, first);
    },
    _createPlayer: function () {
      var self = this;
      if (this.player) return;
      try {
        this.player = new window.YT.Player('yt-player', {
          width: '1', height: '1',
          videoId: VIDEO_ID,
          playerVars: {
            autoplay: 0, loop: 1, playlist: VIDEO_ID, controls: 0, disablekb: 1,
            fs: 0, modestbranding: 1, playsinline: 1, rel: 0, iv_load_policy: 3
          },
          events: {
            onReady: function (e) {
              self.ytReady = true;
              try { e.target.setVolume(55); } catch (err) {}
              if (self.ytState !== 'playing') self._setState('ready');
              if (self.desired) self._tryPlay();
            },
            onStateChange: function (e) {
              if (e.data === 1) { self._setState('playing'); }
              else if (e.data === 2) { self._setState(self.desired ? 'blocked' : 'paused'); }
              else if (e.data === 0 && self.desired) {
                try { e.target.seekTo(0); e.target.playVideo(); } catch (err) {}
              }
            },
            onError: function (e) { self._ytError('error ' + (e && e.data)); }
          }
        });
      } catch (err) {
        this._ytError('exception');
      }
    },
    _ytError: function (why) {
      this.ytFailed = true;
      this.lastError = why;
      this._setState('error');
      if (this.desired) this._useFallback();
    },
    _tryPlay: function (force) {
      if (this.ytFailed) { this._useFallback(); return; }
      if (!this.player || !this.ytReady) return;
      var now = Date.now();
      if (!force && now - this.lastAttempt < 1400) return;
      this.lastAttempt = now;
      try { this.player.playVideo(); } catch (e) {}
      var self = this;
      clearTimeout(this._blockTimer);
      this._blockTimer = setTimeout(function () {
        if (self.ytState !== 'playing' && !self.ytFailed && !self.ambientOn) {
          // 버퍼링·모바일 첫 터치 대기 중일 수도 있으므로 강제 폴백하지 않는다.
          // 대기 상태(blocked)만 표시하고, 다음 터치/스크롤에서 _tryPlay가 She & Him 재생을 다시 시도한다.
          // 실제 onError(100/101/150 등)가 났을 때만 _ytError → _useFallback 으로 넘어간다.
          self._setState('blocked');
        }
      }, 2400);
    },

    /* ---------- gesture ---------- */
    bindGesture: function () {
      var self = this;
      function handler() {
        self.ensureCtx();
        if (self.desired && self.ytState !== 'playing') self._tryPlay(false);
      }
      document.addEventListener('pointerdown', handler, { passive: true });
      document.addEventListener('keydown', handler, { passive: true });
      document.addEventListener('wheel', handler, { passive: true });
      document.addEventListener('touchstart', handler, { passive: true });
      // first scroll also tries to start the music (autoplay attempt on entry)
      var onFirstScroll = function () { handler(); window.removeEventListener('scroll', onFirstScroll); };
      window.addEventListener('scroll', onFirstScroll, { passive: true });
    },
    requestPlayFromGesture: function () {
      this.ensureCtx();
      this.desired = true;
      this._tryPlay(true);
    },

    /* ---------- toggle ---------- */
    toggle: function () {
      this.ensureCtx();
      if (this.ytFailed || this.ambientOn) {
        if (this.ambientOn) {
          this.desired = false;
          this.stopFallback();
          this._setState('fallback-paused');
        } else {
          this.desired = true;
          this._useFallback();
        }
        return;
      }
      if (this.ytState === 'playing') {
        this.desired = false;
        try { this.player && this.player.pauseVideo(); } catch (e) {}
        this._setState('paused');
      } else {
        this.desired = true;
        this._tryPlay(true);
      }
    },

    /* ---------- fallback: original dreamy acoustic track (mp3) + generative synth bed ---------- */
    _ensureFbAudio: function () {
      if (this._fbAudio !== undefined) return this._fbAudio;
      var self = this;
      try {
        if (!window.Audio) { this._fbAudio = null; return null; }
        var a = new Audio('assets/bgm_ambient.mp3');
        a.loop = true;
        a.preload = 'auto';
        a.volume = 0.55;
        a.addEventListener('playing', function () { self.stopSynth(); self.ambientOn = true; self._setState('fallback'); });
        a.addEventListener('error', function () { self._fbAudioFailed = true; self.startAmbient(); });
        this._fbAudio = a;
      } catch (e) { this._fbAudio = null; }
      return this._fbAudio;
    },
    _useFallback: function () {
      if (this.ambientOn) {
        var a0 = this._ensureFbAudio();
        if (a0 && a0.paused && !this._fbAudioFailed) { try { var p0 = a0.play(); if (p0 && p0.catch) p0.catch(function () {}); } catch (e0) {} }
        return;
      }
      this.ensureCtx();
      this.ambientOn = true;
      this._setState('fallback');
      var self = this;
      var a = this._ensureFbAudio();
      if (a && !this._fbAudioFailed) {
        try {
          var pr = a.play();
          if (pr && pr.catch) pr.catch(function () {
            // autoplay blocked until a gesture: soft synth bed while waiting
            self.startAmbient();
          });
        } catch (e) { this.startAmbient(); }
      } else {
        this.startAmbient();
      }
    },
    stopFallback: function () {
      this.ambientOn = false;
      if (this._fbAudio && !this._fbAudio.paused) { try { this._fbAudio.pause(); } catch (e) {} }
      this.stopSynth();
    },
    startAmbient: function () {
      if (this._ambTimer) return;
      var ctx = this.ctx; if (!ctx) return;
      this.ambientOn = true;
      this._setState('fallback');
      var self = this;
      var chords = [
        [130.81, 196.00, 329.63, 392.00],
        [110.00, 164.81, 261.63, 329.63],
        [87.31, 130.81, 220.00, 261.63],
        [98.00, 146.83, 246.94, 293.66]
      ];
      var melody = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.5, 784.0, 659.25];
      function playChord(notes) {
        var t0 = ctx.currentTime + 0.05;
        notes.forEach(function (f, i) {
          var o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
          o.type = i === 0 ? 'triangle' : 'sine';
          o.frequency.value = f;
          lp.type = 'lowpass'; lp.frequency.value = 900;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.035 - i * 0.004, t0 + 1.6);
          g.gain.linearRampToValueAtTime(0.0001, t0 + 6.5);
          o.connect(lp); lp.connect(g); g.connect(self._master);
          o.start(t0); o.stop(t0 + 6.8);
        });
        // gentle pluck
        var mf = melody[Math.floor(Math.random() * melody.length)];
        var po = ctx.createOscillator(), pg = ctx.createGain();
        po.type = 'sine'; po.frequency.value = mf;
        pg.gain.setValueAtTime(0.0001, t0 + 1.2);
        pg.gain.exponentialRampToValueAtTime(0.03, t0 + 1.3);
        pg.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.8);
        po.connect(pg); pg.connect(self._master);
        po.start(t0 + 1.2); po.stop(t0 + 4.0);
      }
      playChord(chords[0]);
      this._ambTimer = setInterval(function () {
        self._ambStep = (self._ambStep + 1) % chords.length;
        playChord(chords[self._ambStep]);
      }, 6000);
    },
    stopSynth: function () {
      if (this._ambTimer) { clearInterval(this._ambTimer); this._ambTimer = null; }
    }
  };

  window.AudioEngine = AudioEngine;
})();
