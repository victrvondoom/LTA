// LTA 1 — High-Detail Procedural PBR Texture2DArray (WebGL2 Native Mipmaps & Fast Rendering) + Animated Water Shader
(function (global) {
  "use strict";

  const TILE_COUNT = 16;
  const TILE_PX = 256;

  // Positions are shared with lta_world.js so the emissive fixtures and their spill agree.
  const PROMENADE_LIGHTS = [
    { x: -36, y: 3.7, z: 15.6, radius: 14, tint: [1.0, 0.67, 0.34], pole: true },
    { x: -12, y: 3.7, z: 15.6, radius: 14, tint: [1.0, 0.73, 0.42], pole: true },
    { x: 45.6, y: 3.4, z: 13.65, radius: 11, tint: [0.95, 0.22, 0.48], pole: false },
    { x: 58.4, y: 3.4, z: 13.65, radius: 11, tint: [0.28, 0.58, 1.0], pole: false }
  ];
  const glArray = (a) => a.map((n) => n.toFixed(3)).join(", ");
  const PROMENADE_SPILL = PROMENADE_LIGHTS.map(({ x, y, z, radius, tint }) =>
    `      local += practicalLight(vec3(${glArray([x, y, z])}), vec3(${glArray(tint)}), ${radius.toFixed(1)}, N, V, albedo, gloss);`).join("\n");


  function hash2(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function makeTile(drawFn) {
    const d = document.createElement("canvas");
    const p = document.createElement("canvas");
    d.width = d.height = TILE_PX;
    p.width = p.height = TILE_PX;
    drawFn(d.getContext("2d"), p.getContext("2d"));
    return { d, p };
  }

  function noiseFill(dc, pc, br, bg, bb, amp, emit, gloss, bumpAmp) {
    const dImg = dc.createImageData(TILE_PX, TILE_PX);
    const pImg = pc.createImageData(TILE_PX, TILE_PX);
    const dd = dImg.data, pd = pImg.data;
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const i = (y * TILE_PX + x) * 4;
        const h = hash2(x * 0.83, y * 0.91);
        const v = (h - 0.5) * amp;
        dd[i] = Math.max(0, Math.min(255, br + v));
        dd[i + 1] = Math.max(0, Math.min(255, bg + v));
        dd[i + 2] = Math.max(0, Math.min(255, bb + v));
        dd[i + 3] = 255;
        pd[i] = emit;
        pd[i + 1] = gloss;
        pd[i + 2] = Math.max(0, Math.min(255, 128 + (h - 0.5) * bumpAmp));
        pd[i + 3] = 255;
      }
    }
    dc.putImageData(dImg, 0, 0);
    pc.putImageData(pImg, 0, 0);
  }

  // Smoothed lattice noise whose lattice wraps at the tile boundary. It is
  // evaluated only at startup; the renderer still samples the same two mipmapped arrays.
  function tileNoise(gridSize, salt) {
    const grid = Array.from({ length: gridSize * gridSize }, (_, i) =>
      hash2(i % gridSize + 17.1 * salt, Math.floor(i / gridSize) + 23.3 * salt));
    const step = TILE_PX / gridSize;
    return (x, y) => {
      const ix = Math.floor(x / step), iy = Math.floor(y / step);
      const fx = x / step - ix, fy = y / step - iy;
      const tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy);
      const x0 = ((ix % gridSize) + gridSize) % gridSize, x1 = (x0 + 1) % gridSize;
      const y0 = ((iy % gridSize) + gridSize) % gridSize, y1 = (y0 + 1) % gridSize;
      const a = grid[y0 * gridSize + x0], b = grid[y0 * gridSize + x1];
      const c = grid[y1 * gridSize + x0], d = grid[y1 * gridSize + x1];
      return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    };
  }

  function paintSurface(dc, pc, sample) {
    const diffuse = dc.createImageData(TILE_PX, TILE_PX);
    const props = pc.createImageData(TILE_PX, TILE_PX);
    for (let y = 0; y < TILE_PX; y++) for (let x = 0; x < TILE_PX; x++) {
      const i = (y * TILE_PX + x) * 4;
      sample(x, y, diffuse.data, props.data, i);
      diffuse.data[i + 3] = props.data[i + 3] = 255;
    }
    dc.putImageData(diffuse, 0, 0);
    pc.putImageData(props, 0, 0);
  }

  function surfacePixel(d, p, i, r, g, b, gloss, height) {
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
    p[i] = 0; p[i + 1] = gloss; p[i + 2] = height;
  }

  function buildTextureLayers() {
    const layers = [];

    // 0: Glass Curtain Skyscraper (Photo 1 & 2 towers)
    layers[0] = makeTile((dc, pc) => {
      dc.fillStyle = "#263342"; dc.fillRect(0, 0, TILE_PX, TILE_PX);
      pc.fillStyle = "rgb(0,220,160)"; pc.fillRect(0, 0, TILE_PX, TILE_PX);
      const cols = 8, rows = 12, cw = TILE_PX / cols, rh = TILE_PX / rows;
      for (let r = 0; r < rows; r++) {
        dc.fillStyle = "#4d5c6e"; dc.fillRect(0, r * rh, TILE_PX, 4);
        pc.fillStyle = "rgb(0,95,215)"; pc.fillRect(0, r * rh, TILE_PX, 4);
        for (let c = 0; c < cols; c++) {
          const px = c * cw + 3, py = r * rh + 4, pw = cw - 5, ph = rh - 5;
          const rnd = hash2(c * 13 + r * 37, r * 19 + 5);
          const lit = rnd > 0.58 ? 1 : (rnd > 0.44 ? 0.5 : 0);
          const g = dc.createLinearGradient(px, py, px, py + ph);
          if (lit > 0.7) { g.addColorStop(0, "#667e96"); g.addColorStop(1, "#aa9b70"); }
          else { g.addColorStop(0, "#3b5875"); g.addColorStop(0.55, "#23364a"); g.addColorStop(1, "#182433"); }
          dc.fillStyle = g; dc.fillRect(px, py, pw, ph);
          dc.fillStyle = "rgba(18,26,38,0.28)"; dc.fillRect(px, py, pw, Math.round(ph * (0.15 + rnd * 0.35)));
          pc.fillStyle = `rgb(${Math.round(lit * 235)},245,95)`; pc.fillRect(px, py, pw, ph);
          dc.fillStyle = "#5b6a7a"; dc.fillRect(c * cw, r * rh, 2.5, rh);
        }
      }
    });

    // 1: Art Deco Limestone & Empire Skyscraper
    layers[1] = makeTile((dc, pc) => {
      noiseFill(dc, pc, 148, 141, 129, 22, 0, 52, 42);
      const rows = 10, cols = 8, rh = TILE_PX / rows, cw = TILE_PX / cols;
      for (let r = 0; r < rows; r++) {
        dc.fillStyle = "rgba(85,78,68,0.38)"; dc.fillRect(0, r * rh, TILE_PX, 1.5);
        for (let c = 0; c < cols; c++) {
          dc.fillStyle = "rgba(185,178,165,0.24)"; dc.fillRect(c * cw + 1, r * rh + 1, 5, rh - 2);
          const wx = c * cw + 8, wy = r * rh + 4, ww = cw - 15, wh = rh - 7;
          dc.fillStyle = "#2b333d"; dc.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
          const lit = hash2(c * 29 + r, r * 41 + 3) > 0.62 ? 1 : 0;
          dc.fillStyle = lit ? "#8e825f" : "#1d2733"; dc.fillRect(wx, wy, ww, wh);
          pc.fillStyle = `rgb(${lit ? 205 : 0},195,85)`; pc.fillRect(wx, wy, ww, wh);
        }
      }
    });

    // 2: Fired-clay masonry, recessed mortar, and window returns.
    layers[2] = makeTile((dc, pc) => {
      const weather = tileNoise(8, 2);
      paintSurface(dc, pc, (x, y, d, p, i) => {
        const row = y >> 3, by = y & 7;
        const stagger = (row & 1) * 16;
        const bx = (x + stagger) & 31;
        const col = ((x + stagger) >> 5) & 7;
        const grain = hash2(x + 67, y - 37) - 0.5;
        const climate = (weather(x, y) - 0.5) * 16;
        if (by === 0 || bx === 0) {
          const mortar = 103 + grain * 23 + climate;
          surfacePixel(d, p, i, mortar + 10, mortar + 5, mortar, 27, 94);
        } else {
          const brick = (hash2(col + 7, row + 17) - 0.5) * 40;
          const bevel = by === 1 ? 12 : by === 7 || bx === 31 ? -12 : 0;
          const tone = grain * 21 + brick + bevel + climate;
          surfacePixel(d, p, i, 143 + tone, 84 + tone * 0.8, 67 + tone * 0.7, 37, 147 + grain * 24);
        }
      });
      const cols = 4, rows = 4, cw = TILE_PX / cols, rh = TILE_PX / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const wx = c * cw + 13, wy = r * rh + 11, ww = cw - 26, wh = rh - 22;
        dc.fillStyle = "#63574e"; dc.fillRect(wx - 3, wy - 3, ww + 6, wh + 7);
        dc.fillStyle = "#b4a18a"; dc.fillRect(wx - 2, wy - 3, ww + 4, 2);
        dc.fillStyle = "#9b8977"; dc.fillRect(wx - 3, wy + wh, ww + 6, 3);
        const lit = hash2(c * 17 + r, r * 23) > 0.48;
        const pane = dc.createLinearGradient(wx, wy, wx, wy + wh);
        pane.addColorStop(0, lit ? "#b9a477" : "#45566a");
        pane.addColorStop(0.55, lit ? "#87734e" : "#273442");
        pane.addColorStop(1, lit ? "#5f4f39" : "#17202c");
        dc.fillStyle = pane; dc.fillRect(wx, wy, ww, wh);
        pc.fillStyle = `rgb(${lit ? 155 : 0},188,85)`; pc.fillRect(wx, wy, ww, wh);
        dc.fillStyle = "#444349"; dc.fillRect(wx + (ww >> 1), wy, 1, wh); dc.fillRect(wx, wy + (wh >> 1), ww, 1);
        pc.fillStyle = "rgb(0,62,128)"; pc.fillRect(wx + (ww >> 1), wy, 1, wh); pc.fillRect(wx, wy + (wh >> 1), ww, 1);
      }
    });

    // 3: Basalt aggregate with softly varying wear and isolated damp patches.
    layers[3] = makeTile((dc, pc) => {
      const broad = tileNoise(4, 3), fine = tileNoise(16, 4);
      paintSurface(dc, pc, (x, y, d, p, i) => {
        const grain = hash2(x + 13, y + 41);
        const clouds = broad(x, y), fines = fine(x, y);
        const damp = Math.max(0, Math.min(1, (clouds + fines * 0.24 - 0.33) * 1.5));
        // Sparse brighter stones; variation stays slight so distance mip levels
        // blend into asphalt rather than showing repeating high-contrast spots.
        const aggregate = (grain - 0.5) * 20 + (grain > 0.97 ? 17 : 0);
        const tone = 51 + aggregate + (fines - 0.5) * 11 - damp * 9;
        surfacePixel(d, p, i, tone, tone + 3, tone + 6, 58 + 72 * damp, 119 + 22 * grain);
      });
    });

    // 4: Road Markings
    layers[4] = makeTile((dc, pc) => noiseFill(dc, pc, 228, 214, 148, 14, 12, 90, 18));

    // 5: Broom-finished concrete; expansion joints have a dark recess and a light lip.
    layers[5] = makeTile((dc, pc) => {
      const mottling = tileNoise(16, 5);
      paintSurface(dc, pc, (x, y, d, p, i) => {
        const px = x & 63, py = y & 63;
        const grain = hash2(x + 17, y + 52) - 0.5;
        const slab = (hash2((x >> 6) + 2, (y >> 6) + 15) - 0.5) * 21;
        const texture = (mottling(x, y) - 0.5) * 24 + grain * 22;
        const recessed = px < 2 || py < 2;
        const rim = px === 2 || py === 2;
        const tone = recessed ? 91 + texture * 0.7 : 151 + slab + texture + (rim ? 13 : 0) + (y % 3 === 0 ? 2.5 : 0);
        surfacePixel(d, p, i, tone + 5, tone + 4, tone + 2, recessed ? 24 : 43, recessed ? 90 : 134);
      });
    });

    // 6: Park Turf & Coastal Palms Canopy
    layers[6] = makeTile((dc, pc) => noiseFill(dc, pc, 60, 108, 54, 34, 0, 25, 36));

    // 7: Military Runway Concrete & Hazard Striping
    layers[7] = makeTile((dc, pc) => {
      noiseFill(dc, pc, 82, 86, 90, 18, 0, 68, 26);
      for (let g = 0; g < TILE_PX; g += 64) {
        dc.fillStyle = "rgba(40,42,46,0.45)"; dc.fillRect(g, 0, 2, TILE_PX); dc.fillRect(0, g, TILE_PX, 2);
      }
      dc.fillStyle = "rgba(215,172,56,0.85)"; dc.fillRect(8, TILE_PX - 14, TILE_PX - 16, 5);
    });

    // 8: Corrugated Military Hangar Steel
    layers[8] = makeTile((dc, pc) => {
      noiseFill(dc, pc, 82, 92, 82, 14, 0, 140, 20);
      for (let x = 0; x < TILE_PX; x += 8) {
        dc.fillStyle = "rgba(255,255,255,0.08)"; dc.fillRect(x, 0, 3, TILE_PX);
        dc.fillStyle = "rgba(0,0,0,0.16)"; dc.fillRect(x + 4, 0, 3, TILE_PX);
        pc.fillStyle = "rgb(0,175,195)"; pc.fillRect(x, 0, 3, TILE_PX);
        pc.fillStyle = "rgb(0,95,95)"; pc.fillRect(x + 4, 0, 3, TILE_PX);
      }
    });

    // 9: Neon Geometric Concert Arena (Photo 2!)
    layers[9] = makeTile((dc, pc) => {
      dc.fillStyle = "#262b34"; dc.fillRect(0, 0, TILE_PX, TILE_PX);
      pc.fillStyle = "rgb(0,145,140)"; pc.fillRect(0, 0, TILE_PX, TILE_PX);
      dc.lineWidth = 3.5; pc.lineWidth = 4;
      const lines = [
        [0, 30, 105, 85, "#5be9ff"], [105, 85, 256, 45, "#ffd166"],
        [105, 85, 75, 210, "#63e6ff"], [75, 210, 205, 256, "#ff9e5e"],
        [40, 0, 130, 145, "#ffbe6b"], [130, 145, 256, 170, "#66e8ff"],
        [130, 145, 45, 256, "#63e6ff"]
      ];
      for (const [x1, y1, x2, y2, col] of lines) {
        dc.strokeStyle = col; dc.beginPath(); dc.moveTo(x1, y1); dc.lineTo(x2, y2); dc.stroke();
        pc.strokeStyle = "rgb(255,235,210)"; pc.beginPath(); pc.moveTo(x1, y1); pc.lineTo(x2, y2); pc.stroke();
      }
    });

    // 10: Illuminated Storefront / Lobby Window Display
    layers[10] = makeTile((dc, pc) => {
      dc.fillStyle = "#2a2d34"; dc.fillRect(0, 0, TILE_PX, TILE_PX);
      pc.fillStyle = "rgb(20,160,145)"; pc.fillRect(0, 0, TILE_PX, TILE_PX);
      const g = dc.createLinearGradient(0, 0, 0, TILE_PX);
      g.addColorStop(0, "#3a424d"); g.addColorStop(0.28, "#3a424d");
      g.addColorStop(0.30, "#ffe4ad"); g.addColorStop(0.92, "#d8a863"); g.addColorStop(1, "#333942");
      dc.fillStyle = g; dc.fillRect(0, 0, TILE_PX, TILE_PX);
      pc.fillStyle = "rgb(220,235,105)"; pc.fillRect(8, 80, TILE_PX - 16, TILE_PX - 95);
      dc.fillStyle = "#1c222b";
      for (let x = 0; x < TILE_PX; x += 64) dc.fillRect(x, 0, 5, TILE_PX);
    });

    // 11: Palm Trunk Bark
    layers[11] = makeTile((dc, pc) => {
      noiseFill(dc, pc, 118, 92, 66, 26, 0, 24, 30);
      for (let y = 0; y < TILE_PX; y += 14) { dc.fillStyle = "rgba(62,46,32,0.45)"; dc.fillRect(0, y, TILE_PX, 4); }
    });

    // 12: Glossy Metallic Paint / Skin / Clothing Base
    layers[12] = makeTile((dc, pc) => noiseFill(dc, pc, 232, 235, 240, 8, 0, 240, 8));

    // 13: Tire Rubber & Mechanical Carbon
    layers[13] = makeTile((dc, pc) => noiseFill(dc, pc, 32, 34, 38, 14, 0, 35, 36));

    // 14: Pure Emissive Lamp / Neon / Beacon / Headlight
    layers[14] = makeTile((dc, pc) => {
      dc.fillStyle = "#ffffff"; dc.fillRect(0, 0, TILE_PX, TILE_PX);
      pc.fillStyle = "rgb(255,250,140)"; pc.fillRect(0, 0, TILE_PX, TILE_PX);
    });

    // 15: Bank Marble & Architectural Limestone
    layers[15] = makeTile((dc, pc) => {
      noiseFill(dc, pc, 214, 208, 196, 16, 0, 125, 18);
      for (let y = 0; y < TILE_PX; y += 48) { dc.fillStyle = "rgba(130,124,114,0.3)"; dc.fillRect(0, y, TILE_PX, 2); }
    });

    return layers;
  }

  function createGLTextureArray(gl, layers, pickProp = false) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, TILE_PX, TILE_PX, TILE_COUNT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (let i = 0; i < TILE_COUNT; i++) {
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TILE_PX, TILE_PX, 1, gl.RGBA, gl.UNSIGNED_BYTE, pickProp ? layers[i].p : layers[i].d);
    }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  }

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Program link error");
    return p;
  }

  const WORLD_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNorm;
  layout(location=2) in vec2 aUV;
  layout(location=3) in vec3 aTint;
  layout(location=4) in vec3 aMat;
  layout(location=5) in float aPart; // 0 for world geometry; L/R legs and arms are 1–4.

  uniform vec4 uGaitL;
  uniform vec4 uGaitR;

  uniform mat4 uMVP;
  uniform vec3 uOffset;
  uniform vec3 uRot;

  out vec3 vWorldPos;
  out vec3 vNorm;
  out vec2 vUV;
  out vec3 vTint;
  out vec3 vMat;

  vec3 rotateEuler(vec3 p, vec3 r) {
    float cz = cos(r.z), sz = sin(r.z);
    p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
    float cx = cos(r.x), sx = sin(r.x);
    p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
    float cy = cos(r.y), sy = sin(r.y);
    return vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  }

  vec2 flex(vec2 v, float angle) {
    float c = cos(angle), s = sin(angle);
    return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
  }

  void main() {
    vec3 pos = aPos, norm = aNorm;
    if (aPart > 0.5) {
      vec4 gait = (aPart == 1.0 || aPart == 3.0) ? uGaitL : uGaitR;
      if (aPart < 2.5) {
        // Hierarchical ankle, knee and hip rotations. Smooth joint influence keeps the
        // continuous trouser mesh intact and leaves the top sewn into the pelvis.
        float ankle = gait.w * (1.0 - smoothstep(0.11, 0.18, aPos.y));
        float knee = gait.y * (1.0 - smoothstep(0.41, 0.51, aPos.y));
        float hip = gait.x * (1.0 - smoothstep(0.76, 0.885, aPos.y));
        pos.yz = flex(pos.yz - vec2(0.10, 0.0), ankle) + vec2(0.10, 0.0);
        pos.yz = flex(pos.yz - vec2(0.46, 0.0), knee) + vec2(0.46, 0.0);
        pos.yz = flex(pos.yz - vec2(0.88, 0.0), hip) + vec2(0.88, 0.0);
        norm.yz = flex(norm.yz, hip + knee + ankle);
      } else {
        float arm = gait.z * (1.0 - smoothstep(1.33, 1.43, aPos.y));
        pos.yz = flex(pos.yz - vec2(1.39, 0.0), arm) + vec2(1.39, 0.0);
        norm.yz = flex(norm.yz, arm);
      }
    }
    vec3 rp = rotateEuler(pos, uRot) + uOffset;
    vWorldPos = rp;
    vNorm = normalize(rotateEuler(norm, uRot));
    vUV = aUV;
    vTint = aTint;
    vMat = aMat;
    gl_Position = uMVP * vec4(rp, 1.0);
  }`;

  // Fast Hardware/SwiftShader Fragment Shader using native WebGL2 sampler2DArray!
  const WORLD_FS = `#version 300 es
  precision mediump float;
  in vec3 vWorldPos;
  in vec3 vNorm;
  in vec2 vUV;
  in vec3 vTint;
  in vec3 vMat;

  uniform mediump sampler2DArray uDiffArr;
  uniform mediump sampler2DArray uPropArr;
  uniform vec3 uEye;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform float uNightMix;
  uniform float uDesat;
  uniform float uAlpha;
  uniform vec3 uHeadPos;
  uniform vec3 uHeadDir;
  uniform float uHeadOn;

  out vec4 outColor;

  // Local lighting in Westhaven's first walkable block only. The broad specular
  // lobe represents rough wet pavement, not a screen-space reflection.
  vec3 practicalLight(vec3 lightPos, vec3 color, float radius,
                      vec3 n, vec3 view, vec3 albedo, float gloss) {
    vec3 delta = lightPos - vWorldPos;
    float dist2 = dot(delta, delta);
    float envelope = max(0.0, 1.0 - dist2 / (radius * radius));
    vec3 dir = delta * inversesqrt(max(dist2, 0.001));
    float lambert = max(0.0, dot(n, dir));
    vec3 halfDir = dir + view;
    float halfDot = max(0.0, dot(n, halfDir * inversesqrt(max(dot(halfDir, halfDir), 0.001))));
    float h2 = halfDot * halfDot;
    float h4 = h2 * h2;
    float h8 = h4 * h4;
    // Keep wall highlights low and let near-horizontal surfaces catch the light.
    float wetResponse = max(0.12, n.y) * max(0.0, gloss - 0.12) * h8;
    return color * (envelope * envelope) * (albedo * lambert * 1.22 + wetResponse * 0.40);
  }

  void main() {
    vec3 tc = vec3(vUV, vMat.x);
    vec3 albedo = texture(uDiffArr, tc).rgb * vTint;
    vec3 props = texture(uPropArr, tc).rgb;

    vec3 N = normalize(vNorm);
    vec3 V = normalize(uEye - vWorldPos);
    vec3 L = normalize(uSunDir);

    float ndl = max(dot(N, L), 0.0);
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(vec3(0.14, 0.16, 0.22), mix(uSkyHorizon, uSkyTop, 0.45), hemi) * mix(0.70, 0.44, uNightMix);

    vec3 H = normalize(L + V);
    float gloss = clamp(props.g * vMat.z, 0.02, 0.96);
    float specBase = max(dot(N, H), 0.0);
    float spec2 = specBase * specBase;
    float spec8 = spec2 * spec2 * spec2 * spec2;
    float spec = spec8 * gloss * 0.72;

    float fresBase = 1.0 - max(dot(N, V), 0.0);
    float fresnel = fresBase * fresBase * fresBase;
    vec3 reflSky = mix(uSkyHorizon, uSkyTop, clamp(reflect(-V, N).y * 0.5 + 0.5, 0.0, 1.0));
    vec3 direct = uSunCol * ndl * (0.95 - 0.5 * uNightMix);
    float streetPool = (0.35 + 0.65 * uNightMix) * 0.12 * max(0.0, 1.0 - vWorldPos.y * 0.05);

    float headLight = 0.0;
    if (uHeadOn > 0.05) {
      vec3 toFrag = vWorldPos - uHeadPos;
      float hDist = length(toFrag);
      float hCone = smoothstep(0.68, 0.94, dot(toFrag / max(hDist, 0.01), normalize(uHeadDir)));
      headLight = uHeadOn * hCone * max(0.15, 1.0 - hDist * 0.025);
    }

    float emitMask = clamp(props.r * (0.18 + 0.95 * uNightMix) + vMat.y, 0.0, 1.6);
    vec3 lit = albedo * (ambient + direct + vec3(1.0, 0.78, 0.54) * streetPool + vec3(1.0, 0.95, 0.80) * headLight)
             + reflSky * (gloss * fresnel * 0.52)
             + uSunCol * spec
             + albedo * emitMask * (1.20 + vMat.y * 0.75);

    if (uNightMix > 0.04 && vWorldPos.y < 11.0 &&
        vWorldPos.x > -50.0 && vWorldPos.x < 70.0 && vWorldPos.z > 1.5 && vWorldPos.z < 30.0) {
      vec3 local = vec3(0.0);
${PROMENADE_SPILL}
      lit += local * smoothstep(0.04, 0.88, uNightMix);
    }

    float camDist = length(uEye - vWorldPos);
    float fog = clamp((camDist - 45.0) * 0.00125, 0.0, 0.88);
    vec3 fogCol = mix(uSkyHorizon, vec3(0.28, 0.24, 0.36), uNightMix * 0.55);
    vec3 col = mix(lit, fogCol, fog);

    if (uDesat > 0.01) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(lum * 0.72), uDesat);
    }
    outColor = vec4(col, uAlpha);
  }`;

  const WATER_VS = `#version 300 es
  precision mediump float;
  layout(location=0) in vec3 aPos;
  uniform mat4 uMVP;
  uniform float uTime;
  out vec3 vWorldPos;
  void main() {
    float wave = sin(aPos.x * 0.08 + uTime * 1.6) * 0.08 + cos(aPos.z * 0.10 - uTime * 1.3) * 0.07;
    vec3 p = vec3(aPos.x, aPos.y + wave, aPos.z);
    vWorldPos = p;
    gl_Position = uMVP * vec4(p, 1.0);
  }`;

  const WATER_FS = `#version 300 es
  precision mediump float;
  in vec3 vWorldPos;
  uniform vec3 uEye;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform float uNightMix;
  uniform float uTime;
  uniform float uDesat;
  out vec4 outColor;
  void main() {
    vec2 p = vWorldPos.xz;
    float wx = cos(p.x * 0.42 + uTime * 2.1) * 0.055 + cos((p.x + p.y) * 0.85 - uTime * 2.7) * 0.032;
    float wz = sin(p.y * 0.48 - uTime * 1.9) * 0.055 + sin((p.x - p.y) * 0.92 + uTime * 2.5) * 0.032;
    vec3 N = normalize(vec3(-wx, 1.0, -wz));
    vec3 V = normalize(uEye - vWorldPos);
    vec3 L = normalize(uSunDir);

    float f1 = 1.0 - max(dot(N, V), 0.0);
    float fresnel = clamp(0.06 + 0.92 * f1 * f1 * f1, 0.06, 0.96);
    vec3 R = reflect(-V, N);
    vec3 skyRefl = mix(uSkyHorizon * vec3(1.1, 0.95, 1.05), uSkyTop, clamp(R.y * 1.4, 0.0, 1.0));
    float skylineShimmer = smoothstep(0.0, 0.25, 1.0 - abs(R.y)) * (0.45 + 0.55 * sin(p.x * 0.04 + N.x * 4.5));
    vec3 cityRefl = mix(vec3(0.28, 0.72, 0.95), vec3(1.0, 0.68, 0.34), 0.5 + 0.5 * cos(p.x * 0.03)) * (0.25 + 0.95 * uNightMix);
    vec3 reflCol = mix(skyRefl, cityRefl, clamp(skylineShimmer * (0.35 + 0.55 * uNightMix), 0.0, 0.85));

    vec3 deepCol = mix(vec3(0.04, 0.14, 0.20), vec3(0.02, 0.04, 0.09), uNightMix);
    vec3 H = normalize(L + V);
    float hs = max(dot(N, H), 0.0);
    float hs4 = hs * hs * hs * hs;
    float sunSpec = hs4 * hs4 * hs4 * 1.5;
    vec3 col = mix(deepCol, reflCol, fresnel) + uSunCol * sunSpec;

    float camDist = length(uEye - vWorldPos);
    float fog = clamp((camDist - 55.0) * 0.00125, 0.0, 0.92);
    vec3 fogCol = mix(uSkyHorizon, vec3(0.24, 0.20, 0.32), uNightMix * 0.55);
    col = mix(col, fogCol, fog);
    if (uDesat > 0.01) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(lum * 0.72), uDesat);
    }
    outColor = vec4(col, 0.93);
  }`;

  const SKY_VS = `#version 300 es
  precision mediump float;
  layout(location=0) in vec2 aPos;
  out vec2 vNDC;
  void main() { vNDC = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;

  const SKY_FS = `#version 300 es
  precision mediump float;
  in vec2 vNDC;
  uniform mat4 uInvVP;
  uniform vec3 uEye;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform float uNightMix;
  out vec4 outColor;
  void main() {
    vec4 farP = uInvVP * vec4(vNDC, 1.0, 1.0);
    vec3 dir = normalize(farP.xyz / farP.w - uEye);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uSkyHorizon, uSkyTop, pow(h, 0.55));
    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunCol * (pow(sunAmt, 16.0) * 0.42 + pow(sunAmt, 240.0) * 1.25);
    float horizonBand = exp(-abs(dir.y) * 9.5) * uNightMix;
    col += vec3(0.45, 0.22, 0.36) * horizonBand * 0.55;
    outColor = vec4(col, 1.0);
  }`;

  global.LTATextures = {
    PROMENADE_LIGHTS,
    buildTextureLayers,
    createGLTextureArray,
    createProgram,
    WORLD_VS,
    WORLD_FS,
    WATER_VS,
    WATER_FS,
    SKY_VS,
    SKY_FS
  };
})(window);
