const $ = (id) => document.getElementById(id),
  T = THREE,
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-10, 10, 8, -8, 0.1, 165),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0xa0dddc);
scene.fog = new T.FogExp2(0xb8e6d6, 0.008);
scene.add(new T.HemisphereLight(0xfff9eb, 0xf4c5d5, 1.95));
let sun = new T.DirectionalLight(0xffefc9, 2.05);
sun.position.set(-20, 34, 15);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -37,
  right: 37,
  top: 72,
  bottom: -72,
  near: 1,
  far: 150,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.025;
sun.shadow.bias = -0.0003;
scene.add(sun);
const group = (p, x = 0, y = 0, z = 0) => {
    let o = new T.Group();
    p.add(o);
    o.position.set(x, y, z);
    return o;
  },
  world = group(scene),
  mats = {},
  shapes = {},
  pi = Math.PI;
function mesh(p, g, c, x, y, z, w, h, d) {
  let o = new T.Mesh(
    g,
    (mats[c] ??= new T.MeshStandardMaterial({
      color: c,
      roughness: 0.95,
      flatShading: true,
    })),
  );
  p.add(o);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const box = (p, c, x, y, z, w, h, d) =>
    mesh(p, (shapes.b ??= new T.BoxGeometry()), c, x, y, z, w, h, d),
  ball = (p, c, x, y, z, w, h = w, d = w, n = 1) =>
    mesh(
      p,
      (shapes["s" + n] ??= new T.DodecahedronGeometry(1, n)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    ),
  cyl = (p, c, x, y, z, r, h, top = r, n = 12) =>
    mesh(
      p,
      (shapes["c" + n + "_" + top / r] ??= new T.CylinderGeometry(
        top / r,
        1,
        1,
        n,
      )),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
    ),
  gold = 0xffb934,
  wood = 0x834734,
  cream = 0xffe4ae,
  ink = 0x32263e;
function star(p, x, y, z, r) {
  for (let i of [-1, 1])
    cyl(p, 0xffdc50, x, y + i * r * 0.5, z, r * 0.53, r, 0, 4).rotation.z =
      i < 0 ? pi : 0;
}
let seed = 44;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function tree(x, z, s = 1) {
  let p = group(world, x, 0, z);
  p.scale.setScalar(s);
  cyl(p, wood, 0, 1, 0, 0.29, 2, 0.19, 7);
  if (rand() < 0.47) {
    for (let i = 0; i < 3; i++)
      cyl(
        p,
        [0x216963, 0x27866a, 0x4aab71][i],
        0,
        1.8 + i * 0.85,
        0,
        1.42 - i * 0.25,
        2.5,
        0,
        9,
      );
  } else {
    let c = [0x77bd47, 0xe6904b, 0x3ba875, 0xa1c947, 0xff9384][
      Math.floor(rand() * 5)
    ];
    for (let i = -1; i <= 1; i++)
      ball(
        p,
        c,
        i * 0.72,
        3.25 - Math.abs(i) * 0.73,
        i * 0.18,
        1.25,
        1.4,
        1.22,
        0,
      );
    for (let i = 0; i < 5; i++)
      ball(
        p,
        rand() > 0.5 ? gold : 0xed503a,
        rand() * 2 - 1,
        2.1 + rand() * 1.25,
        1,
        0.14,
      );
  }
}
function fence(x, z, count) {
  for (let j = 0; j < count; j++) {
    let a = x + j * 0.76;
    box(world, cream, a, 0.54, z, 0.24, 1.1, 0.24);
    cyl(world, cream, a, 1.16, z, 0.18, 0.18, 0, 4).rotation.y = pi / 4;
  }
  for (let y of [0.37, 0.81])
    box(
      world,
      0xd69960,
      x + 0.38 * (count - 1),
      y,
      z - 0.08,
      count * 0.76,
      0.16,
      0.13,
    );
}
// Ground-plane footprints include space for the avatar's cloak. The scene
// batches static meshes, so register their bounds before batching.
const buildings = [];
const radius = 0.78;
function footprint(x, z, width, depth, porch = 0) {
  buildings.push({
    left: x - width / 2 - radius,
    right: x + width / 2 + radius,
    back: z - depth / 2 - radius,
    front: z + depth / 2 + radius + porch,
  });
}
let permanentCount = 0,
  route = [];
const ground = (x, z) => new T.Vector3(x, 0, z);
const inTown = (p) => Math.abs(p.x) <= 23 && p.z >= -56 && p.z <= 24;
const freePoint = (p) =>
  inTown(p) &&
  !buildings.some(
    (b) => p.x > b.left && p.x < b.right && p.z > b.back && p.z < b.front,
  );
// Slab intersection tests the entire movement, even on a slow frame.
function clearSegment(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const r of buildings) {
    if (
      Math.max(a.x, b.x) <= r.left ||
      Math.min(a.x, b.x) >= r.right ||
      Math.max(a.z, b.z) <= r.back ||
      Math.min(a.z, b.z) >= r.front
    )
      continue;
    const x1 = dx ? (r.left - a.x) / dx : -Infinity,
      x2 = dx ? (r.right - a.x) / dx : Infinity;
    const z1 = dz ? (r.back - a.z) / dz : -Infinity,
      z2 = dz ? (r.front - a.z) / dz : Infinity;
    if (
      Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) <
      Math.min(1, Math.max(x1, x2), Math.max(z1, z2))
    )
      return false;
  }
  return true;
}
function nearestOpen(point) {
  if (freePoint(point)) return point;
  // A new structure can appear directly over the current position.
  for (let ring = 1; ring < 240; ring++) {
    for (let k = 0; k < 32; k++) {
      const a = (k * Math.PI) / 16,
        p = ground(
          point.x + ring * 0.25 * Math.sin(a),
          point.z + ring * 0.25 * Math.cos(a),
        );
      if (freePoint(p)) return p;
    }
  }
  return ground(0, 5);
}
// Visibility graph with A* search. Replan only on a new destination or scene change.
function pathAround(start, end) {
  if (clearSegment(start, end)) return [end];
  const pts = [start, end];
  for (const b of buildings)
    for (const x of [b.left - 0.045, b.right + 0.045])
      for (const z of [b.back - 0.045, b.front + 0.045]) {
        const p = ground(x, z);
        if (freePoint(p)) pts.push(p);
      }
  const cost = pts.map(() => Infinity),
    from = [],
    done = new Set();
  cost[0] = 0;
  while (true) {
    let current = -1,
      score = Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (done.has(i) || cost[i] === Infinity) continue;
      const f = cost[i] + pts[i].distanceTo(end);
      if (f < score) {
        current = i;
        score = f;
      }
    }
    if (current < 0) return [];
    if (current === 1) {
      const path = [];
      for (let i = 1; i !== 0; i = from[i]) path.unshift(pts[i]);
      return path;
    }
    done.add(current);
    for (let j = 1; j < pts.length; j++) {
      if (done.has(j)) continue;
      const g = cost[current] + pts[current].distanceTo(pts[j]);
      if (g < cost[j] && clearSegment(pts[current], pts[j])) {
        cost[j] = g;
        from[j] = current;
      }
    }
  }
}
function navigateTo(x, z, jump) {
  const p = player.position;
  target.copy(nearestOpen(ground(x, z)));
  if (jump) p.copy(target);
  else if (!freePoint(p)) p.copy(nearestOpen(p));
  route = pathAround(p, target.clone());
  if (jump || !freePoint(pet.position)) pet.position.copy(p);
  if (jump || !freePoint(buddy.position)) buddy.position.copy(p);
}
function slide(p, dx, dz) {
  const dest = ground(
    Math.max(-23, Math.min(23, p.x + dx)),
    Math.max(-56, Math.min(24, p.z + dz)),
  );
  if (clearSegment(p, dest)) return dest;
  // Resolve the two axes separately and keep tangential velocity.
  for (const axis of ["x", "z"]) {
    const trial = p.clone();
    trial[axis] = dest[axis];
    if (clearSegment(p, trial)) {
      p = trial;
      continue;
    }
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 12; i++) {
      const t = (lo + hi) / 2;
      trial[axis] = p[axis] + t * (dest[axis] - p[axis]);
      if (clearSegment(p, trial)) lo = t;
      else hi = t;
    }
    trial[axis] = p[axis] + lo * (dest[axis] - p[axis]);
    p = trial;
  }
  // Don't cut diagonally across the corner between two rendered positions.
  return p;
}
function travel(dt, manual) {
  const p = player.position,
    old = p.clone();
  if (manual) {
    route.length = 0;
    const k = keysDown;
    const dx = +(k.d || k.arrowright || 0) - (k.a || k.arrowleft || 0);
    const dz = +(k.s || k.arrowdown || 0) - (k.w || k.arrowup || 0);
    const step = (7 * dt) / Math.max(1, Math.hypot(dx, dz));
    let next = slide(p, dx * step, dz * step);
    if (!clearSegment(p, next)) next = slide(p, dx * step, 0);
    p.copy(next);
    target.copy(p);
  } else if (route.length) {
    const goal = route[0],
      dist = p.distanceTo(goal);
    const speed = Math.max(7, Math.min(38, p.distanceTo(target) * 5));
    if (dist <= speed * dt) {
      p.copy(goal);
      route.shift();
    } else p.lerp(goal, (speed * dt) / dist);
  }
  return p.clone().sub(old);
}
function companionOffset(dx, dz, avoid = null) {
  const p = player.position;
  for (const [x, z] of [
    [dx, dz],
    [dx, 0],
    [0, Math.abs(dx)],
    [-dx, dz],
    [0, -Math.abs(dx)],
    [dx * 0.45, 0],
  ]) {
    const q = ground(p.x + x, p.z + z);
    if (
      inTown(q) &&
      clearSegment(p, q) &&
      (!avoid || avoid.distanceTo(q) > 1.24)
    )
      return q;
  }
  return p.clone();
}
function followTrail(p, dx, dz, dt, avoid = null) {
  let dest = companionOffset(dx, dz, avoid);
  if (!clearSegment(p, dest)) {
    if (clearSegment(p, player.position)) dest = player.position;
    else dest = pathAround(ground(p.x, p.z), player.position)[0] || p;
  }
  p.lerp(dest, Math.min(1, dt * 9));
}
function followPet(t, dt) {
  const p = pet.position,
    x = p.x,
    z = p.z;
  followTrail(p, -1.28, 0.6, dt);
  animateTux(p.x - x, p.z - z, dt, t);
}

function house(x, z, c) {
  footprint(x, z, 5.2, 4.2, 0.48);
  let p = group(world, x, 0, z);
  box(p, cream, 0, 1.58, 0, 5, 3.16, 4);
  box(p, wood, 0, 0.22, 0, 5.2, 0.4, 4.2);
  for (let s of [-1, 1]) {
    box(p, wood, s * 2.39, 1.6, 2, 0.23, 3.2, 0.19);
    box(p, wood, s * 1.61, 1.62, 2.04, 1.13, 1.35, 0.2);
    box(p, 0xffd06a, s * 1.61, 1.62, 2.16, 0.92, 1.1, 0.08);
    for (let j = 0; j < 2; j++)
      box(p, wood, s * 1.61, 1.62, 2.23, j ? 0.09 : 1, j ? 1.2 : 0.09, 0.1);
    box(p, wood, s * 1.61, 0.91, 2.3, 1.4, 0.22, 0.5);
    for (let j = -2; j <= 2; j++)
      ball(
        p,
        j % 2 ? 0xff7572 : 0xffdc53,
        s * 1.61 + j * 0.22,
        1.12,
        2.45,
        0.15,
      );
    for (let j = 0; j < 5; j++) {
      let b = box(p, c, 0, 5 - j * 0.49, s * (0.3 + j * 0.54), 6.1, 0.28, 0.95);
      b.rotation.x = s * 0.72;
    }
    box(p, wood, 0, 2.88, s * 2.65, 6.2, 0.22, 0.2);
  }
  box(p, wood, 1.55, 4.9, -0.94, 0.7, 2, 0.68);
  box(p, 0x995248, 1.55, 5.93, -0.94, 0.93, 0.28, 0.9);
  for (let [r, color, d] of [
    [0.88, wood, 2.12],
    [0.69, 0x32787c, 2.21],
  ]) {
    box(p, color, 0, 0.86, d, 2 * r, 1.72, 0.16);
    ball(p, color, 0, 1.7, d, r, r, 0.1);
  }
  star(p, 0, 1.77, 2.39, 0.32);
  ball(p, gold, 0.47, 0.92, 2.35, 0.11);
  box(p, 0xf2cb95, 0, 0.14, 2.49, 2, 0.26, 0.85);
}
box(world, 0x47baba, 0, -0.62, 0, 160, 0.7, 160);
box(world, 0x91ca58, 0, -0.28, 0, 51, 0.55, 55);
for (let [x, z, w, d] of [
  [0, 0, 4.6, 48],
  [0, 5, 43, 3.7],
  [0, -9, 42, 3.8],
  [-13, 12, 4, 14],
  [13, 12, 4, 14],
  [0, 19, 29, 3.5],
])
  box(world, 0xedbf7c, x, 0, z, w, 0.045, d).castShadow = false;
for (let i = 0; i < 1700; i++) {
  let x = rand() * 50 - 25,
    z = rand() * 53 - 26;
  if (Math.abs(x + 18.8) < 2.35 && Math.abs(z - 2.55) < 1.8) x -= 4;
  if (
    Math.abs(x) < 2.5 ||
    Math.abs(z - 5) < 1.96 ||
    Math.abs(z + 9) < 2 ||
    Math.abs(z - 19) < 2
  ) {
    if (rand() < 0.38)
      ball(world, 0xfad398, x, 0.025, z, 0.09 + rand() * 0.27, 0.014, 0.13, 0);
    continue;
  }
  if (i % 7 === 0) {
    let c = [0xfff5cc, 0xff7972, 0xffba20, 0xc385ef][i % 4];
    for (let j = 0; j < 3; j++) {
      ball(world, 0x509742, x + j * 0.19, 0.15, z, 0.065, 0.18, 0.07, 0);
      ball(world, c, x + j * 0.19, 0.31, z, 0.116, 0.1, 0.12, 0);
    }
  } else
    ball(world, i % 2 ? 0xaad85b : 0x77ba51, x, 0.02, z, 0.21, 0.066, 0.12, 0);
}
for (let i = 0; i < 33; i++) {
  for (let s of [-1, 1]) {
    tree(s * (22 + rand() * 3), rand() * 51 - 26, 0.8 + rand() * 0.7);
    const edge = rand() * 50 - 25;
    tree(
      s < 0 && Math.abs(edge) < 5 ? edge + 11 : edge,
      s < 0 ? -56 - rand() : 23 + rand() * 4,
      0.85 + rand() * 0.46,
    );
  }
}
for (let x of [-19, -10, -6, 6, 10, 19])
  for (let z of [-16, -5, 1, 12, 16])
    if (z !== -5 || x !== 6)
      tree(x === -19 && z === 1 ? -22 : x, z, 0.8 + rand() * 0.58);
house(-13, 0, 0x3589a3);
house(13, 0, 0xc95350);

house(14, 14, 0xf3853c);

house(14, -14, 0x389974);
for (let x of [-21, 3]) fence(x, -3, 25);
for (let s of [-1, 1]) {
  box(world, wood, s * 2.8, 1.85, -3, 0.52, 3.7, 0.55);
  cyl(world, 0x237b72, s * 2.8, 4.1, -3, 0.7, 1.2, 0, 6);
  star(world, s * 2.8, 4.86, -3, 0.32);
}
box(world, wood, 0, 3.4, -3, 5.8, 0.65, 0.45);
for (let x = -2; x <= 2; x++)
  cyl(
    world,
    x % 2 ? gold : 0xff7565,
    x,
    2.86,
    -3,
    0.37,
    0.56,
    0,
    3,
  ).rotation.z = pi;
// Downtown sits north of the castle. Coordinates are the walkable front steps.
const downtown = [
  [
    "/boot",
    0,
    -51,
    "City entrance",
    "The gate opens at startup. Linux keeps boot files here, including the kernel image.",
  ],
  [
    "/lib",
    -15,
    -43,
    "Library",
    "Shared libraries contain code that many programs can use. A single book can serve many readers.",
  ],
  [
    "/media",
    13,
    -43,
    "Market mall",
    "Removable media such as USB drives can appear here when mounted. An empty mall means no shops are open.",
  ],
  [
    "/usr",
    -3,
    -43,
    "Program park",
    "The paths lead to applications, libraries and shared data. Personal files live under /home.",
  ],
  [
    "/usr/bin",
    6.5,
    -29,
    "Tool warehouse",
    "The park’s tool warehouse holds user commands. /bin is a symbolic link to this directory.",
  ],
  [
    "/usr/sbin",
    14,
    -29,
    "Service warehouse",
    "Administrative programs are stored here. /sbin points to the same warehouse.",
  ],
  [
    "/var",
    -15,
    -29,
    "Downtown courthouse",
    "The courthouse keeps records that change as the town runs. Its records office at /var/log holds event logs.",
  ],
  [
    "/var/log",
    -21,
    -29,
    "Records office",
    "System logs record events over time. Inspect the directory with ls /var/log.",
  ],
  [
    "/tmp",
    -6.5,
    -29,
    "Construction site",
    "A workspace for temporary files. They may be cleared, so keep important work in your home.",
  ],
  [
    "/bin",
    6.5,
    -29,
    "Tool warehouse",
    "This entrance is a symbolic link to /usr/bin. Try readlink /bin to see the destination.",
  ],
  [
    "/sbin",
    14,
    -29,
    "Service warehouse",
    "This entrance is a symbolic link to /usr/sbin. Some tools inside need elevated privileges.",
  ],
  [
    "/mnt",
    22,
    -29,
    "Seaport",
    "Mounting attaches a filesystem to a directory. A ship docking here represents a volume arriving at /mnt.",
  ],
  [
    "/etc",
    -14,
    -10,
    "Engineering hall",
    "The engineers keep system configuration here, including the host name and service settings.",
  ],
  [
    "/proc",
    7,
    -9,
    "System billboard",
    "Read the information pages for a snapshot of this simulated Linux system.",
  ],
];
const cityInfo = new Map(
  downtown.map(([path, x, z, title, info]) => [path, { title, info }]),
);
// Use the same scene graph and collision footprints as the village.
const slate = 0x385474,
  ivory = 0xffedc8,
  copper = 0xc55d42,
  jade = 0x258b82,
  glass = 0x8ad9df;
box(world, 0x8bc95f, 0, -0.28, -42.5, 51, 0.55, 30);
function avenue(x, z, w, d) {
  box(world, 0xe7b978, x, w > d ? 0.011 : 0.019, z, w, 0.05, d).castShadow =
    false;
}
for (const z of [-29, -43]) avenue(0, z, 46, 3.1);
for (const x of [-9, 9]) avenue(x, -19, 3, 22);
avenue(0, -42, 3.7, 30);
for (const x of [-21, 21]) avenue(x, -36, 2, 15);
function lot(x, z, w, d, h, color, trim) {
  const p = group(world, x, 0, z);
  footprint(x, z, w, d, 0.32);
  box(p, color, 0, h / 2, 0, w, h, d);
  box(p, slate, 0, 0.21, 0, w + 0.13, 0.42, d + 0.13);
  box(p, trim, 0, h, 0, w + 0.44, 0.37, d + 0.44);
  box(p, ivory, 0, h - 0.31, 0, w + 0.19, 0.21, d + 0.19);
  return p;
}
function entrance(p, x, z) {
  if (p.position.x === -15 && p.position.z === -33.4) {
    box(p, ink, x, 1.13, z, 1.55, 2.26, 0.22);
  } else {
    box(p, wood, x, 1.13, z, 1.55, 2.26, 0.22);
    box(p, jade, x, 1.06, z + 0.08, 1.27, 2.11, 0.16);
    box(p, gold, x, 0.94, z + 0.18, 0.12, 0.36, 0.1);
  }
  for (let i = 0; i < 2; i++)
    box(
      p,
      ivory,
      x,
      0.1 + i * 0.16,
      z + 0.4 - i * 0.2,
      2.2 - i * 0.2,
      0.2,
      0.86 - i * 0.35,
    );
}
function windowPane(p, x, y, z) {
  box(p, wood, x, y, z, 1.13, 1.52, 0.18);
  box(p, glass, x, y, z + 0.06, 0.91, 1.29, 0.13);
  box(p, ivory, x, y, z + 0.14, 0.082, 1.33, 0.06);
  box(p, ivory, x, y, z + 0.14, 0.94, 0.08, 0.06);
}
function crate(p, x, y, z) {
  box(p, 0xb57346, x, y, z, 0.85, 0.85, 0.85);
  for (const a of [-1, 1])
    box(p, 0xf5bd76, x, y, z + 0.44, 0.1, 1.02, 0.055).rotation.z = a * 0.79;
}
function dial(p, x, y, z, r) {
  const d = group(p, x, y, z);
  d.rotation.x = pi / 2;
  cyl(d, slate, 0, 0, 0, r, 0.21);
  cyl(d, ivory, 0, 0.13, 0, r * 0.84, 0.09);
  return d;
}
// Courthouse with a clock tower, a colonnade and a separate archive wing.
{
  const p = lot(-15, -33.4, 7.3, 4.4, 4, 0xf3bb86, slate);
  entrance(p, 0, 2.22);
  for (const s of [-1, 1]) {
    windowPane(p, s * 2.41, 1.82, 2.21);
    for (const x of [1.24, 3.26]) {
      cyl(p, ivory, s * x, 1.93, 2.52, 0.226, 3.45, 0.195, 12);
      for (const y of [0.34, 3.56]) cyl(p, gold, s * x, y, 2.52, 0.318, 0.19);
    }
    box(p, copper, s * 1.7, 4.66, 1, 3.83, 0.23, 3.41).rotation.z = -s * 0.33;
  }
  box(p, ivory, 0, 5.26, 1.04, 2.42, 2.48, 2.46);
  const clock = dial(p, 0, 5.45, 2.38, 0.92);
  for (let i = 0; i < 12; i++)
    ball(
      clock,
      slate,
      0.66 * Math.sin((i * pi) / 6),
      0.19,
      0.66 * Math.cos((i * pi) / 6),
      0.045,
    );
  box(clock, ink, 0, 0.205, -0.25, 0.084, 0.05, 0.54);
  box(clock, ink, 0.17, 0.21, 0.09, 0.42, 0.05, 0.084).rotation.y = -0.5;
  cyl(p, jade, 0, 6.91, 1.04, 1.96, 1.25, 0.18, 4).rotation.y = pi / 4;
  star(p, 0, 7.68, 1.04, 0.36);
  const archive = lot(-21, -33, 3.4, 3.45, 2.96, 0xe49769, slate);
  entrance(archive, 0, 1.75);
  for (let j = 0; j < 3; j++) {
    box(archive, wood, 0, 3.45 + j * 0.29, 0, 2.15, 0.26, 1.2);
    box(archive, gold, 0, 3.45 + j * 0.29, 0.62, 0.57, 0.09, 0.07);
  }
}
// Library book stacks and open book over the entrance.
{
  const p = lot(-15, -47.5, 8, 4.5, 4.24, 0x8e5161, 0x473860);
  entrance(p, 0, 2.29);
  for (const side of [-1, 1]) {
    const x = side * 2.45;
    box(p, wood, x, 1.99, 2.3, 2.43, 3.15, 0.19);
    for (let j = 0; j < 3; j++) {
      box(p, ivory, x, 0.57 + j, 2.5, 2.48, 0.085, 0.46);
      for (let i = 0; i < 7; i++) {
        const h = 0.57 + 0.095 * ((i + j) % 4);
        box(
          p,
          [0xea7766, 0xdab345, 0x8ddbd5, 0x7192cb][(i + j) % 4],
          x - 0.96 + i * 0.32,
          0.63 + j + h / 2,
          2.48,
          0.278,
          h,
          0.27,
        );
      }
    }
    for (const [y, c] of [
      [4.85, jade],
      [4.98, ivory],
    ])
      box(p, c, side * 0.96, y, 0, 2.04, 0.18, 2.26).rotation.z = side * 0.32;
  }
  star(p, 0, 3.24, 2.42, 0.54);
}
// Two freight depots with rolling doors and exterior crates.
for (const [x, paint, roof] of [
  [6.5, 0x96cdc2, jade],
  [14, 0xf4ac79, copper],
]) {
  const p = lot(x, -33, 5.45, 3.9, 3.05, paint, roof);
  for (const s of [-1, 1]) {
    box(p, roof, 1.44 * s, 3.67, 0, 3.27, 0.21, 4.36).rotation.z = -s * 0.36;
    box(p, ivory, 2.39 * s, 1.51, 2, 0.23, 2.88, 0.18);
  }
  box(p, slate, 0, 1.18, 2, 2.56, 2.36, 0.15);
  for (let j = 0; j < 7; j++)
    box(p, 0x83a2b1, 0, 0.48 + 0.267 * j, 2.12, 2.28, 0.204, 0.12);
  crate(p, -1.81, 0.45, 2.19);
  if (x === 14) crate(p, -1.81, 1.31, 2.19);
  ball(p, gold, 1.8, 2.18, 2.15, 0.25);
}
// Engineering hall with brass pipes and a turning cog.
const engineering = lot(-14, -14, 5.3, 4.1, 3.75, 0x72b4bf, slate);
entrance(engineering, 0, 2.08);
const cog = group(scene, -14, 3.68, -11.7);
cyl(cog, gold, 0, 0, 0, 0.84, 0.22, 0.84, 16).rotation.x = pi / 2;
cyl(cog, slate, 0, 0, 0.14, 0.43, 0.16).rotation.x = pi / 2;
for (let i = 0; i < 10; i++) {
  const spoke = group(cog);
  spoke.rotation.z = (i * pi) / 5;
  box(spoke, gold, 0, 0.914, 0, 0.32, 0.35, 0.2);
}
for (const side of [-1, 1]) {
  windowPane(engineering, side * 1.73, 1.63, 2.06);
  cyl(engineering, copper, side * 1.83, 4.16, -0.55, 0.36, 2.34);
  for (const y of [4.18, 5.31])
    cyl(engineering, gold, side * 1.83, y, -0.55, 0.48, 0.22);
}
// A covered shopping arcade with three awnings and a glass dome.
{
  const p = lot(13, -47.5, 11, 4.6, 3.76, 0xffdab4, 0xb95067);
  ball(p, glass, 0, 3.91, 0, 2.68, 1.63, 1.97, 2);
  for (const side of [-1, 0, 1]) {
    const c = [jade, copper, 0x9961be][side + 1];
    for (let j = -3; j <= 3; j++)
      box(
        p,
        j % 2 ? ivory : c,
        side * 3.5 + j * 0.464,
        2.71,
        2.81,
        0.461,
        0.19,
        1.41,
      ).rotation.x = 0.36;
    if (side === 0) entrance(p, 0, 2.32);
    else {
      box(p, slate, side * 3.5, 1.38, 2.32, 2.93, 1.95, 0.16);
      box(p, glass, side * 3.5, 1.38, 2.44, 2.69, 1.75, 0.14);
      for (let j = -1; j <= 1; j++)
        box(
          p,
          j ? c : gold,
          side * 3.5 + j * 0.8,
          0.91,
          2.62,
          0.59,
          0.64,
          0.32,
        );
    }
  }
}
// The startup gate spans the road, leaving the middle open.
for (const s of [-1, 1]) {
  const x = s * 3.48;
  footprint(x, -54, 2.72, 2.72);
  box(world, slate, x, 2, -54, 2.72, 4, 2.72);
  cyl(world, jade, x, 4.99, -54, 2.41, 2.16, 0, 4).rotation.y = pi / 4;
  star(world, x, 3, -52.57, 0.49);
  box(world, slate, s * 15, 1.12, -54, 20.5, 2.24, 1.2);
  footprint(s * 15, -54, 20.5, 1.2);
  for (let j = 0; j < 10; j++)
    box(world, ivory, s * (5.66 + 2 * j), 2.48, -54, 1.05, 0.5, 1.18);
}
box(world, wood, 0, 3.7, -54, 4.48, 0.91, 1.3);
star(world, 0, 3.84, -53.29, 0.51);
for (const s of [-1, 1])
  for (const z of [-49, -51]) cyl(world, gold, s * 1.84, 0.46, z, 0.16, 0.96);
// The park and its tool kiosk.
for (const [x, z] of [
  [-8, -48],
  [-6, -49],
  [4, -49],
  [6, -46],
  [-6, -36],
  [4, -36],
  [21, -47],
  [-22, -46],
  [-21, -37],
  [21, -36],
  [-18, -23],
  [15, -23],
  [19, -18],
  [-11, -20],
])
  tree(x, z, 0.88);
for (const side of [-1, 1]) {
  const x = side * 3.8;
  box(world, wood, x, 0.54, -45.7, 2.48, 0.19, 0.85);
  box(world, wood, x, 0.99, -46.05, 2.48, 0.62, 0.14);
  for (const s of [-1, 1])
    box(world, slate, x + s * 0.86, 0.26, -45.7, 0.18, 0.53, 0.61);
  footprint(x, -45.7, 2.42, 0.78);
}
for (let i = 0; i < 90; i++) {
  const x = 2.4 + rand() * 4.6,
    z = -48.7 + rand() * 8.6;
  if (Math.abs(z + 43) > 1.75)
    ball(
      world,
      [0xff799a, ivory, gold][i % 3],
      i % 2 ? x : -x,
      0.17,
      z,
      0.15,
      0.2,
      0.15,
    );
}
const kiosk = group(world, 0, 0, -33.25);
footprint(0, -33.25, 2.38, 1.88);
for (const s of [-1, 1]) box(kiosk, wood, s, 1.2, 0, 0.19, 2.4, 0.19);
box(kiosk, jade, 0, 0.64, 0, 2.33, 1.26, 1.65);
box(kiosk, ivory, 0, 1.29, 0, 2.49, 0.12, 1.77);
cyl(kiosk, 0xe8664d, 0, 2.83, 0, 2.08, 1.12, 0.1, 6);
for (let i = -2; i <= 2; i++)
  box(
    kiosk,
    [slate, copper, gold][Math.abs(i)],
    i * 0.39,
    1.59,
    0,
    0.32,
    0.48,
    0.45,
  );
// Temporary construction yard.
{
  const p = group(world, -6.5, 0, -33);
  footprint(-6.5, -33, 4.7, 3.7);
  box(p, 0xb87f51, 0, 0.073, 0, 4.82, 0.14, 3.7);
  for (let j = 0; j < 6; j++) {
    box(p, gold, -1.4, 0.42 + j * 0.74, 0, 0.75, 0.73, 0.68);
    box(p, slate, -1.4, 0.42 + j * 0.74, 0.36, 0.11, 0.93, 0.1).rotation.z =
      j % 2 ? 0.76 : -0.76;
  }
  box(p, gold, -0.1, 4.58, 0, 5.66, 0.32, 0.62);
  box(p, slate, -2.41, 4.25, 0, 0.81, 0.54, 0.8);
  box(p, ink, 1.8, 3.38, 0, 0.055, 2.25, 0.055);
  crate(p, 1.8, 2.1, 0);
  for (let j = -2; j <= 2; j++) {
    const x = 0.92 * j;
    box(p, j % 2 ? ivory : gold, x, 0.84, 1.79, 0.92, 0.39, 0.17);
    if (j % 2 === 0) box(p, wood, x, 0.42, 1.75, 0.15, 0.84, 0.15);
    box(p, copper, x * 0.47, 0.34, 0.44, 0.85, 0.43, 0.54);
  }
  for (const x of [-2, 2]) {
    cyl(p, 0xf67434, x, 0.42, 2.07, 0.34, 0.84, 0.055, 8);
    cyl(p, ivory, x, 0.45, 2.07, 0.21, 0.14, 0.16, 8);
  }
}
// Process board, with stacked notices and brass drawing pins.
footprint(7, -11.95, 4.76, 0.53);
for (const s of [-1, 1])
  box(world, wood, 7 + s * 1.85, 1.82, -11.95, 0.25, 3.62, 0.25);
box(world, wood, 7, 2.51, -11.95, 4.89, 2.88, 0.25);
box(world, jade, 7, 2.51, -11.79, 4.62, 2.6, 0.14);
box(world, slate, 7, 4, -11.95, 5.25, 0.23, 0.86);
for (let j = -1; j <= 1; j++) {
  const x = 7 + j * 1.4;
  box(world, j === 0 ? 0xffdb81 : ivory, x, 2.49, -11.67, 1.17, 1.92, 0.1);
  ball(world, copper, x, 3.36, -11.57, 0.089);
  for (let k = 0; k < 5; k++)
    box(
      world,
      slate,
      x,
      3.06 - k * 0.27,
      -11.6,
      k % 2 ? 0.63 : 0.89,
      0.064,
      0.04,
    );
}
// The dock projects over the eastern shoreline.
for (let i = 0; i < 14; i++)
  box(
    world,
    i % 2 ? 0xbc8053 : 0xd99563,
    23.47,
    0.06,
    -33.5 + i * 0.48,
    5.51,
    0.18,
    0.456,
  );
for (const z of [-33.5, -30.48, -27.26]) {
  cyl(world, wood, 25.98, 0.26, z, 0.19, 1.35);
  cyl(world, ivory, 25.98, 0.86, z, 0.218, 0.16);
}
for (const x of [20.6, 21.58]) crate(world, x, 0.57, -32.41);
footprint(21.1, -32.41, 1.85, 0.86);
const ships = [0, 1].map((i) => {
  const p = group(scene);
  box(p, wood, 0, 0.42, 0, 2.06, 1.06, 4.1);
  for (const s of [-1, 1]) {
    ball(p, wood, 0, 0.45, s * 1.94, 1.04, 0.58, 1.16);
    box(p, ivory, s * 1.04, 0.78, 0, 0.099, 0.18, 4.1);
    for (let k = -1; k <= 1; k++)
      ball(p, gold, s * 1.05, 0.37, k, 0.08, 0.15, 0.15);
  }
  cyl(p, wood, 0, 2.46, 0, 0.084, 3.7);
  for (let j = 0; j < 9; j++) {
    const w = (9 - j) * 0.28;
    box(
      p,
      i ? 0xffa147 : ivory,
      0.31 - 0.017 * (j - 4) ** 2,
      1.43 + j * 0.29,
      (2.55 - w) / 2 - 0.82,
      0.102,
      0.298,
      w,
    );
  }
  box(p, i ? jade : copper, 0, 4.28, 0.54, 0.1, 0.48, 1.16);
  crate(p, 0, 1.38, -1.52);
  return p;
});
function harborTime(t) {
  cog.rotation.z = -t * 0.48;
  ships.forEach((ship, i) => {
    const phase = (t / 24 + i * 0.5) % 1;
    const away = Math.max(0, (Math.cos(phase * 2 * pi) + 0.44) / 1.44);
    ship.position.set(
      27.82 + away * (i ? 3.5 : 5),
      0.056 * Math.sin(t * 2.8 + i),
      -30 + (i ? 1 : -1) * away * 14,
    );
    ship.rotation.y = (i ? pi : 0) + (i ? -1 : 1) * 0.57;
    ship.rotation.z = 0.053 * Math.sin(t * 2.1 + i);
  });
}

footprint(0, -20, 11, 5, 0.25);
for (const x of [-5, 5]) footprint(x, -19, 3.6, 3.6);
footprint(0, -21, 3.6, 3.6);
// A shallow pool beside the cottage. Keep the bank clear of travel routes.
const pondX = -18.8,
  pondZ = 2.55;
footprint(pondX, pondZ, 4.2, 2.9);
const pond = group(world, pondX, 0, pondZ);
cyl(pond, 0x229bb0, 0, 0.055, 0, 2.15, 0.14, 2.15, 32).scale.z = 1.56;
cyl(pond, 0x56dacc, 0, 0.13, 0, 1.99, 0.02, 1.99, 32).scale.z = 1.42;
for (let i = 0; i < 28; i++) {
  const a = (i * 2 * pi) / 28;
  ball(
    pond,
    [0x809b95, 0xd4ccaa, 0xa8b8a2][i % 3],
    2.14 * Math.cos(a),
    0.082,
    1.54 * Math.sin(a),
    0.28,
    0.15 + 0.07 * Math.sin(i * 4),
    0.26,
  );
}
for (const side of [-1, 1]) {
  ball(pond, 0x55a958, side * 1.26, 0.155, side * 0.75, 0.33, 0.025, 0.22);
  ball(pond, 0xffafca, side * 1.26, 0.24, side * 0.75, 0.115, 0.11, 0.12);
  for (let j = 0; j < 4; j++) {
    const height = 0.36 + 0.14 * ((j * 2) % 3);
    cyl(
      pond,
      0x428a59,
      side * (1.4 + j * 0.145),
      height / 2,
      -0.94,
      0.038,
      height,
    );
    ball(
      pond,
      0xad693c,
      side * (1.4 + j * 0.145),
      height,
      -0.94,
      0.067,
      0.135,
      0.067,
    );
  }
}
const shoal = [
  [pondX, pondZ - 0.23, 0.14, 1, 0],
  [pondX, pondZ + 0.23, 0.14, -1, 2.9],
  ...[-1, 1].flatMap((s) =>
    [-14, -3, 5, 12, 18].map((z, i) => [s * 26.85, z, -0.27, s, i * 1.2]),
  ),
  ...[-1, 1].flatMap((s) =>
    [-15, 0, 14].map((x, i) => [x, s < 0 ? -58.8 : 28.8, -0.27, s, i * 1.8]),
  ),
].map(([x, z, surface, dir, delay], i) => {
  const fish = group(scene),
    color = [0xff7534, 0xffc12f, 0xfa6167][i % 3];
  ball(fish, color, 0, 0, 0, 0.41, 0.225, 0.16);
  ball(fish, cream, 0.05, -0.088, 0, 0.305, 0.143, 0.157);
  const tail = group(fish, -0.33, 0, 0);
  for (const s of [-1, 1]) {
    ball(tail, color, -0.13, 0.088 * s, 0, 0.21, 0.089, 0.052).rotation.z =
      -s * 0.6;
    ball(fish, ink, 0.234, 0.058, 0.128 * s, 0.044);
    ball(fish, color, -0.04, -0.044, 0.158 * s, 0.14, 0.04, 0.077).rotation.y =
      s * 0.42;
  }
  ball(fish, color, -0.084, 0.173, 0, 0.14, 0.113, 0.039);
  const splash = group(scene),
    drops = [];
  const ring = new T.Mesh(
    new T.RingGeometry(0.89, 1, 30),
    new T.MeshBasicMaterial({
      color: 0xe5ffff,
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -pi / 2;
  splash.add(ring);
  for (let j = 0; j < 7; j++)
    drops.push(ball(splash, 0xb4faff, 0, 0, 0, 0.047, 0.079, 0.047));
  return { fish, tail, splash, drops, ring, x, z, surface, dir, delay };
});
function animateFish(t) {
  for (const {
    fish,
    tail,
    splash,
    drops,
    ring,
    x,
    z,
    surface,
    dir,
    delay,
  } of shoal) {
    const u = (t + delay) % 5.8;
    fish.visible = u < 1.14;
    if (fish.visible) {
      // Face the tangent of the arc, starting and ending below the surface.
      const v = u / 1.14;
      fish.position.set(
        x + dir * 2.9 * (v - 0.5),
        surface - 0.76 + 9.8 * v * (1 - v),
        z,
      );
      fish.rotation.order = "YXZ";
      fish.rotation.y = dir < 0 ? pi : 0;
      fish.rotation.z = Math.atan2(9.8 * (1 - 2 * v), 2.9);
      tail.rotation.y = 0.64 * Math.sin(23 * u);
    }
    const landing = u >= 1.02,
      age = u - (landing ? 1.02 : 0.08);
    splash.visible = age >= 0 && age < 0.87;
    if (!splash.visible) continue;
    splash.position.set(x + dir * (landing ? 1.18 : -1.18), surface + 0.022, z);
    ring.scale.setScalar(0.09 + age * 0.77);
    ring.material.opacity = 0.88 * (1 - age / 0.87);
    drops.forEach((drop, i) => {
      const a = (i * 2 * pi) / 7,
        h = age * (2.45 + 0.5 * Math.cos(i) - 5.8 * age);
      drop.visible = h > 0;
      drop.position.set(age * 1.42 * Math.cos(a), h, age * 1.42 * Math.sin(a));
    });
  }
}

permanentCount = buildings.length;
let castle = group(world, 0, 0, -20);
box(castle, 0xeaccae, 0, 2.45, 0, 11, 4.9, 5);
box(castle, wood, 0, 1.4, 2.53, 2.6, 2.8, 0.18);
ball(castle, wood, 0, 2.8, 2.53, 1.3, 1.3, 0.12);
star(castle, 0, 2.8, 2.7, 0.6);
for (let i = -5; i <= 5; i++) box(castle, cream, i, 5, 2.2, 0.62, 1, 0.6);
for (let i of [-1, 0, 1]) {
  let h = i ? 6 : 9,
    z = i ? 1 : -1;
  cyl(castle, 0xffe2be, i * 5, h / 2, z, 1.79, h, 1.79);
  cyl(castle, 0xb89783, i * 5, h, z, 2, 0.55);
  cyl(castle, 0x6054a4, i * 5, h + 2, z, 2.29, 4, 0);
  box(castle, ink, i * 5, h - 1.5, z + 1.77, 0.5, 1.24, 0.08);
  star(castle, i * 5, h + 4, z, 0.55);
}
for (let [x, z] of [
  [-3, 3],
  [3, 3],
  [-3, 9],
  [3, -8],
  [-9, 7],
  [9, 7],
]) {
  cyl(world, wood, x, 1.1, z, 0.1, 2.2);
  box(world, 0xffce5d, x, 2.4, z, 0.5, 0.7, 0.5);
  cyl(world, ink, x, 2.92, z, 0.54, 0.43, 0, 4).rotation.y = pi / 4;
}
for (let s of [-1, 1]) {
  fence(s * 5 - 2, 1, 6);
  for (let j = 0; j < 7; j++)
    ball(world, 0x4ba24c, s * (3.3 + j * 0.66), 0.47, 1.8, 0.67, 0.61, 0.64, 0);
}
// Batch the static village by material and geometry.
function batch(root) {
  root.updateMatrixWorld(true);
  let batches = {};
  root.traverse((o) => {
    if (o.isMesh) (batches[o.geometry.id + "_" + o.material.id] ??= []).push(o);
  });
  root.clear();
  for (let a of Object.values(batches)) {
    let m = new T.InstancedMesh(a[0].geometry, a[0].material, a.length);
    a.forEach((o, i) => m.setMatrixAt(i, o.matrixWorld));
    m.receiveShadow = true;
    m.castShadow = a[0].castShadow;
    root.add(m);
  }
}
// Raised beds flank the open path from the cottage to the backyard.
for (const [x, z] of [
  [-16.65, 8.32],
  [-16.65, 10.13],
  [-13.27, 7.62],
]) {
  const bed = group(world, x, 0, z);
  box(bed, wood, 0, 0.17, 0, 2.28, 0.34, 1.17);
  box(bed, 0x643933, 0, 0.355, 0, 2.06, 0.07, 0.99);
  for (const s of [-1, 1]) {
    box(bed, 0xe3a159, 0, 0.4, s * 0.56, 2.35, 0.13, 0.12);
    for (let k = -2; k <= 2; k++) {
      const dx = k * 0.41,
        dz = s * 0.237;
      ball(bed, 0x4a9c52, dx, 0.52, dz, 0.195, 0.17, 0.165);
      ball(
        bed,
        [0xff9d29, 0xff575c, 0xffdf73][k + 2 > 2 ? k - 1 : k + 2],
        dx,
        0.67,
        dz,
        0.122,
        0.139,
        0.135,
      );
    }
  }
}
for (const x of [-15.04, -12.03]) {
  cyl(world, wood, x, 1.21, 7.8, 0.11, 2.42);
  for (let j = 0; j < 7; j++) {
    ball(
      world,
      0x338452,
      x + 0.11 * Math.sin(j * 2),
      0.36 + j * 0.34,
      7.82,
      0.18,
      0.215,
      0.18,
    );
    if (j % 2 === 0) ball(world, 0xff9ab5, x, 0.36 + j * 0.34, 8, 0.109);
  }
}
box(world, wood, -13.54, 2.41, 7.8, 3.58, 0.17, 0.25);
for (let i = 0; i < 12; i++)
  ball(
    world,
    i % 3 === 1 ? 0xffb8cc : 0x5da942,
    -15.22 + i * 0.3,
    2.56,
    7.81,
    0.23,
    0.18,
    0.25,
  );
batch(world);
let palettes = {
    skin: ["#ffcf9d", "#ecab76", "#bf794e", "#8e503b", "#593328"],
    hair: ["#512637", "#241d31", "#bc5328", "#f8bf4c", "#f5eee2", "#6a529c"],
    cloak: ["#7752cb", "#177f86", "#c93e51", "#3267b9", "#dc7428", "#34405e"],
  },
  look = { skin: 0, hair: 0, cloak: 0 },
  player = group(scene, 0, 0, 5),
  body = group(player),
  pet = group(scene),
  rig,
  angle = 0;
const gait = { phase: 0, weight: 0, run: 0 };
function wizard(root, colors) {
  const [skin, hair, c] = colors;
  root.clear();
  const p = group(root),
    limbs = [];
  let staff;
  for (const side of [-1, 1]) {
    const foot = ball(
      root,
      0x532e3a,
      side * 0.27,
      0.22,
      0.08,
      0.25,
      0.22,
      0.36,
    );
    const leg = cyl(root, ink, side * 0.27, 0.45, 0, 0.145, 0.45);
    const arm = group(p, side * 0.42, 1.32, 0);
    ball(arm, c, side * 0.12, -0.32, 0, 0.23, 0.43, 0.23).rotation.z =
      side * 0.44;
    const hand = group(arm, side * 0.35, -0.55, 0.1);
    ball(hand, skin, 0, 0, 0, 0.19);
    if (side === 1) {
      staff = group(hand, 0.14, 0, 0.06);
      cyl(staff, wood, 0, 0.2, 0, 0.062, 1.78);
      star(staff, 0, 1.19, 0, 0.357);
      star(staff, 0.22, 1.48, 0.04, 0.11);
    }
    limbs.push({ side, foot, leg, arm });
  }
  cyl(p, c, 0, 0.94, 0, 0.68, 1.16, 0.36, 16);
  cyl(p, gold, 0, 0.43, 0, 0.685, 0.105, 0.65, 16);
  cyl(p, 0xffbd42, 0, 1.43, 0, 0.51, 0.21, 0.48);
  star(p, 0, 1.25, 0.5, 0.18);
  ball(p, hair, 0, 2.1, -0.095, 0.92, 0.91, 0.85, 2);
  ball(p, skin, 0, 2.03, 0.175, 0.816, 0.775, 0.746, 2);
  for (let s of [-1, 1]) {
    ball(p, hair, s * 0.745, 2.19, 0.33, 0.18, 0.41, 0.22);
    ball(p, ink, s * 0.306, 2.04, 0.87, 0.085, 0.141, 0.055);
    ball(p, 0xffffff, s * 0.3, 2.095, 0.921, 0.028);
    ball(p, 0xf08070, s * 0.47, 1.876, 0.78, 0.122, 0.066, 0.046);
    ball(p, hair, s * 0.36, 2.59, 0.68, 0.397, 0.235, 0.185).rotation.z =
      -s * 0.35;
  }
  ball(p, 0x732e3b, 0, 1.84, 0.912, 0.079, 0.043, 0.024);
  let hat = group(p, 0, 2.76, 0);
  hat.rotation.z = -0.095;
  cyl(hat, c, 0, 0, 0, 1.25, 0.156, 1.19, 24);
  cyl(hat, gold, 0, -0.052, 0, 1.26, 0.042, 1.26, 24);
  cyl(hat, c, 0, 0.48, 0, 0.913, 1, 0.39, 18);
  cyl(hat, ink, 0, 0.23, 0, 0.89, 0.28, 0.746, 18);
  star(hat, 0, 0.236, 0.86, 0.267);
  const tip = group(hat, 0, 0.84, 0);
  cyl(tip, c, 0.155, 0.3, 0, 0.44, 0.68, 0.14).rotation.z = -0.51;
  cyl(tip, c, 0.53, 0.557, 0, 0.18, 0.56, 0).rotation.z = -1.61;
  star(tip, 0.808, 0.43, 0, 0.19);
  if (root === body)
    rig = {
      torso: p,
      hat,
      tip,
      staff,
      limbs,
      pitch: hatSpring(0.1, 22, 17),
      roll: hatSpring(0.11, 20, 16),
      twist: hatSpring(0.21, 21, 17),
      lift: hatSpring(0.055, 32, 25),
      bend: hatSpring(0.29, 16, 11),
      curl: hatSpring(0.25, 18, 14),
    };
}

function animateWizard(delta, dt, t) {
  if (dt <= 0) return;
  const { torso, hat, tip, staff, limbs } = rig;
  const oldYaw = body.rotation.y + torso.rotation.y;
  const oldPitch = torso.rotation.x,
    oldRoll = torso.rotation.z;
  const oldHeight = torso.position.y;
  const distance = delta.length(),
    moving = distance > 0.0001;
  if (active && moving) angle = Math.atan2(delta.x, delta.z);
  const turn = angle - body.rotation.y;
  body.rotation.y +=
    Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt));

  // Use actual ground travel after collision resolution. Limit cadence on fast map trips.
  if (moving && dt > 0) {
    const sprint = Math.min(1, Math.max(0, (distance / dt - 7) / 6));
    gait.run += (sprint - gait.run) * (1 - Math.exp(-14 * dt));
    gait.phase =
      (gait.phase + Math.min(distance / (3.2 + gait.run), dt * 2.85)) % 1;
  }
  gait.weight = moving
    ? Math.min(1, gait.weight + dt * 10)
    : Math.max(0, gait.weight - dt * 6);
  const { weight, run, phase } = gait;
  const stride = weight * weight * (3 - 2 * weight);
  const wave = phase * 2 * pi,
    sway = Math.sin(wave) * stride;
  const bounce = (1 - Math.cos(2 * wave)) * 0.5 * stride;
  const rise =
    bounce * (0.095 + 0.085 * run) + (1 - stride) * 0.021 * Math.sin(t * 2.8);
  torso.position.set(-0.054 * sway, rise, 0);
  torso.rotation.set(
    (0.045 + 0.09 * run) * stride,
    0.095 * Math.cos(wave) * stride,
    0.03 * sway,
  );
  // The fitted brim follows the head. The soft peak responds to the
  // resulting brim motion with its own slower springs.
  const yaw = body.rotation.y + torso.rotation.y - oldYaw;
  const pitch = torso.rotation.x - oldPitch,
    roll = torso.rotation.z - oldRoll;
  const dy = rise - oldHeight;
  const prevX = hat.rotation.x,
    prevY = hat.rotation.y,
    prevZ = hat.rotation.z;
  const prevHeight = hat.position.y;
  hat.rotation.set(
    rig.pitch(0.8 * pitch + 0.26 * dy, dt),
    rig.twist(0.32 * yaw, dt),
    -0.095 + rig.roll(1.45 * roll + 0.09 * yaw, dt),
  );
  hat.position.y = 2.76 + rig.lift(0.46 * dy, dt);
  const brimYaw = yaw + hat.rotation.y - prevY;
  const brimRise = dy + hat.position.y - prevHeight;
  tip.rotation.x = rig.bend(
    pitch + hat.rotation.x - prevX - 0.25 * brimYaw,
    dt,
  );
  tip.rotation.z = rig.curl(roll + hat.rotation.z - prevZ + 1.2 * brimRise, dt);

  for (const { side, foot, leg, arm } of limbs) {
    // The stance foot travels backward relative to the hips. The returning toe clears the ground.
    const u = (phase + (side > 0 ? 0.5 : 0)) % 1;
    const stance = 0.36 - 0.06 * run;
    const swing = Math.max(0, (u - stance) / (1 - stance));
    const reach = u < stance ? 1 - (2 * u) / stance : -Math.cos(pi * swing);
    const lift = Math.sin(pi * swing) ** 2 * stride;
    const z = reach * (0.56 + 0.13 * run) * stride;
    const y = 0.22 + lift * (0.28 + run * 0.12);
    foot.position.set(side * 0.27, y, z + 0.08);
    foot.rotation.x = lift * (0.22 - 0.5 * reach);
    const height = 0.68 + rise - y;
    leg.position.set(side * 0.27, y + height / 2, z / 2);
    leg.scale.y = Math.hypot(height, z);
    leg.rotation.x = -Math.atan2(z, height);
    arm.rotation.x = Math.cos(wave) * -side * (0.61 + 0.24 * run) * stride;
    if (side === 1) staff.rotation.x = -0.84 * arm.rotation.x;
  }
}
function dress() {
  wizard(
    body,
    Object.keys(look).map((k) => palettes[k][look[k]]),
  );
  for (let k in look)
    $(k).innerHTML = palettes[k]
      .map(
        (c, i) =>
          '<button type="button" aria-label="' +
          k +
          " " +
          (i + 1) +
          '" style="background:' +
          c +
          '" class="' +
          (look[k] === i ? "selected" : "") +
          '" onclick="choose(\'' +
          k +
          "'," +
          i +
          ')"></button>',
      )
      .join("");
}
function choose(k, i) {
  look[k] = i;
  dress();
}
function randomize() {
  for (let k in look) look[k] = Math.floor(Math.random() * palettes[k].length);
  dress();
}
function spin(s) {
  angle += (s * pi) / 3;
}
// Keep the navigation point on the ground while the body rocks over each foot.
const tuxBody = group(pet, 0, 0.72, 0);
const tuxHat = group(tuxBody, 0, 0.58, 0);
const tuxLimbs = [];
const waddle = { phase: 0, weight: 0, hurry: 0, heading: 0 };
ball(tuxBody, ink, 0, 0, 0, 0.54, 0.69, 0.49);
ball(tuxBody, cream, 0, -0.09, 0.27, 0.44, 0.55, 0.29);
for (const side of [-1, 1]) {
  const foot = ball(pet, gold, side * 0.23, 0.11, 0.19, 0.19, 0.1, 0.27);
  const eye = ball(tuxBody, ink, side * 0.15, 0.22, 0.51, 0.045, 0.078, 0.04);
  const wing = group(tuxBody, side * 0.42, 0.18, 0);
  ball(wing, ink, 0, -0.24, 0, 0.14, 0.31, 0.16);
  tuxLimbs.push({ side, foot, eye, wing });
}
ball(tuxBody, gold, 0, 0.08, 0.555, 0.135, 0.072, 0.12);
cyl(tuxHat, 0x24bfc3, 0, 0, 0, 0.42, 0.35, 0.12);
star(tuxHat, 0, 0.24, 0, 0.16);

// A damped spring for each axis. Moving the head displaces the hat in
// the opposite direction. Limit travel so the brim stays on Tux's head.
function hatSpring(limit, frequency, damping) {
  let offset = 0,
    velocity = 0;
  return (motion, dt) => {
    // Substep even on slow frames, spreading the head motion over the frame.
    const steps = Math.max(1, Math.ceil(dt * 180));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      offset -= motion / steps;
      velocity -= (frequency * frequency * offset + damping * velocity) * h;
      offset += velocity * h;
      if (Math.abs(offset) > limit) {
        offset = Math.sign(offset) * limit;
        if (offset * velocity > 0) velocity *= -0.2;
      }
    }
    return offset;
  };
}
const hatPitch = hatSpring(0.2, 19, 13),
  hatRoll = hatSpring(0.26, 25, 23),
  hatTwist = hatSpring(0.32, 20, 15),
  hatBounce = hatSpring(0.058, 33, 26);

function animateTux(dx, dz, dt, t) {
  if (dt <= 0) return;
  const oldHeight = tuxBody.position.y;
  const oldPitch = tuxBody.rotation.x,
    oldRoll = tuxBody.rotation.z;
  const oldYaw = pet.rotation.y + tuxBody.rotation.y;
  const distance = Math.hypot(dx, dz);
  const moving = distance > dt * 0.25 && dt > 0;
  if (moving) {
    waddle.heading = Math.atan2(dx, dz);
    waddle.phase = (waddle.phase + Math.min(distance / 1.95, dt * 3.1)) % 1;
  }
  const ease = 1 - Math.exp(-12 * dt);
  waddle.weight += (Number(moving) - waddle.weight) * ease;
  waddle.hurry +=
    (Math.min(1, Math.max(0, (distance / Math.max(dt, 0.001) - 7) / 8)) -
      waddle.hurry) *
    ease;
  if (waddle.weight < 0.001) waddle.weight = 0;
  const { phase, weight, hurry } = waddle;
  // Turn toward the trail, then look back out at the player when resting.
  const turn = (weight > 0.1 ? waddle.heading : 0) - pet.rotation.y;
  pet.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
  const cycle = phase * 2 * pi;
  const rock = Math.sin(cycle) * weight;
  const step = Math.cos(cycle) * weight;
  const idle = 1 - weight;
  const peek = idle * Math.max(0, Math.sin(t * 1.15)) ** 8;
  const blink = Math.max(0, 1 - Math.abs((t % 4.7) - 3) * 10);
  tuxBody.position.x = -0.078 * rock;
  tuxBody.position.y =
    0.72 + 0.017 * idle * Math.sin(t * 3) + (0.065 + 0.04 * hurry) * rock ** 2;
  tuxBody.rotation.set(
    (0.09 + 0.14 * hurry) * weight,
    0.32 * peek,
    0.17 * rock - 0.14 * peek,
  );
  const yawChange = pet.rotation.y + tuxBody.rotation.y - oldYaw;
  tuxHat.rotation.set(
    hatPitch(tuxBody.rotation.x - oldPitch, dt),
    hatTwist(0.43 * yawChange, dt),
    hatRoll(0.75 * (tuxBody.rotation.z - oldRoll) + 0.12 * yawChange, dt),
  );
  tuxHat.position.y =
    0.58 + hatBounce(0.65 * (tuxBody.position.y - oldHeight), dt);
  for (const { side, foot, eye, wing } of tuxLimbs) {
    const lift = Math.max(0, side * rock);
    foot.position.y = 0.11 + 0.19 * lift;
    foot.position.z = 0.19 - side * step * 0.28;
    foot.rotation.x = 0.32 * lift;
    eye.scale.y = 0.078 * (1 - 0.94 * blink);
    wing.rotation.x = -side * step * 0.56;
    wing.rotation.z =
      side *
      (0.43 +
        0.24 * weight +
        0.18 * lift +
        hurry * (0.54 + 0.27 * Math.sin(2 * cycle)) +
        0.05 * idle * Math.sin(t * 3));
  }
}
// Paired wings fold about the body while each butterfly follows a looping path.
const butterflies = [
  [-15, 6],
  [-10, 3],
  [-16, 9],
  [-5, 6],
  [2, 4],
  [10, 6],
  [16, 3],
  [11, 10],
  [-3, -6],
  [4, -8],
  [-11, -10],
  [12, -8],
  [-4, -14],
  [5, -15],
  [-10, 18],
  [10, 19],
].map(([x, z], i) => {
  const insect = group(scene),
    wings = [];
  const color = [0xff9926, 0x44dbff, 0xff6ca5, 0xb194ff][i % 4];
  ball(insect, ink, 0, 0, 0, 0.047, 0.055, 0.23);
  for (const side of [-1, 1]) {
    const wing = group(insect);
    wings.push(wing);
    ball(wing, ink, side * 0.256, 0, 0.105, 0.253, 0.046, 0.21).rotation.y =
      -side * 0.53;
    ball(
      wing,
      color,
      side * 0.244,
      0.013,
      0.098,
      0.21,
      0.049,
      0.17,
    ).rotation.y = -side * 0.53;
    ball(wing, color, side * 0.185, 0, -0.151, 0.17, 0.04, 0.15);
    ball(wing, cream, side * 0.35, 0.054, 0.15, 0.052, 0.016, 0.048);
  }
  insect.traverse((o) => (o.castShadow = false));
  return { insect, wings, x, z };
});

const flock = [
  [
    "Crumb",
    "crumb",
    -16.2,
    5.45,
    0x8c9abf,
    0x29b2a3,
    [
      "Coo! Have you seen my breadcrumbs? Try <code>ls -a</code>. Even hidden crumbs show up!",
      "I hid a seed in a file called <code>.snack</code>. A dot at the start of a name makes it hidden!",
    ],
  ],
  [
    "Pearl",
    "pearl",
    3.1,
    -7.4,
    0xfff2db,
    0xc56a9e,
    [
      "Lost, darling? Type <code>pwd</code>. It prints the path to the directory you’re in.",
      "Home is just two letters away. Type <code>cd</code> on its own, and you’re back in your nest!",
    ],
  ],
  [
    "Postmaster Plum",
    "post",
    10.1,
    5.6,
    0x8b81ad,
    0x498bb5,
    [
      "Special delivery! A single dot <code>.</code> means right here. Two dots <code>..</code> mean the parent directory.",
      "Wrong address? Type <code>cd -</code> with a space before the dash. That takes you back to your previous directory.",
    ],
  ],
  [
    "Sprig",
    "sprig",
    -17.5,
    9.7,
    0xb8dc8f,
    0x38877b,
    [
      "One nest, two rooms! <code>mkdir -p</code> can build a directory and its missing parents in one go.",
      "Can’t remove your nest? <code>rmdir</code> only works on empty directories. Look for hidden eggs with <code>ls -a</code>!",
    ],
  ],
  [
    "Socks",
    "socks",
    -1.55,
    0.3,
    0x708297,
    0xff8f59,
    [
      'Both my socks are missing! If you know a file’s name, try <code>find . -name "socks"</code> with the name in quotes.',
      "Aha! The dot after <code>find</code> tells it to start searching right here, including the directories below.",
    ],
  ],
  [
    "Quill",
    "quill",
    -10.8,
    18.7,
    0xdaa475,
    0x8b499e,
    [
      "Too many scrolls? <code>head</code> shows the first ten lines of a file. <code>tail</code> shows the last ten.",
      "I only want the last three lines! Try <code>tail -n 3</code> followed by the file name.",
    ],
  ],
  [
    "Duchess",
    "duchess",
    3.5,
    -13.5,
    0xf6bbcc,
    0x8148aa,
    [
      "Fancy feathers, but whose account are you using? Type <code>whoami</code>, all one word, to check.",
      "The slash <code>/</code> on its own is the top of the file system. <code>/root</code> is the mayor’s home. Mind the difference!",
    ],
  ],
  [
    "Clover",
    "clover",
    10.4,
    -8.6,
    0x70c8bd,
    0xffbf49,
    [
      "I keep a copy of every recipe. <code>cp</code> takes the original file first, then the destination. Pick a fresh name!",
      "A new name for the same recipe? Use <code>mv</code> with the old name first, then a new name that isn’t taken.",
    ],
  ],
].map(([name, id, x, z, color, collar, lines], i) => {
  const bird = group(scene, x, 0, z),
    chest = group(bird, 0, 0.52, 0),
    head = group(chest, 0, 0.44, 0.21);
  ball(chest, color, 0, 0, 0, 0.46, 0.43, 0.57);
  ball(chest, collar, 0, 0.29, 0.17, 0.34, 0.24, 0.35);
  ball(chest, 0x535475, 0, 0.09, -0.56, 0.27, 0.09, 0.4).rotation.x = 0.28;
  ball(head, color, 0, 0, 0, 0.36, 0.35, 0.34);
  ball(head, 0xffad43, 0, -0.055, 0.33, 0.115, 0.088, 0.17);
  const feet = [];
  for (const side of [-1, 1]) {
    feet.push(
      ball(bird, 0xe77757, side * 0.17, 0.09, 0.08, 0.103, 0.078, 0.18),
    );
    ball(
      chest,
      0x646887,
      side * 0.37,
      0.015,
      -0.08,
      0.14,
      0.27,
      0.45,
    ).rotation.x = 0.25;
    ball(head, ink, side * 0.174, 0.032, 0.295, 0.052, 0.065, 0.042);
    ball(head, 0xffffff, side * 0.174, 0.057, 0.33, 0.017);
  }
  if (id === "sprig") {
    for (const side of [-1, 1])
      ball(
        head,
        0x478c52,
        side * 0.104,
        0.408,
        0,
        0.078,
        0.17,
        0.065,
      ).rotation.z = -side * 0.91;
  } else if (id === "socks") {
    for (const side of [-1, 1])
      ball(feet[side === 1 ? 1 : 0], cream, 0, 0.62, -0.3, 1.04, 1.2, 0.72);
  } else if (id === "quill") {
    for (const side of [-1, 1]) {
      const lens = new T.Mesh(
        new T.TorusGeometry(0.114, 0.019, 6, 16),
        mats[ink],
      );
      lens.position.set(side * 0.169, 0.035, 0.34);
      head.add(lens);
    }
    box(head, ink, 0, 0.06, 0.343, 0.123, 0.026, 0.026);
  } else if (id === "duchess") {
    cyl(head, gold, 0, 0.315, 0, 0.223, 0.092, 0.25);
    for (const side of [-1, 0, 1])
      cyl(head, gold, side * 0.157, 0.429, 0, 0.092, side ? 0.17 : 0.26, 0, 5);
  } else if (id === "clover") {
    for (const side of [-1, 1])
      ball(chest, 0xf7505d, side * 0.132, 0.217, 0.484, 0.15, 0.12, 0.072);
    ball(chest, gold, 0, 0.217, 0.546, 0.068);
  }
  const button = document.createElement("button");
  button.title = "Talk to " + name + " the pigeon";
  button.setAttribute("aria-label", button.title);
  button.style.cssText =
    "position:absolute;pointer-events:auto;transform:translate(-50%,-100%);background:transparent;padding:0;width:50px;height:var(--bird-height,80px);display:flex;justify-content:center;align-items:flex-start";
  button.innerHTML =
    '<span style="background:#fff8df;color:#423454;border:2px solid #504661;border-radius:14px 14px 14px 3px;box-shadow:0 2px 0 #35284b30;padding:0 7px;line-height:19px;letter-spacing:1px">•••</span>';
  button.onclick = () => chatPigeon(i);
  return {
    name,
    id,
    x,
    z,
    lines,
    bird,
    chest,
    head,
    feet,
    button,
    next: 0,
    point: new T.Vector3(),
  };
});

function chatPigeon(index) {
  const bird = flock[index],
    line = bird.next;
  bird.next = (line + 1) % bird.lines.length;
  const replay = () => villageSound.speak(bird.id + "-" + (line + 1));
  modal(
    "<small>Shellwood pigeon post</small><h2>" +
      bird.name +
      "</h2><p>" +
      bird.lines[line] +
      '</p><button id="birdReplay">Replay voice</button><button id="birdTip">Another tip</button><button id="birdNext">Meet ' +
      flock[(index + 1) % flock.length].name +
      '</button><button class="gold" id="birdClose">Back to the village</button>',
  );
  $("birdReplay").onclick = replay;
  $("birdTip").onclick = () => chatPigeon(index);
  $("birdNext").onclick = () => chatPigeon((index + 1) % flock.length);
  $("birdClose").onclick = () => $("modal").close();
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "Choose a pigeon");
  picker.style.cssText =
    "display:block;max-width:100%;margin:12px 0;padding:7px 12px;color:inherit;background:#fff8df;font:inherit;border:1px solid #baa67f;border-radius:12px";
  flock.forEach(({ name }, i) => {
    const option = document.createElement("option");
    option.textContent = name;
    option.selected = i === index;
    picker.append(option);
  });
  picker.onchange = () => {
    chatPigeon(picker.selectedIndex);
    $("content").querySelector("select").focus();
  };
  $("content").querySelector("small").after(picker);
  replay();
}

function wildlife(t) {
  butterflies.forEach(({ insect, wings, x, z }, i) => {
    const a = t * (0.55 + 0.06 * (i % 4)) + i * 2.3;
    insect.position.set(
      x + 1.55 * Math.sin(a),
      1.42 + 0.57 * Math.sin(3 * a) + 0.08 * Math.sin(14 * a),
      z + 0.82 * Math.sin(2 * a),
    );
    insect.rotation.y = Math.atan2(1.55 * Math.cos(a), 1.64 * Math.cos(2 * a));
    insect.rotation.x = 0.25 * Math.sin(3 * a);
    wings[0].rotation.z = -(wings[1].rotation.z =
      0.47 + 0.69 * Math.sin(t * (20 + (i % 5)) + i));
  });
  flock.forEach(({ bird, chest, head, feet, button, point, x, z }, i) => {
    const a = t * 0.86 + i * 2,
      hop = Math.max(0, Math.sin(a * 2)) ** 12;
    bird.position.set(
      x + 0.36 * Math.sin(a),
      0.21 * hop,
      z + 0.12 * Math.cos(a),
    );
    bird.rotation.y = 0.63 * Math.cos(a);
    chest.position.y = 0.52 + 0.025 * Math.sin(a * 6);
    head.rotation.x = 0.73 * Math.max(0, Math.cos(a * 2)) ** 12;
    head.rotation.z = 0.17 * Math.sin(a * 3);
    head.position.z = 0.21 + 0.075 * Math.sin(a * 6);
    feet[0].position.z = 0.08 + 0.095 * Math.cos(a * 6);
    feet[1].position.z = 0.16 - feet[0].position.z;
    const show = active && !(typeof fight !== "undefined" && fight);
    if (button.hidden === show) button.hidden = !show;
    if (!show) return;
    point.set(x, 0, z).project(cam);
    button.style.left = (1 + point.x) * 50 + "%";
    button.style.top = (1 - point.y) * 50 + "%";
    button.style.setProperty(
      "--bird-height",
      Math.max(58, (innerHeight * 1.44) / view + 27) + "px",
    );
  });
}

const boss = group(scene),
  aura = group(scene);
wizard(boss, [0xbe7752, 0x231935, 0xb72d49]);
boss.visible = false;
for (let i = 0; i < 9; i++)
  star(aura, Math.cos(i * 0.698) * 1.45, 0.2, Math.sin(i * 0.698) * 1.45, 0.15);
aura.visible = false;
let guise = "",
  sparks = [];
for (let i = 0; i < 55; i++) {
  let s = group(scene, rand() * 23 - 11, rand() * 6, rand() * 16 - 4);
  star(s, 0, 0, 0, 0.07 + rand() * 0.052);
  sparks.push(s);
}
const chapters = [
  [
    "Finding your feet",
    [
      "Ask the shell which user you are.",
      "whoami",
      "Your account belongs to sudoers. The academy seals that power until you pass the first four levels.",
    ],
    [
      "Print your working directory.",
      "pwd",
      "A directory is a folder. Your home is ~. The top of the entire tree is /.",
    ],
    [
      "List the contents of your cottage.",
      "ls",
      "ls shows the names in the current directory.",
    ],
    [
      "Reveal hidden entries in a long listing.",
      "ls -la",
      "Combine -l for details and -a for names beginning with a dot.",
    ],
    [
      "Identify the kind of file welcome.txt is.",
      "file welcome.txt",
      "file examines the contents or kind of an object.",
    ],
    [
      "Find out how the shell runs cd.",
      "type cd",
      "type distinguishes built-in commands from programs on disk.",
    ],
  ],
  [
    "Through the gates",
    [
      "Walk to the town gate using an absolute path.",
      "cd /home",
      "Start at / for an absolute path. You can also click landmarks to explore, then cast the spell yourself.",
    ],
    [
      "List the residents.",
      "ls",
      "Each directory here is a home. The mayor lives elsewhere.",
    ],
    [
      "Enter your own cottage using a relative path.",
      "cd USER",
      "A relative path starts here. Return to /home first if you wandered off.",
    ],
    [
      "Go into your garden using a relative path.",
      "cd garden",
      "No leading slash is needed.",
    ],
    [
      "Climb one level to your cottage.",
      "cd ..",
      ".. is the parent directory. A single dot means here.",
    ],
    [
      "Visit the village square, the root of the tree.",
      "cd /",
      "The directory /root is the mayor’s private home. It is different from /.",
    ],
    [
      "List the mayor’s neighborhood from outside.",
      "ls -l /",
      "Look for the permission bits on root. Other residents cannot enter.",
    ],
    [
      "Use the tilde shortcut to get home.",
      "cd ~",
      "The shell expands ~ to your home directory. Tux will join you here.",
    ],
  ],
  [
    "Backyard workshop",
    [
      "Build a shed in your garden.",
      "mkdir garden/shed",
      "mkdir creates a directory inside an existing one.",
    ],
    [
      "Create a seed list in the shed.",
      "touch garden/shed/seeds",
      "touch makes a missing file or updates its timestamp.",
    ],
    [
      "Copy the list into your garden as spare.",
      "cp garden/shed/seeds garden/spare",
      "cp takes a source and a destination.",
    ],
    [
      "Rename spare to bulbs.",
      "mv garden/spare garden/bulbs",
      "mv moves a file or changes its name.",
    ],
    [
      "Remove the bulbs file.",
      "rm garden/bulbs",
      "rm unlinks a file. Practice only in this sandbox.",
    ],
    [
      "Move seeds out of the shed into the garden.",
      "mv garden/shed/seeds garden/seeds",
      "The shed must be empty before you can remove it.",
    ],
    [
      "Dismantle the empty shed.",
      "rmdir garden/shed",
      "rmdir protects nonempty directories.",
    ],
  ],
  [
    "The scriptorium",
    [
      "Read the welcome scroll.",
      "cat welcome.txt",
      "cat prints file contents to standard output.",
    ],
    [
      "Open the scroll in a pager.",
      "less welcome.txt",
      "Scroll in the viewer and press q to quit.",
    ],
    [
      "Write the word mint to garden/seeds.",
      "echo mint > garden/seeds",
      "> creates or truncates a file and sends output there.",
    ],
    [
      "Append sage on a second line.",
      "echo sage >> garden/seeds",
      ">> keeps existing text and adds to the end.",
    ],
    [
      "Read just the first line of the list.",
      "head -n 1 garden/seeds",
      "head starts at the top. tail reads from the end.",
    ],
    [
      "Use nano to add the word bloom to notes. Save it.",
      "nano notes",
      "Type bloom in the editor, then use Save.",
    ],
    [
      "Use Vim to add the word moon to notes. Save and quit.",
      "vim notes",
      "Press i, type moon, press Escape, then type :wq and press Enter.",
    ],
    [
      "Save a listing of the garden to inventory.",
      "ls garden > inventory",
      "Any supported command with output can redirect it.",
    ],
  ],
  [
    "Mage trial • Levels 1–4",
    ["Print your current directory.", "pwd"],
    ["Enter your garden by relative path.", "cd garden"],
    ["List all entries including hidden ones.", "ls -a"],
    ["Make a directory named trial here.", "mkdir trial"],
    [
      "Create trial/rune containing only light and a newline.",
      "echo light > trial/rune",
    ],
    ["Inspect the file type of the rune.", "file trial/rune"],
    ["Copy the rune into your home as medal.", "cp trial/rune ~/medal"],
    ["Use an absolute path to return home.", "cd /home/USER"],
    ["Read medal in the terminal.", "cat medal"],
  ],
  [
    "Town stewardship",
    [
      "Inspect the protected council register.",
      "sudo cat /etc/council",
      "sudo runs one command as root. Only use elevated permissions when needed.",
    ],
    [
      "Use nano as root to add the word open to the register.",
      "sudo nano /etc/council",
      "Keep the register and add the new word.",
    ],
    [
      "Invite a resident named nova with a home.",
      "sudo useradd -m nova",
      "-m creates a new home directory.",
    ],
    [
      "Create the gardeners group.",
      "sudo groupadd gardeners",
      "A group lets residents share permissions.",
    ],
    [
      "Add nova to gardeners.",
      "sudo usermod -aG gardeners nova",
      "-a appends without removing existing memberships.",
    ],
    [
      "Check nova’s identity and groups.",
      "id nova",
      "id reports user and group membership.",
    ],
    [
      "Create a shared place at /srv/orchard.",
      "sudo mkdir /srv/orchard",
      "/srv contains data for services.",
    ],
    [
      "Assign the orchard to nova and gardeners.",
      "sudo chown nova:gardeners /srv/orchard",
      "chown changes the owner and optionally the group.",
    ],
    [
      "Give owner and group full access, others none.",
      "sudo chmod 770 /srv/orchard",
      "Read is 4, write is 2 and traversal is 1. Each digit adds these rights.",
    ],
    [
      "Create an empty roster inside the orchard as root.",
      "sudo touch /srv/orchard/roster",
      "New files have their own permissions.",
    ],
    [
      "Set the roster group to gardeners.",
      "sudo chgrp gardeners /srv/orchard/roster",
      "chgrp changes just the group.",
    ],
    [
      "Give owner and group read and write on the roster, others nothing.",
      "sudo chmod 660 /srv/orchard/roster",
      "Regular text files generally need no execute bit.",
    ],
    [
      "Inspect the lantern service.",
      "systemctl status lantern",
      "A service is a background program.",
    ],
    [
      "Start the lantern service.",
      "sudo systemctl start lantern",
      "Starting affects the current session. Enabling controls startup on boot.",
    ],
  ],
  [
    "Archmage trial",
    ["Create resident elm with a home.", "sudo useradd -m elm"],
    ["Append elm to gardeners.", "sudo usermod -aG gardeners elm"],
    ["Create /srv/library.", "sudo mkdir /srv/library"],
    [
      "Set the library owner to elm and group to gardeners.",
      "sudo chown elm:gardeners /srv/library",
    ],
    [
      "Set owner and group full permissions, others none.",
      "sudo chmod 770 /srv/library",
    ],
    ["Restart the lantern service.", "sudo systemctl restart lantern"],
  ],
  [
    "Beyond the walls",
    [
      "Enter nova’s login shell.",
      "su - nova",
      "The simulation assumes consent and authentication. A login shell changes user and home.",
    ],
    [
      "Add the word sunrise to the shared roster.",
      "echo sunrise >> /srv/orchard/roster",
      "Group permissions let nova write here.",
    ],
    [
      "Return to your own shell.",
      "exit",
      "exit restores your previous session.",
    ],
    [
      "Start a root login shell.",
      "sudo -i",
      "A root shell stays privileged until you exit.",
    ],
    [
      "Verify your identity.",
      "whoami",
      "Check who you are before administrative changes.",
    ],
    [
      "Read the mayor’s log.",
      "tail -n 1 /root/ledger",
      "The last line names the neighboring village.",
    ],
    [
      "Enable the lantern at boot.",
      "systemctl enable lantern",
      "A service can be enabled but stopped, or running but disabled.",
    ],
    [
      "Review the lantern journal.",
      "journalctl -u lantern",
      "Logs record previous service events.",
    ],
    ["Leave the root shell.", "exit", "Use the least privilege needed."],
    [
      "Inspect local network addresses.",
      "ip addr",
      "An interface connects the village to a network.",
    ],
    [
      "Find the default route.",
      "ip route",
      "The gateway forwards traffic to other networks.",
    ],
    [
      "Resolve pine’s hostname.",
      "getent hosts pine",
      "This village uses a simulated host directory.",
    ],
    [
      "Send one reachability check to pine.",
      "ping -c 1 pine",
      "A reply shows reachability, not whether every service works.",
    ],
    [
      "Compute the SHA-256 digest of medal.",
      "sha256sum medal",
      "A digest lets you compare data against a trusted value. It is not encryption.",
    ],
    [
      "Generate a practice Ed25519 key pair.",
      "ssh-keygen -t ed25519",
      "These are fictional tokens. Only the public part should be shared.",
    ],
    [
      "Enroll your public key at pine.",
      "ssh-copy-id USER@pine",
      "The neighboring village has approved your account.",
    ],
    [
      "Connect to your account at pine.",
      "ssh USER@pine",
      "This opens a second simulated filesystem. No network request is made.",
    ],
    [
      "Restart the beacon on pine with sudo.",
      "sudo systemctl restart beacon",
      "Check the host in the prompt before making remote changes.",
    ],
    [
      "Read dispatch on pine.",
      "cat dispatch",
      "A remote shell runs commands on the other host.",
    ],
    ["Return to Shellwood.", "exit", "The local session is restored."],
  ],
  [
    "Linus • The last duel",
    [
      "Linus hides a seal in your home. List hidden entries with details.",
      "ls -la",
    ],
    ["Read the hidden .seal file.", "cat .seal"],
    ["Change to the village square by absolute path.", "cd /"],
    ["Create /srv/beacon as administrator.", "sudo mkdir /srv/beacon"],
    [
      "Assign the beacon to nova and gardeners.",
      "sudo chown nova:gardeners /srv/beacon",
    ],
    [
      "Grant full access to owner and group only.",
      "sudo chmod 770 /srv/beacon",
    ],
    ["Become nova in a login shell.", "su - nova"],
    [
      "Write dawn to /srv/beacon/signal using output redirection.",
      "echo dawn > /srv/beacon/signal",
    ],
    ["Return to your original user.", "exit"],
    [
      "Print the SHA-256 digest of the signal using sudo.",
      "sudo sha256sum /srv/beacon/signal",
    ],
    ["Connect to pine as yourself.", "ssh USER@pine"],
    ["Verify the remote beacon service status.", "systemctl status beacon"],
    ["Disconnect.", "exit"],
    [
      "Restart the local lantern with one privileged command.",
      "sudo systemctl restart lantern",
    ],
  ],
];
const exams = [4, 6, 8],
  key = "shellwood-v1",
  clone = structuredClone;
let S,
  checkpoint,
  chapterStart,
  historyList = [],
  cursor = 0,
  active = false,
  edit = null,
  token = 0;
// Add the same district to fresh systems and older checkpoints, once per host.
// Move legacy warehouse contents once. Both public entrances then resolve to
// the same directory; the prompt keeps the logical spelling used with cd.
function mergeWarehouses(fs) {
  for (const short of ["/bin", "/sbin"]) {
    const canonical = "/usr" + short;
    fs[canonical] ??= { text: null, owner: "root", group: "root", mode: "755" };
    if (fs[short]?.link === canonical) continue;
    for (const source of Object.keys(fs).filter((p) =>
      p.startsWith(short + "/"),
    )) {
      const dest = "/usr" + source;
      if (!fs[dest]) fs[dest] = fs[source];
      else if (fs[dest].text !== fs[source].text) {
        let backup = dest + ".legacy";
        while (fs[backup]) backup += "~";
        fs[backup] = fs[source];
      }
      delete fs[source];
    }
    fs[short] = {
      link: canonical,
      text: canonical,
      mode: "777",
      owner: "root",
      group: "root",
    };
  }
}
function warehousePath(v) {
  const short = v.split("/")[1];
  if (
    (short === "bin" || short === "sbin") &&
    host().fs["/" + short]?.link === "/usr/" + short
  )
    return "/usr" + v;
  return v;
}
function warehouseListing(v, flags) {
  const p = path(v);
  if (p !== "/bin" && p !== "/sbin") return p;
  if (
    !/[ld]/.test(flags) ||
    (!v.startsWith("/") && !v.startsWith("../")) ||
    v.endsWith("/")
  )
    return warehousePath(p);
  return p;
}
function isGarden(v) {
  return S.host === "shellwood" && v === home(S.name) + "/garden";
}
function installDistrict(fs) {
  if (fs["/usr/share/doc/shellwood/guide.txt"]) return;
  function add(path, text = null, mode = text === null ? "755" : "644") {
    fs[path] ??= { text, owner: "root", group: "root", mode };
  }
  for (const d of "lib bin sbin boot etc media mnt tmp usr usr/bin usr/share usr/share/doc usr/share/doc/shellwood proc proc/1 var var/log var/lib var/lib/registry var/lib/registry/wards var/cache etc/engineering etc/engineering/plans boot/grub lib/modules lib/modules/village".split(
    " ",
  ))
    add("/" + d);
  add(
    "/usr/share/doc/shellwood/guide.txt",
    "Welcome to Shellwood!\nTry pwd to learn where you are. Use cd .. to go up one directory.\n",
  );
  add(
    "/var/lib/registry/wards/charter.txt",
    "Village charter\nThe courthouse keeps changing records here. The log office records town events in /var/log.\n",
  );
  add("/var/log/messages", "Boot complete\n");
  add("/etc/engineering/plans/bridge.conf", "bridge=north\nlanterns=on\n");
  add("/etc/engineering/private", null, "700");
  add("/etc/engineering/private/repairs", "Maintenance schedule\n", "600");
  add("/boot/grub/grub.cfg", "default=0\n");
  add("/boot/vmlinuz", "Village kernel image\n");
  add("/lib/modules/village/lantern.ko", "Village driver\n");
  for (const n of ["ls", "cp", "mv", "bash", "cat"])
    add("/bin/" + n, "Program " + n + "\n", "755");
  for (const n of ["fsck", "reboot", "ip"])
    add("/sbin/" + n, "System tool " + n + "\n", "755");
  add("/proc/cpuinfo", "", "444");
  if (
    fs["/proc/cpuinfo"].text === "Village system record\n" ||
    !fs["/proc/cpuinfo"].text
  )
    fs["/proc/cpuinfo"].text =
      "processor   0\nmodel name  Shellwood virtual CPU\n";
  add(
    "/proc/1/status",
    "Name  systemd\nState S (sleeping)\nPid   1\nPPid  0\n",
    "444",
  );
  add("/proc/meminfo", "MemTotal   4194304 kB\nMemFree    2097152 kB\n", "444");
}
function physical(p) {
  return warehousePath(p);
}
function canUse(f, user, groups, bit) {
  return (
    user === "root" ||
    !!(
      Number(
        f.mode[user === f.owner ? 0 : groups[user]?.includes(f.group) ? 1 : 2],
      ) & bit
    )
  );
}

function newHost(user, remote = false) {
  let fs = {},
    users = { root: ["root"], [user]: [user, "sudo"] },
    groups = ["root", "sudo", user];
  function add(
    path,
    text = null,
    owner = "root",
    mode = text === null ? "755" : "644",
  ) {
    fs[path] = { text, owner, group: owner, mode };
  }
  for (let p of [
    "/",
    "/home",
    "/etc",
    "/srv",
    "/var",
    "/var/log",
    "/usr",
    "/usr/bin",
    "/tmp",
  ])
    add(p);
  add("/root", null, "root", "700");
  add("/root/ledger", "All quiet.\nContact pine.\n");
  add("/etc/council", "Council hours\n", "root", "600");
  add("/etc/hostname", remote ? "pine\n" : "shellwood\n");
  let home = "/home/" + user;
  add(home, null, user, "750");
  if (remote)
    add(home + "/dispatch", "The beacon guards the eastern pass.\n", user);
  else {
    for (let u of ["iris", "rowan"]) {
      users[u] = [u];
      groups.push(u);
      add("/home/" + u, null, u, "750");
    }
    add(home + "/garden", null, user);
    add(
      home + "/welcome.txt",
      "Welcome to Shellwood!\nPlant a spell in the garden.\n",
      user,
    );
    add(home + "/.seal", "The dawn signal belongs in /srv/beacon.\n", user);
  }
  installDistrict(fs);
  mergeWarehouses(fs);
  return {
    fs,
    users,
    groups,
    service: remote ? "beacon" : "lantern",
    running: false,
    enabled: false,
    events: ["Installed."],
  };
}
const host = () => S[S.host],
  home = (u = S.user) => (u === "root" ? "/root" : "/home/" + u),
  sub = (t) => t.replaceAll("USER", S.name),
  lesson = () => chapters[S.ch]?.[S.step],
  rank = () =>
    S.ch < 5
      ? "Neophyte"
      : S.ch < 7
        ? "Mage"
        : S.ch < 9
          ? "Archmage"
          : "Sysadmin",
  fail = (t) => {
    throw Error(t);
  },
  parent = (p) => p.slice(0, p.lastIndexOf("/")) || "/",
  base = (p) => p.split("/").pop();
function path(a = ".") {
  const p = logicalPath(a);
  return /^\/(s?bin)\//.test(p) ? warehousePath(p) : p;
}
function logicalPath(a = ".") {
  if (a === "~" || a.startsWith("~/")) a = home() + a.slice(1);
  let parts = [];
  for (let bit of (a.startsWith("/") ? a : S.cwd + "/" + a).split("/"))
    if (bit === "..") parts.pop();
    else if (bit && bit !== ".") parts.push(bit);
  return "/" + parts.join("/");
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify([S, checkpoint, chapterStart]));
  } catch {
    notify("Storage unavailable. Keep this tab open.");
  }
}
function notify(msg) {
  $("notice").hidden = false;
  $("notice").textContent = msg;
  clearTimeout(token);
  token = setTimeout(() => ($("notice").hidden = true), 3200);
}
function log(msg) {
  if (!msg) return;
  let el = $("log");
  el.textContent = (el.textContent + msg + "\n").slice(-7000);
  el.scrollTop = el.scrollHeight;
}
function modal(html) {
  $("content").innerHTML = html;
  $("modal").showModal();
}
$("modal").onclose = () => {
  edit = null;
  if (active && (!interior || !walking)) $("cmd").focus();
};
function retry() {
  advice = undoState = null;
  S = clone(checkpoint);
  $("modal").close();
  log("↻ Restored this task.");
  refresh(true);
}
function complete() {
  advice = undoState = null;
  let ch = S.ch;
  S.step++;
  if (!lesson()) {
    S.ch++;
    S.step = 1;
  }
  checkpoint = clone(S);
  villageSound.chime(ch !== S.ch);
  log("✦ Spell mastered!");
  if (ch !== S.ch) {
    chapterStart = clone(S);
    let msg = [
      "",
      "The gates are open!",
      "Woohoo! I’m out! I’m Tux, your penguin familiar! Come on, let’s build something together!",
      "The workshop is yours.",
      "Prove your skills without hints.",
      "Mage rank earned! Your sudo seal is lifted.",
      "Pass the council trial to unlock login shells.",
      "Archmage rank earned! You can now use su and sudo -i.",
      "Linus challenges you to restore both villages.",
      "You outplayed Linus and surpassed the Sysadmin. Both villages are alight!",
    ][S.ch];
    modal(
      "<small>✦ " +
        rank() +
        "</small><h2>" +
        (chapters[S.ch]?.[0] || "Keeper of Shellwood") +
        "</h2><p>" +
        msg +
        '</p><button class="gold" onclick="$(\'modal\').close()">Continue ➜</button>',
    );
    if (S.ch === 2) villageSound.speak("tux-arrives");
    if (S.ch === 8) villageSound.speak("challenge");
    if (S.ch === 9) villageSound.speak("victory");
  } else notify("✦ Spell mastered");
}
const commands =
  "pwd whoami cd ls type file tar gzip gunzip readlink mkdir touch cp mv rm rmdir echo head tail cat less nano vim sudo su exit useradd groupadd usermod chmod chgrp chown id systemctl journalctl ip getent ping sha256sum ssh-keygen ssh-copy-id ssh".split(
    " ",
  );
function parse(line) {
  let words = (line.match(/"[^"]*"|'[^']*'|>>|>|[^\s"'>]+/g) || []).map((w) =>
      /^["']/.test(w) ? w.slice(1, -1) : w,
    ),
    idx = words.findIndex((v) => v === ">" || v === ">>"),
    red = "",
    dest = "";
  if (idx >= 0) {
    if (idx !== words.length - 2) fail("Expected one output file.");
    red = words[idx];
    dest = path(words[idx + 1]);
    words.length = idx;
  }
  let sudo = words[0] === "sudo";
  if (sudo) words.shift();
  if (sudo && words[0] === "-iu" && words.length === 2)
    words = ["su", "-", words[1]];
  if (sudo && words[0] === "-i" && words[1] === "-u" && words.length === 3)
    words = ["su", "-", words[2]];
  let cmd = words.shift(),
    a = words,
    flags = "";
  let parents = false;
  if (cmd === "mkdir" && ["-p", "--parents"].includes(a[0])) {
    parents = true;
    a.shift();
  }
  if (["head", "tail"].includes(cmd) && /^-n?\d+$/.test(a[0]))
    a.splice(0, 1, "-n", a[0].replace(/^-n?/, ""));
  if (cmd === "ls") {
    a = a.map((v) => (v === "--all" ? "-a" : v === "--almost-all" ? "-A" : v));
    for (let v of a) if (v.startsWith("-")) flags += v.slice(1);
    a = a.filter((v) => !v.startsWith("-"));
    flags = [...new Set(flags)].sort().join("");
    flags = flags.replace("h", "");
    if (/[^alA]/.test(flags) || a.length > 1) fail("Try ls [-la] [path].");
  }
  if (cmd === "tar") ({ a, flags } = tarOptions(a));
  let args = [...a];
  if (
    "mkdir touch cp mv rm rmdir cat less nano vim file sha256sum"
      .split(" ")
      .includes(cmd)
  )
    args = a.map(path);
  if (cmd === "ls") args = [path(a[0])];
  if (cmd === "cd") {
    let v = a[0] ?? "~";
    args = [
      path(v),
      v.startsWith("/") ? "absolute" : v.startsWith("~") ? "home" : "relative",
    ];
  }
  if (["chmod", "chown", "chgrp", "tail", "head"].includes(cmd) && a.length)
    args[args.length - 1] = path(a.at(-1));
  if (["cp", "mv"].includes(cmd) && host().fs[args[1]]?.text === null)
    args[1] += (args[1] === "/" ? "" : "/") + base(args[0]);
  return {
    cmd,
    sudo,
    a,
    red,
    dest,
    flags,
    args,
    parents,
  };
}
let practice = false;
// Compare the student's actual destination to the lesson's intended one.
// Finishing a task from another directory must not relocate later tasks.
function lessonBase() {
  const cottage = home(S.name);
  if (S.ch === 1)
    return [
      null,
      cottage,
      "/home",
      "/home",
      cottage,
      cottage + "/garden",
      cottage,
      "/",
      "/",
    ][S.step];
  if (S.ch === 4 && S.step >= 3 && S.step <= 8) return cottage + "/garden";
  if (S.ch <= 4 || (S.ch === 8 && S.step <= 3)) return cottage;
  if (S.ch === 7 && checkpoint.user === S.name) return cottage;
  return checkpoint.cwd;
}
function targetSpell() {
  const old = S,
    cwd = lessonBase();
  try {
    S = { ...checkpoint, cwd };
    return parse(sub(lesson()[1]));
  } finally {
    S = old;
  }
}
function matches(line) {
  if (practice || !lesson()) return false;
  const actual = parse(line),
    goal = targetSpell();
  if (
    S.host !== checkpoint.host ||
    S.user !== checkpoint.user ||
    actual.cmd !== goal.cmd ||
    actual.sudo !== goal.sudo ||
    actual.red !== goal.red ||
    actual.dest !== goal.dest
  )
    return false;
  if (actual.cmd === "ls") {
    const flags = actual.flags.replace("A", "a");
    if (![...goal.flags].every((f) => flags.includes(f))) return false;
    if (goal.red && flags !== goal.flags) return false;
  }
  if (["touch", "mkdir", "rm", "rmdir"].includes(actual.cmd))
    return actual.args.includes(goal.args[0]);
  if (
    actual.cmd === "cd" &&
    actual.args[1] === "relative" &&
    S.cwd === actual.args[0]
  )
    return false;
  return JSON.stringify(actual.args) === JSON.stringify(goal.args);
}
let advice = null,
  undoState = null;
const quotePath = (p) => (/^[a-zA-Z0-9_./~-]+$/.test(p) ? p : '"' + p + '"');
function draft(command) {
  $("cmd").value = command;
  $("cmd").focus();
  $("cmd").setSelectionRange(command.length, command.length);
}
function suggest(message, command = "", extra = {}) {
  advice = { message, command, ...extra };
}
function safeSpot(folder) {
  const fs = host().fs,
    stem = parent(folder) + "/" + base(folder) + "-saved";
  let dest = stem,
    n = 2;
  while (fs[dest]) dest = stem + "-" + n++;
  return dest;
}
function belongings(folder) {
  return Object.keys(host().fs)
    .filter((v) => v.startsWith(folder + "/"))
    .sort();
}
function canPack(folder) {
  const fs = host().fs;
  return (
    S.host === "shellwood" &&
    S.user === S.name &&
    folder.startsWith(home() + "/") &&
    S.cwd !== folder &&
    !S.cwd.startsWith(folder + "/") &&
    [parent(folder), folder, ...belongings(folder)].every(
      (v) =>
        fs[v]?.owner === S.user &&
        (fs[v].text !== null || Number(fs[v].mode[0]) === 7),
    )
  );
}
function blocked(folder) {
  const fs = host().fs,
    items = belongings(folder).filter((v) => parent(v) === folder);
  const example = items.find((v) => fs[v].text !== null) || items[0];
  const names = items
    .slice(0, 6)
    .map((v) => base(v) + (fs[v].text === null ? "/" : ""))
    .join(", ");
  const movable = canPack(folder);
  const dest = movable ? safeSpot(folder) : null;
  let tip =
    "rmdir only removes empty folders. Inside " +
    folder +
    " I found " +
    names +
    (items.length > 6 ? " and " + (items.length - 6) + " more" : "") +
    ". Names starting with a dot are hidden. Use ls -a to see them. ";
  tip +=
    "Move things you want to keep with mv. Only use rm on a file you no longer need.";
  if (movable)
    tip +=
      " I can move everything inside to " +
      dest +
      " without deleting anything.";
  let sample = "";
  if (movable && example) {
    let to = parent(folder) + "/" + base(example),
      n = 1;
    while (fs[to] || to === dest)
      to = parent(folder) + "/" + base(example) + "-" + n++;
    sample = "mv " + quotePath(example) + " " + quotePath(to);
  }
  suggest(tip, "ls -a " + quotePath(folder), { folder, dest, sample });
}
function packContents(folder, dest) {
  const fs = host().fs;
  if (!canPack(folder) || fs[dest] || !belongings(folder).length) return;
  undoState = clone(S);
  fs[dest] = { owner: S.user, group: S.user, mode: "700", text: null };
  for (const src of belongings(folder)) {
    fs[dest + src.slice(folder.length)] = fs[src];
    delete fs[src];
  }
  log("✦ Tux moved the contents of " + folder + " to " + dest + ".");
  suggest(
    "Everything is safe in " +
      dest +
      ". The original folder is empty. Try rmdir again.",
    "rmdir " + quotePath(folder),
  );
  refresh();
  $("cmd").focus();
}
function renderCoach() {
  const root = $("coach");
  root.replaceChildren();
  root.hidden = !advice;
  if (!advice) return;
  const { message, command, folder, dest, sample } = advice;
  const heading = document.createElement("strong"),
    text = document.createElement("div");
  heading.textContent = S.ch >= 2 ? "Tux can help" : "Village guide";
  text.textContent = message;
  root.append(heading, text);
  function button(label, fn) {
    const el = document.createElement("button");
    el.textContent = label;
    el.onclick = fn;
    root.append(el);
  }
  if (command) button("Type " + command, () => draft(command));
  if (sample) button("Type " + sample, () => draft(sample));
  if (dest)
    button("Move everything to " + base(dest), () =>
      packContents(folder, dest),
    );
  if (undoState) button("Undo last change", undoChange);
  button("Dismiss", () => {
    advice = null;
    refresh();
    $("cmd").focus();
  });
  $("quest").scrollTop = 0;
}
function undoChange() {
  if (!undoState) return;
  S = undoState;
  undoState = null;
  advice = null;
  log("↶ Undid the last change in this task.");
  refresh(true);
  $("cmd").focus();
}
function guideError(line, msg) {
  if (advice) return;
  let parsed;
  try {
    parsed = parse(line);
  } catch {}
  const cmd = parsed?.cmd;
  if (msg.includes("village root"))
    return suggest(
      "The root directory / contains the entire village. Use pwd to check where you are.",
      "pwd",
    );
  if (/Permission denied|Administrator access|sudo sealed/.test(msg))
    suggest(
      "This area is protected. Check who you are and look at the permissions with ls -l in the parent folder. You can return home with cd ~.",
      "whoami",
    );
  else if (/already exists/.test(msg))
    suggest(
      "That name is already taken. Check what’s there first. To keep both items, rename the old one with mv. You can also undo your last change.",
      "ls -la",
    );
  else if (/No such file|Not a directory/.test(msg)) {
    const missing = msg.split(": ")[0],
      dir = parent(missing);
    if (
      lesson() &&
      !exams.includes(S.ch) &&
      S.cwd !== lessonBase() &&
      S.host === checkpoint.host &&
      S.user === checkpoint.user &&
      host().fs[lessonBase()]?.text === null
    ) {
      return suggest(
        "You’re in " +
          S.cwd +
          ". Your example starts in " +
          lessonBase() +
          ". Go back there first, then try the spell again. Check spelling and capital letters, too.",
        "cd " + quotePath(lessonBase()),
      );
    }
    const list = host().fs[dir]?.text === null ? dir : S.cwd;
    suggest(
      "Check the spelling and capitalization. You’re in " +
        S.cwd +
        ". A path starting with / begins at the village square. Look for the name in " +
        list +
        ".",
      "ls -la " + quotePath(list),
    );
  } else if (/Unknown spell/.test(msg)) {
    const guess =
      commands.find((c) => c === cmd?.toLowerCase()) ||
      commands.find((c) => c.startsWith(cmd?.slice(0, 2)) && cmd?.length > 1);
    suggest(
      (guess ? "Did you mean " + guess + "? " : "") +
        "Command names are lowercase. Put a space between the command and its path. Open Spellbook for examples.",
    );
  } else if (cmd === "rm" || cmd === "rmdir")
    suggest(
      "Use rm for a file and rmdir for an empty folder. Check what you’re about to remove first.",
      "ls -la",
    );
  else
    suggest(
      "Check the command, spaces and number of arguments. Press ↑ to edit your last command. Retry task returns to your checkpoint.",
    );
}
function guideSuccess(line, previous) {
  if (!lesson() || advice) return;
  const actual = parse(line),
    goal = targetSpell();
  if (
    previous?.folder &&
    host().fs[previous.folder]?.text === null &&
    S.cwd !== previous.folder &&
    !S.cwd.startsWith(previous.folder + "/") &&
    canPack(previous.folder)
  ) {
    if (belongings(previous.folder).length) blocked(previous.folder);
    else
      suggest(
        "The folder is empty now. Try removing it again.",
        "rmdir " + quotePath(previous.folder),
      );
    return;
  }
  if (exams.includes(S.ch)) return;
  if (actual.cmd === "cd" && goal.cmd === "cd") {
    const kind = goal.args[1];
    suggest(
      "You’re in " +
        S.cwd +
        ". This task asks for " +
        (kind === "relative"
          ? "a relative path from " + lessonBase()
          : kind === "absolute"
            ? "an absolute path starting with /"
            : "the ~ shortcut") +
        ". You can return to the starting point first.",
      "cd " + quotePath(lessonBase()),
    );
  } else if (
    S.cwd !== lessonBase() &&
    S.host === checkpoint.host &&
    S.user === checkpoint.user
  ) {
    suggest(
      "You’re in " +
        S.cwd +
        ". The spellbook examples start in " +
        lessonBase() +
        ". Return there or adjust the path from here.",
      "cd " + quotePath(lessonBase()),
    );
  } else if (actual.cmd === goal.cmd && actual.cmd === "ls") {
    suggest(
      "Check which details the task asks for. The -a flag includes hidden names. The -l flag adds permissions, owner and group.",
    );
  } else if (actual.cmd === goal.cmd) {
    suggest(
      "The command worked. Check the target path, options and destination against your task. Use ↑ to edit the last command.",
    );
  }
}
function execute(line, onDirectory) {
  let { cmd: c, sudo, a, red, dest, flags, parents } = parse(line),
    ok = matches(line),
    h = host(),
    { fs, users, groups } = h,
    u = sudo ? "root" : S.user,
    [b, d, e] = a,
    p = path(b),
    q = path(d),
    out = "",
    as = u;
  if (sudo && S.ch < 5) fail("sudo sealed. Pass the Levels 1–4 trial first.");
  if (sudo && !users[S.user].includes("sudo") && S.user !== "root")
    fail("This user is not in sudoers.");
  function need(n) {
    if (a.length !== n)
      fail("Expected " + n + " argument(s). Check the spellbook.");
  }
  function admin() {
    if (u !== "root") fail("Administrator access required.");
  }
  function node(v) {
    if (!Object.hasOwn(fs, v)) fail(v + ": No such file or directory");
    return fs[v];
  }
  function allow(v, bit, user = as) {
    let f = node(v);
    if (!canUse(f, user, users, bit)) fail(v + ": Permission denied");
  }
  function dir(v, bit = 1) {
    if (node(v).text !== null) fail(v + ": Not a directory");
    allow(v, bit);
  }
  function traverse(v) {
    let t = parent(v);
    while (true) {
      dir(t);
      if (t === "/") break;
      t = parent(t);
    }
  }
  function read(v) {
    traverse(v);
    allow(v, 4);
    if (node(v).text === null) fail("Is a directory");
    return fs[v].text;
  }
  function write(v, text, append = false) {
    traverse(v);
    if (fs[v]) {
      if (fs[v].text === null || text === null)
        fail("Directory or name already exists");
      allow(v, 2);
      if (!append || text) {
        delete fs[v].archive;
        delete fs[v].z;
        delete fs[v].gzText;
      }
      fs[v].text = (append ? fs[v].text : "") + text;
    } else {
      dir(parent(v), 2);
      fs[v] = {
        text,
        owner: as,
        group: as,
        mode: text === null ? "755" : "644",
      };
    }
  }
  function login(user, where = S.host) {
    if (S.stack.length >= 10) fail("Use exit before opening more shells.");
    if (!Object.hasOwn(S[where].users, user)) fail("Unknown resident");
    if (S[where].nologin?.includes(user))
      fail("This service account has no login shell.");
    S.stack.push([S.user, S.cwd, S.host]);
    S.user = user;
    S.cwd = home(user);
    S.host = where;
    out = "Welcome, " + user + "@" + where;
  }
  if (
    red &&
    ![
      "ls",
      "pwd",
      "whoami",
      "cat",
      "head",
      "tail",
      "echo",
      "id",
      "type",
      "file",
      "sha256sum",
    ].includes(c)
  )
    fail("Redirect a text-producing command.");
  switch (c) {
    case "tar":
    case "gzip":
    case "gunzip": {
      out = villageArchive(c, a, flags, u);
      break;
    }
    case "pwd":
      need(0);
      out = S.cwd;
      break;
    case "whoami":
      need(0);
      out = u;
      break;
    case "type":
      need(1);
      if (!commands.includes(b)) fail("Unknown spell");
      out =
        b +
        (["cd", "pwd", "echo", "type", "exit"].includes(b)
          ? " is a shell builtin"
          : " is /usr/bin/" + b);
      break;
    case "cd":
      if (sudo || a.length > 1) fail("Use cd [directory]");
      p = b ? logicalPath(b) : home();
      traverse(physical(p));
      dir(physical(p));
      S.cwd = p;
      onDirectory?.(p);
      break;
    case "ls": {
      p = warehouseListing(b || ".", flags);
      traverse(p);
      let f = node(p),
        list = [base(p)];
      if (f.text === null) {
        allow(p, 4);
        list = Object.keys(fs)
          .filter((k) => k !== "/" && parent(k) === p)
          .map(base)
          .sort();
        list = flags.includes("a")
          ? [".", "..", ...list]
          : flags.includes("A")
            ? list
            : list.filter((v) => v[0] !== ".");
      }
      out = list
        .map((v) => {
          let g = f.text === null ? node(path(p + "/" + v)) : f;
          return (
            (flags.includes("l")
              ? (g.link ? "l" : g.text === null ? "d" : "-") +
                [...g.mode]
                  .map(
                    (n) =>
                      ["---", "--x", "-w-", "-wx", "r--", "r-x", "rw-", "rwx"][
                        n
                      ],
                  )
                  .join("") +
                " " +
                g.owner +
                " " +
                g.group +
                " "
              : "") +
            v +
            (g.link && flags.includes("l")
              ? " -> " + g.link
              : g.text === null
                ? "/"
                : "")
          );
        })
        .join(flags.includes("l") ? "\n" : "  ");
      break;
    }
    case "readlink":
      need(1);
      out = node(p).link || fail("Not a symbolic link");
      break;
    case "file":
      need(1);
      traverse(p);
      out =
        b +
        ": " +
        (node(p).gzText !== undefined
          ? "gzip compressed data"
          : node(p).link
            ? "symbolic link to " + node(p).link
            : node(p).archive
              ? node(p).z
                ? "gzip compressed archive"
                : "tar archive"
              : node(p).text === null
                ? "directory"
                : read(p)
                  ? "text"
                  : "empty");
      break;
    case "mkdir":
    case "touch":
    case "rm":
    case "rmdir": {
      if (!a.length) fail("Expected at least one path.");
      if (a.some((v) => !v || v.startsWith("-")))
        fail(
          "Unsupported option. Use a path, or ./ before a name starting with a dash.",
        );
      for (const name of a) {
        const v = path(name);
        if (c === "touch") {
          write(v, "", true);
          continue;
        }
        if (c === "mkdir") {
          if (parents) {
            let current = "";
            for (const part of v.split("/").filter(Boolean)) {
              current += "/" + part;
              if (!fs[current]) write(current, null);
              else dir(current);
            }
          } else {
            if (fs[v]?.text === null && canPack(v)) {
              suggest(
                "This folder already exists. Use mkdir -p to keep it and everything inside. The -p option also creates missing parents.",
                "mkdir -p " + quotePath(v),
              );
              fail("Directory already exists");
            }
            write(v, null);
          }
          continue;
        }
        traverse(v);
        const folder = node(v).text === null;
        if (folder && c === "rm") {
          suggest(
            "That’s a folder. rm removes files. Use ls -a to check inside first, then rmdir once it’s empty.",
            "ls -a " + quotePath(v),
          );
          fail(v + ": Is a directory");
        }
        if (!folder && c === "rmdir") {
          suggest(
            "That’s a file. rmdir only removes empty folders. Inspect this file first. If you no longer need it, use rm instead.",
            "file " + quotePath(v),
          );
          fail(v + ": Not a directory");
        }
        if (v === "/") fail("The village root cannot be removed.");
        if (folder && (S.cwd === v || S.cwd.startsWith(v + "/"))) {
          suggest(
            "You’re standing inside that folder. Leave it first, then try again from outside.",
            "cd " + quotePath(parent(v)),
          );
          fail("Leave the directory first");
        }
        dir(parent(v), 2);
        if (folder && belongings(v).length) {
          allow(v, 4);
          blocked(v);
          fail(
            v +
              ": Directory not empty. rmdir only removes empty folders. Try ls -a " +
              quotePath(v),
          );
        }
        delete fs[v];
      }
      break;
    }
    case "cp":
    case "mv": {
      need(2);
      if (fs[q]?.text === null) q = path(q + "/" + base(p));
      if (c === "mv" && fs[p]?.text === null) {
        traverse(p);
        traverse(q);
        dir(parent(p), 2);
        dir(parent(q), 2);
        if (
          p === "/" ||
          fs[q] ||
          q.startsWith(p + "/") ||
          S.cwd === p ||
          S.cwd.startsWith(p + "/")
        )
          fail("Choose a fresh name outside the folder and leave it first.");
        for (const src of [p, ...belongings(p)]) {
          fs[q + src.slice(p.length)] = fs[src];
          delete fs[src];
        }
        break;
      }
      let txt = read(p);
      if (p === q) fail("Same file");
      if (c === "mv") dir(parent(p), 2);
      write(q, txt);
      if (fs[p].gzText !== undefined) {
        fs[q].gzText = fs[p].gzText;
        fs[q].z = true;
      }
      if (fs[p].archive) {
        fs[q].archive = clone(fs[p].archive);
        fs[q].z = fs[p].z;
      }
      if (c === "mv") {
        fs[q] = fs[p];
        delete fs[p];
      }
      break;
    }
    case "echo":
      out = a.join(" ");
      break;
    case "cat":
      need(1);
      out = read(p).replace(/\n$/, "");
      break;
    case "less":
      need(1);
      {
        let t = read(p);
        modal('<h2>less</h2><pre id="page"></pre><p>Press q to close.</p>');
        $("page").textContent = t;
      }
      break;
    case "tail":
    case "head": {
      if (a.length !== 1 && (a.length !== 3 || b !== "-n" || !/^\d+$/.test(d)))
        fail("Use " + c + " -n NUMBER FILE");
      let lines = read(path(a.at(-1)))
          .replace(/\n$/, "")
          .split("\n"),
        n = e ? Number(d) : 10;
      out = (
        c === "head" ? lines.slice(0, n) : lines.slice(-n || lines.length)
      ).join("\n");
      break;
    }
    case "nano":
    case "vim": {
      need(1);
      let txt = fs[p] ? read(p) : "";
      traverse(p);
      if (fs[p]) allow(p, 2);
      else dir(parent(p), 2);
      let vim = c === "vim";
      modal(
        "<h2>" +
          c +
          '</h2><p id="filename"></p><textarea id="buffer" spellcheck="false"></textarea><p id="mode"></p>' +
          (vim
            ? '<button id="insert">i • Insert</button><button id="escape">Esc</button><button id="wq">:wq</button>'
            : '<button id="wq" class="gold">Save & close</button>'),
      );
      $("filename").textContent = p;
      let area = $("buffer"),
        mode = vim ? "NORMAL" : "INSERT",
        keys = "";
      function change(m) {
        mode = m;
        area.readOnly = m !== "INSERT";
        $("mode").textContent = vim
          ? m +
            "  " +
            keys +
            "   •   i to edit, Esc then :wq ↵ to save, :q! to cancel"
          : "Ctrl+O to save, Ctrl+X to cancel";
        area.focus();
      }
      function commit() {
        undoState = clone(S);
        let val = area.value;
        write(p, val + (val && !val.endsWith("\n") ? "\n" : ""));
        $("modal").close();
        let word = S.ch === 5 ? "open" : vim ? "moon" : "bloom";
        if (
          ok &&
          val.includes(word) &&
          (!vim || val.includes("bloom")) &&
          (S.ch !== 5 || val.includes("Council"))
        )
          complete();
        else
          log(
            "Saved " +
              p +
              ". Keep previous text and include the requested word.",
          );
        refresh();
      }
      edit = true;
      area.value = txt;
      change(mode);
      area.setSelectionRange(txt.length, txt.length);
      $("wq").onclick = commit;
      if (vim) {
        $("insert").onclick = () => change("INSERT");
        $("escape").onclick = () => {
          keys = "";
          change("NORMAL");
        };
      }
      area.onkeydown = (ev) => {
        let k = ev.key;
        if (!vim) {
          if (ev.ctrlKey && ["o", "x"].includes(k)) {
            ev.preventDefault();
            k === "o" ? commit() : $("modal").close();
          }
          return;
        }
        if (k === "Escape") {
          ev.preventDefault();
          keys = "";
          change("NORMAL");
        } else if (mode === "NORMAL" && k.length === 1) {
          ev.preventDefault();
          if (k === "i" && !keys) change("INSERT");
          else {
            keys += k;
            change(mode);
          }
        } else if (mode === "NORMAL" && k === "Enter") {
          ev.preventDefault();
          if (keys === ":wq") commit();
          else if (keys === ":q!") $("modal").close();
          else {
            keys = "";
            change(mode);
          }
        }
      };
      return;
    }
    case "useradd":
    case "groupadd": {
      admin();
      let user = c === "useradd";
      if (
        user &&
        a.length === 4 &&
        b === "-r" &&
        d === "-s" &&
        ["/sbin/nologin", "/usr/sbin/nologin"].includes(e)
      ) {
        const n = a[3];
        if (
          !/^[a-z][a-z0-9_-]{0,15}$/.test(n) ||
          n === "constructor" ||
          groups.includes(n)
        )
          fail("Choose an unused account name.");
        users[n] = [n];
        groups.push(n);
        (h.nologin ??= []).push(n);
        break;
      }
      need(user ? 2 : 1);
      let v = user ? d : b;
      if (
        v === "constructor" ||
        (user && b !== "-m") ||
        !/^[a-z][a-z0-9_-]{0,15}$/.test(v) ||
        groups.includes(v)
      )
        fail("Check the name and options. Name may already exist.");
      if (user) {
        write(home(v), null);
        users[v] = [v];
        Object.assign(fs[home(v)], { owner: v, group: v, mode: "750" });
      }
      groups.push(v);
      break;
    }
    case "usermod":
      admin();
      need(3);
      if (b !== "-aG" || !groups.includes(d) || !Object.hasOwn(users, e))
        fail("Use -aG GROUP USER");
      if (!users[e].includes(d)) users[e].push(d);
      break;
    case "id": {
      let v = b || u;
      if (!Object.hasOwn(users, v)) fail("Unknown user");
      out = "user=" + v + " groups=" + users[v].join(",");
      break;
    }
    case "chmod":
    case "chgrp":
    case "chown": {
      need(2);
      traverse(q);
      let f = node(q);
      if (c === "chown" || f.owner !== u) admin();
      if (c === "chmod") {
        if (!/^[0-7]{3}$/.test(b)) fail("Use three octal digits");
        f.mode = b;
      } else {
        let [owner, g] = c === "chgrp" ? [f.owner, b] : b.split(":");
        if (
          !Object.hasOwn(users, owner) ||
          (g &&
            (!groups.includes(g) || (u !== "root" && !users[u].includes(g))))
        )
          fail("Invalid owner or group");
        f.owner = owner;
        if (g) f.group = g;
      }
      break;
    }
    case "systemctl":
    case "journalctl":
      need(2);
      if (d !== h.service) fail("Unknown service on " + S.host);
      if (c === "journalctl") {
        if (b !== "-u") fail("Use -u SERVICE");
        out = h.events.join("\n");
      } else if (b === "status")
        out =
          d +
          " • " +
          (h.running ? "active" : "inactive") +
          " • " +
          (h.enabled ? "enabled" : "disabled");
      else {
        admin();
        if (b === "enable") h.enabled = true;
        else if (["start", "restart", "stop"].includes(b))
          h.running = b !== "stop";
        else fail("Unknown service operation");
        h.events.push(d + " • " + b);
      }
      break;
    case "su":
    case "-i":
      if (S.ch < 7) fail("Login shells unlock at Archmage.");
      if (c === "su" && b === "-" && a.length <= 2) login(d || "root");
      else if (c === "su" && a.length <= 1) {
        let cwd = S.cwd;
        login(b || "root");
        S.cwd = cwd;
      } else if (sudo && c === "-i" && !a.length) login("root");
      else fail("Try su - USER or sudo -i");
      break;
    case "exit":
      if (!S.stack.length) fail("Already in the village shell.");
      [S.user, S.cwd, S.host] = S.stack.pop();
      break;
    case "ip":
      if (b !== "addr" && b !== "route") fail("Use ip addr or ip route");
      out =
        b === "addr"
          ? "eth0 UP 192.0.2." + (S.host === "pine" ? 20 : 10) + "/24"
          : "default via 192.0.2.1 dev eth0";
      break;
    case "getent":
    case "ping":
      if (a.join(" ") !== (c === "ping" ? "-c 1 pine" : "hosts pine"))
        fail("Only the pine lesson is simulated.");
      out = c === "ping" ? "Reply from pine • 1 received" : "192.0.2.20 pine";
      break;
    case "sha256sum":
      need(1);
      {
        let text = read(p);
        return crypto.subtle
          .digest("SHA-256", new TextEncoder().encode(text))
          .then((data) => {
            out =
              [...new Uint8Array(data)]
                .map((v) => v.toString(16).padStart(2, "0"))
                .join("") +
              "  " +
              b;
            finish();
          });
      }
    case "ssh-keygen":
    case "ssh-copy-id":
    case "ssh": {
      if (S.ch < 7 || S.user !== S.name || S.host !== "shellwood")
        fail("Requires a local Archmage session.");
      let f = home() + "/.ssh";
      if (c === "ssh-keygen") {
        if (a.join(" ") !== "-t ed25519") fail("Use -t ed25519");
        if (!fs[f]) write(f, null);
        write(f + "/id_ed25519", "Practice token only");
        fs[f + "/id_ed25519"].mode = "600";
        write(f + "/id_ed25519.pub", "Public practice token");
        out = "Practice keys generated.";
      } else {
        if (b !== S.name + "@pine") fail("Use your own account at pine.");
        if (c === "ssh-copy-id") {
          read(f + "/id_ed25519.pub");
          S.enrolled = true;
          out = "Public token enrolled.";
        } else {
          read(f + "/id_ed25519");
          if (!S.enrolled) fail("Enroll the public key first.");
          login(S.name, "pine");
        }
      }
      break;
    }
    default:
      fail("Unknown spell. Open the spellbook for supported commands.");
  }
  finish();
  function finish() {
    if (red) {
      as = S.user;
      write(dest, out + "\n", red === ">>");
    } else log(out);
    if (ok) complete();
  }
}
let target = new T.Vector3(0, 0, 5),
  markers = [],
  props = group(scene),
  walking = false,
  keysDown = {},
  places = [],
  portrait = false,
  view = 9,
  focus = new T.Vector3(),
  last = 0;
function landmarks() {
  return [
    ["/", 0, -9, "Village square"],
    ["/root", 0, -16, "Mayor Root"],
    ["/home", 0, -2, "Town gate"],
    [home(S.name), -13, 4, "Your cottage"],
    [home(S.name) + "/garden", -14, 10, "Backyard"],
    ["/home/iris", 13, 4, "Iris"],
    ["/home/rowan", 14, 18, "Rowan"],
    ...downtown,
    ["/srv", 14, -10, "Guild hall"],
    ["/home/nova", 6, 12, "Nova"],
    ["/home/elm", -6, 12, "Elm"],
  ].filter(([v]) => host().fs[v]);
}
// A retry can restore clutter created in a previous task.
function checkWorkshop() {
  if (S.ch !== 2 || S.step !== 7 || S.user !== S.name || S.host !== "shellwood")
    return;
  const shed = home() + "/garden/shed";
  if (!host().fs[shed]) {
    suggest(
      "Your shed is already gone. Rebuild it so you can practice removing an empty folder.",
      "mkdir -p " + quotePath(shed),
    );
  } else if (host().fs[shed].text !== null) {
    suggest(
      "A file is using the shed’s name. Move that file to a fresh name before rebuilding the folder.",
      "mv " + quotePath(shed) + " " + quotePath(safeSpot(shed)),
    );
  } else if (S.cwd === shed || S.cwd.startsWith(shed + "/")) {
    suggest(
      "You’re inside the shed. Step outside before you try to remove it.",
      "cd " + home(),
    );
  } else if (canPack(shed) && belongings(shed).length) blocked(shed);
}
function refresh(jump = false) {
  if (jump && !advice) checkWorkshop();
  let l = lesson(),
    exam = exams.includes(S.ch),
    ch = chapters[S.ch],
    count = ch?.length - 1;
  $("rank").textContent = rank();
  $("nameplate").textContent = S.name;
  $("stage").textContent = l
    ? (S.ch < 4
        ? "Level " + (S.ch + 1)
        : exam
          ? "Examination"
          : rank() + " training") +
      "   •   " +
      S.step +
      " / " +
      count
    : "Campaign complete";
  $("lesson").textContent = ch?.[0] || "Village keeper";
  $("bar").style.width = (l ? (100 * (S.step - 1)) / count : 100) + "%";
  $("goal").textContent = l
    ? sub(l[0])
    : "Both villages are safe. Keep exploring the shell or start another adventure in Menu.";
  $("why").textContent = l
    ? exam
      ? "No hints during trials. Retry restores the start of this task."
      : (S.ch >= 2 ? "Tux • " : "") + l[2]
    : "";
  $("help").innerHTML = l
    ? (!exam
        ? '<button id="reveal">Show spell</button><code id="hint" hidden></code> '
        : "") + '<button onclick="retry()">Retry task</button>'
    : "";
  if (l && !exam) {
    let spell = sub(l[1]);
    if (
      S.cwd !== lessonBase() &&
      S.user === checkpoint.user &&
      S.host === checkpoint.host &&
      !/^(cd [/~]|whoami|pwd|type |exit|ssh|sudo|ip |ping |getent |systemctl |journalctl |su )/.test(
        spell,
      )
    ) {
      spell = "cd " + quotePath(lessonBase()) + "\n" + spell;
    }
    $("hint").textContent = spell;
    $("reveal").onclick = () => {
      $("hint").hidden = !$("hint").hidden;
      $("reveal").textContent = $("hint").hidden ? "Show spell" : "Hide spell";
      $("cmd").focus();
    };
  }
  if (undoState) {
    const undo = document.createElement("button");
    undo.textContent = "Undo last change";
    undo.onclick = undoChange;
    if (!advice) $("help").append(undo);
  }
  renderCoach();
  $("shellTitle").textContent = S.user + "@" + S.host;
  $("prompt").textContent =
    (S.cwd === home() ? "~" : S.cwd) + (S.user === "root" ? " #" : " $");
  places = landmarks();
  extraDoors.length = 0;
  let [, x, z] =
    places
      .filter(([p]) => S.cwd === p || S.cwd.startsWith(p + "/"))
      .sort((a, b) => b[0].length - a[0].length)[0] || places[0];
  if (S.cwd === "/") ((x = 0), (z = -9));
  if (S.host === "pine") {
    x = 14;
    z = -10;
    places = [[home(), 14, -11, "Pine village"]];
  }
  buildings.length = permanentCount;
  $("pins").replaceChildren(...flock.map((b) => b.button));
  markers = places
    .filter(([v]) => v !== "/bin" && v !== "/sbin")
    .map(([v, x, z, n]) => {
      let el = document.createElement("button");
      el.className = "pin";
      el.textContent =
        S.host === "pine"
          ? "Pine village"
          : v === home(S.name)
            ? "~  " + S.name
            : v === home(S.name) + "/garden"
              ? "~/garden"
              : v;
      if (!journey && v === S.cwd && cityInfo.has(v))
        el.textContent = v + " · " + (v === "/proc" ? "Read" : "Knock");
      if (v === "/usr/bin" || v === "/usr/sbin")
        el.textContent = v + " · " + v.slice(4);
      el.title = n + " • Walk here or knock at the door";
      el.onclick = () => approach(v);
      $("pins").append(el);
      return [
        el,
        new T.Vector3(
          x,
          v === "/home" ? 4 : v === "/" || v.endsWith("garden") ? 1.7 : 3.5,
          z - 1.8,
        ),
      ];
    });
  props.clear();
  let fs = host().fs;
  Object.keys(fs)
    .filter(
      (v) =>
        parent(v) === home(S.name) + "/garden" ||
        (parent(v) === S.cwd &&
          v !== "/" &&
          !cityInfo.has(S.cwd) &&
          ![home(S.name), "/", "/home"].includes(S.cwd)),
    )
    .slice(0, 8)
    .forEach((v, i) => {
      let garden = parent(v) === home(S.name) + "/garden",
        a = (garden ? -13 : x) + 1.8 + (i % 4) * 1.35,
        b =
          (garden ? (S.cwd.endsWith("/garden") ? 10 : 6.65) : z) -
          1 +
          Math.floor(i / 4) * 1.5;
      if (fs[v].text === null) {
        extraDoors.push([v, a, b + 1.5, base(v)]);
        footprint(a, b, 1.25, 1.25, 0.05);
        box(props, wood, a, 0.66, b, 1.25, 1.3, 1.25);
        cyl(props, 0xd85847, a, 1.63, b, 1.14, 0.87, 0, 4).rotation.y = pi / 4;
        box(props, cream, a, 0.49, b + 0.645, 0.46, 0.86, 0.06);
      } else {
        box(props, 0xffeaad, a, 0.33, b, 0.83, 0.62, 0.66);
        box(props, gold, a, 0.35, b, 0.17, 0.67, 0.7);
      }
    });
  for (let v of ["/home/nova", "/home/elm"])
    if (fs[v]) {
      let a = v.endsWith("nova") ? 6 : -6;
      footprint(a, 10, 3, 2, 0.12);
      box(props, cream, a, 1, 10, 3, 2, 2);
      cyl(props, 0x795dad, a, 2.74, 10, 2.6, 1.69, 0, 4).rotation.y = pi / 4;
      box(props, wood, a, 0.8, 11, 0.86, 1.6, 0.12);
    }
  const extra = extraDoors.find(
    ([path]) => S.cwd === path || S.cwd.startsWith(path + "/"),
  );
  if (extra) {
    x = extra[1];
    z = extra[2];
  }
  if (
    journey &&
    (jump ||
      journey.host !== S.host ||
      journey.ch !== S.ch ||
      journey.dest !== S.cwd)
  )
    stopJourney();
  if (journey) {
    x = journey.door[1];
    z = journey.door[2];
  } else if (interior && S.host === "shellwood" && S.cwd.startsWith("/var/")) {
    const court = cityInfo.has("/var") && places.find(([v]) => v === "/var");
    if (court) {
      x = court[1];
      z = court[2];
    }
  }
  navigateTo(x, z, jump);
  placeNeighbors();
  if (interior) {
    if (journey) showWaypoint();
    else syncInterior();
  }
  S.buddy = companion?.kind || 0;
  S.petStyles = petStyles;
  pet.visible = S.ch >= 2;
  boss.visible = S.ch === 8;
  aura.visible = S.ch >= 5;
  if (guise !== S.user) {
    guise = S.user;
    if (S.user === S.name) dress();
    else
      wizard(
        body,
        S.user === "root"
          ? [0xe9ae80, 0xfff4db, 0x733a89]
          : [0x99533c, 0x312635, S.user === "nova" ? 0x228473 : 0xcb454f],
      );
  }
  scene.fog.color.set(S.host === "pine" ? 0x88ccee : 0xb8e6d6);
  sun.color.set(S.host === "pine" ? 0xa2caff : 0xffefc9);
  $("nameplate").textContent =
    S.user === S.name ? S.name : S.name + " → " + S.user;
  if (S.ch === 8) {
    $("why").textContent =
      "Linus • " +
      (15 - S.step) +
      " ward" +
      (S.step === 14 ? "" : "s") +
      " left. Break each ward with the correct spell.";
  }
  save();
}
function visit(v) {
  walking = false;
  run("cd " + v, false);
  $("cmd").focus();
}
async function run(line, grade = true) {
  if (!line) return;
  walking = false;
  log("$ " + line);
  if (line === "help") {
    book();
    return;
  }
  if (line === "clear") {
    $("log").textContent = "";
    return;
  }
  const before = clone(S),
    previous = advice;
  advice = null;
  let old = S.cwd,
    prior = S.step,
    chapter = S.ch;
  try {
    if (!grade) {
      practice = true;
      try {
        await execute(line);
      } finally {
        practice = false;
      }
    } else {
      let dest;
      await execute(line, (path) => (dest = path));
      if (dest && dest === S.cwd && S.ch === chapter) routeCommand(dest, line);
      if (!edit && prior === S.step && chapter === S.ch) {
        if (
          JSON.stringify(before[before.host]) !== JSON.stringify(S[before.host])
        )
          undoState = before;
        if (lesson()) guideSuccess(line, previous);
        if (advice)
          log(
            "◇ " +
              (S.ch >= 2 ? "Tux" : "Village guide") +
              " has a suggestion in the quest panel.",
          );
      }
    }
  } catch (e) {
    S = before;
    if (advice?.folder && host().fs[advice.folder]?.text === null)
      blocked(advice.folder);
    guideError(line, e.message);
    log("✗ " + e.message);
  }
  if (old !== S.cwd || S.step !== prior || !edit) refresh();
}
$("line").onsubmit = async (ev) => {
  ev.preventDefault();
  let input = $("cmd"),
    v = input.value.trim();
  if (!v) {
    if (interior) roomWalk();
    else knockNearest();
    return;
  }
  historyList.push(v);
  cursor = historyList.length;
  input.value = "";
  input.readOnly = true;
  await run(v);
  input.readOnly = false;
  if (!$("modal").open) input.focus();
};
$("cmd").onkeydown = (e) => {
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    cursor = Math.max(
      0,
      Math.min(historyList.length, cursor + (e.key === "ArrowUp" ? -1 : 1)),
    );
    $("cmd").value = historyList[cursor] || "";
  }
  if (e.key === "Escape") {
    if (interior) {
      e.preventDefault();
      roomWalk();
    } else walkMode();
  }
};
function mapView() {
  modal(
    "<small>Walk to a landmark</small><h2>Village map</h2><p>Downtown is north of the castle. Choose a landmark, then press Enter near the door or use Knock. Type the command in the terminal to earn credit. Private homes require permission.</p>" +
      (canSail()
        ? '<button class="gold" onclick="setSail()">⛵ Sail to the islands · /mnt</button>'
        : "") +
      places
        .map(
          ([v, x, z, n], i) =>
            "<button onclick=\"$('modal').close();visit(places[" +
            i +
            '][0])">' +
            n +
            " · " +
            v +
            "</button>",
        )
        .join("") +
      '<p>Current location</p><code id="loc"></code>',
  );
  $("loc").textContent = S.host + ":" + S.cwd;
}
function book() {
  modal(
    "<small>Academy • " +
      rank() +
      "</small><h2>Spellbook</h2><p>Use Show spell during lessons. Press ↑ to recall a command. Retry task restores your last checkpoint.</p>" +
      chapters
        .map(
          ([title, ...tasks], i) =>
            "<details " +
            (i === S.ch ? "open" : "") +
            '><summary style="padding:8px;cursor:pointer">' +
            (i < S.ch ? "✓ " : i === S.ch ? "✦ " : "◇ ") +
            title +
            '</summary><div id="chapter' +
            i +
            '"></div></details>',
        )
        .join(""),
  );
  for (let i = 0; i <= Math.min(S.ch, 8); i++)
    if (!exams.includes(i))
      for (let [goal, line] of chapters[i].slice(
        1,
        i === S.ch ? S.step + 1 : undefined,
      )) {
        let p = document.createElement("p"),
          c = document.createElement("code");
        p.textContent = sub(goal);
        c.textContent = sub(line);
        $("chapter" + i).append(p, c);
      }
}
const bubbleShape = new T.SphereGeometry(1.07, 24, 16),
  bubbleGlass = new T.MeshPhongMaterial({
    color: 0x66dfff,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
const buddy = group(scene),
  petNames = ["None", "Dog", "Cat", "Axolotl"];
let companion;
function adopt(kind) {
  buddy.clear();
  buddy.visible = !!kind;
  buddy.position.copy(player.position);
  buddy.rotation.y = 0;
  if (!kind) {
    companion = null;
    displayPetStyle();
    return;
  }
  const dog = kind === 1,
    aqua = kind === 3;
  const fur = [0, 0xe3974d, 0x8386a5, 0xff9ec1][kind];
  const torso = group(buddy),
    head = group(torso, 0, aqua ? 0.09 : 0.31, 0.39);
  const tail = group(torso, 0, 0, -0.4),
    feet = [],
    ears = [];
  ball(torso, fur, 0, 0, 0, 0.344, aqua ? 0.25 : 0.36, 0.57);
  ball(torso, aqua ? 0xffdae1 : cream, 0, -0.063, 0.21, 0.314, 0.283, 0.365);
  ball(head, fur, 0, 0, 0, aqua ? 0.56 : 0.452, aqua ? 0.342 : 0.435, 0.41, 2);
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      const paw = ball(
        buddy,
        aqua ? 0xf87ca2 : cream,
        s * (aqua ? 0.315 : 0.215),
        0.15,
        end * 0.294,
        0.125,
        0.15,
        0.155,
      );
      feet.push({ paw, s, end });
    }
    const eyeX = s * (aqua ? 0.294 : 0.177);
    const eyeZ = aqua ? 0.339 : 0.368;
    ball(head, ink, eyeX, 0.036, eyeZ, 0.054, 0.077, 0.052);
    ball(head, 0xffffff, eyeX - 0.012, 0.065, eyeZ + 0.04, 0.019);
    const ear = group(head, s * (aqua ? 0.443 : 0.31), aqua ? 0 : 0.24, 0);
    ears.push({ ear, s });
    if (aqua) {
      for (const j of [-1, 0, 1]) {
        const gill = group(ear);
        gill.rotation.z = j * s * 0.82;
        ball(gill, 0xe84b86, s * 0.16, 0, 0, 0.184, 0.06, 0.068);
        for (const k of [-1, 1])
          ball(
            gill,
            0xff78a8,
            s * 0.222,
            k * 0.061,
            0,
            0.102,
            0.044,
            0.052,
          ).rotation.z = k * s * 0.6;
      }
      ball(head, 0xff6993, s * 0.333, -0.059, 0.32, 0.077, 0.033, 0.032);
      ball(
        head,
        ink,
        s * 0.044,
        -0.042,
        0.412,
        0.057,
        0.017,
        0.018,
      ).rotation.z = s * 0.28;
    } else if (dog) {
      ball(
        ear,
        0x884528,
        s * 0.137,
        -0.166,
        0.012,
        0.152,
        0.307,
        0.2,
      ).rotation.z = s * 0.28;
      ball(head, cream, s * 0.086, -0.106, 0.357, 0.165, 0.155, 0.123);
    } else {
      cyl(ear, fur, 0, 0.16, 0, 0.207, 0.44, 0, 4).rotation.z = -s * 0.2;
      cyl(ear, 0xf594aa, 0, 0.146, 0.096, 0.116, 0.279, 0, 4).rotation.z =
        -s * 0.2;
      for (const j of [-1, 1])
        ball(
          head,
          cream,
          s * 0.277,
          -0.085 + j * 0.043,
          0.356,
          0.182,
          0.013,
          0.016,
        ).rotation.z = s * j * 0.19;
      ball(head, ink, s * 0.12, 0.287, 0.26, 0.032, 0.096, 0.038);
    }
  }
  if (aqua) {
    const bubble = new T.Mesh(bubbleShape, bubbleGlass);
    torso.add(bubble);
    ball(torso, 0xefffff, -0.55, 0.68, 0.59, 0.064, 0.176, 0.046).rotation.z =
      -0.63;
    ball(torso, 0xffffff, -0.38, 0.83, 0.52, 0.054);
    ball(tail, 0xff86ac, 0, 0.026, -0.29, 0.109, 0.235, 0.43);
  } else {
    ball(
      head,
      dog ? ink : 0xe87985,
      0,
      dog ? -0.035 : -0.05,
      dog ? 0.484 : 0.412,
      dog ? 0.087 : 0.055,
      0.053,
      0.049,
    );
    cyl(torso, dog ? 0x278c8b : 0xc63c57, 0, 0.089, 0.284, 0.346, 0.096);
    ball(torso, gold, 0, 0.026, 0.617, 0.074);
    ball(tail, fur, 0, 0.225, -0.167, 0.099, 0.34, 0.091).rotation.x = -0.59;
    ball(tail, cream, 0, 0.495, -0.312, 0.104, 0.16, 0.104);
    if (!dog) ball(tail, cream, 0.073, 0.613, -0.31, 0.158, 0.086, 0.092);
  }
  companion = { kind, torso, head, feet, ears, tail, phase: 0, weight: 0 };
  // Share one coat material across color edits without recoloring village meshes.
  buddy.traverse((o) => {
    if (o.isMesh && o.material === mats[fur]) o.material = petCoat;
  });
  displayPetStyle();
}

function animateBuddy(t, dt) {
  if (!companion) return;
  const { kind, torso, head, feet, ears, tail } = companion;
  const p = buddy.position,
    x = p.x,
    z = p.z;
  if (active) followTrail(p, 1.58, 0.83, dt, pet.visible ? pet.position : null);
  else p.set(player.position.x + 1.5, 0, player.position.z + 0.44);
  const dx = p.x - x,
    dz = p.z - z,
    distance = active ? Math.hypot(dx, dz) : 0;
  const moving = distance > 0.25 * dt,
    blend = 1 - Math.exp(-13 * dt);
  const turn = (moving ? Math.atan2(dx, dz) : 0) - buddy.rotation.y;
  buddy.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
  companion.phase =
    (companion.phase + Math.min(distance * 3.2, dt * 19)) % (2 * pi);
  companion.weight += (Number(moving) - companion.weight) * blend;
  const w = companion.weight,
    phase = companion.phase;
  const aqua = kind === 3,
    dog = kind === 1;
  const lift = aqua ? 0.79 + 0.1 * Math.sin(3 * t) : 0;
  torso.position.y =
    0.49 +
    lift +
    0.016 * Math.sin(3 * t) +
    w * 0.109 * Math.abs(Math.sin(phase));
  torso.rotation.y = aqua
    ? 0.17 * Math.sin(4 * t)
    : 0.062 * w * Math.sin(phase);
  head.rotation.z = (1 - w) * 0.19 * Math.sin(2 * t);
  head.rotation.x = -0.14 + 0.09 * w * Math.sin(2 * phase);
  tail.rotation.y = dog
    ? 0.82 * Math.sin(t * 12)
    : aqua
      ? 0.64 * Math.sin(t * 4)
      : 0.86 * Math.sin(t * 2);
  tail.rotation.z = dog ? 0.37 * Math.cos(12 * t) : 0.32 * Math.sin(t * 2);
  for (const { ear, s } of ears)
    ear.rotation.z =
      s *
      (aqua
        ? 0.15 * Math.cos(5 * t)
        : dog
          ? 0.26 * w * Math.sin(phase * 2)
          : 0.06 * Math.sin(3 * t));
  for (const { paw, s, end } of feet) {
    const stride = s * end * (aqua ? Math.sin(5 * t) : w * Math.sin(phase));
    paw.position.z = end * 0.294 + 0.153 * stride;
    paw.position.y = 0.15 + lift + 0.142 * Math.max(0, stride);
  }
}
const originalCoats = [null, "#e3974d", "#8386a5", "#ff9ec1"];
const petCoat = new T.MeshStandardMaterial({
  flatShading: true,
  roughness: 0.95,
});
const petTag = document.createElement("bdi"),
  tagPoint = new T.Vector3();
petTag.style.cssText =
  "position:absolute;transform:translate(-50%,0);pointer-events:none;white-space:nowrap;max-width:128px;overflow:hidden;text-overflow:ellipsis;color:#fff9e9;background:#30273ed9;border-radius:10px;font-size:13px;padding:2px 9px;line-height:17px";
petTag.hidden = true;
$("pins").before(petTag);
let petStyles = {};
function petStyle(kind) {
  const [name, color] = Array.isArray(petStyles[kind]) ? petStyles[kind] : [];
  return [
    typeof name === "string" ? name.slice(0, 16).trim() : "",
    /^#[a-f0-9]{6}$/i.test(color) ? color : originalCoats[kind],
  ];
}
function displayPetStyle() {
  const [name, color] = companion ? petStyle(companion.kind) : ["", null];
  if (color) petCoat.color.set(color);
  petTag.textContent = name;
  petTag.hidden = !name;
}
function rememberPet() {
  if (!active) return;
  for (const state of [S, checkpoint, chapterStart]) {
    if (!state) continue;
    state.buddy = companion?.kind || 0;
    state.petStyles = petStyles;
  }
  save();
}
function petPicker(parent, selected) {
  const label = document.createElement("label"),
    options = document.createElement("div"),
    details = document.createElement("div");
  label.textContent = "Travel companion";
  options.style.cssText = "display:flex;gap:5px;flex-wrap:wrap";
  parent.append(label, options, details);
  const id = parent.id === "petMenu" ? "menuPetName" : "newPetName";
  function editPet(kind) {
    details.replaceChildren();
    for (const [i, b] of Array.from(options.children).entries()) {
      b.style.background = i === kind ? "#ffcb58" : "";
      b.setAttribute("aria-pressed", String(i === kind));
    }
    if (!kind) return;
    const [name, color] = petStyle(kind);
    const title = document.createElement("label"),
      field = document.createElement("input");
    title.htmlFor = id;
    title.textContent = petNames[kind] + " name";
    title.style.marginTop = "12px";
    field.id = id;
    field.maxLength = 16;
    field.value = name;
    field.autocomplete = "off";
    field.placeholder = "Optional · up to 16 characters";
    field.style.cssText =
      "width:100%;border:2px solid #d9c8a9;border-radius:12px;padding:8px 11px;background:#fffaf0;font-size:16px";
    field.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        field.blur();
      }
    };
    const palette = document.createElement("div"),
      caption = document.createElement("label"),
      custom = document.createElement("input");
    caption.textContent = "Pet color";
    caption.style.marginTop = "12px";
    caption.htmlFor = id + "Color";
    palette.style.cssText =
      "display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:3px";
    custom.type = "color";
    custom.id = caption.htmlFor;
    custom.value = color;
    custom.title = "Choose a custom color";
    custom.setAttribute("aria-label", custom.title);
    custom.style.cssText =
      "cursor:pointer;width:40px;height:31px;padding:1px;border-radius:8px;border:2px solid #695570;background:#fffaf0";
    const swatches = [];
    function mark() {
      for (const b of swatches) {
        const on = b.value === custom.value;
        b.setAttribute("aria-pressed", String(on));
        b.style.outline = on ? "2px solid #382948" : "none";
        b.textContent = on ? "✓" : "";
      }
    }
    function update() {
      petStyles[kind] = [field.value.trim(), custom.value];
      displayPetStyle();
      mark();
    }
    for (const [title, color] of [
      ["Original", originalCoats[kind]],
      ["Snow", "#fff5df"],
      ["Cocoa", "#965536"],
      ["Midnight", "#474360"],
      ["Mint", "#56ceb1"],
      ["Sky", "#55b5ed"],
      ["Lilac", "#b17bde"],
    ]) {
      const b = document.createElement("button");
      b.type = "button";
      b.value = color;
      b.title = title;
      b.setAttribute("aria-label", title);
      b.style.cssText =
        "width:27px;height:27px;padding:0;margin:0;outline-offset:2px;border-radius:50%;border:1px solid #44364a50;color:white;text-shadow:0 1px 3px #292030;background:" +
        color;
      b.onclick = () => {
        custom.value = color;
        update();
        rememberPet();
      };
      palette.append(b);
      swatches.push(b);
    }
    field.oninput = custom.oninput = update;
    field.onchange = custom.onchange = () => {
      update();
      rememberPet();
    };
    palette.append(custom);
    details.append(title, field, caption, palette);
    mark();
  }
  petNames.forEach((name, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.style.cssText = "font-size:14px;padding:7px 10px;margin:0;flex:auto";
    b.onclick = () => {
      adopt(i);
      editPet(i);
      rememberPet();
    };
    options.append(b);
  });
  editPet(selected);
  if (parent.id === "petMenu") {
    const done = document.createElement("button");
    done.textContent = "Done";
    done.className = "gold";
    done.style.marginTop = "12px";
    done.onclick = () => {
      rememberPet();
      $("modal").close();
    };
    parent.append(done);
  }
}
const petPanel = document.createElement("div");
$("cloak").after(petPanel);
petPicker(petPanel, 0);
adopt(0);
function settings() {
  modal(
    '<h2>Village menu</h2><div id="petMenu"></div><p>Progress saves in this browser when storage is available. This is a teaching simulation. Commands never reach your machine or a real server.</p><p>Talk to the nearest villager for tips. Click landmarks to travel. Press Enter near a door or choose Knock to look inside. Press Walk and use WASD or arrows, then Enter to knock. Use the map to return to a directory.</p><button onclick="restartChapter()">Restart chapter</button><button onclick="downloadSave()">Export progress record</button><button onclick="if(confirm(\'Erase this adventure and create a new avatar?\')){localStorage.removeItem(key);location.reload()}">New adventure</button><p><button onclick="$(\'modal\').close()">Back to village</button></p>',
  );
  petPicker($("petMenu"), companion?.kind || 0);
}
function restartChapter() {
  if (
    chapterStart &&
    confirm(
      "Restore the start of this chapter? Changes in this chapter will be lost.",
    )
  ) {
    checkpoint = clone(chapterStart);
    retry();
  }
}
function downloadSave() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify([S, checkpoint, chapterStart])], {
      type: "application/json",
    }),
  );
  a.download = "shellwood-save.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function walkMode() {
  stopJourney();
  if (interior) leaveInterior();
  document.activeElement?.blur();
  walking = true;
  $("cmd").blur();
  target.copy(player.position);
  route.length = 0;
  notify("WASD / arrows to stroll • Enter to knock");
}
window.addEventListener("keydown", (e) => {
  if (!active) return;
  if ($("modal").open) {
    if (!edit && e.key === "q") $("modal").close();
    return;
  }
  if (interior) return;
  if (document.activeElement === $("cmd")) return;
  if (e.target?.closest?.("button,select")) return;
  if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat && walking && knockNearest()) return;
    walking = false;
    $("cmd").focus();
  } else if (walking) keysDown[e.key.toLowerCase()] = true;
});
window.addEventListener("keyup", (e) => delete keysDown[e.key.toLowerCase()]);
window.onblur = () => (keysDown = {});
const extraDoors = [];
let interior = null;
const roomUI = document.createElement("div"),
  roomStyle = document.createElement("style");
roomUI.id = "roomUI";
roomUI.hidden = true;
roomStyle.textContent = `
#terminal{background:rgba(25,24,45,.83);text-shadow:0 1px 2px #13112b}
#terminal>.row:first-child{flex-wrap:wrap;gap:5px}
#terminal button{text-shadow:none}
body.indoors:not(.roomQuest) #quest{display:none!important} body.indoors.roomQuest #hud>#quest{display:block!important;z-index:2}
 body.onTrip #roomUI button{pointer-events:none}
body.onTrip #roomUI #roomTop button,body.onTrip #roomPad{display:none}
#roomUI{position:fixed;inset:0;pointer-events:none;text-align:center;color:#fff9e0}
#roomUI button{pointer-events:auto;margin:3px;padding:7px 12px;font-size:14px}
#roomTop{position:absolute;top:2%;left:4%;width:92%;text-align:center}
#roomTop strong{display:block;font:900 18px N,sans-serif;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#roomUI .object{position:absolute;width:min(27vw,206px);margin:0;transform:translate(-50%,0)!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:2px solid #473848;box-shadow:0 3px #473848}
#roomUI button:focus-visible{outline:4px solid #ffcb58}
body.indoors #pins,body.indoors #hud>:not(#terminal):not(#notice):not(#quest),body.indoors #breadcrumb,body.indoors #terminal button[onclick="walkMode()"]{display:none!important}
body.indoors #terminal{width:min(96%,720px);left:50%;transform:translateX(-50%);bottom:6px;padding:8px 12px}
body.indoors #log{height:min(8vh,70px)}
@media(max-height:520px){body.indoors #log,body.indoors #terminal>.row:first-child{display:none}#roomUI button{padding:5px 8px;font-size:12px}}
#roomUI .object{transform:translate(-50%,-80%)!important;width:min(26vw,18vh);font-size:clamp(11px,1.8vh,15px);padding:5px 3px}
#roomUI .object.near{background:#ffcf62;outline:3px solid #fff5ca;box-shadow:0 0 22px #ffd258}
#roomHint{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:clamp(12px,2vh,16px);margin:3px auto;max-width:96%;text-shadow:0 1px 3px #111}
#roomTop{z-index:1;top:1%}
#roomTop button{padding:5px 10px;max-width:33vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#roomTrace{position:absolute;bottom:calc(175px + var(--barHeight,32px));left:50%;transform:translateX(-50%);font:700 14px monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:#a6ffd8;background:#1c2039eb;border-radius:10px;padding:5px 12px;width:max-content;max-width:90vw}
#roomTrace:empty{display:none}
#roomPad{display:none;position:absolute;bottom:calc(184px + var(--barHeight,32px));left:10px;grid-template-columns:repeat(3,37px);gap:2px}
#roomPad button{touch-action:none;margin:0;padding:7px 0;user-select:none}
#roomPad button:first-child{grid-column:2}
#roomPad button:nth-child(2){grid-column:1}
#roomPad button:last-child{grid-column:1/4;background:#ffcf62}
body.indoors #terminal{max-height:calc(30vh - 10px)}
body.indoors #log{display:block;height:clamp(38px,7vh,72px);font-size:13px}
body.indoors #terminal.compact #log{display:none}
@media(pointer:coarse),(max-width:700px){#roomPad{display:grid}#roomTrace{left:65%;max-width:60vw;font-size:12px}}
@media(max-height:740px){body.indoors #terminal>.row:first-child{display:none}#roomTrace{bottom:calc(111px + var(--barHeight,32px))}#roomPad{bottom:calc(111px + var(--barHeight,32px))}}
@media(max-height:520px){#roomTop strong{font-size:14px}#roomHint{margin:0}#roomTop button{padding:3px 8px}#roomTrace{bottom:calc(80px + var(--barHeight,32px));font-size:11px;padding:2px 5px}body.indoors #log{height:21px;margin:1px}#roomPad{bottom:calc(74px + var(--barHeight,32px))}}
`;
document.head.append(roomStyle);
$("hud").before(roomUI);
const knockButton = document.createElement("button");
knockButton.type = "button";
knockButton.textContent = "Knock";
knockButton.title = "Knock at the nearest door (Enter)";
$("shellTitle").after(knockButton);
knockButton.onclick = () => {
  if (interior) leaveInterior();
  else if (!knockNearest())
    notify("Walk closer to a door or choose a destination on the map.");
};
const roomScene = new T.Scene(),
  roomCam = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 100),
  furnishings = group(roomScene);
roomScene.background = new T.Color(0x27243f);
roomScene.add(new T.HemisphereLight(0xfff3cd, 0xffd2b4, 2.05));
const lamp = new T.DirectionalLight(0xfff1d6, 2.3);
lamp.position.set(-6, 10, 7);
roomScene.add(lamp);
roomCam.position.set(0, 11, 16);
roomCam.lookAt(0, 1.8, 0);
function doorAccess(pathname, listing = false) {
  const { fs, users } = host();
  const resolved =
    typeof physical === "function" ? physical(pathname) : pathname;
  const f = fs[resolved];
  if (!f) throw Error("This path does not exist.");
  if (
    typeof level === "function" &&
    level() < 2 &&
    [pathname, resolved].some(
      (v) =>
        v !== "/" &&
        v !== "/home" &&
        v !== home() &&
        !v.startsWith(home() + "/"),
    )
  )
    throw Error("This district opens in Level 2.");
  for (let p = parent(resolved); ; p = parent(p)) {
    if (fs[p]?.text !== null || !canUse(fs[p], S.user, users, 1))
      throw Error(
        "Permission denied at " +
          p +
          ". The current account needs directory search permission.",
      );
    if (p === "/") break;
  }
  if (!canUse(f, S.user, users, f.text === null ? 1 : 4))
    throw Error(
      "Permission denied for " +
        S.user +
        ". Owner " +
        f.owner +
        " • group " +
        f.group +
        " • mode " +
        f.mode +
        ". Sudo membership alone does not change your current identity.",
    );
  if (listing && !canUse(f, S.user, users, 4))
    throw Error("You can pass through this directory but cannot list it.");
  return [resolved, f];
}
function showRecord(title, text) {
  modal(
    '<small>Shellwood records</small><h2 id="recordTitle"></h2><pre id="recordText" style="max-height:44vh;overflow:auto"></pre><button class="gold" id="recordBack">Close</button>',
  );
  $("recordTitle").textContent = title;
  $("recordText").textContent = text;
  $("recordBack").onclick = () => $("modal").close();
}
function approach(v) {
  stopJourney();
  if (S.host === "shellwood") {
    const door = [...places, ...extraDoors].find(([path]) => path === v);
    if (
      door &&
      Math.hypot(player.position.x - door[1], player.position.z - door[2]) < 1.1
    ) {
      knock(door);
      return;
    }
    try {
      doorAccess(v);
    } catch {
      if (door) {
        walking = false;
        navigateTo(door[1], door[2], false);
        knock(door);
        return;
      }
    }
  }
  visit(v);
}
function knockNearest() {
  if (!active || interior || $("modal").open) return false;
  const p = player.position,
    near = [...places, ...extraDoors]
      .map((d) => [d, Math.hypot(p.x - d[1], p.z - d[2])])
      .sort(
        (a, b) =>
          a[1] - b[1] || Number(b[0][0] === S.cwd) - Number(a[0][0] === S.cwd),
      );
  if (!near.length || near[0][1] > 3.25) return false;
  knock(near[0][0]);
  return true;
}
function knock([v, x, z, title]) {
  stopJourney();
  walking = false;
  keysDown = {};
  if ($("directions")) $("directions").hidden = true;
  let reason = "";
  try {
    doorAccess(v, true);
  } catch (e) {
    reason = e.message;
  }
  const note =
    (isGarden(v)
      ? "Follow the garden path outside to the flower beds and your sheds."
      : cityInfo.get(v)?.info) ||
    "Each room is a directory. Inspect the objects inside to explore its contents.";
  modal(
    '<small id="doorTitle"></small><h2 id="doorPath"></h2><p id="doorInfo"></p><button id="doorEnter" class="gold">Enter</button><button id="doorBack">Stay outside</button>',
  );
  $("doorTitle").textContent = title + " • " + S.user;
  $("doorPath").textContent = v;
  $("doorInfo").textContent = reason || note;
  const enter = $("doorEnter");
  enter.hidden = !!reason;
  if (v === "/proc") enter.textContent = "Read the billboard";
  if (isGarden(v)) enter.textContent = "Go outside";
  if (v === "/mnt" && canSail()) {
    const sail = document.createElement("button");
    sail.textContent = "⛵ Sail to the islands";
    sail.onclick = setSail;
    $("content").append(sail);
  }
  enter.onclick = () => {
    $("modal").close();
    openObject(v);
  };
  $("doorBack").onclick = () => $("modal").close();
  (reason ? $("doorBack") : enter).focus();
}
// Object interactions mirror shell operations without submitting graded answers.
// Never parse a filename as a command, even if it contains shell punctuation.
function roomArg(v) {
  const value = v.startsWith("-") ? "./" + v : v;
  return /^[a-zA-Z0-9_.\/-]+$/.test(value)
    ? value
    : "'" + value.replaceAll("'", "'\\''") + "'";
}
function roomTrace(commands, result = "") {
  const text = commands.map((command) => "$ " + command).join("\n");
  log(text + (result ? "\n" + result : ""));
  if (interior) {
    interior.trace = text.replaceAll("\n", "    ");
    const ribbon = $("roomTrace");
    if (ribbon) ribbon.textContent = interior.trace;
  }
}
function roomWalk() {
  if (!interior) return;
  keysDown = {};
  walking = true;
  document.activeElement?.blur();
}
// A cd commits once, in the shell. These waypoints affect only what the
// camera shows, never the working directory, OLDPWD, grading or saved state.
let journey = null;
const courtDoor = group(scene, -15.65, 0, -31.02);
box(courtDoor, jade, 0.65, 1.06, 0, 1.29, 2.11, 0.14);
box(courtDoor, gold, 1.09, 0.94, 0.095, 0.12, 0.36, 0.1);
function stopJourney() {
  if (!journey) return;
  journey = null;
  courtDoor.rotation.y = 0;
  body.position.set(0, 0, 0);
  body.scale.setScalar(1);
  document.body.classList.remove("onTrip");
  if (interior) {
    interior.goal = null;
    interior.pending = null;
  }
}
function routeCommand(dest, line) {
  stopJourney();
  if (S.host !== "shellwood" || (typeof fight !== "undefined" && fight)) return;
  // Gates, paths and gardens are open-air destinations.
  const doors = [...places, ...extraDoors].filter(
    ([v]) =>
      (v === dest || dest.startsWith(v + "/")) &&
      ((v.startsWith("/home/") && !v.slice(6).includes("/")) ||
        [
          "/var",
          "/root",
          "/lib",
          "/etc",
          "/usr",
          "/bin",
          "/sbin",
          "/media",
          "/srv",
          "/proc",
        ].includes(v)),
  );
  const door = doors.sort((a, b) => a[0].length - b[0].length)[0];
  if (!door || isGarden(dest) || dest.startsWith(home(S.name) + "/garden/")) {
    if (interior) leaveInterior();
    return;
  }
  const root = door[0];
  const inside =
    interior &&
    (interior.location === root || interior.location.startsWith(root + "/"));
  if (interior && !inside) leaveInterior();
  // Walk up to the common ancestor before opening the next child.
  let here = inside ? interior.location : root;
  const path = [here];
  while (here !== dest && !dest.startsWith(here + "/")) {
    here = parent(here);
    path.push(here);
  }
  if (here !== dest)
    for (const segment of dest.slice(here.length + 1).split("/")) {
      here += "/" + segment;
      path.push(here);
    }
  try {
    for (const v of path) doorAccess(v, true);
  } catch {
    return;
  } // A searchable path need not permit a directory listing.
  journey = { path, door, line, dest, elapsed: 0, host: S.host, ch: S.ch };
  document.body.classList.add("onTrip");
}
function showWaypoint() {
  const trip = journey;
  const location = trip.path[0],
    next = trip.path[1];
  const start = interior?.location === location ? interior.pos : null;
  interior = {
    location,
    page: 0,
    pos: start,
    host: S.host,
    ch: S.ch,
    trace: "$ " + trip.line,
  };
  walking = false;
  keysDown = {};
  document.body.classList.add("indoors");
  roomUI.hidden = false;
  petTag.hidden = true;
  knockButton.textContent = "Outside";
  if (!next) stopJourney();
  syncInterior();
}
function setWaypointGoal() {
  const r = interior,
    next = journey.path[1];
  if (!next) return;
  if (next === parent(r.location)) {
    r.goal = { x: 0, up: true, destination: next };
  } else {
    r.goal = r.targets.find((t) => t.destination === next);
    if (!r.goal) {
      stopJourney();
      syncInterior();
    }
  }
}
function nextWaypoint() {
  journey.path.shift();
  showWaypoint();
}
function outsideStep(dt, manual) {
  const step = travel(dt, manual);
  // Walk up the courthouse steps in local space, leaving the collision point outdoors.
  if (journey?.door[0] === "/var" && journey.elapsed > 0.23 && !$("modal").open)
    step.z = -3 * dt;
  return step;
}
function arriveAtBuilding(dt) {
  if (!journey || route.length || $("modal").open) return;
  const courthouse = journey.door[0] === "/var";
  journey.elapsed += dt;
  const u = Math.min(1, journey.elapsed / (courthouse ? 0.93 : 0.44));
  angle = Math.PI;
  if (courthouse) {
    courtDoor.rotation.y = -1.54 * Math.min(1, u * 2.5);
    const stride = Math.min(1, Math.max(0, (u - 0.25) / 0.75));
    body.position.z = -2.03 * stride;
    body.position.y = 0.32 * stride;
    body.scale.setScalar(1 - 0.58 * stride);
  }
  if (u >= 1) {
    courtDoor.rotation.y = 0;
    body.position.set(0, 0, 0);
    body.scale.setScalar(1);
    showWaypoint();
  }
}
function openObject(v) {
  stopJourney();
  const from = S.cwd,
    entry = !interior;
  const operand = entry
    ? v
    : v === parent(from)
      ? ".."
      : parent(v) === from
        ? base(v)
        : v;
  const ref = roomArg(operand);
  try {
    const [resolved, f] = doorAccess(v, true);
    if (f.text !== null) {
      const limited =
        typeof level === "function" &&
        level() < (unlocks.cat ?? 4) &&
        !resolved.startsWith("/proc/");
      const node = host().fs[v] || f;
      const describe = limited || !!f.archive;
      const type = node.link
        ? "symbolic link to " + node.link
        : f.archive
          ? f.z
            ? "gzip compressed archive"
            : "tar archive"
          : f.text
            ? "text"
            : "empty";
      const text = describe
        ? operand +
          ": " +
          type +
          (limited ? "\nReading text opens in Level 4." : "")
        : f.text;
      roomTrace([(describe ? "file " : "cat ") + ref], text);
      if (interior) {
        interior.record = { path: v, text: text || "(empty file)" };
        $("readFull").hidden = false;
        $("readFull").textContent = "Read " + base(v);
        roomWalk();
      } else showRecord(v, text || "(empty file)");
      return;
    }
    if (from !== v) {
      S.prev = from;
      S.cwd = v;
    }
    if (isGarden(v)) {
      if (interior) leaveInterior();
      refresh();
      roomTrace([from === v ? "pwd" : "cd " + ref], from === v ? v : "");
      return;
    }
    const names = Object.keys(host().fs)
      .filter((k) => k !== "/" && parent(k) === resolved)
      .map(base)
      .sort();
    interior = { page: 0, host: S.host, ch: S.ch, location: v };
    document.body.classList.add("indoors");
    roomUI.hidden = false;
    petTag.hidden = true;
    $("terminal").classList.remove("compact");
    knockButton.textContent = "Outside";
    roomWalk();
    refresh(true);
    if (from === v) roomTrace(["pwd"], v);
    roomTrace(
      from === v ? ["ls -A"] : ["cd " + ref, "ls -A"],
      names.join("  "),
    );
  } catch (e) {
    const cmd = host().fs[v]?.text === null ? "cd " : "cat ";
    roomTrace([cmd + ref], e.message);
    if (!interior) showRecord(v, e.message);
    else {
      interior.error = e.message;
      interior.errorUntil = last + 3200;
    }
  }
}
function leaveInterior() {
  stopJourney();
  if (interior) {
    player.add(body);
    body.position.set(0, 0, 0);
  }
  walking = false;
  keysDown = {};
  interior = null;
  roomUI.hidden = true;
  roomUI.replaceChildren();
  document.body.classList.remove("indoors", "roomQuest");
  knockButton.textContent = "Knock";
  displayPetStyle();
  if (!$("modal").open) $("cmd").focus();
}
function syncInterior() {
  if (isGarden(S.cwd)) {
    leaveInterior();
    return;
  }
  const locationPath = journey ? journey.path[0] : S.cwd;
  if (
    interior.host !== S.host ||
    interior.ch !== S.ch ||
    locationPath === "/" ||
    (typeof fight !== "undefined" && fight)
  ) {
    leaveInterior();
    return;
  }
  let dir;
  try {
    [dir] = doorAccess(locationPath, true);
  } catch {
    leaveInterior();
    return;
  }
  if (interior.location !== locationPath) {
    interior.location = locationPath;
    interior.page = 0;
    interior.pos = null;
    interior.trace = "";
  }
  const fs = host().fs;
  const items = Object.keys(fs)
    .filter((v) => v !== "/" && parent(v) === dir)
    .sort(
      (a, b) =>
        Number(fs[b].text === null) - Number(fs[a].text === null) ||
        a.localeCompare(b),
    );
  const pages = Math.max(1, Math.ceil(items.length / 3));
  if (journey?.path[1]) {
    const index = items.findIndex(
      (item) => base(item) === base(journey.path[1]),
    );
    if (index >= 0) interior.page = Math.floor(index / 3);
  }
  interior.page = Math.min(interior.page, pages - 1);
  const depth = locationPath.split("/").length - 1;
  roomUI.innerHTML = '<div id="roomTop"><strong></strong></div>';
  const top = $("roomTop");
  top.firstChild.textContent =
    (cityInfo.get(locationPath)?.title || "Inside") + "  ·  " + locationPath;
  top.firstChild.title = locationPath;
  function control(label, fn) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = fn;
    top.append(b);
    return b;
  }
  control("↑ cd ..", () => openObject(parent(locationPath)));
  if (pages > 1) {
    control("‹", () => {
      interior.page = (interior.page + pages - 1) % pages;
      syncInterior();
    }).setAttribute("aria-label", "Previous objects");
    top.append(" " + (interior.page + 1) + " / " + pages + " ");
    control("›", () => {
      interior.page = (interior.page + 1) % pages;
      syncInterior();
    }).setAttribute("aria-label", "Next objects");
  }
  if (dir === "/proc")
    control("Processes", () => {
      const h = host();
      showRecord(
        "Process snapshot",
        [
          "PID   COMMAND",
          "1     systemd",
          "101   bash",
          ...(h.running ? ["120   " + h.service + "d"] : []),
          ...(h.jobs || []).map(
            (j) => j.pid + "   sleep " + j.seconds + "  " + j.state,
          ),
        ].join("\n"),
      );
    });
  control("Outside", leaveInterior);
  control("Quest", () => document.body.classList.toggle("roomQuest"));
  furnishings.clear();
  const trim = [0x256e71, 0x526098, 0x815179][depth % 3];
  for (let i = -7; i <= 7; i++)
    box(furnishings, i % 2 ? 0xca8654 : 0xd59660, i, 0, 0, 0.985, 0.25, 8);
  box(furnishings, trim, 0, 2.58, -3.86, 15, 5.18, 0.22);
  for (const y of [0.38, 4.95])
    box(furnishings, wood, 0, y, -3.62, 15, 0.39, 0.33);
  for (const x of [-7.3, -2.29, 2.29, 7.3]) {
    box(furnishings, wood, x, 2.56, -3.48, 0.26, 5, 0.33);
    box(furnishings, gold, x, 3.26, -3.17, 0.44, 0.71, 0.37);
    box(furnishings, ink, x, 3.7, -3.16, 0.56, 0.16, 0.52);
  }
  box(furnishings, trim, 0, 0.146, 1.25, 10, 0.041, 3.25);
  for (const z of [-0.21, 2.71])
    box(furnishings, gold, 0, 0.18, z, 9.75, 0.03, 0.077);
  const avatar = group(furnishings);
  avatar.scale.setScalar(0.59);
  avatar.add(body);
  interior.avatar = avatar;
  interior.targets = [];
  interior.pending = null;
  interior.goal = null;
  interior.record = null;
  const slice = items.slice(3 * interior.page, 3 * interior.page + 3);
  if (!slice.length) top.firstChild.textContent += "  ·  Empty";
  if (!interior.pos)
    interior.pos = new T.Vector3(slice.length === 2 ? -2.275 : 0, 0.19, 2.15);
  avatar.position.copy(interior.pos);
  // The threshold at the front leads to the parent directory.
  box(furnishings, wood, 0, 0.19, 3.62, 3.05, 0.12, 0.7);
  for (const side of [-1, 1])
    box(
      furnishings,
      gold,
      side * 0.215,
      0.269,
      3.59,
      0.55,
      0.048,
      0.11,
    ).rotation.y = side * 0.56;
  const read = control("Read file", () => {
    const r = interior.record;
    if (r) showRecord(r.path, r.text);
  });
  read.id = "readFull";
  read.hidden = true;
  const hint = document.createElement("div");
  hint.id = "roomHint";
  hint.setAttribute("aria-live", "polite");
  top.append(hint);
  const trace = document.createElement("div");
  trace.id = "roomTrace";
  trace.textContent = interior.trace || "";
  roomUI.append(trace);
  slice.forEach((item, i) => {
    const x = 4.55 * (i - (slice.length - 1) / 2),
      obj = group(furnishings, x, 0.13, -2.13);
    const f = fs[item],
      directory = f.text === null;
    let kind, pose;
    if (isGarden(locationPath + "/" + base(item))) {
      kind = "Garden gate";
      box(obj, 0x9cdcec, 0, 1.64, 0, 2.93, 3.32, 0.14);
      box(obj, 0x77c955, 0, 0.81, 0.1, 2.93, 1.62, 0.14);
      const gate = group(obj, -1.36, 0, 0.32);
      for (let j = 0; j < 7; j++)
        box(gate, 0xe6b36f, 0.19 + 0.39 * j, 0.9, 0, 0.32, 1.76, 0.15);
      box(gate, wood, 1.36, 0.83, 0.1, 2.68, 0.16, 0.11).rotation.z = 0.43;
      ball(gate, gold, 2.52, 1.34, 0.15, 0.105);
      for (const sign of [-1, 1]) {
        box(obj, wood, sign * 1.47, 1.73, 0.26, 0.24, 3.46, 0.33);
        for (let j = 0; j < 7; j++)
          ball(
            obj,
            j % 3 === 1 ? 0xff99aa : 0x57a147,
            sign * 1.47,
            0.5 + j * 0.48,
            0.46,
            0.23,
            0.28,
            0.2,
          );
      }
      for (let j = 0; j < 9; j++)
        ball(
          obj,
          j % 3 === 1 ? 0xffbece : 0x34855c,
          -1.26 + j * 0.31,
          3.42,
          0.25,
          0.25,
          0.22,
          0.23,
        );
      pose = (u) => (gate.rotation.y = -1.42 * u);
    } else if (directory && depth === 1) {
      kind = "Door";
      box(obj, wood, 0, 1.72, 0, 2.75, 3.44, 0.5);
      box(obj, ivory, 0, 1.63, 0.26, 2.39, 3.26, 0.15);
      box(obj, ink, 0, 1.56, 0.36, 2.12, 3.12, 0.06);
      const hinge = group(obj, -1.03, 0, 0.46);
      box(hinge, 0x376277, 1.03, 1.55, 0, 2.05, 3.1, 0.13);
      for (const y of [0.78, 2.29])
        box(hinge, 0x457e85, 1.03, y, 0.08, 1.64, 1.23, 0.04);
      star(hinge, 1.03, 2.34, 0.13, 0.41);
      ball(hinge, gold, 1.73, 1.38, 0.16, 0.14);
      pose = (u) => (hinge.rotation.y = -1.33 * u);
    } else if (directory && depth === 2) {
      kind = "Cabinet";
      box(obj, wood, 0, 1.55, 0, 3.03, 3.1, 0.66);
      const panels = [];
      for (let j = 0; j < 3; j++) {
        box(obj, ivory, 0, 0.18 + j, 0.42, 3.03, 0.13, 0.75);
        for (let k = -3; k <= 3; k++) {
          const h = 0.51 + 0.113 * ((k + j + 3) % 3);
          box(
            obj,
            [copper, jade, 0x9f80c2, gold][(k + j + 3) % 4],
            k * 0.38,
            0.25 + j + h / 2,
            0.47,
            0.31,
            h,
            0.41,
          );
        }
      }
      for (const side of [-1, 1]) {
        const hinge = group(obj, side * 1.5, 0, 0.84);
        box(hinge, 0xad623c, -side * 0.74, 1.56, 0, 1.46, 3.06, 0.13);
        for (const y of [0.87, 2.27])
          box(hinge, 0xe6a466, -side * 0.74, y, 0.087, 1.17, 1.11, 0.064);
        ball(hinge, gold, -side * 1.25, 1.53, 0.17, 0.115);
        panels.push(hinge);
      }
      pose = (u) => {
        panels[0].rotation.y = -1.49 * u;
        panels[1].rotation.y = 1.49 * u;
      };
    } else if (directory || depth > 1) {
      kind = directory ? "Drawer" : "File drawer";
      box(obj, wood, 0, 1.22, 0, 3, 2.44, 1.26);
      const slide = group(obj, 0, 0, 0);
      for (let j = 0; j < 3; j++) {
        const face = j === 2 ? slide : obj;
        box(
          face,
          j === 2 ? 0xffbf70 : 0xcd8550,
          0,
          0.46 + j * 0.76,
          0.68,
          2.72,
          0.62,
          0.16,
        );
        ball(face, gold, 0, 0.46 + j * 0.76, 0.82, 0.18, 0.09, 0.12);
      }
      box(slide, wood, 0, 1.74, 0.08, 2.58, 0.095, 1.13);
      for (const side of [-1, 1])
        box(slide, wood, side * 1.24, 1.98, 0.08, 0.11, 0.49, 1.12);
      for (let j = 0; j < 4; j++)
        box(slide, j % 2 ? ivory : jade, 0, 2.04, 0.15 * j, 1.84, 0.55, 0.052);
      pose = (u) => (slide.position.z = 1.06 * u);
    } else {
      kind = f.link ? "Link" : "File";
      for (const s of [-1, 1])
        box(obj, wood, s * 0.96, 0.67, 0, 0.25, 1.37, 0.63);
      box(obj, wood, 0, 1.43, 0, 2.92, 0.24, 1.77);
      const page = group(obj, 0, 2.31, 0.13);
      page.rotation.x = -0.2;
      box(page, ivory, 0, 0, 0, 1.39, 1.68, 0.15);
      for (let k = 0; k < 4; k++)
        box(
          page,
          slate,
          0,
          0.48 - k * 0.24,
          0.09,
          k % 2 ? 0.84 : 1,
          0.072,
          0.028,
        );
      ball(page, copper, 0.36, -0.55, 0.111, 0.139);
      pose = (u) => (page.position.y = 2.31 + 0.55 * u);
    }
    const btn = document.createElement("button");
    btn.className = "object";
    btn.textContent = kind + " · " + base(item);
    btn.title = item;
    const destination = locationPath + "/" + base(item);
    const surface = document.createElement("button");
    surface.tabIndex = -1;
    surface.setAttribute("aria-hidden", "true");
    surface.style.cssText =
      "position:absolute;background:transparent;transform:translate(-50%,-100%);margin:0;cursor:pointer;padding:0";
    surface.title = item;
    const target = { x, btn, surface, destination, pose, kind, open: 0 };
    btn.onclick = surface.onclick = () => {
      if (!interior.pending) {
        roomWalk();
        interior.goal = target;
      }
    };
    roomUI.append(surface, btn);
    interior.targets.push(target);
  });
  installPad();
  if (journey) setWaypointGoal();
}
const indoorKeys = [
  "w",
  "a",
  "s",
  "d",
  "arrowleft",
  "arrowright",
  "arrowdown",
  "arrowup",
];
function installPad() {
  const pad = document.createElement("div");
  pad.id = "roomPad";
  for (const [key, label] of [
    ["w", "↑"],
    ["a", "←"],
    ["s", "↓"],
    ["d", "→"],
    ["enter", "Open"],
  ]) {
    const b = document.createElement("button");
    b.textContent = label;
    b.setAttribute(
      "aria-label",
      {
        w: "Walk forward",
        a: "Walk left",
        s: "Walk back",
        d: "Walk right",
        enter: "Open nearby object",
      }[key],
    );
    if (key === "enter")
      b.onclick = () => {
        roomWalk();
        interactInside();
      };
    else {
      b.onpointerdown = (e) => {
        e.preventDefault();
        roomWalk();
        b.setPointerCapture(e.pointerId);
        keysDown[key] = true;
        interior.goal = null;
      };
      b.onlostpointercapture =
        b.onpointerup =
        b.onpointercancel =
          () => delete keysDown[key];
    }
    pad.append(b);
  }
  roomUI.append(pad);
}
function nearbyObject() {
  const p = interior.pos;
  if (p.z > 2.87 && Math.abs(p.x) < 1.62) return { up: true };
  return interior.targets.find(
    (o) => Math.abs(p.x - o.x) < 1.85 && p.z <= 1.52,
  );
}
function interactInside() {
  if (!interior || interior.pending || $("modal").open) return;
  const obj = nearbyObject();
  if (obj?.up) {
    openObject(parent(S.cwd));
    return;
  }
  if (!obj) {
    interior.error = "Move closer to a label or click it to walk there.";
    interior.errorUntil = last + 2200;
    return;
  }
  try {
    doorAccess(obj.destination, true);
  } catch {
    openObject(obj.destination);
    return;
  }
  keysDown = {};
  interior.goal = null;
  interior.errorUntil = 0;
  angle = Math.PI;
  interior.pending = obj;
}
$("cmd").addEventListener("focus", () => {
  if (journey) return;
  if (interior) {
    walking = false;
    keysDown = {};
    interior.goal = null;
    interior.pending = null;
    interior.trace = "";
    if ($("roomTrace")) $("roomTrace").textContent = "";
  }
});
window.addEventListener("keydown", (e) => {
  if (
    !interior ||
    $("modal").open ||
    e.target?.closest?.("input,textarea,select") ||
    document.activeElement === $("cmd")
  )
    return;
  if (journey) {
    if (e.key === "Escape") leaveInterior();
    return;
  }
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (key === "enter" && e.target?.closest?.("button")) return;
  if (!indoorKeys.includes(key) && !["enter", "t", "escape"].includes(key))
    return;
  e.preventDefault();
  if (key === "escape") {
    if (!e.repeat) leaveInterior();
    return;
  }
  if (key === "t") {
    if (!interior.pending) $("cmd").focus();
    return;
  }
  if (key === "enter") {
    if (!e.repeat) interactInside();
    return;
  }
  if (interior.pending) return;
  document.activeElement?.blur();
  walking = true;
  keysDown[key] = true;
  interior.goal = null;
  interior.errorUntil = 0;
});
function moveInside(dt, t) {
  const r = interior,
    p = r.pos,
    old = p.clone();
  const held = (a, b) => Number(!!(keysDown[a] || keysDown[b]));
  let dx = held("d", "arrowright") - held("a", "arrowleft");
  let dz = held("s", "arrowdown") - held("w", "arrowup");
  if (r.goal) {
    dx = r.goal.x - p.x;
    dz = (r.goal.up ? 3.38 : 0.52) - p.z;
  }
  if (!r.pending && (walking || journey)) {
    const distance = Math.hypot(dx, dz);
    const step = distance
      ? Math.min(r.goal ? distance : Infinity, dt * 4.85) / distance
      : 0;
    p.x = Math.max(-6.54, Math.min(6.54, p.x + step * dx));
    // Keep a clear aisle in front of the opening doors and extended drawers.
    p.z = Math.max(0.23, Math.min(3.44, p.z + step * dz));
    if (r.goal && distance <= dt * 4.85 + 0.001) {
      const reached = r.goal;
      r.goal = null;
      if (journey) {
        if (reached.up) {
          nextWaypoint();
          return;
        }
        angle = Math.PI;
        r.pending = reached;
      } else interactInside();
    }
  }
  r.avatar.position.copy(p);
  animateWizard(
    p
      .clone()
      .sub(old)
      .multiplyScalar(1 / 0.59),
    dt,
    t,
  );
  const near = nearbyObject();
  for (const obj of r.targets) {
    const opening = r.pending === obj;
    obj.open = Math.max(
      0,
      Math.min(1, obj.open + dt * (opening ? 2.35 : -3.8)),
    );
    obj.pose(obj.open * obj.open * (3 - 2 * obj.open));
    obj.btn.classList.toggle("near", near === obj);
  }
  const hint = journey
    ? "Walking through " + r.location + " to " + journey.dest + "…"
    : !walking
      ? "Esc to walk  ·  " +
        ($("goal").textContent || "Enter to run your command")
      : r.errorUntil > last
        ? r.error
        : r.pending
          ? "Opening " + base(r.pending.destination) + "…"
          : r.goal
            ? "Walking to " + base(r.goal.destination)
            : near?.up
              ? "Enter · cd .."
              : near
                ? "Enter · Open " + base(near.destination)
                : "WASD or arrows to walk  ·  Enter to open  ·  T to type";
  const el = $("roomHint");
  if (el.textContent !== hint) el.textContent = hint;
  if (r.pending?.open === 1) {
    const dest = r.pending.destination;
    r.pending = null;
    if (journey) nextWaypoint();
    else openObject(dest);
  }
}
function renderInterior(t, dt) {
  if (!$("modal").open) moveInside(dt, t);
  if (!interior) return;
  const aspect = innerWidth / innerHeight;
  const width = Math.max(16, aspect * 13.7),
    height = width / aspect;
  roomCam.left = -width / 2;
  roomCam.right = width / 2;
  roomCam.top = height * 0.46;
  roomCam.bottom = -height * 0.54;
  roomCam.updateProjectionMatrix();
  roomCam.updateMatrixWorld();
  for (const { x, btn, surface } of interior.targets) {
    const v = new T.Vector3(x, 0.16, -0.86).project(roomCam);
    surface.style.width = (100 * 3.46) / width + "%";
    surface.style.height = (100 * 4) / height + "%";
    surface.style.left = (1 + v.x) * 50 + "%";
    surface.style.top = (1 - v.y) * 50 + "%";
    const label = new T.Vector3(x, 3.92, -2.1).project(roomCam);
    btn.style.left = (1 + label.x) * 50 + "%";
    btn.style.top = (1 - label.y) * 50 + "%";
  }
  renderer.render(roomScene, roomCam);
}
const citizens = group(scene),
  people = [],
  stories = [
    [
      "roots",
      "In 1991 Linus Torvalds announced his kernel project. A kernel manages things like memory and lets programs talk to hardware.",
    ],
    [
      "freedom",
      "Open source licenses let people study, change and share software. If you share your changes, remember to check the license terms!",
    ],
    [
      "route",
      "A path that starts with a slash works from anywhere. For a relative path, start where you’re standing.",
    ],
    [
      "collab",
      "Found a bug? You can help an open source project by describing the steps that made it happen. Clear reports help everyone!",
    ],
    [
      "gnu",
      "The GNU project began before Linux. Many Linux systems use GNU tools, like the commands that list and copy files.",
    ],
    [
      "trail",
      "In the terminal, the up arrow brings back your previous command. You can edit it before pressing Enter.",
    ],
  ];
const storyIndex = new Map();
function neighborStory(name) {
  const index =
    storyIndex.get(name) ??
    Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % stories.length;
  const [clip, line] = stories[index];
  storyIndex.set(name, (index + 1) % stories.length);
  modal(
    '<small>Village conversation</small><h2 id="neighborName"></h2><p id="neighborLine"></p><button id="hearMore">Another story</button><button id="hearAgain">Replay voice</button><button class="gold" id="endChat">Back to town</button>',
  );
  $("neighborName").textContent = name;
  $("neighborLine").textContent = line;
  $("hearMore").onclick = () => neighborStory(name);
  $("hearAgain").onclick = () => villageSound.speak(clip);
  $("endChat").onclick = () => $("modal").close();
  villageSound.speak(clip);
}
function meetWorker(name, service) {
  const h = host(),
    light = service === "lantern",
    clip = service ? service + "-worker" : "crew";
  modal(
    '<small>Town workers • Non-login account</small><h2 id="workerTitle"></h2><p id="workerIntro"></p><pre id="serviceState"></pre><button id="workerReplay">Replay voice</button><button id="crewStory">Linux tip</button><button id="endShift" class="gold">Back to town</button>',
  );
  $("workerTitle").textContent = name;
  $("workerIntro").textContent = light
    ? "I tend the street lamps. My service account lets the lantern daemon do its work without giving anyone an interactive shell."
    : service
      ? "I tend the beacon in Pine village. Check the service status to see if the beacon is running."
      : "My account is for background work. A non-login shell keeps people from opening a normal terminal session as me.";
  $("serviceState").textContent = service
    ? [
        service +
          " • " +
          (h.running ? "active" : "inactive") +
          " • " +
          (h.enabled ? "enabled" : "disabled at startup"),
        "systemctl status " + service,
        "journalctl -u " + service,
        ...h.events.slice(-3),
      ].join("\n")
    : "No village service assigned. Creating an account does not start a job.";
  $("workerReplay").onclick = () => villageSound.speak(clip);
  $("crewStory").onclick = () => neighborStory(name);
  $("endShift").onclick = () => $("modal").close();
  villageSound.speak(clip);
}
function placeNeighbors() {
  const h = host(),
    remote = S.host === "pine";
  const lineup = remote
    ? []
    : [
        ["Iris", 11.48, 4.2, 0xd74c62],
        ["Pip the archivist", -16.84, -28.65, 0x198993],
        ["Mayor Root", -1.86, -15.84, 0x6d458b],
        ["Rowan", 15.8, 18.2, 0xd87431],
        ["Council keeper", -12.24, -10, 0x3969bd],
        ["Guild keeper", 15.86, -9.9, 0xaa488e],
        ["Gatekeeper", 2.38, -1.16, 0x258272],
        ["Ada", -12.94, -43, 0xa6566c],
        ["Basil", -5, -42.2, 0x388455],
        ["Marina", 20.23, -28.4, 0x3369a3],
      ];
  for (const [v, x, z] of extraDoors) {
    const user = base(v);
    if (
      /^\/home\/[^/]+$/.test(v) &&
      h.users[user] &&
      !h.nologin?.includes(user)
    )
      lineup.push([user, x + 0.82, z, 0x428698]);
  }
  if (!remote)
    for (const [user, x] of [
      ["nova", 7.48],
      ["elm", -7.48],
    ])
      if (h.users[user] && !h.nologin?.includes(user))
        lineup.push([user, x, 12.35, 0x7781c2]);
  const crew = h.nologin || [];
  const duty = h.service + "d";
  if (remote || crew.includes(duty) || h.running || h.enabled) {
    lineup.push([
      duty,
      remote ? 12.5 : -3.86,
      remote ? -9.9 : 3.99,
      0x277da2,
      true,
      h.service,
    ]);
  }
  crew
    .filter((n) => n !== duty)
    .forEach((user, i) =>
      lineup.push([
        user,
        4 + (i % 7) * 2.55,
        -36.57 - Math.floor(i / 7) * 2,
        0x42767c,
        true,
        null,
      ]),
    );
  const key = JSON.stringify([lineup, h.running]);
  if (citizens.userData.key !== key) {
    citizens.userData.key = key;
    citizens.clear();
    people.length = 0;
    lineup.forEach(([name, x, z, color, worker, service], i) => {
      const actor = group(citizens, x, 0, z);
      if (worker) {
        for (const s of [-1, 1]) {
          ball(actor, ink, s * 0.21, 0.185, 0, 0.204, 0.19, 0.28);
          ball(actor, 0xe8ab72, s * 0.59, 0.69, 0.16, 0.145);
          box(actor, gold, s * 0.256, 0.85, 0.359, 0.097, 0.87, 0.08);
        }
        cyl(actor, color, 0, 0.84, 0, 0.53, 1.08, 0.41);
        ball(actor, 0xe9ad73, 0, 1.68, 0, 0.594, 0.585, 0.56);
        for (const s of [-1, 1])
          ball(actor, ink, s * 0.211, 1.66, 0.512, 0.055, 0.09, 0.06);
        ball(actor, gold, 0, 2.04, 0, 0.66, 0.48, 0.647);
        cyl(actor, gold, 0, 2, 0, 0.72, 0.109);
        const lit = service && h.running;
        box(actor, ink, 0.65, 0.85, 0.36, 0.38, 0.52, 0.33);
        ball(
          actor,
          lit ? 0xffdb4c : 0x89889a,
          0.65,
          0.85,
          0.49,
          0.169,
          0.21,
          0.1,
        );
        if (lit) ball(actor, 0xfff4bd, 0.65, 0.88, 0.58, 0.084);
      } else {
        wizard(actor, [
          [0xf4c59b, 0xa36446, 0xd99668][i % 3],
          [0xf7ce81, 0x59343a, 0x413755][i % 3],
          color,
        ]);
        actor.scale.setScalar(0.68);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.title = "Talk to " + name;
      button.setAttribute("aria-label", button.title);
      button.textContent = worker
        ? name + (service ? (h.running ? " • on" : " • off") : "")
        : "•••";
      button.style.cssText =
        "position:absolute;pointer-events:auto;transform:translate(-50%,-100%);background:" +
        (worker ? "#ffdc83" : "#fffae9") +
        ";color:#342748;border:2px solid #493958;border-radius:14px 14px 14px 3px;box-shadow:0 2px #33204742;padding:2px 9px;font-size:13px;white-space:nowrap";
      button.onclick = () => {
        if (worker) meetWorker(name, service);
        else if (i < 7) talk(name);
        else neighborStory(name);
      };
      people.push({
        actor,
        button,
        worker,
        service,
        name,
        point: new T.Vector3(x, worker ? 2.75 : 3.19, z),
      });
    });
  }
  for (const { button } of people) $("pins").prepend(button);
}
function projectNeighbors() {
  const visible = active && !(typeof fight !== "undefined" && fight);
  citizens.visible = visible;
  people.forEach(({ actor, button, point, service }, i) => {
    const a = point.clone().project(cam);
    button.hidden = !visible || Math.abs(a.x) > 1 || Math.abs(a.y) > 1;
    if (button.hidden) return;
    actor.rotation.y = 0.17 * Math.sin(last * 0.0016 + i);
    if (service && host().running)
      actor.position.y = 0.083 * Math.abs(Math.sin(last * 0.004));
    button.style.left = (1 + a.x) * 50 + "%";
    button.style.top = (1 - a.y) * 50 + "%";
  });
}

function begin() {
  for (const state of [S, checkpoint, chapterStart])
    if (state)
      for (const h of [state.shellwood, state.pine]) {
        installDistrict(h.fs);
        mergeWarehouses(h.fs);
      }
  active = true;
  guise = S.name;
  petStyles = S.petStyles || {};
  adopt([1, 2, 3].includes(S.buddy) ? S.buddy : 0);
  look = S.look;
  dress();
  angle = 0;
  $("startSound").hidden = true;
  $("start").hidden = $("turn").hidden = true;
  $("hud").hidden = false;
  refresh(true);
  log("✦ Welcome to Shellwood. Type help for your spellbook.");
  $("cmd").focus();
}
$("start").onsubmit = (e) => {
  e.preventDefault();
  let name = $("username").value.trim();
  if (
    !/^[a-z][a-z0-9_-]{0,13}$/.test(name) ||
    ["root", "sudo", "iris", "rowan", "nova", "elm", "constructor"].includes(
      name,
    )
  ) {
    $("error").textContent =
      "Choose an unused lowercase name starting with a letter.";
    return;
  }
  S = {
    name,
    user: name,
    look,
    buddy: companion?.kind || 0,
    petStyles,
    cwd: home(name),
    host: "shellwood",
    shellwood: newHost(name),
    pine: newHost(name, true),
    ch: 0,
    step: 1,
    stack: [],
  };
  chapterStart = checkpoint = clone(S);
  begin();
  villageSound.speak("welcome");
};
dress();
pet.visible = false;
try {
  let data = JSON.parse(localStorage.getItem(key));
  if (data) {
    [S, checkpoint, chapterStart] = data;
    begin();
  }
} catch {}
function resize() {
  portrait = innerWidth / innerHeight < 0.8;
  renderer.setSize(innerWidth, innerHeight);
}
window.onresize = resize;
resize();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let t = now / 1000,
    ratio = innerWidth / innerHeight;
  if (typeof voyage !== "undefined" && voyage) return voyage.render(t, dt);
  if (interior) {
    renderInterior(t, dt);
    return;
  }
  animateWizard(outsideStep(dt, walking), dt, t);
  arriveAtBuilding(dt);
  if (interior) {
    renderInterior(t, dt);
    return;
  }
  if (pet.visible) followPet(t, dt);
  aura.position.copy(player.position);
  aura.rotation.y = t * 0.56;
  if (boss.visible) boss.position.copy(companionOffset(3.3, 0));
  boss.position.y = 0.3 + Math.sin(t * 2) * 0.19;
  boss.rotation.y = -0.6;
  sparks.forEach((o, i) => {
    o.scale.setScalar(0.65 + 0.48 * Math.sin(t * 2 + i));
    o.rotation.y = t;
  });
  view = active
    ? portrait
      ? 24
      : Math.max(14, Math.min(20, 29 / ratio))
    : portrait
      ? 13
      : Math.max(6.5, 6.7 / ratio);
  let width = view * ratio;
  cam.left = -width / 2;
  cam.right = width / 2;
  cam.top = view / 2;
  cam.bottom = -view / 2;
  cam.updateProjectionMatrix();
  let pos = player.position.clone();
  pos.x += portrait ? 0 : width * (active ? 0.115 : -0.19);
  pos.y += active ? 1.1 : 2.15;
  pos.z += portrait ? (active ? 0 : 7.1) : active ? 2.1 : 0;
  if (active && player.position.z < -25 && !portrait)
    pos.z -= Math.min(2.55, (-25 - player.position.z) * 0.9);
  focus.lerp(pos, now < 200 || focus.length() === 0 ? 1 : Math.min(1, dt * 8));
  cam.position
    .copy(focus)
    .add(
      new T.Vector3(
        0,
        active ? 31 + Math.min(13, Math.max(0, -pos.z - 17)) : 20,
        41,
      ),
    );
  cam.lookAt(focus);
  cam.updateMatrixWorld();
  for (let [el, v] of markers) {
    let a = v.clone().project(cam);
    el.style.left = (a.x + 1) * 50 + "%";
    el.style.top = (1 - a.y) * 50 + "%";
  }
  harborTime(t);
  animateFish(t);
  animateBuddy(t, dt);
  if (!petTag.hidden) {
    tagPoint.copy(buddy.position).project(cam);
    petTag.style.left = (1 + tagPoint.x) * 50 + "%";
    petTag.style.top = (1 - tagPoint.y) * 50 + "%";
  }
  wildlife(t);
  projectNeighbors();
  renderer.render(scene, cam);
}
requestAnimationFrame(frame);
function talk(person) {
  const [x, z] = [player.position.x, player.position.z];
  let villagers = [
    [
      -13,
      4,
      "Tux",
      S.ch < 2
        ? "Hey! Can you hear me in here? I’m still inside my egg! Finish your navigation lessons, and I’ll follow you all over the village!"
        : "Forgot a spell? Tap the up arrow ↑ to bring it back! And if you’re in a pickle, hit Retry task to go back to your last checkpoint.",
    ],
    [
      12,
      4,
      "Iris",
      "We each have a cottage under /home. Try ls -l /home and look at the last three permission bits. You can see my name, but only invited visitors can enter.",
    ],
    [
      -16.7,
      -28.6,
      "Pip the archivist",
      "Hidden files start with a dot. I use ls -a to find them. Watch for . and .. in the listing.",
    ],
    [
      0,
      -16,
      "Mayor Root",
      "The village square / belongs to everyone. My castle /root is my private home. Even after you earn your seal, use only the power you need.",
    ],
    [
      14,
      18,
      "Rowan",
      "If a directory is empty, rmdir can remove it. I always look inside with ls -a first.",
    ],
    [
      -14,
      -10,
      "Council keeper",
      "A group is a list of residents. A directory needs the execute bit for you to pass through its gate.",
    ],
    [
      14,
      -10,
      "Guild keeper",
      "A shared directory lets the group work together. Check the permissions of each file too.",
    ],
    [
      0,
      -2,
      "Gatekeeper",
      "You can use a path starting with / from anywhere. For a relative path, first check where you stand with pwd.",
    ],
  ];
  let [, , who, tale] = villagers.sort(
    (a, b) => Math.hypot(x - a[0], z - a[1]) - Math.hypot(x - b[0], z - b[1]),
  )[0];
  if (S.host === "pine") {
    who = "Pine watchkeeper";
    tale =
      "Welcome, traveler. Check the host in your prompt before restarting a service. Our beacon guides visitors home.";
  }
  if (S.ch === 8) {
    who = "Linus";
    tale =
      "Two villages depend on your spells. Each task breaks one of my fourteen wards. Check your identity and your host before you act.";
  }
  if (person) {
    const match = villagers.find((v) => v[2] === person);
    if (match) {
      who = match[2];
      tale = match[3];
    }
  }
  const clip = {
    Tux: S.ch < 2 ? "tux-egg" : "tux-tip",
    Iris: "iris",
    "Pip the archivist": "pip",
    "Mayor Root": "root",
    Rowan: "rowan",
    "Council keeper": "council",
    "Guild keeper": "guild",
    Gatekeeper: "gate",
    "Pine watchkeeper": "pine",
    Linus: "linus",
  }[who];
  villageSound.speak(clip);
  modal(
    "<small>Village voices</small><h2>" +
      who +
      "</h2><p>" +
      tale +
      '</p><button id="again">Replay voice</button><button class="gold" onclick="$(\'modal\').close()">Back to the village</button>',
  );
  $("again").onclick = () => villageSound.speak(clip);
  const chat = document.createElement("button");
  chat.textContent = "More tips & history";
  chat.onclick = () => neighborStory(who);
  $("content").append(chat);
  const post = document.createElement("button");
  post.textContent = "Talk to the pigeons";
  post.onclick = () => chatPigeon(0);
  $("content").append(post);
}
