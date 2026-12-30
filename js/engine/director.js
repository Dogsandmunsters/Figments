/* The director decides what each character does next, following the demo specification:
     1. OVERRIDE cues stop whatever he is doing (the player's hand, the magic bird, Drizzle's accordion playing ...)
     2. PRIORITY cues are taken before anything else when he is looking for something to do
     3. otherwise he looks at all the cues on screen, picks one, and picks one of its actions
   Rank says who may interrupt whom: 1 introspective, 2 ordinary, 3-4 priority, 5-7 override, 8 story, 9 the player. */
'use strict';
(function () {
  const F = FIG,
    X = F.acts,
    D = F.do,
    E = F.effects,
    dir = (F.director = { enabled: true });

  // ---- read the cue table ------------------------------------------------------------------------------------
  F.cueRows = F.cueTable
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && l[0] !== '#')
    .slice(1)
    .map(l => {
      const p = l.split('|').map(q => q.trim());
      return {
        cue: p[0],
        action: p[1],
        who: p[2],
        carry: p[3] === '*',
        interest: parseFloat(p[4]) || 0,
        when: (p[5] || '')
          .split(',')
          .map(q => q.trim())
          .filter(Boolean)
      };
    });

  // ---- the conditions that may appear in the last column -------------------------------------------------------
  const holding = k => a => !!a.carry && a.carry.kind === k;

  const IF = (F.conditions = {
    indoors: a => a.scene === 'inside',
    outdoors: a => a.scene === 'outside',
    'cake clean': (a, c) => !c.thing.gone && !c.thing.dribble,
    'cake dribbled': (a, c) => !!c.thing.dribble && !c.thing.gone,
    soot: () => E.soot > 0.05,
    'no soot': () => E.soot <= 0.05,
    'fire out': () => !E.fireLit,
    'dirty plates': () => !E.clean,
    'out of place': (a, c) => !!c.thing.home && !F.isHome(c.thing),
    'not in play': () => !F.match,
    'has paint': holding('paint'),
    'has can': holding('can'),
    'has teapot': holding('teapot'),
    'has rod': holding('rod'),
    'has football': holding('football'),
    'paper neat': (a, c) => c.thing.state !== 'crumpled',
    'paper crumpled': (a, c) => c.thing.state === 'crumpled',
    'cup full': (a, c) => c.thing.state === 'full',
    'cup tapwater': (a, c) => c.thing.state === 'tapwater',
    'cup empty': () => {
      const t = F.thing('teacup');
      return !!t && !t.state && !t.by;
    },
    'barrow free': (a, c) => !c.thing.rider && !c.thing.pusher,
    'seat free': (a, c) => !F.cast.some(b => b !== a && b.seat === c.place.spot),
    'someone missing': a => F.cast.some(b => b !== a && !b.onScreen()),
    alone: (a, c, byPlayer) => byPlayer || !F.cast.some(b => b !== a && b.onScreen()), // sent by the hand, he waits until nobody is looking
    'holding something': a => !!a.carry,
    'rod about': () => {
      const r = F.thing('rod');
      return !!r && !r.thrown && !r.by;
    },
    'things over the wall': () => F.lost().length > 0
  });

  // ---- cues ---------------------------------------------------------------------------------------------------------
  const cueOf = (F.cueOf = {
    thing: t => ({ key: t.kind, type: 'thing', thing: t, name: F.nameOf(t), x: t.x, y: t.y }),
    actor: b => ({ key: b.name, type: b.who === 'rug' ? 'rug' : 'actor', actor: b, name: b.name, x: b.x, y: b.y }),
    place: (scene, id) => {
      const s = F.scenes[scene].spots[id];
      return { key: id, type: 'place', place: { id, scene, spot: s }, name: s.name, x: s.look[0], y: s.look[1] };
    },
    self: a => ({ key: 'himself', type: 'self', name: 'Himself', x: a.x, y: a.y })
  });

  const loose = t => !t.by && !t.hidden && !t.gone && !t.thrown && !t.fly && !t.sill;

  dir.cuesFor = function (a) {
    const l = [],
      here = F.view.scene === a.scene;
    for (const id in F.things) {
      const t = F.things[id];
      if (t.by === a) l.push(cueOf.thing(t));
      else if (loose(t) && t.scene === a.scene && F.inView(t.scene, t.x, t.y - 20, -10)) l.push(cueOf.thing(t));
    }
    F.cast.forEach(b => {
      if (b !== a && b.scene === a.scene && b.onScreen(0) && b.alpha === 1) l.push(cueOf.actor(b));
    });
    if (here)
      for (const id in F.scenes[a.scene].spots) {
        const s = F.scenes[a.scene].spots[id];
        if (F.inView(a.scene, s.look[0], s.look[1], 0)) l.push(cueOf.place(a.scene, id));
      }
    l.push(cueOf.self(a));
    return l;
  };

  const free = (b, r) => !b.act || (!b.act.must && b.act.rank < r);

  // characters with something in their hands may suggest doing something with it (section 3.2 of the spec)
  function suggestions(a, b, byPlayer) {
    const mine = a.carry,
      his = b.carry;
    if (byPlayer && !mine && his && !F.KIND[his.kind].still)
      return [{ cue: b.name, action: 'Take It', interest: 9, carry: true, only: true }];
    const holder =
      mine && /football|accordion|teapot|flowers/.test(mine.kind)
        ? a
        : !byPlayer && his && /football|accordion|teapot/.test(his.kind)
          ? b
          : null;
    if (!holder) return [];
    const t = holder.carry,
      other = holder === a ? b : a,
      l = [];
    if (t.kind === 'football' && a.scene === 'outside')
      l.push({
        cue: b.name,
        action: 'Play Football',
        interest: 8,
        carry: true,
        only: true,
        run: function* () {
          if (free(b, 5)) b.start('Play Football', X['Play Football'](b, { thing: t }), { rank: 3, cue: a.name });
          yield* X['Play Football'](a, { thing: t });
        }
      });
    if (t.kind === 'accordion')
      l.push({
        cue: b.name,
        action: holder === a ? 'Play' : 'Dance',
        interest: 8,
        carry: true,
        only: true,
        run: function* () {
          if (holder === a) {
            yield* D.face(a, b.x);
            yield* X.Play(a, { thing: t });
          } else if (free(b, 5)) {
            b.start('Play', X.Play(b, { thing: t }), { rank: 3, cue: a.name });
            yield* D.until(a, () => b.playing || !b.act, 4);
            yield* X.Dance(a, { actor: b });
          }
        }
      });
    if (t.kind === 'teapot' && a.scene === 'inside')
      l.push({
        cue: b.name,
        action: 'Tea For Two',
        interest: 8,
        carry: true,
        only: true,
        run: function* () {
          if (holder === a) yield* X['Tea For Two'](a, { actor: b });
          else if (free(b, 5)) {
            b.start('Tea For Two', X['Tea For Two'](b, { actor: a }), { rank: 3, cue: a.name });
            a.look = b;
            yield* D.until(a, () => !b.act, 16);
          }
        }
      });
    if (t.kind === 'flowers' && holder === a && !b.carry)
      l.push({ cue: b.name, action: 'Give', interest: 6, carry: true, only: byPlayer });
    return l;
  }

  /** Everything this character could do about this cue, right now. */
  dir.options = function (a, cue, byPlayer) {
    let l = F.cueRows.filter(
      r =>
        r.cue === cue.key &&
        r.who.includes(a.letter) &&
        r.when.every(w => {
          const f = IF[w];
          if (!f) {
            console.warn('cue table: unknown condition', w);
            return false;
          }
          return f(a, cue, byPlayer);
        })
    );
    if (cue.type === 'actor') {
      const s = suggestions(a, cue.actor, byPlayer);
      l = s.some(r => r.only) ? s.filter(r => r.only) : l.concat(s);
    }
    if (cue.type === 'thing' && cue.thing.by === a) l = l.filter(r => r.action !== 'Pick Up');
    if (cue.type === 'rug') {
      const k = a.carry && a.carry.kind === 'key';
      l = [
        k
          ? {
              cue: 'Rug',
              action: 'Take To Rug',
              interest: 9,
              carry: true,
              run: function* () {
                yield* X['Take To Rug'](a, { thing: a.carry });
              }
            }
          : {
              cue: 'Rug',
              action: 'Say Hello',
              interest: 5,
              carry: true,
              run: function* () {
                const r = F.scenes.outside.marks.rugStand;
                yield* D.go(a, 'outside', r[0], r[1]);
                a.face = 1;
                a.look = F.rug.point;
                a.say('hello');
                yield* D.wave(a, 3);
                yield* D.wait(a, 1.6);
              }
            }
      ];
    }
    return l;
  };

  const taste = (a, r) => (F.settings.likes[a.who] || {})[r.action] || 0,
    near = (a, c) => (c.thing && c.thing.by === a ? 2 : c.type === 'thing' ? 1 : 0); // "already has it +2, on screen +1"

  function weigh(a, cue, r, byPlayer) {
    let w = Math.pow(Math.max(0.2, r.interest + taste(a, r) + near(a, cue)), byPlayer ? 1.6 : 1.15);
    const i = a.history.indexOf(cue.key + ':' + r.action);
    if (i === 0) w *= 0.06;
    else if (i > 0 && i < 4) w *= 0.3;
    if (byPlayer && r.when && r.when.some(q => q.startsWith('has '))) w *= 40;
    return w;
  }

  /** Turn a cue and an action into something that can be played out. */
  function* perform(a, cue, row, ordered) {
    if (ordered) {
      a.look = null;
      if (cue.type !== 'self') yield* D.approach(a, cue);
      yield* D.lookOut(a, 0.62);
    } // he goes up to it, glances at the player, then gets on with it
    if (!row.carry && a.carry && a.carry !== cue.thing) yield* D.freeHands(a);
    const f = row.run || X[cue.key + ':' + row.action] || X[row.action];
    if (!f) throw new Error('no animation for ' + cue.key + ' / ' + row.action);
    yield* f(a, cue);
  }

  dir.begin = function (a, cue, row, rank, why) {
    const key = cue.key + ':' + row.action;
    a.history = [key].concat(a.history.filter(k => k !== key)).slice(0, 6);
    a.limit = F.settings.attention[a.who] + (row.interest + taste(a, row)) * F.settings.secondsPerInterest;
    return a.start(row.action, perform(a, cue, row, rank === 9), {
      rank,
      cue: cue.name,
      why: why || cue.name,
      interest: row.interest
    });
  };

  /** Do something about this cue: picks among the possible actions. Returns false if there are none. */
  dir.act = function (a, cue, rank, why, byPlayer) {
    const l = dir.options(a, cue, byPlayer);
    if (!l.length) return false;
    dir.begin(
      a,
      cue,
      F.pickWeighted(l, r => weigh(a, cue, r, byPlayer)),
      rank,
      why
    );
    return true;
  };

  // ---- the player points something out ----------------------------------------------------------------------------------
  dir.order = function (a, cue) {
    if (a.act && a.act.must) {
      a.queue = cue;
      F.note(a, 'will do it as soon as he has finished');
      return;
    }
    a.queue = null;
    if (F.story.ordered(a, cue)) return;
    if (cue.type === 'actor' && cue.actor === a) return;
    if (dir.act(a, cue, 9, 'the hand points at ' + cue.name, true)) return;
    const b = F.together(a).find(q => dir.options(q, cue).length);
    if (b) a.start('Point It Out', X['Point It Out'](a, { actor: b, cue }), { rank: 9, why: cue.name });
    else a.start('Look And Shrug', X['Look And Shrug'](a, cue), { rank: 9, why: cue.name });
  };

  // ---- override cues ----------------------------------------------------------------------------------------------------------
  let exodus = 0;
  F.on('door', ({ who, to }) => {
    if (who.who === 'filbert' && to === 'outside') exodus = F.game.time;
  });

  F.on('playing', a => {
    a.playing.id = F.game.time;
  });

  function overrides(a) {
    const W = F.world,
      l = [],
      add = (rank, tag, name, cue, gen) => l.push({ rank, tag, name, cue, gen });
    if (F.bird && a.scene === 'inside') add(7, 'bird' + W.present, 'Watch The Bird', 'Magic Bird', () => X['Watch The Bird'](a));
    for (const id of ['gift2', 'gift']) {
      const g = F.thing(id);
      if (!g || g.scene !== a.scene || g.fly || (g.by && g.by !== a && a.who === 'filbert' && id === 'gift')) continue;
      if (id === 'gift' && !F.story.over) continue;
      if (a.who === 'filbert') add(6, 'unwrap' + g.born, 'Unwrap', F.nameOf(g), () => X.Unwrap(a, { thing: g }));
      else if (id === 'gift2') add(6, 'watch' + g.born, 'Watch', F.nameOf(g), () => X['gift2:Watch'](a, { thing: g }));
    }
    const s = W.scandal;
    if (s && s.by !== a && s.by.scene === a.scene) {
      if (!s.seen) s.seen = F.cast.filter(b => b !== s.by && b.scene === s.by.scene && F.sees(b, s.by.x));
      if (s.seen.includes(a))
        a.who === 'filbert'
          ? add(5, 'dribble' + s.t, 'Clear Away', 'Cake', () => X['cake:Clear Away'](a, { thing: s.cake }))
          : add(5, 'dribble' + s.t, 'Stare', s.by.name, () => X.Stare(a, { actor: s.by }));
    }
    const p = F.cast.find(b => b.playing && b.playing.sour && b !== a && b.scene === a.scene);
    if (p && F.paces(a.scene, a.x, a.y, p.x, p.y) < 6)
      add(5, 'sour' + p.playing.id, 'Hurry Away', p.name + '’s playing', () => X['Hurry Away'](a, { actor: p }));
    const w = W.smash;
    if (w) {
      if (a.who === 'filbert' && w.by !== a)
        add(6, 'smash' + w.t, 'Who Did That?', 'Window', () => X['Who Did That?'](a, { actor: w.by }));
      const f = F.who('filbert');
      if (a === w.by && f.act && f.act.name === 'Who Did That?' && f.scene === 'outside')
        add(6, 'slink' + w.t, 'Slink Off', 'Filbert', () => X['Slink Off'](a));
    }
    if (
      exodus &&
      a.who !== 'filbert' &&
      a.scene === 'inside' &&
      F.game.time - exodus < 9 &&
      F.game.time - exodus > (a.who === 'clyde' ? 0.9 : 2.2)
    )
      add(5, 'out' + exodus, 'Go Outside', 'Filbert going out', () => X['Go Outside'](a));
    return l.filter(o => !a.heeded.has(o.tag)).sort((p, q) => q.rank - p.rank)[0];
  }

  // ---- priority cues --------------------------------------------------------------------------------------------------------------
  function priorities(a) {
    const W = F.world,
      lead = F.game.lead,
      l = [],
      add = (prec, name, cue, gen, tag) => l.push({ prec, name, cue, gen, tag });
    if (lead && lead !== a) {
      if (lead.scene !== a.scene) {
        if (lead.scene === 'inside') {
          if (F.who('filbert').scene === 'inside') add(9, 'Go Inside', lead.name + ' is indoors', () => X['Go Inside'](a, {}));
        } else add(9, 'Go Outside', lead.name + ' is outdoors', () => X['Go Outside'](a, {}));
      } else if (a.scene === 'outside') {
        const away = Math.abs(a.x - lead.x) > F.view.w * 0.46 || Math.abs(a.y - lead.y) > F.view.h * 0.52;
        if (away) add(9, 'Follow', lead.name + ' going off', () => join(a, lead));
      }
    }
    if (a.who === 'filbert' && a.scene === 'inside' && E.soot > 0.05 && !F.bird && W.boomfDone)
      add(8, 'Sweep Up', 'Soot', () => X['Sweep Up'](a, {}));
    if (a.who === 'filbert' && W.cheeky && W.cheeky.by.scene === a.scene && F.game.time - W.cheeky.t > 1.6) {
      const c = F.thing('cake');
      if (c && !c.gone) add(7, 'Look At', 'Cake', () => X['Look At'](a, { thing: c }));
    }
    const p = F.cast.find(b => b.playing && !b.playing.sour && b !== a && b.scene === a.scene && b.onScreen());
    if (p) add(6, 'Dance', p.name + '’s music', () => X.Dance(a, { actor: p }));
    const q = F.cast.find(b => b.asking && b.asking.to === a && b.asking.yes === null);
    if (q) add(5, 'Accept', q.name + '’s suggestion', () => X.Accept(a, { actor: q }));
    return l.sort((m, n) => n.prec - m.prec)[0];
  }

  function* join(a, b) {
    yield* D.wait(a, F.rr(0.1, 0.7));
    for (let i = 0; i < 12; i++) {
      const side = a.x < b.x ? -1 : 1,
        [x, y] = F.nearestGround(b.scene, b.x + side * b.fh * F.rr(1, 1.5), b.y + F.rr(-20, 34)),
        t0 = F.game.time;
      if (a.scene !== b.scene) return;
      yield* D.walk(a, x, y, { run: F.paces(a.scene, a.x, a.y, b.x, b.y) > 5, stop: () => F.game.time - t0 > 1.4 });
      if (F.paces(a.scene, a.x, a.y, b.x, b.y) < 1.8 && !b.moving) break;
    }
    a.look = b;
    yield* D.wait(a, 0.6);
  }

  const JOURNEY = /^(Go Inside|Go Outside|Follow|Who Did That\?)$/; // these carry on even while nobody is looking

  // ---- thinking ---------------------------------------------------------------------------------------------------------------------
  function think(a, dt) {
    a.heeded = a.heeded || new Set();
    if (a.carry && a.carryLeft !== undefined) a.carryLeft -= dt;
    const cur = a.act;
    if (a.queue && !(cur && cur.must)) {
      const q = a.queue;
      a.queue = null;
      dir.order(a, q);
      return;
    }
    if (F.story.holds(a)) return;
    const o = overrides(a);
    if (o && (!cur || (!cur.must && cur.rank < o.rank))) {
      a.heeded.add(o.tag);
      if (a.seat && o.name === 'Watch') {
        /* he can watch from his chair */
      }
      a.start(o.name, o.gen(), { rank: o.rank, cue: o.cue, why: 'override: ' + o.cue, travel: JOURNEY.test(o.name) });
      return;
    }
    const thinking = !cur || (cur.rank === 1 && !cur.must);
    if (thinking && !(cur && a.seat)) {
      const p = priorities(a);
      if (p && !(cur && cur.name === p.name)) {
        a.start(p.name, p.gen(), { rank: 3, cue: p.cue, why: 'priority: ' + p.cue, travel: JOURNEY.test(p.name) });
        return;
      }
    }
    if (cur) {
      if (a.limit && cur.rank <= 2 && !cur.must && !cur.travel && a.boredom > a.limit * 1.25) {
        F.note(a, 'is bored with ' + cur.name);
        a.stop();
        a.pause = 0.4;
      }
      return;
    }
    if (a.pause === undefined || a.pause === null) {
      a.pause = F.rr(0.7, 2.3);
      const c = dir.cuesFor(a).filter(q => q.type !== 'self');
      a.scan = c.length ? [F.pick(c), F.pick(c)] : [];
    }
    a.pause -= dt;
    if (a.scan && a.scan.length) {
      const c = a.scan[a.pause > 0.6 ? 0 : 1] || a.scan[0];
      a.look = () => [c.x, c.y - 30];
    }
    if (a.pause > 0) return;
    a.pause = null;
    a.look = null;
    if (a.carry && a.carryLeft !== undefined && a.carryLeft < 0) {
      if (tempted(a)) {
        a.carryLeft = 8; // if he loses his nerve he carries it a little longer
        dir.begin(
          a,
          cueOf.place('outside', 'wall'),
          { action: 'Throw Away', interest: 9, carry: true },
          2,
          'why put it back, when there is a wall?'
        );
        return;
      }
      a.carryLeft = undefined;
      a.start('Put Down', X['Put Down'](a), { rank: 1, why: 'tired of carrying it' });
      return;
    }
    choose(a);
  }

  /** Clyde is tired of whatever he is carrying. He could put it down nicely, or ... */
  function tempted(a) {
    const W = F.world;
    if (a.who !== 'clyde' || a.scene !== 'outside' || a.carry.kind === 'key' || F.lost().length > 1) return false;
    if (F.game.time - (W.temptedAt || -100) < 90 || !F.chance(F.settings.temptation)) return false;
    W.temptedAt = F.game.time;
    return true;
  }

  function choose(a) {
    const cues = dir
      .cuesFor(a)
      .map(c => ({ c, rows: dir.options(a, c) }))
      .filter(q => q.rows.length);
    if (!cues.length) return;
    const weight = q =>
      (q.c.type === 'self' ? 1.5 : q.c.type === 'actor' ? 1.25 : q.c.thing && q.c.thing.by === a ? 1.6 : 1) *
      (0.35 + Math.max(...q.rows.map(r => weigh(a, q.c, r))) / 9);
    const q = F.pickWeighted(cues, weight);
    a.considered = cues.map(k => ({ name: k.c.name, w: weight(k), chosen: k === q })).sort((m, n) => n.w - m.w);
    const row = F.pickWeighted(q.rows, r => weigh(a, q.c, r));
    dir.begin(a, q.c, row, q.c.type === 'self' ? 1 : 2);
  }

  dir.choose = choose;

  // ---- nobody to look at --------------------------------------------------------------------------------------------------------------
  // The player has gone through the door, or scrolled away, and left everybody behind. Somebody comes to see where he has got to, and
  // becomes the lead, so that whoever else has nothing to do will follow.
  let empty = 0;

  function comeAndSee(dt) {
    const V = F.view,
      G = F.game,
      f = F.who('filbert'),
      coming = F.cast.find(a => a.act && a.act.name === 'Come And See');
    if (coming && coming.scene === V.scene && coming.scene !== coming.act.to && coming.alpha === 1) coming.stop(); // the player came back first
    const here = F.cast.filter(a => a.onScreen());
    if (G.wentAlone && !G.fading && here.length) {
      // somebody is there already: he is the lead now, so nobody runs off to join the old one
      G.wentAlone = false;
      if (G.lead.scene !== V.scene) G.lead = here.sort((p, q) => F.dist(p.x, p.y, V.x, V.y) - F.dist(q.x, q.y, V.x, V.y))[0];
    }
    if ((F.story.on && !F.story.suspended) || G.fading || G.watch || coming || here.length) {
      empty = 0;
      return;
    }
    empty += dt;
    if (empty < F.settings.comeAndSeeAfter) return;
    const real = a => (a.act && a.act.rank > 1 ? a.act.rank : 0), // how much it matters, what he is doing now
      able = F.cast.filter(a => !(a.act && (a.act.must || a.act.travel)) && real(a) < (empty > 5 ? 9 : 5)),
      far = a => F.dist(a.x, a.y, a.scene === V.scene ? V.x : 0, a.scene === V.scene ? V.y : 0),
      a =
        V.scene === 'inside'
          ? able.find(b => b === f) // nobody goes in without Filbert
          : able.sort(
              (p, q) =>
                (q.scene === V.scene) - (p.scene === V.scene) ||
                !!real(p) - !!real(q) ||
                (q === G.lead) - (p === G.lead) ||
                far(p) - far(q)
            )[0];
    if (!a) return;
    empty = 0;
    G.wentAlone = false;
    G.lead = a;
    a.start('Come And See', X['Come And See'](a), { rank: 4, travel: true, to: V.scene, why: 'the player has gone off alone' });
  }

  // ---- character themes: a new lead's theme always plays; otherwise only when somebody comes into view and all is quiet
  dir.music = function (dt) {
    F.cast.concat(F.rug).forEach(a => {
      const on = a.scene === F.view.scene && a.onScreen(-20) && a.alpha !== 0;
      if (
        on &&
        a.wasOn === false &&
        !F.story.on &&
        !F.audio.musicPlaying() &&
        F.game.time - (a.themeAt || -999) > 70 &&
        F.game.time - (dir.themeAt || -999) > 14
      ) {
        a.themeAt = dir.themeAt = F.game.time;
        F.audio.music(a.who, { fadeIn: 1, vol: 0.42 });
      }
      a.wasOn = on;
    });
  };

  dir.update = function (dt) {
    if (!dir.enabled) return;
    F.cast.forEach(a => {
      try {
        think(a, dt);
      } catch (e) {
        F.oops(e, a, a.act);
      }
    });
    comeAndSee(dt);
    dir.music(dt);
  };
})();
