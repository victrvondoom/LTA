const test = require("node:test");
const assert = require("node:assert/strict");
global.window = global;
require("../preview/lta_world.js");
require("../preview/lta_navigation.js");
const world = LTAWorld.buildMetropolisWorld();
const route = LTANavigation.createRouter(world);
const plaza = { x: -24, z: 22 };

test("routes across the bay on one of Westhaven's two bridges", () => {
  const result = route(plaza, { x: 296, z: -15 });
  assert.ok(result && result.meters > 320);
  const bay = result.points.filter((p) => p.x > 160 && p.x < 280);
  assert.ok(bay.length > 8);
  assert.ok(bay.every(({ z }) => Math.abs(Math.abs(z) - 120) <= 10.5));
  for (const p of result.points) assert.ok(world.isLandSurface(p.x, p.z), JSON.stringify(p));
});

test("water clicks do not create a land route", () => {
  assert.equal(route(plaza, { x: 220, z: 0 }), null);
});

test("the gate waypoint stops outside the restricted area", () => {
  const result = route(plaza, { x: -256, z: 333 });
  assert.ok(result && result.meters > 300);
  assert.ok(result.points.every((p) => !world.inMilitaryBase(p.x, p.z)));
  assert.deepEqual(result.destination, { x: -256, z: 333 });
});

test("bank and shop landmarks remain routable", () => {
  const bank = world.BANKS[0], shop = world.SHOPS[0];
  assert.ok(route(plaza, { x: bank.x, z: bank.z }));
  assert.ok(route(plaza, { x: shop.triggerX, z: shop.triggerZ }));
});

test("recalculating after crossing the bridge shortens the remaining trip", () => {
  const destination = { x: 296, z: -15 };
  const before = route(plaza, destination);
  const after = route({ x: 310, z: 120 }, destination);
  assert.ok(after.meters < before.meters);
});

test("map pixel center and zoom scale match the rendered map projection", () => {
  assert.deepEqual(LTANavigation.pixelToWorld(300, 300, 600, 600), { x: 0, z: 0 });
  assert.deepEqual(LTANavigation.pixelToWorld(600, 0, 600, 600), { x: 725, z: -725 });
});

test("Crestmont Heights GPS arrives on the approach road outside both house plots", () => {
  const crest = world.CRESTMONT;
  const result = route(plaza, crest);
  assert.ok(result && result.meters > 110);
  assert.deepEqual(result.destination, { x: crest.x, z: crest.z });
  assert.ok(result.points.every(({ x, z }) => world.isLandSurface(x, z) && !world.inMilitaryBase(x, z)));
  for (const house of world.ESTATES) {
    assert.ok(house.front + 12 < crest.z);
  }
});

test("Crestmont homes have independent secure doors and inside-only cash tables", () => {
  const pointHits = (x, z, c) => Math.abs(x - c.x) < c.sx / 2 && Math.abs(z - c.z) < c.sz / 2;
  assert.equal(world.ESTATES.length, 2);
  for (const house of world.ESTATES) {
    const { x, front, cashX, cashZ, gate } = house;
    assert.equal(gate.open, false);
    assert.equal(house.looted, false);
    assert.ok(house.guard.z > front);
    assert.ok(cashZ < front - 2);
    assert.ok(world.colliders.includes(gate));
    assert.deepEqual(world.colliders.filter((c) => pointHits(x, front, c)), [gate]);
    assert.ok(world.colliders.some((c) => c !== gate && pointHits(x + 3, front, c)));
    assert.ok(world.colliders.some((c) => pointHits(cashX, cashZ, c)));
    assert.ok(house.gateVerts.length > 0 && house.cashVerts.length > 0);
  }
  assert.ok(world.ESTATES[1].reward > world.ESTATES[0].reward);
});

test("the district's three parked cars have land access and are not inside walls", () => {
  const cars = world.CAR_SPAWNS.filter((car) => car.id.startsWith("CREST_"));
  assert.equal(new Set(cars.map(({ kind }) => kind)).size, 3);
  for (const { x, z, name, parked } of cars) {
    assert.ok(name && parked && world.isLandSurface(x, z));
    assert.ok(!world.colliders.some((c) =>
      Math.abs(x - c.x) < c.sx / 2 + 1.55 && Math.abs(z - c.z) < c.sz / 2 + 1.55));
    assert.ok(route(plaza, { x, z }));
  }
});
