// LTA 1 — 1600x1600 Waterfront Metropolis, Bridges, Harbor Bay, Skyscrapers, Bank, Shops & Military Airbase
(function (global) {
  "use strict";

  const FLOATS_PER_VERT = 14; // pos(3), norm(3), uv(2), tint(3), mat(3: tileId, emit, gloss)

  function pushVert(arr, x, y, z, nx, ny, nz, u, v, r, g, b, tile, emit, gloss) {
    arr.push(x, y, z, nx, ny, nz, u, v, r, g, b, tile, emit, gloss);
  }

  function addQuad(arr, p0, p1, p2, p3, nx, ny, nz, uLen, vLen, uvScale, r, g, b, tile, emit = 0, gloss = 1.0) {
    const us = Math.max(1, uLen / uvScale), vs = Math.max(1, vLen / uvScale);
    pushVert(arr, p0[0], p0[1], p0[2], nx, ny, nz, 0, vs, r, g, b, tile, emit, gloss);
    pushVert(arr, p1[0], p1[1], p1[2], nx, ny, nz, us, vs, r, g, b, tile, emit, gloss);
    pushVert(arr, p2[0], p2[1], p2[2], nx, ny, nz, us, 0, r, g, b, tile, emit, gloss);
    pushVert(arr, p0[0], p0[1], p0[2], nx, ny, nz, 0, vs, r, g, b, tile, emit, gloss);
    pushVert(arr, p2[0], p2[1], p2[2], nx, ny, nz, us, 0, r, g, b, tile, emit, gloss);
    pushVert(arr, p3[0], p3[1], p3[2], nx, ny, nz, 0, 0, r, g, b, tile, emit, gloss);
  }

  function addBox(arr, cx, cy, cz, sx, sy, sz, tile, col = [1, 1, 1], opts = {}) {
    const yaw = opts.yaw || 0, pitch = opts.pitch || 0, roll = opts.roll || 0;
    const uvScale = opts.uvScale || 7.2;
    const topTile = opts.topTile !== undefined ? opts.topTile : tile;
    const topCol = opts.topCol || col;
    const emit = opts.emit || 0, gloss = opts.gloss !== undefined ? opts.gloss : 1.0;

    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);

    const xform = (lx, ly, lz, isDir) => {
      // Roll Z -> Pitch X -> Yaw Y
      let x1 = lx * cr - ly * sr, y1 = lx * sr + ly * cr, z1 = lz;
      let x2 = x1, y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp;
      let x3 = x2 * cyw + z2 * syw, y3 = y2, z3 = -x2 * syw + z2 * cyw;
      return isDir ? [x3, y3, z3] : [cx + x3, cy + y3, cz + z3];
    };

    const faces = [
      { pts: [[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]], n: [0,0,1], u: sx, v: sy, t: tile, c: col },
      { pts: [[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]], n: [0,0,-1], u: sx, v: sy, t: tile, c: col },
      { pts: [[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz]], n: [1,0,0], u: sz, v: sy, t: tile, c: col },
      { pts: [[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz]], n: [-1,0,0], u: sz, v: sy, t: tile, c: col },
      { pts: [[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz],[-hx,hy,-hz]], n: [0,1,0], u: sx, v: sz, t: topTile, c: topCol },
      { pts: [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz],[-hx,-hy,hz]], n: [0,-1,0], u: sx, v: sz, t: tile, c: col }
    ];

    for (const f of faces) {
      const p = f.pts.map((pt) => xform(pt[0], pt[1], pt[2], false));
      const n = xform(f.n[0], f.n[1], f.n[2], true);
      addQuad(arr, p[0], p[1], p[2], p[3], n[0], n[1], n[2], f.u, f.v, uvScale, f.c[0], f.c[1], f.c[2], f.t, emit, gloss);
    }
  }

  function addCyl(arr, cx, cy, cz, rt, rb, h, segs, tile, col = [1, 1, 1], opts = {}) {
    const yaw = opts.yaw || 0, emit = opts.emit || 0, gloss = opts.gloss !== undefined ? opts.gloss : 1.0;
    const uvScale = opts.uvScale || 7.2;
    const hy = h * 0.5;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const rot = (x, y, z) => [x * cyw + z * syw, y, -x * syw + z * cyw];

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const r0 = rot(c0 * rb, -hy, s0 * rb), r1 = rot(c1 * rb, -hy, s1 * rb);
      const r2 = rot(c1 * rt, hy, s1 * rt), r3 = rot(c0 * rt, hy, s0 * rt);
      const am = (a0 + a1) * 0.5;
      const n = rot(Math.cos(am), 0, Math.sin(am));
      const arc = Math.max(0.5, ((rb + rt) * 0.5) * (Math.PI * 2 / segs));
      addQuad(arr,
        [cx + r1[0], cy + r1[1], cz + r1[2]],
        [cx + r0[0], cy + r0[1], cz + r0[2]],
        [cx + r3[0], cy + r3[1], cz + r3[2]],
        [cx + r2[0], cy + r2[1], cz + r2[2]],
        n[0], n[1], n[2], arc, h, uvScale, col[0], col[1], col[2], tile, emit, gloss
      );
      if (rt > 0.01) {
        const t0 = rot(c0 * rt, hy, s0 * rt), t1 = rot(c1 * rt, hy, s1 * rt);
        pushVert(arr, cx, cy + hy, cz, 0, 1, 0, 0.5, 0.5, col[0], col[1], col[2], tile, emit, gloss);
        pushVert(arr, cx + t1[0], cy + t1[1], cz + t1[2], 0, 1, 0, 1, 0, col[0], col[1], col[2], tile, emit, gloss);
        pushVert(arr, cx + t0[0], cy + t0[1], cz + t0[2], 0, 1, 0, 0, 0, col[0], col[1], col[2], tile, emit, gloss);
      }
    }
  }

  function addPalmTree(arr, x, z, h = 9.0, seed = 0) {
    const lean = ((seed % 5) - 2) * 0.25;
    addCyl(arr, x, h * 0.25, z, 0.24, 0.34, h * 0.52, 7, 11, [0.95, 0.88, 0.80], { uvScale: 2.2 });
    addCyl(arr, x + lean * 0.4, h * 0.72, z + lean * 0.2, 0.16, 0.24, h * 0.50, 7, 11, [1.0, 0.92, 0.84], { uvScale: 2.2 });
    const topX = x + lean * 0.65, topY = h * 0.96, topZ = z + lean * 0.35;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + seed * 0.4;
      const fx = topX + Math.sin(ang) * 1.75, fz = topZ + Math.cos(ang) * 1.75;
      addBox(arr, fx, topY - 0.12, fz, 1.05, 0.14, 3.4, 6, [0.34, 0.86, 0.36], { yaw: ang, pitch: -0.24, uvScale: 2.5 });
      const tx = topX + Math.sin(ang) * 3.55, tz = topZ + Math.cos(ang) * 3.55;
      addBox(arr, tx, topY - 0.74, tz, 0.74, 0.10, 1.7, 6, [0.28, 0.76, 0.30], { yaw: ang, pitch: -0.58, uvScale: 2.5 });
    }
  }

  function addStreetLamp(arr, x, z, yaw = 0) {
    addCyl(arr, x, 2.9, z, 0.09, 0.14, 5.8, 6, 8, [0.4, 0.44, 0.48]);
    const armX = x + Math.sin(yaw) * 0.9, armZ = z + Math.cos(yaw) * 0.9;
    addBox(arr, armX, 5.75, armZ, 0.12, 0.10, 1.9, 8, [0.45, 0.48, 0.52], { yaw });
    const headX = x + Math.sin(yaw) * 1.75, headZ = z + Math.cos(yaw) * 1.75;
    addBox(arr, headX, 5.66, headZ, 0.36, 0.10, 0.52, 14, [1.0, 0.92, 0.72], { yaw, emit: 1.1 });
  }

  // ---- Stunt Ramps + Bridge Deck Math (continuous terrain query!) ----
  const STUNT_RAMPS = [
    { id: "Dock_Jump", x: 142, z: 60, len: 18, w: 9, h: 4.8, dirX: 1, dirZ: 0 },       // Jump off pier east!
    { id: "Main_Express", x: 36, z: -3.2, len: 16, w: 7, h: 3.6, dirX: 1, dirZ: 0 },     // Downtown boulevard ramp
    { id: "Plaza_West", x: -86, z: 3.2, len: 16, w: 7, h: 3.6, dirX: -1, dirZ: 0 },     // Facing Empire Tower
    { id: "Arena_North", x: 355, z: -48, len: 18, w: 9, h: 4.4, dirX: 0, dirZ: -1 },  // Toward Ferris Wheel
    { id: "Mil_Breach", x: -218, z: 224, len: 18, w: 9, h: 5.4, dirX: -0.75, dirZ: 0.65 }, // Vault Military Wall!
    { id: "Runway_Ramp", x: -395, z: 420, len: 18, w: 10, h: 4.5, dirX: -1, dirZ: 0 } // Mid-runway launch!
  ];

  // Normalize ramp dirs
  STUNT_RAMPS.forEach((r) => {
    const l = Math.hypot(r.dirX, r.dirZ) || 1;
    r.dirX /= l; r.dirZ /= l;
    r.yaw = Math.atan2(r.dirX, r.dirZ);
  });

  function bridgeDeckInfo(x, z) {
    // North Bridge at z = -120, South Bridge at z = +120 spanning x = 152..288
    if (x < 152 || x > 288) return null;
    const onNorth = Math.abs(z + 120) <= 10.5;
    const onSouth = Math.abs(z - 120) <= 10.5;
    if (!onNorth && !onSouth) return null;
    const t = (x - 152) / (288 - 152); // 0..1
    const arch = Math.sin(t * Math.PI);
    return { y: 0.08 + arch * 5.8, slopeX: (Math.PI / 136) * Math.cos(t * Math.PI) * 5.8 };
  }

  function isLandSurface(x, z) {
    if (x >= -640 && x <= 160 && z >= -620 && z <= 620) return true;   // Mainland Metropolis & Military Base
    if (x >= 280 && x <= 620 && z >= -420 && z <= 420) return true;    // East Bayfront & Arena Peninsula
    if (bridgeDeckInfo(x, z)) return true;
    return false;
  }

  function rampInfoAt(x, z) {
    for (const r of STUNT_RAMPS) {
      const dx = x - r.x, dz = z - r.z;
      const along = dx * r.dirX + dz * r.dirZ;
      const lat = Math.abs(-r.dirZ * dx + r.dirX * dz);
      const halfL = r.len * 0.5;
      if (Math.abs(along) <= halfL && lat <= r.w * 0.5) {
        const t = (along + halfL) / r.len; // 0 bottom .. 1 lip
        return { ramp: r, y: 0.08 + t * r.h, slope: r.h / r.len, atLip: t > 0.85 };
      }
    }
    return null;
  }

  function groundHeight(x, z) {
    const r = rampInfoAt(x, z);
    if (r) return r.y;
    const br = bridgeDeckInfo(x, z);
    if (br) return br.y;
    if (isLandSurface(x, z)) return 0.06;
    return -1.60; // Harbor bay / open ocean depth floor
  }

  function inMilitaryBase(x, z) {
    return x >= -580 && x <= -265 && z >= 240 && z <= 560;
  }

  function buildMetropolisWorld() {
    const arr = [];
    const colliders = [];
    const signs = [];
    const buildings2D = []; // For minimap rendering!

    const addBoxCol = (_a, cx, cy, cz, sx, sy, sz, tile, col, opts = {}) => {
      addBox(_a, cx, cy, cz, sx, sy, sz, tile, col, opts);
      colliders.push({ x: cx, z: cz, sx, sz, minY: cy - sy * 0.5, maxY: cy + sy * 0.5, yaw: opts.yaw || 0 });
    };

    // 1. Islands & Coastal Seawalls (down to -4.0m so water shoreline looks crisp!)
    // Mainland Base Slab (-640..160, -620..620)
    addBox(arr, -240, -1.96, 0, 800, 4.0, 1240, 5, [0.68, 0.70, 0.72], { topTile: 6, topCol: [0.85, 0.96, 0.82], uvScale: 18 });
    // Seawall coping Mainland
    addBox(arr, 159, 0.25, 0, 2.2, 0.8, 1240, 15, [0.86, 0.84, 0.78], { uvScale: 10 });

    // East Harbor Bayfront Island (280..620, -420..420)
    addBox(arr, 450, -1.96, 0, 340, 4.0, 840, 5, [0.70, 0.72, 0.74], { topTile: 5, topCol: [0.82, 0.84, 0.86], uvScale: 16 });
    addBox(arr, 281, 0.25, 0, 2.2, 0.8, 840, 15, [0.88, 0.86, 0.80], { uvScale: 10 });

    // 2. Mainland & East Island Paved Road Network + Stripes
    const ewMain = [-260, -120, 0, 120, 260];
    ewMain.forEach((rz) => {
      addBox(arr, -240, 0.05, rz, 796, 0.08, 18, 3, [0.95, 0.95, 0.98], { uvScale: 8 });
      addBox(arr, -240, 0.062, rz, 780, 0.02, 0.35, 4, [0.95, 0.78, 0.25], { uvScale: 6 });
      // Crosswalks at N-S intersections
      [-460, -240, -120, 0, 120].forEach((ix) => {
        for (let s = -6; s <= 6; s += 3) {
          addBox(arr, ix + 11.5, 0.065, rz + s, 2.8, 0.02, 1.1, 4, [0.95, 0.95, 0.95], { uvScale: 4 });
          addBox(arr, ix - 11.5, 0.065, rz + s, 2.8, 0.02, 1.1, 4, [0.95, 0.95, 0.95], { uvScale: 4 });
        }
      });
    });

    const nsMain = [-460, -240, -120, 0, 120];
    nsMain.forEach((rx) => {
      addBox(arr, rx, 0.055, 0, 18, 0.08, 1220, 3, [0.95, 0.95, 0.98], { uvScale: 8 });
      addBox(arr, rx, 0.068, 0, 0.35, 0.02, 1200, 4, [0.95, 0.78, 0.25], { uvScale: 6 });
    });

    // Waterfront Promenade Plaza (-24, 22) around player spawn
    addBox(arr, -24, 0.08, 28, 42, 0.10, 32, 5, [0.92, 0.90, 0.86], { uvScale: 5 });
    for (let px = -40; px <= -8; px += 16) addPalmTree(arr, px, 15, 8.6, Math.abs(px));

    // East Island Roads (Arena & Pier Loop)
    [310, 460].forEach((rx) => {
      addBox(arr, rx, 0.055, 0, 18, 0.08, 760, 3, [0.95, 0.95, 0.98], { uvScale: 8 });
      addBox(arr, rx, 0.068, 0, 0.35, 0.02, 740, 4, [0.95, 0.78, 0.25], { uvScale: 6 });
    });
    [-120, 120, 240, -240].forEach((rz) => {
      addBox(arr, 450, 0.052, rz, 330, 0.08, 18, 3, [0.95, 0.95, 0.98], { uvScale: 8 });
    });

    // 3. Two Illuminated Harbor Suspension / Arched Bridges (Photo 2 glowing causeways!)
    [-120, 120].forEach((bz, bi) => {
      const segs = 16;
      const x0 = 152, x1 = 288, dx = (x1 - x0) / segs;
      for (let i = 0; i < segs; i++) {
        const xm = x0 + (i + 0.5) * dx;
        const yL = 0.08 + Math.sin((i / segs) * Math.PI) * 5.8;
        const yR = 0.08 + Math.sin(((i + 1) / segs) * Math.PI) * 5.8;
        const ym = (yL + yR) * 0.5;
        const roll = Math.atan2(yR - yL, dx);
        addBox(arr, xm, ym - 0.3, bz, dx + 0.35, 0.65, 19.5, 3, [0.95, 0.95, 1.0], { roll, uvScale: 6 });
        // Illuminated neon bridge side trims (pink/cyan/gold Photo 2 reflection!)
        const neonCol = bi === 0 ? [0.45, 0.88, 1.0] : [0.95, 0.42, 0.86];
        addBox(arr, xm, ym + 0.35, bz + 9.4, dx + 0.25, 0.45, 0.35, 14, neonCol, { roll, emit: 1.0 });
        addBox(arr, xm, ym + 0.35, bz - 9.4, dx + 0.25, 0.45, 0.35, 14, neonCol, { roll, emit: 1.0 });
        if (i % 3 === 1) addStreetLamp(arr, xm, bz + 8.4, Math.PI);
      }
      // Twin Pylons + Pier Supports into bay floor
      [186, 254].forEach((tx) => {
        const ty = 0.08 + Math.sin(((tx - 152) / 136) * Math.PI) * 5.8;
        addBoxCol(arr, tx, 10.5, bz + 9.8, 2.2, 26, 2.2, 15, [0.84, 0.86, 0.90]);
        addBoxCol(arr, tx, 10.5, bz - 9.8, 2.2, 26, 2.2, 15, [0.84, 0.86, 0.90]);
        addBox(arr, tx, 22.8, bz, 1.8, 1.6, 21.5, 15, [0.88, 0.90, 0.94]);
        addBox(arr, tx, 23.8, bz, 1.0, 0.4, 21.5, 14, [1.0, 0.84, 0.45], { emit: 1.2 });
        addBox(arr, tx, ty - 2.4, bz, 5.0, 5.2, 16, 5, [0.68, 0.70, 0.74]);
      });
    });

    // 4. Landmark Skyscrapers (Photo 1 Realistic Stepped Towers!)
    function addSkyscraper(x, z, w, d, h1, h2, h3, style, label) {
      const tile = style === "glass" ? 0 : (style === "deco" ? 1 : 2);
      const col = style === "glass" ? [0.92, 0.98, 1.05] : (style === "deco" ? [0.95, 0.90, 0.84] : [0.96, 0.88, 0.82]);
      // Base Plaza Skirt + Lobby Entrance
      addBox(arr, x, 0.14, z, w + 8, 0.25, d + 8, 5, [0.82, 0.84, 0.86], { uvScale: 6 });
      addBoxCol(arr, x, h1 * 0.5, z, w, h1, d, tile, col, { uvScale: 10.5, topTile: 5 });
      // Lobby glass strip & awning
      addBox(arr, x, 2.8, z, w + 0.4, 5.2, d + 0.4, 10, [1.0, 0.96, 0.88], { uvScale: 6 });
      if (h2 > h1) addBox(arr, x, h1 + (h2 - h1) * 0.5, z, w * 0.72, h2 - h1, d * 0.72, tile, col, { uvScale: 10.5, topTile: 5 });
      if (h3 > h2) addBox(arr, x, h2 + (h3 - h2) * 0.5, z, w * 0.46, h3 - h2, d * 0.46, tile, col, { uvScale: 10.0, topTile: 15 });
      // Crown / Illuminated Parapet + Broadcast Spire
      const topH = Math.max(h1, h2, h3);
      addBox(arr, x, topH + 1.0, z, w * 0.48, 2.0, d * 0.48, 15, [0.92, 0.90, 0.86]);
      addBox(arr, x, topH + 2.2, z, w * 0.44, 0.45, d * 0.44, 14, [1.0, 0.88, 0.58], { emit: 0.95 });
      addCyl(arr, x, topH + 10, z, 0.25, 0.9, 17, 6, 12, [0.85, 0.88, 0.92]);
      addBox(arr, x, topH + 18.8, z, 0.9, 0.9, 0.9, 14, [1.0, 0.22, 0.20], { emit: 1.5 });
      buildings2D.push({ x, z, w, d, col: style === "glass" ? "#3b5670" : "#8b7f70", label });
      if (label) signs.push({ x, y: Math.min(34, h1 * 0.55), z: z + d * 0.5 + 1, text: label });
      // Plaza Palms!
      addPalmTree(arr, x - w * 0.5 - 3, z + d * 0.5 + 3, 9.2, Math.abs(x));
      addPalmTree(arr, x + w * 0.5 + 3, z + d * 0.5 + 3, 9.6, Math.abs(z) + 2);
    }

    // Centerpiece Photo 1 Trio!
    addSkyscraper(-62, -62, 34, 34, 48, 86, 114, "glass", "MAZE FINANCIAL SPIRE");
    addSkyscraper(-180, -62, 36, 36, 54, 96, 132, "deco", "EMPIRE ART DECO TOWER");
    addSkyscraper(-305, -62, 30, 30, 44, 78, 102, "deco", "SAN COAST MONOLITH");

    // Additional Downtown / Bayfront Skyline Towers
    addSkyscraper(62, -62, 34, 32, 42, 74, 92, "glass", "HARBOR VIEW PLAZA");
    addSkyscraper(62, 62, 32, 30, 36, 62, 78, "glass", "");
    addSkyscraper(-180, 62, 32, 30, 34, 58, 72, "brick", "");
    addSkyscraper(-62, -190, 34, 34, 52, 84, 104, "glass", "");
    addSkyscraper(62, -190, 32, 30, 40, 68, 88, "deco", "");
    addSkyscraper(-180, -190, 32, 32, 38, 60, 0, "brick", "");
    addSkyscraper(-305, -190, 30, 30, 32, 54, 0, "glass", "");
    addSkyscraper(-405, -62, 28, 28, 30, 48, 0, "brick", "");
    addSkyscraper(-405, 62, 28, 28, 26, 40, 0, "deco", "");
    addSkyscraper(62, 190, 30, 28, 32, 54, 68, "glass", "");
    addSkyscraper(-180, 190, 30, 28, 24, 38, 0, "brick", "");
    addSkyscraper(-305, 62, 28, 28, 28, 44, 0, "glass", "");
    addSkyscraper(-62, -330, 34, 32, 46, 72, 90, "deco", "");
    addSkyscraper(62, -330, 30, 30, 38, 62, 0, "glass", "");

    // Lower Mid-Rise Urban Blocks
    const midBlocks = [
      [-180, -330, 34, 28, 18, 2], [-305, -330, 32, 28, 20, 1], [-405, -190, 32, 28, 22, 2],
      [-530, -62, 34, 28, 20, 2], [-530, 62, 34, 28, 18, 2], [-530, -190, 34, 28, 16, 1],
      [385, -310, 36, 30, 24, 0], [520, -290, 34, 30, 32, 0], [520, -40, 34, 32, 42, 0],
      [520, 175, 34, 30, 28, 2], [385, 295, 36, 30, 22, 1], [62, 315, 32, 28, 20, 2],
      [-62, 315, 34, 28, 24, 1], [-180, 315, 32, 28, 18, 2]
    ];
    midBlocks.forEach(([bx, bz, bw, bd, bh, bt]) => {
      addBoxCol(arr, bx, bh * 0.5, bz, bw, bh, bd, bt, [0.95, 0.94, 0.92], { uvScale: 8.5, topTile: 5 });
      addBox(arr, bx, 2.4, bz, bw + 0.3, 4.4, bd + 0.3, 10, [1.0, 0.96, 0.88], { uvScale: 6 });
      buildings2D.push({ x: bx, z: bz, w: bw, d: bd, col: "#6b6e74" });
    });

    // 5. Harbor Bay Concert Arena (Photo 2 Centerpiece Neon Building at (385, +35)!)
    addBoxCol(arr, 385, 11.0, 35, 86, 22, 68, 9, [1.0, 1.0, 1.0], { uvScale: 24, topTile: 5, topCol: [0.30, 0.34, 0.40], emit: 0.25 });
    addBox(arr, 385, 23.0, 35, 62, 3.5, 48, 9, [1.0, 1.0, 1.0], { uvScale: 18, topTile: 14, topCol: [0.35, 0.78, 0.95], emit: 0.35 });
    addBox(arr, 385, 6.5, -0.5, 26, 9.0, 2.2, 14, [0.38, 0.85, 1.0], { emit: 1.25 });
    signs.push({ x: 385, y: 20, z: -2, text: "BAYSIDE ARENA" });
    buildings2D.push({ x: 385, z: 35, w: 86, d: 68, col: "#3299bb", label: "ARENA" });
    for (let px = 342; px <= 428; px += 22) addPalmTree(arr, px, -10, 9.4, px);

    // 6. Bayfront Pier & Illuminated Ferris Wheel Base (`468, -185` Photo 2!)
    addBox(arr, 468, 0.2, -185, 42, 0.4, 52, 5, [0.82, 0.84, 0.88], { uvScale: 6 });
    addBox(arr, 468, 12.0, -185, 2.2, 24.0, 2.2, 8, [0.55, 0.60, 0.66]);
    signs.push({ x: 468, y: 28, z: -185, text: "HARBOR EYE" });
    buildings2D.push({ x: 468, z: -185, w: 30, d: 30, col: "#ff69b4", label: "WHEEL" });

    // Rotating Ferris Wheel Submesh (drawn around (468, 22, -185))
    const ferrisArr = [];
    const fr = 17.5, spokes = 16;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const sx = Math.cos(a) * fr * 0.5, sy = Math.sin(a) * fr * 0.5;
      addBox(ferrisArr, sx, sy, 0, fr, 0.32, 0.32, 8, [0.85, 0.9, 0.95], { roll: a });
      const rx = Math.cos(a) * fr, ry = Math.sin(a) * fr;
      const neonR = i % 3 === 0 ? [1.0, 0.35, 0.72] : (i % 3 === 1 ? [0.35, 0.92, 1.0] : [1.0, 0.84, 0.35]);
      addBox(ferrisArr, rx, ry, 0, 2.4, 1.6, 2.2, 14, neonR, { emit: 1.45 });
    }

    // 7. National Bank of Westhaven (`-62, +58` -> Neoclassical Stone & Colonade!)
    addBoxCol(arr, -62, 11.0, 58, 42, 22, 34, 1, [0.96, 0.94, 0.90], { uvScale: 7.5, topTile: 5 });
    addBox(arr, -62, 22.8, 58, 44, 2.0, 36, 15, [0.98, 0.96, 0.90]);
    for (let cx = -78; cx <= -46; cx += 8) {
      addCyl(arr, cx, 7.5, 40.5, 0.75, 0.85, 15, 8, 15, [1.0, 0.98, 0.94]);
      addCyl(arr, cx, 7.5, 75.5, 0.75, 0.85, 15, 8, 15, [1.0, 0.98, 0.94]);
    }
    addBox(arr, -62, 5.2, 41.2, 10.0, 8.2, 1.2, 10, [1.0, 0.90, 0.68], { emit: 0.25 });
    signs.push({ x: -62, y: 18, z: 39, text: "NATIONAL BANK [E]" });
    buildings2D.push({ x: -62, z: 58, w: 42, d: 34, col: "#e6b800", label: "BANK" });

    // 8. 4 Robbable & Buyable Shops (Plaza Market, Starlight Cafe, CyberTech Armory, Harbor Mart)
    const SHOPS = [
      { id: "SHOP_PLAZA", name: "24/7 PLAZA MARKET", x: 52, z: 22, triggerX: 35, triggerZ: 14, loot: 4500, robbed: false },
      { id: "SHOP_CAFE", name: "STARLIGHT EXPRESS", x: -162, z: 22, triggerX: -145, triggerZ: 14, loot: 3800, robbed: false },
      { id: "SHOP_TECH", name: "CYBERTECH ARMORY", x: -62, z: 175, triggerX: -62, triggerZ: 155, loot: 7500, robbed: false },
      { id: "SHOP_HARBOR", name: "HARBOR DUTY FREE", x: 348, z: 175, triggerX: 332, triggerZ: 165, loot: 6200, robbed: false }
    ];
    SHOPS.forEach((sh) => {
      addBoxCol(arr, sh.x, 4.5, sh.z, 20, 9.0, 16, 2, [0.92, 0.88, 0.84], { uvScale: 6 });
      addBox(arr, sh.x, 2.5, sh.z, 20.3, 4.5, 16.3, 10, [1.0, 0.96, 0.85], { uvScale: 5 });
      addBox(arr, sh.triggerX, 0.09, sh.triggerZ, 3.5, 0.08, 3.5, 14, [0.28, 0.92, 0.56], { emit: 0.9 });
      signs.push({ x: sh.x, y: 9.5, z: sh.z - 8, text: sh.name + " [E / 1-2]" });
      buildings2D.push({ x: sh.x, z: sh.z, w: 20, d: 16, col: "#2ecc71", label: "SHOP" });
    });

    const BANKS = [{ id: "BANK_WESTHAVEN", name: "NATIONAL BANK VAULT", x: -62, z: 35, loot: 25000, robbed: false }];
    addBox(arr, -62, 0.09, 35, 4.2, 0.08, 4.2, 14, [1.0, 0.82, 0.25], { emit: 1.0 });

    // 9. 6 High-Speed Stunt Ramps
    STUNT_RAMPS.forEach((r) => {
      const pitch = -Math.atan2(r.h, r.len);
      addBox(arr, r.x, r.h * 0.5, r.z, r.w, 0.45, Math.hypot(r.len, r.h), 7, [0.95, 0.78, 0.28], { yaw: r.yaw, pitch, uvScale: 4 });
      addBox(arr, r.x + r.dirX * (r.len * 0.45), r.h * 0.5, r.z + r.dirZ * (r.len * 0.45), r.w, r.h, 0.8, 8, [0.35, 0.38, 0.42], { yaw: r.yaw });
      addBox(arr, r.x + r.dirX * (r.len * 0.5), r.h + 0.1, r.z + r.dirZ * (r.len * 0.5), r.w * 0.92, 0.25, 0.4, 14, [1.0, 0.84, 0.22], { yaw: r.yaw, emit: 1.1 });
    });

    // 10. Fort Westhaven Military Airbase (x: -580..-265, z: +240..+560 -> INSTANT 5-STAR!)
    // Tarmac Slab & Runway (`x: -580..-265, z: +240..+560`)
    addBox(arr, -422.5, 0.07, 400, 315, 0.10, 320, 7, [0.92, 0.94, 0.96], { uvScale: 16 });
    // Center Main Runway Strip (`z: +430`)
    addBox(arr, -425, 0.09, 430, 290, 0.06, 36, 3, [0.85, 0.88, 0.92], { uvScale: 12 });
    for (let rx = -550; rx <= -300; rx += 22) {
      addBox(arr, rx, 0.11, 430, 11, 0.04, 1.2, 4, [0.98, 0.98, 0.95], { uvScale: 4 });
      addBox(arr, rx, 0.14, 412, 0.6, 0.18, 0.6, 14, [0.35, 0.95, 1.0], { emit: 1.3 });
      addBox(arr, rx, 0.14, 448, 0.6, 0.18, 0.6, 14, [1.0, 0.80, 0.25], { emit: 1.3 });
    }
    // Perimeter Chain/Concrete Fence Walls with Opening Gate at (-265, +330)
    // North Wall (-580..-265 at z=240)
    addBoxCol(arr, -422.5, 2.4, 240, 315, 4.8, 1.6, 8, [0.70, 0.72, 0.68], { uvScale: 6 });
    // South & West Perimeter Walls
    addBoxCol(arr, -422.5, 2.4, 560, 315, 4.8, 1.6, 8, [0.70, 0.72, 0.68], { uvScale: 6 });
    addBoxCol(arr, -580, 2.4, 400, 1.6, 4.8, 320, 8, [0.70, 0.72, 0.68], { uvScale: 6 });
    // East Wall with Entry Gate at z=320..346
    addBoxCol(arr, -265, 2.4, 280, 1.6, 4.8, 80, 8, [0.70, 0.72, 0.68], { uvScale: 6 });
    addBoxCol(arr, -265, 2.4, 453, 1.6, 4.8, 214, 8, [0.70, 0.72, 0.68], { uvScale: 6 });
    // Warning Red Gate Beacons & Restricted Sign
    addBox(arr, -265, 5.2, 319, 1.4, 1.4, 1.4, 14, [1.0, 0.16, 0.16], { emit: 1.8 });
    addBox(arr, -265, 5.2, 347, 1.4, 1.4, 1.4, 14, [1.0, 0.16, 0.16], { emit: 1.8 });
    signs.push({ x: -264, y: 7.5, z: 333, text: "FORT WESTHAVEN [5★ RESTRICTED ZONE]" });

    // 3 Corrugated Military Hangars & ATC Control Tower
    [[-490, 295], [-405, 295], [-320, 295]].forEach(([hx, hz]) => {
      addBoxCol(arr, hx, 6.0, hz, 34, 12.0, 26, 8, [0.78, 0.84, 0.76], { uvScale: 7 });
      addBox(arr, hx, 12.6, hz, 35, 1.8, 27, 8, [0.60, 0.64, 0.60]);
    });
    // ATC Control Tower (-545, 360)
    addBoxCol(arr, -545, 13.0, 360, 9, 26, 9, 15, [0.80, 0.82, 0.78]);
    addBoxCol(arr, -545, 28.0, 360, 13, 5.5, 13, 0, [0.85, 1.0, 0.92]);
    addBox(arr, -545, 31.2, 360, 14, 1.2, 14, 8, [0.55, 0.58, 0.56]);
    buildings2D.push({ x: -422.5, z: 400, w: 315, d: 320, col: "rgba(220,38,38,0.28)", label: "MILITARY BASE" });

    // 11. Palm Boulevard Trees & Streetlights across Downtown + Bayfront
    for (let x = -420; x <= 140; x += 65) {
      addStreetLamp(arr, x, -10.5, 0);
      addStreetLamp(arr, x + 22, 10.5, Math.PI);
      if (Math.abs(x + 24) > 30) addPalmTree(arr, x + 10, 12, 9.0, Math.abs(x));
    }
    for (let z = -340; z <= 340; z += 75) {
      addStreetLamp(arr, 132, z, -Math.PI * 0.5);
      addPalmTree(arr, 144, z + 20, 9.5, Math.abs(z));
    }
    signs.push({ x: -24, y: 3.5, z: 12, text: "WESTHAVEN BAYFRONT" });

    // Crestmont Heights fronts North Avenue. Each door leads into the same physical map.
    const CRESTMONT = {
      name: "Crestmont Heights", x: 59, z: -120,
      bounds: { minX: 14, maxX: 105, minZ: -166, maxZ: -114 }
    };
    const ESTATES = [
      { id: "waverly", name: "Waverly House", x: 30, z: -149, w: 16, d: 18, reward: 2800,
        stone: [0.88, 0.78, 0.65], accent: [0.28, 0.43, 0.42] },
      { id: "sterling", name: "Sterling House", x: 87, z: -151, w: 20, d: 20, reward: 6200,
        stone: [0.83, 0.86, 0.86], accent: [0.42, 0.28, 0.32] }
    ];
    const doorW = 2.7, height = 3.45, wall = 0.32;
    for (const house of ESTATES) {
      const { x, z, w, d, stone, accent } = house;
      const front = house.front = z + d / 2;
      house.cashX = x + 2.2; house.cashZ = z - 2.6;
      house.guard = { hp: 3, x, z: front + 3.25, yaw: 0, cooldown: 0, stagger: 0 };
      house.looted = false;
      const wood = [0.42, 0.27, 0.17], trim = [0.20, 0.22, 0.25];
      const grass = [0.39, 0.56, 0.38], brass = [0.92, 0.72, 0.39];
      // Landscaping, driveway and entry lights.
      addBox(arr, x, 0.047, front - 2, w + 10, 0.026, d + 18, 6, grass, { uvScale: 4 });
      addBox(arr, x, 0.065, (front - 129) / 2, 4.6, 0.075, -129 - front, 15, stone, { uvScale: 2 });
      const driveX = x + (house.id === "waverly" ? 10 : -13);
      addBox(arr, driveX, 0.066, front + 6, 5.4, 0.075, 13.8, 5, [0.65, 0.66, 0.67], { uvScale: 3 });
      for (const side of [-1, 1]) {
        const px = x + side * (w / 2 - 1.1);
        addPalmTree(arr, px, front + 5.2, 5.8 + side * 0.65, Math.abs(px));
        addBoxCol(arr, x + side * 3.8, 0.40, front + 4.6, 1.8, 0.78, 1.1, 15, stone);
        addBox(arr, x + side * 3.8, 0.93, front + 4.6, 1.6, 0.56, 0.92, 6, grass);
        addBox(arr, x + side * 2.1, 2.55, front + 0.21, 0.17, 0.53, 0.19, 14, brass, { emit: 1.5 });
      }

      // Four real walls, with a gap at the front and a separate unlockable gate.
      const sideW = (w - doorW) / 2;
      for (const side of [-1, 1]) {
        addBoxCol(arr, x + side * (doorW + sideW) / 2, height / 2, front, sideW, height, wall, 15, stone);
        addBoxCol(arr, x + side * (w - wall) / 2, height / 2, z, wall, height, d, 15, stone);
        addBox(arr, x + side * 4.4, 1.83, front + wall / 2 + 0.015, 3.3, 1.88, 0.045, 12, trim);
        addBox(arr, x + side * 4.4, 1.83, front + wall / 2 + 0.046, 3.06, 1.66, 0.025, 0, accent, { gloss: 1.5 });
        addBox(arr, x + side * 4.4, 1.83, front + wall / 2 + 0.065, 0.062, 1.75, 0.027, 12, trim);
      }
      addBoxCol(arr, x, height / 2, z - d / 2, w, height, wall, 15, stone);
      addBox(arr, x, 3.13, front, doorW, 0.64, wall, 15, stone);
      addBox(arr, x, 3.55, z, w + 0.76, 0.26, d + 0.8, 12, trim);
      addBox(arr, x, 3.77, z + d / 2 - 0.12, w + 0.78, 0.2, 0.48, 15, stone);
      addBox(arr, x, 3.28, front + 0.89, doorW + 1.1, 0.12, 1.7, 12, trim);
      house.gate = { x, z: front, sx: doorW, sz: wall, minY: 0, maxY: height, open: false };
      colliders.push(house.gate);
      const gateVerts = [];
      addBox(gateVerts, x, 1.42, front, doorW, 2.78, 0.18, 11, wood, { uvScale: 2 });
      addBox(gateVerts, x, 1.45, front + 0.102, 0.065, 2.5, 0.03, 12, brass);
      addBox(gateVerts, x + 0.26, 1.22, front + 0.14, 0.13, 0.08, 0.1, 12, brass);
      house.gateVerts = new Float32Array(gateVerts);

      // Open-plan living room. Furniture collision keeps the pickup on the table.
      addBox(arr, x, 0.047, z, w - 0.45, 0.03, d - 0.45, 11, [0.73, 0.55, 0.41], { uvScale: 2.7, emit: 0.20 });
      addBox(arr, x, 0.070, z - 1.9, w * 0.72, 0.018, 5.7, 12, accent, { gloss: 0.05, emit: 0.20 });
      addBoxCol(arr, x - w / 2 + 2.5, 0.28, z - 1, 2.3, 0.44, 4.4, 14, accent);
      addBox(arr, x - w / 2 + 1.47, 0.65, z - 1, 0.23, 0.8, 4.4, 14, accent);
      addBoxCol(arr, house.cashX, 0.39, house.cashZ, 2.4, 0.67, 1.5, 11, wood, { emit: 0.24 });
      addBox(arr, house.cashX, 0.76, house.cashZ, 2.59, 0.12, 1.65, 15, [0.95, 0.91, 0.83], { emit: 0.32 });
      for (const offset of [-2.8, 2.8]) {
        addBox(arr, x + offset, 3.29, z - 1.8, 1.9, 0.11, 0.41, 14, [1.0, 0.86, 0.67], { emit: 2.0 });
      }
      const cashVerts = [];
      for (let j = 0; j < (house.id === "sterling" ? 5 : 3); j++) {
        const cx = house.cashX + (j - 1) * 0.32, cz = house.cashZ + (j % 2) * 0.26 - 0.15;
        addBox(cashVerts, cx, 0.86, cz, 0.28, 0.08, 0.19, 12, [0.43, 0.85, 0.56], { gloss: 0.06, emit: 0.65 });
        addBox(cashVerts, cx, 0.859, cz, 0.066, 0.087, 0.196, 12, [0.98, 0.88, 0.61], { gloss: 0.06, emit: 0.6 });
      }
      house.cashVerts = new Float32Array(cashVerts);
      signs.push({ x, y: 4.25, z: front + 1, text: house.name.toUpperCase() });
      buildings2D.push({ x, z, w, d, col: "#ba9351" });
    }

    // 12. Animated Harbor Bay & Deep Ocean Water Mesh (`y = -1.60`)
    const waterVerts = [];
    const wSize = 2400, wStep = 150;
    for (let wz = -wSize * 0.5; wz < wSize * 0.5; wz += wStep) {
      for (let wx = -wSize * 0.5; wx < wSize * 0.5; wx += wStep) {
        waterVerts.push(
          wx, -1.60, wz,
          wx, -1.60, wz + wStep,
          wx + wStep, -1.60, wz + wStep,
          wx, -1.60, wz,
          wx + wStep, -1.60, wz + wStep,
          wx + wStep, -1.60, wz
        );
      }
    }

    // 13. Build Vehicle, Jet & Humanoid Geometry Factories
    function buildCarVerts(paint, kind = "sedan") {
      const a = [];
      const trim = [0.16, 0.18, 0.22], glass = [0.20, 0.30, 0.42], tire = [0.22, 0.23, 0.26], rim = [0.82, 0.85, 0.90];
      const len = kind === "suv" ? 4.35 : (kind === "coupe" ? 4.45 : 4.25);
      const bodyH = kind === "suv" ? 0.82 : 0.62;
      const cabH = kind === "suv" ? 0.72 : (kind === "coupe" ? 0.52 : 0.60);
      // Lower Chassis + Bumpers
      addBox(a, 0, 0.42, 0, 1.90, 0.24, len + 0.16, 13, trim, { uvScale: 2 });
      addBox(a, 0, 0.46 + bodyH * 0.5, 0, 1.88, bodyH, len, 12, paint, { uvScale: 3 });
      // Hood bevel & Windshield slope (glossy tinted auto glass tile 12, not building windows!)
      addBox(a, 0, 0.50 + bodyH + cabH * 0.45, -0.22, 1.66, cabH, len * 0.46, 12, glass, { uvScale: 3 });
      addBox(a, 0, 0.52 + bodyH + cabH * 0.85, -0.24, 1.62, 0.12, len * 0.42, 12, paint, { uvScale: 3 });
      // Roof Police Lightbar!
      if (kind === "police") {
        addBox(a, 0, 0.60 + bodyH + cabH, -0.20, 1.38, 0.12, 0.36, 12, [0.95, 0.95, 0.98]);
        addBox(a, -0.45, 0.66 + bodyH + cabH, -0.20, 0.46, 0.16, 0.32, 14, [1.0, 0.18, 0.18], { emit: 1.5 });
        addBox(a, 0.45, 0.66 + bodyH + cabH, -0.20, 0.46, 0.16, 0.32, 14, [0.18, 0.48, 1.0], { emit: 1.5 });
        addBox(a, 0, 0.46 + bodyH * 0.5, 0, 1.90, 0.34, 1.8, 12, [0.95, 0.95, 0.95]);
      }
      // Headlights (+Z front) & Brake Lights (-Z rear)
      const hlZ = len * 0.5 + 0.03, tlZ = -len * 0.5 - 0.03;
      addBox(a, -0.62, 0.62, hlZ, 0.38, 0.18, 0.08, 14, [1.0, 0.95, 0.82], { emit: 1.3 });
      addBox(a, 0.62, 0.62, hlZ, 0.38, 0.18, 0.08, 14, [1.0, 0.95, 0.82], { emit: 1.3 });
      addBox(a, -0.62, 0.64, tlZ, 0.42, 0.18, 0.08, 14, [1.0, 0.14, 0.14], { emit: 1.1 });
      addBox(a, 0.62, 0.64, tlZ, 0.42, 0.18, 0.08, 14, [1.0, 0.14, 0.14], { emit: 1.1 });
      // Spoiler for Sports Coupe
      if (kind === "coupe") {
        addBox(a, 0, 0.52 + bodyH + 0.24, -len * 0.44, 1.72, 0.08, 0.34, 13, trim);
      }
      // 4 Deep Wheel Wells + Tires + Alloy Rims
      [[-0.86, 1.34], [0.86, 1.34], [-0.86, -1.34], [0.86, -1.34]].forEach(([wx, wz]) => {
        addCyl(a, wx, 0.34, wz, 0.35, 0.35, 0.28, 10, 13, tire);
        addBox(a, wx + (wx > 0 ? 0.14 : -0.14), 0.34, wz, 0.05, 0.38, 0.38, 12, rim);
      });
      return new Float32Array(a);
    }

    function buildJetVerts(kind = "fighter") {
      const a = [];
      const bodyCol = kind === "cargo" ? [0.46, 0.50, 0.44] : [0.36, 0.40, 0.46];
      const dark = [0.18, 0.20, 0.24];
      const scale = kind === "cargo" ? 1.35 : 1.0;
      // Sleek Fuselage + Nosecone
      addBox(a, 0, 1.4 * scale, 0, 1.7 * scale, 1.15 * scale, 10.5 * scale, 8, bodyCol, { uvScale: 4 });
      addBox(a, 0, 1.35 * scale, 6.2 * scale, 1.0 * scale, 0.72 * scale, 2.8 * scale, 12, dark);
      // Tinted Jet Canopy
      addBox(a, 0, 2.1 * scale, 2.2 * scale, 1.05 * scale, 0.75 * scale, 3.0 * scale, 12, [0.24, 0.55, 0.78]);
      // Swept Delta Main Wings + Engine Pods
      addBox(a, -4.4 * scale, 1.25 * scale, -0.6 * scale, 7.6 * scale, 0.20 * scale, 3.2 * scale, 8, bodyCol, { yaw: 0.36 });
      addBox(a, 4.4 * scale, 1.25 * scale, -0.6 * scale, 7.6 * scale, 0.20 * scale, 3.2 * scale, 8, bodyCol, { yaw: -0.36 });
      // Twin Tail Stabilizers + Rudder
      addBox(a, -0.95 * scale, 2.55 * scale, -4.4 * scale, 0.22 * scale, 2.2 * scale, 2.0 * scale, 8, bodyCol, { roll: 0.24 });
      addBox(a, 0.95 * scale, 2.55 * scale, -4.4 * scale, 0.22 * scale, 2.2 * scale, 2.0 * scale, 8, bodyCol, { roll: -0.24 });
      // Afterburner Glow
      addBox(a, 0, 1.4 * scale, -5.35 * scale, 1.1 * scale, 0.85 * scale, 0.22 * scale, 14, [1.0, 0.56, 0.18], { emit: 1.5 });
      // Landing Gear Struts & Wheels
      [[0, 3.8], [-1.8, -1.6], [1.8, -1.6]].forEach(([gx, gz]) => {
        addBox(a, gx * scale, 0.58 * scale, gz * scale, 0.14 * scale, 0.92 * scale, 0.14 * scale, 13, dark);
        addBox(a, gx * scale, 0.22 * scale, gz * scale, 0.26 * scale, 0.44 * scale, 0.44 * scale, 13, [0.18, 0.18, 0.2]);
      });
      return new Float32Array(a);
    }

    function buildHumanoidVerts(jacketCol, pantsCol, role = "civ") {
      const a = [];
      const skin = [0.80, 0.62, 0.49], hair = [0.16, 0.13, 0.11];
      addBox(a, -0.14, 0.42, 0, 0.20, 0.84, 0.22, 12, pantsCol, { uvScale: 2 });
      addBox(a, 0.14, 0.42, 0, 0.20, 0.84, 0.22, 12, pantsCol, { uvScale: 2 });
      addBox(a, 0, 1.14, 0, 0.52, 0.62, 0.28, 12, jacketCol, { uvScale: 2 });
      addBox(a, -0.35, 1.12, 0, 0.16, 0.56, 0.18, 12, jacketCol, { uvScale: 2 });
      addBox(a, 0.35, 1.12, 0, 0.16, 0.56, 0.18, 12, jacketCol, { uvScale: 2 });
      addBox(a, -0.35, 0.80, 0, 0.14, 0.14, 0.14, 15, skin);
      addBox(a, 0.35, 0.80, 0, 0.14, 0.14, 0.14, 15, skin);
      addBox(a, 0, 1.62, 0, 0.32, 0.34, 0.32, 15, skin);
      addBox(a, 0, 1.80, 0, 0.34, 0.10, 0.34, 13, hair);
      if (role === "police") {
        addBox(a, 0, 1.86, 0, 0.38, 0.14, 0.40, 12, [0.12, 0.19, 0.38]);
        addBox(a, 0.14, 1.24, 0.15, 0.10, 0.10, 0.04, 14, [0.95, 0.82, 0.24], { emit: 0.4 });
      } else if (role === "military") {
        addBox(a, 0, 1.86, 0, 0.40, 0.18, 0.40, 8, [0.28, 0.36, 0.24]); // Combat helmet
        addBox(a, 0, 1.15, 0, 0.55, 0.42, 0.34, 8, [0.26, 0.34, 0.22]); // Tactical vest
        addBox(a, 0.42, 1.05, 0.35, 0.10, 0.14, 0.92, 13, [0.18, 0.20, 0.22]); // Rifle
      }
      return new Float32Array(a);
    }

    function buildHeliParts() {
      const body = [], mRotor = [], tRotor = [], beam = [];
      const navy = [0.14, 0.20, 0.36], white = [0.92, 0.92, 0.90], glass = [0.32, 0.65, 0.88], dark = [0.18, 0.20, 0.24];
      addBox(body, 0, 1.05, 0.25, 1.85, 1.40, 3.35, 12, navy);
      addBox(body, 0, 0.85, 0.25, 1.90, 0.28, 3.25, 12, white);
      addBox(body, 0, 1.20, 1.62, 1.55, 0.95, 1.32, 12, glass);
      addBox(body, 0, 1.12, -2.75, 0.44, 0.48, 2.95, 12, navy);
      addBox(body, 0, 1.62, -4.10, 0.24, 1.05, 0.72, 12, white);
      addBox(body, 0, 2.15, -4.15, 0.28, 0.26, 0.28, 14, [1.0, 0.20, 0.20], { emit: 1.5 });
      addBox(body, -0.88, 0.12, 0.25, 0.12, 0.12, 3.4, 13, dark);
      addBox(body, 0.88, 0.12, 0.25, 0.12, 0.12, 3.4, 13, dark);
      addBox(body, -0.82, 0.44, 0.9, 0.10, 0.60, 0.10, 13, dark);
      addBox(body, 0.82, 0.44, 0.9, 0.10, 0.60, 0.10, 13, dark);
      addBox(body, -0.82, 0.44, -0.7, 0.10, 0.60, 0.10, 13, dark);
      addBox(body, 0.82, 0.44, -0.7, 0.10, 0.60, 0.10, 13, dark);

      addBox(mRotor, 0, 0, 0, 7.6, 0.06, 0.26, 13, dark);
      addBox(mRotor, 0, 0, 0, 0.26, 0.06, 7.6, 13, dark);
      addBox(tRotor, 0, 0, 0, 0.08, 1.35, 0.16, 12, white);
      addBox(tRotor, 0, 0, 0, 0.08, 0.16, 1.35, 12, white);

      addCyl(beam, 0, -4.8, 0, 0.28, 3.1, 9.6, 10, 14, [0.98, 0.94, 0.72], { emit: 1.4 });
      return {
        body: new Float32Array(body),
        mainRotor: new Float32Array(mRotor),
        tailRotor: new Float32Array(tRotor),
        beam: new Float32Array(beam)
      };
    }

    // 14. Vehicle Routes (including bridges!) & Initial Traffic, 5 Military Jets, 8 Soldiers, 3 Police + Cruisers
    const ROUTE_DOWNTOWN_E = [[-220, 3.2], [140, 3.2], [305, 3.2], [460, 3.2], [460, 116], [140, 116], [-220, 116], [-220, 3.2]];
    const ROUTE_BAY_LOOP = [[116, -240], [116, -124], [310, -124], [460, -124], [460, 116], [124, 116], [124, -240]];
    const ROUTE_AVENUE = [[-244, -240], [-244, 240], [-4, 240], [-4, -240], [-244, -240]];

    const CAR_SPAWNS = [
      // Curb-parked luxury yellow sports coupe right by Downtown Plaza (-14, 6.5)!
      { id: "CAR_5", kind: "coupe", col: [0.95, 0.72, 0.18], parked: true, x: -14, z: 6.5, yaw: Math.PI * 0.5 },
      { id: "CAR_1", kind: "sedan", col: [0.80, 0.20, 0.18], route: ROUTE_DOWNTOWN_E, idx: 0 },
      { id: "CAR_2", kind: "suv", col: [0.18, 0.42, 0.68], route: ROUTE_DOWNTOWN_E, idx: 2 },
      { id: "CAR_3", kind: "sedan", col: [0.90, 0.88, 0.82], route: ROUTE_DOWNTOWN_E, idx: 5 },
      { id: "CAR_4", kind: "coupe", col: [0.22, 0.56, 0.42], route: ROUTE_BAY_LOOP, idx: 0 },
      { id: "CAR_6", kind: "suv", col: [0.28, 0.30, 0.35], route: ROUTE_BAY_LOOP, idx: 3 },
      { id: "CAR_7", kind: "coupe", col: [0.86, 0.38, 0.16], route: ROUTE_AVENUE, idx: 0 },
      { id: "CAR_8", kind: "sedan", col: [0.46, 0.54, 0.62], route: ROUTE_AVENUE, idx: 2 },
      // Extra parked high-value cars near Plaza, Bank, Arena & Strip
      { id: "CAR_9", kind: "coupe", col: [0.92, 0.22, 0.32], parked: true, x: 38, z: -5.0, yaw: -Math.PI * 0.5 },
      { id: "CAR_10", kind: "suv", col: [0.18, 0.22, 0.28], parked: true, x: -78, z: 12, yaw: 0 },
      { id: "CAR_11", kind: "coupe", col: [0.22, 0.78, 0.92], parked: true, x: 325, z: 45, yaw: 0 },
      { id: "CAR_12", kind: "sedan", col: [0.86, 0.86, 0.88], parked: true, x: -248, z: 215, yaw: -Math.PI * 0.5 },
      { id: "CREST_AUREL", name: "Aurel GT", kind: "coupe", col: [0.48, 0.09, 0.19], parked: true, x: 40, z: -134, yaw: 0 },
      { id: "CREST_REGENT", name: "Regent Touring", kind: "sedan", col: [0.82, 0.85, 0.90], parked: true, x: 74, z: -135, yaw: 0 },
      { id: "CREST_SUMMIT", name: "Summit LX", kind: "suv", col: [0.14, 0.27, 0.25], parked: true, x: 98, z: -128, yaw: Math.PI * 0.5 }
    ];

    const JET_SPAWNS = [
      { id: "JET_1", name: "F-99 Viper Fighter", kind: "fighter", x: -490, z: 345, yaw: Math.PI },
      { id: "JET_2", name: "F-99 Viper Fighter", kind: "fighter", x: -405, z: 345, yaw: Math.PI },
      { id: "JET_3", name: "F-99 Viper Fighter", kind: "fighter", x: -292, z: 336, yaw: Math.PI * 0.5 },
      { id: "JET_4", name: "F-99 Interceptor", kind: "fighter", x: -510, z: 430, yaw: Math.PI * 0.5 },
      { id: "JET_5", name: "C-400 Tactical Jet", kind: "cargo", x: -340, z: 488, yaw: Math.PI * 0.5 }
    ];

    const SOLDIER_SPAWNS = [
      { id: "MIL_1", x: -272, z: 322 }, { id: "MIL_2", x: -272, z: 344 },
      { id: "MIL_3", x: -320, z: 332 }, { id: "MIL_4", x: -405, z: 332 },
      { id: "MIL_5", x: -490, z: 332 }, { id: "MIL_6", x: -470, z: 405 },
      { id: "MIL_7", x: -360, z: 455 }, { id: "MIL_8", x: -525, z: 375 }
    ];

    const POLICE_SPAWNS = [
      { id: "Patrol_Downtown", pts: [[-26, 8], [16, 8], [16, -8], [-26, -8]] },
      { id: "Patrol_Civic", pts: [[-132, -8], [-132, -90], [-110, -90], [-110, -8]] },
      { id: "Patrol_Harbor", pts: [[132, -30], [132, 95], [108, 95], [108, -30]] },
      { id: "Patrol_Arena", pts: [[322, -20], [322, 95], [302, 95], [302, -20]] }
    ];

    const CIV_SPAWNS = [
      { pts: [[-36, 12], [24, 12], [24, 30], [-36, 30]], col: [0.76, 0.34, 0.28] },
      { pts: [[-105, 11], [-45, 11], [-45, -11], [-105, -11]], col: [0.30, 0.58, 0.44] },
      { pts: [[8, -11], [95, -11], [95, -45], [8, -45]], col: [0.80, 0.62, 0.28] },
      { pts: [[135, -80], [135, 80], [148, 80], [148, -80]], col: [0.36, 0.52, 0.68] },
      { pts: [[315, -30], [355, -30], [355, 70], [315, 70]], col: [0.68, 0.44, 0.72] },
      { pts: [[-225, 30], [-225, 180], [-210, 180], [-210, 30]], col: [0.55, 0.65, 0.42] }
    ];

    return {
      FLOATS_PER_VERT,
      staticVerts: new Float32Array(arr),
      waterVerts: new Float32Array(waterVerts),
      ferrisVerts: new Float32Array(ferrisArr),
      colliders,
      signs,
      buildings2D,
      SHOPS,
      BANKS,
      CRESTMONT,
      ESTATES,
      STUNT_RAMPS,
      CAR_SPAWNS,
      JET_SPAWNS,
      SOLDIER_SPAWNS,
      POLICE_SPAWNS,
      CIV_SPAWNS,
      groundHeight,
      inMilitaryBase,
      isLandSurface,
      rampInfoAt,
      buildCarVerts,
      buildJetVerts,
      buildHumanoidVerts,
      buildHeliParts
    };
  }

  global.LTAWorld = {
    buildMetropolisWorld,
    groundHeight,
    inMilitaryBase,
    isLandSurface,
    rampInfoAt,
    STUNT_RAMPS,
    FLOATS_PER_VERT
  };
})(window);
