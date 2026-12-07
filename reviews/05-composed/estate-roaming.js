// Walkable coordinates are sprite feet in the farm's unscaled game pixels.
function createEstateRoaming(pond, random = Math.random) {
  const step = 8;
  const between = (n, low, high) => n >= low && n <= high;
  const inside = (x, y, left, top, right, bottom) => between(x, left, right) && between(y, top, bottom);

  // Keep the entire swimming pose in the water. On land keep a hoof's
  // clearance from the wider, irregular dirt bank around the water mask.
  function shoreLimits(y, swimming) {
    let left = swimming ? -Infinity : Infinity, right = -left;
    const first = Math.floor(y - pond.y) - (swimming ? 14 : 15);
    const last = Math.ceil(y - pond.y) + (swimming ? 2 : 14);
    for (let i = first; i <= last; i++) {
      const span = pond.rows[i];
      if (!span?.length) {
        if (swimming) return null;
        continue;
      }
      left = swimming ? Math.max(left, span[0]) : Math.min(left, span[0]);
      right = swimming ? Math.min(right, span[1]) : Math.max(right, span[1]);
    }
    if (left > right) return null;
    const margin = swimming ? 9 : -20;
    return [pond.x + left + margin, pond.x + right - margin];
  }

  const swimRows = [], bankRows = [];
  if (pond) {
    for (let y = pond.y - 16; y <= pond.y + pond.rows.length + 16; y++) {
      swimRows[y] = shoreLimits(y, true);
      bankRows[y] = shoreLimits(y, false);
    }
  }
  function pasture(x, y) {
    // Barn and coop animal doors join the open grazing area from the north.
    if (inside(x, y, 1339, 157, 1355, 182) || inside(x, y, 1458, 158, 1474, 182)) return true;
    if (!inside(x, y, 1182, 178, 1629, 405)) return false;
    if (y > 374 && (x < 1204 || x > 1598)) return false; // hedge at either lower corner
    const bank = bankRows[Math.round(y)];
    return !bank || !between(x, bank[0], bank[1]);
  }
  function swimming(x, y) {
    const water = swimRows[Math.round(y)];
    return water && between(x, water[0], water[1]);
  }
  function lanes(x, y) {
    return inside(x, y, 160, 173, 1128, 185)
      || inside(x, y, 427, 177, 437, 444)
      || inside(x, y, 774, 177, 780, 444)
      || inside(x, y, 1114, 177, 1126, 444)
      || inside(x, y, 427, 439, 1126, 445);
  }
  function clearLine(from, to, safe) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const checks = Math.ceil(Math.hypot(dx, dy) / 2);
    for (let i = 0; i <= checks; i++) {
      const t = checks ? i / checks : 0;
      if (!safe(from[0] + dx * t, from[1] + dy * t)) return false;
    }
    return true;
  }
  function navigation(safe, left, top, right, bottom) {
    const points = [], edges = [], index = new Map();
    // Only adjacent, traversable cells are joined. This graph is built once per habitat.
    for (let y = top; y <= bottom; y += step) {
      for (let x = left; x <= right; x += step) {
        if (!safe(x, y)) continue;
        const id = points.length, point = [x, y];
        points.push(point);
        edges.push([]);
        index.set(y * 2048 + x, id);
        for (const other of [index.get(y * 2048 + x - step), index.get((y - step) * 2048 + x)]) {
          if (other !== undefined && clearLine(point, points[other], safe)) {
            edges[id].push(other);
            edges[other].push(id);
          }
        }
      }
    }
    // Narrow strips between the bank and bushes can form isolated grid cells.
    // Pick destinations only in the area connected to the northern entrance.
    const available = points.length ? [0] : [];
    const connected = new Set(available);
    for (let i = 0; i < available.length; i++) {
      for (const next of edges[available[i]]) {
        if (connected.has(next)) continue;
        connected.add(next);
        available.push(next);
      }
    }
    return {safe, points, edges, available};
  }
  const roads = navigation(lanes, 160, 176, 1128, 448);
  const field = pond && navigation(pasture, 1176, 160, 1632, 408);
  const water = pond && navigation(swimming, pond.x, pond.y, pond.x + 256, pond.y + pond.rows.length);

  return function plan(kind, x, y) {
    const pet = kind === 'dog' || kind === 'cat' || kind === 'horse';
    const map = pet ? roads : kind === 'Duck' ? water : field;
    if (!map) return [];
    const {safe, points, edges, available} = map, start = [x, y];
    const longTrip = random() < .32;
    const min = longTrip ? 60 : 15;
    const max = longTrip ? (pet ? 265 : 180) : (kind === 'Duck' ? 65 : 90);
    let closest = -1, closestDistance = Infinity;
    const candidates = [];
    for (const i of available) {
      const p = points[i], d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < closestDistance && d <= step * step * 2 && clearLine(start, p, safe)) {
        closest = i;
        closestDistance = d;
      }
      if (d >= min * min && d <= max * max) candidates.push(i);
    }
    if (closest === -1 || !candidates.length) return [];
    const end = candidates[Math.floor(random() * candidates.length)];
    const tile = points[end];
    const jitter = [tile[0] + Math.round(random() * 6 - 3), tile[1] + Math.round(random() * 6 - 3)];
    const goal = clearLine(tile, jitter, safe) ? jitter : tile;
    if (clearLine(start, goal, safe)) return [goal];

    // A different arm of the farm road or the far bank may require a detour.
    // Remove intermediate grid steps wherever a direct segment is safe.
    const previous = new Int32Array(points.length).fill(-1), queue = [closest];
    previous[closest] = closest;
    for (let n = 0; n < queue.length && previous[end] === -1; n++) {
      const here = queue[n];
      for (const next of edges[here]) {
        if (previous[next] !== -1) continue;
        previous[next] = here;
        queue.push(next);
      }
    }
    if (previous[end] === -1) return [];
    const reversed = [goal];
    for (let i = end; i !== closest; i = previous[i]) reversed.push(points[i]);
    reversed.push(points[closest]);
    const path = [];
    let from = start;
    for (let i = reversed.length - 1; i >= 0;) {
      while (i > 0 && clearLine(from, reversed[i - 1], safe)) i--;
      from = reversed[i--];
      path.push(from);
    }
    return path;
  };
}
