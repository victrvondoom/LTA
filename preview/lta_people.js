// Original, smooth-shaded human geometry for the Westhaven browser renderer.
(function (root) {
  "use strict";

  const TAU = Math.PI * 2;
  const unit = (x, y, z) => {
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };
  const tint = (c, n) => c.map((v) => Math.min(1, v * n));
  const blend = (a, b, n) => a.map((v, i) => v + (b[i] - v) * n);
  const delta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];

  // Rings are [height, centerX, centerZ, halfWidth, halfDepth] from bottom to top.
  // Ring tangents give smooth normals even where the silhouette bends at shoulders or knees.
  function loft(out, rings, segments, color, opts = {}) {
    const grid = rings.map(([y, x, z, w, d], r) => Array.from({ length: segments }, (_, i) => {
      const theta = i / segments * TAU;
      const s = Math.sin(theta), c = Math.cos(theta);
      return opts.shape ? opts.shape(x + w * s, y, z + d * c, s, c, r) : [x + w * s, y, z + d * c];
    }));
    const row = grid.length - 1;
    const normals = grid.map((vertices, r) => vertices.map((p, i) => {
      if (!rings[r][3] && !rings[r][4]) return [0, r === 0 ? -1 : 1, 0];
      const a = delta(vertices[(i + 1) % segments], vertices[(i + segments - 1) % segments]);
      const b = delta(grid[Math.min(row, r + 1)][i], grid[Math.max(0, r - 1)][i]);
      return unit(...cross(a, b));
    }));
    const colors = grid.map((vertices, r) => vertices.map((p, i) => {
      const c = typeof color === "function" ? color(p, i / segments * TAU, r) : color;
      return c;
    }));
    function vertex(r, i) {
      const j = i % segments;
      out.push(...grid[r][j], ...normals[r][j], i / segments, r / row, ...colors[r][j], 12,
        opts.light ?? 0.06, opts.gloss ?? 0.08);
    }
    for (let r = 0; r < row; r++) {
      for (let i = 0; i < segments; i++) {
        if (rings[r][3] || rings[r][4]) {
          vertex(r, i); vertex(r, i + 1); vertex(r + 1, i + 1);
        }
        if (rings[r + 1][3] || rings[r + 1][4]) {
          vertex(r, i); vertex(r + 1, i + 1); vertex(r + 1, i);
        }
      }
    }
  }

  function oval(out, x, y, z, w, h, d, color, seg = 10, bands = 5, opts = {}) {
    const rings = [];
    for (let i = 0; i <= bands; i++) {
      const angle = ((i / bands) - 0.5) * Math.PI;
      const radius = i === 0 || i === bands ? 0 : Math.cos(angle);
      rings.push([y + h * Math.sin(angle), x, z, w * radius, d * radius]);
    }
    loft(out, rings, seg, color, opts);
  }

  const leather = [0.20, 0.17, 0.15], rubber = [0.14, 0.14, 0.15];
  const clothLining = [0.83, 0.82, 0.77], metal = [0.63, 0.62, 0.58];

  function shoe(out, x, z, formal) {
    const upper = formal ? [0.13, 0.13, 0.15] : leather;
    // Heel behind the ankle, broad toe ahead; a separate shallow sole meets the ground.
    loft(out, [
      [0, x, z + 0.055, 0, 0], [0.007, x, z + 0.055, 0.060, 0.119],
      [0.027, x, z + 0.055, 0.063, 0.119], [0.034, x, z + 0.055, 0.059, 0.116]
    ], 14, rubber, { gloss: 0.03 });
    loft(out, [
      [0.025, x, z + 0.054, 0.060, 0.116], [0.047, x, z + 0.052, 0.059, 0.110],
      [0.067, x, z + 0.040, 0.055, 0.090], [0.091, x, z + 0.010, 0.049, 0.063],
      [0.119, x, z - 0.010, 0.041, 0.045], [0.129, x, z - 0.010, 0, 0]
    ], 14, upper, { gloss: formal ? 0.30 : 0.16 });
    if (!formal) {
      for (const [y, depth] of [[0.076, 0.078], [0.087, 0.059], [0.099, 0.043]]) {
        oval(out, x, y, z + depth, 0.028, 0.004, 0.005, tint(upper, 1.55), 6, 3);
      }
    }
  }

  function head(out, skin, hair, brow, role, variety) {
    const firstHeadVertex = out.length;
    const h = [
      [1.550, 0, 0.040, 0, 0], [1.562, 0, 0.033, 0.046, 0.039],
      [1.582, 0, 0.017, 0.068, 0.061], [1.604, 0, 0.011, 0.081, 0.076],
      [1.628, 0, 0.013, 0.087, 0.077], [1.649, 0, 0.010, 0.089, 0.080],
      [1.670, 0, 0.004, 0.085, 0.081], [1.692, 0, 0.001, 0.091, 0.087],
      [1.716, 0, -0.003, 0.091, 0.086], [1.742, 0, -0.007, 0.085, 0.081],
      [1.764, 0, -0.010, 0.072, 0.071], [1.781, 0, -0.012, 0.045, 0.050],
      [1.791, 0, -0.015, 0, 0]
    ];
    // Sculpted nose bridge, tip, socket recess and cheek volume in the head surface.
    loft(out, h, 24, (p, angle) => {
      const front = Math.max(0, Math.cos(angle));
      const chin = Math.exp(-(((p[1] - 1.588) / 0.024) ** 2));
      const temples = Math.exp(-(((p[1] - 1.675) / 0.032) ** 2)) * (1 - front);
      const stubble = role === "player" ? 0.16 * chin * front : 0.03 * chin;
      return blend(tint(skin, 0.94 + 0.07 * front - 0.09 * temples), brow, stubble);
    }, {
      gloss: 0.16, light: 0.11,
      shape(x, y, z, s, c) {
        if (c <= 0) return [x, y, z];
        const center = Math.exp(-((x / 0.024) ** 2));
        const tip = Math.exp(-(((y - 1.631) / 0.014) ** 2));
        const bridge = Math.exp(-(((y - 1.653) / 0.028) ** 2));
        const sockets = Math.exp(-(((Math.abs(x) - 0.038) / 0.023) ** 2) - ((y - 1.668) / 0.013) ** 2);
        const cheek = Math.exp(-(((Math.abs(x) - 0.064) / 0.023) ** 2) - ((y - 1.640) / 0.018) ** 2);
        return [x, y, z + c * (center * (0.024 * tip + 0.010 * bridge) - 0.011 * sockets + 0.008 * cheek)];
      }
    });
    for (const side of [-1, 1]) {
      oval(out, side * 0.086, 1.639, -0.001, 0.018, 0.030, 0.015, tint(skin, 0.94), 9, 5, { light: 0.08 });
      oval(out, side * 0.092, 1.642, 0.011, 0.010, 0.017, 0.004, tint(skin, 0.74), 7, 4);
      // Small eyes rather than oversized cartoon whites. Socket, sclera and iris layer at real scale.
      oval(out, side * 0.039, 1.668, 0.069, 0.019, 0.008, 0.009, tint(skin, 0.65), 8, 4);
      oval(out, side * 0.039, 1.668, 0.076, 0.015, 0.004, 0.005, [0.77, 0.76, 0.71], 8, 3);
      oval(out, side * 0.037, 1.668, 0.080, 0.005, 0.0048, 0.002, [0.20, 0.25, 0.24], 7, 3);
      oval(out, side * 0.040, 1.682, 0.072, 0.020, 0.0035, 0.0045, brow, 8, 3);
    }
    oval(out, 0, 1.604, 0.088, 0.024, 0.005, 0.004, blend(skin, [0.51, 0.23, 0.20], 0.44), 9, 4);
    oval(out, 0, 1.606, 0.091, 0.021, 0.0018, 0.002, tint(skin, 0.61), 8, 3);

    if (role === "police" || role === "military") {
      const cap = role === "police" ? [0.15, 0.23, 0.36] : [0.31, 0.36, 0.28];
      loft(out, [
        [1.716, 0, -0.010, 0.090, 0.088], [1.728, 0, -0.012, 0.101, 0.096],
        [1.762, 0, -0.014, 0.103, 0.099], [1.792, 0, -0.018, 0.082, 0.080],
        [1.806, 0, -0.023, 0.050, 0.052], [1.814, 0, -0.025, 0, 0]
      ], 20, cap, { gloss: 0.10, shape(x, y, z, s, c, r) {
        return [x, y - (role === "military" && c < 0 && r < 3 ? 0.018 * -c : 0), z];
      } });
      if (role === "police") {
        oval(out, 0, 1.723, 0.085, 0.083, 0.011, 0.057, [0.09, 0.11, 0.14], 14, 4);
      }
      return;
    }

    const swept = role === "player";
    loft(out, [
      [1.708, 0, -0.007, 0.093, 0.090], [1.739, 0, -0.008, 0.095, 0.090],
      [1.766, -0.002, -0.010, 0.082, 0.077], [1.790, -0.004, -0.012, 0.056, 0.058],
      [1.803, -0.006, -0.012, 0.030, 0.037], [1.809, -0.008, -0.013, 0, 0]
    ], 24, (p, theta, r) => tint(hair, (r > 1 ? 1.17 : 0.92) + 0.06 * Math.sin(7 * theta + p[2] * 24)), {
      gloss: 0.21, light: 0.075,
      shape(x, y, z, s, c, r) {
        // The front shows a deliberate side part; the back reaches down toward the nape.
        const hem = r === 0 ? 1 : r === 1 ? 0.54 : r === 2 ? 0.18 : 0;
        const hairline = hem * (c > 0 ? 0.024 * c + (swept ? 0.011 * s * c : 0) : 0.075 * c);
        const grain = swept && r > 0 && r < 5 ? 0.004 * Math.sin(7 * Math.atan2(s, c) + r * 0.55) : 0;
        return [x + grain * s, y + hairline + grain, z + grain * c];
      }
    });

    // Vary the silhouette, not just clothing colors. Width, depth and vertical
    // scaling apply to the entire head so eyes and other features stay fitted.
    const [width, height, depth] = swept ? [0.97, 1.025, 1.02] :
      [[1.10, 0.97, 0.96], [0.94, 1.03, 1.07], [1.04, 1.04, 0.97], [0.92, 1.00, 1.03]][variety];
    for (let i = firstHeadVertex; i < out.length; i += 14) {
      out[i] *= width;
      out[i + 1] = 1.56 + (out[i + 1] - 1.56) * height;
      out[i + 2] *= depth;
      const n = unit(out[i + 3] / width, out[i + 4] / height, out[i + 5] / depth);
      out[i + 3] = n[0]; out[i + 4] = n[1]; out[i + 5] = n[2];
    }
  }

  function buildHumanoidVerts(jacketCol, pantsCol, role = "civ", markPart = () => {}) {
    const out = [];
    const uniform = role === "police" || role === "military";
    const formal = role === "guard";
    const variety = Math.floor((jacketCol[0] * 101 + jacketCol[1] * 173 + jacketCol[2] * 59) % 4);
    const skin = role === "player" ? [0.82, 0.60, 0.48] : [
      [0.67, 0.43, 0.31], [0.81, 0.61, 0.47], [0.54, 0.35, 0.27], [0.76, 0.53, 0.38]
    ][variety];
    const hair = role === "player" ? [0.23, 0.16, 0.12] : [
      [0.14, 0.11, 0.10], [0.32, 0.22, 0.16], [0.15, 0.125, 0.12], [0.36, 0.29, 0.23]
    ][variety];
    const shirt = uniform ? tint(jacketCol, 0.66) : formal ? [0.64, 0.67, 0.70] : clothLining;
    const sleeve = (p, a) => {
      const crease = Math.sin(p[1] * 51 + 2.1 * Math.sin(a)) * Math.exp(-(((p[1] - 1.05) / 0.22) ** 2));
      return tint(jacketCol, 0.97 + 0.065 * Math.cos(a - 0.5) + 0.04 * crease);
    };
    const denim = (p, a) => {
      const kneeFade = Math.exp(-(((p[1] - 0.46) / 0.16) ** 2));
      const seam = Math.abs(Math.sin(a)) ** 20;
      return tint(pantsCol, 0.97 + 0.21 * kneeFade * Math.max(0, Math.cos(a)) - 0.10 * seam);
    };

    for (const s of [-1, 1]) {
      markPart(out.length / 14, s < 0 ? 1 : 2);
      const x = s * 0.100, z = s * 0.009;
      shoe(out, x, z, formal || uniform);
      loft(out, [
        [0.083, x, z, 0.047, 0.045], [0.106, x, z - 0.008, 0.049, 0.048],
        [0.141, x + s * 0.003, z - 0.014, 0.052, 0.056], [0.286, x + s * 0.006, z - 0.025, 0.060, 0.061],
        [0.395, x + s * 0.004, z - 0.014, 0.059, 0.062], [0.463, x, z + 0.001, 0.064, 0.071],
        [0.519, x - s * 0.009, z + 0.002, 0.071, 0.078], [0.635, x - s * 0.018, z - 0.003, 0.087, 0.084],
        [0.784, x - s * 0.021, z - 0.003, 0.094, 0.092], [0.888, x - s * 0.036, z - 0.003, 0.090, 0.087]
      ], 14, denim, { light: 0.10 });
      markPart(out.length / 14, s < 0 ? 3 : 4);
      // Joint contours and sewn sleeves rather than detached rectangular limbs.
      loft(out, [
        [0.75, s * 0.259, 0.022, 0.026, 0.031], [0.77, s * 0.263, 0.013, 0.031, 0.039],
        [0.88, s * 0.275, -0.001, 0.041, 0.044], [0.97, s * 0.273, -0.022, 0.047, 0.052],
        [1.07, s * 0.259, -0.031, 0.049, 0.054], [1.14, s * 0.245, -0.026, 0.051, 0.052],
        [1.24, s * 0.226, -0.015, 0.060, 0.057], [1.34, s * 0.200, -0.007, 0.066, 0.064],
        [1.411, s * 0.176, -0.005, 0.043, 0.052], [1.428, s * 0.162, -0.003, 0, 0]
      ], 12, sleeve, { light: 0.10 });
      loft(out, [
        [0.654, s * 0.251, 0.027, 0, 0], [0.670, s * 0.258, 0.035, 0.019, 0.026],
        [0.706, s * 0.261, 0.029, 0.026, 0.034], [0.744, s * 0.262, 0.023, 0.025, 0.033],
        [0.770, s * 0.261, 0.010, 0.023, 0.025]
      ], 10, skin, { gloss: 0.14, light: 0.10 });
      oval(out, s * 0.241, 0.708, 0.053, 0.010, 0.025, 0.012, tint(skin, 0.96), 8, 4);
    }
    markPart(out.length / 14, 0);
    // Hips bridge the trousers beneath the jacket hem.
    loft(out, [
      [0.743, 0, -0.006, 0.117, 0.066], [0.798, 0, -0.010, 0.166, 0.105],
      [0.869, 0, -0.007, 0.165, 0.104], [0.942, 0, -0.005, 0.154, 0.095]
    ], 16, pantsCol, { light: 0.10 });
    loft(out, [
      [0.852, 0, -0.007, 0.157, 0.103], [0.882, 0, -0.010, 0.165, 0.110],
      [0.970, 0, -0.014, 0.157, 0.098], [1.055, 0, -0.014, 0.150, 0.099],
      [1.151, 0, -0.012, 0.172, 0.113], [1.239, 0, -0.008, 0.194, 0.125],
      [1.332, 0, -0.012, 0.211, 0.106], [1.391, 0, -0.014, 0.213, 0.085],
      [1.423, 0, -0.016, 0.163, 0.073], [1.458, 0, -0.015, 0.078, 0.054],
      [1.461, 0, -0.016, 0, 0]
    ], 22, (p, a) => {
      const [x, y] = p;
      const front = Math.cos(a) > 0;
      const fabric = sleeve(p, a);
      if (!front) return fabric;
      const chestOpening = Math.max(0.012, (y - 1.09) * 0.20);
      if ((role === "player" || formal) && Math.abs(x) < chestOpening && y > 1.125) return shirt;
      if (Math.abs(x) < 0.009 && y > 0.905 && y < 1.25) return tint(jacketCol, 0.62);
      return fabric;
    }, { light: 0.12 });

    if (!uniform) {
      // Fine jacket hardware and collar seams are readable in the close camera.
      for (const [side, y, z] of [[-1, 1.328, 0.091], [1, 1.328, 0.091], [-1, 1.293, 0.102], [1, 1.293, 0.102]]) {
        oval(out, side * 0.071, y, z, 0.030, 0.006, 0.004, tint(jacketCol, 0.66), 8, 3);
      }
      oval(out, 0.006, 1.126, 0.100, 0.006, 0.012, 0.004, metal, 7, 3);
    } else if (role === "police") {
      oval(out, -0.109, 1.300, 0.082, 0.023, 0.027, 0.006, [0.81, 0.69, 0.40], 8, 4, { gloss: 0.36 });
    }
    loft(out, [
      [1.419, 0, -0.015, 0.053, 0.046], [1.456, 0, -0.010, 0.056, 0.052],
      [1.503, 0, -0.006, 0.047, 0.049], [1.566, 0, 0.003, 0.045, 0.049],
      [1.582, 0, 0.004, 0, 0]
    ], 14, (p) => p[1] < 1.466 ? tint(jacketCol, 0.65) : skin, { gloss: 0.12, light: 0.09 });
    head(out, skin, hair, tint(hair, 0.71), role, variety);
    return new Float32Array(out);
  }

  function buildHumanoidRig(jacket, pants, role) {
    const ranges = [];
    const verts = buildHumanoidVerts(jacket, pants, role, (start, part) => ranges.push([start, part]));
    const parts = new Uint8Array(verts.length / 14);
    for (let i = 0; i < ranges.length; i++) {
      const [start, part] = ranges[i];
      parts.fill(part, start, ranges[i + 1]?.[0] ?? parts.length);
    }
    return { verts, parts };
  }

  // These are the rest-pose joint heights used by the vertex shader.
  const hipY = 0.88, kneeY = 0.46, ankleY = 0.10;
  const thigh = hipY - kneeY, shin = kneeY - ankleY, reach = thigh + shin;
  const limit = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function createGait() {
    return { phase: 0, weight: 0, run: 0, pelvis: 0, left: new Float32Array(4), right: new Float32Array(4) };
  }

  function footTarget(phase, run, weight) {
    const stance = mix(0.63, 0.49, run);
    const amplitude = mix(0.28, 0.45, run) * weight;
    if (phase < stance) return { z: amplitude * (1 - 2 * phase / stance), lift: 0 };
    const t = (phase - stance) / (1 - stance);
    const lift = Math.sin(Math.PI * t) ** 2 * mix(0.15, 0.25, run) * weight;
    return { z: amplitude * (2 * smooth(t) - 1), lift };
  }

  function solveLeg(out, foot, pelvis, arm) {
    const down = reach + pelvis - foot.lift;
    const d = limit(Math.hypot(down, foot.z), Math.abs(thigh - shin) + 0.001, reach);
    const knee = Math.acos(limit((d * d - thigh * thigh - shin * shin) / (2 * thigh * shin), -1, 1));
    const hip = -Math.atan2(foot.z, down) - Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee));
    out[0] = hip;
    out[1] = knee;
    out[2] = arm;
    out[3] = -hip - knee;
  }

  function stepGait(state, dt, distance, running = false, grounded = true) {
    if (!(dt > 0)) return state;
    state.speed = distance <= 1 && grounded ? distance / dt : 0;
    const weight = smooth(limit((state.speed - 0.08) / 1.8, 0, 1));
    state.weight = mix(state.weight, weight, 1 - Math.exp(-(weight > 0 ? 19 : 14) * dt));
    state.run = mix(state.run, running ? 1 : 0, 1 - Math.exp(-10 * dt));
    if (weight > 0) {
      // Travel-driven phase: halting against a wall cannot keep a walk cycle running.
      const cycleMeters = mix(1.32, 3.05, smooth(limit((state.speed - 1.65) / 3.75, 0, 1))) + 0.86 * state.run;
      state.phase = (state.phase + distance / cycleMeters) % 1;
    }
    if (state.weight < 0.002) {
      state.weight = state.pelvis = 0;
      state.left.fill(0);
      state.right.fill(0);
      return state;
    }

    const left = footTarget(state.phase, state.run, state.weight);
    const right = footTarget((state.phase + 0.5) % 1, state.run, state.weight);
    // Keep the widest reach attainable by lowering the hips, not stretching the legs.
    const legCeiling = ({ z, lift }) => Math.sqrt(reach ** 2 - z ** 2) + lift - reach;
    state.pelvis = Math.min(-0.018 * state.weight, legCeiling(left), legCeiling(right));
    const arm = Math.cos(state.phase * TAU) * mix(0.31, 0.64, state.run) * state.weight;
    solveLeg(state.left, left, state.pelvis, arm);
    solveLeg(state.right, right, state.pelvis, -arm);
    return state;
  }

  root.LTACharacter = Object.freeze({ buildHumanoidVerts, buildHumanoidRig, createGait, stepGait });
})(typeof window === "undefined" ? globalThis : window);
