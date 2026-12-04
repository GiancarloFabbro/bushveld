/* Bushveld — Web Audio sound kit: synthesised animal calls and bushveld ambience (no audio files). */
(function (root) {
  'use strict';
  let ctx = null, master = null;
  let enabled = true;
  try { enabled = localStorage.getItem('bushveld.sound') !== 'off'; } catch (e) { /* ignore */ }

  function ac() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, peak, att, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(freq, dur, type, vol, when, slide, dest) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    env(g, t, vol || 0.2, 0.012, dur);
    o.connect(g).connect(dest || master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function nbuf() {
    const c = ac();
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  function noise(dur, vol, when, freq, type, q, att) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (when || 0);
    const src = c.createBufferSource(); src.buffer = nbuf();
    const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 900; if (q) f.Q.value = q;
    const g = c.createGain(); env(g, t, vol || 0.3, att || 0.005, dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  /** Sawtooth voice through a filter — the basis of the animal calls. */
  function voice(opts) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (opts.when || 0);
    const o = c.createOscillator(); o.type = opts.type || 'sawtooth';
    o.frequency.setValueAtTime(opts.f0, t);
    (opts.path || []).forEach(([f, at]) => o.frequency.exponentialRampToValueAtTime(f, t + at));
    if (opts.vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = opts.vib[0]; lg.gain.value = opts.vib[1];
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + opts.dur + 0.1);
    }
    const f = c.createBiquadFilter(); f.type = opts.filter || 'lowpass'; f.frequency.value = opts.ff || 800; f.Q.value = opts.q || 1;
    const g = c.createGain(); env(g, t, opts.vol || 0.2, opts.att || 0.05, opts.dur);
    o.connect(f).connect(g).connect(master);
    o.start(t); o.stop(t + opts.dur + 0.1);
  }

  const CALLS = {
    lion() { // a rolling roar that swells then fades into grunts
      voice({ f0: 95, path: [[140, 0.35], [70, 1.1]], dur: 1.2, ff: 520, q: 2, vol: 0.32, att: 0.25, vib: [9, 6] });
      noise(1.1, 0.12, 0, 380, 'bandpass', 1.2, 0.25);
      voice({ f0: 80, path: [[60, 0.25]], dur: 0.28, ff: 400, vol: 0.18, when: 1.25 });
      voice({ f0: 78, path: [[58, 0.22]], dur: 0.25, ff: 380, vol: 0.14, when: 1.6 });
    },
    elephant() { // brassy trumpet with a wobble
      voice({ f0: 380, path: [[640, 0.15], [560, 0.55], [420, 0.8]], dur: 0.85, filter: 'bandpass', ff: 1100, q: 1.4, vol: 0.28, att: 0.04, vib: [14, 22] });
      voice({ f0: 760, path: [[1280, 0.15], [1100, 0.55], [840, 0.8]], dur: 0.8, filter: 'bandpass', ff: 1800, q: 2, vol: 0.08, att: 0.04 });
    },
    rhino() { // two huffing snorts
      noise(0.22, 0.4, 0, 520, 'bandpass', 1.5, 0.01);
      noise(0.3, 0.35, 0.3, 420, 'bandpass', 1.5, 0.01);
      voice({ f0: 90, path: [[70, 0.2]], dur: 0.22, ff: 300, vol: 0.12, when: 0.3 });
    },
    leopard() { // the leopard's distinctive "sawing" call
      for (let i = 0; i < 5; i++) {
        const w = i * 0.26;
        voice({ f0: 85, path: [[105, 0.06], [75, 0.14]], dur: 0.16, ff: 700, q: 3, vol: 0.22, att: 0.02, when: w });
        noise(0.14, 0.12, w, 900, 'bandpass', 2, 0.02);
      }
    },
    buffalo() { // a deep bellowing grunt
      voice({ f0: 72, path: [[58, 0.5]], dur: 0.55, type: 'square', ff: 260, vol: 0.26, att: 0.06 });
      noise(0.45, 0.1, 0, 220, 'lowpass', 1, 0.05);
    },
  };

  // ---- ambience: wind, cicadas and distant birds
  let amb = null;
  function startAmbience() {
    const c = ac(); if (!c || amb) return;
    const out = c.createGain(); out.gain.value = 0.0001; out.connect(master);
    out.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 3);
    // wind
    const w = c.createBufferSource(); w.buffer = nbuf(); w.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380;
    const wg = c.createGain(); wg.gain.value = 0.05;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.03;
    lfo.connect(lg).connect(wg.gain); lfo.start();
    w.connect(wf).connect(wg).connect(out); w.start();
    // cicadas: high band-passed noise, amplitude-modulated
    const ci = c.createBufferSource(); ci.buffer = nbuf(); ci.loop = true;
    const cf = c.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 5200; cf.Q.value = 8;
    const cg = c.createGain(); cg.gain.value = 0;
    const am = c.createOscillator(), amg = c.createGain(); am.frequency.value = 38; amg.gain.value = 0.012;
    am.connect(amg).connect(cg.gain); am.start();
    const swell = c.createGain(); swell.gain.value = 0.6;
    const sl = c.createOscillator(), slg = c.createGain(); sl.frequency.value = 0.045; slg.gain.value = 0.5;
    sl.connect(slg).connect(swell.gain); sl.start();
    ci.connect(cf).connect(cg).connect(swell).connect(out); ci.start();
    // birds
    const bird = () => {
      if (!amb) return;
      const t0 = Math.random() * 0.2;
      const kind = Math.random();
      if (kind < 0.4) { // "go-away-bird"-ish descending call
        tone(1500, 0.18, 'sine', 0.025, t0, 900, out); tone(1400, 0.2, 'sine', 0.02, t0 + 0.25, 800, out);
      } else if (kind < 0.75) { // sunbird twitter
        for (let i = 0; i < 5; i++) tone(3200 + Math.random() * 900, 0.05, 'sine', 0.012, t0 + i * 0.07, 4200, out);
      } else { // dove "work harder"
        tone(520, 0.22, 'sine', 0.03, t0, 480, out); tone(560, 0.3, 'sine', 0.03, t0 + 0.32, 500, out); tone(500, 0.25, 'sine', 0.025, t0 + 0.72, 460, out);
      }
      amb.timer = setTimeout(bird, 3500 + Math.random() * 7000);
    };
    amb = { out, nodes: [w, lfo, ci, am, sl] };
    amb.timer = setTimeout(bird, 2000);
  }
  function stopAmbience() {
    if (!amb) return;
    const c = ac(); const a = amb; amb = null;
    clearTimeout(a.timer);
    a.out.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6);
    setTimeout(() => a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } }), 800);
  }

  const S = {
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem('bushveld.sound', enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
      if (!enabled) stopAmbience(); else if (S.wantAmbience) startAmbience();
      return enabled;
    },
    wantAmbience: false,
    ambience(on) { S.wantAmbience = on; if (on && enabled) startAmbience(); else stopAmbience(); },
    call(animal) { if (enabled && CALLS[animal]) setTimeout(CALLS[animal], 120); },
    play(name) {
      if (!enabled) return;
      switch (name) {
        case 'select': tone(660, 0.07, 'triangle', 0.07); break;
        case 'rotate': noise(0.06, 0.12, 0, 2500, 'bandpass', 2); tone(300, 0.05, 'triangle', 0.05, 0, 360); break;
        case 'tile': noise(0.16, 0.3, 0, 600); tone(120, 0.16, 'sine', 0.22, 0, 70); break;
        case 'token': tone(240, 0.08, 'sine', 0.16, 0, 160); noise(0.05, 0.12, 0, 1800, 'bandpass', 3); break;
        case 'badge': [784, 988, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, i * 0.07)); break;
        case 'wipe': noise(0.4, 0.16, 0, 1600, 'bandpass', 0.8, 0.05); break;
        case 'turn': tone(392, 0.12, 'sine', 0.06); tone(523, 0.16, 'sine', 0.06, 0.09); break;
        case 'error': tone(160, 0.14, 'triangle', 0.08); break;
        case 'swell': [392, 494, 587].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, i * 0.06)); break;
        case 'sighting': // marimba-style flourish
          [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.35, 'sine', 0.12, i * 0.08); tone(f * 4, 0.05, 'sine', 0.03, i * 0.08); });
          break;
        case 'stamp': noise(0.12, 0.5, 0, 300); tone(80, 0.2, 'sine', 0.3, 0, 50); break;
        case 'end': // marimba fanfare over a drum
          [0, 0.18, 0.3, 0.6].forEach((w) => { tone(90, 0.25, 'sine', 0.3, w, 50); noise(0.08, 0.12, w, 300); });
          [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, 0.2 + i * 0.14));
          break;
        case 'drum': [0, 0.18, 0.3].forEach((w) => { tone(90, 0.2, 'sine', 0.32, w, 50); noise(0.08, 0.14, w, 300); }); break;
      }
    },
  };
  root.SV.Sound = S;
})(window);
