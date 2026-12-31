/* Performs the story script in js/data/birthday.js: understands its commands, waits for the player's hand,
   steps aside when the player wants to do something else, and picks up the thread afterwards. */
'use strict';
(function () {
  const F = FIG,
    D = F.do,
    X = F.acts,
    E = F.effects,
    IN = F.scenes.inside,
    M = IN.marks,
    OUT = F.scenes.outside.marks,
    T = id => F.things[id];

  const S = (F.story = {
    on: false,
    over: false,
    suspended: false,
    scenes: [],
    n: -1,
    cur: {},
    queue: {},
    want: null,
    hint: null,
    calm: 0,
    wait: 4,
    t: 0,
    fast: false
  });

  // ---- the stage set for the story --------------------------------------------------------------------------------------
  const STOOL = [992, 306],
    SILL = { scene: 'inside', x: 1078, y: 264, z: 142 },
    WHO = { FILBERT: 'filbert', CLYDE: 'clyde', DRIZZLE: 'drizzle' };
  const THINGS = {
    can: 'can',
    dustpan: 'dustpan',
    flowers: 'sillflowers',
    teacup: 'teacup',
    newspaper: 'newspaper',
    present: 'gift',
    ball: 'ball',
    cake: 'cake',
    candle: 'candle',
    'mysterious present': 'gift2',
    key: 'key',
    teapot: 'teapot'
  };

  const SPOTS = {
    hearth: [398, 792, -1],
    dresser: [790, 366, -1],
    table: [652, 1046, 1],
    centre: [690, 872, 1],
    'red chair': [566, 738, -1],
    'green chair': [948, 722, -1],
    door: [1296, 786, 1],
    sink: [612, 404, -1],
    window: [1010, 330, 1],
    mat: [1240, 812, 1]
  };

  const SIGHTS = {
    door: [1400, 560],
    sill: [1078, 100],
    window: [1058, 60],
    soot: [262, 740],
    hearth: [262, 740],
    chimney: [232, 470],
    dresser: [742, 200]
  };

  const make = {
    // how to replace anything that has wandered off
    can: () => F.addThing('can', 'can', 'inside', 905, 372),
    dustpan: () =>
      F.addThing('dustpan', 'dustpan', 'inside', 372, 836, { home: { scene: 'inside', x: M.dustpan[0], y: M.dustpan[1] } }),
    sillflowers: () => F.addThing('sillflowers', 'flowers', SILL.scene, SILL.x, SILL.y, { z: SILL.z, sill: true }),
    teacup: () => {
      const t = F.addThing('teacup', 'teacup', 'inside', 0, 0, { state: 'full' });
      F.putOn(t, 'round', 12);
      return t;
    },
    newspaper: () =>
      F.addThing('newspaper', 'newspaper', 'inside', ...M.paper, { home: { scene: 'inside', x: M.paper[0], y: M.paper[1] } }),
    gift: () => F.addThing('gift', 'gift', 'outside', ...OUT.doorway),
    ball: () => F.addThing('ball', 'ball', 'inside', 1010, 840),
    candle: () => F.addThing('candle', 'candle', 'inside', 742, 330, { z: 268, on: 'dresser' }),
    key: () => F.addThing('key', 'key', 'inside', 306, 816)
  };

  const usable = t => t && !t.gone && !t.hidden && !t.thrown;

  function need(id) {
    let t = T(id);
    if (t && t.thrown) Object.assign(t, { thrown: false, hidden: false, scene: 'inside', x: 1240, y: 812, z: 0 });
    if (id === 'cake' && t) return t;
    if (!usable(t) && make[id]) t = make[id]();
    return t;
  }

  /** While the screen is dark on the way back to the house: anything the story needs that was left in the garden turns up by the door. */
  function bringThingsHome() {
    for (const id of Object.values(THINGS)) {
      const t = T(id);
      if (!t || t.scene !== 'outside' || t.by || t.thrown || t.fly) continue;
      const [x, y] = F.nearestGround('inside', 1150 + F.rr(-150, 60), 850 + F.rr(-30, 70));
      Object.assign(t, { scene: 'inside', x, y, z: 0 });
    }
  }

  S.dress = function () {
    F.setTheStage();
    const f = F.who('filbert'),
      c = F.who('clyde'),
      d = F.who('drizzle');
    Object.assign(f, { x: STOOL[0], y: STOOL[1], face: 1, turn: 1 });
    Object.assign(c, { x: 520, y: 880 });
    Object.assign(d, { x: 300, y: 840 });
    const cake = T('cake');
    cake.on = null;
    cake.gone = true;
    delete F.things.teacup;
    make.teacup();
    Object.assign(T('dustpan'), { x: 372, y: 836 });
    make.sillflowers();
    make.candle();
    F.hold(f, T('can'));
    F.world.present = true;
    E.fireLit = true;
    E.fire = 1;
  };

  // ---- ready-made bits of business ------------------------------------------------------------------------------------------
  const home = function* (a) {
      if (a.scene !== 'inside') yield* D.through(a);
    },
    to = function* (a, x, y, f, o) {
      yield* home(a);
      if (a.seat) yield* D.getUp(a);
      if (F.dist(a.x, a.y, x, y) > 4) yield* D.walk(a, x, y, Object.assign({ exact: true }, o));
      if (f) a.face = f;
      yield* D.wait(a, 0.08);
    };

  /** Make sure he has it in his hand, wherever it has got to. */
  const have = function* (a, id) {
    let t = T(id);
    if (t && a.carry === t) return t;
    if (id === 'cake' && (!t || t.gone)) return null;
    t = need(id);
    if (!t) return null;
    if (t.sill) {
      yield* onStool(a);
      a.look = t;
      a.set({ hand: [0.36, -0.12], lean: 6 });
      yield* D.wait(a, 0.4);
      if (a.carry) F.letGo(a);
      t.sill = false;
      F.hold(a, t);
      a.sfx('rustle');
      a.relax();
      yield* offStool(a);
      return t;
    }
    yield* D.pickUp(a, t);
    return a.carry === t ? t : null;
  };

  const HIGH = 62,
    onStool = function* (a) {
      if (a.stool) return;
      yield* to(a, STOOL[0] - 40, STOOL[1] + 30, 1);
      a.stool = true;
      const x0 = a.x,
        y0 = a.y;
      yield* D.tween(a, 0.3, k => {
        a.x = F.lerp(x0, STOOL[0], k);
        a.y = F.lerp(y0, STOOL[1], k);
        a.hopY = -HIGH * k - F.hump(k) * 26;
      });
      a.sfx('step');
      a.noShadow = true;
      yield* D.wait(a, 0.12);
    };

  const offStool = function* (a) {
    if (!a.stool) return;
    const x0 = a.x,
      y0 = a.y;
    a.noShadow = false;
    yield* D.tween(a, 0.28, k => {
      a.x = F.lerp(x0, STOOL[0] - 40, k);
      a.y = F.lerp(y0, STOOL[1] + 30, k);
      a.hopY = -HIGH * (1 - k) - F.hump(k) * 20;
    });
    a.hopY = 0;
    a.stool = false;
    a.sfx('step');
  };

  const water = function* (a) {
    yield* have(a, 'can');
    yield* onStool(a);
    a.face = 1;
    const fl = T('sillflowers');
    try {
      for (;;) {
        a.look = () => [SILL.x, SILL.y - SILL.z - 26];
        a.set({ hand: [0.32, -0.26], holdRot: 34, lean: 5 });
        yield* D.wait(a, 0.4);
        a.sfx('sprinkle', 0.7);
        let n = 0;
        for (let t = 0; t < 1.7;) {
          const dt = yield;
          t += dt;
          n += dt;
          if (n > 0.05) {
            n = 0;
            const [x, y] = F.heldPoint(a, 'spout');
            E.drops('inside', x, y, 46, 4, 3, a.y + 1, null, SILL.y - SILL.z + 2);
          }
        }
        a.set({ hand: [0.24, -0.02], holdRot: 0, lean: 0 });
        a.look = null;
        if (F.chance(0.6)) {
          a.say(F.pick(['happy', 'yes']));
          E.note(a);
        }
        yield* D.wait(a, F.rr(0.8, 1.6));
        if (F.chance(0.3)) yield* D.lookOut(a, 0.8);
        if (fl && fl.sill) fl.fresh = 1;
      }
    } finally {
      a.hopY = 0;
      a.stool = false;
      a.noShadow = false;
    }
  };

  const sweeping = function* (a, n) {
    yield* have(a, 'dustpan');
    yield* to(a, 384, 802, -1);
    for (let i = 0; i < n; i++) {
      yield* D.sweeps(a, 2, { dust: '196,184,170', f() {} });
      a.relax();
      yield* D.wait(a, 0.3);
      if (i % 3 === 2) {
        a.say(F.pick(['happy', 'yes']));
        E.note(a);
      }
    }
  };

  const nearlySit = function* (a) {
    yield* to(a, ...IN.spots.greenchair.stand, -1);
    yield* D.wait(a, 0.2);
    a.sfx('puff', 0.3);
    a.set({ crouch: 0.7, lean: -7, hand: [0.02, 0.26] });
    yield* D.wait(a, 0.75);
    a.set({ crouch: 0.45 });
  };

  const opens = function* (a) {
    yield* to(a, 1236, 800, 1);
    a.set({ hand: [0.3, 0.02] });
    yield* D.wait(a, 0.3);
    F.door.hold('story');
    a.set({ hand: undefined });
    yield* D.wait(a, 0.3);
    yield* D.walk(a, 1130, 836, { backwards: true, keepFace: true, exact: true });
    a.face = 1;
  };

  const closes = function* (a) {
    if (!F.door.users.has('story')) return;
    yield* D.face(a, 1400);
    a.set({ hand: [0.3, 0.02], lean: 6 });
    yield* D.wait(a, 0.25);
    F.door.release('story');
    yield* D.wait(a, 0.3);
    a.relax();
  };

  const toWindow = function* (a) {
    if (a.scene !== 'outside') yield* D.through(a);
    const w = OUT.windowStand;
    if (F.dist(a.x, a.y, w[0], w[1]) > 6) yield* D.walk(a, w[0], w[1], { exact: true });
    a.face = 1;
  };

  const toDoor = function* (a) {
    a.peepWant = 0;
    if (a.scene !== 'outside') yield* D.through(a);
    const d = F.scenes.outside.spots.door.stand;
    if (F.dist(a.x, a.y, d[0], d[1]) > 6) yield* D.walk(a, d[0], d[1], { exact: true });
    a.face = 1;
  };

  // walks somewhere leaving a trail of big wet footprints
  const muddy = function* (a, walk) {
    let x = a.x,
      y = a.y,
      n = 0,
      r = walk.next();
    try {
      while (!r.done) {
        const dt = yield;
        r = walk.next(dt);
        if (F.dist(a.x, a.y, x, y) > 25) {
          x = a.x;
          y = a.y;
          n++;
          E.track('inside', x, y + (n % 2 ? -7 : 7), a.turn < 0, '66,44,22', 1.45);
        }
      }
    } finally {
      walk.return();
    }
  };

  const target = w => {
    w = w.toLowerCase();
    if (WHO[w.toUpperCase()]) return F.who(w);
    if (w === 'footprints') {
      const t = E.tracks.find(q => q.scene === 'inside');
      return t ? { x: t.x, y: t.y, headAt: () => [t.x, t.y] } : { x: 1300, y: 800, headAt: () => [1300, 800] };
    }
    const id = THINGS[w];
    if (id && usable(T(id))) return T(id);
    const s = SIGHTS[w] || SPOTS[w];
    return s ? { x: s[0], y: s[1], headAt: () => [s[0], s[1]] } : null;
  };

  const lookAt = function* (a, w, secs, sharp) {
    const q = target(w);
    if (!q) return;
    const x = q.by ? q.by.x : q.x;
    if (!a.seat && Math.abs(x - a.x) > 12 && !(q.by === a)) yield* D.face(a, x);
    a.look = q;
    if (sharp) {
      a.set({ squash: 1.05, crouch: 0 });
      a.say('gasp');
    }
    yield* D.wait(a, secs || 1);
    a.set({ squash: 1 });
    a.look = null;
  };

  const SONG = [
    [0, 0.92, 12],
    [1, 0.92, 9],
    [2, 0.92, 10],
    [3, 0.46, 7],
    [3.5, 0.46, 9],
    [4, 1.84, 5],
    [8, 0.92, 14],
    [9, 0.92, 10],
    [10, 0.92, 12],
    [11, 0.46, 9],
    [11.5, 0.46, 10],
    [12, 1.84, 7],
    [16, 0.46, 12],
    [16.5, 0.46, 12],
    [17, 1.38, 17],
    [18.5, 0.46, 16],
    [19, 0.46, 14],
    [19.5, 0.46, 12],
    [20, 1.84, 14],
    [23, 0.92, 12],
    [24, 0.92, 17],
    [25, 0.92, 14],
    [26, 0.92, 12],
    [27, 0.46, 7],
    [27.5, 0.46, 4],
    [28, 2.76, 5]
  ];
  const WORDS = [
    [0, 'Many happy returns,', 'clyde'],
    [8, 'Many happy returns,', 'drizzle'],
    [16, 'Filbert dear, another year,', 'clyde'],
    [23, 'Many happy returns!', 'drizzle']
  ];

  const sing = function* (a) {
    if (!S.song || F.game.time - S.song > 2) {
      S.song = F.game.time;
      F.audio.music('birthday', { fade: 0.3, fadeIn: 0.02, vol: 0.75 });
    }
    const bpm = 126,
      beat = 60 / bpm;
    F.audio.sing(
      a.who,
      SONG,
      bpm,
      a.who === 'drizzle' ? { flat: 0.6, shift: -12, vol: 0.5, pan: 0.2 } : { shift: 0, vol: 0.55, pan: -0.1 }
    );
    let b = 0;
    const words = WORDS.slice();
    a.look = F.who('filbert');
    for (let t = 0; b < 31;) {
      const dt = yield;
      t += dt;
      b = t / beat;
      const s = Math.sin((b * Math.PI) / 2),
        note = SONG.find(q => b >= q[0] && b < q[0] + q[1]);
      a.set({
        lean: 5 * s,
        tilt: 7 * s,
        head: note ? -10 : 0,
        mouth: note ? 0.75 : 0.05,
        hand: note ? [0.2, -0.02 - 0.05 * s] : undefined,
        ears: 12 * s
      });
      a.hopY = -Math.max(0, Math.sin(b * Math.PI)) * a.fh * 0.02;
      while (words.length && b >= words[0][0]) {
        const w = words.shift();
        if (w[2] === a.who) {
          F.bubble(a, w[1], beat * 7);
          E.note(a, a.who === 'drizzle');
        }
      }
      if (Math.random() < dt * 0.8) E.note(a, a.who === 'drizzle');
    }
    a.hopY = 0;
    delete a.want.mouth;
  };

  // ==================================================== THE COMMANDS =======================================================
  // Each is a pattern and what to do. a = the character, m[1], m[2] ... = the parts in brackets.
  const C = [
    [/^WAIT ([\d.]+)$/, (a, m) => D.wait(a, +m[1])],
    [
      /^WAITING$/,
      a =>
        (function* () {
          a.look = null;
          for (;;) {
            yield* D.wait(a, F.rr(1.4, 2.8));
            if (F.chance(0.4)) yield* D.lookOut(a, 1);
            else {
              const b = F.pick(F.together(a).concat([null]));
              a.look = b;
            }
          }
        })()
    ],
    [/^WATERING FLOWERS$/, a => water(a)],
    [
      /^PUT DOWN CAN$/,
      a =>
        (function* () {
          if (a.carry !== T('can')) return;
          yield* D.jump(a, 0.08, 0.22);
          yield* D.putDown(a, 896, 372);
        })()
    ],
    [
      /^PUT DOWN TEACUP$/,
      a =>
        (function* () {
          const t = T('teacup');
          if (a.carry === t) yield* D.setCup(a, t);
        })()
    ],
    [
      /^PUT DOWN (.+)$/,
      (a, m) =>
        (function* () {
          const t = T(THINGS[m[1].toLowerCase()]);
          if (t && a.carry === t) yield* D.putDown(a);
        })()
    ],
    [
      /^PICK UP (.+)$/,
      (a, m) =>
        (function* () {
          yield* home(a);
          yield* have(a, THINGS[m[1].toLowerCase()]);
          yield* D.wait(a, 0.25);
        })()
    ],
    [/^SWEEP HEARTH ?(\d*)$/, (a, m) => sweeping(a, +m[1] || 3)],
    [/^SWEEPING HEARTH$/, a => sweeping(a, 99)],
    [
      /^LOOK IN AT WINDOW$/,
      a =>
        (function* () {
          yield* toWindow(a);
          yield* D.wait(a, 0.3);
          a.peepWant = 1;
          yield* D.until(a, () => a.peepK > 0.98, 2);
          a.set({ back: true });
          yield* D.wait(a, 0.5);
          a.set({ back: false });
          yield* D.wait(a, 0.5);
          delete a.want.back;
        })()
    ],
    [
      /^LEAVE WINDOW$/,
      a =>
        (function* () {
          a.peepWant = 0;
          yield* D.wait(a, 0.45);
        })()
    ],
    [
      /^TAKE FLOWERS FROM SILL$/,
      a =>
        (function* () {
          const t = need('sillflowers');
          if (a.carry === t || (t.by && t.by !== a)) return;
          if (!t.sill) {
            yield* have(a, 'sillflowers');
            return;
          }
          yield* toWindow(a);
          a.peepWant = 1;
          yield* D.until(a, () => a.peepK > 0.98, 2);
          a.look = null;
          a.set({ lean: 10, head: 14, hand: [0.3, 0.1] });
          yield* D.wait(a, 0.5);
          if (a.carry) F.letGo(a);
          t.sill = false;
          F.hold(a, t);
          F.audio.sfx('rustle', { pan: 0.4 });
          a.set({ lean: 0, head: 0, hand: [0.2, 0.02] });
          yield* D.wait(a, 0.5);
        })()
    ],
    [/^GO TO FRONT DOOR$/, a => toDoor(a)],
    [
      /^RING BELL$/,
      a =>
        (function* () {
          yield* toDoor(a);
          a.set({ hand: [0.3, -0.1] });
          yield* D.wait(a, 0.3);
          F.audio.sfx('bell', { pan: 0.7 });
          F.note(a, 'rings the bell');
          a.set({ hand: undefined });
          yield* D.wait(a, 0.5);
        })()
    ],
    [/^START TO SIT DOWN$/, a => nearlySit(a)],
    [
      /^SIT IN (RED|GREEN) CHAIR$/,
      (a, m) =>
        (function* () {
          yield* home(a);
          const id = m[1].toLowerCase() + 'chair',
            s = IN.spots[id],
            other = F.cast.find(b => b !== a && b.seat === s);
          if (other) yield* D.getUp(other);
          yield* D.sit(a, id);
          yield* D.wait(a, 0.3);
        })()
    ],
    [/^GET UP$/, a => D.getUp(a)],
    [/^LOOK SHARPLY AT (.+?)(?: ([\d.]+))?$/, (a, m) => lookAt(a, m[1], +m[2] || 1, true)],
    [/^LOOK AT (.+?)(?: ([\d.]+))?$/, (a, m) => lookAt(a, m[1], +m[2] || 1)],
    [/^LOOK OUT ?([\d.]*)$/, (a, m) => D.lookOut(a, +m[1] || 1)],
    [
      /^LOOK LEFT AND RIGHT$/,
      a =>
        (function* () {
          yield* D.walk(a, 1290, 786, { exact: true });
          a.set({ lean: 12 });
          yield* D.wait(a, 0.5);
          for (const b of [true, false, true, false]) {
            a.set({ back: b });
            yield* D.wait(a, 0.5);
          }
          delete a.want.back;
          a.set({ lean: 0 });
        })()
    ],
    [/^OPEN DOOR$/, a => opens(a)],
    [/^CLOSE DOOR$/, a => closes(a)],
    [
      /^COME IN$/,
      a =>
        (function* () {
          if (a.scene === 'outside') yield* D.through(a);
        })()
    ],
    [
      /^BRING PRESENT$/,
      a =>
        (function* () {
          if (!T('gift') && !T('ball')) {
            yield* toDoor(a);
            if (a.carry) F.letGo(a);
            F.hold(a, make.gift());
          }
        })()
    ],
    [
      /^STAND IN DOORWAY$/,
      a =>
        (function* () {
          if (a.scene === 'inside') return;
          yield* toDoor(a);
          F.door.hold('story');
          a.scene = 'inside';
          if (a.carry) a.carry.scene = 'inside';
          const s = M.doorway;
          a.face = a.turn = -1;
          a.noShadow = false;
          yield* D.tween(a, 0.5, k => {
            a.x = F.lerp(s[0] + 24, s[0] - 22, k);
            a.y = F.lerp(s[1] - 10, s[1] + 16, k);
            a.alpha = F.smooth(k * 2);
            a.vx = -90;
          });
          a.vx = 0;
          a.alpha = 1;
          F.emit('door', { who: a, to: 'inside', lead: F.game.lead === a });
          yield* D.wait(a, 0.5);
        })()
    ],
    [
      /^COME IN WITH MUDDY FEET$/,
      a =>
        (function* () {
          if (a.scene === 'outside') yield* D.through(a);
          yield* muddy(a, D.walk(a, 1296, 856, { slow: true, exact: true }));
          yield* muddy(a, D.walk(a, 1252, 806, { slow: true, exact: true }));
          a.face = -1;
        })()
    ],
    [
      /^GIVE (.+) TO (FILBERT|CLYDE|DRIZZLE)$/,
      (a, m) =>
        (function* () {
          const id = THINGS[m[1].toLowerCase()],
            b = F.who(WHO[m[2]]),
            t = T(id);
          if (!t || b.carry === t) return;
          yield* home(a);
          if (a.carry !== t) yield* have(a, id);
          yield* D.beside(a, b, 0.6);
          a.look = b;
          yield* D.face(b, a.x);
          a.set({ hand: [0.32, 0.06], far: [0.38, 0.08] });
          a.say(a.who === 'drizzle' ? 'sigh' : 'hello');
          yield* D.wait(a, 0.6);
          b.set({ hand: [0.3, 0.08] });
          yield* D.wait(a, 0.3);
          if (a.carry === t) {
            F.hold(b, t);
            a.sfx('pat');
          }
          b.set({ hand: undefined });
          a.relax();
          yield* D.wait(a, 0.4);
        })()
    ],
    [
      /^PUT FLOWERS ON SILL$/,
      a =>
        (function* () {
          const t = need('sillflowers');
          if (t.sill) return;
          yield* have(a, 'sillflowers');
          yield* onStool(a);
          try {
            a.look = null;
            a.set({ hand: [0.36, -0.12], lean: 6 });
            yield* D.wait(a, 0.4);
            if (a.carry === t) {
              a.carry = null;
              t.by = null;
              Object.assign(t, SILL, { sill: true, on: null, flip: false });
            }
            a.sfx('rustle');
            a.relax();
            yield* D.wait(a, 0.4);
            a.sfx('pat');
            yield* offStool(a);
          } finally {
            a.stool = false;
            a.hopY = 0;
            a.noShadow = false;
          }
        })()
    ],
    [
      /^PUT TEACUP ON TEA TABLE$/,
      a =>
        (function* () {
          const t = need('teacup');
          if (t.on === 'tea') return;
          yield* have(a, 'teacup');
          yield* D.place(a, 'tea', 6);
        })()
    ],
    [
      /^SIP TEA$/,
      a =>
        (function* () {
          const t = T('teacup');
          if (!t || (t.by && t.by !== a)) return;
          yield* home(a);
          if (!a.seat) yield* D.sit(a, 'redchair');
          if (yield* D.liftCup(a, t)) {
            yield* D.sip(a, 2);
            a.say('yum');
            yield* D.wait(a, 0.4);
          }
        })()
    ],
    [
      /^READING NEWSPAPER$/,
      a =>
        (function* () {
          const n = need('newspaper');
          yield* home(a);
          if (!a.seat) {
            if (n.state !== 'crumpled' && !n.by) yield* have(a, 'newspaper');
            yield* D.sit(a, 'redchair');
          }
          if (a.carry !== n && !n.by) {
            a.set({ hand: [-0.1, 0.3], lean: -6 });
            yield* D.wait(a, 0.4);
            if (a.carry) F.letGo(a);
            F.hold(a, n);
            a.set({ lean: 0 });
          }
          yield* D.readIt(a, 999);
        })()
    ],
    [
      /^THROW DOWN NEWSPAPER$/,
      a =>
        (function* () {
          const n = T('newspaper');
          if (n && a.carry === n) yield* D.throwPaper(a);
        })()
    ],
    [
      /^UNWRAP PRESENT$/,
      a =>
        (function* () {
          if (!T('gift')) return;
          if (!(yield* have(a, 'gift'))) return;
          yield* home(a);
          yield* D.unwrapIt(a);
          const b = need('ball');
          F.hold(a, b);
          a.look = b;
          a.say('happy');
          yield* D.wait(a, 1);
        })()
    ],
    [
      /^TOSS BALL$/,
      a =>
        (function* () {
          if (a.carry && a.carry.kind === 'ball') yield* D.toss1(a);
        })()
    ],
    [
      /^BOUNCE BALL$/,
      a =>
        (function* () {
          if (a.carry && a.carry.kind === 'ball') yield* D.splat(a);
        })()
    ],
    [
      /^FETCH CAKE$/,
      a =>
        (function* () {
          const k = T('cake');
          if (k && !k.gone && k.on === 'round') return;
          if (!k) F.addThing('cake', 'cake', 'inside', 0, 0, { gone: true });
          if (a.carry === T('cake')) return;
          yield* D.freeHands(a);
          yield* to(a, ...SPOTS.dresser);
          a.reach(0.12);
          yield* D.wait(a, 0.5);
          a.sfx('cup', 0.6);
          const c = T('cake');
          c.gone = false;
          c.state = '';
          c.dribble = false;
          F.hold(a, c);
          a.relax();
          yield* D.wait(a, 0.4);
          a.say('happy');
        })()
    ],
    [
      /^PUT CAKE ON TABLE$/,
      a =>
        (function* () {
          const k = T('cake');
          if (k && a.carry === k) yield* D.place(a, 'round', -70);
          else if (k && k.on !== 'round') {
            k.gone = false;
            F.putOn(k, 'round', -70);
          }
        })()
    ],
    [
      /^LOOKING FOR CANDLE$/,
      a =>
        (function* () {
          yield* to(a, ...SPOTS.dresser);
          for (;;) {
            a.set({ lean: 0, crouch: 0, head: -18, hand: undefined });
            yield* D.wait(a, 1);
            a.reach(0.1);
            yield* D.wait(a, 0.9);
            a.say('ask');
            yield* D.wait(a, 0.4);
          }
        })()
    ],
    [
      /^FETCH CANDLE$/,
      a =>
        (function* () {
          const t = T('candle');
          if (T('cake').candle || (a.carry === t && t)) return;
          yield* D.freeHands(a);
          const c = need('candle');
          yield* to(a, 776, 362, -1);
          a.look = c;
          a.set({ hand: [0.2, -0.26], head: -20 });
          yield* D.wait(a, 0.5);
          yield* D.jump(a, 0.3, 0.4);
          a.set({ crouch: 0.5 });
          yield* D.wait(a, 0.16);
          a.set({ crouch: 0 });
          let got = false;
          yield* D.tween(a, 0.5, k => {
            a.hopY = -F.hump(k) * a.fh * 0.52;
            if (k > 0.5 && !got) {
              got = true;
              F.hold(a, c);
              a.sfx('pick');
            }
          });
          a.hopY = 0;
          a.relax();
          a.say('happy');
          yield* D.wait(a, 0.4);
        })()
    ],
    [
      /^PUT CANDLE ON CAKE$/,
      a =>
        (function* () {
          const k = T('cake');
          if (!k || k.candle) return;
          if (k.gone) {
            k.gone = false;
            F.putOn(k, 'round', -70);
          }
          if (!(yield* have(a, 'candle'))) return;
          yield* to(a, ...SPOTS.table);
          a.look = k;
          a.set({ hand: [0.36, 0.04], lean: 10 });
          yield* D.wait(a, 0.5);
          F.removeThing(T('candle'));
          k.candle = 'out';
          a.sfx('put');
          yield* D.wait(a, 0.4);
          a.sfx('strike');
          E.burst('inside', k.x + 8, k.y - k.z - 100, 8, 0.4);
          yield* D.wait(a, 0.3);
          k.candle = 'lit';
          a.relax();
          a.say('happy');
          yield* D.wait(a, 0.5);
        })()
    ],
    [
      /^TAKE SLICE OF CAKE$/,
      a =>
        (function* () {
          const k = T('cake');
          if (k.state === 'cut' && k.cutBy === 'story') return;
          yield* home(a);
          yield* D.freeHands(a);
          yield* to(a, 1000, 1010, -1);
          a.look = k;
          a.set({ back: true });
          yield* D.wait(a, 0.5);
          a.set({ back: false });
          yield* D.wait(a, 0.3);
          delete a.want.back;
          a.reach(0.4, 0.44);
          yield* D.wait(a, 0.45);
          k.state = 'cut';
          k.cutBy = 'story';
          a.sfx('put', 0.5);
          a.set({
            lean: 0,
            crouch: 0,
            head: 0,
            hand: [0.24, 0.1],
            prop: { sprite: 'cakeslice', w: 0.19, pt: [105, 100], over: true }
          });
          a.look = null;
          yield* D.wait(a, 0.3);
          a.face = 1;
          yield* D.wait(a, 0.3);
        })()
    ],
    [
      /^NIBBLING CAKE$/,
      a =>
        (function* () {
          const p = { sprite: 'cakeslice', w: 0.19, pt: [105, 100], over: true };
          a.face = 1;
          a.look = null;
          for (let n = 0; ; n++) {
            a.set({ prop: p, hand: [0.34, 0.01], head: -6, tilt: n % 2 ? 4 : -4, lid: 0.5 });
            yield* D.wait(a, 0.3);
            a.sfx('munch', 0.5);
            p.w = Math.max(0.07, p.w * 0.94);
            for (let i = 0; i < 4; i++) {
              a.set({ mouth: i % 2 ? 0.1 : 0.4 });
              yield* D.wait(a, 0.12);
            }
            a.set({ hand: [0.26, 0.1], mouth: 0 });
            yield* D.wait(a, 0.7);
          }
        })()
    ],
    [
      /^STAND BY CAKE$/,
      a =>
        (function* () {
          yield* D.freeHands(a);
          yield* to(a, ...(a.who === 'clyde' ? [1092, 1000, -1] : [908, 902, -1]));
          a.look = F.who('filbert');
        })()
    ],
    [/^SING$/, a => sing(a)],
    [
      /^LISTENING$/,
      a =>
        (function* () {
          yield* to(a, ...SPOTS.table);
          for (let t = 0; ;) {
            t += yield;
            a.set({ tilt: 6 * Math.sin(t * 6.6), tail: 5 * Math.sin(t * 6.6), head: -4 });
            a.look = F.who(Math.floor(t / 3.8) % 2 ? 'drizzle' : 'clyde');
          }
        })()
    ],
    [
      /^BLOW OUT CANDLE$/,
      a =>
        (function* () {
          const k = T('cake');
          if (!k || !k.candle) return;
          yield* to(a, ...SPOTS.table);
          a.look = k;
          a.set({ lean: -14, head: -10, squash: 1.05 });
          a.say('gasp');
          yield* D.wait(a, 0.8);
          a.set({ lean: 16, head: 4, mouth: 0.5, squash: 1 });
          a.sfx('puff');
          a.sfx('whoosh', 0.5);
          yield* D.wait(a, 0.35);
          k.candle = 'out';
          E.steam('inside', k.x + 8, k.y - k.z - 118, 5, k.y + 9);
          yield* D.wait(a, 0.5);
          delete a.want.mouth;
          a.relax();
          a.set(F.ARMS_UP);
          yield* D.jump(a, 0.1, 0.3);
        })()
    ],
    [
      /^CLAP$/,
      a =>
        (function* () {
          if (a.who === 'clyde') a.say('hooray');
          for (let i = 0; i < 6; i++) {
            a.set({ hand: i % 2 ? [0.24, 0.05] : [0.32, 0.02], far: i % 2 ? [0.4, 0.05] : [0.32, 0.04] });
            if (i % 2) a.sfx('pat', 0.7);
            yield* D.wait(a, 0.14);
          }
        })()
    ],
    [
      /^UNWRAP MYSTERIOUS PRESENT$/,
      a =>
        (function* () {
          if (!T('gift2')) return;
          if (!(yield* have(a, 'gift2'))) return;
          yield* home(a);
          yield* D.unwrapIt(a);
          S.bird = true;
          F.magicBird(a, { tidy: true });
          a.set(F.ARMS_UP);
          yield* D.wait(a, 0.3);
        })()
    ],
    [/^WATCH BIRD$/, a => X['Watch The Bird'](a)],
    [
      /^SWEEP UP SOOT$/,
      a =>
        (function* () {
          if (E.soot < 0.05 && T('key')) return;
          if (E.soot < 0.05) {
            E.soot = 1;
            F.world.keyInSoot = true;
          }
          yield* home(a);
          yield* X['Sweep Up'](a, {});
        })()
    ],
    [
      /^HOLD UP KEY$/,
      a =>
        (function* () {
          const k = T('key');
          if (a.carry !== k) return;
          a.look = k;
          a.set({ hand: [0.22, -0.1] });
          a.say('gasp');
          yield* D.wait(a, 0.7);
          const [hx, hy] = a.handAt();
          E.burst(a.scene, hx, hy, 40, 0.9);
          F.audio.sfx('sparkle');
          a.look = null;
          a.set({ still: 'filbert_key', stowed: true });
          for (let t = 0, n = 0; t < 4.4;) {
            const dt = yield;
            t += dt;
            if ((n += dt) > 0.09) {
              n = 0;
              E.spark(a.scene, a.x + a.face * F.rr(-0.45, 0.6) * a.fh, a.y - F.rr(0.15, 1.1) * a.fh, 1, 0.9);
            }
          }
          a.set({ still: null, stowed: false });
          yield* D.lookOut(a, 1.2);
        })()
    ],
    [
      /^HOLD UP (.+)$/,
      (a, m) =>
        (function* () {
          a.look = a.carry;
          a.set({ hand: [0.22, -0.1] });
          a.say('gosh');
          yield* D.wait(a, 2.2);
          a.look = null;
          yield* D.lookOut(a, 1.2);
        })()
    ],
    [
      /^WATCHING (.+)$/,
      (a, m) =>
        (function* () {
          for (;;) {
            const q = target(m[1]);
            if (q) {
              a.look = q;
              const x = q.by ? q.by.x : q.x;
              if (!a.seat && Math.abs(x - a.x) > a.fh * 0.3) a.face = x > a.x ? 1 : -1;
            }
            yield;
          }
        })()
    ],
    [
      /^WALK TO (.+)$/,
      (a, m) => {
        const s = SPOTS[m[1].toLowerCase()];
        return s ? to(a, s[0], s[1], s[2]) : D.wait(a, 0);
      }
    ],
    [
      /^WAVE$/,
      a =>
        (function* () {
          a.set({ front: true });
          a.say('hello');
          yield* D.wave(a, 4);
        })()
    ],
    [/^SHRUG$/, a => D.shrug(a)],
    [/^NOD$/, a => D.nod(a, 2)],
    [
      /^SAY ([A-Z]+)(?: "(.*)")?$/,
      (a, m) =>
        (function* () {
          yield* D.wait(a, a.say(m[1].toLowerCase(), m[2]) + 0.15);
        })()
    ]
  ];
  const STAGE = [
    [/^WAIT ([\d.]+)$/, m => D.wait(null, +m[1])],
    [
      /^MUSIC (NONE|[A-Z]+)$/,
      m =>
        (function* () {
          if (m[1] === 'NONE') F.audio.stopMusic(2);
          else F.audio.music(m[1].toLowerCase(), { fade: 1.6, fadeIn: 1.2, vol: 0.42 });
        })()
    ],
    [
      /^DROP MYSTERIOUS PRESENT$/,
      () =>
        (function* () {
          if (!T('gift2') && !S.bird) F.mysteryPresent();
          yield* D.wait(null, 0.7);
        })()
    ]
  ];
  S.commands = C;

  // ---- reading the script ------------------------------------------------------------------------------------------------------
  S.read = function (text) {
    const scenes = [];
    scenes.bows = [];
    let sc = null;
    text.split('\n').forEach((raw, i) => {
      const l = raw.trim().replace(/\s+/g, ' ');
      if (!l || l[0] === '#' || l === 'THE END') return;
      const bad = why => console.warn(`birthday story, line ${i + 1}: ${why}: ${l}`);
      if (/^CURTAIN CALL\b/.test(l)) {
        const names = l.slice(12).split(/[ ,]+/).filter(Boolean),
          odd = names.find(n => !WHO[n] && n !== 'RUG');
        if (odd) return bad('there is nobody called ' + odd + ' to take a bow');
        scenes.bows = names.map(n => n.toLowerCase());
        return;
      }
      if (/^SCENE\b/.test(l)) {
        scenes.push((sc = { title: l.slice(5).trim(), lines: { filbert: [], clyde: [], drizzle: [], story: [] }, hand: null }));
        return;
      }
      if (!sc) return bad('comes before the first SCENE');
      const [, who, rest] = l.match(/^(\S+) (.+)$/) || [];
      if (who === 'HAND') {
        const m = rest.match(/^(FILBERT|CLYDE|DRIZZLE) TO (.+)$/);
        if (!m || !THINGS[m[2].toLowerCase()]) return bad('I do not know what the hand should do');
        sc.hand = { who: WHO[m[1]], id: THINGS[m[2].toLowerCase()], after: sc.lines.story.length };
        return;
      }
      if (who === 'STORY') {
        const c = STAGE.find(q => q[0].test(rest));
        if (!c) return bad('I do not understand');
        sc.lines.story.push({ text: rest, go: () => c[1](rest.match(c[0])) });
        return;
      }
      const all =
        who === 'EVERYBODY'
          ? ['filbert', 'clyde', 'drizzle']
          : who === 'OTHERS'
            ? ['clyde', 'drizzle']
            : WHO[who]
              ? [WHO[who]]
              : null;
      if (!all) return bad('I do not know anybody called ' + who);
      const keep = /^KEEP /.test(rest),
        text2 = rest.replace(/^KEEP /, ''),
        c = C.find(q => q[0].test(text2));
      if (!c) return bad('I do not understand');
      all.forEach(w => sc.lines[w].push({ text: rest, keep, go: a => c[1](a, text2.match(c[0])) }));
    });
    return scenes;
  };

  // ---- running it ---------------------------------------------------------------------------------------------------------------------
  const LIMIT = 45; // no single line may take longer than this many seconds

  S.start = function () {
    S.scenes = S.read(F.storyScript);
    S.dress();
    Object.assign(S, {
      on: true,
      over: false,
      suspended: false,
      n: -1,
      cur: {},
      want: null,
      hint: null,
      song: 0,
      bird: false,
      t: 0
    });
    F.game.mode = 'story';
    next();
  };

  S.stop = function () {
    Object.assign(S, { on: false, over: true, suspended: false, want: null, hint: null, cur: {} });
    F.door.users.delete('story');
    F.cast.forEach(a => {
      a.peepWant = 0;
      a.peepK = 0;
      a.peep = null;
      a.stool = false;
    });
  };

  function next() {
    S.n++;
    const sc = S.scenes[S.n];
    if (!sc) {
      finish();
      return;
    }
    S.queue = {};
    for (const w in sc.lines) S.queue[w] = sc.lines[w].slice();
    S.hand = sc.hand ? { ...sc.hand } : null;
    S.handGen = null;
    S.stageGen = null;
    if (F.player.mode === 'open') F.game.lead = F.who('filbert'); // the view stays with him
    F.note('SCENE ' + (S.n + 1), sc.title);
  }

  function finish() {
    S.stop();
    F.world.present = true;
    F.note('The story', 'is over; now they can do as they please');
    F.emit('storyOver');
  }

  function startLine(a, line) {
    const cur = { line, keep: line.keep, t: 0, done: false };
    cur.act = a.start(
      line.text.replace(/^KEEP /, ''),
      (function* () {
        yield* line.go(a);
        cur.done = true;
      })(),
      { rank: 8, stage: true, travel: true, quiet: true }
    );
    S.cur[a.who] = cur;
  }

  S.holds = () => S.on && !S.suspended;

  S.update = function (dt) {
    F.cast.forEach(a => peeping(a, dt));
    if (!S.on) return;
    if (S.hint) {
      S.hint.k = Math.min(1, S.hint.k + (S.hint.on ? dt * 2 : -dt * 4));
      S.hint.on = false;
      if (S.hint.k <= 0) S.hint = null;
    }
    if (S.view !== F.view.scene) {
      S.view = F.view.scene;
      if (S.view === 'inside') bringThingsHome();
    }
    S.t += dt;
    if (S.suspended) {
      waitForCalm(dt);
      return;
    }
    let busy = false;
    for (const a of F.cast) {
      const c = S.cur[a.who],
        q = S.queue[a.who];
      if (c && !c.done && a.act !== c.act) {
        if (a.act && a.act.rank > 8) {
          busy = true;
          continue;
        }
        if (!a.act && c.keep && !S.hand) {
          S.cur[a.who] = null;
        } else if (!a.act) {
          startLine(a, c.line);
          busy = busy || !c.keep;
          continue;
        } else {
          busy = true;
          continue;
        }
      }
      if (c && a.act === c.act) {
        c.t += dt;
        if (c.t > LIMIT && !c.keep) {
          F.note(a, 'gave up on: ' + c.line.text);
          a.stop();
          S.cur[a.who] = null;
        } else if (!(c.keep && q.length)) {
          if (!c.keep) busy = true;
          continue;
        }
      }
      if (q.length) {
        startLine(a, q.shift());
        if (!S.cur[a.who].keep || q.length) busy = true;
      } else {
        S.cur[a.who] = c && c.keep && a.act === c.act ? c : null;
        idle(a, dt);
      }
    }
    const st = S.queue.story;
    if (!S.stageGen && st.length) S.stageGen = st.shift().go();
    if (S.stageGen) {
      busy = true;
      if (S.stageGen.next(dt).done) S.stageGen = null;
    }
    if (S.hand && !S.stageGen && !st.length) {
      if (!S.handGen) S.handGen = handStep(S.hand);
      if (S.handGen.next(dt).done) {
        S.hand = null;
        S.handGen = null;
      }
    }
    if (S.hand) busy = true;
    if (!busy) next();
  };

  function idle(a, dt) {
    a.glance = (a.glance || 0) - dt;
    if (a.act || a.glance > 0) return;
    a.glance = F.rr(1.6, 4);
    const f = F.who('filbert');
    a.look = a !== f && f.scene === a.scene && F.chance(0.7) ? f : null;
  }

  // ---- the player's part ---------------------------------------------------------------------------------------------------------------
  const matches = (id, cue) =>
    cue.type === 'thing' && (cue.thing.id === id || (id === 'sillflowers' && cue.thing.kind === 'flowers'));

  S.tapped = function (a) {
    if (!S.on || S.suspended) {
      S.calm = 0;
      return;
    }
    const w = S.want;
    if (w && w.a === a) {
      w.tapped = true;
      w.t = 0;
      return;
    }
    suspend(4);
  };

  /** The player has pointed something out. Returns true if it was just what the story was waiting for. */
  S.ordered = function (a, cue) {
    if (!S.on) return false;
    const w = S.want;
    if (w && w.a === a && matches(w.id, cue)) {
      w.done = true;
      return true;
    }
    suspend(F.settings.storyReturn);
    return false;
  };

  /** The player has gone through the door alone: the party waits for him. */
  S.playerLeft = () => S.on && suspend(4);

  function suspend(secs) {
    S.wait = secs;
    S.calm = 0;
    S.quiet = S.still = 0;
    if (S.suspended) return;
    S.suspended = true;
    S.want = null;
    S.handGen = null;
    F.note('The story', 'waits');
    F.cast.forEach(a => {
      const c = S.cur[a.who];
      if (c && c.keep && a.act === c.act) a.stop();
    });
  }

  /** Is he busy with something the hand told him to do? (Not if he has been left behind, or has been at it for ages.) */
  const ordered = a => a.act && a.act.rank === 9 && !a.frozen && a.act.t < 40;

  /** Nobody has told anybody to do anything for a while: Filbert remembers that he was in the middle of a party. */
  function recall(f, dt) {
    if (F.player.mode !== 'open') S.quiet = S.still = 0;
    else {
      S.quiet = F.cast.some(ordered) ? 0 : S.quiet + dt;
      S.still += dt;
    }
    if ((S.quiet < F.settings.storyRecall && S.still < F.settings.storyRecall * 3) || F.game.watch || F.game.fading) return;
    if (f.scene === 'outside' && !(f.act && f.act.must)) {
      S.quiet = S.still = 0;
      F.game.lead = f;
      f.say('gasp');
      f.start('Go Inside', F.acts['Go Inside'](f, {}), { rank: 5, travel: true, why: 'he remembers his party' });
    } else if (f.scene === 'inside' && F.view.scene === 'outside') {
      S.quiet = S.still = 0;
      F.game.lead = f;
      F.switchView('inside');
    }
  }

  function waitForCalm(dt) {
    const f = F.who('filbert'),
      calm =
        F.player.mode === 'open' &&
        F.view.scene === 'inside' &&
        f.scene === 'inside' &&
        !F.game.fading &&
        !F.bird &&
        !F.cast.some(a => ordered(a) || (a.act && a.act.must));
    S.calm = calm ? S.calm + dt : 0;
    recall(f, dt);
    if (S.calm > S.wait) {
      S.suspended = false;
      F.game.lead = f;
      F.note('The story', 'carries on');
      F.cast.forEach(a => {
        const c = S.cur[a.who];
        if (c && c.done) S.cur[a.who] = null;
        if (a.act && a.act !== (c && c.act) && !a.act.must) a.stop();
        a.carryLeft = undefined;
      });
    }
  }

  // The player's help is wanted. Whoever or whatever needs tapping glows. If the player leaves the hand alone, it goes by itself and
  // shows them (there is only one hand: see player.js); if nothing happens for long enough (storyPatience in settings.js), it does it.
  function* handStep(h) {
    const a = F.who(h.who);
    let t = need(h.id);
    if (h.id === 'cake' && t && t.gone) {
      t.gone = false;
      F.putOn(t, 'round', -70);
    }
    if (!t || (t.by && t.by !== a) || a.carry === t) return;
    const w = (S.want = { a, id: h.id, t: 0, tapped: false, done: false }),
      V = F.view,
      P = F.player;
    const middle = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2],
      where = it => {
        if (it) return F.toScreen(...(t.box ? middle(t.box) : [t.x, t.y - (t.z || 0) - 12]));
        if (a.peep) return F.toScreen((a.peep[0] + a.peep[2]) / 2, (Math.max(a.peep[1], V.top) + a.peep[3]) / 2); // as much as can be seen
        return F.toScreen(a.x + 8, a.y + a.hopY - a.tall * 0.55);
      },
      glow = it => {
        const [x, y] = it || a.peep ? where(it) : F.toScreen(a.x, a.y + a.hopY - a.tall * 0.5),
          r = it
            ? Math.max(34, t.box ? Math.max(t.box[2] - t.box[0], t.box[3] - t.box[1]) * 0.8 : 0)
            : a.peep
              ? 62
              : a.tall * 0.56;
        S.hint = { x, y, r: r * V.scale, k: S.hint ? S.hint.k : 0, on: true };
      };
    let shown = false; // the character has looked up without being tapped by the player
    while (!w.done) {
      const dt = yield;
      w.t += dt;
      const led = F.game.lead === a && P.mode === 'beckon';
      if (w.tapped && !shown && !led) {
        w.tapped = false;
        w.t = 0;
      }
      t = T(h.id);
      if (!t || (t.by && t.by !== a)) break;
      const lazy = F.game.time - P.movedAt > 16 || S.fast,
        show = S.fast ? 0 : lazy ? 0.6 : 2.6,
        act = S.fast ? 0.3 : lazy ? 2.0 : F.settings.storyPatience,
        rests = P.resting(show),
        here = w.tapped ? t.scene === V.scene : a.scene === V.scene || !!a.peep;
      if (led && !rests) w.t = Math.min(w.t, act - 0.5); // he is being led about: the story can wait
      if (here && w.t > 0.8) glow(w.tapped); // again every tick, or it goes out
      let there = true;
      if (here && rests && (P.guide || w.t > show)) {
        const g = P.borrow(),
          thing = w.tapped && (!shown || w.t > 0.9 || S.fast), // a tap on the shoulder, a moment for him to look up, and then the thing
          [tx, ty] = where(thing),
          x = F.clamp(tx, 8, V.cw - 8),
          y = F.clamp(ty, 8, V.ch - 8),
          q = 1 - Math.exp(-dt * (S.fast ? 40 : 3.4));
        g.x += (x - g.x) * q;
        g.y += (y - g.y) * q;
        const d = F.dist(g.x, g.y, x, y);
        g.form = d > 70 ? 'open' : thing ? 'point' : 'tap';
        there = d < 14 && thing === w.tapped;
      }
      if (shown && a.act && a.act.name === 'Watch The Hand') a.look = P.at;
      if (w.t > act && there) {
        w.t = 0;
        if (P.guide) {
          P.guide.press = 1;
          F.audio.sfx('pat', { vol: 0.5 });
          P.ping(...P.at());
        }
        if (!w.tapped) {
          w.tapped = shown = true;
          a.start(
            'Watch The Hand',
            (function* () {
              yield* D.lookOut(a, 0.8);
              a.say('hello');
              for (;;) {
                if (!a.seat && a.scene === V.scene) {
                  const [x] = P.at();
                  if (Math.abs(x - a.x) > a.fh * 0.3) a.face = x > a.x ? 1 : -1;
                }
                yield;
              }
            })(),
            { rank: 8, stage: true, quiet: true }
          );
        } else w.done = true;
      }
    }
    S.want = null;
    if (T(h.id)) {
      const b = T(h.id).box;
      if (b && F.view.scene === T(h.id).scene) E.burst(F.view.scene, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 14, 0.5);
      F.audio.sfx('sparkle', { vol: 0.6 });
    }
    if (F.game.lead === a && P.mode === 'beckon') P.release();
    if (a.act && /Watch The Hand|Follow The Hand/.test(a.act.name)) a.stop();
    S.cur[a.who] = null;
  }

  /** The glow round whatever is wanted. */
  S.draw = function (ctx) {
    const h = S.hint;
    if (!h || h.k <= 0) return;
    const t = F.game.time,
      r = h.r * (1 + 0.05 * Math.sin(t * 3.2)),
      ring = (t % 1.6) / 1.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(h.x, h.y, r * 0.1, h.x, h.y, r); // a halo: it should not bleach his face
    g.addColorStop(0, `rgba(255,226,130,${0.1 * h.k})`);
    g.addColorStop(0.66, `rgba(255,220,115,${0.3 * h.k})`);
    g.addColorStop(1, 'rgba(255,210,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, 7);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.85 * h.k * (1 - ring);
    ctx.strokeStyle = '#fff2b0';
    ctx.lineWidth = 1 + 3 * (1 - ring);
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * (0.5 + 0.55 * ring), 0, 7);
    ctx.stroke();
    ctx.restore();
  };

  // ---- faces at the window --------------------------------------------------------------------------------------------------------------------
  const HOLE = [1006, 0, 1110, 105];

  function peeping(a, dt) {
    const w = OUT.windowStand,
      there = a.scene === 'outside' && F.dist(a.x, a.y, w[0], w[1]) < 24;
    a.peepK = F.clamp((a.peepK || 0) + ((a.peepWant && there ? 1 : 0) - (a.peepK || 0) > 0 ? dt * 2.6 : -dt * 4), 0, 1);
    if (!there && a.peepWant && a.moving) a.peepWant = 0;
    a.peep =
      a.peepK > 0.3 && F.view.scene === 'inside' ? [HOLE[0], Math.max(0, HOLE[3] - 104 * a.peepK), HOLE[2], HOLE[3]] : null;
  }

  F.windowPeep = function (ctx) {
    for (const a of F.cast)
      if (a.peepK > 0.01 && a.scene === 'outside') {
        const fh = 132,
          k = F.easeOut(a.peepK),
          foot = a.who === 'clyde' ? 206 : 186;
        ctx.save();
        ctx.beginPath();
        ctx.rect(HOLE[0], HOLE[1], HOLE[2] - HOLE[0], HOLE[3] - HOLE[1]);
        ctx.clip();
        F.drawPuppet(
          ctx,
          a.who,
          1052 + (a.who === 'drizzle' ? -12 : 0),
          foot + (1 - k) * 110,
          fh,
          Math.abs(a.turn) < 0.22 ? 0.22 : a.turn,
          a.pose,
          a.st,
          a.carry ? (g, mode) => F.drawHeld(g, a, mode) : null
        );
        ctx.restore();
      }
  };

  // ---- for designers and for testing: run quickly to the start of scene n (1, 2, 3 ...) ------------------------------------------------------------
  S.skipTo = function (n) {
    const A = F.audio,
      keep = {};
    for (const [k, v] of [
      ['sfx', 0],
      ['voice', 0.5],
      ['sing', 0],
      ['speak', 3],
      ['music', 0],
      ['stopMusic', 0]
    ]) {
      keep[k] = A[k];
      A[k] = () => v;
    }
    S.fast = true;
    try {
      if (!S.on || S.n >= n - 1) S.start();
      for (let i = 0; i < 40000 && S.on && S.n < n - 1; i++) {
        S.calm += S.suspended ? 1 : 0;
        F.step(1 / 30);
      }
    } finally {
      S.fast = false;
      Object.assign(A, keep);
    }
    S.hint = F.player.guide = null;
    F.ui.clear();
  };
})();
