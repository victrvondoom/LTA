// Road-biased GPS for the fictional Westhaven preview. Routing never moves actors.
((root) => {
  "use strict";

  const STEP = 10, MIN = -650, SIDE = 131;
  const MAIN_X = [-460, -240, -120, 0, 120];
  const MAIN_Z = [-260, -120, 0, 120, 260];
  const EAST_X = [310, 460];
  const EAST_Z = [-240, -120, 120, 240];
  const MAP_SPAN = 1450;
  const closeTo = (values, n) => values.some((v) => Math.abs(v - n) <= 8);

  function isRoad(x, z) {
    if (x > 150 && x < 290 && closeTo([-120, 120], z)) return true;
    if (x >= 280) return closeTo(EAST_X, x) || closeTo(EAST_Z, z);
    return closeTo(MAIN_X, x) || closeTo(MAIN_Z, z);
  }

  function pixelToWorld(px, py, width, height) {
    const scale = MAP_SPAN / width;
    return { x: (px - width / 2) * scale, z: (py - height / 2) * scale };
  }

  function createRouter(world) {
    const cellFlags = new Uint8Array(SIDE * SIDE);
    const costs = new Uint8Array(SIDE * SIDE);
    const pointFor = (id) => ({ x: MIN + (id % SIDE) * STEP, z: MIN + Math.floor(id / SIDE) * STEP });
    const colliders = world.colliders.filter((b) => b.maxY >= 0);

    function clear(x, z) {
      return x >= -628 && x <= 608 && z >= -608 && z <= 608 && world.isLandSurface(x, z)
        && !colliders.some((b) => Math.abs(x - b.x) < b.sx / 2 + 1.5
          && Math.abs(z - b.z) < b.sz / 2 + 1.5);
    }

    function cell(id) {
      if (!cellFlags[id]) {
        const { x, z } = pointFor(id);
        cellFlags[id] = clear(x, z) ? 2 : 1;
        costs[id] = (isRoad(x, z) ? 1 : 4) + (world.inMilitaryBase(x, z) ? 20 : 0);
      }
      return cellFlags[id] === 2;
    }

    function clearSegment(a, b) {
      const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 2.5);
      for (let i = 0; i <= steps; i++) {
        const t = steps ? i / steps : 0;
        if (!clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
      }
      return true;
    }

    function nearest(point, connect) {
      const ix = Math.round((point.x - MIN) / STEP), iz = Math.round((point.z - MIN) / STEP);
      let best = -1, distance = 35 ** 2;
      for (let z = Math.max(0, iz - 4); z <= Math.min(SIDE - 1, iz + 4); z++) {
        for (let x = Math.max(0, ix - 4); x <= Math.min(SIDE - 1, ix + 4); x++) {
          const id = z * SIDE + x, p = pointFor(id);
          const d = (p.x - point.x) ** 2 + (p.z - point.z) ** 2;
          if (d < distance && cell(id) && (!connect || clearSegment(point, p))) {
            best = id; distance = d;
          }
        }
      }
      return best;
    }

    return function route(start, target) {
      if (!world.isLandSurface(target.x, target.z)) return null;
      const startOnLand = clear(start.x, start.z);
      const from = nearest(start, startOnLand), to = nearest(target, clear(target.x, target.z));
      if (from < 0 || to < 0) return null;
      const end = pointFor(to);
      const dist = new Float64Array(SIDE * SIDE).fill(Infinity);
      const prev = new Int32Array(SIDE * SIDE).fill(-1);
      const heap = [];
      function push(v) {
        let i = heap.length;
        heap.push(v);
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p].priority <= v.priority) break;
          heap[i] = heap[p]; i = p;
        }
        heap[i] = v;
      }
      function pop() {
        const first = heap[0], last = heap.pop();
        if (!heap.length) return first;
        let i = 0;
        while (i * 2 + 1 < heap.length) {
          let child = i * 2 + 1;
          if (child + 1 < heap.length && heap[child + 1].priority < heap[child].priority) child++;
          if (heap[child].priority >= last.priority) break;
          heap[i] = heap[child]; i = child;
        }
        heap[i] = last;
        return first;
      }

      dist[from] = 0;
      push({ id: from, g: 0, priority: 0 });
      while (heap.length) {
        const { id, g } = pop();
        if (g !== dist[id]) continue;
        if (id === to) {
          const points = [];
          for (let n = to; n !== -1; n = prev[n]) points.push(pointFor(n));
          points.reverse();
          if (startOnLand) points.unshift({ x: start.x, z: start.z });
          if (clearSegment(end, target)) points.push({ x: target.x, z: target.z });
          const destination = points[points.length - 1];
          const meters = points.slice(1).reduce((sum, p, i) =>
            sum + Math.hypot(p.x - points[i].x, p.z - points[i].z), 0);
          return { points, destination, meters };
        }
        const ix = id % SIDE, iz = Math.floor(id / SIDE), spot = pointFor(id);
        for (const next of [ix > 0 ? id - 1 : -1, ix + 1 < SIDE ? id + 1 : -1,
          iz > 0 ? id - SIDE : -1, iz + 1 < SIDE ? id + SIDE : -1]) {
          if (next < 0 || !cell(next)) continue;
          const g2 = g + STEP * costs[next];
          if (g2 >= dist[next]) continue;
          const point = pointFor(next);
          if (!clearSegment(spot, point)) continue;
          dist[next] = g2;
          prev[next] = id;
          push({ id: next, g: g2, priority: g2 + Math.abs(point.x - end.x) + Math.abs(point.z - end.z) });
        }
      }
      return null;
    };
  }

  root.LTANavigation = { createRouter, pixelToWorld, MAP_SPAN };
})(typeof window === "undefined" ? globalThis : window);
