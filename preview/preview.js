// LTA 1 — Realistic Waterfront Metropolis Engine, 5-Star Chases, Combat, Shops/Bank, Jets & Radar Minimap
(async () => {
  "use strict";
  const bootOverlay = document.getElementById("boot-overlay");
  const bootFill = document.getElementById("boot-fill");
  const bootPct = document.getElementById("boot-pct");
  const bootStatus = document.getElementById("boot-status");
  const bootTrack = document.getElementById("boot-track");
  const afterPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  function setBoot(pct, message) {
    bootFill.style.width = pct + "%";
    bootPct.textContent = pct + "%";
    bootStatus.textContent = message;
    bootTrack.setAttribute("aria-valuenow", String(pct));
  }

  await afterPaint();

  const canvas = document.getElementById("gl");
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) throw new Error("WebGL2 is unavailable. Enable browser graphics acceleration and reload.");
  setBoot(12, "Building Westhaven…");
  await afterPaint();

  const T = window.LTATextures;
  const W = window.LTAWorld;
  const worldData = W.buildMetropolisWorld();
  const navigation = window.LTANavigation;
  const findRoute = navigation.createRouter(worldData);
  const STRIDE = W.FLOATS_PER_VERT * 4;
  setBoot(32, "Preparing the renderer…");
  await afterPaint();

  // ---- Compile Shader Programs & Procedural PBR Texture Atlases ----
  const worldProg = T.createProgram(gl, T.WORLD_VS, T.WORLD_FS);
  const waterProg = T.createProgram(gl, T.WATER_VS, T.WATER_FS);
  const skyProg = T.createProgram(gl, T.SKY_VS, T.SKY_FS);
  const contactProg = T.createProgram(gl, `#version 300 es
    precision highp float;
    layout(location=0) in vec2 aCorner;
    layout(location=1) in vec3 aGround;
    uniform mat4 uMVP;
    out vec2 vCorner;
    void main() {
      vCorner = aCorner;
      gl_Position = uMVP * vec4(aGround + vec3(aCorner.x * 0.44, 0.018, aCorner.y * 0.37), 1.0);
    }`, `#version 300 es
    precision mediump float;
    in vec2 vCorner;
    out vec4 outColor;
    void main() {
      float alpha = 0.54 * (1.0 - smoothstep(0.06, 1.0, dot(vCorner, vCorner)));
      outColor = vec4(0.025, 0.020, 0.031, alpha);
    }`);
  const uContactMVP = gl.getUniformLocation(contactProg, "uMVP");

  setBoot(48, "Preparing textures…");
  await afterPaint();
  const texLayers = T.buildTextureLayers();
  const diffArrTex = T.createGLTextureArray(gl, texLayers, false);
  const propArrTex = T.createGLTextureArray(gl, texLayers, true);

  // Uniform handles
  const uW = {
    mvp: gl.getUniformLocation(worldProg, "uMVP"),
    off: gl.getUniformLocation(worldProg, "uOffset"),
    rot: gl.getUniformLocation(worldProg, "uRot"),
    diff: gl.getUniformLocation(worldProg, "uDiffArr"),
    prop: gl.getUniformLocation(worldProg, "uPropArr"),
    eye: gl.getUniformLocation(worldProg, "uEye"),
    sunDir: gl.getUniformLocation(worldProg, "uSunDir"),
    sunCol: gl.getUniformLocation(worldProg, "uSunCol"),
    skyTop: gl.getUniformLocation(worldProg, "uSkyTop"),
    skyHor: gl.getUniformLocation(worldProg, "uSkyHorizon"),
    night: gl.getUniformLocation(worldProg, "uNightMix"),
    desat: gl.getUniformLocation(worldProg, "uDesat"),
    alpha: gl.getUniformLocation(worldProg, "uAlpha"),
    gaitL: gl.getUniformLocation(worldProg, "uGaitL"),
    gaitR: gl.getUniformLocation(worldProg, "uGaitR"),
    headPos: gl.getUniformLocation(worldProg, "uHeadPos"),
    headDir: gl.getUniformLocation(worldProg, "uHeadDir"),
    headOn: gl.getUniformLocation(worldProg, "uHeadOn")
  };
  const uWa = {
    mvp: gl.getUniformLocation(waterProg, "uMVP"),
    time: gl.getUniformLocation(waterProg, "uTime"),
    eye: gl.getUniformLocation(waterProg, "uEye"),
    sunDir: gl.getUniformLocation(waterProg, "uSunDir"),
    sunCol: gl.getUniformLocation(waterProg, "uSunCol"),
    skyTop: gl.getUniformLocation(waterProg, "uSkyTop"),
    skyHor: gl.getUniformLocation(waterProg, "uSkyHorizon"),
    night: gl.getUniformLocation(waterProg, "uNightMix"),
    desat: gl.getUniformLocation(waterProg, "uDesat")
  };
  const uSk = {
    invVP: gl.getUniformLocation(skyProg, "uInvVP"),
    eye: gl.getUniformLocation(skyProg, "uEye"),
    sunDir: gl.getUniformLocation(skyProg, "uSunDir"),
    sunCol: gl.getUniformLocation(skyProg, "uSunCol"),
    skyTop: gl.getUniformLocation(skyProg, "uSkyTop"),
    skyHor: gl.getUniformLocation(skyProg, "uSkyHorizon"),
    night: gl.getUniformLocation(skyProg, "uNightMix")
  };

  function makeVAO(vertsFloat32, parts = null) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, vertsFloat32, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, STRIDE, 32);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, STRIDE, 44);
    if (parts) {
      const rigBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, rigBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, parts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, false, 1, 0);
    }
    gl.bindVertexArray(null);
    return { vao, buf, count: vertsFloat32.length / W.FLOATS_PER_VERT };
  }

  function makePosOnlyVAO(vertsFloat32, comps = 3) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, vertsFloat32, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, comps, gl.FLOAT, false, comps * 4, 0);
    gl.bindVertexArray(null);
    return { vao, buf, count: vertsFloat32.length / comps };
  }

  setBoot(72, "Loading city models…");
  await afterPaint();
  const staticMesh = makeVAO(worldData.staticVerts);
  const ferrisMesh = makeVAO(worldData.ferrisVerts);
  const waterMesh = makePosOnlyVAO(worldData.waterVerts, 3);
  const skyMesh = makePosOnlyVAO(new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]), 2);

  const estateMeshes = worldData.ESTATES.map((house) => ({
    house, gate: makeVAO(house.gateVerts), cash: makeVAO(house.cashVerts)
  }));
  const character = window.LTACharacter;
  function makePerson(jacket, pants, role) {
    const rig = character.buildHumanoidRig(jacket, pants, role);
    return makeVAO(rig.verts, rig.parts);
  }
  const buildCar = window.LTACars.buildCarVerts;
  const bodyguardMesh = makePerson([0.24, 0.25, 0.29], [0.15, 0.16, 0.20], "guard");
  const playerMesh = makePerson([0.16, 0.24, 0.36], [0.16, 0.18, 0.24], "player");
  const copMesh = makePerson([0.12, 0.19, 0.38], [0.10, 0.15, 0.30], "police");
  const milMesh = makePerson([0.28, 0.36, 0.24], [0.24, 0.29, 0.20], "military");
  const policeCarMesh = makeVAO(buildCar([0.14, 0.16, 0.22], "police"));
  const fighterJetMesh = makeVAO(worldData.buildJetVerts("fighter"));
  const cargoJetMesh = makeVAO(worldData.buildJetVerts("cargo"));
  const heliPartsRaw = worldData.buildHeliParts();
  const heliMeshes = {
    body: makeVAO(heliPartsRaw.body),
    mainRotor: makeVAO(heliPartsRaw.mainRotor),
    tailRotor: makeVAO(heliPartsRaw.tailRotor),
    beam: makeVAO(heliPartsRaw.beam)
  };
  const civMeshes = worldData.CIV_SPAWNS.map((c) => makePerson(c.col, [0.18, 0.22, 0.30], "civ"));

  // Particle unit cube mesh (scaled cleanly or tiny shards!)
  function makeParticleMesh(size, col, emit = 0.8, tile = 14) {
    const h = size * 0.5;
    const a = [];
    const faces = [
      [[[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]], [0,0,1]],
      [[[h,-h,-h],[-h,-h,-h],[-h,h,-h],[h,h,-h]], [0,0,-1]],
      [[[h,-h,h],[h,-h,-h],[h,h,-h],[h,h,h]], [1,0,0]],
      [[[-h,-h,-h],[-h,-h,h],[-h,h,h],[-h,h,-h]], [-1,0,0]],
      [[[-h,h,h],[h,h,h],[h,h,-h],[-h,h,-h]], [0,1,0]],
      [[[-h,-h,-h],[h,-h,-h],[h,-h,h],[-h,-h,h]], [0,-1,0]]
    ];
    for (const [pts, n] of faces) {
      const uv = [[0,1],[1,1],[1,0],[0,0]];
      [0,1,2,0,2,3].forEach((idx, k) => {
        const p = pts[idx], u = uv[idx];
        a.push(p[0],p[1],p[2], n[0],n[1],n[2], u[0],u[1], col[0],col[1],col[2], tile, emit, 1.0);
      });
    }
    return makeVAO(new Float32Array(a));
  }
  const fxGlassMesh = makeParticleMesh(0.12, [0.72, 0.92, 1.0], 0.5, 14);
  const fxFlameMesh = makeParticleMesh(0.16, [1.0, 0.68, 0.22], 1.6, 14);
  const fxSmokeMesh = makeParticleMesh(0.32, [0.76, 0.78, 0.82], 0.1, 5);
  const fxSplashMesh = makeParticleMesh(0.22, [0.75, 0.92, 1.0], 0.4, 5);

  // ---- Audio Manifest & Procedural WebAudio Synth [M04] ----
  const AUDIO_MANIFEST = {
    lta_logo_sting: "assets/audio/lta_logo_sting.ogg",
    loading_ambience: "assets/audio/loading_ambience.ogg",
    ui_select: "assets/audio/ui_select.ogg",
    ui_confirm: "assets/audio/ui_confirm.ogg",
    engine_idle: "assets/audio/engine_idle.ogg",
    engine_acceleration: "assets/audio/engine_acceleration.ogg",
    vehicle_entry: "assets/audio/vehicle_entry.ogg",
    vehicle_exit: "assets/audio/vehicle_exit.ogg",
    police_siren: "assets/audio/police_siren.ogg",
    helicopter_rotor: "assets/audio/helicopter_rotor.ogg",
    wasted_sound: "assets/audio/wasted_sound.ogg"
  };

  let audioCtx = null, audioUnlocked = false, logoStingPlayed = false;
  let masterVol = 0.80, musicVol = 0.65, sfxVol = 0.85;
  let sirenTimer = 0, sirenHi = false, rotorTimer = 0, engineTimer = 0, ambTimer = 0;

  function unlockAudio() {
    try {
      if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      if (audioCtx) {
        audioUnlocked = true;
        if (!logoStingPlayed) { logoStingPlayed = true; playCue("lta_logo_sting"); }
      }
    } catch {}
  }

  function playSynth(freqs, dur, isMusic = false, wave = "sine", volMul = 0.12) {
    if (!audioUnlocked || !audioCtx || masterVol <= 0.01) return;
    const gainLvl = masterVol * (isMusic ? musicVol : sfxVol) * volMul;
    if (gainLvl <= 0.002) return;
    try {
      const now = audioCtx.currentTime, step = dur / Math.max(1, freqs.length);
      freqs.forEach((hz, idx) => {
        const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
        osc.type = wave; osc.frequency.value = hz;
        g.gain.setValueAtTime(0.0005, now + idx * step);
        g.gain.linearRampToValueAtTime(gainLvl, now + idx * step + Math.min(0.02, step * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0005, now + (idx + 1) * step);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now + idx * step); osc.stop(now + (idx + 1) * step);
      });
    } catch {}
  }

  function playCue(name) {
    switch (name) {
      case "lta_logo_sting": playSynth([261.63, 329.63, 392.0, 523.25], 0.55, true, "triangle", 0.14); break;
      case "loading_ambience": playSynth([196.0, 246.94, 293.66], 1.1, true, "sine", 0.05); break;
      case "ui_select": playSynth([540], 0.05, false, "sine", 0.08); break;
      case "ui_confirm": playSynth([440, 660], 0.10, false, "triangle", 0.10); break;
      case "glass_break": playSynth([1850, 1280, 920, 640], 0.16, false, "sawtooth", 0.13); break;
      case "vehicle_entry": playSynth([180, 120, 290], 0.14, false, "triangle", 0.13); break;
      case "vehicle_exit": playSynth([240, 140], 0.11, false, "triangle", 0.12); break;
      case "police_siren": playSynth([sirenHi ? 820 : 620], 0.30, false, "sine", 0.07); sirenHi = !sirenHi; break;
      case "helicopter_rotor": playSynth([62, 46], 0.10, false, "triangle", 0.08); break;
      case "gunshot": playSynth([420, 150, 75], 0.09, false, "sawtooth", 0.15); break;
      case "punch": playSynth([190, 95], 0.08, false, "triangle", 0.14); break;
      case "stunt_bonus": playSynth([523.25, 659.25, 783.99, 1046.5], 0.35, true, "triangle", 0.14); break;
      case "alarm_5star": playSynth([880, 440, 880, 440], 0.42, false, "sawtooth", 0.12); break;
      case "wasted_sound": playSynth([311.13, 246.94, 185.0], 0.45, false, "sawtooth", 0.11); break;
    }
  }

  // ---- Matrix & Math Utilities ----
  function mat4Persp(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,2 * far * near * nf,0]);
  }
  function mat4Look(eye, tgt, up) {
    let zx = eye[0] - tgt[0], zy = eye[1] - tgt[1], zz = eye[2] - tgt[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    let yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx*eye[0]+xy*eye[1]+xz*eye[2]), -(yx*eye[0]+yy*eye[1]+yz*eye[2]), -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1
    ]);
  }
  function mat4Mul(a, b) {
    const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      o[j * 4 + i] = a[i] * b[j * 4] + a[i + 4] * b[j * 4 + 1] + a[i + 8] * b[j * 4 + 2] + a[i + 12] * b[j * 4 + 3];
    }
    return o;
  }
  function mat4Inv(m) {
    const inv = new Float32Array(16);
    inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];
    inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];
    inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];
    inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];
    let det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
    if (Math.abs(det) < 1e-8) return m;
    det = 1 / det;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }
  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * Math.min(1, t);

  // ---- Dynamic Entities & Game State ----
  let gameState = "LOADING"; // LOADING | MENU | PLAYING | PAUSED | WASTED | RESPAWNING

  let timePreset = "DUSK", timeCycle = 0.68; // DUSK | DAY | NIGHT | DYNAMIC
  let gpsTarget = null, gpsRoute = null, gpsOrigin = null, nextReplan = 0;
  let fullMapOpen = false, controlMode = "BOTH", padLayout = "ARROW", diagEnabled = false;
  let camYaw = -0.35, camPitch = -0.22, manualOrbitTimer = 0, sensitivity = 0.0028;
  let camLookCur = [-24, 1.5, 22], actualCamDist = 5.0, camHeightCur = 1.5;
  let respawnGraceTimer = 0, wastedCooldown = 0, autoRespawnTimer = 0;
  let hurtTimer = 0, attackCooldown = 0, baseAlertCooldown = 0;

  let player = {
    name: "Nolan Hayes",
    x: -24, y: 0.06, z: 22, vy: 0, yaw: Math.PI * 0.8, grounded: true, swimming: false,
    hp: 100, maxHp: 100, cash: 1500, hasRifle: false,
    drivingCar: null, flyingJet: null
  };

  let wanted = 0, milLockedTriggered = false;
  let activeCutscene = null; // { type, timer, dur, caption, camEye, camLook, onDone }
  const particles = []; // { x,y,z,vx,vy,vz,life,maxLife,mesh }

  // Build dynamic actor arrays from worldData
  const trafficCars = worldData.CAR_SPAWNS.map((sp) => {
    const mesh = makeVAO(buildCar(sp.col, sp.kind));
    if (sp.parked) {
      return {
        id: sp.id, name: sp.name, kind: sp.kind, mesh, isParked: true, aiActive: false, occupied: false, owned: false,
        homeX: sp.x, homeZ: sp.z, homeYaw: sp.yaw,
        x: sp.x, y: W.groundHeight(sp.x, sp.z), z: sp.z, vy: 0, yaw: sp.yaw,
        pitchLean: 0, rollLean: 0, speed: 0, cruise: 0, state: "PARKED", grounded: true, vis: false
      };
    }
    const pts = sp.route, idx = sp.idx % pts.length, nxt = (idx + 1) % pts.length;
    const sx = pts[idx][0], sz = pts[idx][1];
    return {
      id: sp.id, kind: sp.kind, mesh, isParked: false, aiActive: true, occupied: false, owned: false,
      pts, startIdx: idx, wi: nxt,
      x: sx, y: W.groundHeight(sx, sz), z: sz, vy: 0,
      yaw: Math.atan2(pts[nxt][0] - sx, pts[nxt][1] - sz),
      pitchLean: 0, rollLean: 0, speed: 9.0, cruise: sp.kind === "coupe" ? 11.5 : 9.2,
      state: "CRUISE", grounded: true, vis: false
    };
  });

  const policeCars = [0, 1, 2, 3].map((i) => ({
    id: "P_CAR_" + (i + 1), active: false, x: -130, y: 0.06, z: -90 - i * 18, yaw: 0, speed: 0, pitchLean: 0, rollLean: 0, state: "standby"
  }));

  const jets = worldData.JET_SPAWNS.map((j) => ({
    id: j.id, name: j.name, kind: j.kind,
    mesh: j.kind === "cargo" ? cargoJetMesh : fighterJetMesh,
    homeX: j.x, homeZ: j.z, homeYaw: j.yaw,
    x: j.x, y: W.groundHeight(j.x, j.z), z: j.z,
    yaw: j.yaw, pitch: 0, roll: 0, speed: 0, occupied: false, airborne: false
  }));

  const police = worldData.POLICE_SPAWNS.map((p, i) => ({
    id: p.id, pts: p.pts, wi: 1 % p.pts.length, x: p.pts[0][0], z: p.pts[0][1],
    yaw: 0, hp: 100, alive: true, shootTimer: 0.8 + i * 0.25, state: "patrol", anim: i
  }));

  const soldiers = worldData.SOLDIER_SPAWNS.map((s, i) => ({
    id: s.id, homeX: s.x, homeZ: s.z, x: s.x, z: s.z, yaw: Math.PI * 0.5,
    hp: 100, alive: true, shootTimer: 0.4 + (i % 3) * 0.3, anim: i
  }));

  const civilians = worldData.CIV_SPAWNS.map((c, i) => ({
    pts: c.pts, wi: 1 % c.pts.length, x: c.pts[0][0], z: c.pts[0][1],
    mesh: civMeshes[i], speed: 1.65, wait: 0, yaw: 0, anim: i
  }));

  const heli = {
    active: false, leaving: false, x: 165, y: 12.5, z: -165, yaw: 0, orbitAngle: 0, rotorYaw: 0
  };

  setBoot(90, "Connecting controls…");
  await afterPaint();

  // ---- Input State ----
  let keys = {};
  const vDirPointers = { up: new Set(), down: new Set(), left: new Set(), right: new Set() };
  const vRunPointers = new Set();
  const vDriveLeft = new Set(), vDriveRight = new Set(), vDriveAccel = new Set(), vDriveBrake = new Set();
  const vPitchUp = new Set(), vPitchDown = new Set();
  let jumpQueued = false, dragging = false, dragMoved = false, lastMouseX = 0, lastMouseY = 0;

  // ---- UI Elements ----
  const titleOverlay = document.getElementById("title-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const fullMapOverlay = document.getElementById("fullmap-overlay");
  const mapButton = document.getElementById("btn-map-hud");
  const crestmontPin = document.getElementById("gps-crestmont-pin");
  const crestmontButton = document.getElementById("gps-crestmont");
  const controlsHint = document.getElementById("controls-hint");
  const wastedOverlay = document.getElementById("wasted-overlay");
  const respawnFade = document.getElementById("respawn-fade");
  const hud = document.getElementById("hud");
  const zoneBadge = document.getElementById("zone-badge");
  const pauseBtn = document.getElementById("hud-pause-btn");
  const timeBtn = document.getElementById("btn-time-mode");
  const ctrlModeBtn = document.getElementById("btn-ctrl-mode");
  const touchControlsEl = document.getElementById("touch-controls");
  const padLayoutBtn = document.getElementById("pad-layout-btn");
  const dpadEl = document.getElementById("virtual-dpad");
  const driveSteerEl = document.getElementById("drive-steer-pad");
  const footActionsEl = document.getElementById("foot-actions");
  const driveActionsEl = document.getElementById("drive-actions");
  const pitchUpBtn = document.getElementById("v-pitch-up");
  const pitchDownBtn = document.getElementById("v-pitch-down");
  const interactBtn = document.getElementById("btn-interact");
  const buy1Btn = document.getElementById("btn-buy-1");
  const buy2Btn = document.getElementById("btn-buy-2");
  const wantedSub = document.getElementById("wanted-sub");
  const stars = [1, 2, 3, 4, 5].map((i) => document.getElementById("star" + i));
  const hpFill = document.getElementById("hp-fill");
  const hpText = document.getElementById("hp-text");
  const cashBadge = document.getElementById("cash-badge");
  const weaponBadge = document.getElementById("weapon-badge");
  const hurtFlash = document.getElementById("hurt-flash");
  const cutCaption = document.getElementById("cut-caption");
  const toastEl = document.getElementById("toast");
  const promptEl = document.getElementById("prompt");
  const speedBadge = document.getElementById("speed-badge");
  const trafficDiagEl = document.getElementById("traffic-diag");
  const minimapCanvas = document.getElementById("minimap-canvas");
  const fullMapCanvas = document.getElementById("fullmap-canvas");
  const gpsStatus = document.getElementById("gps-map-status");
  const gpsHud = document.getElementById("gps-hud");
  const gpsClear = document.getElementById("gps-clear");
  const signContainer = document.getElementById("signs");

  const signDomEls = worldData.signs.map((s) => {
    const el = document.createElement("div");
    el.className = "world-sign";
    el.textContent = s.text;
    signContainer.appendChild(el);
    return { el, x: s.x, y: s.y, z: s.z };
  });

  function showToast(msg, dur = 3.2) {
    toastEl.textContent = msg;
    toastEl.style.display = "block";
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.style.display = "none"; }, dur * 1000);
  }

  function clearInputs() {
    keys = {};
    jumpQueued = false;
    dragging = false;
    Object.values(vDirPointers).forEach((s) => s.clear());
    vRunPointers.clear();
    vDriveLeft.clear(); vDriveRight.clear(); vDriveAccel.clear(); vDriveBrake.clear();
    vPitchUp.clear(); vPitchDown.clear();
    document.querySelectorAll(".active").forEach((el) => {
      if (el.id !== "btn-close-map") el.classList.remove("active");
    });
  }

  function syncHudControls() {
    const inVeh = Boolean(player.drivingCar || player.flyingJet);
    const inJet = Boolean(player.flyingJet);
    const hideTouch = (controlMode === "KEYBOARD" || activeCutscene || fullMapOpen);
    touchControlsEl.style.display = hideTouch ? "none" : "block";
    dpadEl.style.display = inVeh ? "none" : "flex";
    footActionsEl.style.display = inVeh ? "none" : "flex";
    driveSteerEl.style.display = inVeh ? "flex" : "none";
    driveActionsEl.style.display = inVeh ? "flex" : "none";
    pitchUpBtn.style.display = inJet ? "inline-flex" : "none";
    pitchDownBtn.style.display = inJet ? "inline-flex" : "none";
    document.getElementById("btn-exit-car").textContent = inJet ? "EJECT JET [E]" : "EXIT CAR [E]";
    const hint = inVeh ? "↑ Accelerate · ↓ Brake · ← → Steer · E Exit" : "↑ ↓ ← → Move · E Interact · Tap Map for GPS";
    if (controlsHint.textContent !== hint) controlsHint.textContent = hint;
    speedBadge.style.display = (gameState === "PLAYING" && inVeh && !activeCutscene) ? "block" : "none";
    ctrlModeBtn.textContent = "Controls: " + controlMode;
  }

  function syncStatsUI() {
    const pct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    hpFill.style.width = pct + "%";
    hpFill.style.background = pct > 50 ? "linear-gradient(90deg, #27ae60, #58d68d)" : (pct > 25 ? "#e67e22" : "#e74c3c");
    hpText.textContent = Math.max(0, Math.round(player.hp));
    cashBadge.textContent = "$" + player.cash.toLocaleString("en-US");
    weaponBadge.textContent = player.hasRifle ? "TACTICAL RIFLE" : "FISTS";
  }

  function setWanted(lv) {
    wanted = Math.max(0, Math.min(5, lv));
    stars.forEach((s, idx) => {
      s.setAttribute("fill", wanted >= idx + 1 ? "#ffd12e" : "rgba(75,90,115,0.45)");
    });
    wantedSub.style.display = wanted > 0 ? "inline-block" : "none";
    const labels = [
      "",
      "1★ POLICE PURSUIT",
      "2★ INTERCEPTOR CHASE",
      "3★ POLICE & HELICOPTER",
      "4★ TACTICAL SWARM",
      "5★ MILITARY LOCKDOWN"
    ];
    wantedSub.textContent = labels[wanted] || "";

    // Activate ground officers & police interceptors scaled by wanted stars
    police.forEach((p, idx) => {
      if (!p.alive) return;
      p.state = wanted > 0 && (wanted >= 2 || idx === 0) ? "pursue" : "patrol";
    });
    const desiredCruisers = wanted === 0 ? 0 : Math.min(4, wanted);
    policeCars.forEach((pc, idx) => {
      if (idx < desiredCruisers) {
        if (!pc.active) {
          const ang = idx * 1.6 + camYaw;
          pc.x = Math.max(-560, Math.min(560, player.x + Math.sin(ang) * (42 + idx * 14)));
          pc.z = Math.max(-560, Math.min(560, player.z + Math.cos(ang) * (42 + idx * 14)));
          if (!W.isLandSurface(pc.x, pc.z)) { pc.x = -24 + idx * 14; pc.z = -120; }
          pc.y = W.groundHeight(pc.x, pc.z);
          pc.speed = 10;
          pc.state = "chase";
        }
        pc.active = true;
      } else {
        pc.active = false;
        pc.state = "standby";
      }
    });

    // 3★..5★ Police Helicopter
    if (wanted >= 3) {
      if (!heli.active || heli.leaving) {
        heli.active = true; heli.leaving = false;
        const dh = Math.hypot(heli.x - player.x, heli.z - player.z);
        if (dh > 75 || dh < 18) {
          heli.x = player.x - Math.sin(camYaw - 0.35) * 44;
          heli.z = player.z - Math.cos(camYaw - 0.35) * 44;
          heli.y = player.y + 12.0;
        }
        heli.orbitAngle = Math.atan2(heli.z - player.z, heli.x - player.x);
      }
    } else if (heli.active) {
      heli.leaving = true;
    }
  }

  function setGameState(next) {
    gameState = next;
    if (next !== "PLAYING") clearInputs();
    bootOverlay.style.display = next === "LOADING" ? "grid" : "none";
    titleOverlay.style.display = next === "MENU" ? "flex" : "none";
    pauseOverlay.style.display = next === "PAUSED" ? "flex" : "none";
    wastedOverlay.style.display = next === "WASTED" ? "flex" : "none";
    hud.style.display = (next === "PLAYING" || next === "PAUSED") ? "block" : "none";
    pauseBtn.textContent = next === "PAUSED" ? "▶ RESUME" : "II PAUSE";
    pauseBtn.classList.toggle("paused", next === "PAUSED");
    syncHudControls();
  }

  function resetWorldActors() {
    clearDestination();
    player.drivingCar = null; player.flyingJet = null;
    player.x = -24; player.y = 0.06; player.z = 22; player.vy = 0; player.yaw = Math.PI * 0.85;
    player.hp = 100; player.maxHp = 100; player.grounded = true; player.swimming = false;
    camYaw = -0.38; camPitch = -0.22; manualOrbitTimer = 0;
    camLookCur = [player.x, player.y + 1.5, player.z]; actualCamDist = 5.0;
    activeCutscene = null; document.body.classList.remove("in-cutscene"); cutCaption.style.display = "none";
    milLockedTriggered = false;
    setWanted(0);
    syncStatsUI();

    trafficCars.forEach((c) => {
      c.occupied = false; c.owned = false; c.pitchLean = 0; c.rollLean = 0; c.vy = 0;
      if (c.isParked) {
        c.aiActive = false; c.x = c.homeX; c.z = c.homeZ; c.yaw = c.homeYaw; c.y = W.groundHeight(c.x, c.z); c.speed = 0; c.state = "PARKED";
      } else {
        c.aiActive = true;
        const ni = (c.startIdx + 1) % c.pts.length;
        c.x = c.pts[c.startIdx][0]; c.z = c.pts[c.startIdx][1]; c.wi = ni; c.y = W.groundHeight(c.x, c.z);
        c.yaw = Math.atan2(c.pts[ni][0] - c.x, c.pts[ni][1] - c.z); c.speed = 9.0; c.state = "CRUISE";
      }
    });
    jets.forEach((j) => {
      j.occupied = false; j.airborne = false; j.speed = 0; j.pitch = 0; j.roll = 0;
      j.x = j.homeX; j.z = j.homeZ; j.yaw = j.homeYaw; j.y = W.groundHeight(j.x, j.z);
    });
    soldiers.forEach((s) => { s.x = s.homeX; s.z = s.homeZ; s.hp = 100; s.alive = true; s.shootTimer = 0.5; });
    police.forEach((p) => { p.x = p.pts[0][0]; p.z = p.pts[0][1]; p.hp = 100; p.alive = true; p.state = "patrol"; });
    heli.active = false; heli.leaving = false;
    worldData.SHOPS.forEach((s) => { s.robbed = false; });
    worldData.BANKS.forEach((b) => { b.robbed = false; });
    for (const house of worldData.ESTATES) {
      if (!house.looted) {
        Object.assign(house.guard, { hp: 3, x: house.x, z: house.front + 3.25, yaw: 0, cooldown: 0, stagger: 0 });
        house.gate.open = false;
      }
    }
  }

  function spawnParticles(x, y, z, mesh, count, speedMul = 4.5, life = 0.85) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * speedMul,
        vy: Math.random() * speedMul * 0.85 + 0.8,
        vz: (Math.random() - 0.5) * speedMul,
        life, maxLife: life, mesh
      });
    }
  }

  function triggerWasted(reason) {
    if (gameState !== "PLAYING" || respawnGraceTimer > 0) return;
    activeCutscene = null; document.body.classList.remove("in-cutscene"); cutCaption.style.display = "none";
    if (player.drivingCar) { player.drivingCar.occupied = false; player.drivingCar = null; }
    if (player.flyingJet) { player.flyingJet.occupied = false; player.flyingJet = null; }
    wastedCooldown = 0.7; autoRespawnTimer = 5.0;
    playCue("wasted_sound");
    document.getElementById("wasted-reason").textContent = reason;
    setGameState("WASTED");
  }

  function respawnPlayer() {
    if (gameState !== "WASTED") return;
    setGameState("RESPAWNING");
    respawnFade.style.opacity = "1";
    setTimeout(() => {
      respawnGraceTimer = 2.0;
      resetWorldActors();
      setGameState("PLAYING");
      showToast("Discharged cleanly at Downtown Plaza!", 3.2);
      respawnFade.style.opacity = "0";
    }, 220);
  }

  // ---- Mini-Cutscenes (Bank Heist, Shop Robbery, Slow-Mo Stunt) ----
  function startCutscene(type, dur, caption, camStart, camTarget, onDone) {
    activeCutscene = { type, timer: 0, dur, caption, camStart, camTarget, onDone };
    document.body.classList.add("in-cutscene");
    cutCaption.textContent = caption;
    cutCaption.style.display = "block";
    syncHudControls();
  }
  function endCutscene() {
    if (!activeCutscene) return;
    const cb = activeCutscene.onDone;
    activeCutscene = null;
    document.body.classList.remove("in-cutscene");
    cutCaption.style.display = "none";
    syncHudControls();
    if (cb) cb();
  }

  // ---- Shops & Bank Interactions (Buy with [1]/[2], Rob/Heist with [E]) ----
  function nearestShopOrBank() {
    for (const b of worldData.BANKS) {
      if (Math.hypot(player.x - b.x, player.z - b.z) < 6.5) return { kind: "bank", item: b };
    }
    for (const s of worldData.SHOPS) {
      if (Math.hypot(player.x - s.triggerX, player.z - s.triggerZ) < 6.5) return { kind: "shop", item: s };
    }
    return null;
  }

  function handleShopBuy(slot) {
    if (gameState !== "PLAYING" || player.drivingCar || player.flyingJet) return;
    const near = nearestShopOrBank();
    if (!near || near.kind !== "shop") return;
    if (slot === 1) {
      if (player.cash < 50) { showToast("Need $50 for Energy Snack!", 2.2); return; }
      player.cash -= 50; player.hp = Math.min(player.maxHp, player.hp + 40);
      playCue("ui_confirm"); syncStatsUI();
      showToast("Bought Energy Snack (+40 HP, -$50)", 2.5);
    } else if (slot === 2) {
      if (player.cash < 450) { showToast("Need $450 for Tactical Rifle & Armor!", 2.2); return; }
      player.cash -= 450; player.hp = player.maxHp; player.hasRifle = true;
      playCue("ui_confirm"); syncStatsUI();
      showToast("Purchased Tactical Rifle + Full Armor (-$450)!", 3.0);
    }
  }

  // ---- Crestmont Heights: room-scale encounters on the continuous city map ----
  function estateInterior() {
    if (player.drivingCar || player.flyingJet) return null;
    return worldData.ESTATES.find((h) =>
      Math.abs(player.x - h.x) < h.w / 2 && player.z < h.front && player.z > h.z - h.d / 2
    ) || null;
  }

  function estatePorch() {
    return worldData.ESTATES.find((h) =>
      Math.abs(player.x - h.x) < 5.2 && player.z >= h.front && player.z < h.front + 7
    ) || null;
  }

  function canCollectEstateCash(house) {
    return house.gate.open && !house.looted && player.grounded
      && Math.hypot(player.x - house.cashX, player.z - house.cashZ) <= 1.95;
  }

  function stepEstateGuards(dt) {
    const porch = player.drivingCar || player.flyingJet ? null : estatePorch();
    for (const house of worldData.ESTATES) {
      const g = house.guard;
      g.cooldown = Math.max(0, g.cooldown - dt);
      g.stagger = Math.max(0, g.stagger - dt);
      if (house !== porch || !g.hp || g.stagger > 0 || !player.grounded) continue;
      const dx = player.x - g.x, dz = player.z - g.z, range = Math.hypot(dx, dz);
      g.yaw = Math.atan2(dx, dz);
      if (range > 1.65) {
        const speed = 2.7 * dt / range;
        g.x = Math.max(house.x - 2.5, Math.min(house.x + 2.5, g.x + dx * speed));
        g.z = Math.max(house.front + 1.1, Math.min(house.front + 4.3, g.z + dz * speed));
      } else if (g.cooldown === 0 && respawnGraceTimer <= 0) {
        g.cooldown = 1.2;
        player.hp = Math.max(0, player.hp - 10);
        hurtTimer = 0.34;
        syncStatsUI();
        if (player.hp === 0) triggerWasted("The Crestmont bodyguard stopped you.");
      }
    }
  }

  function sparWithEstateGuard() {
    const house = estatePorch(), g = house?.guard;
    if (!g?.hp) return false;
    attackCooldown = 0.42;
    playCue("punch");
    if (!player.grounded || Math.hypot(player.x - g.x, player.z - g.z) > 2.45) return true;
    g.hp--;
    g.stagger = 0.62;
    g.cooldown = Math.max(g.cooldown, 0.8);
    if (g.hp === 0) {
      house.gate.open = true;
      showToast("Bodyguard down. Walk through the open door at " + house.name + ".", 3.5);
    }
    return true;
  }

  // ---- Vehicle / Jet Entry, Theft (Glass Shatter!) & Combat ----
  function findNearestCarOrJet() {
    let bestJet = null, bdJ = 7.0;
    for (const j of jets) {
      if (j.occupied) continue;
      const d = Math.hypot(player.x - j.x, player.z - j.z);
      if (d < bdJ) { bdJ = d; bestJet = j; }
    }
    if (bestJet) return { type: "jet", obj: bestJet };
    let bestCar = null, bdC = 4.2;
    for (const c of trafficCars) {
      if (c.occupied) continue;
      const d = Math.hypot(player.x - c.x, player.z - c.z);
      if (d < bdC) { bdC = d; bestCar = c; }
    }
    return bestCar ? { type: "car", obj: bestCar } : null;
  }

  function handleInteract() {
    if (gameState !== "PLAYING" || activeCutscene || fullMapOpen) return;
    if (player.drivingCar) {
      const c = player.drivingCar;
      const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
      player.x = c.x - 2.3 * cy; player.z = c.z + 2.3 * sy;
      player.y = W.groundHeight(player.x, player.z); player.vy = 0;
      c.occupied = false; c.speed = 0; c.state = "PARKED";
      player.drivingCar = null;
      playCue("vehicle_exit"); syncHudControls();
      return;
    }
    if (player.flyingJet) {
      const j = player.flyingJet;
      const alt = j.y - W.groundHeight(j.x, j.z);
      j.occupied = false; player.flyingJet = null;
      player.x = j.x - 4.0; player.z = j.z; player.y = Math.max(0.1, j.y - 1.5);
      player.vy = alt > 6 ? -2.0 : 0; // Safe low parachute descent if airborne!
      if (j.airborne && j.y > 4) showToast("Ejected! Parachute deployed safely.", 2.8);
      playCue("vehicle_exit"); syncHudControls();
      return;
    }

    const house = estateInterior();
    if (house) {
      if (canCollectEstateCash(house)) {
        house.looted = true;
        player.cash += house.reward;
        syncStatsUI();
        playCue("ui_confirm");
        showToast(house.name + " • +$" + house.reward.toLocaleString("en-US"), 3.4);
      }
      return;
    }

    const porch = estatePorch();
    if (porch && !porch.gate.open) {
      handleFight();
      return;
    }

    // 1. Check Nearby Car or Military Jet
    const nearV = findNearestCarOrJet();
    if (nearV) {
      if (nearV.type === "jet") {
        const j = nearV.obj;
        j.occupied = true; player.flyingJet = j;
        playCue("vehicle_entry"); syncHudControls();
        showToast("Cockpit Entered: " + j.name + " — W Throttle • Space/ArrowDown Climb!", 3.8);
        if (wanted < 5) { setWanted(5); playCue("alarm_5star"); }
        return;
      }
      const c = nearV.obj;
      c.occupied = true; c.aiActive = false; c.state = "DRIVEN";
      player.drivingCar = c;
      if (!c.owned) {
        c.owned = true;
        playCue("glass_break");
        spawnParticles(c.x, c.y + 1.1, c.z, fxGlassMesh, 16, 4.8, 0.9);
        if (wanted < 2) setWanted(wanted + 1);
        showToast("Window shattered! Stole " + (c.name || c.id) + " (" + wanted + "★)", 3.0);
      } else {
        playCue("vehicle_entry");
      }
      syncHudControls();
      return;
    }

    // 2. Check Nearby Bank Vault or Shop Robbery Cutscene!
    const sb = nearestShopOrBank();
    if (sb && sb.kind === "bank") {
      if (sb.item.robbed) { showToast("Bank vault already looted!", 2.2); return; }
      sb.item.robbed = true;
      startCutscene("bank", 3.0, "BANK HEIST IN PROGRESS — CRACKING VAULT...", [sb.item.x - 16, 8, sb.item.z - 22], [sb.item.x, 7, sb.item.z + 10], () => {
        player.cash += sb.item.loot;
        syncStatsUI();
        setWanted(Math.max(wanted, 3));
        playCue("stunt_bonus");
        showToast("Bank Heist Complete! +$" + sb.item.loot.toLocaleString("en-US") + " (3★ Police Chopper!)", 4.0);
      });
      return;
    }
    if (sb && sb.kind === "shop") {
      if (sb.item.robbed) { showToast("Register empty — you can still buy [1] / [2]!", 2.2); return; }
      sb.item.robbed = true;
      startCutscene("shop", 2.2, "HOLDING UP " + sb.item.name + "...", [sb.item.x + 14, 5.5, sb.item.z - 16], [sb.item.x, 3.5, sb.item.z], () => {
        player.cash += sb.item.loot;
        syncStatsUI();
        setWanted(Math.max(wanted, 2));
        playCue("stunt_bonus");
        showToast("Robbed " + sb.item.name + "! +$" + sb.item.loot.toLocaleString("en-US") + " (" + wanted + "★)", 3.5);
      });
    }
  }

  function handleFight() {
    if (gameState !== "PLAYING" || activeCutscene || fullMapOpen || player.drivingCar || player.flyingJet) return;
    if (attackCooldown > 0 || estateInterior() || sparWithEstateGuard()) return;
    attackCooldown = player.hasRifle ? 0.22 : 0.36;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    if (player.hasRifle) {
      playCue("gunshot");
      spawnParticles(player.x + fx * 0.8, player.y + 1.3, player.z + fz * 0.8, fxFlameMesh, 4, 3.0, 0.18);
    } else {
      playCue("punch");
    }

    const maxRange = player.hasRifle ? 62.0 : 3.6;
    const dmg = player.hasRifle ? 55 : 42;
    let hitAny = false;
    const targets = soldiers.concat(police);
    for (const t of targets) {
      if (!t.alive) continue;
      const dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz);
      if (d <= maxRange && ((dx * fx + dz * fz) / Math.max(0.01, d) > 0.45 || d < 2.4)) {
        t.hp -= dmg;
        hitAny = true;
        spawnParticles(t.x, W.groundHeight(t.x, t.z) + 1.2, t.z, fxFlameMesh, 6, 4.0, 0.3);
        if (t.hp <= 0) {
          t.alive = false;
          player.cash += 250;
          if (!player.hasRifle && t.id.startsWith("MIL_")) {
            player.hasRifle = true;
            showToast("Neutralized guard! Picked up Tactical Rifle + $250!", 3.0);
          } else {
            showToast("Hostile down! +$250", 1.8);
          }
          if (wanted < 2 && t.id.startsWith("Patrol")) setWanted(2);
          syncStatsUI();
        }
        if (!player.hasRifle) break;
      }
    }
    if (!hitAny && player.hasRifle) {
      // Tracer visual spark forward
      spawnParticles(player.x + fx * 12, player.y + 1.2, player.z + fz * 12, fxFlameMesh, 2, 1.5, 0.2);
    }
  }

  // ---- Collision Helpers ----
  function resolveCircleCollisions(obj, rad) {
    let hit = false;
    for (const c of worldData.colliders) {
      if (c.open || (obj.y || 0) > c.maxY + 0.5) continue;
      const dx = obj.x - c.x, dz = obj.z - c.z;
      const hx = c.sx * 0.5 + rad, hz = c.sz * 0.5 + rad;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
        if (ox < oz) obj.x += dx >= 0 ? ox : -ox; else obj.z += dz >= 0 ? oz : -oz;
        hit = true;
      }
    }
    obj.x = Math.max(-628, Math.min(608, obj.x));
    obj.z = Math.max(-608, Math.min(608, obj.z));
    return hit;
  }

  // ---- UI Events & Key Bindings ----
  function cycleTimePreset() {
    const order = ["DUSK", "DAY", "NIGHT", "DYNAMIC"];
    timePreset = order[(order.indexOf(timePreset) + 1) % order.length];
    const icons = { DUSK: "🌆 DUSK [T]", DAY: "☀ DAY [T]", NIGHT: "🌙 NIGHT [T]", DYNAMIC: "⏱ DYNAMIC [T]" };
    timeBtn.textContent = icons[timePreset];
    document.getElementById("btn-cycle-time-menu").textContent = "SKY PRESET: " + timePreset;
    playCue("ui_select");
  }

  function toggleFullMap(force) {
    const show = force ?? !fullMapOpen;
    if (show === fullMapOpen) return;
    clearInputs();
    fullMapOpen = show;
    if (show) {
      fullMapOverlay.showModal();
      drawStrategicMap(fullMapCanvas, true);
    } else {
      fullMapOverlay.close();
      // The dialog normally restores the opener; use the HUD button if the opener was
      // a pause-menu control that became hidden before the dialog opened.
      if (document.activeElement === document.body) mapButton.focus({ preventScroll: true });
    }
    syncHudControls();
  }

  document.getElementById("btn-start").onclick = () => {
    unlockAudio();
    playCue("ui_confirm");
    setGameState("PLAYING");
    showToast("Use the arrows to move. Tap Map and choose Crestmont Heights to set a route.", 5);
  };
  document.getElementById("btn-cycle-time-menu").onclick = () => { unlockAudio(); cycleTimePreset(); };
  document.getElementById("btn-settings").onclick = () => { unlockAudio(); playCue("ui_select"); document.getElementById("title-card").style.display = "none"; document.getElementById("settings-card").style.display = "block"; };
  document.getElementById("btn-settings-back").onclick = () => { playCue("ui_select"); document.getElementById("settings-card").style.display = "none"; document.getElementById("title-card").style.display = "block"; };
  document.getElementById("vol-master").oninput = (e) => { masterVol = e.target.value / 100; };
  document.getElementById("vol-music").oninput = (e) => { musicVol = e.target.value / 100; };
  document.getElementById("vol-sfx").oninput = (e) => { sfxVol = e.target.value / 100; };
  pauseBtn.onclick = () => { unlockAudio(); playCue("ui_select"); if (gameState === "PLAYING") setGameState("PAUSED"); else if (gameState === "PAUSED") setGameState("PLAYING"); };
  document.getElementById("btn-resume").onclick = () => { playCue("ui_confirm"); setGameState("PLAYING"); };
  document.getElementById("btn-open-map-pause").onclick = () => { setGameState("PLAYING"); toggleFullMap(true); };
  document.getElementById("btn-restart").onclick = () => { playCue("ui_confirm"); resetWorldActors(); setGameState("PLAYING"); };
  document.getElementById("btn-title").onclick = () => { playCue("ui_select"); resetWorldActors(); setGameState("MENU"); };
  document.getElementById("btn-respawn").onclick = () => respawnPlayer();
  document.getElementById("minimap-wrap").onclick = () => { if (gameState === "PLAYING") toggleFullMap(); };
  mapButton.onclick = () => { if (gameState === "PLAYING") toggleFullMap(); };
  document.getElementById("btn-close-map").onclick = () => toggleFullMap(false);
  fullMapOverlay.addEventListener("cancel", (event) => {
    event.preventDefault();
    toggleFullMap(false);
  });
  function markCrestmontRoute(active) {
    for (const btn of [crestmontPin, crestmontButton]) btn.setAttribute("aria-pressed", String(active));
  }
  function clearDestination(message = "Choose Crestmont Heights or tap the map to set a route. GPS does not teleport you.") {
    gpsTarget = null; gpsRoute = null; gpsOrigin = null;
    gpsStatus.textContent = message;
    gpsHud.hidden = true;
    gpsClear.disabled = true;
    markCrestmontRoute(false);
  }

  function showGpsRoute() {
    const distance = gpsRoute ? (gpsRoute.meters >= 1000
      ? (gpsRoute.meters / 1000).toFixed(1) + " km"
      : Math.round(gpsRoute.meters) + " m") : "No land route from here";
    const label = gpsTarget.name + " · " + distance;
    gpsStatus.textContent = gpsRoute ? "Route set: " + label + ". Go back to follow the purple line." : label;
    gpsHud.textContent = "GPS  " + label;
    gpsHud.hidden = false;
    gpsClear.disabled = false;
  }

  function setDestination(x, z, name) {
    const route = findRoute(player, { x, z });
    if (!route) {
      gpsStatus.textContent = "No land route to that point. Choose a reachable spot.";
      return;
    }
    gpsTarget = { x, z, name };
    gpsRoute = route;
    markCrestmontRoute(name === worldData.CRESTMONT.name);
    gpsOrigin = { x: player.x, z: player.z };
    nextReplan = performance.now() + 900;
    showGpsRoute();
    drawStrategicMap(fullMapCanvas, true);
    playCue("ui_confirm");
  }

  function updateGps(now) {
    if (!gpsTarget || fullMapOpen || gameState !== "PLAYING") return;
    const dest = gpsRoute?.destination;
    if (dest && !player.flyingJet && !player.swimming &&
        Math.hypot(player.x - dest.x, player.z - dest.z) <= 12) {
      showToast("Arrived: " + gpsTarget.name, 2.4);
      clearDestination();
    } else if (now >= nextReplan && Math.hypot(player.x - gpsOrigin.x, player.z - gpsOrigin.z) >= 20) {
      gpsOrigin = { x: player.x, z: player.z };
      gpsRoute = findRoute(player, gpsTarget);
      nextReplan = now + 900;
      showGpsRoute();
    }
  }

  const landmarks = [
    ["plaza", -24, 22, "Downtown Plaza"],
    ["bank", worldData.BANKS[0].x, worldData.BANKS[0].z, "National Bank"],
    ["shop", worldData.SHOPS[0].triggerX, worldData.SHOPS[0].triggerZ, "24/7 Plaza Market"],
    ["arena", 296, -15, "Bayfront Arena & Pier"],
    ["crestmont", worldData.CRESTMONT.x, worldData.CRESTMONT.z, worldData.CRESTMONT.name],
    ["mil", -256, 333, "Fort Westhaven Gate"]
  ];
  for (const [id, x, z, name] of landmarks) {
    document.getElementById("gps-" + id).onclick = () => setDestination(x, z, name);
  }
  const crestmont = worldData.CRESTMONT;
  crestmontPin.style.left = (50 + crestmont.x / navigation.MAP_SPAN * 100) + "%";
  crestmontPin.style.top = (50 + crestmont.z / navigation.MAP_SPAN * 100) + "%";
  crestmontPin.onclick = () => setDestination(crestmont.x, crestmont.z, crestmont.name);
  gpsClear.onclick = () => {
    clearDestination();
    drawStrategicMap(fullMapCanvas, true);
    crestmontButton.focus();
  };
  fullMapCanvas.onclick = (event) => {
    const rect = fullMapCanvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - fullMapCanvas.clientLeft) / fullMapCanvas.clientWidth * fullMapCanvas.width;
    const y = (event.clientY - rect.top - fullMapCanvas.clientTop) / fullMapCanvas.clientHeight * fullMapCanvas.height;
    const target = navigation.pixelToWorld(x, y, fullMapCanvas.width, fullMapCanvas.height);
    setDestination(target.x, target.z, "Custom waypoint");
  };
  timeBtn.onclick = () => cycleTimePreset();
  ctrlModeBtn.onclick = () => {
    const m = ["BOTH", "TOUCH", "KEYBOARD"];
    controlMode = m[(m.indexOf(controlMode) + 1) % m.length];
    syncHudControls();
  };
  padLayoutBtn.onclick = () => {
    padLayout = padLayout === "ARROW" ? "WASD" : "ARROW";
    padLayoutBtn.textContent = padLayout + " PAD";
    document.getElementById("v-up").textContent = padLayout === "ARROW" ? "↑" : "W";
    document.getElementById("v-left").textContent = padLayout === "ARROW" ? "←" : "A";
    document.getElementById("v-down").textContent = padLayout === "ARROW" ? "↓" : "S";
    document.getElementById("v-right").textContent = padLayout === "ARROW" ? "→" : "D";
  };

  function bindHold(el, setRef) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); unlockAudio(); setRef.add(e.pointerId); el.classList.add("active"); });
    const end = (e) => { setRef.delete(e.pointerId); if (!setRef.size) el.classList.remove("active"); };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  }
  bindHold(document.getElementById("v-up"), vDirPointers.up);
  bindHold(document.getElementById("v-down"), vDirPointers.down);
  bindHold(document.getElementById("v-left"), vDirPointers.left);
  bindHold(document.getElementById("v-right"), vDirPointers.right);
  bindHold(document.getElementById("btn-run"), vRunPointers);
  bindHold(document.getElementById("v-steer-left"), vDriveLeft);
  bindHold(document.getElementById("v-steer-right"), vDriveRight);
  bindHold(document.getElementById("v-accel"), vDriveAccel);
  bindHold(document.getElementById("v-brake"), vDriveBrake);
  bindHold(pitchUpBtn, vPitchUp);
  bindHold(pitchDownBtn, vPitchDown);
  document.getElementById("btn-jump").onclick = (e) => { e.stopPropagation(); unlockAudio(); jumpQueued = true; };
  document.getElementById("btn-fight").onclick = (e) => { e.stopPropagation(); unlockAudio(); handleFight(); };
  interactBtn.onclick = (e) => { e.stopPropagation(); unlockAudio(); handleInteract(); };
  document.getElementById("btn-exit-car").onclick = (e) => { e.stopPropagation(); unlockAudio(); handleInteract(); };
  buy1Btn.onclick = (e) => { e.stopPropagation(); unlockAudio(); handleShopBuy(1); };
  buy2Btn.onclick = (e) => { e.stopPropagation(); unlockAudio(); handleShopBuy(2); };

  canvas.addEventListener("mousedown", (e) => {
    unlockAudio();
    if (gameState !== "PLAYING" || fullMapOpen || activeCutscene) return;
    if (e.button === 0) { dragging = true; dragMoved = false; lastMouseX = e.clientX; lastMouseY = e.clientY; }
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging || gameState !== "PLAYING") return;
    const dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
    if (Math.hypot(dx, dy) > 3) dragMoved = true;
    camYaw -= dx * sensitivity * 1.4;
    camPitch = Math.max(-0.75, Math.min(0.45, camPitch - dy * sensitivity * 1.4));
    manualOrbitTimer = 2.0;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
  });
  window.addEventListener("mouseup", (e) => {
    if (dragging && !dragMoved && e.button === 0 && gameState === "PLAYING" && !fullMapOpen) handleFight();
    dragging = false;
  });

  window.addEventListener("keydown", (e) => {
    if (fullMapOpen) return; // Leave Space, Enter, Tab, and Escape to the native map dialog.
    const nativeControl = e.target instanceof HTMLElement && e.target.matches("button, input, select, textarea");
    if (nativeControl && (e.code === "Space" || e.code === "Enter")) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    unlockAudio();
    if (gameState === "PLAYING" && ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault();
    if (e.repeat && ["Escape","KeyT","KeyE","Digit1","Digit2"].includes(e.code)) return;
    keys[e.code] = true;
    if (e.code === "Escape") {
      if (gameState === "PLAYING") setGameState("PAUSED");
      else if (gameState === "PAUSED") setGameState("PLAYING");
    } else if (e.code === "KeyT" && gameState === "PLAYING") {
      cycleTimePreset();
    } else if (e.code === "KeyE" && gameState === "PLAYING") {
      handleInteract();
    } else if (e.code === "Digit1" && gameState === "PLAYING") {
      handleShopBuy(1);
    } else if (e.code === "Digit2" && gameState === "PLAYING") {
      handleShopBuy(2);
    } else if (e.code === "Space" && gameState === "WASTED" && wastedCooldown <= 0) {
      respawnPlayer();
    } else if ((e.code === "Space" || e.code === "Enter") && activeCutscene) {
      endCutscene();
    } else if (e.code === "F6" && gameState === "PLAYING") {
      setWanted(1); showToast("Debug: 1★ Police Pursuit", 2.0);
    } else if (e.code === "F7" && gameState === "PLAYING") {
      const nxt = wanted < 2 ? 2 : (wanted < 5 ? wanted + 1 : 5);
      setWanted(nxt); showToast("Debug: " + nxt + "★ Wanted!", 2.2);
    } else if (e.code === "F8" && gameState === "PLAYING") {
      setWanted(0); milLockedTriggered = false; showToast("Debug: Wanted Cleared", 2.0);
    } else if (e.code === "F9" && gameState === "PLAYING") {
      diagEnabled = !diagEnabled; trafficDiagEl.style.display = diagEnabled ? "block" : "none";
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
  window.addEventListener("blur", clearInputs);

  const standingGait = character.createGait();
  const movingHumans = [player, ...civilians, ...police, ...soldiers, ...worldData.ESTATES.map(house => house.guard)];
  for (const actor of movingHumans) {
    actor.gait = character.createGait();
    actor.gaitX = actor.x;
    actor.gaitZ = actor.z;
  }
  const contactPoints = new Float32Array(movingHumans.length * 3);
  const contactMesh = makePosOnlyVAO(new Float32Array([-1,-1, -1,1, 1,-1, 1,1]), 2);
  const contactBuffer = gl.createBuffer();
  gl.bindVertexArray(contactMesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, contactBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, contactPoints.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);

  function updateHumanGaits(dt) {
    for (const actor of movingHumans) {
      const distance = Math.hypot(actor.x - actor.gaitX, actor.z - actor.gaitZ) || 0;
      actor.gaitX = actor.x;
      actor.gaitZ = actor.z;
      const walking = actor === player
        ? player.grounded && !player.swimming && !player.drivingCar && !player.flyingJet && !activeCutscene
        : actor.alive !== false && actor.hp !== 0;
      const running = actor === player
        ? Boolean(keys.ShiftLeft || keys.ShiftRight || vRunPointers.size)
        : distance > 4.2 * dt;
      character.stepGait(actor.gait, dt, distance, running, walking);
    }
  }

  // ---- Step Simulation ----
  function stepPlayer(dt) {
    if (player.drivingCar) { stepDriving(dt); return; }
    if (player.flyingJet) { stepJet(dt); return; }

    // Walking / Running / Swimming Physics
    let f = (keys.KeyW || keys.ArrowUp || vDirPointers.up.size ? 1 : 0) - (keys.KeyS || keys.ArrowDown || vDirPointers.down.size ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight || vDirPointers.right.size ? 1 : 0) - (keys.KeyA || keys.ArrowLeft || vDirPointers.left.size ? 1 : 0);
    const len = Math.hypot(f, r);
    const sF = -Math.sin(camYaw), sR = Math.cos(camYaw);
    const cF = -Math.cos(camYaw), cR = -Math.sin(camYaw);

    const gh = W.groundHeight(player.x, player.z);
    player.swimming = gh < -0.5;
    const isRun = Boolean(keys.ShiftLeft || keys.ShiftRight || vRunPointers.size);
    const maxSpd = player.swimming ? 4.4 : (isRun ? 9.2 : 5.4);

    if (len > 0.01) {
      f /= len; r /= len;
      const wx = sF * f + sR * r, wz = cF * f + cR * r;
      player.x += wx * maxSpd * dt; player.z += wz * maxSpd * dt;
      player.yaw = lerpAngle(player.yaw, Math.atan2(wx, wz), dt * 11);
      if (manualOrbitTimer <= 0 && !dragging) camYaw = lerpAngle(camYaw, player.yaw + Math.PI, dt * 2.2);
      if (player.swimming && Math.random() < dt * 8) spawnParticles(player.x, -1.52, player.z, fxSplashMesh, 2, 2.5, 0.55);
    }
    resolveCircleCollisions(player, 0.42);

    const groundAfter = W.groundHeight(player.x, player.z);
    const targetFloor = groundAfter < -0.5 ? -1.15 : groundAfter;
    if ((keys.Space || jumpQueued) && player.grounded && !player.swimming) {
      player.vy = 6.8; player.grounded = false;
    }
    jumpQueued = false;
    player.vy -= (player.swimming ? 6.0 : 18.5) * dt;
    player.y += player.vy * dt;
    if (player.y <= targetFloor) {
      player.y = targetFloor; player.vy = 0; player.grounded = true;
    }

    // Military Base Instant 5★ Breach Trigger!
    if (W.inMilitaryBase(player.x, player.z) && !milLockedTriggered) {
      milLockedTriggered = true;
      setWanted(5);
      playCue("alarm_5star");
      showToast("RESTRICTED MILITARY BASE — 5★ LETHAL FORCE AUTHORIZED!", 4.5);
    }

    // Prompt Update
    const house = estateInterior(), porch = estatePorch();
    if (house || porch) {
      const pickup = Boolean(house && canCollectEstateCash(house));
      const guard = Boolean(porch && !porch.gate.open);
      promptEl.textContent = house
        ? (house.looted ? house.name + " • CASH COLLECTED" : pickup
          ? house.name + " • [E] COLLECT $" + house.reward.toLocaleString("en-US")
          : house.name + " • WALK TO THE TABLE")
        : porch.name + (porch.gate.open ? " • WALK THROUGH THE DOOR" : " • [E] FIGHT BODYGUARD");
      promptEl.style.display = "inline-block";
      interactBtn.textContent = guard ? "FIGHT GUARD [E]" : "COLLECT CASH [E]";
      interactBtn.style.display = pickup || guard ? "inline-flex" : "none";
      buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
      return;
    }
    const nearV = findNearestCarOrJet();
    const nearSB = nearestShopOrBank();
    if (nearV) {
      promptEl.textContent = nearV.type === "jet" ? "PRESS [E] TO STEAL " + nearV.obj.name.toUpperCase() : "PRESS [E] TO ENTER " + (nearV.obj.name || "VEHICLE").toUpperCase();
      promptEl.style.display = "inline-block";
      interactBtn.textContent = nearV.type === "jet" ? "STEAL JET [E]" : "ENTER CAR [E]";
      interactBtn.style.display = "inline-flex";
      buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
    } else if (nearSB) {
      if (nearSB.kind === "bank") {
        promptEl.textContent = "WESTHAVEN BANK — PRESS [E] TO START HEIST ($25,000)";
        interactBtn.textContent = "ROB BANK [E]";
        buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
      } else {
        promptEl.textContent = nearSB.item.name + " — [1] SNACK ($50) • [2] RIFLE ($450) • [E] ROB";
        interactBtn.textContent = "ROB SHOP [E]";
        buy1Btn.style.display = "inline-flex"; buy2Btn.style.display = "inline-flex";
      }
      promptEl.style.display = "inline-block";
      interactBtn.style.display = "inline-flex";
    } else {
      promptEl.style.display = "none";
      interactBtn.style.display = "none";
      buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
    }
  }

  function stepDriving(dt) {
    promptEl.style.display = "none"; interactBtn.style.display = "none"; buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
    const c = player.drivingCar;
    const accel = (keys.KeyW || keys.ArrowUp || vDriveAccel.size) ? 1 : 0;
    const brake = (keys.KeyS || keys.ArrowDown || vDriveBrake.size) ? 1 : 0;
    const steer = ((keys.KeyD || keys.ArrowRight || vDriveRight.size) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft || vDriveLeft.size) ? 1 : 0);
    const drift = Boolean(keys.Space);

    const topSpd = c.kind === "coupe" ? 26.5 : 22.0;
    let accelRate = 0;
    if (drift && Math.abs(c.speed) > 1) {
      c.speed -= Math.sign(c.speed) * 14 * dt;
      if (Math.random() < dt * 24) spawnParticles(c.x, c.y + 0.2, c.z, fxSmokeMesh, 2, 2.2, 0.5);
    } else if (accel) {
      const r = c.speed < 0 ? 34 : 20;
      c.speed = Math.min(topSpd, c.speed + r * dt);
      accelRate = 1;
    } else if (brake) {
      const r = c.speed > 0 ? 32 : 14;
      c.speed = Math.max(-9.0, c.speed - r * dt);
      accelRate = -1;
    } else {
      c.speed = Math.abs(c.speed) < 0.2 ? 0 : c.speed - Math.sign(c.speed) * 7.5 * dt;
    }

    if (Math.abs(c.speed) > 0.4 && steer !== 0) {
      const sf = Math.min(1, Math.abs(c.speed) / 4.5);
      const rev = c.speed >= 0 ? -1 : 1;
      c.yaw = wrapAngle(c.yaw + steer * rev * 2.35 * sf * (drift ? 1.38 : 1.0) * dt);
    }

    // Suspension pitch & roll lean physics!
    const targetPitch = accelRate * -0.045;
    const targetRoll = steer * Math.min(1, Math.abs(c.speed) / 14) * 0.065;
    c.pitchLean += (targetPitch - c.pitchLean) * Math.min(1, dt * 8);
    c.rollLean += (targetRoll - c.rollLean) * Math.min(1, dt * 8);

    c.x += Math.sin(c.yaw) * c.speed * dt;
    c.z += Math.cos(c.yaw) * c.speed * dt;
    if (resolveCircleCollisions(c, 1.55)) c.speed *= 0.65;

    // Ramp launch & vertical gravity!
    const ri = W.rampInfoAt(c.x, c.z);
    const groundY = W.groundHeight(c.x, c.z);
    if (c.grounded) {
      c.y = groundY;
      if (ri && ri.atLip && c.speed > 13.5) {
        c.grounded = false;
        c.vy = c.speed * ri.slope * 1.15;
        startCutscene("stunt", 1.8, "INSANE STUNT JUMP — AIRTIME!", [c.x + 12, c.y + 4, c.z + 12], [c.x, c.y + 1, c.z], () => {
          player.cash += 1000; syncStatsUI(); playCue("stunt_bonus");
          showToast("STUNT JUMP COMPLETED! +$1,000", 2.8);
        });
      }
    } else {
      c.vy -= 18.0 * dt;
      c.y += c.vy * dt;
      if (c.y <= groundY) {
        c.y = groundY; c.vy = 0; c.grounded = true; c.pitchLean = 0.09;
      }
    }

    // Water Flood / Auto-Swim Check
    if (groundY < -1.0 && c.y <= -0.9) {
      spawnParticles(c.x, -1.4, c.z, fxSplashMesh, 18, 6.5, 0.9);
      c.occupied = false; c.speed = 0;
      player.drivingCar = null; player.y = -1.1; player.swimming = true;
      syncHudControls();
      showToast("Vehicle splashed into Harbor Bay — swimming!", 3.0);
      return;
    }

    player.x = c.x; player.y = c.y; player.z = c.z; player.yaw = c.yaw;
    if (W.inMilitaryBase(c.x, c.z) && !milLockedTriggered) {
      milLockedTriggered = true; setWanted(5); playCue("alarm_5star");
      showToast("BREACHED FORT WESTHAVEN — 5★ LOCKDOWN!", 4.2);
    }
    if (manualOrbitTimer <= 0 && !dragging) camYaw = lerpAngle(camYaw, c.yaw + Math.PI, dt * 3.8);
    speedBadge.textContent = Math.round(Math.abs(c.speed) * 3.6) + " KM/H";
  }

  function stepJet(dt) {
    promptEl.style.display = "none"; interactBtn.style.display = "none"; buy1Btn.style.display = "none"; buy2Btn.style.display = "none";
    const j = player.flyingJet;
    const throttle = (keys.KeyW || keys.ArrowUp || vDriveAccel.size) ? 1 : 0;
    const brake = (keys.KeyS || keys.ArrowDown || vDriveBrake.size) ? 1 : 0;
    const bank = ((keys.KeyD || keys.ArrowRight || vDriveRight.size) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft || vDriveLeft.size) ? 1 : 0);
    const climb = (keys.Space || keys.KeyQ || vPitchUp.size) ? 1 : ((keys.KeyZ || keys.ShiftLeft || vPitchDown.size) ? -1 : 0);

    if (throttle) j.speed = Math.min(82, j.speed + 26 * dt);
    else if (brake) j.speed = Math.max(0, j.speed - 28 * dt);
    else j.speed = Math.max(j.airborne ? 24 : 0, j.speed - 8 * dt);

    const gh = W.groundHeight(j.x, j.z);
    if (j.speed > 20 && (climb > 0 || j.y > gh + 0.5)) j.airborne = true;
    const targetPitch = j.airborne ? (climb !== 0 ? climb * 0.42 : (j.speed > 30 ? 0.04 : -0.08)) : 0;
    j.pitch += (targetPitch - j.pitch) * Math.min(1, dt * 4.5);
    j.roll += (bank * (j.airborne ? 0.55 : 0.05) - j.roll) * Math.min(1, dt * 5.0);
    if (Math.abs(j.speed) > 1.5 && bank !== 0) j.yaw = wrapAngle(j.yaw - bank * (j.airborne ? 1.15 : 0.85) * dt);

    j.x += Math.sin(j.yaw) * Math.cos(j.pitch) * j.speed * dt;
    j.z += Math.cos(j.yaw) * Math.cos(j.pitch) * j.speed * dt;
    if (j.airborne) {
      j.y += Math.sin(j.pitch) * j.speed * dt;
      if (j.y <= gh + 0.1) { j.y = gh + 0.1; if (j.pitch < 0) j.pitch = 0; j.airborne = false; }
      j.y = Math.min(260, j.y);
      if (throttle && Math.random() < dt * 28) {
        spawnParticles(j.x - Math.sin(j.yaw) * 5.5, j.y + 1.3, j.z - Math.cos(j.yaw) * 5.5, fxFlameMesh, 1, 1.5, 0.22);
      }
    } else {
      j.y = gh;
    }

    j.x = Math.max(-780, Math.min(780, j.x));
    j.z = Math.max(-780, Math.min(780, j.z));
    player.x = j.x; player.y = j.y; player.z = j.z; player.yaw = j.yaw;
    if (manualOrbitTimer <= 0 && !dragging) camYaw = lerpAngle(camYaw, j.yaw + Math.PI, dt * 4.0);
    speedBadge.textContent = Math.round(j.speed * 1.94) + " KT • ALT " + Math.max(0, Math.round(j.y)) + "m";
  }

  function stepTraffic(dt) {
    trafficCars.forEach((car) => {
      if (car.occupied || !car.aiActive) return;
      const tgt = car.pts[car.wi];
      let dx = tgt[0] - car.x, dz = tgt[1] - car.z, dist = Math.hypot(dx, dz);
      if (dist <= 2.2) {
        car.wi = (car.wi + 1) % car.pts.length;
        const nt = car.pts[car.wi];
        dx = nt[0] - car.x; dz = nt[1] - car.z; dist = Math.hypot(dx, dz);
      }
      const dirX = dx / Math.max(dist, 0.001), dirZ = dz / Math.max(dist, 0.001);
      let tspd = car.cruise;
      car.state = "CRUISE";
      for (const peer of trafficCars) {
        if (peer === car) continue;
        const px = peer.x - car.x, pz = peer.z - car.z;
        const fwd = dirX * px + dirZ * pz, lat = Math.abs(-dirZ * px + dirX * pz);
        if (fwd > 0.2 && fwd < 12.0 && lat < 1.80) {
          tspd = fwd < 6.4 ? 0 : car.cruise * 0.35;
          car.state = fwd < 6.4 ? "STOP" : "YIELD";
          break;
        }
      }
      car.speed += (tspd - car.speed) * Math.min(1, dt * 4.5);
      car.x += dirX * car.speed * dt; car.z += dirZ * car.speed * dt;
      car.y = W.groundHeight(car.x, car.z);
      car.yaw = lerpAngle(car.yaw, Math.atan2(dirX, dirZ), dt * 6.5);

      if (gameState === "PLAYING" && !player.drivingCar && !player.flyingJet && respawnGraceTimer <= 0 && !activeCutscene) {
        const pd = Math.hypot(player.x - car.x, player.z - car.z);
        if (pd < 2.25 && car.speed >= 4.2 && player.y < car.y + 1.5) {
          triggerWasted("YOU WERE HIT BY TRAFFIC.");
        }
      }
    });
  }

  function stepPoliceAndMilitary(dt) {
    // Ground Police Officers
    police.forEach((p, idx) => {
      if (!p.alive) return;
      if (wanted > 0 && p.state === "pursue") {
        const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
        if (d > 2.2 && d < 180) {
          const spd = 4.6 + wanted * 0.35;
          p.x += (dx / d) * spd * dt; p.z += (dz / d) * spd * dt;
          p.yaw = lerpAngle(p.yaw, Math.atan2(dx, dz), dt * 8);
          p.anim += dt * 11;
          resolveCircleCollisions(p, 0.4);
        }
        if (wanted >= 3 && d < 32 && !player.flyingJet && gameState === "PLAYING") {
          p.shootTimer -= dt;
          if (p.shootTimer <= 0) {
            p.shootTimer = 1.4;
            playCue("gunshot");
            spawnParticles(p.x, W.groundHeight(p.x, p.z) + 1.3, p.z, fxFlameMesh, 3, 2.0, 0.2);
            if (Math.random() < 0.48 && !player.drivingCar) {
              player.hp -= 5; hurtTimer = 0.25; syncStatsUI();
              if (player.hp <= 0) triggerWasted("TAKEN DOWN BY POLICE.");
            }
          }
        }
      } else {
        const tgt = p.pts[p.wi], dx = tgt[0] - p.x, dz = tgt[1] - p.z, d = Math.hypot(dx, dz);
        if (d < 0.7) p.wi = (p.wi + 1) % p.pts.length;
        else { p.x += (dx / d) * 2.1 * dt; p.z += (dz / d) * 2.1 * dt; p.yaw = lerpAngle(p.yaw, Math.atan2(dx, dz), dt * 6); p.anim += dt * 6; }
      }
    });

    // Chasing Police Interceptor Cruisers!
    policeCars.forEach((pc, idx) => {
      if (!pc.active) return;
      const aimAng = idx * 1.1;
      const gx = player.x + Math.cos(aimAng) * 10, gz = player.z + Math.sin(aimAng) * 10;
      const dx = gx - pc.x, dz = gz - pc.z, d = Math.hypot(dx, dz);
      const chaseTop = 15.5 + wanted * 2.2;
      const desiredSpd = d > 6.5 ? chaseTop : 5.0;
      pc.speed += (desiredSpd - pc.speed) * Math.min(1, dt * 3.5);
      if (d > 2.0) {
        pc.yaw = lerpAngle(pc.yaw, Math.atan2(dx, dz), dt * 4.5);
        pc.x += Math.sin(pc.yaw) * pc.speed * dt;
        pc.z += Math.cos(pc.yaw) * pc.speed * dt;
        resolveCircleCollisions(pc, 1.55);
      }
      pc.y = W.groundHeight(pc.x, pc.z);
    });

    // Armed Fort Westhaven Military Soldiers!
    soldiers.forEach((s) => {
      if (!s.alive) return;
      const d = Math.hypot(player.x - s.x, player.z - s.z);
      if ((wanted >= 5 || W.inMilitaryBase(player.x, player.z)) && d < 95) {
        const dx = player.x - s.x, dz = player.z - s.z;
        s.yaw = lerpAngle(s.yaw, Math.atan2(dx, dz), dt * 8);
        if (d > 14 && d < 85) {
          s.x += (dx / d) * 4.5 * dt; s.z += (dz / d) * 4.5 * dt; s.anim += dt * 9;
          resolveCircleCollisions(s, 0.42);
        }
        if (d < 62 && !activeCutscene && gameState === "PLAYING" && respawnGraceTimer <= 0) {
          s.shootTimer -= dt;
          if (s.shootTimer <= 0) {
            s.shootTimer = 0.85 + Math.random() * 0.45;
            playCue("gunshot");
            spawnParticles(s.x, W.groundHeight(s.x, s.z) + 1.3, s.z, fxFlameMesh, 3, 2.5, 0.22);
            const hitChance = player.flyingJet ? 0.12 : (player.drivingCar ? 0.25 : 0.48);
            if (Math.random() < hitChance) {
              player.hp -= 6; hurtTimer = 0.25; syncStatsUI();
              if (player.hp <= 0) triggerWasted("ELIMINATED BY MILITARY FORCES.");
            }
          }
        }
      }
    });

    // 3★..5★ Police Helicopter
    if (heli.active) {
      heli.rotorYaw = wrapAngle(heli.rotorYaw + dt * 20.0);
      if (heli.leaving) {
        const dx = 220 - heli.x, dz = -220 - heli.z, d = Math.hypot(dx, dz);
        heli.x += (dx / Math.max(1, d)) * 22 * dt; heli.z += (dz / Math.max(1, d)) * 22 * dt;
        heli.y += (45 - heli.y) * Math.min(1, dt * 1.5);
        if (d < 15) { heli.active = false; heli.leaving = false; }
      } else {
        heli.orbitAngle += dt * 0.45;
        const gx = player.x + Math.cos(heli.orbitAngle) * 26, gz = player.z + Math.sin(heli.orbitAngle) * 26;
        const gy = Math.max(player.y, 0) + 11.5;
        const dx = gx - heli.x, dz = gz - heli.z, d = Math.hypot(dx, dz);
        if (d > 0.5) {
          const sp = Math.min(32, Math.max(10, d * 1.1));
          heli.x += (dx / d) * sp * dt; heli.z += (dz / d) * sp * dt;
          heli.yaw = lerpAngle(heli.yaw, Math.atan2(dx, dz), dt * 4);
        }
        heli.y += (gy - heli.y) * Math.min(1, dt * 3);
      }
    }

    civilians.forEach((c) => {
      const tgt = c.pts[c.wi], dx = tgt[0] - c.x, dz = tgt[1] - c.z, d = Math.hypot(dx, dz);
      if (d < 0.7) c.wi = (c.wi + 1) % c.pts.length;
      else { c.x += (dx / d) * c.speed * dt; c.z += (dz / d) * c.speed * dt; c.yaw = lerpAngle(c.yaw, Math.atan2(dx, dz), dt * 6); c.anim += dt * 6; }
    });
  }

  // ---- Corner Radar Minimap & Strategic Full Map ----
  function drawStrategicMap(cvs, fullMode) {
    const ctx = cvs.getContext("2d");
    const w = cvs.width, h = cvs.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#08172b"; // Ocean water
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (fullMode) {
      const scale = w / navigation.MAP_SPAN;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(scale, scale);
    } else {
      const scale = w / 460;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(scale, scale);
      ctx.translate(-player.x, -player.z);
    }

    // Islands
    ctx.fillStyle = "#222b38";
    ctx.fillRect(-640, -620, 800, 1240);
    ctx.fillRect(280, -420, 340, 840);
    // Bridges
    ctx.fillStyle = "#4d596b";
    ctx.fillRect(152, -130, 136, 20);
    ctx.fillRect(152, 110, 136, 20);
    // Roads
    ctx.fillStyle = "#141922";
    [-260, -120, 0, 120, 260].forEach((rz) => ctx.fillRect(-630, rz - 9, 785, 18));
    [-460, -240, -120, 0, 120].forEach((rx) => ctx.fillRect(rx - 9, -610, 18, 1220));
    [310, 460].forEach((rx) => ctx.fillRect(rx - 9, -380, 18, 760));
    [-120, 120, 240, -240].forEach((rz) => ctx.fillRect(285, rz - 9, 330, 18));

    // Crestmont district outline and its two homes.
    const bounds = worldData.CRESTMONT.bounds;
    ctx.fillStyle = "rgba(193,151,75,.19)";
    ctx.fillRect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
    ctx.strokeStyle = "#b18e52"; ctx.lineWidth = 2.5;
    ctx.strokeRect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
    // Buildings & Restricted Military Zone
    worldData.buildings2D.forEach((b) => {
      ctx.fillStyle = b.col || "#4e5968";
      ctx.fillRect(b.x - b.w * 0.5, b.z - b.d * 0.5, b.w, b.d);
      if (b.label === "MILITARY BASE") {
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 4;
        ctx.strokeRect(b.x - b.w * 0.5, b.z - b.d * 0.5, b.w, b.d);
      }
    });

    if (gpsRoute) {
      const { points, destination } = gpsRoute;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].z);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].z);
      ctx.strokeStyle = "#251044";
      ctx.lineWidth = fullMode ? 15 : 13;
      ctx.stroke();
      ctx.strokeStyle = "#c094ff";
      ctx.lineWidth = fullMode ? 8 : 7;
      ctx.stroke();
      ctx.fillStyle = "#ead8ff";
      ctx.beginPath();
      ctx.arc(destination.x, destination.z, fullMode ? 11 : 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stunt Ramps, Shops, Bank, Jets, Police, Player
    worldData.STUNT_RAMPS.forEach((r) => {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(r.x, r.z, fullMode ? 9 : 4.5, 0, Math.PI * 2); ctx.fill();
    });
    worldData.BANKS.forEach((b) => {
      ctx.fillStyle = "#ffd12e";
      ctx.fillRect(b.x - 8, b.z - 8, 16, 16);
    });
    worldData.SHOPS.forEach((s) => {
      ctx.fillStyle = s.robbed ? "#94a3b8" : "#2ecc71";
      ctx.fillRect(s.triggerX - 7, s.triggerZ - 7, 14, 14);
    });
    jets.forEach((j) => {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(j.x - 6, j.z - 6, 12, 12);
    });
    policeCars.forEach((pc) => {
      if (!pc.active) return;
      ctx.fillStyle = (Math.floor(performance.now() / 160) % 2) ? "#ef4444" : "#3b82f6";
      ctx.beginPath(); ctx.arc(pc.x, pc.z, fullMode ? 11 : 6, 0, Math.PI * 2); ctx.fill();
    });
    if (heli.active) {
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath(); ctx.arc(heli.x, heli.z, fullMode ? 13 : 7, 0, Math.PI * 2); ctx.fill();
    }

    // Player Chevron
    ctx.save();
    ctx.translate(player.x, player.z);
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = "#67d6ff"; ctx.strokeStyle = "#08121e"; ctx.lineWidth = 2.5;
    const s = fullMode ? 18 : 9;
    ctx.beginPath(); ctx.moveTo(0, -s * 1.2); ctx.lineTo(s * 0.85, s); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.85, s); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // ---- Main Render Helpers ----
  function drawVAO(mesh, mvp, ox, oy, oz, rot = [0, 0, 0], alpha = 1.0) {
    if (!mesh || !mesh.count) return;
    gl.bindVertexArray(mesh.vao);
    gl.uniformMatrix4fv(uW.mvp, false, mvp);
    gl.uniform3f(uW.off, ox, oy, oz);
    gl.uniform3f(uW.rot, rot[0], rot[1], rot[2]);
    gl.uniform1f(uW.alpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  function drawContactShadows(mvp, eye) {
    let size = 0;
    for (const actor of movingHumans) {
      if (actor.alive === false || actor.hp <= 0) continue;
      if (actor === player && (!player.grounded || player.swimming || player.drivingCar || player.flyingJet)) continue;
      if ((actor.x - eye[0]) ** 2 + (actor.z - eye[2]) ** 2 > 48 ** 2) continue;
      const y = W.groundHeight(actor.x, actor.z);
      if (y < -0.5) continue;
      contactPoints[size++] = actor.x;
      contactPoints[size++] = y;
      contactPoints[size++] = actor.z;
    }
    if (!size) return;
    gl.useProgram(contactProg);
    gl.uniformMatrix4fv(uContactMVP, false, mvp);
    gl.bindVertexArray(contactMesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, contactBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, contactPoints, 0, size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size / 3);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(worldProg);
  }

  function drawHuman(mesh, mvp, actor, height, rot, gait = actor.gait) {
    gl.uniform4fv(uW.gaitL, gait.left);
    gl.uniform4fv(uW.gaitR, gait.right);
    drawVAO(mesh, mvp, actor.x, height + gait.pelvis, actor.z, rot);
  }

  function updateZoneText() {
    let zt = "LTA 1 — Downtown Financial";
    if (W.inMilitaryBase(player.x, player.z)) zt = "FORT WESTHAVEN [5★ RESTRICTED]";
    else if (W.groundHeight(player.x, player.z) < -1.0) zt = "Westhaven Harbor Bay (Water)";
    else if (player.x > 152 && player.x < 288) zt = "Westhaven Suspension Bridge";
    else if (player.x >= 280) zt = "Bayfront Arena & Harbor Pier";
    else {
      const { minX, maxX, minZ, maxZ } = worldData.CRESTMONT.bounds;
      if (player.x >= minX && player.x <= maxX && player.z >= minZ && player.z <= maxZ) {
        zt = estateInterior()?.name || worldData.CRESTMONT.name;
      } else if (player.z > 130) zt = "South Commercial Strip";
    }
    zoneBadge.textContent = zt;
  }

  function computeAtmosphere(now) {
    let n = 0.65;
    if (timePreset === "DAY") n = 0.0;
    else if (timePreset === "DUSK") n = 0.62;
    else if (timePreset === "NIGHT") n = 1.0;
    else { timeCycle = (timeCycle + 0.00018) % 1; n = 0.5 - 0.5 * Math.cos(timeCycle * Math.PI * 2); }

    const sunElev = 0.62 - n * 0.54;
    const sunDir = [0.65, Math.max(0.08, sunElev), -0.72];
    const lerpV = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
    const sunCol = lerpV([1.12, 1.04, 0.92], [1.05, 0.58, 0.42], Math.min(1, n * 1.4));
    const skyTop = lerpV([0.24, 0.54, 0.86], [0.06, 0.08, 0.17], n);
    const skyHor = lerpV([0.74, 0.84, 0.94], [0.36, 0.24, 0.36], n);
    return { night: n, sunDir, sunCol, skyTop, skyHor };
  }

  // ---- Main Frame Loop ----
  let lastT = performance.now();
  function loop(now) {
    let dt = Math.min(0.05, (now - lastT) * 0.001);
    lastT = now;

    if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
      canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    if (hurtTimer > 0) { hurtTimer -= dt; hurtFlash.style.opacity = Math.max(0, hurtTimer * 2.2); }
    if (attackCooldown > 0) attackCooldown -= dt;
    if (respawnGraceTimer > 0) respawnGraceTimer -= dt;
    if (manualOrbitTimer > 0) manualOrbitTimer -= dt;

    // Continuous Engine / Siren / Rotor Audio
    if (audioUnlocked) {
      if (gameState === "LOADING") {
        ambTimer -= dt; if (ambTimer <= 0) { ambTimer = 2.4; playCue("loading_ambience"); }
      } else if (gameState === "PLAYING") {
        if (player.drivingCar || player.flyingJet) {
          engineTimer -= dt;
          if (engineTimer <= 0) {
            engineTimer = 0.13;
            const spd = Math.abs(player.drivingCar ? player.drivingCar.speed : player.flyingJet.speed);
            playSynth([62 + spd * (player.flyingJet ? 3.5 : 6.0)], 0.12, false, "sawtooth", 0.03 + Math.min(0.05, spd * 0.002));
          }
        }
        if (wanted >= 1) { sirenTimer -= dt; if (sirenTimer <= 0) { sirenTimer = 0.38; playCue("police_siren"); } }
        if (heli.active) { rotorTimer -= dt; if (rotorTimer <= 0) { rotorTimer = 0.12; playCue("helicopter_rotor"); } }
      }
    }

    if (gameState === "WASTED") {
      if (wastedCooldown > 0) wastedCooldown -= dt;
      autoRespawnTimer -= dt;
      document.getElementById("wasted-countdown").textContent = "Press RESPAWN or Space (auto-respawn in " + Math.max(1, Math.ceil(autoRespawnTimer)) + "s)";
      if (autoRespawnTimer <= 0) respawnPlayer();
    } else if (gameState === "PLAYING" && !fullMapOpen) {
      if (activeCutscene) {
        activeCutscene.timer += dt;
        if (activeCutscene.type === "stunt") {
          stepDriving(dt * 0.38); // Slow-Mo Stunt Physics!
          if (player.drivingCar && player.drivingCar.grounded) endCutscene();
        }
        if (activeCutscene && activeCutscene.timer >= activeCutscene.dur) endCutscene();
      } else {
        stepPlayer(dt);
        stepEstateGuards(dt);
      }
      stepTraffic(dt);
      stepPoliceAndMilitary(dt);
      updateHumanGaits(dt);
      updateZoneText();
    }

    // Step Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.vy -= 9.5 * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Camera Calculation
    let eye, look;
    if (gameState === "LOADING" || gameState === "MENU") {
      const sway = Math.sin(now * 0.0002) * 14;
      eye = [215 + sway, 26, 188];
      look = [245, 10, -55];
    } else if (activeCutscene) {
      const p = Math.min(1, activeCutscene.timer / activeCutscene.dur);
      if (activeCutscene.type === "stunt" && player.drivingCar) {
        const c = player.drivingCar;
        eye = [c.x + Math.cos(now * 0.001) * 10, c.y + 4.5, c.z + Math.sin(now * 0.001) * 10];
        look = [c.x, c.y + 1.2, c.z];
      } else {
        eye = [
          activeCutscene.camStart[0] + Math.sin(p * 1.4) * 9,
          activeCutscene.camStart[1] + p * 3.5,
          activeCutscene.camStart[2] + Math.cos(p * 1.4) * 6
        ];
        look = activeCutscene.camTarget;
      }
    } else {
      const inJet = Boolean(player.flyingJet), inCar = Boolean(player.drivingCar);
      const insideHouse = estateInterior();
      const tDist = insideHouse ? 2.6 : (inJet ? 15.5 : (inCar ? 7.2 : 4.8));
      const tH = inJet ? 3.2 : (inCar ? 2.1 : 1.55);
      camHeightCur += (tH - camHeightCur) * Math.min(1, dt * 8);
      actualCamDist += (tDist - actualCamDist) * Math.min(1, dt * 8);
      camLookCur[0] += (player.x - camLookCur[0]) * Math.min(1, dt * 14);
      camLookCur[1] += (player.y + camHeightCur - camLookCur[1]) * Math.min(1, dt * 14);
      camLookCur[2] += (player.z - camLookCur[2]) * Math.min(1, dt * 14);
      look = camLookCur;
      const dx = Math.sin(camYaw) * Math.cos(camPitch), dy = -Math.sin(camPitch), dz = Math.cos(camYaw) * Math.cos(camPitch);
      eye = [
        look[0] + dx * actualCamDist,
        Math.max(W.groundHeight(look[0] + dx * actualCamDist, look[2] + dz * actualCamDist) + 0.8, look[1] + dy * actualCamDist),
        look[2] + dz * actualCamDist
      ];
      if (insideHouse) {
        const { x, z, w, d } = insideHouse, edge = 0.58;
        const inside = (v, center, half) => Math.max(center - half + edge, Math.min(center + half - edge, v));
        look = [
          inside(look[0], x, w / 2), Math.min(look[1], 2.45), inside(look[2], z, d / 2)
        ];
        eye = [
          inside(eye[0], x, w / 2), Math.max(2.35, Math.min(2.97, eye[1])), inside(eye[2], z, d / 2)
        ];
        // Keep a valid downward view even if the camera and player reach the same corner.
        if (Math.hypot(eye[0] - look[0], eye[2] - look[2]) < 0.1) {
          eye[2] = inside(eye[2] + (eye[2] > z ? -0.65 : 0.65), z, d / 2);
        }
      }
    }

    const atmo = computeAtmosphere(now);
    const proj = mat4Persp(60 * Math.PI / 180, canvas.width / Math.max(1, canvas.height), 0.35, 920);
    const view = mat4Look(eye, look, [0, 1, 0]);
    const mvp = mat4Mul(proj, view);
    const invVP = mat4Inv(mvp);

    gl.clearColor(atmo.skyHor[0], atmo.skyHor[1], atmo.skyHor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Atmospheric Sky Dome
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(skyProg);
    gl.bindVertexArray(skyMesh.vao);
    gl.uniformMatrix4fv(uSk.invVP, false, invVP);
    gl.uniform3fv(uSk.eye, eye);
    gl.uniform3fv(uSk.sunDir, atmo.sunDir);
    gl.uniform3fv(uSk.sunCol, atmo.sunCol);
    gl.uniform3fv(uSk.skyTop, atmo.skyTop);
    gl.uniform3fv(uSk.skyHor, atmo.skyHor);
    gl.uniform1f(uSk.night, atmo.night);
    gl.drawArrays(gl.TRIANGLES, 0, skyMesh.count);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // 2. PBR Textured Metropolis, Buildings, Vehicles, Jets & Actors (Drawn FIRST for Early-Z!)
    gl.useProgram(worldProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, diffArrTex); gl.uniform1i(uW.diff, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, propArrTex); gl.uniform1i(uW.prop, 1);
    gl.uniform3fv(uW.eye, eye);
    gl.uniform3fv(uW.sunDir, atmo.sunDir);
    gl.uniform3fv(uW.sunCol, atmo.sunCol);
    gl.uniform3fv(uW.skyTop, atmo.skyTop);
    gl.uniform3fv(uW.skyHor, atmo.skyHor);
    gl.uniform1f(uW.night, atmo.night);
    gl.uniform1f(uW.desat, gameState === "WASTED" ? 0.65 : 0.0);

    // Dynamic Vehicle Headlight Illumination Cone
    if (player.drivingCar) {
      const c = player.drivingCar;
      gl.uniform3f(uW.headPos, c.x + Math.sin(c.yaw) * 2.2, c.y + 0.85, c.z + Math.cos(c.yaw) * 2.2);
      gl.uniform3f(uW.headDir, Math.sin(c.yaw), -0.08, Math.cos(c.yaw));
      gl.uniform1f(uW.headOn, atmo.night > 0.25 ? 1.0 : 0.2);
    } else {
      gl.uniform1f(uW.headOn, 0.0);
    }

    drawVAO(staticMesh, mvp, 0, 0, 0);
    drawContactShadows(mvp, eye);
    drawVAO(ferrisMesh, mvp, 468, 22, -185, [0, 0, now * 0.0004]);
    for (const { house, gate, cash } of estateMeshes) {
      if (Math.hypot(eye[0] - house.x, eye[2] - house.z) > 250) continue;
      if (!house.gate.open) drawVAO(gate, mvp, 0, 0, 0);
      if (!house.looted) drawVAO(cash, mvp, 0, 0, 0);
      const g = house.guard;
      if (g.hp > 0) drawHuman(bodyguardMesh, mvp, g, W.groundHeight(g.x, g.z), [0, g.yaw, g.stagger * 0.16]);
      else drawHuman(bodyguardMesh, mvp, g, 0.23, [Math.PI / 2, g.yaw, 0], standingGait);
    }

    if (!player.drivingCar && !player.flyingJet) {
      drawHuman(playerMesh, mvp, player, player.y, [0, player.yaw, 0],
        player.grounded && !player.swimming && gameState === "PLAYING" && !fullMapOpen && !activeCutscene ? player.gait : standingGait);
    }
    // Avoid submitting detailed actor meshes once they're too far away to read.
    const nearby = (actor, range) => (actor.x - eye[0]) ** 2 + (actor.z - eye[2]) ** 2 < range ** 2;
    civilians.forEach((c) => { if (nearby(c, 220)) drawHuman(c.mesh, mvp, c, W.groundHeight(c.x, c.z), [0, c.yaw, 0]); });
    police.forEach((p) => { if (p.alive && nearby(p, 220)) drawHuman(copMesh, mvp, p, W.groundHeight(p.x, p.z), [0, p.yaw, 0]); });
    soldiers.forEach((s) => { if (s.alive && nearby(s, 220)) drawHuman(milMesh, mvp, s, W.groundHeight(s.x, s.z), [0, s.yaw, 0]); });
    trafficCars.forEach((c) => { if (nearby(c, 340)) drawVAO(c.mesh, mvp, c.x, c.y, c.z, [c.pitchLean, c.yaw, c.rollLean]); });
    policeCars.forEach((pc) => { if (pc.active && nearby(pc, 340)) drawVAO(policeCarMesh, mvp, pc.x, pc.y, pc.z, [pc.pitchLean, pc.yaw, pc.rollLean]); });
    jets.forEach((j) => drawVAO(j.mesh, mvp, j.x, j.y, j.z, [-j.pitch, j.yaw, -j.roll]));

    // 3. Animated Harbor Bay Water Shader (Drawn AFTER opaque world for 80% Early-Z skip!)
    gl.useProgram(waterProg);
    gl.bindVertexArray(waterMesh.vao);
    gl.uniformMatrix4fv(uWa.mvp, false, mvp);
    gl.uniform1f(uWa.time, now * 0.001);
    gl.uniform3fv(uWa.eye, eye);
    gl.uniform3fv(uWa.sunDir, atmo.sunDir);
    gl.uniform3fv(uWa.sunCol, atmo.sunCol);
    gl.uniform3fv(uWa.skyTop, atmo.skyTop);
    gl.uniform3fv(uWa.skyHor, atmo.skyHor);
    gl.uniform1f(uWa.night, atmo.night);
    gl.uniform1f(uWa.desat, gameState === "WASTED" ? 0.65 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, waterMesh.count);
    gl.useProgram(worldProg);

    if (heli.active) {
      drawVAO(heliMeshes.body, mvp, heli.x, heli.y, heli.z, [0, heli.yaw, 0]);
      drawVAO(heliMeshes.mainRotor, mvp, heli.x + Math.sin(heli.yaw) * 0.15, heli.y + 2.0, heli.z + Math.cos(heli.yaw) * 0.15, [0, heli.rotorYaw, 0]);
      const tx = heli.x - Math.sin(heli.yaw) * 3.9 + Math.cos(heli.yaw) * 0.24;
      const tz = heli.z - Math.cos(heli.yaw) * 3.9 - Math.sin(heli.yaw) * 0.24;
      drawVAO(heliMeshes.tailRotor, mvp, tx, heli.y + 1.5, tz, [0, heli.yaw, 0]);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawVAO(heliMeshes.beam, mvp, heli.x + Math.sin(heli.yaw) * 1.9, heli.y + 0.1, heli.z + Math.cos(heli.yaw) * 1.9, [0, now * 0.001, 0], 0.20);
      gl.depthMask(true); gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    particles.forEach((pt) => drawVAO(pt.mesh, mvp, pt.x, pt.y, pt.z, [pt.life * 6, pt.life * 4, 0]));

    // 4. World Sign Projecting & Minimap Draw
    const showSigns = (gameState === "PLAYING");
    signDomEls.forEach((s) => {
      if (!showSigns) { s.el.style.display = "none"; return; }
      const d2 = (s.x - eye[0]) ** 2 + (s.z - eye[2]) ** 2;
      if (d2 > 18000) { s.el.style.display = "none"; return; }
      const w = mvp[3] * s.x + mvp[7] * s.y + mvp[11] * s.z + mvp[15];
      if (w <= 0.4) { s.el.style.display = "none"; return; }
      const nx = (mvp[0] * s.x + mvp[4] * s.y + mvp[8] * s.z + mvp[12]) / w;
      const ny = (mvp[1] * s.x + mvp[5] * s.y + mvp[9] * s.z + mvp[13]) / w;
      if (Math.abs(nx) > 1.05 || Math.abs(ny) > 1.05) { s.el.style.display = "none"; return; }
      s.el.style.display = "block";
      s.el.style.left = ((nx * 0.5 + 0.5) * canvas.clientWidth) + "px";
      s.el.style.top = ((-ny * 0.5 + 0.5) * canvas.clientHeight) + "px";
    });

    if (gameState === "PLAYING") {
      updateGps(now);
      drawStrategicMap(minimapCanvas, false);
      if (fullMapOpen) drawStrategicMap(fullMapCanvas, true);
      if (diagEnabled) {
        trafficDiagEl.textContent =
          `LTA1 DIAG [F9] | Sky: ${timePreset} | Wanted: ${wanted}★ | HP: ${Math.round(player.hp)} | Cash: $${player.cash}\n` +
          `Pos: (${player.x.toFixed(1)}, ${player.y.toFixed(1)}, ${player.z.toFixed(1)}) | Heli: ${heli.active ? "ON" : "OFF"} | Cruisers: ${policeCars.filter((p) => p.active).length} | Jets: ${jets.length}`;
      }
    }

    requestAnimationFrame(loop);
  }

  // Expose Diagnostic Telemetry & Test Hook
  window.__lta1Debug = () => ({
    gameState,
    assetsReady: true,
    audioUnlocked,
    timePreset,
    wanted,
    fullMapOpen,
    gps: gpsTarget ? { name: gpsTarget.name, meters: gpsRoute?.meters ?? null, destination: gpsRoute?.destination ?? null } : null,
    inCutscene: Boolean(activeCutscene),
    cutsceneType: activeCutscene ? activeCutscene.type : null,
    player: {
      name: player.name,
      x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2),
      grounded: player.grounded,
      gait: {
        phase: player.gait.phase, blend: player.gait.weight, run: player.gait.run,
        speed: player.gait.speed ?? 0, pelvis: player.gait.pelvis,
        left: Array.from(player.gait.left), right: Array.from(player.gait.right)
      },
      yaw: +player.yaw.toFixed(2), hp: Math.round(player.hp), cash: player.cash,
      hasRifle: player.hasRifle, swimming: player.swimming,
      driving: player.drivingCar ? player.drivingCar.id : null,
      flying: player.flyingJet ? player.flyingJet.id : null
    },
    inMilitaryBase: W.inMilitaryBase(player.x, player.z),
    estate: estateInterior()?.id || null,
    estates: worldData.ESTATES.map((h) => ({
      id: h.id, guardHP: h.guard.hp, guardX: h.guard.x, guardZ: h.guard.z, doorOpen: h.gate.open, looted: h.looted
    })),
    camYaw: +camYaw.toFixed(2),
    helicopter: { active: heli.active, leaving: heli.leaving, x: +heli.x.toFixed(1), y: +heli.y.toFixed(1), z: +heli.z.toFixed(1) },
    policeCruisers: policeCars.filter((c) => c.active).length,
    soldiersAlive: soldiers.filter((s) => s.alive).length,
    jetsCount: jets.length,
    shops: worldData.SHOPS.map((s) => ({ id: s.id, robbed: s.robbed, x: s.triggerX, z: s.triggerZ })),
    bank: { robbed: worldData.BANKS[0].robbed, x: worldData.BANKS[0].x, z: worldData.BANKS[0].z }
  });

  document.getElementById("player-name").textContent = "PLAY AS " + player.name.toUpperCase();
  syncStatsUI();
  setBoot(100, "Ready");
  await afterPaint();
  await new Promise((resolve) => setTimeout(resolve, 300));
  setGameState("MENU");
  lastT = performance.now();
  requestAnimationFrame(loop);
})().catch((error) => {
  document.getElementById("boot-overlay").dataset.failed = "";
  const detail = String(error?.message ?? error);
  document.getElementById("boot-status").textContent = detail.startsWith("WebGL2 is unavailable")
    ? detail
    : "Westhaven couldn’t load. Reload the page to try again.";
  console.error("LTA startup failed:", error);
});
