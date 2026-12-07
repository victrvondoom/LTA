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
