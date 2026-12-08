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
