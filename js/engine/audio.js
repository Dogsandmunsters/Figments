/* Sound. Music is the original MIDI rendered to MP3 (assets/music). Everything else - effects, character
   voices, countryside - is made on the fly here, so any sound can be changed by editing a line of numbers. */
'use strict';
(function () {
  const F = FIG,
    A = (F.audio = { on: true, ctx: null, captions: true });
  let out,
    noiseBuf,
    amb,
    ambKind = null,
    music = null,
    wet;
  const rnd = (a, b) => a + (b - a) * Math.random(); // sound variation never touches the game's own dice

  A.unlock = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (A.ctx = new C());
    out = c.createGain();
    out.gain.value = A.on ? 0.9 : 0;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -12;
    lim.ratio.value = 6;
    out.connect(lim);
    lim.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a small room, for indoors
    const n = (c.sampleRate * 0.5) | 0,
      ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const q = ir.getChannelData(ch);
      for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    const cv = c.createConvolver();
    cv.buffer = ir;
    wet = c.createGain();
    wet.gain.value = 0;
    wet.connect(cv);
    cv.connect(out);
    if (ambKind) {
      const k = ambKind;
      ambKind = null;
      A.ambience(k);
    }
  };

  A.setOn = function (v) {
    A.on = v;
    if (out) out.gain.setTargetAtTime(v ? 0.9 : 0, A.ctx.currentTime, 0.05);
    if (music) music.el.muted = !v;
    if (!v && window.speechSynthesis) speechSynthesis.cancel();
  };

  A.room = v => {
    if (wet) wet.gain.setTargetAtTime(v, A.ctx.currentTime, 0.2);
  };

  // ---- building blocks ------------------------------------------------------------
  function bus(vol, pan) {
    const c = A.ctx,
      g = c.createGain();
    g.gain.value = vol;
    let last = g;
    if (c.createStereoPanner && pan) {
      const p = c.createStereoPanner();
      p.pan.value = F.clamp(pan, -1, 1);
      g.connect(p);
      last = p;
    }
    last.connect(out);
    last.connect(wet);
    return g;
  }

  function env(g, t, a, d, v) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(b, o) {
    // f -> f2 over time t
    const c = A.ctx,
      t = c.currentTime + (o.at || 0),
      q = c.createOscillator(),
      g = c.createGain();
    q.type = o.type || 'sine';
    q.frequency.setValueAtTime(o.f, t);
    if (o.f2) q.frequency.exponentialRampToValueAtTime(o.f2, t + (o.slide || o.t));
    if (o.vib) {
      const l = c.createOscillator(),
        lg = c.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1];
      l.connect(lg);
      lg.connect(q.frequency);
      l.start(t);
      l.stop(t + o.t + 0.1);
    }
    env(g, t, o.a || 0.004, o.t, o.v === undefined ? 0.3 : o.v);
    q.connect(g);
    g.connect(b);
    q.start(t);
    q.stop(t + o.t + (o.a || 0) + 0.1);
  }

  function hiss(b, o) {
    // filtered noise
    const c = A.ctx,
      t = c.currentTime + (o.at || 0),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.t);
    env(g, t, o.a || 0.003, o.t, o.v === undefined ? 0.3 : o.v);
    s.connect(f);
    f.connect(g);
    g.connect(b);
    s.start(t, Math.random() * 1.5);
    s.stop(t + o.t + (o.a || 0) + 0.1);
  }

  const many = (n, gap, f) => {
    for (let i = 0; i < n; i++) f(i, i * gap);
  };

  // ---- effects ----------------------------------------------------------------------
  const FX = (A.fx = {
    step: b => hiss(b, { f: rnd(260, 420), q: 0.8, t: 0.06, v: 0.1, type: 'lowpass' }),
    pat: b => {
      hiss(b, { f: 900, t: 0.05, v: 0.16 });
      tone(b, { f: 190, f2: 120, t: 0.07, v: 0.16 });
    },
    pick: b => tone(b, { f: 420, f2: 760, t: 0.09, v: 0.16, type: 'triangle' }),
    put: b => {
      tone(b, { f: 180, f2: 90, t: 0.1, v: 0.3 });
      hiss(b, { f: 700, t: 0.05, v: 0.12 });
    },
    cup: b => {
      tone(b, { f: 2450, t: 0.16, v: 0.07 });
      tone(b, { f: 3710, t: 0.1, v: 0.05 });
    },
    thud: b => {
      tone(b, { f: 120, f2: 48, t: 0.26, v: 0.7 });
      hiss(b, { f: 300, type: 'lowpass', t: 0.12, v: 0.4 });
    },
    thunk: b => {
      tone(b, { f: 150, f2: 62, t: 0.22, v: 0.7 });
      hiss(b, { f: 520, type: 'lowpass', t: 0.1, v: 0.4 });
      tone(b, { f: 330, t: 0.06, v: 0.12, type: 'triangle' });
    },
    doorOpen: b => {
      tone(b, { f: 210, f2: 330, t: 0.5, v: 0.045, type: 'sawtooth', vib: [23, 34] });
      hiss(b, { f: 400, t: 0.1, v: 0.2 });
    },
    doorClose: b => {
      tone(b, { f: 105, f2: 60, t: 0.22, v: 0.6 });
      hiss(b, { f: 700, t: 0.07, v: 0.35 });
      tone(b, { f: 900, t: 0.03, v: 0.08, at: 0.05, type: 'square' });
    },
    bell: b => {
      for (const [f, at] of [
        [1318, 0],
        [1046, 0.34]
      ]) {
        tone(b, { f, t: 1.2, v: 0.22, at });
        tone(b, { f: f * 2.76, t: 0.5, v: 0.07, at });
        tone(b, { f: f * 5.4, t: 0.18, v: 0.03, at });
      }
    },
    knock: b =>
      many(3, 0.19, (i, at) => {
        tone(b, { f: 230, f2: 150, t: 0.07, v: 0.5, at });
        hiss(b, { f: 900, t: 0.03, v: 0.3, at });
      }),
    paper: b =>
      many(9, 0.06, (i, at) =>
        hiss(b, { f: rnd(2200, 5200), q: 0.8, t: rnd(0.03, 0.09), v: rnd(0.08, 0.22), at: at + rnd(0, 0.03) })
      ),
    rustle: b => many(3, 0.07, (i, at) => hiss(b, { f: rnd(2600, 4200), t: 0.08, v: 0.09, at })),
    sweep: b => hiss(b, { f: 2600, f2: 1500, q: 0.7, t: 0.24, a: 0.06, v: 0.2 }),
    pour: b => {
      hiss(b, { f: 900, f2: 1500, q: 2.5, t: 1.4, a: 0.1, v: 0.16 });
      many(12, 0.11, (i, at) => tone(b, { f: rnd(420, 900), f2: rnd(900, 1500), t: 0.06, v: 0.05, at }));
    },
    sprinkle: b => {
      hiss(b, { f: 4200, q: 0.6, t: 1.1, a: 0.1, v: 0.1 });
      many(14, 0.08, (i, at) => tone(b, { f: rnd(1500, 3200), t: 0.03, v: 0.025, at }));
    },
    tap: b => {
      tone(b, { f: 1250, f2: 1700, t: 0.12, v: 0.03, type: 'square' });
      hiss(b, { f: 1300, q: 0.8, t: 2.6, a: 0.2, v: 0.16 });
    },
    splash: b => {
      hiss(b, { f: 1500, f2: 400, q: 0.5, t: 0.55, v: 0.5 });
      many(8, 0.05, (i, at) => tone(b, { f: rnd(500, 1100), f2: rnd(1100, 1900), t: 0.07, v: 0.06, at: 0.1 + at }));
    },
    bigSplash: b => {
      hiss(b, { f: 900, f2: 220, q: 0.4, t: 1.1, v: 1.0 });
      tone(b, { f: 130, f2: 50, t: 0.4, v: 0.7 });
      many(18, 0.06, (i, at) => tone(b, { f: rnd(400, 1000), f2: rnd(1000, 1900), t: 0.08, v: 0.07, at: 0.2 + at }));
    },
    plop: b => tone(b, { f: 300, f2: 920, t: 0.11, v: 0.34 }),
    drip: b => tone(b, { f: 620, f2: 1240, t: 0.08, v: 0.16 }),
    kick: b => {
      tone(b, { f: 190, f2: 70, t: 0.13, v: 0.7 });
      hiss(b, { f: 1200, t: 0.03, v: 0.28 });
    },
    bounce: b => tone(b, { f: 240, f2: 110, t: 0.1, v: 0.32 }),
    splat: b => {
      hiss(b, { f: 500, f2: 180, type: 'lowpass', t: 0.2, v: 0.8 });
      tone(b, { f: 90, f2: 42, t: 0.22, v: 0.6 });
      many(4, 0.04, (i, at) => hiss(b, { f: rnd(700, 1500), q: 3, t: 0.05, v: 0.12, at: 0.04 + at }));
    },
    smash: b => {
      hiss(b, { f: 5200, q: 0.4, t: 0.32, v: 0.7 });
      many(16, 0.035, (i, at) => tone(b, { f: rnd(2200, 6800), t: rnd(0.08, 0.3), v: rnd(0.03, 0.1), at: at + rnd(0, 0.03) }));
    },
    meow: b => {
      voiceAt(
        b,
        0,
        0.62,
        520,
        [
          [0, 'i', 3],
          [0.25, 'a', 7],
          [0.7, 'o', 0],
          [1, 'u', -5]
        ],
        1.5,
        0.5
      );
    },
    boomf: b => {
      tone(b, { f: 86, f2: 26, t: 1.2, v: 1.2 });
      hiss(b, { f: 500, f2: 70, type: 'lowpass', t: 1.3, v: 1.3 });
      hiss(b, { f: 1800, t: 0.12, v: 0.5 });
      hiss(b, { f: 240, type: 'lowpass', t: 2.4, a: 0.5, v: 0.24 });
    },
    sparkle: b =>
      many(9, 0.055, (i, at) =>
        tone(b, { f: 1200 * Math.pow(2, [0, 4, 7, 12, 16, 19, 24, 28, 31][i] / 12), t: 0.35, v: 0.055, at })
      ),
    tidy: b => {
      many(6, 0.04, (i, at) => tone(b, { f: 1568 * Math.pow(2, [0, 5, 9, 12, 17, 21][i] / 12), t: 0.4, v: 0.06, at }));
      hiss(b, { f: 6000, f2: 9000, t: 0.3, v: 0.07 });
    },
    bird: b => many(7, 0.085, (i, at) => tone(b, { f: rnd(2300, 3300), f2: rnd(2900, 4300), t: 0.07, v: 0.1, at })),
    whoosh: b => hiss(b, { f: 500, f2: 2600, q: 0.9, t: 0.4, a: 0.12, v: 0.3 }),
    throw: b => hiss(b, { f: 700, f2: 1900, q: 1, t: 0.28, a: 0.07, v: 0.22 }),
    slurp: b => {
      hiss(b, { f: 700, f2: 2100, q: 5, t: 0.5, a: 0.1, v: 0.5 });
      tone(b, { f: 190, f2: 430, t: 0.5, v: 0.05, type: 'sawtooth', vib: [27, 40] });
    },
    sip: b => hiss(b, { f: 1500, f2: 3000, q: 4, t: 0.22, a: 0.05, v: 0.22 }),
    munch: b =>
      many(3, 0.15, (i, at) => {
        hiss(b, { f: rnd(900, 1700), q: 1.3, t: 0.06, v: 0.2, at });
      }),
    gulp: b => tone(b, { f: 330, f2: 130, t: 0.13, v: 0.28 }),
    drip2: b => {
      tone(b, { f: 500, f2: 210, t: 0.22, v: 0.14 });
      hiss(b, { f: 700, q: 4, t: 0.16, v: 0.16, at: 0.12 });
    },
    strike: b => {
      hiss(b, { f: 5200, q: 1.4, t: 0.05, v: 0.5 });
      tone(b, { f: 3100, t: 0.05, v: 0.09, type: 'square' });
    },
    whumph: b => {
      hiss(b, { f: 200, f2: 700, type: 'lowpass', t: 0.7, a: 0.1, v: 0.8 });
    },
    puff: b => hiss(b, { f: 900, f2: 400, q: 0.7, t: 0.22, a: 0.03, v: 0.35 }),
    clink: b => {
      tone(b, { f: rnd(2000, 2600), t: 0.14, v: 0.08 });
      tone(b, { f: rnd(3000, 3900), t: 0.09, v: 0.05 });
    },
    bubbles: b =>
      many(9, 0.1, (i, at) => tone(b, { f: rnd(350, 800), f2: rnd(800, 1600), t: 0.05, v: 0.05, at: at + rnd(0, 0.05) })),
    gate: b => {
      tone(b, { f: 640, f2: 980, t: 0.55, v: 0.07, type: 'sawtooth', vib: [31, 90] });
      tone(b, { f: 900, f2: 520, t: 0.6, v: 0.06, type: 'sawtooth', vib: [27, 80], at: 0.75 });
      hiss(b, { f: 500, t: 0.08, v: 0.2, at: 1.4 });
    },
    boing: b => tone(b, { f: 160, f2: 420, t: 0.35, v: 0.2, type: 'triangle', vib: [18, 40] }),
    slap: b => {
      hiss(b, { f: 1700, q: 0.5, t: 0.07, v: 1 });
      tone(b, { f: 300, f2: 120, t: 0.08, v: 0.4 });
    },
    brush: b => hiss(b, { f: 1700, f2: 2500, q: 0.9, t: 0.22, a: 0.05, v: 0.12 }),
    squeak: b => tone(b, { f: 1500, f2: 1900, t: 0.12, v: 0.035, type: 'sawtooth', vib: [40, 160] }),
    scratch: b => many(4, 0.07, (i, at) => hiss(b, { f: 3400, q: 1.4, t: 0.04, v: 0.18, at })),
    poof: b => {
      hiss(b, { f: 2600, f2: 700, q: 0.5, t: 0.35, v: 0.25 });
    },
    reel: b => many(10, 0.045, (i, at) => tone(b, { f: 1900, t: 0.015, v: 0.06, type: 'square', at })),
    tick: b => tone(b, { f: 1500, t: 0.03, v: 0.035, type: 'square' }),
    tock: b => tone(b, { f: 1050, t: 0.035, v: 0.035, type: 'square' }),
    crackle: b => hiss(b, { f: rnd(1400, 4200), q: 2, t: rnd(0.01, 0.04), v: rnd(0.05, 0.22) })
  });

  // How much each effect is turned up (1 = as written above). Set by measuring them all against the music.
  const LOUDER = (A.louder = {
    step: 11,
    squeak: 6,
    doorOpen: 4,
    crackle: 3,
    tick: 2.8,
    tock: 2.8,
    sip: 3,
    munch: 2.7,
    strike: 2.7,
    rustle: 2.5,
    pat: 2.5,
    pick: 2.4,
    cup: 2.3,
    clink: 2.3,
    scratch: 2.3,
    brush: 2.2,
    poof: 2,
    pour: 1.9,
    puff: 1.8,
    reel: 1.8,
    bubbles: 1.8,
    drip: 1.7,
    drip2: 1.7,
    paper: 1.7,
    throw: 1.7,
    bounce: 1.7,
    put: 1.6,
    gate: 1.5,
    gulp: 1.4,
    slurp: 1.4,
    boing: 1.4
  });

  A.sfx = function (name, o) {
    if (!A.ctx || !A.on || !FX[name]) return;
    o = o || {};
    try {
      FX[name](bus((o.vol === undefined ? 1 : o.vol) * 0.8 * (LOUDER[name] || 1), o.pan || 0));
    } catch (e) {
      /* a missing sound must never stop the game */
    }
  };

  // ---- voices: a buzz through three moving resonances, like a mouth ---------------------
  const V = {
    a: [730, 1090, 2440],
    e: [530, 1840, 2480],
    i: [290, 2290, 3010],
    o: [530, 840, 2410],
    u: [310, 870, 2240],
    m: [240, 1000, 2100]
  };

  const WHO = {
    filbert: { f: 262, s: 1.28, r: 1.12, v: 0.52 },
    clyde: { f: 158, s: 1.03, r: 1, v: 0.6 },
    drizzle: { f: 116, s: 0.88, r: 0.78, v: 0.72, nasal: 1 },
    rug: { f: 104, s: 0.84, r: 0.8, v: 0.7 }
  };

  function voiceAt(b, at, dur, f0, track, scale, vol, breath) {
    // track: [position 0..1, vowel, semitones]
    const c = A.ctx,
      t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain(),
      fs = [0, 1, 2].map(i => {
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = [7, 10, 11][i];
        const k = c.createGain();
        k.gain.value = [1, 0.55, 0.22][i];
        o.connect(f);
        f.connect(k);
        k.connect(g);
        return f;
      });
    o.type = 'sawtooth';
    const l = c.createOscillator(),
      lg = c.createGain();
    l.frequency.value = 5.6;
    lg.gain.value = f0 * 0.012;
    l.connect(lg);
    lg.connect(o.frequency);
    track.forEach(([p, v, st], i) => {
      const T = t + p * dur,
        hz = f0 * Math.pow(2, st / 12);
      if (!i) {
        o.frequency.setValueAtTime(hz, t);
        fs.forEach((f, k) => f.frequency.setValueAtTime(V[v][k] * scale, t));
      } else {
        o.frequency.linearRampToValueAtTime(hz, T);
        fs.forEach((f, k) => f.frequency.linearRampToValueAtTime(V[v][k] * scale, T));
      }
    });
    const hush = track[0][1] === 'm' ? 0.75 : 1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * hush * 2.2, t + Math.min(0.05, dur * 0.3));
    g.gain.setValueAtTime(vol * hush * 2.2, t + dur * 0.65);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    g.connect(b);
    o.start(t);
    l.start(t);
    o.stop(t + dur + 0.05);
    l.stop(t + dur + 0.05);
    if (breath) hiss(b, { f: 1100 * scale, q: 0.7, t: dur, a: dur * 0.3, v: breath, at });
  }

  // each mood is a list of syllables: [length, breath, [position, vowel, pitch] ...]
  const MOOD = {
    hello: [
      [0.17, 0, [0, 'm', 0], [1, 'm', 4]],
      [0.26, 0, [0, 'm', 5], [1, 'm', 1]]
    ],
    happy: [0, -1, -2, -4].map(p => [0.1, 0.02, [0, 'a', p + 5], [1, 'a', p + 2]]),
    giggle: [3, 5, 3, 6, 4].map(p => [0.075, 0.02, [0, 'i', p + 4], [1, 'e', p + 1]]),
    sigh: [[1.05, 0.16, [0, 'a', 3], [0.3, 'o', 2], [1, 'u', -6]]],
    gasp: [
      [0.13, 0.25, [0, 'a', 2], [1, 'a', 7]],
      [0.3, 0.05, [0, 'o', 9], [1, 'u', 4]]
    ],
    ask: [[0.32, 0, [0, 'm', 0], [0.5, 'm', 1], [1, 'm', 8]]],
    shrug: [
      [0.16, 0, [0, 'm', 2], [1, 'm', 3]],
      [0.16, 0, [0, 'm', -1], [1, 'm', -2]],
      [0.24, 0, [0, 'm', 1], [1, 'm', 4]]
    ],
    no: [
      [0.16, 0, [0, 'm', 6], [1, 'm', 5]],
      [0.24, 0, [0, 'm', 1], [1, 'm', -2]]
    ],
    grumble: [
      [0.22, 0.02, [0, 'u', -4], [1, 'o', -6]],
      [0.18, 0.02, [0, 'o', -5], [1, 'u', -3]],
      [0.34, 0.03, [0, 'u', -6], [1, 'm', -9]]
    ],
    cross: [
      [0.12, 0.03, [0, 'u', 0], [1, 'a', 3]],
      [0.36, 0.05, [0, 'a', 4], [1, 'a', -5]]
    ],
    point: [[0.2, 0.03, [0, 'e', 4], [0.4, 'a', 9], [1, 'a', 6]]],
    yum: [[0.62, 0, [0, 'm', 0], [0.45, 'm', 6], [1, 'm', 1]]],
    yes: [[0.3, 0, [0, 'm', 4], [0.4, 'm', 0], [1, 'm', 6]]],
    ow: [[0.42, 0.04, [0, 'a', 10], [0.3, 'a', 8], [1, 'u', -2]]],
    wow: [[0.75, 0.03, [0, 'u', -2], [0.42, 'a', 6], [1, 'u', -3]]],
    gosh: [
      [0.4, 0.02, [0, 'u', 1], [0.3, 'o', 5], [1, 'o', 1]],
      [0.3, 0.22, [0, 'u', -40], [1, 'u', -40]]
    ],
    hooray: [
      [0.18, 0.06, [0, 'u', 2], [1, 'u', 4]],
      [0.62, 0.03, [0, 'e', 9], [0.5, 'e', 12], [1, 'i', 7]]
    ],
    cooee: [
      [0.42, 0, [0, 'u', 0], [1, 'u', 0]],
      [0.48, 0, [0, 'i', 9], [0.8, 'i', 9], [1, 'i', 6]]
    ],
    sneeze: [
      [0.24, 0.22, [0, 'a', 2], [1, 'a', 6]],
      [0.24, 0.25, [0, 'a', 5], [1, 'a', 11]],
      [0.1, 0.02, [0, 'i', 8], [1, 'u', 4]],
      [0.38, 1.1, [0, 'u', 2], [1, 'u', -8]]
    ],
    splutter: [
      [0.08, 0.5, [0, 'u', 2], [1, 'u', 0]],
      [0.09, 0.5, [0, 'e', 3], [1, 'u', -1]],
      [0.12, 0.6, [0, 'e', 1], [1, 'o', -3]],
      [0.4, 0.1, [0, 'e', 0], [1, 'a', -8]]
    ],
    snore: [
      [1.0, 0.26, [0, 'o', -14], [0.5, 'a', -11], [1, 'o', -13]],
      [1.0, 0.16, [0, 'u', -30], [1, 'u', -30]]
    ],
    yawn: [[1.2, 0.1, [0, 'u', 0], [0.3, 'a', 7], [0.7, 'a', 3], [1, 'u', -7]]],
    purr: [[1.3, 0.1, [0, 'm', -16], [1, 'm', -15]]],
    mumble: [
      [0.13, 0, [0, 'o', 0], [1, 'a', 2]],
      [0.11, 0, [0, 'e', 3], [1, 'i', 1]],
      [0.15, 0, [0, 'a', 1], [1, 'o', -2]],
      [0.12, 0, [0, 'u', -1], [1, 'e', 1]],
      [0.22, 0, [0, 'a', 0], [1, 'u', -5]]
    ]
  };

  /** Make a character feel something out loud. Returns how long it lasts, in seconds. */
  A.voice = function (who, mood, o) {
    const w = WHO[who],
      m = MOOD[mood];
    if (!w || !m) return 0;
    o = o || {};
    const gap = 0.045 / w.r;
    let t = o.at || 0;
    const lens = m.map(s => s[0] / w.r);
    const total = lens.reduce((a, b) => a + b + gap, 0);
    if (A.ctx && A.on) {
      const b = bus((o.vol === undefined ? 1 : o.vol) * w.v, o.pan || 0),
        j = Math.pow(2, rnd(-0.7, 0.7) / 12);
      m.forEach((s, i) => {
        try {
          voiceAt(b, t, lens[i], w.f * j, s.slice(2), w.s, 0.5, s[1]);
        } catch (e) {}
        t += lens[i] + gap;
      });
    }
    return total;
  };

  /** Sing notes: [[beat, length, semitones from middle C], ...] on "la". */
  A.sing = function (who, notes, bpm, o) {
    const w = WHO[who];
    if (!w) return 0;
    o = o || {};
    const s = 60 / bpm;
    let end = 0;
    const b =
      A.ctx && A.on ? bus((o.vol || 1) * w.v * ({ filbert: 1.25, clyde: 0.9, drizzle: 0.65 }[who] || 0.8), o.pan || 0) : null;
    notes.forEach(([at, len, p]) => {
      const d = Math.max(0.12, len * s * 0.92);
      end = Math.max(end, at * s + d);
      if (b)
        try {
          voiceAt(
            b,
            (o.at || 0) + at * s,
            d,
            261.63 * Math.pow(2, (p + (o.shift || 0)) / 12),
            [
              [0, 'm', o.flat ? -1.4 : -0.6],
              [0.12, 'a', o.flat ? -0.5 : 0],
              [0.75, 'a', o.flat ? -0.8 : 0],
              [1, 'u', o.flat ? -2 : -0.3]
            ],
            w.s,
            0.5,
            0.01
          );
        } catch (e) {}
    });
    return end;
  };

  // ---- Rug is the only one who talks ---------------------------------------------------------
  A.speak = function (text) {
    const est = 1.0 + text.length * 0.078;
    let spoke = false;
    if (A.on && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      try {
        const u = new SpeechSynthesisUtterance(text),
          vs = speechSynthesis.getVoices(),
          en = vs.filter(v => /^en[-_]GB/i.test(v.lang)),
          v =
            en.find(q => /male|daniel|george|ryan|arthur/i.test(q.name) && !/female/i.test(q.name)) ||
            en[0] ||
            vs.find(q => /^en/i.test(q.lang));
        if (v) {
          u.voice = v;
          u.lang = v.lang;
          u.pitch = 0.55;
          u.rate = 0.82;
          u.volume = 0.95;
          speechSynthesis.cancel();
          speechSynthesis.speak(u);
          spoke = true;
        }
      } catch (e) {}
    }
    if (!spoke) {
      let t = 0;
      while (t < est - 0.8) t += A.voice('rug', 'mumble', { at: t }) + 0.12;
    }
    return est;
  };

  // ---- music ------------------------------------------------------------------------------------
  A.music = function (name, o) {
    o = o || {};
    if (o.unlessPlaying && A.musicPlaying()) return;
    A.stopMusic(o.fade === undefined ? 0.8 : o.fade);
    const el = new Audio('assets/music/' + name + '.mp3'),
      m = (music = {
        el,
        name,
        vol: o.vol === undefined ? 0.62 : o.vol,
        k: 0,
        dir: 1,
        fade: o.fadeIn === undefined ? 0.3 : o.fadeIn,
        dead: false
      });
    el.loop = !!o.loop;
    el.volume = 0;
    el.muted = !A.on;
    el.addEventListener('ended', () => {
      m.dead = true;
      if (music === m) music = null;
      if (o.then) o.then();
    });
    el.addEventListener('error', () => {
      m.dead = true;
      if (music === m) music = null;
    });
    const p = el.play();
    if (p && p.catch)
      p.catch(() => {
        m.dead = true;
        if (music === m) music = null;
      });
    fading.push(m);
    return m;
  };

  const fading = [];

  A.stopMusic = function (fade) {
    if (!music) return;
    music.dir = -1;
    music.fade = fade === undefined ? 1.2 : fade;
    music = null;
  };

  A.musicPlaying = () => (music && !music.dead ? music.name : null);
  A.musicTime = () => (music ? music.el.currentTime : 0);
  A.duck = 1;
  let duck = 1;

  A.update = function (dt) {
    duck += (A.duck - duck) * Math.min(1, dt * 4);
    for (let i = fading.length - 1; i >= 0; i--) {
      const m = fading[i];
      m.k = F.clamp(m.k + (m.dir * dt) / Math.max(0.01, m.fade), 0, 1);
      try {
        m.el.volume = F.clamp(m.k * m.vol * duck, 0, 1);
      } catch (e) {}
      if ((m.dir < 0 && m.k <= 0) || m.dead) {
        m.el.pause();
        fading.splice(i, 1);
      }
    }
    ambTick(dt);
  };

  A.pauseAll = function (p) {
    if (music) p ? music.el.pause() : music.el.play().catch(() => {});
    if (A.ctx) p ? A.ctx.suspend() : A.ctx.resume();
  };

  // ---- the countryside, and the inside of a tree --------------------------------------------------
  const at = { bird: 1, tick: 1, fire: 0, far: 9 };
  let tk = 0;
  A.fire = false;
  A.near = {};

  A.ambience = function (kind) {
    if (ambKind === kind) return;
    ambKind = kind;
    if (!A.ctx) return;
    const c = A.ctx,
      now = c.currentTime;
    if (amb) {
      const g = amb;
      g.gain.gain.setTargetAtTime(0, now, 0.4);
      setTimeout(() => {
        try {
          g.src.stop();
        } catch (e) {}
      }, 2500);
      amb = null;
    }
    if (!kind) return;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      l = c.createOscillator(),
      lg = c.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = kind === 'outside' ? 520 : 170;
    g.gain.value = 0;
    g.gain.setTargetAtTime(kind === 'outside' ? 0.035 : 0.012, now, 1);
    l.frequency.value = 0.11;
    lg.gain.value = kind === 'outside' ? 0.014 : 0.002;
    l.connect(lg);
    lg.connect(g.gain);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start();
    l.start();
    amb = { src: s, gain: g };
    A.room(kind === 'inside' ? 0.16 : 0);
  };

  function songbird() {
    const kind = Math.random(),
      pan = rnd(-0.9, 0.9),
      b = bus(ambKind === 'inside' ? 0.1 : rnd(0.12, 0.34), pan),
      base = rnd(2300, 4100);
    if (kind < 0.35)
      many(rnd(3, 7) | 0, 0.13, (i, t) => tone(b, { f: base, f2: base * rnd(1.15, 1.4), t: 0.08, v: 0.16, at: t }));
    else if (kind < 0.6) many(2, 0.24, (i, t) => tone(b, { f: base * (i ? 0.82 : 1), t: 0.17, v: 0.15, at: t }));
    else if (kind < 0.85)
      many(rnd(8, 16) | 0, 0.05, (i, t) => tone(b, { f: base * 1.1, f2: base * 0.9, t: 0.035, v: 0.11, at: t }));
    else if (kind < 0.93)
      many(3, 1.0, (i, t) => {
        tone(b, { f: 680, t: 0.22, v: 0.12, at: t });
        tone(b, { f: 540, t: 0.3, v: 0.12, at: t + 0.3 });
      }); // cuckoo
    else many(4, 0.33, (i, t) => tone(b, { f: 430, f2: 400, t: 0.2, v: 0.07, at: t })); // wood pigeon
  }

  function ambTick(dt) {
    if (!A.ctx || !ambKind || !A.on) return;
    if ((at.bird -= dt) < 0) {
      at.bird = ambKind === 'outside' ? rnd(0.7, 3.6) : rnd(4, 11);
      songbird();
    }
    if (ambKind === 'inside') {
      if ((at.tick -= dt) < 0) {
        at.tick = 1;
        A.sfx(tk++ % 2 ? 'tock' : 'tick', { pan: 0.7, vol: 0.8 });
      }
      if (A.fire && (at.fire -= dt) < 0) {
        at.fire = rnd(0.03, 0.3);
        A.sfx('crackle', { pan: -0.7, vol: 0.5 });
      }
    } else {
      if (A.near.water > 0.05 && (at.fire -= dt) < 0) {
        at.fire = rnd(0.05, 0.16);
        const b = bus(0.1 * A.near.water, A.near.waterPan || 0);
        tone(b, { f: rnd(380, 900), f2: rnd(800, 1500), t: 0.07, v: 0.3 });
      }
    }
  }
})();
