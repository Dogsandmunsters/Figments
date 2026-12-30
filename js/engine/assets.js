/* Loads every picture named in js/data/art.js. */
'use strict';
(function () {
  const F = FIG;

  F.loadArt = function (progress) {
    const jobs = [];
    const add = o =>
      jobs.push(
        new Promise(done => {
          const im = new Image();
          im.onload = () => {
            o.img = im;
            done(true);
          };
          im.onerror = () => {
            F.missing = (F.missing || []).concat(o.src);
            done(false);
          };
          im.src = o.src;
        })
      );
    Object.values(F.art.sprites).forEach(add);
    Object.values(F.art.puppets).forEach(p => Object.values(p.layers).forEach(add));
    let n = 0;
    jobs.forEach(j => j.then(() => progress && progress(++n / jobs.length)));
    return Promise.all(jobs);
  };

  /** Draw a sprite with one of its anchor points at (x,y). scale = world pixels per picture pixel. */
  F.drawSprite = function (ctx, name, x, y, scale, o) {
    const s = F.art.sprites[name];
    if (!s || !s.img) return;
    o = o || {};
    const p = o.pt || (s.pts && s.pts[o.at || 'base']) || [s.w / 2, s.h];
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(scale * (o.flip ? -1 : 1) * (o.sx || 1), scale * (o.sy || 1));
    ctx.drawImage(s.img, -p[0], -p[1]);
    ctx.restore();
  };

  /** The front door is stored in greys and tinted here, so it can be painted any colour. */
  const tints = {};

  F.tinted = function (name, colour) {
    const key = name + colour;
    if (tints[key]) return tints[key];
    const s = F.art.sprites[name];
    if (!s || !s.img) return null;
    const c = document.createElement('canvas');
    c.width = s.w;
    c.height = s.h;
    const g = c.getContext('2d');
    g.drawImage(s.img, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = colour;
    g.fillRect(0, 0, s.w, s.h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(s.img, 0, 0);
    return (tints[key] = c);
  };
})();
