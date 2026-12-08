const assert = require("node:assert/strict");
const test = require("node:test");
require("../preview/lta_cars.js");

const paint = [0.38, 0.16, 0.52];
function mesh(kind) {
  const floats = globalThis.LTACars.buildCarVerts(paint, kind);
  assert.ok(floats instanceof Float32Array);
  assert.equal(floats.length % (3 * 14), 0);
  assert.ok(floats.every(Number.isFinite));
  const verts = Array.from({ length: floats.length / 14 }, (_, i) => floats.subarray(i * 14, i * 14 + 14));
  return verts;
}

test("the original coupe, sedan and SUV have separate silhouettes inside the driving envelope", () => {
  const heights = [];
  for (const kind of ["coupe", "sedan", "suv"]) {
    const verts = mesh(kind);
    assert.ok(verts.length / 3 < 2400, kind);
    assert.equal(Math.min(...verts.map(v => v[1])), 0, kind);
    assert.ok(Math.max(...verts.map(v => Math.abs(v[0]))) < 1.08, kind);
    assert.ok(Math.max(...verts.map(v => Math.abs(v[2]))) < 2.35, kind);
    heights.push(Math.max(...verts.map(v => v[1])));
    const tires = verts.filter(v => v[11] === 13);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      assert.ok(tires.some(v => s * v[0] > 0.70 && e * v[2] > 1 && Math.abs(v[1]) < 1e-5), kind);
    }
  }
  assert.ok(heights[1] - heights[0] > 0.2 && heights[2] - heights[1] > 0.2);
});

test("original lamps face forward and backward, and the cruiser has a roof beacon", () => {
  for (const kind of ["coupe", "sedan", "suv", "police"]) {
    const verts = mesh(kind);
    assert.ok(verts.some(v => v[11] === 14 && v[2] > 2 && v[5] > 0.5 && v[10] > v[8]));
    assert.ok(verts.some(v => v[11] === 14 && v[2] < -2 && v[5] < -0.5 && v[8] > v[10] * 2));
    if (kind === "police") {
      assert.ok(verts.some(v => v[11] === 14 && v[1] > 1.6 && v[8] > v[10] * 2));
      assert.ok(verts.some(v => v[11] === 14 && v[1] > 1.6 && v[10] > v[8] * 2));
    }
  }
});

test("swept shells do not collapse or wind against their shading normals", () => {
  for (const kind of ["coupe", "sedan", "suv", "police"]) {
    const verts = mesh(kind);
    for (let i = 0; i < verts.length; i += 3) {
      const [p, q, r] = verts.slice(i, i + 3);
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
      const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      assert.ok(Math.hypot(x, y, z) > 1e-9, kind);
      assert.ok(x * (p[3] + q[3] + r[3]) + y * (p[4] + q[4] + r[4]) + z * (p[5] + q[5] + r[5]) > -1e-6, kind);
      for (const v of [p, q, r]) assert.ok(Math.abs(1 - Math.hypot(v[3],v[4],v[5])) < 1e-5, kind);
    }
  }
});
