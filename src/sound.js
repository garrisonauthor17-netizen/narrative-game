/* 极简 Web Audio 音效：零音频资源，默认关闭，可在“状态”抽屉中开启。 */
(function (root) {
  'use strict';
  let ctx = null;
  let enabled = false;

  function ensureContext() {
    if (!enabled) return null;
    try {
      const Ctor = root.AudioContext || root.webkitAudioContext;
      if (!Ctor) return null;
      if (!ctx) ctx = new Ctor();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, duration, options) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const opts = options || {};
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime + (opts.delay || 0);
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(opts.gain || 0.035, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    } catch {
      /* 音效失败不影响游戏 */
    }
  }

  const Sound = {
    setEnabled(value) {
      enabled = Boolean(value);
      if (enabled) ensureContext();
    },
    isEnabled() {
      return enabled;
    },
    ui() {
      tone(420, 0.045, { type: 'triangle', gain: 0.018 });
    },
    choice() {
      tone(220, 0.08, { type: 'triangle', gain: 0.04, to: 330 });
      tone(440, 0.06, { type: 'sine', gain: 0.02, delay: 0.045 });
    },
    post() {
      tone(520, 0.07, { type: 'square', gain: 0.018 });
      tone(680, 0.09, { type: 'square', gain: 0.014, delay: 0.07 });
    },
    save() {
      tone(660, 0.06, { type: 'sine', gain: 0.03 });
      tone(880, 0.08, { type: 'sine', gain: 0.022, delay: 0.06 });
    },
    error() {
      tone(150, 0.11, { type: 'sawtooth', gain: 0.025, to: 110 });
    },
    ending() {
      [146.83, 196, 246.94, 293.66].forEach((freq, index) => {
        tone(freq, 1.5, { type: 'sine', gain: 0.028, delay: index * 0.13 });
      });
    }
  };

  root.NGSound = Sound;
})(typeof globalThis !== 'undefined' ? globalThis : this);
