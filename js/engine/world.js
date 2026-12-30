/* Places: walkable ground, route finding, perspective, the camera, and drawing everything in depth order. */
'use strict';
(function () {
  const F = FIG,
    CELL = 12,
    SQUASH = 0.62; // SQUASH: a step up the screen covers less picture than a step across
  F.SQUASH = SQUASH;
  F.CELL = CELL;

  // ---- walkable ground -----------------------------------------------------------------------------
  F.buildGround = function () {
    for (const id in F.scenes) {
      const s = F.scenes[id];
      s.id = id;
      s.gw = Math.ceil(s.w / CELL);
      s.gh = Math.ceil(s.h / CELL);
      s.grid = new Uint8Array(s.gw * s.gh);
      for (let j = 0; j < s.gh; j++)
        for (let i = 0; i < s.gw; i++) {
          const x = (i + 0.5) * CELL,
            y = (j + 0.5) * CELL;
          if (F.inPoly(x, y, s.walk) && !s.holes.some(h => F.inPoly(x, y, h))) s.grid[j * s.gw + i] = 1;
        }
    }
  };

  const free = (s, i, j) => i >= 0 && j >= 0 && i < s.gw && j < s.gh && s.grid[j * s.gw + i] === 1;
  F.canStand = (scene, x, y) => free(F.scenes[scene], Math.floor(x / CELL), Math.floor(y / CELL));

  /** Nearest spot on walkable ground. */
  F.nearestGround = function (scene, x, y) {
    const s = F.scenes[scene];
    if (F.canStand(scene, x, y)) return [x, y];
    const ci = Math.floor(x / CELL),
      cj = Math.floor(y / CELL);
    let best = null,
      bd = 1e9;
    for (let j = 0; j < s.gh; j++)
      for (let i = 0; i < s.gw; i++)
        if (s.grid[j * s.gw + i]) {
          const d = (i - ci) * (i - ci) + (j - cj) * (j - cj) * 1.6;
          if (d < bd) {
            bd = d;
            best = [i, j];
          }
        }
    return best ? [(best[0] + 0.5) * CELL, (best[1] + 0.5) * CELL] : [x, y];
  };

  function clear(s, x0, y0, x1, y1) {
    const n = Math.ceil(F.dist(x0, y0, x1, y1) / 5);
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0;
      if (!free(s, Math.floor(F.lerp(x0, x1, t) / CELL), Math.floor(F.lerp(y0, y1, t) / CELL))) return false;
    }
    return true;
  }

  /** Shortest walk between two points of one place, as a list of corners. */
  F.route = function (scene, x0, y0, x1, y1) {
    const s = F.scenes[scene],
      out = [];
    let [ax, ay] = F.nearestGround(scene, x0, y0),
      [bx, by] = F.nearestGround(scene, x1, y1);
    if (ax !== x0 || ay !== y0) out.push([ax, ay]);
    if (clear(s, ax, ay, bx, by)) {
      out.push([bx, by]);
      return out;
    }
    const W = s.gw,
      si = Math.floor(ay / CELL) * W + Math.floor(ax / CELL),
      ti = Math.floor(by / CELL) * W + Math.floor(bx / CELL),
      tx = ti % W,
      ty = Math.floor(ti / W),
      n = W * s.gh;
    const g = new Float32Array(n).fill(1e9),
      from = new Int32Array(n).fill(-1),
      done = new Uint8Array(n),
      heap = [],
      H = i => Math.hypot((i % W) - tx, (Math.floor(i / W) - ty) / SQUASH);
    const push = (f, i) => {
      heap.push([f, i]);
      let k = heap.length - 1;
      while (k) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = () => {
      const r = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        let k = 0;
        for (;;) {
          let m = k,
            a = 2 * k + 1;
          if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
          if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return r;
    };
    g[si] = 0;
    push(H(si), si);
    let ok = false;
    while (heap.length) {
      const i = pop()[1];
      if (done[i]) continue;
      done[i] = 1;
      if (i === ti) {
        ok = true;
        break;
      }
      const x = i % W,
        y = Math.floor(i / W);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!free(s, x + dx, y + dy) || (dx && dy && (!free(s, x + dx, y) || !free(s, x, y + dy)))) continue;
          const j = i + dx + dy * W,
            c = g[i] + Math.hypot(dx, dy / SQUASH);
          if (c < g[j]) {
            g[j] = c;
            from[j] = i;
            push(c + H(j), j);
          }
        }
    }
    if (!ok) {
      out.push([bx, by]);
      return out;
    }
    const cells = [];
    for (let i = ti; i !== -1; i = from[i]) cells.push([((i % W) + 0.5) * CELL, (Math.floor(i / W) + 0.5) * CELL]);
    cells.reverse();
    cells[0] = [ax, ay];
    cells[cells.length - 1] = [bx, by];
    let k = 0;
    while (k < cells.length - 1) {
      let m = cells.length - 1;
      while (m > k + 1 && !clear(s, cells[k][0], cells[k][1], cells[m][0], cells[m][1])) m--;
      out.push(cells[m]);
      k = m;
    }
    return out;
  };

  F.fhAt = (scene, y) => F.scenes[scene].fh(y);
  /** Distance as a character would feel it, in Filbert-heights. */
  F.paces = (scene, x0, y0, x1, y1) => Math.hypot(x1 - x0, (y1 - y0) / SQUASH) / F.fhAt(scene, (y0 + y1) / 2);

  // ---- the view --------------------------------------------------------------------------------------
  const V = (F.view = {
    scene: 'inside',
    x: 768,
    y: 576,
    w: 1536,
    h: 1152,
    scale: 1,
    left: 0,
    top: 0,
    vx: 0,
    vy: 0,
    seek: false,
    fade: 0,
    cw: 0,
    ch: 0
  });

  F.resizeView = function (cw, ch) {
    V.cw = cw;
    V.ch = ch;
    const s = F.scenes[V.scene];
    if (V.scene === 'inside') {
      V.scale = Math.min(cw / s.w, ch / s.h);
      const cover = Math.max(cw / s.w, ch / s.h);
      V.scale = Math.min(cover, V.scale * 1.07);
      V.x = s.w / 2;
      V.y = s.h / 2 + (ch / V.scale < s.h ? (s.h - ch / V.scale) * 0.1 : 0);
    } else {
      const area = 1180000,
        a = cw / ch;
      let h = Math.sqrt(area / a),
        w = h * a;
      const k = Math.max(1, w / s.w, h / s.h);
      w /= k;
      h /= k;
      V.scale = cw / w;
    }
    V.w = cw / V.scale;
    V.h = ch / V.scale;
    place();
  };

  function place() {
    const s = F.scenes[V.scene];
    V.x = V.w >= s.w ? s.w / 2 : F.clamp(V.x, V.w / 2, s.w - V.w / 2);
    V.y = V.h >= s.h ? s.h / 2 : V.scene === 'inside' ? V.y : F.clamp(V.y, V.h / 2, s.h - V.h / 2);
    V.left = V.x - V.w / 2;
    V.top = V.y - V.h / 2;
  }

  F.toWorld = (px, py) => [V.left + px / V.scale, V.top + py / V.scale];
  F.toScreen = (x, y) => [(x - V.left) * V.scale, (y - V.top) * V.scale];

  F.inView = (scene, x, y, m) =>
    scene === V.scene &&
    x > V.left - (m || 0) &&
    x < V.left + V.w + (m || 0) &&
    y > V.top - (m || 0) &&
    y < V.top + V.h + (m || 0);

  /** Scrolling: nothing moves until the focus gets into the outer quarter of the screen; then the view glides to centre on it. */
  F.scrollTo = function (dt, fx, fy, eager) {
    if (V.scene === 'inside') return;
    const ex = Math.abs(fx - V.x) / V.w,
      ey = Math.abs(fy - V.y) / V.h;
    if (ex > 0.25 || ey > 0.25 || eager) V.seek = true;
    let ax = 0,
      ay = 0;
    if (V.seek) {
      ax = F.clamp((fx - V.x) * 1.5, -760, 760);
      ay = F.clamp((fy - V.y) * 1.5, -620, 620);
      if (Math.abs(fx - V.x) < 14 && Math.abs(fy - V.y) < 14) V.seek = false;
    }
    glide(dt, ax, ay);
  };

  F.scrollBy = function (dt, vx, vy) {
    if (V.scene === 'inside') return;
    V.seek = false;
    glide(dt, vx, vy);
  };

  function glide(dt, ax, ay) {
    const k = 1 - Math.exp(-dt * 4.2);
    V.vx += (ax - V.vx) * k;
    V.vy += (ay - V.vy) * k;
    V.x += V.vx * dt;
    V.y += V.vy * dt;
    place();
  }

  F.centreView = function (x, y) {
    V.x = x;
    V.y = y;
    V.vx = V.vy = 0;
    V.seek = false;
    place();
  };

  F.setScene = function (id, x, y) {
    V.scene = id;
    F.resizeView(V.cw || 1280, V.ch || 720);
    if (id === 'outside') F.centreView(x, y);
    if (F.audio) F.audio.ambience(id);
  };

  // ---- drawing ---------------------------------------------------------------------------------------
  let surround = null;

  function backdrop(ctx, s) {
    // indoors: a soft dark wash of the room's own colours fills any space at the sides
    if (V.w <= s.w + 1 && V.h <= s.h + 1) return;
    const im = F.art.sprites.inside.img;
    if (!im) return;
    if (!surround) {
      surround = document.createElement('canvas');
      surround.width = 24;
      surround.height = 18;
      surround.getContext('2d').drawImage(im, 0, 0, 24, 18);
    }
    ctx.drawImage(surround, V.left, V.top, V.w, V.h);
    ctx.fillStyle = 'rgba(16,9,8,.78)';
    ctx.fillRect(V.left, V.top, V.w, V.h);
  }

  F.drawWorld = function (ctx) {
    const s = F.scenes[V.scene],
      G = F.game;
    ctx.save();
    ctx.scale(V.scale, V.scale);
    ctx.translate(-V.left, -V.top);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (V.scene === 'inside') {
      backdrop(ctx, s);
      ctx.beginPath();
      ctx.rect(0, 0, s.w, s.h);
      ctx.clip();
    }
    const plate = F.art.sprites[s.plate].img;
    if (plate) {
      const x0 = Math.max(0, Math.floor(V.left)),
        y0 = Math.max(0, Math.floor(V.top)),
        x1 = Math.min(s.w, Math.ceil(V.left + V.w)),
        y1 = Math.min(s.h, Math.ceil(V.top + V.h));
      ctx.drawImage(plate, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }
    if (F.paintScenery) F.paintScenery(ctx, V.scene);
    if (F.designer.on) F.designer.drawGround(ctx);
    const items = [];
    for (const n in F.art.sprites) {
      const o = F.art.sprites[n];
      if (o.scene === V.scene && o.img) items.push({ y: o.base, draw: () => ctx.drawImage(o.img, o.at[0], o.at[1]) });
    }
    if (F.furniture) F.furniture(V.scene).forEach(f => items.push(f));
    for (const id in F.things) {
      const t = F.things[id];
      if (t.scene === V.scene && !t.by && !t.hidden && !t.gone)
        items.push({ y: t.y + (t.over || 0), draw: () => F.drawThing(ctx, t) });
    }
    F.cast.forEach(a => {
      if (a.scene === V.scene && a.alpha > 0.01 && !a.riding)
        items.push({ y: a.depth === null ? a.y : a.depth, draw: () => a.draw(ctx) });
    });
    if (F.effects) F.effects.items(V.scene, ctx).forEach(f => items.push(f));
    items.sort((p, q) => p.y - q.y);
    items.forEach(i => {
      ctx.save();
      i.draw(ctx);
      ctx.restore();
    });
    if (F.effects) F.effects.over(ctx, V.scene);
    if (F.player && F.player.drawWorld) F.player.drawWorld(ctx);
    if (F.drawBubbles) F.drawBubbles(ctx);
    if (F.designer.on) F.designer.drawWorld(ctx);
    ctx.restore();
  };
})();
