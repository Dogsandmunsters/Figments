/* Starts everything, and turns the crank. */
'use strict';
(function () {
  const F = FIG,
    V = F.view,
    G = (F.game = { time: 0, lead: null, watch: null, state: 'loading', speed: 1, paused: false, fading: null });
  let canvas,
    ctx,
    last = 0;

  // ---- setting the scene --------------------------------------------------------------------------------------------
  F.setTheStage = function (o) {
    F.bows.stop();
    F.cast.forEach(a => {
      a.stop();
    });
    F.cast.length = 0;
    for (const k in F.things) delete F.things[k];
    F.clearEvents();
    F.effects.reset();
    F.resetWorld();
    F.rug.reset();
    F.ui.clear();
    F.player.reset();
    F.bird = F.fish = F.line = F.match = null;
    F.shake = 0;
    F.log.length = 0;
    Object.assign(F.door, { open: 0, colour: 0, mix: 0 });
    F.door.users.clear();
    G.time = 0;
    G.watch = null;
    F.director.themeAt = -999;
    const I = F.scenes.inside.marks,
      O = F.scenes.outside.marks,
      home = (scene, x, y) => ({ home: { scene, x, y } }),
      T = (id, kind, scene, x, y, q) => F.addThing(id, kind, scene, x, y, q);
    T('cake', 'cake', 'inside', 0, 0);
    F.putOn(F.things.cake, 'round', -70);
    T('teapot', 'teapot', 'inside', 0, 0);
    F.putOn(F.things.teapot, 'round', 96);
    T('teacup', 'teacup', 'inside', 0, 0);
    F.putOn(F.things.teacup, 'tea', 6);
    T('newspaper', 'newspaper', 'inside', ...I.paper, home('inside', ...I.paper));
    T('dustpan', 'dustpan', 'inside', ...I.dustpan, home('inside', ...I.dustpan));
    T('can', 'can', 'inside', 668, 412);
    T('accordion', 'accordion', 'inside', 1048, 330);
    T('rod', 'rod', 'outside', ...O.rod, home('outside', ...O.rod));
    T('football', 'football', 'outside', 1300, 950);
    T('paint', 'paint', 'outside', 1580, 850);
    T('barrow', 'barrow', 'outside', 1430, 806);
    const A = (w, s, x, y, f) => {
      const a = new F.Actor(w, s, x, y);
      a.face = a.turn = f;
      F.cast.push(a);
      return a;
    };
    const f = A('filbert', 'inside', ...I.start, -1);
    A('clyde', 'outside', 1240, 960, -1);
    A('drizzle', 'outside', 560, 890, 1);
    G.lead = f;
    G.state = 'play';
    F.setScene('inside');
  };

  F.freePlay = function () {
    F.story.stop();
    F.setTheStage();
    const f = F.who('filbert');
    f.x = 1020;
    f.y = 800;
    F.things.teacup.state = 'full';
    G.mode = 'free';
  };

  // ---- changing between indoors and outdoors: a quick fade -------------------------------------------------------------------
  F.switchView = function (to, x, y) {
    if (G.fading) return;
    if (V.scene === to) return;
    if (x === undefined) {
      const d = F.scenes.outside.spots.door.stand;
      x = d[0];
      y = d[1];
    }
    G.fading = { to, x, y, t: 0 };
  };

  F.on('door', ({ who, to, lead }) => {
    if (lead || G.watch === who) F.switchView(to);
  });

  // ---- one tick ---------------------------------------------------------------------------------------------------------------------
  F.step = function (dt) {
    G.time += dt;
    F.story.update(dt);
    F.director.update(dt);
    F.cast.forEach(a => a.update(dt));
    F.updateThings(dt);
    F.updateEvents(dt);
    F.rug.update(dt);
    F.door.update(dt);
    F.effects.update(dt);
    F.updateWorld(dt);
    F.player.update(dt);
    F.ui.update(dt);
    const f = G.fading;
    if (f) {
      const was = f.t;
      f.t += dt * 3;
      if (was < 1 && f.t >= 1) F.setScene(f.to, f.x, f.y);
      if (f.t >= 2) G.fading = null;
    }
    F.audio.near.water = V.scene === 'outside' ? F.clamp(1 - F.dist(V.x, V.y, 1900, 1200) / 1100, 0, 1) : 0;
    F.audio.near.waterPan = F.clamp((1900 - V.x) / 900, -1, 1);
  };

  F.render = function () {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(F.dpr, F.dpr);
    ctx.fillStyle = '#120b08';
    ctx.fillRect(0, 0, V.cw, V.ch);
    if (G.state === 'title') {
      F.title.draw(ctx);
      return;
    }
    if (G.state === 'bows') {
      F.bows.draw(ctx);
      return;
    }
    if (G.state !== 'play') return;
    ctx.save();
    if (F.shake > 0) ctx.translate(Math.sin(G.time * 61) * F.shake * 9, Math.cos(G.time * 53) * F.shake * 7);
    F.drawWorld(ctx);
    ctx.restore();
    if (F.story.draw) F.story.draw(ctx);
    F.player.draw(ctx);
    const f = G.fading;
    if (f) {
      ctx.fillStyle = `rgba(10,6,4,${f.t < 1 ? F.smooth(f.t) : 1 - F.smooth(f.t - 1)})`;
      ctx.fillRect(0, 0, V.cw, V.ch);
    }
    if (G.curtain > 0) {
      ctx.fillStyle = `rgba(10,6,4,${G.curtain})`;
      ctx.fillRect(0, 0, V.cw, V.ch);
    }
  };

  // On a slow computer the picture is drawn a little coarser until it moves smoothly again.
  let quality = 1,
    average = 1 / 60,
    since = 0,
    shown = '';

  function keepUp(gap) {
    if (G.state !== shown) {
      shown = G.state;
      if (quality !== 1) {
        quality = 1;
        fit();
      }
      average = 1 / 60;
      since = 0;
      return;
    }
    if (gap > 0.25) return;
    since += gap;
    average += (gap - average) * 0.06;
    if (average > 0.029 && since > 1 && quality > 0.5) {
      quality = Math.max(0.5, quality * 0.8);
      average = 1 / 60;
      since = 0;
      fit();
    }
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    const gap = (ts - last) / 1000 || 0,
      dt = Math.min(0.05, gap);
    last = ts;
    keepUp(gap);
    if (!G.paused) {
      let t = dt * G.speed;
      if (G.state === 'play')
        while (t > 0) {
          F.step(Math.min(0.05, t));
          t -= 0.05;
        }
      else if (G.state === 'title') {
        G.time += dt;
        F.title.update(dt);
      }
      if (F.bows.on) F.bows.update(dt);
    }
    F.audio.update(dt);
    if (G.curtain > 0 && G.state === 'play' && !G.holdCurtain) G.curtain = Math.max(0, G.curtain - dt * 0.9);
    F.render();
    F.designer.refresh(dt);
  }

  const fit = (F.fit = function () {
    const side = F.designer.on && window.innerWidth > 900 ? 352 : 0,
      w = Math.max(200, window.innerWidth - side),
      h = Math.max(200, window.innerHeight);
    let d = Math.min(2, window.devicePixelRatio || 1);
    while (w * h * d * d > 4.6e6 && d > 1) d -= 0.1;
    d *= quality;
    F.dpr = d;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    F.resizeView(w, h);
  });

  F.boot = function () {
    canvas = document.getElementById('stage');
    ctx = canvas.getContext('2d');
    F.buildGround();
    fit();
    addEventListener('resize', fit);
    F.player.listen(canvas);
    F.panels.start();
    const bar = document.getElementById('bar'),
      q = new URLSearchParams(location.search);
    document.addEventListener('visibilitychange', () => {
      F.audio.pauseAll(document.hidden);
      last = performance.now();
    });
    F.loadArt(k => {
      if (bar) bar.style.width = Math.round(k * 100) + '%';
    }).then(() => {
      const l = document.getElementById('loading');
      if (l) l.remove();
      if (F.missing) console.warn('Missing pictures:', F.missing);
      if (q.has('skip')) {
        F.panels.playing(true);
        F.freePlay();
      } else F.title.open();
      requestAnimationFrame(frame);
      F.ready = true;
    });
  };
})();
