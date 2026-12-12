const test = require("node:test");
const assert = require("node:assert/strict");

require("../preview/lta_people.js");

const stride = 14;
const jacket = [0.17, 0.28, 0.42];
const pants = [0.16, 0.19, 0.20];
const roles = ["player", "civ", "guard", "police", "military"];

test("original human meshes fit the browser vertex format and a 1.8m standing actor", () => {
  for (const role of roles) {
    const data = LTACharacter.buildHumanoidVerts(jacket, pants, role);
    assert.ok(data instanceof Float32Array);
    assert.equal(data.length % (3 * stride), 0);
    assert.ok(data.length / (3 * stride) < 4200, role);
    assert.ok(data.every(Number.isFinite));
    let minY = Infinity, maxY = -Infinity, maxAbsX = 0, maxFootZ = -Infinity;
    for (let i = 0; i < data.length; i += stride) {
      const [x, y, z, nx, ny, nz] = data.subarray(i, i + 6);
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 0.001, `${role}: unit surface normal`);
      assert.equal(data[i + 11], 12, "surface uses the matte-tinted atlas tile");
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      maxAbsX = Math.max(maxAbsX, Math.abs(x));
      if (y < 0.034) maxFootZ = Math.max(maxFootZ, z);
    }
    assert.equal(minY, 0);
    assert.ok(maxY >= 1.79 && maxY <= 1.84);
    assert.ok(maxAbsX < 0.36);
    assert.ok(maxFootZ > 0.16, "shoes point along positive Z");
  }
});

test("standing character surfaces are consistently wound for WebGL back-face culling", () => {
  const data = LTACharacter.buildHumanoidVerts(jacket, pants, "player");
  for (let i = 0; i < data.length; i += 3 * stride) {
    const j = i + stride, k = j + stride;
    const ux = data[j] - data[i], uy = data[j + 1] - data[i + 1], uz = data[j + 2] - data[i + 2];
    const vx = data[k] - data[i], vy = data[k + 1] - data[i + 1], vz = data[k + 2] - data[i + 2];
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    assert.ok(Math.hypot(...normal) > 1e-10, "triangle has nonzero area");
    const averagedDot = normal.reduce((dot, v, a) =>
      dot + v * (data[i + 3 + a] + data[j + 3 + a] + data[k + 3 + a]), 0);
    assert.ok(averagedDot > 0, "winding agrees with outward normal");
  }
});

test("roles and civilian clothing differ and build deterministically", () => {
  const player = LTACharacter.buildHumanoidVerts(jacket, pants, "player");
  assert.deepEqual(player, LTACharacter.buildHumanoidVerts(jacket, pants, "player"));
  for (const role of roles.slice(1)) {
    assert.notDeepEqual(player, LTACharacter.buildHumanoidVerts(jacket, pants, role));
  }
  const civA = LTACharacter.buildHumanoidVerts([0.4, 0.24, 0.34], pants, "civ");
  const civB = LTACharacter.buildHumanoidVerts([0.2, 0.47, 0.41], pants, "civ");
  assert.notDeepEqual(civA, civB);
});

test("the browser rig marks continuous left and right limbs without changing their mesh", () => {
  const rig = LTACharacter.buildHumanoidRig(jacket, pants, "player");
  assert.deepEqual(rig.verts, LTACharacter.buildHumanoidVerts(jacket, pants, "player"));
  assert.equal(rig.parts.length * stride, rig.verts.length);
  for (const id of [0, 1, 2, 3, 4]) assert.ok(rig.parts.includes(id));
  for (let i = 0; i < rig.parts.length; i += 3) {
    assert.equal(rig.parts[i], rig.parts[i + 1]);
    assert.equal(rig.parts[i], rig.parts[i + 2]);
    const part = rig.parts[i];
    if (part && rig.verts[i * stride + 1] < 0.40) assert.equal(Math.sign(rig.verts[i * stride]), part % 2 ? -1 : 1);
  }
});

function simulate(speed, run, frames = 60) {
  const g = LTACharacter.createGait();
  const poses = [];
  for (let i = 0; i < frames; i++) {
    LTACharacter.stepGait(g, 1 / 60, speed / 60, run);
    poses.push({ pelvis: g.pelvis, left: [...g.left], right: [...g.right] });
  }
  return { g, poses };
}

const ankle = ([hip, knee], pelvis) => ({
  lift: 0.78 + pelvis - 0.42 * Math.cos(hip) - 0.36 * Math.cos(hip + knee),
  forward: -0.42 * Math.sin(hip) - 0.36 * Math.sin(hip + knee)
});

test("walking alternates feet, bends knees, and keeps the stance sole on the ground", () => {
  const { poses } = simulate(5.4, false);
  let leftLeads = false, rightLeads = false, bend = 0, swingClearance = 0;
  for (const { pelvis, left, right } of poses) {
    const l = ankle(left, pelvis), r = ankle(right, pelvis);
    assert.ok(l.lift > -1e-6 && r.lift > -1e-6);
    assert.ok(Math.min(l.lift, r.lift) < 1e-6, "at least one walking foot is planted");
    assert.ok(Math.abs(left[0] + left[1] + left[3]) < 1e-6, "ankle cancels shin tilt");
    leftLeads ||= l.forward > r.forward + 0.18;
    rightLeads ||= r.forward > l.forward + 0.18;
    bend = Math.max(bend, ...[left, right].map(v => v[1]));
    swingClearance = Math.max(swingClearance, l.lift, r.lift);
  }
  assert.ok(leftLeads && rightLeads);
  assert.ok(bend > 0.6);
  assert.ok(swingClearance > 0.11);
});

test("running has longer, higher strides and a bigger opposite arm swing than walking", () => {
  const walk = simulate(5.4, false, 100).poses.slice(30);
  const run = simulate(9.2, true, 100).poses.slice(30);
  const max = (poses, f) => Math.max(...poses.map(f));
  const strideLength = ({ left, right, pelvis }) => Math.abs(ankle(left, pelvis).forward - ankle(right, pelvis).forward);
  const height = ({ left, right, pelvis }) => Math.max(ankle(left, pelvis).lift, ankle(right, pelvis).lift);
  assert.ok(max(run, strideLength) > max(walk, strideLength) + 0.19);
  assert.ok(max(run, height) > max(walk, height) + 0.06);
  assert.ok(max(run, p => Math.abs(p.left[2])) > max(walk, p => Math.abs(p.left[2])) * 1.8);
  for (const p of run) assert.equal(p.left[2], -p.right[2]);
});

test("blocked, airborne and teleported actors do not keep cycling; rest returns to bind pose", () => {
  const { g } = simulate(5.4, false);
  const phase = g.phase;
  LTACharacter.stepGait(g, 0.05, 50);
  LTACharacter.stepGait(g, 0.05, 0.25, false, false);
  for (let i = 0; i < 60; i++) LTACharacter.stepGait(g, 1 / 60, 0);
  assert.equal(g.phase, phase);
  assert.equal(g.weight, 0);
  assert.equal(g.pelvis, 0);
  assert.deepEqual([...g.left, ...g.right], Array(8).fill(0));
});

test("variable simulation timestep preserves stride phase over the same travel", () => {
  const a = LTACharacter.createGait(), b = LTACharacter.createGait();
  for (let i = 0; i < 60; i++) LTACharacter.stepGait(a, 1 / 60, 5.4 / 60);
  for (let i = 0; i < 30; i++) LTACharacter.stepGait(b, 1 / 30, 5.4 / 30);
  assert.ok(Math.abs(a.phase - b.phase) < 1e-10);
});
