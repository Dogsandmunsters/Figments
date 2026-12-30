// The stand-in props, modelled in three.js. Each entry in P has make(), which builds the model, and a few
// numbers for the camera: h and px are the size of the picture, el and az the angle it is seen from.
// Run render.js to turn them into pictures.
import * as THREE from 'three';
import { RoundedBoxGeometry as RB } from 'three/addons/geometries/RoundedBoxGeometry.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  { PI, sin, cos, abs, min, max, sqrt } = Math;
let seed = 1;
const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  rr = (a, b) => a + (b - a) * rnd();
const hex = c => new THREE.Color(c);
// ---------- painted textures: everything gets visible brushwork so it sits with the 1990s models ----------
function canvas(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
}
function tex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
const shade = (c, k) => {
  const q = hex(c);
  const h = {};
  q.getHSL(h);
  q.setHSL(h.h, h.s, max(0, min(1, h.l * k)));
  return '#' + q.getHexString();
};
function brushed(base, { n = 900, v = 0.13, len = 26, wd = 3, dir = 0, dots, stripes, after } = {}) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.strokeStyle = shade(base, 1 + rr(-v, v));
      g.globalAlpha = 0.5;
      g.lineWidth = rr(1, wd);
      const x = rnd() * w,
        y = rnd() * h,
        a = dir + rr(-0.25, 0.25);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cos(a) * len, y + sin(a) * len);
      g.stroke();
    }
    g.globalAlpha = 1;
    if (stripes)
      for (let i = 0; i < stripes.n; i++) {
        g.fillStyle = stripes.c;
        g.fillRect((i * w) / stripes.n, 0, (w / stripes.n) * (stripes.k || 0.3), h);
      }
    if (dots)
      for (let i = 0; i < dots.n; i++) {
        g.fillStyle = dots.c;
        g.globalAlpha = rr(0.7, 1);
        g.beginPath();
        g.ellipse(rnd() * w, rnd() * h, rr(0.7, 1.2) * dots.r, rr(0.7, 1.2) * dots.r * (dots.k || 1), rnd() * 3, 0, 7);
        g.fill();
      }
    g.globalAlpha = 1;
    after && after(g, w, h);
  });
}
function wood(base, ring = 0.2) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = shade(base, 1 + rr(-ring * 1.6, ring));
      g.globalAlpha = 0.55;
      g.lineWidth = rr(1, 5);
      const y = rnd() * h;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + sin(x * 0.012 + y) * 7 + rr(-2, 2));
      g.stroke();
    }
  });
}
const M = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.55, metalness: 0 }, o));
const mt = (c, o = {}, t = {}) => M(Object.assign({ map: tex(brushed(c, t), t.rx || 1, t.ry || 1) }, o));
const mesh = (g, m, p, r, s) => {
  const q = new THREE.Mesh(g, m);
  if (p) q.position.set(...p);
  if (r) q.rotation.set(...r);
  if (s) q.scale.set(...(Array.isArray(s) ? s : [s, s, s]));
  return q;
};
const G = (...c) => {
  const g = new THREE.Group();
  c.forEach(x => x && g.add(x));
  return g;
};
const lathe = (pts, m, n = 64) =>
  mesh(
    new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])),
      n
    ),
    m
  );
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
function tube(pts, r0, r1, m, seg = 48, rad = 16, r = null) {
  const c = curve(pts),
    g = new THREE.TubeGeometry(c, seg, 1, rad),
    pos = g.attributes.position,
    q = V(0, 0, 0),
    k = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, k);
    const R = r ? r(i / seg) : r0 + ((r1 - r0) * i) / seg;
    for (let j = 0; j <= rad; j++) {
      const n = i * (rad + 1) + j;
      q.fromBufferAttribute(pos, n).sub(k).multiplyScalar(R).add(k);
      pos.setXYZ(n, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return mesh(g, m);
}
const noise = (() => {
  const p = [];
  for (let i = 0; i < 512; i++) p.push((((i * 7919 + 13) * 104729) % 1000003) / 1000003);
  const h = (x, y, z) => p[(x * 73 + y * 151 + z * 283) & 511],
    s = t => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z),
      a = s(x - X),
      b = s(y - Y),
      c = s(z - Z),
      l = (u, v, t) => u + (v - u) * t;
    return l(
      l(l(h(X, Y, Z), h(X + 1, Y, Z), a), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), a), b),
      l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), a), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), a), b),
      c
    );
  };
})();
function displace(g, f) {
  const p = g.attributes.position,
    v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    f(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const GOLD = () => M({ color: 0xf0b91e, metalness: 0.55, roughness: 0.32, emissive: 0x5a3c00, emissiveIntensity: 0.55 });
// ---------- the props ----------
const P = {};
P.teapot = {
  h: 1.9,
  el: 17,
  make() {
    const y = mt('#f6d732', { roughness: 0.22 }, { v: 0.07, n: 500 }),
      d = mt('#e2b91d', { roughness: 0.3 }, { v: 0.08 });
    const b = lathe(
      [
        [0, 0],
        [0.42, 0],
        [0.5, 0.04],
        [0.78, 0.3],
        [0.86, 0.62],
        [0.78, 0.92],
        [0.55, 1.12],
        [0.4, 1.17],
        [0, 1.17]
      ],
      y
    );
    const lid = lathe(
      [
        [0.44, 1.14],
        [0.42, 1.2],
        [0.3, 1.3],
        [0.12, 1.36],
        [0.1, 1.42],
        [0.15, 1.48],
        [0.13, 1.56],
        [0, 1.6]
      ],
      d
    );
    return G(
      b,
      lid,
      tube(
        [
          [0.72, 0.42, 0],
          [1.02, 0.5, 0],
          [1.16, 0.82, 0],
          [1.38, 1.12, 0]
        ],
        0.2,
        0.085,
        y
      ),
      tube(
        [
          [-0.7, 0.95, 0],
          [-1.05, 1.08, 0],
          [-1.28, 0.8, 0],
          [-1.12, 0.42, 0],
          [-0.78, 0.32, 0]
        ],
        0.085,
        0.085,
        y
      )
    );
  },
  pts: { grip: [-1.2, 0.75, 0], spout: [1.42, 1.16, 0], base: [0, 0, 0] }
};
const cup = liquid => () => {
  const w = M({
      color: 0xffffff,
      roughness: 0.25,
      map: tex(
        canvas(512, 512, (g, w, h) => {
          g.fillStyle = '#fbfaf4';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#3e6fc4';
          for (let i = 0; i < 8; i++) {
            g.beginPath();
            g.arc(32 + i * 64, 300, 13, 0, 7);
            g.fill();
          }
          g.fillRect(0, 452, w, 14);
        })
      )
    }),
    s = M({ color: 0xf7f4ea, roughness: 0.3, side: 2 }),
    r = M({ color: 0x3e6fc4, roughness: 0.3 });
  const g = G(
    lathe(
      [
        [0, 0.02],
        [0.3, 0.02],
        [0.62, 0.07],
        [0.98, 0.17],
        [1, 0.2],
        [0.96, 0.21],
        [0.6, 0.12],
        [0, 0.08]
      ],
      s
    ),
    mesh(new THREE.TorusGeometry(0.97, 0.03, 8, 64), r, [0, 0.2, 0], [PI / 2, 0, 0]),
    lathe(
      [
        [0, 0.12],
        [0.26, 0.12],
        [0.28, 0.17],
        [0.46, 0.38],
        [0.6, 0.72],
        [0.63, 0.92],
        [0.6, 0.92],
        [0.56, 0.72],
        [0.42, 0.4],
        [0, 0.3]
      ],
      w
    ),
    mesh(new THREE.TorusGeometry(0.2, 0.055, 12, 32), w, [-0.72, 0.62, 0], [0, 0, 0], [1, 1.15, 1])
  );
  if (liquid)
    g.add(mesh(new THREE.CircleGeometry(0.565, 48), M({ color: liquid, roughness: 0.12 }), [0, 0.79, 0], [-PI / 2, 0, 0]));
  return g;
};
P.teacup = { h: 1.35, el: 30, make: cup(null), pts: { grip: [-0.85, 0.62, 0], rim: [0.6, 0.92, 0], base: [0, 0, 0] } };
P.teacup_full = { ...P.teacup, make: cup(0x9a4a12) };
P.teacup_tap = { ...P.teacup, make: cup(0xa9d6e6) };
P.wateringcan = {
  h: 2,
  el: 17,
  make() {
    const b = mt('#4d86c6', { roughness: 0.35, metalness: 0.1 }, { v: 0.09 }),
      y = mt('#e8b83a', { roughness: 0.35 }, { v: 0.1 });
    const body = lathe(
      [
        [0, 0],
        [0.68, 0],
        [0.7, 0.05],
        [0.62, 1.02],
        [0.64, 1.08],
        [0.6, 1.08],
        [0.56, 1.0],
        [0, 0.9]
      ],
      b
    );
    return G(
      body,
      mesh(new THREE.TorusGeometry(0.69, 0.035, 8, 64), y, [0, 0.08, 0], [PI / 2, 0, 0]),
      mesh(new THREE.TorusGeometry(0.63, 0.035, 8, 64), y, [0, 1.07, 0], [PI / 2, 0, 0]),
      tube(
        [
          [0.55, 0.22, 0],
          [0.95, 0.5, 0],
          [1.25, 0.95, 0],
          [1.5, 1.32, 0]
        ],
        0.15,
        0.075,
        b
      ),
      mesh(new THREE.ConeGeometry(0.24, 0.3, 32, 1, false), y, [1.59, 1.45, 0], [0, 0, PI - 0.62]),
      tube(
        [
          [-0.52, 0.95, 0],
          [-0.75, 1.42, 0],
          [-0.1, 1.72, 0],
          [0.45, 1.5, 0],
          [0.52, 1.02, 0]
        ],
        0.06,
        0.06,
        b
      ),
      tube(
        [
          [-0.62, 0.85, 0],
          [-1.05, 0.95, 0],
          [-1.12, 0.55, 0],
          [-0.66, 0.28, 0]
        ],
        0.06,
        0.06,
        b
      )
    );
  },
  pts: { grip: [-0.15, 1.72, 0], spout: [1.7, 1.52, 0], base: [0, 0, 0] }
};
P.paintcan = {
  h: 1.9,
  el: 26,
  az: PI / 2,
  make() {
    const t = M({
        roughness: 0.3,
        metalness: 0.35,
        color: 0xffffff,
        map: tex(
          canvas(1024, 512, (g, w, h) => {
            g.fillStyle = '#c9ced6';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#fdf7e6';
            g.fillRect(0, 110, w, 330);
            const c = ['#e23b2e', '#f39a1f', '#f7dc2e', '#46a83c', '#2f6fd0', '#8a45b8'];
            c.forEach((k, i) => {
              g.fillStyle = k;
              g.beginPath();
              g.ellipse(w * 0.75 - 150 + i * 60, 275, 40, 86, 0.25, 0, 7);
              g.fill();
            });
            g.fillStyle = '#2456d8';
            for (let i = 0; i < 24; i++) {
              const x = (i * w) / 24 + rr(-9, 9),
                L = rr(24, i % 3 ? 80 : 170);
              g.beginPath();
              g.roundRect(x, -20, rr(22, 40), L + 20, 16);
              g.fill();
            }
          })
        )
      }),
      p = M({ color: 0x2456d8, roughness: 0.15 });
    return G(
      lathe(
        [
          [0, 0],
          [0.66, 0],
          [0.7, 0.04],
          [0.7, 1.28],
          [0.74, 1.34],
          [0.7, 1.38],
          [0.62, 1.34],
          [0.62, 1.2],
          [0, 1.2]
        ],
        t
      ),
      mesh(new THREE.CircleGeometry(0.62, 48), p, [0, 1.26, 0], [-PI / 2, 0, 0]),
      tube(
        [
          [-0.72, 1.15, 0],
          [-0.95, 1.0, 0.42],
          [0, 0.62, 0.95],
          [0.95, 1.0, 0.42],
          [0.72, 1.15, 0]
        ],
        0.022,
        0.022,
        M({ color: 0xb8bec8, metalness: 0.6, roughness: 0.3 })
      )
    );
  },
  pts: { grip: [0, 1.36, 0], base: [0, 0, 0] }
};
P.paintbrush = {
  h: 2,
  el: 0,
  center: [0, -0.1, 0],
  make() {
    return G(
      mesh(new RB(0.17, 1.05, 0.1, 4, 0.05), mt('#c98a3c', {}, { dir: PI / 2 }), [0, -0.55, 0]),
      mesh(new RB(0.32, 0.34, 0.15, 3, 0.03), M({ color: 0xc9ced6, metalness: 0.6, roughness: 0.3 }), [0, 0.12, 0]),
      mesh(new RB(0.34, 0.55, 0.13, 4, 0.05), mt('#4a3423', { roughness: 0.9 }, { dir: PI / 2, v: 0.4, n: 1600 }), [0, 0.52, 0]),
      mesh(new RB(0.36, 0.26, 0.16, 4, 0.07), M({ color: 0xffffff, roughness: 0.2 }), [0, 0.75, 0])
    );
  },
  pts: { grip: [0, -0.7, 0], tip: [0, 0.86, 0] }
};
P.football = {
  h: 2.3,
  el: 15,
  make() {
    const ico = [],
      f = (1 + sqrt(5)) / 2;
    for (const a of [-1, 1]) for (const b of [-f, f]) ico.push(V(0, a, b), V(a, b, 0), V(b, 0, a));
    ico.forEach(v => v.normalize());
    const hx = [];
    for (let i = 0; i < 12; i++)
      for (let j = i + 1; j < 12; j++)
        for (let k = j + 1; k < 12; k++)
          if (ico[i].distanceTo(ico[j]) < 1.1 && ico[j].distanceTo(ico[k]) < 1.1 && ico[i].distanceTo(ico[k]) < 1.1)
            hx.push(ico[i].clone().add(ico[j]).add(ico[k]).normalize());
    const q = new THREE.Euler(0.45, 0.5, 0.2),
      c = canvas(1536, 768, (g, w, h) => {
        const im = g.createImageData(w, h),
          v = V(0, 0, 0);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const th = (y / h) * PI,
              ph = (x / w) * 2 * PI;
            v.set(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
            let a = -1,
              b = -1,
              pent = 0;
            for (const p of ico) {
              const d = v.dot(p) - 0.0365;
              if (d > a) {
                b = a;
                a = d;
                pent = 1;
              } else if (d > b) b = d;
            }
            for (const p of hx) {
              const d = v.dot(p);
              if (d > a) {
                b = a;
                a = d;
                pent = 0;
              } else if (d > b) b = d;
            }
            const s = min(1, (a - b) / 0.022),
              n = (noise(v.x * 9 + 20, v.y * 9 + 20, v.z * 9 + 20) - 0.5) * 18,
              i = (y * w + x) * 4;
            let r = pent ? 38 : 246,
              gg = pent ? 36 : 243,
              bb = pent ? 46 : 234;
            if (!pent) {
              r *= 0.45 + 0.55 * s;
              gg *= 0.45 + 0.55 * s;
              bb *= 0.48 + 0.52 * s;
            }
            im.data[i] = r + n;
            im.data[i + 1] = gg + n;
            im.data[i + 2] = bb + n;
            im.data[i + 3] = 255;
          }
        g.putImageData(im, 0, 0);
      });
    return mesh(new THREE.SphereGeometry(1, 64, 48), M({ map: tex(c), roughness: 0.42 }), [0, 1, 0], [0.45, 0.5, 0.2]);
  },
  pts: { base: [0, 0, 0], grip: [0, 1, 0] }
};
P.ball = {
  h: 2.3,
  el: 15,
  make() {
    return mesh(new THREE.SphereGeometry(1, 64, 48), mt('#0f73d6', { roughness: 0.3 }, { v: 0.05 }), [0, 1, 0]);
  },
  pts: { base: [0, 0, 0], grip: [0, 1, 0] }
};
P.dustpan = {
  h: 1.7,
  el: 28,
  make() {
    const r = mt('#d8402f', { roughness: 0.35, side: 2 }, { v: 0.08 }),
      s = new THREE.Shape();
    s.moveTo(-0.62, 0);
    s.lineTo(0.62, 0);
    s.lineTo(0.5, 0.95);
    s.quadraticCurveTo(0, 1.1, -0.5, 0.95);
    const g = G(
      mesh(
        new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }),
        r,
        [0, 0.05, 0.45],
        [-PI / 2 + 0.06, 0, 0]
      ),
      mesh(new RB(1.06, 0.34, 0.07, 3, 0.03), r, [0, 0.2, -0.56], [0.15, 0, 0]),
      mesh(new RB(0.07, 0.26, 1.0, 3, 0.03), r, [-0.6, 0.16, -0.02], [0.0, -0.1, -0.12]),
      mesh(new RB(0.07, 0.26, 1.0, 3, 0.03), r, [0.6, 0.16, -0.02], [0, 0.1, 0.12]),
      tube(
        [
          [0, 0.24, -0.56],
          [0, 0.36, -0.85],
          [0, 0.5, -1.35]
        ],
        0.09,
        0.11,
        r
      )
    );
    g.rotation.y = PI / 2 - 0.3;
    return g;
  },
  pts: { grip: [-1.3, 0.5, -0.4], base: [0, 0, 0], mouth: [0.55, 0.08, 0.17] }
};
P.handbrush = {
  h: 1.6,
  el: 14,
  make() {
    const w = mt('#c98a3c', { roughness: 0.4 }, { v: 0.12 }),
      g = G(
        mesh(new RB(1.15, 0.18, 0.36, 5, 0.09), w, [0.35, 0.42, 0]),
        tube(
          [
            [-0.2, 0.46, 0],
            [-0.6, 0.55, 0],
            [-1.12, 0.58, 0]
          ],
          0.085,
          0.11,
          w
        )
      );
    const b = M({ color: 0x3a2a1c, roughness: 0.95 }),
      b2 = M({ color: 0x57402a, roughness: 0.95 });
    for (let i = 0; i < 420; i++) {
      const x = rr(-0.18, 0.88),
        z = rr(-0.15, 0.15),
        l = rr(0.36, 0.46);
      g.add(
        mesh(
          new THREE.CylinderGeometry(0.012, 0.018, l, 5),
          rnd() < 0.5 ? b : b2,
          [x + (x - 0.35) * 0.12, 0.34 - l / 2, z * 1.25],
          [rr(-0.12, 0.12) - z * 0.5, 0, (x - 0.35) * 0.28 + rr(-0.07, 0.07)]
        )
      );
    }
    return g;
  },
  pts: { grip: [-0.8, 0.57, 0], base: [0.35, -0.06, 0] }
};
function present(paper, ribbon, o = {}) {
  const g = G(mesh(new RB(1.5, 1.12, 1.25, 6, o.r || 0.05), paper, [0, 0.56, 0]));
  const R = ribbon;
  g.add(mesh(new RB(0.24, 1.15, 1.28, 3, 0.03), R, [0, 0.565, 0]), mesh(new RB(1.53, 1.15, 0.24, 3, 0.03), R, [0, 0.565, 0]));
  const loop = (a, k = 1) => {
    const p = [
        [0, 0, 0],
        [0.22 * k, 0.32 * k, 0.05],
        [0.62 * k, 0.42 * k, 0],
        [0.66 * k, 0.14 * k, -0.05],
        [0.2 * k, 0.02, 0],
        [0, 0, 0]
      ].map(q => {
        const v = V(...q).applyAxisAngle(V(0, 1, 0), a);
        return [v.x, v.y + 1.16, v.z];
      }),
      c = curve(p),
      s = new THREE.Shape();
    s.moveTo(-0.02, -0.13);
    s.lineTo(0.02, -0.13);
    s.lineTo(0.02, 0.13);
    s.lineTo(-0.02, 0.13);
    return mesh(new THREE.ExtrudeGeometry(s, { steps: 40, extrudePath: c, bevelEnabled: false }), R);
  };
  if (o.bow !== 0) for (const a of o.loops || [0.5, PI - 0.5, PI / 2 + 0.9, -PI / 2 + 0.2]) g.add(loop(a, o.k || 1));
  g.add(mesh(new THREE.SphereGeometry(0.13, 20, 14), R, [0, 1.2, 0]));
  return g;
}
const giftPaper = () =>
  canvas(512, 512, (g, w, h) => {
    g.drawImage(brushed('#c79a5e', { v: 0.14, n: 1300, len: 16 }), 0, 0);
    g.fillStyle = '#fff3cf';
    for (let i = 0; i < 42; i++) {
      const x = (i % 7) * 78 + (((i / 7) | 0) % 2) * 39 + 6,
        y = ((i / 7) | 0) * 86 + 26,
        R = i % 3 ? 9 : 15;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * PI) / 5 - PI / 2,
          q = k % 2 ? R * 0.45 : R;
        g.lineTo(x + cos(a) * q, y + sin(a) * q);
      }
      g.fill();
    }
  });
P.gift = {
  h: 1.95,
  el: 22,
  az: 0.45,
  make() {
    const pp = M({ map: tex(giftPaper()), roughness: 0.8 }),
      r = mt('#c23b2b', { roughness: 0.6, side: 2 }, { v: 0.1 });
    const g = present(pp, r, { k: 0.72, loops: [0.6, PI - 0.3] });
    g.children[0].geometry = displace(new RB(1.5, 1.12, 1.25, 14, 0.12), v => {
      const n = noise(v.x * 3 + 9, v.y * 3 + 9, v.z * 3 + 9) - 0.5;
      v.multiplyScalar(1 + n * 0.13);
    });
    g.rotation.z = 0.03;
    return g;
  },
  pts: { base: [0, 0, 0], grip: [0, 0.6, 0] }
};
P.gift2 = {
  h: 2.1,
  el: 22,
  az: 0.45,
  make() {
    const c = canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#6a2bb0';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 34; i++) {
        const x = (i % 6) * 90 + (((i / 6) | 0) % 2) * 45 + 10,
          y = ((i / 6) | 0) * 88 + 30,
          R = i % 2 ? 20 : 11;
        g.fillStyle = i % 2 ? '#ffd84a' : '#ff8ad0';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k * PI) / 5 - PI / 2,
            q = k % 2 ? R * 0.45 : R;
          g.lineTo(x + cos(a) * q, y + sin(a) * q);
        }
        g.fill();
      }
    });
    return present(
      M({ map: tex(c), roughness: 0.25, metalness: 0.1 }),
      M({ color: 0xf5c02a, metalness: 0.35, roughness: 0.28, side: 2, emissive: 0x4a3000, emissiveIntensity: 0.5 }),
      { k: 1.05, loops: [0.4, PI - 0.4, PI / 2 + 0.7, -PI / 2 + 0.5, PI / 4 + 0.9, PI + 0.6] }
    );
  },
  pts: { base: [0, 0, 0], grip: [0, 0.6, 0] }
};
function crumple(print, s = 1) {
  return displace(new THREE.IcosahedronGeometry(s, 4), v => {
    const n = noise(v.x * 1.7 + 7, v.y * 1.7 + 3, v.z * 1.7 + 5),
      m = noise(v.x * 3.4 + 17, v.y * 3.4 + 3, v.z * 3.4 + 5),
      k = noise(v.x * 8 + 1, v.y * 8 + 2, v.z * 8 + 3);
    v.multiplyScalar(0.62 + 0.5 * n + 0.62 * abs(m - 0.5) + 0.16 * k);
    v.y = max(v.y * 0.8, -0.6);
  });
}
P.wrapping = {
  h: 1.6,
  el: 25,
  make() {
    const c = canvas(512, 512, (g, w, h) => {
      g.drawImage(giftPaper(), 0, 0);
      g.fillStyle = '#c23b2b';
      g.fillRect(215, 0, 34, h);
      g.fillRect(0, 150, w, 26);
    });
    return mesh(crumple(), M({ map: tex(c, 1.5, 1.3), flatShading: true, roughness: 0.7 }), [0, 0.6, 0]);
  },
  pts: { base: [0, 0, 0], grip: [0, 0.6, 0] }
};
P.wrapping2 = {
  h: 1.6,
  el: 25,
  make() {
    const c = canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#6a2bb0';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = i % 2 ? '#ffd84a' : '#ff8ad0';
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, rr(7, 16), 0, 7);
        g.fill();
      }
      g.fillStyle = '#f5c02a';
      g.fillRect(230, 0, 40, h);
    });
    return mesh(crumple(), M({ map: tex(c), flatShading: true, roughness: 0.35 }), [0, 0.6, 0]);
  },
  pts: { base: [0, 0, 0], grip: [0, 0.6, 0] }
};
const paperTex = (T1 = 'THE DAILY NUT', T2 = 'RUG ASLEEP AGAIN') =>
  canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#f3efe2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#26241f';
    g.font = 'bold 118px Georgia,serif';
    g.textAlign = 'center';
    g.fillText(T1, w / 2, 130);
    g.fillRect(40, 160, w - 80, 6);
    g.fillRect(40, 174, w - 80, 2);
    g.font = 'bold 62px Georgia,serif';
    g.fillText(T2, w / 2, 250);
    g.fillStyle = '#8b877b';
    g.fillRect(60, 290, 420, 300);
    g.fillStyle = '#5c594f';
    g.beginPath();
    g.ellipse(270, 470, 150, 70, 0, 0, 7);
    g.fill();
    g.fillStyle = '#77736a';
    for (let c = 0; c < 3; c++)
      for (let y = c == 0 ? 620 : 300; y < 990; y += 20) {
        if (c == 1 && y < 600) continue;
        g.fillRect(60 + c * 310, y, rr(210, 280), 7);
      }
    for (let y = 300; y < 600; y += 20) g.fillRect(510, y, rr(380, 450), 7);
  });
P.newspaper = {
  h: 1.35,
  el: 33,
  az: 0.5,
  make() {
    const p = M({ map: tex(paperTex()), roughness: 0.85 }),
      e = M({ color: 0xe6e0cf, roughness: 0.9 });
    const g = G();
    const b = new RB(1.5, 0.13, 1.05, 3, 0.05);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.05), [e, e, p, e, e, e]);
    m.position.y = 0.08;
    g.add(m);
    const f = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 16), e, [0, 0.08, 0.52], [0, 0, PI / 2]);
    g.add(f);
    return g;
  },
  pts: { base: [0, 0, 0], grip: [0, 0.1, 0] }
};
P.newspaper_crumpled = {
  h: 1.6,
  el: 25,
  make() {
    return mesh(crumple(), M({ map: tex(paperTex(), 1.6, 1.6), flatShading: true, roughness: 0.85 }), [0, 0.6, 0]);
  },
  pts: { base: [0, 0, 0], grip: [0, 0.6, 0] }
};
P.wheelbarrow = {
  h: 2.3,
  el: 20,
  az: -0.28,
  make(o) {
    const w = M({ map: tex(wood('#a8713a'), 1, 1), roughness: 0.65 }),
      d = M({ map: tex(wood('#7d4f27')), roughness: 0.7 }),
      gr = mt('#3f8b4a', { roughness: 0.45 }, { v: 0.1 }),
      ir = M({ color: 0x4a4a52, metalness: 0.5, roughness: 0.4 });
    const g = G(),
      front = o && o.front;
    const side = z => {
      const s = new THREE.Shape();
      s.moveTo(-1.05, 0.0);
      s.lineTo(0.85, 0.0);
      s.lineTo(1.15, 0.72);
      s.lineTo(-1.2, 0.62);
      return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), gr, [
        0,
        0.62,
        z
      ]);
    };
    g.add(side(0.52));
    if (!front) {
      g.add(
        side(-0.6),
        mesh(new THREE.BoxGeometry(1.95, 0.07, 1.15), w, [-0.1, 0.64, 0]),
        mesh(new THREE.BoxGeometry(0.07, 0.74, 1.12), gr, [1.0, 0.98, 0], [0, 0, -0.38]),
        mesh(new THREE.BoxGeometry(0.07, 0.6, 1.12), gr, [-1.12, 0.93, 0], [0, 0, 0.18])
      );
    }
    for (const z of front ? [0.42] : [-0.42, 0.42])
      g.add(
        tube(
          [
            [-2.2, 0.86, z * 1.12],
            [-1.2, 0.62, z],
            [0.6, 0.52, z * 0.8],
            [1.62, 0.42, z * 0.3]
          ],
          0.065,
          0.055,
          w
        ),
        mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.66, 10), d, [-0.95, 0.31, z], [0, 0, 0.12])
      );
    g.add(
      mesh(new THREE.TorusGeometry(0.38, 0.075, 14, 40), ir, [1.62, 0.44, 0]),
      mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 16), w, [1.62, 0.44, 0], [PI / 2, 0, 0])
    );
    for (let i = 0; i < 6; i++)
      g.add(
        mesh(
          new THREE.BoxGeometry(0.045, 0.36, 0.045),
          w,
          [1.62 + sin((i * PI) / 3) * 0.2, 0.44 + cos((i * PI) / 3) * 0.2, 0],
          [0, 0, (-i * PI) / 3]
        )
      );
    return g;
  },
  pts: { base: [0, 0, 0], grip: [-2.15, 0.86, 0.45], seat: [-0.1, 0.72, 0] }
};
P.wheelbarrow_front = { ...P.wheelbarrow, frame: 'wheelbarrow', make: () => P.wheelbarrow.make({ front: 1 }) };
function soot(n, w) {
  return () => {
    const g = G(),
      a = [0x1d1a21, 0x2a272f, 0x3a3640, 0x131116].map(c => M({ color: c, roughness: 0.95, flatShading: true }));
    const h = w * 0.55;
    g.add(
      mesh(
        displace(new THREE.SphereGeometry(0.93, 40, 24), v => {
          const k = noise(v.x * 3 + 5, v.y * 3 + 5, v.z * 3 + 5);
          v.multiplyScalar(0.82 + 0.3 * k);
          if (v.y < 0) {
            v.y = 0;
            v.x *= 0.97;
            v.z *= 0.97;
          }
        }),
        a[0],
        [0, 0, 0],
        null,
        [w, h, w * 0.62]
      )
    );
    for (let i = 0; i < n; i++) {
      const r = rnd() < 0.8 ? Math.pow(rnd(), 0.55) : rr(1, 1.22),
        t = rnd() * 2 * PI,
        y = sqrt(max(0, 1 - r * r)) * h * rr(0.86, 1.02);
      g.add(
        mesh(
          new THREE.IcosahedronGeometry(rr(0.03, 0.11), 0),
          a[i & 3],
          [cos(t) * r * w * 1.08, max(0.02, y), sin(t) * r * w * 0.68],
          [rnd() * 3, rnd() * 3, 0]
        )
      );
    }
    return g;
  };
}
P.soot = { h: 2.2, el: 20, center: [0, 0.3, 0], make: soot(620, 1.35), pts: { base: [0, 0, 0] } };
P.soot_small = { h: 1.6, el: 22, center: [0, 0.2, 0], make: soot(260, 0.7), pts: { base: [0, 0, 0] } };
function acc(part) {
  return () => {
    const y = mt('#e6cf2c', { roughness: 0.3 }, { v: 0.08 }),
      r = mt('#d4241f', { roughness: 0.35 }, { v: 0.07 }),
      o = mt('#8d8418', { roughness: 0.4 }, { v: 0.1 }),
      b = mt('#e2c65a', { roughness: 0.7, flatShading: true }, { v: 0.12 });
    const g = G(),
      cyl = (R, h, m, x) => mesh(new THREE.CylinderGeometry(R, R, h, 8), m, [x, 0.75, 0], [PI / 8, 0, PI / 2]);
    if (part == 'bellows') {
      for (let i = 0; i < 9; i++) {
        g.add(
          mesh(
            new THREE.CylinderGeometry(i % 2 ? 0.66 : 0.57, i % 2 ? 0.57 : 0.66, 0.12, 8),
            b,
            [-0.48 + i * 0.12, 0.75, 0],
            [PI / 8, 0, PI / 2]
          )
        );
      }
    } else {
      const s = part == 'left' ? -1 : 1;
      g.add(cyl(0.75, 0.08, o, 0), cyl(0.72, 0.3, r, s * 0.19), cyl(0.76, 0.08, o, s * 0.38), cyl(0.74, 0.12, y, s * 0.47));
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          g.add(
            mesh(new THREE.SphereGeometry(0.085, 16, 12), M({ color: 0xfff6cf, roughness: 0.25 }), [
              s * 0.55,
              0.95 - i * 0.22,
              0.12 - j * 0.26
            ])
          );
    }
    return g;
  };
}
P.accordion_l = { h: 1.85, el: 16, az: 0.35, make: acc('left'), pts: { join: [0, 0.75, 0], grip: [-0.5, 0.75, 0.2] } };
P.accordion_r = { h: 1.85, el: 16, az: 0.35, make: acc('right'), pts: { join: [0, 0.75, 0], grip: [0.5, 0.75, 0.2] } };
P.accordion_b = { h: 1.85, el: 16, az: 0.35, make: acc('bellows'), pts: { a: [-0.54, 0.75, 0], b: [0.54, 0.75, 0] } };
P.accordion = {
  h: 1.85,
  el: 16,
  az: 0.35,
  make() {
    const a = acc('left')(),
      b = acc('bellows')(),
      c = acc('right')();
    a.position.x = -0.42;
    b.scale.x = 0.72;
    c.position.x = 0.42;
    return G(a, b, c);
  },
  pts: { base: [0, 0, 0], grip: [0.9, 0.75, 0.2] }
};
function daisy(c, mid, R = 0.2, n = 11) {
  const g = G(),
    m = M({ color: c, roughness: 0.6, side: 2 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI;
    g.add(
      mesh(
        new THREE.SphereGeometry(1, 10, 8),
        m,
        [cos(a) * R * 0.62, sin(a) * R * 0.62, rr(-0.01, 0.02)],
        [0, 0, a],
        [R * 0.5, R * 0.2, R * 0.09]
      )
    );
  }
  g.add(mesh(new THREE.SphereGeometry(R * 0.3, 16, 12), M({ color: mid, roughness: 0.7 }), [0, 0, 0.02], null, [1, 1, 0.6]));
  return g;
}
function rose(c, R = 0.2) {
  const g = G(),
    m = M({ color: c, roughness: 0.6 }),
    d = M({ color: hex(c).multiplyScalar(0.75), roughness: 0.6 });
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6 - k; i++) {
      const a = (i / (6 - k)) * 2 * PI + k * 0.5,
        q = R * (0.62 - k * 0.22);
      g.add(
        mesh(
          new THREE.SphereGeometry(1, 12, 10),
          k % 2 ? d : m,
          [cos(a) * q, sin(a) * q, k * R * 0.28],
          [0, 0, a],
          [R * 0.36, R * 0.42, R * 0.3]
        )
      );
    }
  g.add(mesh(new THREE.SphereGeometry(R * 0.25, 12, 10), d, [0, 0, R * 0.65]));
  return g;
}
P.flowers = {
  h: 2.7,
  el: 8,
  make() {
    seed = 77;
    const g = G(),
      st = mt('#4b8f35', { roughness: 0.7 }, { v: 0.15 }),
      lf = mt('#5da53e', { roughness: 0.7, side: 2 }, { v: 0.2 });
    const F = [
      [0, 2.05, 0.3, 0],
      [-0.42, 1.9, 0.2, 1],
      [0.42, 1.92, 0.22, 2],
      [-0.22, 1.62, 0.42, 3],
      [0.24, 1.6, 0.44, 4],
      [-0.66, 1.55, 0.1, 5],
      [0.68, 1.56, 0.08, 1],
      [0, 1.32, 0.5, 2],
      [-0.45, 1.3, 0.36, 4],
      [0.46, 1.28, 0.38, 0]
    ];
    const mk = [
      () => rose('#e8478e', 0.27),
      () => daisy('#ffffff', '#f2b61c', 0.31),
      () => daisy('#f7d02c', '#8a4a12', 0.29),
      () => rose('#f49ac1', 0.25),
      () => daisy('#7d8bf0', '#f6e27a', 0.27),
      () => rose('#ffffff', 0.23)
    ];
    F.forEach(([x, y, z, k]) => {
      g.add(
        tube(
          [
            [x * 0.12, 0.1, z * 0.1],
            [x * 0.3, 0.75, z * 0.2],
            [x, y, z - 0.06]
          ],
          0.03,
          0.022,
          st,
          20,
          8
        )
      );
      const f = mk[k]();
      f.position.set(x, y, z);
      f.rotation.set(-0.15 + rr(-0.2, 0.2), x * 0.6, rnd() * 3);
      g.add(f);
    });
    for (let i = 0; i < 11; i++) {
      const a = rr(-1.1, 1.1);
      g.add(
        mesh(
          new THREE.SphereGeometry(1, 12, 8),
          lf,
          [sin(a) * 0.42, 1.0 + rr(-0.25, 0.35), rr(-0.1, 0.3)],
          [0, rr(-0.5, 0.5), -a * 0.9],
          [0.1, 0.34, 0.03]
        )
      );
    }
    g.add(mesh(new THREE.TorusGeometry(0.13, 0.05, 10, 24), M({ color: 0xe8478e }), [0, 0.55, 0.03], [PI / 2, 0, 0]));
    return g;
  },
  pts: { grip: [0, 0.45, 0], base: [0, 0.05, 0] }
};
P.flower = {
  h: 1.9,
  el: 8,
  make() {
    seed = 5;
    return G(
      tube(
        [
          [0, 0, 0],
          [0.05, 0.6, 0],
          [0, 1.25, 0]
        ],
        0.035,
        0.028,
        mt('#4b8f35'),
        20,
        8
      ),
      (() => {
        const f = daisy('#ffffff', '#f2b61c', 0.42, 13);
        f.position.set(0, 1.3, 0.05);
        f.rotation.x = -0.2;
        return f;
      })(),
      mesh(new THREE.SphereGeometry(1, 12, 8), mt('#5da53e'), [0.18, 0.5, 0], [0, 0, -0.9], [0.08, 0.26, 0.03])
    );
  },
  pts: { base: [0, 0, 0] }
};
P.cakeslice = {
  h: 1.25,
  el: 28,
  az: 0.55,
  make() {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.25, -0.42);
    s.quadraticCurveTo(1.42, 0, 1.25, 0.42);
    const sp = mt('#e9bd6d', { roughness: 0.9 }, { v: 0.18, n: 2200, len: 7 }),
      ic = mt('#f2f1ee', { roughness: 0.45 }, { v: 0.08 }),
      jm = M({ color: 0xb0142e, roughness: 0.3 }),
      cr = M({ color: 0xfff7e6, roughness: 0.5 });
    const L = (m, y, h, k = 1) =>
      mesh(
        new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }),
        m,
        [-0.65, y, 0],
        [-PI / 2, 0, 0],
        [k, k, 1]
      );
    return G(
      lathe(
        [
          [0, 0.0],
          [0.7, 0.0],
          [1.05, 0.08],
          [1.06, 0.11],
          [0.7, 0.05],
          [0, 0.05]
        ],
        M({ color: 0xffffff, roughness: 0.25, side: 2 })
      ),
      L(sp, 0.09, 0.24),
      L(jm, 0.33, 0.05, 1.005),
      L(cr, 0.38, 0.05, 1.005),
      L(sp, 0.43, 0.22),
      L(ic, 0.65, 0.1, 1.01),
      mesh(new THREE.SphereGeometry(0.12, 16, 12), M({ color: 0xd8172b, roughness: 0.2 }), [0.3, 0.83, 0])
    );
  },
  pts: { base: [0, 0, 0], grip: [0, 0.35, 0], plate: [0, 0.05, 0] }
};
P.candle = {
  h: 1.9,
  el: 8,
  make() {
    return G(
      mesh(
        new THREE.CylinderGeometry(0.11, 0.12, 1.15, 24),
        M({
          map: tex(
            canvas(256, 256, (g, w, h) => {
              g.fillStyle = '#fdf6ea';
              g.fillRect(0, 0, w, h);
              g.fillStyle = '#e23b5a';
              for (let i = -4; i < 8; i++) {
                g.beginPath();
                g.moveTo(0, i * 64);
                g.lineTo(w, i * 64 + 128);
                g.lineTo(w, i * 64 + 156);
                g.lineTo(0, i * 64 + 28);
                g.fill();
              }
            })
          ),
          roughness: 0.4
        }),
        [0, 0.6, 0]
      ),
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), M({ color: 0x222222 }), [0, 1.24, 0])
    );
  },
  pts: { base: [0, 0.02, 0], grip: [0, 0.4, 0], wick: [0, 1.33, 0] }
};
// ---------- the Magic Bird: golden, long tail; 8 wing positions ----------
function bird(k) {
  return () => {
    seed = 9;
    const g = G(),
      a = GOLD(),
      b = M({ color: 0xffd75a, metalness: 0.4, roughness: 0.35, emissive: 0x7a5200, emissiveIntensity: 0.6 }),
      o = M({ color: 0xe8891c, metalness: 0.3, roughness: 0.4, emissive: 0x5a2800, emissiveIntensity: 0.6 });
    g.add(
      mesh(new THREE.SphereGeometry(1, 40, 30), a, [0, 0, 0], [0, 0, 0.25], [0.62, 0.4, 0.38]),
      tube(
        [
          [0.4, 0.16, 0],
          [0.62, 0.36, 0],
          [0.74, 0.52, 0]
        ],
        0.2,
        0.17,
        a
      ),
      mesh(new THREE.SphereGeometry(0.235, 30, 24), a, [0.8, 0.6, 0]),
      mesh(new THREE.ConeGeometry(0.075, 0.3, 16), o, [1.1, 0.57, 0], [0, 0, -PI / 2 - 0.12])
    );
    for (const z of [-1, 1])
      g.add(
        mesh(new THREE.SphereGeometry(0.05, 14, 12), M({ color: 0x140a00, roughness: 0.05 }), [0.92, 0.66, z * 0.17]),
        mesh(new THREE.SphereGeometry(0.016, 8, 8), M({ color: 0xffffff, emissive: 0xffffff }), [0.95, 0.685, z * 0.2])
      );
    for (let i = 0; i < 4; i++)
      g.add(
        tube(
          [
            [0.74, 0.76, 0],
            [0.66 - i * 0.05, 0.95, (i - 1.5) * 0.05],
            [0.52 - i * 0.1, 1.12 - i * 0.05, (i - 1.5) * 0.1]
          ],
          0.026,
          0.008,
          o,
          16,
          8
        ),
        mesh(new THREE.SphereGeometry(0.045, 10, 8), b, [0.52 - i * 0.1, 1.12 - i * 0.05, (i - 1.5) * 0.1])
      );
    for (let i = 0; i < 5; i++) {
      const s = i - 2,
        L = 1.75 - abs(s) * 0.22;
      g.add(
        tube(
          [
            [-0.5, -0.1, s * 0.05],
            [-1.0, -0.18 - sin(k * 0.785) * 0.05, s * 0.14],
            [-1.0 - L * 0.6, -0.02 + sin(k * 0.785 + 1) * 0.09, s * 0.27],
            [-0.9 - L, 0.12 + abs(s) * -0.1 + sin(k * 0.785 + 2) * 0.14, s * 0.36]
          ],
          1,
          1,
          i % 2 ? a : b,
          30,
          10,
          t => 0.03 + 0.095 * sin(min(1, t * 1.12) * PI) * (t > 0.55 ? 1.25 : 0.8)
        )
      );
    }
    const flap = cos((k / 8) * 2 * PI),
      A = flap * 1.02 + 0.12;
    for (const z of [-1, 1]) {
      const w = G();
      for (let i = 0; i < 8; i++) {
        const t = i / 7,
          L = 1.55 - t * 0.72,
          an = 0.42 - t * 1.3;
        const f = mesh(
          new THREE.SphereGeometry(1, 16, 12),
          i % 2 ? a : b,
          [sin(-an) * -0.0 + 0.12 - t * 0.42 - sin(-an + 0.2) * L * 0.12, 0.0, 0],
          null,
          null
        );
        const fg = G(mesh(new THREE.SphereGeometry(1, 16, 12), i % 2 ? a : b, [0, 0, L * 0.52], null, [0.125, 0.025, L * 0.52]));
        fg.rotation.y = an - 0.1;
        fg.position.set(0.26 - t * 0.52, -0.012 * i, 0);
        w.add(fg);
      }
      w.add(mesh(new THREE.SphereGeometry(1, 16, 12), a, [0, 0.03, 0.3], null, [0.34, 0.06, 0.42]));
      w.scale.z = z;
      w.rotation.x = -A * z;
      w.position.set(0.02, 0.2, z * 0.2);
      g.add(w);
    }
    g.rotation.y = -0.42;
    return g;
  };
}
for (let i = 0; i < 8; i++)
  P['bird' + i] = {
    h: 4.4,
    w: 4.6,
    el: 14,
    frame: 'bird',
    fixed: 1,
    center: [-0.25, 0.15, 0],
    make: bird(i),
    pts: { base: [0, -0.4, 0], body: [0, 0, 0] }
  };
// the tables in Filbert's lounge, matched to Screenshot 2
function plankwood(n, base, dark, lite) {
  return canvas(1024, 1024, (g, w, h) => {
    const ph = h / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = base[i % base.length];
      g.fillRect(0, i * ph, w, ph + 1);
      for (let k = 0; k < 26; k++) {
        g.globalAlpha = rr(0.1, 0.34);
        g.strokeStyle = rnd() < 0.5 ? dark : lite;
        g.lineWidth = rr(1.5, 5);
        const y = i * ph + rnd() * ph;
        g.beginPath();
        g.moveTo(-20, y);
        for (let x = 0; x <= w + 40; x += 60) g.lineTo(x, y + sin(x * 0.006 + i) * 5 + rr(-2, 2));
        g.stroke();
      }
      g.globalAlpha = 0.85;
      g.fillStyle = dark;
      g.fillRect(0, i * ph - 3, w, 7);
      g.globalAlpha = 1;
    }
  });
}
P.roundtable = {
  h: 1.5,
  px: 1.75,
  el: 31,
  center: [0, 0.32, 0],
  make() {
    seed = 21;
    const cv = plankwood(11, ['#8a4526', '#7a3a20', '#965030', '#6d331c'], '#2c110a', '#b5673c');
    const t = tex(cv);
    t.rotation = -0.42;
    t.center.set(0.5, 0.5);
    const top = M({ map: t, roughness: 0.42 }),
      leg = M({ map: tex(plankwood(3, ['#7a3a20', '#6d331c'], '#3a180d', '#94502f'), 1, 1), roughness: 0.45 });
    const g = G(),
      c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 96), [leg, top, leg]);
    c.position.y = 0.86;
    g.add(
      c,
      mesh(new THREE.TorusGeometry(1, 0.035, 12, 96), leg, [0, 0.86, 0], [PI / 2, 0, 0]),
      mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.12, 48), leg, [0, 0.77, 0])
    );
    for (const a of [0.62, 2.5, 3.8, 5.6]) {
      const l = lathe(
        [
          [0, 0],
          [0.045, 0],
          [0.06, 0.04],
          [0.045, 0.09],
          [0.06, 0.15],
          [0.04, 0.19],
          [0.055, 0.3],
          [0.065, 0.42],
          [0.05, 0.5],
          [0.07, 0.55],
          [0.05, 0.6],
          [0.07, 0.66],
          [0.07, 0.8],
          [0, 0.8]
        ],
        leg,
        24
      );
      l.position.set(cos(a) * 0.72, 0, sin(a) * 0.72);
      g.add(l);
    }
    return g;
  },
  pts: { base: [0, 0, 0], top: [0, 0.89, 0] }
};
// the bow of the rowing boat on the title screen, seen from inside
P.boat = {
  h: 2.75,
  px: 2.6,
  el: 38,
  wide: 1,
  center: [0, -0.1, 0.25],
  make() {
    seed = 5;
    const N = 60,
      K = 26,
      g = G();
    const half = t => 1.42 * Math.pow(sin((min(1, (1 - t) * 1.02) * PI) / 2), 0.62),
      top = t => 0.1 + 0.42 * t * t * t,
      keel = t => -0.62 + 0.55 * Math.pow(t, 3.2),
      Z = t => 1.75 - 3.0 * t;
    const pt = (t, u, s, e = 0) => {
      const w = half(t) + e,
        yt = top(t),
        yk = keel(t);
      return V(
        s * w * Math.pow(max(0, cos((u * PI) / 2)), 0.62),
        yt + (yk - yt) * Math.pow(sin((u * PI) / 2), 1.15) - (e > 0 ? 0.1 * sin((u * PI) / 2) : 0),
        Z(t)
      );
    };
    const surf = (s, e, m, flip) => {
      const b = new THREE.BufferGeometry(),
        p = [],
        uv = [],
        ix = [];
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= K; j++) {
          const q = pt(i / N, j / K, s, e);
          p.push(q.x, q.y, q.z);
          uv.push((i / N) * 2.2, 1 - j / K);
        }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < K; j++) {
          const a = i * (K + 1) + j,
            c = a + K + 1;
          ix.push(a, c, a + 1, c, c + 1, a + 1);
        }
      b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      b.setIndex(ix);
      b.computeVertexNormals();
      return new THREE.Mesh(b, m);
    };
    const inner = M({
        map: tex(plankwood(6, ['#a5653a', '#97592f', '#b07044'], '#4a2510', '#cf8f58')),
        roughness: 0.55,
        side: 2
      }),
      outer = M({ map: tex(plankwood(6, ['#3f7a4a', '#3a7044', '#458552'], '#1f3d25', '#64a36c')), roughness: 0.45, side: 2 }),
      rail = M({ map: tex(plankwood(2, ['#8a4c26', '#7a4220'], '#3a1c0c', '#c07a45'), 4, 1), roughness: 0.4 });
    for (const s of [-1, 1]) {
      g.add(surf(s, 0, inner), surf(s, 0.05, outer));
      const c = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          q = pt(t, 0, s, i < 24 ? 0.03 : 0);
        c.push([q.x, q.y + 0.03, q.z]);
      }
      g.add(tube(c, 0.075, 0.06, rail, 90, 14));
    }
    for (const t of [0.16, 0.36, 0.55, 0.72])
      for (const s of [-1, 1]) {
        const c = [];
        for (let j = 0; j <= 12; j++) {
          const q = pt(t, j / 12, s, -0.03);
          c.push([q.x, q.y, q.z]);
        }
        g.add(tube(c, 0.035, 0.045, rail, 30, 10));
      }
    const seat = M({ map: tex(plankwood(3, ['#a8612f', '#965229', '#b56c38'], '#4a2410', '#d08a4e')), roughness: 0.45 });
    g.add(mesh(new RB(half(0.34) * 1.86, 0.07, 0.46, 3, 0.025), seat, [0, -0.1, Z(0.34)]));
    const deck = new THREE.Shape();
    const L = [];
    for (let i = 0; i <= 20; i++) {
      const t = 0.74 + (0.255 * i) / 20;
      L.push([half(t) * 0.98, Z(t)]);
    }
    deck.moveTo(-L[0][0], -L[0][1]);
    L.forEach(q => deck.lineTo(-q[0], -q[1]));
    L.slice()
      .reverse()
      .forEach(q => deck.lineTo(q[0], -q[1]));
    const dg = new THREE.ExtrudeGeometry(deck, { depth: 0.05, bevelEnabled: false }),
      dm = mesh(dg, seat, [0, top(0.74) + 0.0, 0], [-PI / 2, 0, 0]);
    {
      const pos = dg.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = -pos.getY(i),
          t = (1.75 - z) / 3;
        pos.setZ(i, pos.getZ(i) + top(min(1, t)) - top(0.74) - 0.02);
      }
      dg.computeVertexNormals();
      const u = dg.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.9 + 0.5, u.getY(i) * 0.9);
    }
    g.add(dm);
    g.add(
      tube(
        [
          [0, keel(0.9), Z(0.985)],
          [0, 0.34, Z(1.0) - 0.02],
          [0, 0.72, Z(1.0) - 0.07]
        ],
        0.07,
        0.055,
        rail,
        20,
        12
      ),
      mesh(new THREE.SphereGeometry(0.085, 20, 14), GOLD(), [0, 0.77, Z(1) - 0.075])
    );
    g.add(mesh(new THREE.TorusGeometry(0.085, 0.02, 10, 30), GOLD(), [0, top(0.86) + 0.06, Z(0.86)], [PI / 2 - 0.3, 0, 0]));
    const rope = M({ map: tex(brushed('#d9c08a', { v: 0.25, n: 1600, len: 14 }), 12, 1), roughness: 0.9 });
    for (let i = 0; i < 3; i++)
      g.add(
        mesh(
          new THREE.TorusGeometry(0.2 - 0.012 * i, 0.034, 10, 40),
          rope,
          [0.03 * i - 0.36, -0.03 + 0.052 * i, Z(0.36) + 0.02],
          [PI / 2 + 0.05 * (i - 1), 0, 0]
        )
      );
    g.add(
      tube(
        [
          [-0.3, 0.09, Z(0.36) - 0.16],
          [-0.12, 0.05, Z(0.5)],
          [0.1, 0.18, Z(0.66)],
          [0.02, top(0.86) + 0.07, Z(0.86) + 0.06]
        ],
        0.028,
        0.028,
        rope,
        40,
        10
      )
    );
    return g;
  },
  pts: { tip: [0, 0.8, -1.32] }
};
P.stool = {
  h: 1.5,
  px: 1.75,
  el: 27,
  center: [0, 0.42, 0],
  make() {
    seed = 9;
    const t = tex(plankwood(5, ['#a8612f', '#965229', '#b56c38'], '#4a2410', '#d08a4e'));
    t.rotation = 0.5;
    t.center.set(0.5, 0.5);
    const top = M({ map: t, roughness: 0.45 }),
      leg = M({ map: tex(plankwood(3, ['#8a4c26', '#7a4220'], '#3a1c0c', '#b06a38'), 1, 1), roughness: 0.5 });
    const g = G(),
      c = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.09, 64), [leg, top, leg]);
    c.position.y = 0.9;
    g.add(c, mesh(new THREE.TorusGeometry(0.43, 0.03, 12, 64), leg, [0, 0.9, 0], [PI / 2, 0, 0]));
    for (const a of [0.5, 2.6, 4.7]) {
      const l = lathe(
        [
          [0, 0],
          [0.045, 0],
          [0.055, 0.06],
          [0.04, 0.14],
          [0.05, 0.3],
          [0.062, 0.45],
          [0.05, 0.6],
          [0.045, 0.86],
          [0, 0.86]
        ],
        leg,
        20
      );
      l.position.set(cos(a) * 0.4, 0, sin(a) * 0.4);
      l.rotation.set(-sin(a) * 0.17, 0, cos(a) * 0.17);
      g.add(l);
      const r = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10), leg, [cos(a + 1.05) * 0.17, 0.34, sin(a + 1.05) * 0.17]);
      r.rotation.set(PI / 2, 0, PI / 2 - a - 1.05 + PI / 2);
      g.add(r);
    }
    return g;
  },
  pts: { base: [0, 0, 0], top: [0, 0.945, 0] }
};
P.sidetable = {
  h: 1.5,
  px: 1.75,
  el: 31,
  center: [0, 0.42, 0],
  make() {
    seed = 33;
    const t = tex(plankwood(7, ['#5a2716', '#4d2012', '#64301b'], '#1e0a05', '#7c4226'));
    t.rotation = 0.0;
    t.center.set(0.5, 0.5);
    const top = M({ map: t, roughness: 0.42 }),
      leg = M({ map: tex(plankwood(2, ['#5a2716', '#4d2012'], '#2a1008', '#74391f'), 1, 1), roughness: 0.5 });
    const g = G();
    g.add(
      mesh(new THREE.BoxGeometry(1.0, 0.07, 1.0), top, [0, 0.93, 0]),
      mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), leg, [0, 0.83, 0])
    );
    for (const [x, z] of [
      [-0.38, -0.38],
      [0.38, -0.38],
      [-0.38, 0.38],
      [0.38, 0.38]
    ]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.04, 0.86, 4, 1), leg);
      l.rotation.y = PI / 4;
      l.position.set(x, 0.43, z);
      g.add(l);
    }
    g.rotation.y = 0.62;
    return g;
  },
  pts: { base: [0, 0, 0], top: [0, 0.965, 0] }
};
// the Gold Key, after Filkey.bmp
function goldkey() {
  const g = G(),
    m = GOLD(),
    R = 0.085;
  const rod = (a, b, r) => {
    const A = V(...a),
      B = V(...b),
      d = B.clone().sub(A),
      c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 20), m);
    c.position.copy(A).add(B).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return c;
  };
  g.add(rod([-0.55, 0, 0], [1.45, 0, 0], R), mesh(new THREE.SphereGeometry(R * 1.05, 16, 12), m, [1.45, 0, 0]));
  for (const x of [-0.12, 0.02]) g.add(mesh(new THREE.TorusGeometry(R * 1.15, R * 0.42, 12, 28), m, [x, 0, 0], [0, PI / 2, 0]));
  const loop = (cx, cy, rx, ry, rot) => {
    const pts = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 2 * PI,
        x = cos(a) * rx,
        y = sin(a) * ry;
      pts.push(V(cx + x * cos(rot) - y * sin(rot), cy + x * sin(rot) + y * cos(rot), 0));
    }
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.052, 12, true), m);
  };
  g.add(loop(-0.9, 0, 0.36, 0.17, 0), loop(-0.62, 0.27, 0.33, 0.19, 2.15), loop(-0.62, -0.27, 0.33, 0.19, -2.15));
  const t = new THREE.Shape();
  [
    [0.86, 0],
    [0.86, -0.46],
    [1.0, -0.46],
    [1.0, -0.26],
    [1.08, -0.26],
    [1.08, -0.4],
    [1.2, -0.4],
    [1.2, -0.24],
    [1.28, -0.24],
    [1.28, -0.46],
    [1.42, -0.46],
    [1.42, 0]
  ].forEach((q, i) => (i ? t.lineTo(...q) : t.moveTo(...q)));
  const eg = new THREE.ExtrudeGeometry(t, {
    depth: 0.09,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2
  });
  g.add(mesh(eg, m, [0, 0, -0.045]));
  return g;
}
P.goldkey = {
  h: 1.5,
  px: 1.75,
  el: 44,
  center: [0.2, 0.1, 0],
  make() {
    const g = goldkey();
    g.rotation.x = -PI / 2;
    g.position.y = 0.09;
    const o = G(g);
    o.rotation.y = 0.42;
    return o;
  },
  pts: { base: [0.2, 0, 0], grip: [0.2, 0.1, 0] }
};
P.goldkey_held = {
  h: 1.5,
  px: 1.75,
  el: 6,
  center: [0.2, 0, 0],
  make() {
    const g = goldkey();
    return g;
  },
  pts: { grip: [0.35, 0, 0], base: [0.35, 0, 0] }
};
// the newspaper held open for reading
P.newspaper_open = {
  h: 1.5,
  px: 1.75,
  el: 8,
  center: [0, 0.6, 0],
  make() {
    seed = 77;
    const g = G();
    for (const s of [-1, 1]) {
      const m = M({ map: tex(s < 0 ? paperTex('POND NEWS', 'BIG FISH SEEN AGAIN') : paperTex()), roughness: 0.85, side: 2 });
      const pg = new THREE.PlaneGeometry(1.02, 1.3, 14, 14),
        p = pg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          u = (x * s + 0.51) / 1.02;
        p.setZ(i, -0.1 * sin(u * PI) * 0.9 + 0.03 * sin(y * 4 + s) * u + 0.05 * u * u);
      }
      pg.computeVertexNormals();
      const q = mesh(pg, m, [s * 0.5, 0.65, 0]);
      const h = G(q);
      h.rotation.y = s * 0.42;
      g.add(h);
    }
    g.rotation.x = -0.1;
    return g;
  },
  pts: { base: [0, 0, 0], grip: [-0.9, 0.4, 0], grip2: [0.9, 0.4, 0] }
};
window.PROPS = P;
// ---------- studio ----------
const SS = 3,
  PX = 110; // supersampling, output pixels per unit
window.renderProp = (n, scale = 1) => {
  seed = 1234;
  const p = P[n],
    px = PX * (p.px || 1) * scale,
    H = Math.round((p.fixed ? p.h : p.h * 1.9) * px),
    W = Math.round((p.fixed ? p.w : p.h * 2.9) * px);
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W * 2, H * 2);
  r.setClearColor(0, 0);
  const s = new THREE.Scene(),
    o = p.make();
  if (p.az) o.rotation.y += p.az;
  s.add(o);
  s.add(new THREE.HemisphereLight(0xfff8ea, 0x8a7a66, 1.55));
  const k = new THREE.DirectionalLight(0xfff4de, 2.7);
  k.position.set(-3, 5, 5);
  s.add(k);
  const f = new THREE.DirectionalLight(0xdfe8ff, 0.7);
  f.position.set(5, 1.5, 2);
  s.add(f);
  const e = new THREE.DirectionalLight(0xffffff, 0.8);
  e.position.set(2, 4, -5);
  s.add(e);
  const c = new THREE.PerspectiveCamera(16, W / H, 0.1, 200),
    el = ((p.el || 0) * PI) / 180,
    D = (p.fixed ? p.h : p.h * 1.9) / 2 / Math.tan((8 * PI) / 180),
    t = p.center ? V(...p.center) : V(p.cx || 0, p.fixed ? 0 : p.h * 0.44, 0);
  c.position.set(0, sin(el) * D, cos(el) * D).add(t);
  c.lookAt(t);
  r.render(s, c);
  const cv = canvas(W, H, g => {
    g.imageSmoothingQuality = 'high';
    g.drawImage(r.domElement, 0, 0, W, H);
  });
  s.updateMatrixWorld(true);
  const pts = {};
  for (const q in p.pts || {}) {
    const v = V(...p.pts[q])
      .applyAxisAngle(V(0, 1, 0), p.az || 0)
      .project(c);
    pts[q] = [+((W * (v.x + 1)) / 2).toFixed(1), +((H * (1 - v.y)) / 2).toFixed(1)];
  }
  r.dispose();
  r.forceContextLoss();
  return JSON.stringify({ w: W, h: H, px, pts, png: cv.toDataURL() });
};
window.READY = 1;
