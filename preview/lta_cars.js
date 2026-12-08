// Original Westhaven car bodies. +Z faces forward; units are meters.
// The unindexed output matches the game's existing 14-float vertex layout.
(function (root) {
  "use strict";

  const PAINT = 12, RUBBER = 13, LAMP = 14;
  const mat = (color, tile = PAINT, gloss = 0.55, emit = 0) => ({ color, tile, gloss, emit });
  const trim = mat([0.105, 0.12, 0.15], PAINT, 0.28);
  const grille = mat([0.035, 0.042, 0.054], PAINT, 0.30);
  const alloy = mat([0.72, 0.77, 0.84], PAINT, 0.52);
  const rubber = mat([0.64, 0.65, 0.68], RUBBER, 0.32);
  const glass = mat([0.095, 0.155, 0.21], PAINT, 0.69);
  const headlight = mat([0.78, 0.89, 1.0], LAMP, 0.85, 0.72);
  const tailLight = mat([0.86, 0.048, 0.082], LAMP, 0.72, 0.50);
  const plate = mat([0.54, 0.60, 0.64], PAINT, 0.38);

  // z, half-width, deck height. Cabin reads from rear landing to windscreen base.
  const bodies = {
    coupe: {
      shell: [[-2.23, .71, .80], [-2.05, .87, .88], [-1.49, .98, .92], [-.87, .94, .89],
        [0, .91, .84], [.65, .94, .83], [1.30, .99, .89], [1.92, .89, .77], [2.24, .70, .62]],
      cabin: [[-1.57, .72, .91, .70, .94], [-.78, .75, .89, .54, 1.25],
        [-.22, .76, .86, .55, 1.28], [.72, .75, .838, .70, .855]],
      arches: [-1.38, 1.35], radius: .345, track: .86, tireHalf: .121, sill: .235,
      spokes: 6, wheelDark: true
    },
    sedan: {
      shell: [[-2.20, .75, .87], [-2.06, .89, .93], [-1.63, .94, 1.00], [-1.08, .96, 1.02],
        [0, .92, 1.00], [.70, .93, 1.01], [1.37, .94, 1.01], [1.95, .89, .91], [2.23, .74, .78]],
      cabin: [[-1.53, .74, 1.00, .72, 1.03], [-.84, .77, 1.01, .59, 1.49],
        [.10, .78, 1.00, .60, 1.51], [.88, .74, 1.015, .69, 1.03]],
      arches: [-1.35, 1.34], radius: .33, track: .82, tireHalf: .112, sill: .22,
      spokes: 8
    },
    suv: {
      shell: [[-2.28, .84, 1.09], [-2.10, .95, 1.18], [-1.55, 1.02, 1.23], [-.85, .99, 1.25],
        [0, .985, 1.26], [.70, .99, 1.24], [1.36, 1.02, 1.22], [2.01, .95, 1.14], [2.28, .86, 1.02]],
      cabin: [[-2.13, .86, 1.17, .84, 1.23], [-1.91, .87, 1.20, .75, 1.78],
        [.23, .85, 1.25, .73, 1.79], [1.05, .81, 1.25, .76, 1.27]],
      arches: [-1.41, 1.38], radius: .38, track: .88, tireHalf: .127, sill: .31,
      spokes: 5
    }
  };

  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => a.map((n, i) => n - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => { const n = Math.hypot(...v); return n > 1e-9 ? v.map((x) => x / n) : [0, 1, 0]; };

  function sample(rows, z) {
    const idx = rows.findIndex(([pos]) => pos >= z);
    if (idx <= 0) return idx === 0 ? rows[0] : rows.at(-1);
    const low = rows[idx - 1], high = rows[idx];
    const t = (z - low[0]) / (high[0] - low[0]);
    return low.map((val, k) => mix(val, high[k], t));
  }

  function meshWriter(a) {
    function tri(p, q, r, m, outward, normals) {
      const face = cross(sub(q, p), sub(r, p));
      if (Math.hypot(...face) < 1e-8) return;
      const flipped = outward && dot(face, outward) < 0;
      const points = flipped ? [p, r, q] : [p, q, r];
      const ns = normals ? (flipped ? [normals[0], normals[2], normals[1]] : normals) : null;
      const n = unit(flipped ? face.map((v) => -v) : face);
      points.forEach((v, i) => {
        a.push(...v, ...(ns ? ns[i] : n), v[0] + v[2] * .4, v[1] + v[2] * .3, ...m.color, m.tile, m.emit, m.gloss);
      });
    }
    function quad(p, q, r, s, m, outward, ns) {
      tri(p, q, r, m, outward, ns && [ns[0], ns[1], ns[2]]);
      tri(p, r, s, m, outward, ns && [ns[0], ns[2], ns[3]]);
    }
    function box(x, y, z, w, h, d, m) {
      const p = (u, v, s) => [x + w * u / 2, y + h * v / 2, z + d * s / 2];
      for (const k of [-1, 1]) {
        quad(p(-1,-1,k),p(1,-1,k),p(1,1,k),p(-1,1,k),m,[0,0,k]);
        quad(p(k,-1,-1),p(k,-1,1),p(k,1,1),p(k,1,-1),m,[k,0,0]);
        quad(p(-1,k,-1),p(1,k,-1),p(1,k,1),p(-1,k,1),m,[0,k,0]);
      }
    }
    return { tri, quad, box };
  }

  function bodySurface(writer, shape, body, detail, kind) {
    const { shell, arches, radius, sill } = shape;
    const zStart = shell[0][0], zEnd = shell.at(-1)[0];
    const edgeZ = arches.flatMap((z) => Array.from({ length: 9 }, (_, i) =>
      z - Math.cos(i * Math.PI / 8) * (radius + .042)));
    const zRows = Array.from(new Set([...shell.map((p) => p[0]), ...edgeZ])).sort((a, b) => a - b);
    const rings = zRows.map((z) => {
      const [, w, top] = sample(shell, z);
      const lift = arches.reduce((height, center) => {
        const a = radius + .043, dz = z - center;
        return Math.abs(dz) < a ? Math.max(height, radius + Math.sqrt(a * a - dz * dz)) : height;
      }, sill);
      const edge = Math.min(top - .105, lift);
      const bottom = (z === zStart || z === zEnd) ? sill + .095 : sill;
      const half = [
        [0, top + .022, z], [w * .59, top + .016, z], [w * .865, top - .025, z],
        [w * .986, top - .087, z], [w, mix(edge, top - .087, .57), z],
        [w * .975, edge, z], [w * .67, bottom, z], [0, bottom, z]
      ];
      return half.concat(half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z]));
    });
    const count = rings[0].length;
    const normals = rings.map((ring, i) => ring.map((_, j) => {
      const zT = sub(rings[Math.min(i + 1, rings.length - 1)][j], rings[Math.max(i - 1, 0)][j]);
      const ringT = sub(ring[(j + 1) % count], ring[(j + count - 1) % count]);
      return unit(cross(zT, ringT));
    }));
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count, side = j === 4 || j === count - 5;
        const lower = j >= 5 && j <= count - 6;
        const door = kind === "police" && side && Math.abs(zRows[i]) < .81 && Math.abs(zRows[i + 1]) < .81;
        writer.quad(rings[i][j], rings[i+1][j], rings[i+1][k], rings[i][k],
          lower ? trim : door ? detail : body, null,
          [normals[i][j], normals[i+1][j], normals[i+1][k], normals[i][k]]);
      }
    }
    for (const [i, end] of [[0, -1], [rings.length - 1, 1]]) {
      const ring = rings[i], center = [0, (ring[0][1] + ring[7][1]) / 2, ring[0][2]];
      ring.forEach((point, j) => writer.tri(center, point, ring[(j + 1) % count], body, [0, 0, end]));
    }
  }

  function cabinSurface(writer, profile, body, brightwork) {
    const rings = profile.map(([z, w, base, crownWidth, height]) => [
      [-w, base, z], [-crownWidth, height - .028, z], [-crownWidth * .86, height, z],
      [0, height + .012, z], [crownWidth * .86, height, z], [crownWidth, height - .028, z], [w, base, z]
    ]);
    for (let i = 0; i < rings.length - 1; i++) {
      const from = rings[i], to = rings[i + 1];
      for (let n = 0; n < from.length - 1; n++) {
        const side = n === 0 || n === 5;
        const roof = i === 1 && !side;
        const normal = side ? [n === 0 ? -1 : 1, .4, 0] : [0, 1, 0];
        writer.quad(from[n], to[n], to[n+1], from[n+1], roof ? body : glass, normal);
        if (side) {
          const col = n === 0 ? 0 : 6, sign = n === 0 ? -1 : 1;
          const edge = [from[col], to[col]].map(([x, y, z]) => [x + sign * .007, y + .006, z]);
          writer.quad(edge[0], edge[1], [edge[1][0], edge[1][1] + .021, edge[1][2]],
            [edge[0][0], edge[0][1] + .021, edge[0][2]], brightwork, normal);
          if (i === 1) {
            const rail = n === 0 ? 1 : 5;
            const lerp = (a, b, t) => a.map((v, k) => mix(v, b[k], t));
            for (const t of [.06, .55, .94]) {
              const outside = ([x, y, z]) => [x + .009 * sign, y, z];
              writer.quad(outside(lerp(from[col], to[col], t - .021)),
                outside(lerp(from[col], to[col], t + .021)),
                outside(lerp(from[rail], to[rail], t + .021)),
                outside(lerp(from[rail], to[rail], t - .021)), trim, normal);
            }
          }
        }
      }
    }
  }

  function wheel(writer, s, centerZ, shape) {
    const { radius: r, track, tireHalf: h, spokes, wheelDark } = shape;
    const tread = [[-h, r*.83], [-h, r*.94], [-h*.66, r], [h*.66, r], [h, r*.94], [h, r*.83]];
    const segments = 20, angle = (i) => i * Math.PI * 2 / segments;
    const point = (x, rad, t) => [s * (track + x), r + rad * Math.cos(t), centerZ + rad * Math.sin(t)];
    for (let j = 0; j < tread.length - 1; j++) {
      for (let i = 0; i < segments; i++) {
        const t = angle(i), q = angle(i + 1), m = (t + q) * .5;
        const [xa, ra] = tread[j], [xb, rb] = tread[j + 1];
        const sideN = j < 2 ? -1 : j > 2 ? 1 : 0;
        const normal = (a) => unit([s * sideN, Math.cos(a), Math.sin(a)]);
        writer.quad(point(xa,ra,t), point(xb,rb,t), point(xb,rb,q), point(xa,ra,q), rubber,
          [s * sideN, Math.cos(m), Math.sin(m)], [normal(t), normal(t), normal(q), normal(q)]);
      }
    }
    const faceX = h + .001, discX = h - .013, metal = wheelDark ? mat([.33, .38, .44], PAINT, .75) : alloy;
    for (let i = 0; i < segments; i++) {
      const t = angle(i), q = angle(i + 1);
      writer.quad(point(faceX,r*.84,t), point(faceX,r*.84,q), point(faceX,r*.70,q), point(faceX,r*.70,t), metal, [s,0,0]);
      writer.tri(point(discX,0,t), point(discX,r*.725,t), point(discX,r*.725,q), trim, [s,0,0]);
      writer.tri(point(faceX+.005,0,t), point(faceX+.005,r*.17,t), point(faceX+.005,r*.17,q), metal, [s,0,0]);
    }
    for (let i = 0; i < spokes; i++) {
      const t = i * Math.PI * 2 / spokes;
      writer.quad(point(faceX,r*.14,t-.19), point(faceX,r*.14,t+.19),
        point(faceX,r*.73,t+.105),point(faceX,r*.73,t-.043), metal, [s,0,0]);
    }
  }

  function fascia(writer, shape, kind) {
    const [front, fw, frontDeck] = shape.shell.at(-1), [rear, rw, rearDeck] = shape.shell[0];
    const sport = kind === "coupe", tall = kind === "suv";
    const y = frontDeck - .083, ry = rearDeck - .13;
    for (const s of [-1, 1]) {
      const lamp = (xx, yy, zz) => [s * xx, yy, zz];
      // Counterbored housings sit on the fascias, not floating over them.
      // Thin in the GT, conventional in the Touring, squared on the LX.
      const fi = fw * (sport ? .52 : .50), fo = fw * .94;
      const ri = rw * .55, ro = rw * .93;
      const fh = tall ? .069 : sport ? .036 : .053;
      const face = (i, o, cy, z, h, m, n) => writer.quad(
        lamp(i, cy - h, z), lamp(o, cy - h * .78, z),
        lamp(o, cy + h * .75, z), lamp(i + .016, cy + h, z), m, [0,0,n]);
      face(fi-.026, fo+.012, y, front+.008, fh*.85, grille, 1);
      face(fi, fo-.012, y, front+.015, fh*.49, headlight, 1);
      face(ri-.017, ro+.005, ry, rear-.008, tall ? .08 : .060, grille, -1);
      face(ri, ro-.014, ry+.012, rear-.015, tall ? .034 : .025, tailLight, -1);
      face(ri+.019, ro-.023, ry-.022, rear-.016, .012, tailLight, -1);
      writer.box(s * .53, shape.sill + .145, rear - .015, .13, .05, .033, alloy);
      const [, mirrorW, base] = sample(shape.cabin, shape.cabin[2][0]);
      const mz = shape.cabin[2][0] + (sport ? .30 : .48);
      writer.box(s * (mirrorW + .092), base + .065, mz, .21, .09, .164, trim);
      const [hz] = shape.cabin[1];
      const doors = sport ? [hz + .24] : [hz - .27, hz + .74];
      for (const z of doors) {
        const [, w, h] = sample(shape.shell, z);
        writer.box(s * (w + .001), h - .157, z, .028, .027, .12, alloy);
      }
    }
    const grilleY = y - (tall ? .126 : sport ? .086 : .122);
    const grilleW = tall ? .86 : sport ? .65 : .65;
    const grilleH = tall ? .22 : sport ? .105 : .15;
    writer.box(0, grilleY, front + .012, grilleW + .052, grilleH + .027, .025, trim);
    writer.box(0, grilleY, front + .024, grilleW, grilleH, .018, grille);
    for (let i = -2; i <= 2; i++) {
      writer.box(0, grilleY + i * grilleH*.17, front + .036, grilleW*.93, .007, .006, trim);
    }
    if (!sport) {
      const bumperY = shape.sill + (tall ? .215 : .160);
      writer.box(0, bumperY, front + .014, fw*1.68, .105, .022, grille);
      writer.box(0, bumperY-.06, front + .016, fw*1.73, .036, .029, trim);
      if (tall) writer.box(0, bumperY-.051, front + .033, .50, .028, .018, alloy);
    }
    writer.box(0, shape.sill + .125, rear - .018, rw*1.26, .077, .037, trim);
    writer.box(0, ry - .12, rear - .018, .28, .105, .033, plate);
  }

  function buildCarVerts(paint, kind = "sedan") {
    const shape = Object.prototype.hasOwnProperty.call(bodies,kind) ? bodies[kind] : bodies.sedan;
    const a = [], w = meshWriter(a), body = mat(paint, PAINT, .85);
    bodySurface(w, shape, body, mat([.76,.81,.86],PAINT,.75), kind);
    cabinSurface(w, shape.cabin, body, kind === "sedan" ? alloy : trim);
    for (const center of shape.arches) for (const side of [-1,1]) wheel(w, side, center, shape);
    fascia(w, shape, kind);
    if (kind === "police") {
      w.box(0, 1.56, -.21, 1.14, .067, .23, trim);
      w.box(-.29, 1.62, -.21, .48, .10, .22, mat([.96,.04,.08],LAMP,.65,.8));
      w.box(.29, 1.62, -.21, .48, .10, .22, mat([.045,.27,1],LAMP,.65,.8));
    }
    return new Float32Array(a);
  }
  root.LTACars = { buildCarVerts };
})(globalThis);
