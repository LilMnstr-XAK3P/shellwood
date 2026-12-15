// A separate scene borrows the player's rig, never the lesson's filesystem.
let voyage = null,
  archipelago;
function canSail() {
  return (
    active && S.host === "shellwood" && !(typeof fight !== "undefined" && fight)
  );
}
function setSail() {
  if (voyage || !canSail()) return;
  if ($("modal").open) $("modal").close();
  if (interior) leaveInterior();
  stopJourney();
  walking = true;
  keysDown = {};
  archipelago ??= buildOcean();
  voyage = archipelago;
  voyage.start();
}
function buildOcean() {
  const sea = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
  const coast = group(sea),
    blue = 0x219bb7,
    foam = 0xd4fff1,
    mint = 0x50d3c6,
    red = 0xe54d42;
  sea.background = new T.Color(blue);
  sea.add(new T.HemisphereLight(0xfffbed, 0xe9bdda, 2));
  const light = new T.DirectionalLight(0xffedcc, 2.1);
  light.position.set(-12, 22, 9);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -23,
    right: 23,
    bottom: -22,
    top: 22,
    near: 0.1,
    far: 65,
  });
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.025;
  sea.add(light);
  box(coast, blue, 0, -0.2, 0, 180, 0.4, 180);
  const islands = [
    { x: -8, z: 6, name: "Shellwood", color: 0x80bb58 },
    {
      x: -8,
      z: -6,
      name: "/dev/sdb",
      deviceHint: "A USB drive can appear as /dev/sdb.",
      color: 0x87cc59,
      tip: "Lost at sea? pwd prints the full path of your current directory.",
    },
    {
      x: 8,
      z: -6,
      name: "/dev/mmcblk0",
      deviceHint: "An SD card in a built-in reader can appear as /dev/mmcblk0.",
      color: 0xffbc90,
      tip: "ls -A shows hidden names, including .shell, but skips . and ..",
    },
    {
      x: 8,
      z: 6,
      name: "/dev/vdb",
      deviceHint: "A virtual disk can appear as /dev/vdb.",
      color: 0x57bb70,
      tip: "Use cd - to switch back to your previous directory. Run it again to return.",
    },
  ];
  let seed = 71;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 400; i++) {
    const x = random() * 44 - 22,
      z = random() * 32 - 16;
    ball(
      coast,
      [0x56c7d5, 0x60cedc, 0x148ead, 0x2993bc][i % 4],
      x,
      0.004,
      z,
      0.17 + random() * 0.67,
      0.013,
      0.035 + random() * 0.045,
      0,
    );
  }
  function palm(p, x, z, h) {
    const trunk = group(p, x, 0.5, z);
    trunk.rotation.z = x * 0.12;
    for (let i = 0; i < 6; i++)
      cyl(
        trunk,
        i % 2 ? wood : 0xb86a37,
        0,
        (h * (i + 0.5)) / 6,
        0,
        0.145,
        h / 6,
        0.115,
      );
    for (let i = 0; i < 9; i++) {
      const leaf = group(trunk, 0, h, 0);
      leaf.rotation.y = i * 2.4;
      ball(
        leaf,
        [0x14855a, 0x43b856, 0x9bdd49][i % 3],
        0.65,
        0,
        0,
        0.88,
        0.12,
        0.31,
        0,
      ).rotation.z = 0.45 - i * 0.105;
    }
    for (let i = -1; i <= 1; i++)
      ball(trunk, 0x954629, 0.24 * i, h - 0.18, 0.18, 0.19);
  }
  islands.forEach((a, i) => {
    const p = group(coast, a.x, 0, a.z);
    for (const [r, y, c] of [
      [4.55, 0.023, 0x2fbebd],
      [3.92, 0.05, mint],
      [3.45, 0.085, foam],
      [3.28, 0.19, 0xffce79],
      [3.07, 0.34, 0xffe5a2],
      [2.38, 0.43, a.color],
    ])
      cyl(p, c, 0, y, 0, r, 0.13, r - 0.09, 28);
    for (let n = 0; n < 22; n++) {
      const u = random() * pi * 2,
        r = 2.56 + random() * 0.41;
      ball(
        p,
        [cream, 0xff9479, 0xfffdec][n % 3],
        r * Math.cos(u),
        0.423,
        r * Math.sin(u),
        0.085,
        0.055,
        0.115,
        0,
      );
    }
    if (i === 0) {
      for (let j = 0; j < 9; j++)
        box(
          p,
          j % 2 ? wood : 0xc87947,
          1.8 + j * 0.31,
          0.49,
          0,
          0.29,
          0.15,
          1.35,
        );
      for (const z of [-0.67, 0.67])
        for (const x of [2, 4]) cyl(p, wood, x, 0.46, z, 0.104, 1.24);
      box(p, cream, -0.45, 1.17, -0.5, 2.45, 1.47, 1.95);
      for (const s of [-1, 1])
        box(p, red, -0.45 + s * 0.74, 2.21, -0.5, 1.86, 0.23, 2.44).rotation.z =
          -s * 0.54;
      box(p, wood, -0.45, 1, 0.5, 0.64, 1.14, 0.1);
      for (const s of [-1, 1])
        box(p, 0x457995, -0.45 + s * 0.86, 1.36, 0.5, 0.44, 0.51, 0.1);
    } else {
      if (i === 3)
        for (const side of [-1, 1]) {
          for (let j = 0; j < 7; j++) {
            const leaf = ball(
              p,
              j % 2 ? 0x5fbe48 : 0x228958,
              side * 1.63,
              0.67,
              0.46,
              0.13,
              0.59,
              0.14,
              0,
            );
            leaf.rotation.z = (j - 3) * 0.42;
            leaf.rotation.x = Math.cos(j * 3) * 0.36;
          }
        }
      if (i === 2)
        for (const side of [-1, 1]) {
          for (let j = -2; j <= 2; j++) {
            const coral = cyl(
              p,
              j % 2 ? 0xff684c : 0xff9778,
              side * 1.65 + j * 0.15,
              0.86,
              0.39,
              0.083,
              0.85 - j * j * 0.06,
            );
            coral.rotation.z = -j * 0.26;
          }
        }
      palm(p, 1.61, -1.32, 1.98);
      if (i === 1) {
        for (let j = 0; j < 4; j++)
          cyl(
            p,
            j % 2 ? ivory : red,
            -1.29,
            0.85 + j * 0.64,
            -1.23,
            0.73 - 0.069 * j,
            0.65,
            0.66 - 0.069 * j,
          );
        cyl(p, ink, -1.29, 3.14, -1.23, 0.72, 0.13);
        cyl(p, gold, -1.29, 3.58, -1.23, 0.46, 0.77);
        cyl(p, red, -1.29, 4.23, -1.23, 0.74, 0.6, 0);
      } else palm(p, -1.55, -1.26, 2.54);
      for (let k = 0; k < 12; k++) {
        const x = (k % 2 ? 1 : -1) * (1.4 + random() * 0.62),
          z = -1.5 + random() * 1.28;
        ball(p, i === 2 ? 0xff726f : 0x2e9653, x, 0.7, z, 0.33, 0.43, 0.36, 0);
        ball(p, i === 2 ? 0xffe07a : 0xff92a2, x, 0.99, z, 0.19, 0.19, 0.19, 0);
      }
      const chest = group(p, 0, 0.5, -0.68);
      box(chest, wood, 0, 0.32, 0, 1.21, 0.65, 0.76);
      ball(chest, 0xc67531, 0, 0.65, 0, 0.63, 0.34, 0.4);
      for (const s of [-1, 1])
        box(chest, gold, 0.43 * s, 0.47, 0, 0.114, 0.92, 0.79);
      box(chest, gold, 0, 0.47, 0.42, 0.29, 0.31, 0.1);
      a.prize = group(sea, a.x, 1.96, a.z - 0.68);
      star(a.prize, 0, 0, 0, 0.43);
    }
  });
  batch(coast);
  const boat = group(sea);
  for (const [y, w, h, d, c] of [
    [0.21, 0.85, 0.43, 1.7, wood],
    [0.42, 0.88, 0.29, 1.74, red],
    [0.57, 0.91, 0.19, 1.79, cream],
    [0.66, 0.74, 0.12, 1.57, 0xb87543],
  ])
    ball(boat, c, 0, y, 0, w, h, d);
  for (let i = -3; i <= 3; i++)
    box(boat, 0xd98e4c, 0, 0.77, i * 0.32, 1.32 - i * i * 0.055, 0.076, 0.299);
  cyl(boat, wood, 0, 2, -0.76, 0.065, 3);
  for (let n = 0; n < 11; n++) {
    const w = (11 - n) * 0.152;
    box(
      boat,
      n % 4 === 0 ? red : ivory,
      w * 0.5 - 0.21,
      1.39 + n * 0.169,
      -0.72 + 0.21 * Math.sin(n * 0.29),
      w,
      0.175,
      0.09,
    );
  }
  box(boat, gold, -0.37, 3.43, -0.76, 0.79, 0.33, 0.085);
  const wake = Array.from({ length: 16 }, () =>
    ball(sea, foam, 0, 0.1, 0, 0.16, 0.045, 0.13),
  );
  const ui = document.createElement("section");
  ui.id = "voyage";
  ui.tabIndex = -1;
  ui.hidden = true;
  ui.innerHTML =
    '<div id="seaTop"><b id="seaTitle"></b><button id="seaExit">Return to town</button></div><div id="seaBottom"><span id="seaHint"></span><button id="seaAction" class="gold"></button></div>';
  document.body.append(ui);
  for (const a of islands) {
    const label = document.createElement("button");
    label.className = "seaLabel";
    label.textContent = a.name;
    ui.append(label);
    label.onclick = () => {
      if (!land) {
        ui.focus();
        if (near === a) interact();
        else aim(a.x, a.z);
      }
    };
    a.label = label;
  }
  const pos = new T.Vector3(),
    velocity = new T.Vector3(),
    target = new T.Vector3(),
    focusSea = new T.Vector3();
  let land, near, goal, held, originalAngle, zoom, ashore, boatSpot, tip, found;
  function start() {
    originalAngle = angle;
    held = new Set();
    goal = null;
    land = null;
    tip = false;
    near = islands[0];
    pos.set(-3.25, 0, 6);
    velocity.set(0, 0, 0);
    boat.rotation.y = pi / 2;
    zoom = 0;
    found = new Set();
    for (const a of islands) if (a.prize) a.prize.visible = true;
    wake.forEach((w) => (w.visible = false));
    sea.add(body);
    body.scale.setScalar(0.64);
    document.body.classList.add("sailing");
    ui.hidden = false;
    ui.focus();
  }
  function finish() {
    player.add(body);
    body.scale.setScalar(1);
    body.position.set(0, 0, 0);
    angle = originalAngle;
    voyage = null;
    ui.hidden = true;
    document.body.classList.remove("sailing");
    walking = false;
    keysDown = {};
    $("cmd").focus();
  }
  function aim(x, z) {
    goal = target.set(x, 0, z);
    tip = false;
  }
  function point(a) {
    return new T.Vector3(a.x, 0, a.z);
  }
  function interact() {
    const reading = tip;
    ui.focus();
    goal = null;
    velocity.set(0, 0, 0);
    tip = false;
    if (!land) {
      if (!near) return;
      if (near === islands[0]) return finish();
      land = near;
      // Moor along the open beach, clear of the palms and beacon.
      boatSpot = point(land).setZ(land.z + 4.36);
      boat.position.copy(boatSpot);
      boat.rotation.y = pi / 2;
      ashore = point(land).setZ(land.z + 2.55);
      pos.copy(ashore);
      angle = pi;
    } else if (
      !reading &&
      pos.distanceTo(point(land).setZ(land.z - 0.68)) < 1.45
    ) {
      found.add(land);
      land.prize.visible = false;
      tip = true;
    } else if (pos.distanceTo(ashore) < 1.12) {
      land = null;
      pos.copy(boatSpot);
    } else aim(ashore.x, ashore.z);
  }
  $("seaExit").onclick = finish;
  $("seaAction").onclick = interact;
  const directions = {
    arrowleft: [-1, 0],
    arrowright: [1, 0],
    arrowup: [0, -1],
    arrowdown: [0, 1],
    a: [-1, 0],
    d: [1, 0],
    w: [0, -1],
    s: [0, 1],
  };
  for (const type of ["keydown", "keyup"])
    window.addEventListener(
      type,
      (e) => {
        if (!voyage || e.ctrlKey || e.metaKey || e.altKey) return;
        const key = e.key.toLowerCase();
        e.stopImmediatePropagation();
        if (key === "tab") return;
        if (key === "enter" && e.target.closest?.("button")) return;
        e.preventDefault();
        if (type === "keyup") {
          held.delete(key);
          return;
        }
        if (directions[key]) {
          ui.focus();
          held.add(key);
          goal = null;
          tip = false;
        }
        if (!e.repeat && key === "enter") interact();
        if (!e.repeat && key === "escape") finish();
      },
      true,
    );
  window.addEventListener("blur", () => held.clear());
  ui.onpointerdown = (e) => {
    if (e.target.closest("button")) return;
    ui.focus();
    const ray = new T.Raycaster(),
      hit = new T.Vector3();
    ray.setFromCamera(
      new T.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      ),
      camera,
    );
    ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), land ? -0.5 : 0),
      hit,
    );
    aim(hit.x, hit.z);
  };
  function render(t, dt) {
    const before = pos.clone(),
      dir = new T.Vector3();
    if (goal) {
      dir.copy(goal).sub(pos);
      // Guide tap-to-sail around headlands. Manual steering stays in the player's hands.
      if (!land)
        for (const a of islands) {
          const toShore = point(a).sub(pos);
          if (
            goal.distanceTo(point(a)) < 4.33 ||
            toShore.length() > 5.7 ||
            dir.dot(toShore) <= 0
          )
            continue;
          const tangent = new T.Vector3(-toShore.z, 0, toShore.x).normalize();
          if (tangent.dot(dir) < 0) tangent.negate();
          if (dir.clone().normalize().dot(tangent) * toShore.length() < 4.5)
            dir.copy(tangent).multiplyScalar(6);
        }
    } else
      for (const key of held) {
        const [x, z] = directions[key];
        dir.x += x;
        dir.z += z;
      }
    const speed = land ? 3.6 : 6.5;
    if (goal && dir.length() < 0.09) {
      goal = null;
      dir.setScalar(0);
      velocity.setScalar(0);
    }
    dir.setLength(goal ? Math.min(speed, dir.length() * 6) : speed);
    velocity.lerp(dir, 1 - Math.exp(-dt * (land ? 25 : 11)));
    pos.addScaledVector(velocity, dt);
    if (land) {
      const center = point(land);
      pos.sub(center).clampLength(0, 2.76).add(center);
      // Keep the wizard out of the chest, trees and lighthouse.
      for (const [x, z, r] of [
        [0, -0.68, 0.79],
        [-1.4, -1.23, 0.96],
        [1.61, -1.32, 0.64],
      ]) {
        const obstacle = center.clone().add(new T.Vector3(x, 0, z));
        if (pos.distanceTo(obstacle) < r)
          pos.sub(obstacle).setLength(r).add(obstacle);
      }
      pos.sub(center).clampLength(0, 2.76).add(center);
    } else {
      pos.x = T.MathUtils.clamp(pos.x, -13, 13);
      pos.z = T.MathUtils.clamp(pos.z, -11, 11);
      near = null;
      for (const a of islands) {
        const center = point(a),
          distance = center.distanceTo(pos);
        if (distance < 4.33) pos.sub(center).setLength(4.33).add(center);
        if (distance < 5.18) {
          near = a;
          if (goal && goal.distanceTo(center) < 4.33) {
            goal = null;
            velocity.setScalar(0);
          }
        }
      }
      if (dir.lengthSq()) {
        const yaw = Math.atan2(dir.x, dir.z) - boat.rotation.y;
        boat.rotation.y +=
          Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - Math.exp(-dt * 10));
      }
      angle = boat.rotation.y;
      boat.position.copy(pos);
    }
    const delta = pos.clone().sub(before);
    boat.position.y = 0.08 + 0.065 * Math.sin(t * 3);
    boat.rotation.z = 0.047 * Math.sin(2 * t);
    boat.rotation.x = 0.035 * Math.cos(t * 3);
    wake.forEach((w, i) => {
      if (!land && delta.length() > 0.002 && t >= (w.userData.until || 0)) {
        w.position.copy(pos).addScaledVector(delta.normalize(), -1.28);
        w.position.x += (i % 2 ? 1 : -1) * Math.cos(angle) * 0.53;
        w.position.z -= (i % 2 ? 1 : -1) * Math.sin(angle) * 0.53;
        w.position.y = 0.09;
        w.userData.until = t + 0.38 + i * 0.041;
      }
      w.visible = t < w.userData.until;
      if (w.visible) w.scale.setScalar(0.155 * (w.userData.until - t));
    });
    if (land) body.position.copy(pos).setY(0.48);
    else
      body.position
        .copy(boat.position)
        .setY(0.8 + boat.position.y)
        .addScaledVector(
          new T.Vector3(Math.sin(angle), 0, Math.cos(angle)),
          0.45,
        );
    animateWizard(land ? delta : new T.Vector3(), dt, t);
    zoom += ((land ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 7));
    focusSea.copy(point(land || near || islands[0])).multiplyScalar(zoom);
    focusSea.y = 0.7;
    const aspect = innerWidth / innerHeight,
      screen = Math.max(
        0.32,
        1 - (($("bottomBar").offsetHeight || 35) + 125) / innerHeight,
      );
    const height = T.MathUtils.lerp(
      Math.max(29 / aspect, 18 / screen),
      Math.max(11 / aspect, 9 / screen),
      zoom,
    );
    camera.top = height / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.position.copy(focusSea).add(new T.Vector3(0, 44, 32));
    camera.lookAt(focusSea);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const a of islands) {
      if (a.prize) {
        a.prize.rotation.y = t * 2;
        a.prize.position.y = 1.95 + 0.13 * Math.sin(t * 3);
      }
      a.label.hidden = !!land || zoom > 0.12;
      if (a.label.hidden) continue;
      const pt = point(a)
        .setZ(a.z + 3.35)
        .project(camera);
      a.label.style.left = (pt.x + 1) * 50 + "%";
      a.label.style.top = (1 - pt.y) * 50 + "%";
      const name = (found.has(a) ? "✓ " : "") + a.name;
      if (a.label.textContent !== name) a.label.textContent = name;
    }
    const treasure =
      land && pos.distanceTo(point(land).setZ(land.z - 0.68)) < 1.45;
    const boarding = land && pos.distanceTo(ashore) < 1.12;
    const put = (id, value) => {
      if ($(id).textContent !== value) $(id).textContent = value;
    };
    put(
      "seaTitle",
      (land?.name || "Shellwood Sea") + "  ·  " + found.size + "/3 ★",
    );
    put(
      "seaHint",
      tip
        ? (found.size === 3 ? "All three charts found! " : "") + land.tip
        : land
          ? land.deviceHint + " Walk to the chest or back to your boat."
          : "Tap an island or steer with arrows / WASD. Enter to dock.",
    );
    $("seaAction").hidden = !land && !near;
    put(
      "seaAction",
      land
        ? treasure && !tip
          ? "Read chart"
          : boarding
            ? "Board boat"
            : "Walk to boat"
        : near === islands[0]
          ? "Dock in town"
          : "Land on " + near?.name,
    );
    renderer.render(sea, camera);
  }
  return { start, render };
}
