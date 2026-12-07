// Exercise the same planner used by the browser against the four shipped maps.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'reviews/05-composed/estate-roaming.js'), 'utf8');
const createRoaming = vm.runInNewContext(source + '\ncreateEstateRoaming');
const pets = new Set(['cat', 'dog', 'horse']);

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function inWater(pond, x, y) {
  const span = pond.rows[Math.floor(y - pond.y)];
  return span?.length === 2 && x >= pond.x + span[0] && x <= pond.x + span[1];
}

function validFoot(kind, pond, x, y) {
  if (pets.has(kind)) {
    // Compare to the paved tiles actually drawn by compose_spring_estate, including the field lanes.
    const col = Math.floor(x / 16), row = Math.floor(y / 16);
    if (row === 27) return col >= 2 && col < 105;
    if (row === 10 || row === 11) return col >= 2 && col < 71;
    return row >= 0 && row < 28 && [26, 27, 48, 69, 70].includes(col);
  }
  if (kind === 'Duck') {
    return inWater(pond, x - 4, y - 4) && inWater(pond, x + 4, y - 4) &&
      inWater(pond, x, y - 8) && inWater(pond, x, y);
  }
  // Manor layout: barn and coop doors face south, enclosure ends at the front fence.
  return x > 1160 && x < 1656 && y >= 157 && y < 424 &&
    !inWater(pond, x - 4, y) && !inWater(pond, x + 4, y) && !inWater(pond, x, y);
}

function simulate(scene, animal, seed) {
  const [kind, , , spawn] = animal;
  let [x, y] = Array.isArray(spawn[0]) ? spawn[0] : spawn;
  const plan = createRoaming(scene.pond, seededRandom(seed));
  let left = x, right = x, top = y, bottom = y;
  let firstDestination;
  for (let trip = 0; trip < 32; trip++) {
    const route = plan(kind, x, y);
    assert.ok(route.length, `no destination for ${kind} from ${x},${y} (seed ${seed})`);
    firstDestination ??= route.at(-1).join(',');
    for (const [tx, ty] of route) {
      assert.ok(Number.isFinite(tx) && Number.isFinite(ty));
      const steps = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y)));
      for (let i = 0; i <= steps; i++) {
        const px = x + (tx - x) * i / steps, py = y + (ty - y) * i / steps;
        if (!validFoot(kind, scene.pond, px, py)) {
          assert.fail(`${kind} left its terrain at ${px.toFixed(1)},${py.toFixed(1)} (seed ${seed})`);
        }
      }
      x = tx;
      y = ty;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return {firstDestination, width: right - left, height: bottom - top};
}

for (const season of ['spring', 'summer', 'fall', 'winter']) {
  const dir = path.join(root, 'assets/landscape/native-spring-estate', season === 'spring' ? '' : season);
  const scene = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  assert.equal(scene.animals.some(([kind]) => kind === 'Duck'), season !== 'winter');
  if (season === 'winter') assert.ok(scene.animals.every(([kind]) => pets.has(kind)));
  for (const animal of scene.animals) {
    const samples = [13, 241, 1801, 71591, 419830, 1098563].map(seed => simulate(scene, animal, seed));
    const label = `${season} ${animal[0]}`;
    // Older closed trails spanned at most 131 px for pets and 87 px for pasture animals.
    const minimumWidth = pets.has(animal[0]) ? 155 : 105;
    assert.ok(Math.max(...samples.map(r => r.width)) >= minimumWidth, label + ' hardly ranged horizontally');
    assert.ok(Math.max(...samples.map(r => r.height)) >= 58, label + ' hardly ranged vertically');
    assert.ok(new Set(samples.map(r => r.firstDestination)).size >= 3, label + ' repeats the same first outing');
  }
}
console.log('PASS: seeded animal journeys across all four seasons, bounds, shoreline and range.');
