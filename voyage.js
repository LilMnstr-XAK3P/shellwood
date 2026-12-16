// A separate scene borrows the player's rig, never the lesson's filesystem.
let voyage = null,
  archipelago;
function canSail() {
  return (
    active && S.host === "shellwood" && !(typeof fight !== "undefined" && fight)
  );
}
// A fresh snapshot for each attempt. The damaged home and challenge disks
// exist only in memory, isolated from the lesson and normal sailing saves.
function stormActive(attempt) {
  return (
    !!attempt &&
    typeof fight !== "undefined" &&
    fight === attempt &&
    lesson()?.[1] === "@storm"
  );
}
async function startRecovery(exam = null) {
  if (voyage || (exam ? !stormActive(exam) : !canSail())) return;
  const root = home(S.name),
    rows = [];
  for (const [p, f] of Object.entries(host().fs)) {
    if (!p.startsWith(root + "/")) continue;
    const row = [p.slice(root.length + 1), f.text, f.mode, f.link ?? null];
    if (f.archive || f.z || f.id)
      row.push({ archive: f.archive, z: f.z, gzText: f.gzText, id: f.id });
    rows.push(row);
  }
  if (!rows.some((row) => row[1] !== null && !row[3]))
    rows.push([".rescue-note", "The village is safe.\n", "600", null]);
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  const original = { text: "[archive]\n", archive: clone(rows), z: true };
  const broken = clone(original);
  const changed = broken.archive.find((row) => row[1] !== null && !row[3]);
  changed[1] += "\uFFFD";
  let digest;
  try {
    digest = await fileDigest(original);
  } catch (error) {
    modal(
      "<h2>Recovery challenge</h2><p>Open Shellwood over HTTPS to enable SHA-256 verification.</p>",
    );
    return;
  }
  if (voyage || (exam ? !stormActive(exam) : !canSail())) return;
  const copies = Math.random() < 0.5 ? [original, broken] : [broken, original];
  const drill = {
    exam,
    digest,
    original,
    checked: new Map(),
    restored: false,
    won: false,
    files: {
      [root]: { text: null, mode: "750", owner: S.name, group: S.name },
    },
    volumes: Object.fromEntries(
      ["/dev/sdb", "/dev/mmcblk0"].map((name, i) => [
        name,
        { "/home.tar.gz": copies[i] },
      ]),
    ),
  };
  setSail(drill);
}
function recoveryButton() {
  const b = document.createElement("button");
  b.textContent = S.rescueWon ? "★ Replay Storm Recovery" : "⚡ Storm Recovery";
  b.onclick = () => startRecovery();
  return b;
}

function setSail(session) {
  if (voyage || (!canSail() && !stormActive(session?.exam))) return;
  if ($("modal").open) $("modal").close();
  if (interior) leaveInterior();
  stopJourney();
  walking = true;
  keysDown = {};
  archipelago ??= buildOcean();
  voyage = archipelago;
  voyage.start(session?.volumes ? session : null);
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
    a.model = group(sea);
    const p = group(a.model, a.x, 0, a.z);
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
    batch(a.model);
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
      if (!land && discovered) {
        helm();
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
  // The ship has its own mount table and working directory.
  const consoleBox = document.createElement("form");
  consoleBox.id = "deck";
  consoleBox.innerHTML =
    '<div><b>Ship terminal</b><button type="button" id="helm">Steer</button></div><pre id="deckLog" role="log" aria-live="polite"></pre><div><code id="deckPrompt"></code><input id="deckCmd" aria-label="Ship command" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Type a command"><button class="gold">Run</button></div>';
  ui.append(consoleBox);
  const field = $("deckCmd"),
    output = $("deckLog");
  const terminalButton = document.createElement("button");
  terminalButton.textContent = "Terminal";
  $("seaTop").insertBefore(terminalButton, $("seaExit"));
  let discovered,
    mounted,
    mountAt,
    cwd,
    previous,
    folders,
    history,
    historyIndex;
  let disks = islands.slice(1);
  let rescue = null;
  const rescueCard = document.createElement("section");
  rescueCard.id = "rescueCard";
  rescueCard.hidden = true;
  rescueCard.innerHTML =
    '<div><b>⚡ Storm Recovery</b><button type="button">Hint</button></div><div id="rescueDisks"></div><div id="rescueGoal" aria-live="polite"></div>';
  consoleBox.prepend(rescueCard);
  rescueCard.querySelector("button").onclick = () => {
    print(rescueHint());
    field.focus();
  };
  const choice = document.createElement("div");
  choice.id = "stormChoice";
  rescueCard.append(choice);
  const clock = document.createElement("b");
  clock.id = "stormTime";
  clock.hidden = true;
  $("seaTop").prepend(clock);
  function examClock() {
    if (!rescue?.exam) return;
    const t = $("timer").textContent;
    if (clock.textContent !== t) clock.textContent = t;
    clock.style.color =
      !rescue.exam.practice && parseInt(t) <= 60 ? "#ffad90" : "#ffdf71";
  }
  function showChoice(r) {
    choice.hidden = !(r.exam && r.checked.size === 2 && !r.identified);
    if (choice.hidden) return;
    $("rescueGoal").textContent = "Which disk holds the corrupted backup?";
    choice.replaceChildren();
    for (const a of disks) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = a.name;
      b.onclick = () => {
        if (rescue !== r || r.identified) return;
        if (r.checked.get(a.name)) {
          print(
            "That copy matches the trusted checksum. Choose the disk that failed.",
          );
          return;
        }
        r.identified = a.name;
        print(
          "Corruption identified on " +
            a.name +
            ". Restore the verified archive into ~.",
        );
        updateRescue();
        field.focus();
      };
      choice.append(b);
    }
  }

  const manifest = "/trusted/home.sha256";
  function rescueHint() {
    if (rescue.exam && !rescue.exam.practice) {
      if (!discovered) return "Discover the disks, then steer to an island.";
      if (rescue.restored) return "Unmount the disk to finish the relay.";
      if (!mounted) return "Sail to a backup and mount it under /mnt.";
      if (!rescue.checked.has(mounted.name))
        return "Check home.tar.gz against " + manifest + ".";
      if (rescue.checked.size < 2)
        return "Unmount this disk and check the other island.";
      return rescue.identified
        ? "Restore the verified archive into ~ and unmount."
        : "Identify the corrupted disk in the terminal.";
    }
    if (rescue.won)
      return "Inspect your restored files with ls -a ~, then return to town.";
    if (!discovered)
      return "Run lsblk. Choose Steer and tap an island. When you reach it, press T to open the terminal.";
    if (rescue.restored)
      return "Leave the disk with cd ~ then run umount " + mountAt + ".";
    if (!mounted) {
      if (
        rescue.checked.size === 2 &&
        rescue.files[home(S.name) + "/home.tar.gz"]
      )
        return (
          "Check your local copy with cd ~ then sha256sum -c " +
          manifest +
          ". If OK, run tar -xzf ~/home.tar.gz -C ~"
        );
      if (
        near?.tip &&
        rescue.checked.has(near.name) &&
        rescue.checked.size === 1
      )
        return "Select Steer and visit the unchecked island.";
      return near?.tip
        ? "Run mount " + near.name + " /mnt"
        : "Choose Steer, then tap an island. Press T near it to mount the disk.";
    }
    if (!rescue.checked.has(mounted.name))
      return (
        "Run cd " +
        mountAt +
        " then sha256sum -c " +
        manifest +
        ". The checksum uses a relative filename."
      );
    if (rescue.checked.size === 2 && rescue.checked.get(mounted.name))
      return (
        "Restore the verified backup with tar -xzf " +
        mountAt +
        "/home.tar.gz -C ~"
      );
    return (
      (rescue.checked.get(mounted.name)
        ? "Keep a copy with cp " +
          mountAt +
          "/home.tar.gz ~/ or return to this island later. "
        : "Leave the damaged copy behind. ") +
      "Run cd ~ then umount " +
      mountAt +
      ". Sail to the other island."
    );
  }
  function updateRescue() {
    clock.hidden = !rescue?.exam;
    $("seaTitle").hidden = !!rescue?.exam;
    if (rescue?.exam) examClock();
    rescueCard.hidden = !rescue;
    ui.classList.toggle("rescuing", !!rescue);
    if (!rescue) return;
    const r = rescue;
    $("rescueDisks").textContent = discovered
      ? disks.map((a) => a.name + "  " + rescueMark(a)).join("   •   ")
      : "Two disks   •   One damaged archive";
    $("rescueGoal").textContent = r.won
      ? "★ Home restored! You earned a Recovery Star."
      : r.restored
        ? "Home restored. Unmount to finish."
        : !discovered
          ? "Discover the backups with lsblk."
          : r.checked.size < 2
            ? "Check both copies with sha256sum."
            : "Extract the verified archive into ~ with tar.";
    showChoice(r);
    if (r.exam) {
      $("seaExit").textContent = "Back to relay";
      return;
    }
    $("seaExit").textContent = r.won ? "Return to town" : "Quit challenge";
  }
  function rescueMark(a) {
    if (!rescue.checked.has(a.name)) return "Unchecked";
    return rescue.checked.get(a.name) ? "✓ OK" : "✕ FAILED";
  }
  function winRescue() {
    if (!rescue.restored || mounted || rescue.won) return "";
    rescue.won = true;
    if (rescue.exam) return "";
    if (!(typeof repeatState !== "undefined" && repeatState)) {
      for (const state of [S, checkpoint, chapterStart, undoState])
        if (state) state.rescueWon = true;
      save();
    }
    villageSound.chime(true);
    return (
      "\n★ Storm Recovery complete! Restored " +
      rescue.original.archive.length +
      " entries from the verified backup. Try ls -a ~. Your regular village is unchanged."
    );
  }
  async function restoreRescue(a, flags, nodes) {
    if (rescue.checked.size < 2)
      fail(
        "Check the two island archives with sha256sum before extracting either one.",
      );
    if (rescue.exam && !rescue.identified)
      fail("Identify the corrupted disk before restoring.");
    const session = rescue;
    const candidate = nodes.get(absolute(a[0]));
    if (!candidate?.archive) fail("Choose a verified home.tar.gz archive.");
    if ((await fileDigest(candidate)) !== rescue.digest)
      fail(
        "FAILED. The checksum differs. Your practice home is safe. Select the copy marked OK.",
      );
    if (rescue !== session) fail("Attempt ended.");
    const dir = a[1] === "-C" ? absolute(a[2]) : cwd;
    if (dir !== home(S.name) || a.length > (a[1] === "-C" ? 3 : 1))
      fail(
        "Restore the full home directory. Use -C ~ and omit individual filenames.",
      );
    // Read from a private snapshot so an older home.tar.gz member can
    // replace the local copy without overwriting the extraction source.
    nodes.set("/trusted/verified.tar.gz", candidate);
    const result = archiveCommand(
      "tar",
      ["/trusted/verified.tar.gz", ...a.slice(1)],
      flags,
      {
        nodes,
        resolve: absolute,
        user: S.name,
        writable: inHome,
        commit(writes) {
          for (const [name, text, mode, link] of rescue.original.archive) {
            const file = writes.get(dir + "/" + name);
            if (
              !file ||
              file.text !== text ||
              file.mode !== mode ||
              (file.link ?? null) !== link
            )
              fail(
                "Incomplete restore. Extract the entire verified archive without -k.",
              );
          }
          commitFiles(writes);
        },
      },
    );
    rescue.restored = true;
    return result + winRescue();
  }

  function print(text) {
    output.textContent = (output.textContent + text + "\n").slice(-6000);
    output.scrollTop = output.scrollHeight;
  }
  function helm() {
    consoleBox.hidden = true;
    ui.focus();
  }
  function terminal(msg) {
    held.clear();
    goal = null;
    velocity.setScalar(0);
    consoleBox.hidden = false;
    if (msg) print(msg);
    field.focus();
    output.scrollTop = output.scrollHeight;
  }
  terminalButton.onclick = () => (consoleBox.hidden ? terminal() : helm());
  $("helm").onclick = helm;
  // Only the student's own home is shared with the village. A disk keeps
  // paths relative to its root so backups survive a different mount point.
  let readOnly, homeChanged;
  const within = (p, root) => p === root || p.startsWith(root + "/");
  const onDisk = (p) => mounted && within(p, mountAt);
  const inHome = (p) => within(p, home(S.name));
  const diskPath = (p) => p.slice(mountAt.length);
  function deckNodes() {
    const nodes = new Map();
    const directory = { text: null };
    for (const p of folders)
      if (!onDisk(p) || p === mountAt) nodes.set(p, directory);
    nodes.set("/home", directory);
    for (const [p, f] of Object.entries(rescue ? rescue.files : host().fs))
      if (inHome(p)) nodes.set(p, f);
    if (rescue) {
      nodes.set("/trusted", directory);
      nodes.set(manifest, {
        text: rescue.digest + "  home.tar.gz\n",
        protected: true,
      });
    }
    if (mounted) {
      for (const [suffix, f] of Object.entries(
        rescue
          ? rescue.volumes[mounted.name]
          : S.islandFiles?.[mounted.name] || {},
      ))
        nodes.set(mountAt + suffix, f);
      nodes.set(mountAt + "/chart.txt", { text: mounted.tip, protected: true });
      nodes.set(mountAt + "/device.txt", {
        text: mounted.deviceHint,
        protected: true,
      });
    }
    return nodes;
  }
  function requireAccess(nodes, p, bit) {
    const f = nodes.get(p);
    if (!f) throw Error(p + ": No such file or directory.");
    if (!inHome(p)) return;
    for (let dir = parent(p); inHome(dir); dir = parent(dir)) {
      const node = nodes.get(dir);
      if (!node || node.text !== null || !canUse(node, S.name, host().users, 1))
        throw Error(dir + ": Permission denied.");
    }
    if (f.link !== undefined)
      throw Error(p + ": Use the original file instead of a symbolic link.");
    if ([1, 2, 4].some((b) => bit & b && !canUse(f, S.name, host().users, b)))
      throw Error(p + ": Permission denied.");
  }
  function commitFiles(writes) {
    if (rescue) {
      if (!rescue.won) rescue.restored = false;
      for (const p of writes.keys())
        if (!inHome(p)) fail("Practice disks are read-only.");
      for (const [p, f] of writes) {
        if (f === null) delete rescue.files[p];
        else
          rescue.files[p] = { owner: S.name, group: S.name, mode: "644", ...f };
      }
      return;
    }
    // Stage a complete copy before touching the original, including archive data.
    if (typeof repeatState !== "undefined" && repeatState)
      throw Error(
        "Repeat mode discards changes. Return to your current task before saving files.",
      );
    const fs = clone(host().fs),
      disks = clone(S.islandFiles || {});
    let changed = false;
    for (const [p, f] of writes) {
      if (onDisk(p)) {
        if (f === null) delete disks[mounted.name][diskPath(p)];
        else (disks[mounted.name] ??= {})[diskPath(p)] = f;
      } else {
        changed = true;
        if (f === null) {
          delete fs[p];
          continue;
        }
        if (fs[p] && f.mode === undefined) {
          const old = fs[p];
          delete old.archive;
          delete old.z;
          delete old.gzText;
          Object.assign(old, f);
        } else
          fs[p] = {
            owner: S.name,
            group: S.name,
            mode: f.text === null ? "755" : "644",
            ...f,
          };
      }
    }
    const next = { ...S, shellwood: { ...host(), fs }, islandFiles: disks };
    const states = [
      next,
      ...[checkpoint, chapterStart].map((state) => ({
        ...state,
        islandFiles: disks,
      })),
    ];
    if (typeof course !== "undefined" && course.fits && !course.fits(states))
      throw Error(
        "This copy exceeds the LMS save limit. Try a smaller file. Nothing was changed.",
      );
    if (typeof course === "undefined") {
      try {
        localStorage.setItem(key, JSON.stringify(states));
      } catch {
        throw Error(
          "Browser storage is unavailable or full. Nothing was copied.",
        );
      }
    }
    // Keep island backups across lesson retries. Restored home files follow
    // the same checkpoint rules as any other village edit.
    if (changed) {
      undoState = clone(S);
      homeChanged = true;
      host().fs = fs;
    }
    for (const state of [S, checkpoint, chapterStart, undoState])
      if (state) state.islandFiles = disks;
    if (typeof course !== "undefined") save();
  }
  function copyFiles(words, nodes) {
    if (!mounted)
      return "Mount an island first. Try mount /dev/sdb /mnt near its shore.";
    const args = [],
      flags = new Set();
    let options = true;
    for (const word of words) {
      if (options && word === "--") {
        options = false;
        continue;
      }
      if (options && word.startsWith("-")) {
        if (!/^-[rRnvf]+$/.test(word))
          return "Use -r for folders, -n to skip existing files, or -v to show copies.";
        for (const flag of word.slice(1)) flags.add(flag);
      } else args.push(word);
    }
    if (args.length < 2)
      return (
        "Usage: cp SOURCE DESTINATION. Try cp " + mountAt + "/chart.txt ~/"
      );
    const dest = args.pop(),
      targetPath = absolute(dest),
      toDir = nodes.get(targetPath)?.text === null;
    if (!inHome(targetPath) && !onDisk(targetPath))
      return (
        "Destination must be in your home (~) or the mounted island at " +
        mountAt +
        "."
      );
    const sources = [];
    for (const arg of args) {
      const p = absolute(arg);
      if (base(p).includes("*")) {
        const match = new RegExp(
          "^" +
            base(p)
              .split("*")
              .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
              .join(".*") +
            "$",
        );
        const hits = [...nodes.keys()].filter(
          (k) =>
            parent(k) === parent(p) &&
            !base(k).startsWith(".") &&
            match.test(base(k)),
        );
        if (!hits.length) return "No files match " + arg;
        sources.push(...hits);
      } else sources.push(p);
    }
    if (!toDir && (dest.endsWith("/") || sources.length > 1))
      return "Destination must be an existing directory.";
    const writes = new Map(),
      lines = [];
    for (const src of sources) {
      if (!inHome(src) && !onDisk(src))
        return "Choose a source in ~ or " + mountAt + ".";
      const to = toDir ? targetPath + "/" + base(src) : targetPath;
      if (!((inHome(src) && onDisk(to)) || (onDisk(src) && inHome(to))))
        return "Copy between your home (~) and " + mountAt + ".";
      if (onDisk(to) && readOnly)
        return "Read-only mount. Unmount and mount again without -r.";
      const folder = nodes.get(src)?.text === null;
      if (folder && !flags.has("r") && !flags.has("R"))
        return "Use cp -r to copy a directory.";
      const paths = [src];
      if (folder)
        paths.push(
          ...[...nodes.keys()].filter((k) => k.startsWith(src + "/")).sort(),
        );
      for (const path of paths) {
        const destPath = to + path.slice(src.length),
          input = nodes.get(path),
          existing = nodes.get(destPath);
        requireAccess(nodes, path, input?.text === null ? 5 : 4);
        if (existing?.text === null && input.text === null) continue;
        if (existing && flags.has("n")) {
          lines.push("Skipped " + destPath);
          continue;
        }
        if (existing?.protected)
          return destPath + " is a lesson file. Choose a different name.";
        if (existing && (existing.text === null || input.text === null))
          return "File and directory conflict at " + destPath;
        if (writes.has(destPath))
          return (
            "Two files would use " + destPath + ". Choose different names."
          );
        const dir = parent(destPath);
        if (writes.has(dir) && writes.get(dir).text !== null)
          return dir + " is a file.";
        if (!writes.has(dir)) {
          if (nodes.get(dir)?.text !== null)
            return "Missing directory " + dir + ".";
          requireAccess(nodes, dir, existing ? 1 : 3);
        }
        if (existing) requireAccess(nodes, destPath, 2);
        const copy = { text: input.text };
        if (input.gzText !== undefined) {
          copy.gzText = input.gzText;
          copy.z = true;
        }
        if (input.archive) {
          copy.archive = clone(input.archive);
          copy.z = input.z;
        }
        writes.set(destPath, copy);
        if (flags.has("v") || !folder) lines.push(path + " → " + destPath);
      }
    }
    if (writes.size) commitFiles(writes);
    return lines.join("\n") || "Copied " + writes.size + " entries.";
  }

  function resetDeck() {
    readOnly = false;
    homeChanged = false;
    discovered = false;
    mounted = null;
    mountAt = null;
    cwd = "/";
    previous = null;
    folders = new Set(["/", "/mnt", "/dev"]);
    history = [];
    historyIndex = 0;
    output.textContent = "";
    field.value = "";
    $("deckPrompt").textContent = "/ $";
    for (const disk of islands.slice(1)) {
      disk.model.visible = false;
      disk.prize.visible = false;
      disk.label.hidden = true;
    }
    terminal(
      rescue?.exam
        ? "Mist’s final task • Inspect both home.tar.gz archives using sha256sum. The trusted copy of the checksum is /trusted/home.sha256. Flag the corrupted disk, restore your practice home and unmount. Leaving the challenge resets this task but the relay clock continues."
        : rescue
          ? "A storm swept away your practice home. One of two island backups is damaged. Check both against /trusted/home.sha256 and restore the good one. Your real files are safe. Type hint for the next step."
          : "Run lsblk to discover disks. Use ls ~ to see your home files. Type help for backup and restore examples.",
    );
  }
  function absolute(value) {
    if (value === "~" || value.startsWith("~/"))
      value = home(S.name) + value.slice(1);

    const parts = [];
    for (const part of (value.startsWith("/")
      ? value
      : cwd + "/" + value
    ).split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    return "/" + parts.join("/");
  }
  function leaveWarning() {
    terminal(
      "Still mounted. " +
        (insideMount() ? "Run cd / first, then " : "Run ") +
        "umount " +
        mountAt +
        " before leaving.",
    );
  }
  function insideMount() {
    return mounted && (cwd === mountAt || cwd.startsWith(mountAt + "/"));
  }
  function collect() {
    found.add(mounted);
    mounted.prize.visible = false;
    return mounted.tip;
  }
  function shipCommand(line) {
    const words =
      line
        .match(/>>|>|(?:[^\s>"']+|"[^"]*"|'[^']*')+/g)
        ?.map((x) => x.replace(/["']/g, "")) || [];
    if (words[0] === "sudo") words.shift();
    const cmd = words.shift(),
      args = words.filter((x) => !x.startsWith("-"));
    const [src, dest] = args;
    if (rescue && ["hint", "help", "backup"].includes(cmd)) return rescueHint();
    if (cmd === "backup" || (cmd === "help" && src === "backup")) {
      const disk = mountAt || "/mnt";
      return [
        "Back up and verify • after mounting",
        "cd ~",
        "tar -czf home.tar.gz -C ~ .",
        "sha256sum home.tar.gz > home.sha256",
        "cp home.tar.gz " + disk + "/",
        "cd " + disk,
        "sha256sum -c ~/home.sha256",
        "Keep the original checksum at home. Only copy back after OK.",
        "cp home.tar.gz ~/",
        "cd ~",
        "umount " + disk,
        typeof level === "function" && level() < 3
          ? "In the village at Level 3 run"
          : "In the village run",
        "cd ~",
        "sha256sum -c home.sha256",
        "Only restore after OK. FAILED means stop and check the source.",
        "mkdir ~/recovery",
        "tar -xzf ~/home.tar.gz -C ~/recovery",
        "ls -a ~/recovery",
        "Extracting into ~ replaces matching files.",
        "For separate steps use tar -cf home.tar -C ~ . then gzip home.tar before hashing.",
      ].join("\n");
    }
    if (cmd === "help")
      return "lsblk → Steer → tap an island → mount /dev/sdb /mnt (example) → Land.\nTry ls /mnt and cat /mnt/chart.txt. Leave with cd / then umount /mnt.\nBack up: cp ~/welcome.txt /mnt/\nRestore: cp /mnt/welcome.txt ~/restored.txt\nBring home: cp /mnt/chart.txt ~/\nUse ls ~ to see your files. cp replaces an existing file. Use cp -n to skip it or cp -r for folders. Type help backup to practice tar, gzip and sha256sum -c.";
    if (cmd === "clear") {
      output.textContent = "";
      return "";
    }
    if (cmd === "lsblk") {
      if (words.some((x) => !/^-[pfla]+$/.test(x)))
        return "Try lsblk or lsblk -p for full device paths.";
      discovered = true;
      for (const a of disks) {
        a.model.visible = true;
        a.prize.visible = !found.has(a);
      }
      return (
        "NAME           SIZE  TYPE  MOUNTPOINT\n" +
        disks
          .map(
            (a, i) =>
              (words.some((w) => w.includes("p"))
                ? a.name
                : a.name.slice(5)
              ).padEnd(15) +
              ["16G", "32G", " 1G"][i] +
              "   disk  " +
              (mounted === a ? mountAt : ""),
          )
          .join("\n") +
        "\nChoose Steer to explore. Open Terminal with T."
      );
    }
    if (!discovered) return "First run lsblk to discover the devices.";
    if (cmd === "pwd") return cwd;
    if (cmd === "df")
      return (
        "Filesystem    Mounted on\n" +
        (mounted ? mounted.name.padEnd(14) + mountAt : "No island mounted.")
      );
    if (cmd === "mkdir") {
      if (
        args.length !== 1 ||
        (!/^\/mnt\/[\w.-]+$/.test(absolute(src)) &&
          !(
            onDisk(absolute(src)) &&
            deckNodes().get(parent(absolute(src)))?.text === null
          ))
      )
        return "Try mkdir /mnt/usb to prepare a mount point.";
      const p = absolute(src);
      if (onDisk(p)) {
        if (readOnly) return "Read-only mount.";
        if (deckNodes().has(p)) return p + ": Already exists.";
        commitFiles(new Map([[p, { text: null }]]));
        return "Ready: " + p;
      }
      folders.add(absolute(src));
      return "Ready: " + absolute(src);
    }
    if (cmd === "mount") {
      if (!words.length)
        return mounted
          ? mounted.name +
              " on " +
              mountAt +
              (readOnly ? " type ext4 (ro)" : " type ext4 (rw)")
          : "No island mounted.";
      const params = words.slice();
      const ro =
        params[0] === "-r" || (params[0] === "-o" && params[1] === "ro");
      if (params[0] === "-o" && ["ro", "rw"].includes(params[1]))
        params.splice(0, 2);
      if (params[0] === "-r") params.shift();
      if (params.length !== 2)
        return "Usage: mount /dev/sdb /mnt (replace sdb with your device)";
      const disk = disks.find((a) => a.name === absolute(params[0])),
        path = absolute(params[1]);
      if (!disk) return "Unknown device. Use lsblk -p to see full paths.";
      if (mounted)
        return (
          mounted.name + " already mounted. Run umount " + mountAt + " first."
        );
      if (disk !== (land || near))
        return (
          "Sail to " + disk.name + " first. Select Steer and tap its label."
        );
      if (!folders.has(path) || !(path === "/mnt" || path.startsWith("/mnt/")))
        return "Use /mnt or create a directory there with mkdir /mnt/usb.";
      mounted = disk;
      readOnly = !!rescue || ro;
      mountAt = path;
      if (rescue?.exam && !rescue.exam.practice)
        return (
          disk.name +
          " mounted at " +
          path +
          ". Trusted checksum in " +
          manifest
        );
      if (rescue)
        return (
          disk.name +
          " mounted read-only. Run cd " +
          path +
          " then sha256sum -c " +
          manifest
        );
      return (
        disk.name +
        (readOnly ? " mounted read-only at " : " mounted at ") +
        path +
        ". Try ls " +
        path +
        ".\nBring home: cp " +
        path +
        "/chart.txt ~/\n" +
        (readOnly
          ? ""
          : "Back up: cp ~/welcome.txt " +
            path +
            "/\nRestore: cp " +
            path +
            "/welcome.txt ~/restored.txt\n") +
        "Type help backup to verify backups with sha256sum. Choose Steer to land."
      );
    }
    if (cmd === "umount") {
      if (!mounted) return "No island mounted.";
      if (
        words.length !== 1 ||
        ![mountAt, mounted.name].includes(absolute(words[0]))
      )
        return "Use umount " + mountAt;
      if (insideMount())
        return "Target is busy. Run cd / then umount " + mountAt + ".";
      const name = mounted.name;
      mounted = null;
      mountAt = null;
      tip = false;
      if (rescue)
        return name + " unmounted." + (winRescue() || " " + rescueHint());
      return name + " unmounted. Choose Steer to return to the boat.";
    }
    const nodes = deckNodes();
    if (cmd === "sha256sum") {
      const operands = words.slice(),
        index = operands.findIndex((w) => w === ">" || w === ">>");
      let dest,
        append = false,
        old;
      if (index !== -1) {
        if (index !== operands.length - 2)
          fail("Specify one checksum output file.");
        append = operands[index] === ">>";
        dest = absolute(operands[index + 1]);
        operands.splice(index);
        old = nodes.get(dest);
        if (!onDisk(dest) && !inHome(dest))
          fail("Save checksums in ~ or on a mounted island.");
        if ((onDisk(dest) && readOnly) || old?.protected)
          fail("Read-only destination.");
        if (nodes.get(parent(dest))?.text !== null)
          fail("Missing destination directory.");
        if (old && (old.text === null || old.archive || old.z))
          fail("Choose a separate checksum text file.");
        requireAccess(nodes, parent(dest), old ? 1 : 3);
        if (old) requireAccess(nodes, dest, 2);
      }
      const session = rescue;
      return sha256Command(
        operands,
        (p) => {
          requireAccess(nodes, p, 4);
          return nodes.get(p);
        },
        absolute,
        dest,
        rescue
          ? (file, digest) => {
              if (
                rescue !== session ||
                !mounted ||
                file !== rescue.volumes[mounted.name]["/home.tar.gz"]
              )
                return;
              rescue.checked.set(mounted.name, digest === rescue.digest);
            }
          : null,
      ).then((text) => {
        if (rescue !== session) return "";
        if (rescue && mounted && rescue.checked.has(mounted.name) && !dest)
          return text + "\n" + rescueHint();
        if (!dest) return text;
        commitFiles(
          new Map([
            [dest, { text: (append && old ? old.text : "") + text + "\n" }],
          ]),
        );
        return (
          "Saved " + dest + ". Check from the directory containing the copy."
        );
      });
    }
    if (["tar", "gzip", "gunzip"].includes(cmd)) {
      const { a, flags } =
        cmd === "tar" ? tarOptions(words) : { a: words, flags: "" };
      if (rescue && cmd === "tar" && flags.includes("x"))
        return restoreRescue(a, flags, nodes);
      return archiveCommand(cmd, a, flags, {
        nodes,
        resolve: absolute,
        user: S.name,
        commit: commitFiles,
        writable: (p) => inHome(p) || (onDisk(p) && !readOnly),
      });
    }
    if (cmd === "file" && src) {
      const p = absolute(src);
      requireAccess(nodes, p, 4);
      const f = nodes.get(p);
      return (
        src +
        ": " +
        (f.z
          ? "gzip compressed data"
          : f.archive
            ? "tar archive"
            : f.text === null
              ? "directory"
              : "text")
      );
    }
    if (cmd === "cp") return copyFiles(words, nodes);
    const visible = new Set(
      [...nodes].filter(([, f]) => f.text === null).map(([p]) => p),
    );
    const files = new Map([...nodes].filter(([, f]) => f.text !== null));
    if (cmd === "cd") {
      const p = words[0] === "-" ? previous : absolute(words[0] || "~");
      if (words.length > 1 || !visible.has(p))
        return "No such directory. Try cd / or cd /mnt.";
      requireAccess(nodes, p, 1);
      previous = cwd;
      cwd = p;
      return cwd;
    }
    if (cmd === "ls") {
      const p = absolute(src || ".");
      if (files.has(p)) return p;
      if (!visible.has(p)) return "No such directory. Try ls /mnt.";
      requireAccess(nodes, p, 4);
      const prefix = p === "/" ? "/" : p + "/";
      const entries = [
        ...visible,
        ...files.keys(),
        ...disks.map((d) => d.name),
      ].filter(
        (x) =>
          (words.some((w) => /^-[a-zA-Z]*[aA]/.test(w)) ||
            !base(x).startsWith(".")) &&
          x !== p &&
          x.startsWith(prefix) &&
          !x.slice(prefix.length).includes("/"),
      );
      return (
        entries
          .map((x) => x.slice(prefix.length) + (visible.has(x) ? "/" : ""))
          .join("  ") ||
        (p === "/mnt"
          ? "No files here. Mount the island to see its files."
          : "(empty)")
      );
    }
    if (["cat", "less", "more"].includes(cmd)) {
      if (!mounted && args.some((x) => !inHome(absolute(x))))
        return "Mount an island before reading files.";
      if (!args.length)
        return mounted
          ? "Try cat " + mountAt + "/chart.txt"
          : "Try cat ~/welcome.txt";
      return args
        .map((x) => {
          const p = absolute(x);
          if (p === mountAt + "/chart.txt") return collect();
          if (!files.has(p))
            return (
              "No such file. Try ls " + (inHome(p) ? "~" : mountAt || "/mnt")
            );
          requireAccess(nodes, p, 4);
          return files.get(p).text;
        })
        .join("\n");
    }
    return cmd === "unmount"
      ? "Linux spells it umount. Try umount " + (mountAt || "/mnt") + "."
      : "Unknown ship command. Type help.";
  }
  let hashing = false;
  consoleBox.onsubmit = async (e) => {
    e.preventDefault();
    if (hashing) return;
    const session = rescue;
    const line = field.value.trim();
    if (!line) return;
    print(cwd + " $ " + line);
    history.push(line);
    historyIndex = history.length;
    let result;
    try {
      result = shipCommand(line);
      if (result instanceof Promise) {
        hashing = true;
        field.readOnly = true;
        try {
          result = await result;
        } finally {
          hashing = false;
          field.readOnly = false;
        }
      }
    } catch (error) {
      result = error.message;
    }
    if (session !== rescue) return;
    if (rescue?.exam && rescue.won) {
      finishStormExam(rescue.exam);
      return;
    }
    if (rescue) updateRescue();
    if (result) {
      const top = output.scrollHeight;
      print(result);
      if (line === "help backup" || line === "backup")
        output.scrollTop = Math.max(0, top - 18);
    }
    $("deckPrompt").textContent = cwd + " $";
    field.value = "";
    field.focus();
  };

  function start(session) {
    rescue = session;
    disks = islands.slice(1, rescue ? 3 : 4);
    $("seaExit").textContent = rescue ? "Quit challenge" : "Return to town";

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
    resetDeck();
    updateRescue();
  }
  function finish(force = false) {
    if (force !== true && hashing) return;
    if (force !== true && mounted) return leaveWarning();
    if (rescue?.exam && force !== true) save();
    player.add(body);
    body.scale.setScalar(1);
    body.position.set(0, 0, 0);
    angle = originalAngle;
    voyage = null;
    ui.hidden = true;
    document.body.classList.remove("sailing");
    walking = false;
    keysDown = {};
    rescue = null;
    updateRescue();
    if (homeChanged) refresh();
    $("cmd").focus();
  }
  function aim(x, z) {
    if (!discovered) return terminal("Run lsblk first.");
    if (!land && mounted) return leaveWarning();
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
      if (!discovered) return terminal("Discover the islands with lsblk.");
      if (!near) return;
      if (near === islands[0]) return finish();
      if (!mounted)
        return terminal(
          "Run mount " + near.name + " /mnt to land and access files.",
        );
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
      if (!mounted)
        return terminal(
          "Remount with mount " + land.name + " /mnt to read this chart.",
        );
      collect();
      tip = true;
    } else if (pos.distanceTo(ashore) < 1.12) {
      if (mounted) return leaveWarning();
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
        if (!consoleBox.hidden) {
          if (type === "keydown" && key === "escape") {
            e.preventDefault();
            helm();
          }
          if (
            type === "keydown" &&
            e.target === field &&
            ["arrowup", "arrowdown"].includes(key)
          ) {
            e.preventDefault();
            historyIndex = Math.max(
              0,
              Math.min(
                history.length,
                historyIndex + (key === "arrowup" ? -1 : 1),
              ),
            );
            field.value = history[historyIndex] || "";
          }
          return;
        }
        if (type === "keydown" && !e.repeat && key === "t") {
          e.preventDefault();
          terminal();
          return;
        }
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
    if (e.target.closest("button,form")) return;
    if (!consoleBox.hidden) {
      helm();
      return;
    }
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
          if (!a.model.visible) continue;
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
    if (!land && (!discovered || mounted)) {
      dir.setScalar(0);
      velocity.setScalar(0);
      goal = null;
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
        if (!a.model.visible) continue;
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
      a.label.hidden = !a.model.visible || !discovered || !!land || zoom > 0.12;
      if (a.label.hidden) continue;
      const pt = point(a)
        .setZ(a.z + 3.35)
        .project(camera);
      a.label.style.left = (pt.x + 1) * 50 + "%";
      a.label.style.top = (1 - pt.y) * 50 + "%";
      const name =
        rescue && a.tip
          ? (rescue.checked.has(a.name)
              ? rescueMark(a).slice(0, 1) + " "
              : "") + a.name
          : (found.has(a) ? "✓ " : "") + a.name;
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
      rescue
        ? rescue.won
          ? "★ Restored"
          : "Storm • " + rescue.checked.size + "/2 checked"
        : (land?.name || "Shellwood Sea") + "  ·  " + found.size + "/3 ★",
    );
    put(
      "seaHint",
      rescue
        ? mounted
          ? "Press T for the terminal. " + rescueHint()
          : rescueHint()
        : !discovered
          ? "Open Terminal (T) and run lsblk to find islands."
          : mounted && !land
            ? "Mounted at " +
              mountAt +
              ". Land to explore, or umount " +
              mountAt +
              " before sailing."
            : !land && near?.tip
              ? "Open Terminal (T) and run mount " + near.name + " /mnt."
              : tip
                ? (found.size === 3 ? "All three charts found! " : "") +
                  land.tip
                : land
                  ? mounted
                    ? "Try ls " +
                      mountAt +
                      " or visit the chest. Run umount " +
                      mountAt +
                      " before boarding."
                    : "Device detached. Board the boat or mount again."
                  : "Tap an island or steer with arrows / WASD. Enter to dock.",
    );
    $("seaAction").hidden = !discovered || (!land && !near);
    put(
      "seaAction",
      land
        ? treasure && !tip
          ? "Read chart"
          : boarding
            ? mounted
              ? "Unmount first"
              : "Board boat"
            : "Walk to boat"
        : near === islands[0]
          ? "Dock in town"
          : mounted
            ? "Land on " + near?.name
            : "Mount " + near?.name,
    );
    renderer.render(sea, camera);
  }
  return {
    start,
    render,
    examClock,
    abortExam() {
      if (rescue?.exam) finish(true);
    },
  };
}

// Both shells store simulated tar members, not host files. Keep the original
// four fields readable for archives in older saves. Optional fields hold
// nested archives, compression state, and hard-link identities.
function tarOptions(words) {
  const a = [],
    spec = [],
    args = words.slice();
  let file,
    dir,
    options = true;
  while (args.length) {
    const word = args.shift();
    if (options && word === "--") {
      options = false;
      continue;
    }
    if (options && (word === "-C" || word === "--directory")) {
      dir = args.shift();
      if (!dir) fail("Give -C a directory.");
      continue;
    }
    if (options && (word === "--file" || word === "-f")) {
      file = args.shift();
      continue;
    }
    if (
      options &&
      (word.startsWith("-") ||
        (!file && !spec.length && /^[ctxzvf]+$/.test(word)))
    ) {
      const flags = word.replace(/^-/, "");
      if (!/^[ctxzvfk]+$/.test(flags)) fail("Try tar -czf home.tar.gz -C ~ .");
      if (flags.includes("f")) file = args.shift();
      spec.push(...flags.replace(/[fv]/g, ""));
    } else a.push(word);
  }
  if (!file || spec.filter((x) => "ctx".includes(x)).length !== 1)
    fail(
      "Choose one action and name the archive with -f. Try tar -cf home.tar -C ~ .",
    );
  if (dir) a.unshift("-C", dir);
  return { a: [file, ...a], flags: spec.sort().join("") };
}
function archiveCommand(
  cmd,
  args,
  flags,
  { nodes, resolve, user, commit, writable = () => true },
) {
  const writes = new Map();
  const get = (p) => (writes.has(p) ? writes.get(p) : nodes.get(p));
  function check(p, bits, links = false) {
    const f = get(p);
    if (!f) fail(p + ": No such file or directory.");
    if (f.link !== undefined && !links)
      fail(p + ": Choose a path without symbolic links.");
    if (
      f.mode &&
      f.owner &&
      [1, 2, 4].some((bit) => bits & bit && !canUse(f, user, host().users, bit))
    )
      fail(p + ": Permission denied.");
    return f;
  }
  function folder(p, bits = 1) {
    for (let d = p; ; d = parent(d)) {
      if (check(d, d === p ? bits : 1).text !== null)
        fail(d + ": Not a directory.");
      if (d === "/") break;
    }
  }
  function source(p, links = false) {
    folder(parent(p));
    return check(p, get(p)?.text === null ? 5 : 4, links);
  }
  function put(p, f) {
    const old = get(p);
    if (!writable(p) || old?.protected) fail(p + ": Read-only destination.");
    folder(parent(p), old ? 1 : 3);
    if (old) {
      if (f?.text === null && old.text === null) return;
      if (old.text === null || f?.text === null)
        fail(p + ": File and directory conflict.");
      if (f === null || old.link !== undefined) folder(parent(p), 3);
      else if (old.link === undefined) check(p, 2);
    }
    writes.set(p, f);
  }
  if (cmd !== "tar") {
    const options = args
      .filter((x) => x.startsWith("-"))
      .join("")
      .replaceAll("-", "");
    const names = args.filter((x) => !x.startsWith("-"));
    if (names.length !== 1 || /[^dkftv1-9]/.test(options))
      fail("Try gzip home.tar, gzip -k home.tar or gunzip home.tar.gz.");
    const p = resolve(names[0]),
      f = source(p),
      unpack = cmd === "gunzip" || options.includes("d");
    if (f.text === null) fail("Bundle the directory with tar first.");
    if (options.includes("t")) {
      if (!f.z) fail("Not a gzip file.");
      return names[0] + " is a valid gzip file.";
    }
    if (unpack && !f.z) fail("Not a gzip file.");
    if (!unpack && f.z) fail("Already compressed. Try gunzip " + names[0]);
    const dest = unpack
      ? p.replace(/\.tgz$/, ".tar").replace(/\.gz$/, "")
      : p + ".gz";
    if (dest === p) fail("Use a .gz or .tgz filename for decompression.");
    if (get(dest) && !options.includes("f"))
      fail(dest + " exists. Use -f to replace it or move it first.");
    const result = { mode: f.mode || "644", text: f.text };
    if (f.archive) result.archive = clone(f.archive);
    else if (unpack) result.text = f.gzText;
    else {
      result.gzText = f.text;
      result.text = "[gzip data]\n";
    }
    result.z = !unpack;
    put(dest, result);
    if (!options.includes("k")) put(p, null);
    commit(writes);
    return dest;
  }
  const [archive, ...rest] = args;
  const output = resolve(archive);
  const dir = rest[0] === "-C" ? resolve(rest.splice(0, 2)[1]) : resolve(".");
  if (flags.includes("c")) {
    if (!rest.length)
      fail("Name a directory or file. Use -C ~ . for your whole home.");
    folder(dir);
    const members = new Map();
    for (const arg of rest) {
      const root = resolve(
        arg.startsWith("/") || arg.startsWith("~") ? arg : dir + "/" + arg,
      );
      if (root === "/") fail("Choose your home or a smaller folder.");
      const first = source(root, true);
      const prefix =
        arg === "." || arg === "./"
          ? ""
          : arg.startsWith("/") || arg.startsWith("~")
            ? base(root)
            : arg
                .split("/")
                .filter((x) => x && x !== ".")
                .join("/");
      if (prefix.split("/").includes(".."))
        fail("Use -C to start in the parent directory.");
      const paths = [root];
      if (first.text === null)
        paths.push(
          ...[...nodes.keys()].filter((k) => k.startsWith(root + "/")).sort(),
        );
      for (const k of paths) {
        if (k === output) continue;
        const f = source(k, true);
        const name = [prefix, k.slice(root.length + 1)]
          .filter(Boolean)
          .join("/");
        if (!name) continue;
        const row = [
          name,
          f.text,
          f.mode || (f.text === null ? "755" : "644"),
          f.link ?? null,
        ];
        if (f.archive || f.z || f.id)
          row.push({ archive: f.archive, z: f.z, gzText: f.gzText, id: f.id });
        members.set(name, row);
      }
    }
    const entries = [...members.values()];
    if (JSON.stringify(entries).length > 1500000)
      fail(
        "Archive too large. Choose a smaller folder or move older backups off this disk.",
      );
    put(output, {
      text: "[archive]\n",
      archive: clone(entries),
      z: flags.includes("z"),
    });
    commit(writes);
    return archive + " saved with " + entries.length + " entries.";
  }
  const f = source(output);
  if (!f.archive) fail("Choose a tar archive.");
  if (flags.includes("z") && !f.z) fail("This tar is uncompressed. Omit z.");
  const selected = f.archive.filter(
    ([name]) =>
      !rest.length ||
      rest.some((arg) => name === arg || name.startsWith(arg + "/")),
  );
  if (rest.length && !selected.length)
    fail("No matching members. List the archive with tar -tf " + archive);
  if (flags.includes("t")) return selected.map((r) => r[0]).join("\n");
  folder(dir, 3);
  const links = new Map();
  for (const [name, text, mode, link, extra] of selected) {
    const parts = name.split("/");
    if (parts.some((bit) => !bit || bit === "." || bit === ".."))
      fail("Invalid archive path.");
    let p = dir;
    for (const part of parts.slice(0, -1)) {
      p = resolve(p + "/" + part);
      if (!get(p)) put(p, { text: null, mode: "755" });
      folder(p);
    }
    p = resolve(p + "/" + parts.at(-1));
    if (p === output)
      fail("Move the archive outside the restore directory first.");
    if (get(p) && flags.includes("k")) continue;
    let entry = { text, mode };
    if (link !== null && link !== undefined) entry.link = link;
    if (extra) {
      if (extra.archive) entry.archive = clone(extra.archive);
      if (extra.z) entry.z = true;
      if (extra.gzText !== undefined) entry.gzText = extra.gzText;
      if (extra.id) {
        if (!links.has(extra.id))
          links.set(extra.id, "restore-" + Date.now() + "-" + links.size);
        entry.id = links.get(extra.id);
      }
    }
    put(p, entry);
  }
  commit(writes);
  return "Restored " + writes.size + " entries in " + dir + ".";
}
function villageArchive(cmd, args, flags, user) {
  const fs = host().fs;
  return archiveCommand(cmd, args, flags, {
    nodes: new Map(Object.entries(fs)),
    resolve: path,
    user,
    commit(writes) {
      const next = { ...fs };
      for (const [p, f] of writes) {
        if (f === null) delete next[p];
        else next[p] = { owner: user, group: user, mode: "644", ...f };
      }
      if (
        typeof course !== "undefined" &&
        course.fits &&
        !course.fits([
          { ...S, [S.host]: { ...host(), fs: next } },
          checkpoint,
          chapterStart,
        ])
      )
        fail(
          "This archive operation exceeds the LMS save limit. Choose a smaller folder.",
        );
      for (const [p, f] of writes)
        if (f === null) delete fs[p];
        else fs[p] = next[p];
      if (typeof sameLinks === "function") sameLinks(host());
    },
  });
}

// A simulated tar file stores its members separately from its display text.
// Serialize those members deterministically so renames, copies and LMS
// round trips do not change the digest. Plain files use their UTF-8 bytes.
async function fileDigest(file) {
  if (!globalThis.crypto?.subtle)
    fail("SHA-256 needs a secure browser context. Open the game over HTTPS.");
  let data = file.text;
  if (file.archive || file.z) {
    data = JSON.stringify(
      [
        "Shellwood archive v1",
        !!file.z,
        file.archive ?? null,
        file.gzText ?? null,
        file.text,
      ],
      (_, value) => {
        if (!value || typeof value !== "object" || Array.isArray(value))
          return value;
        return Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, value[k]]),
        );
      },
    );
  }
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(data),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

// A manifest's relative names are resolved in the current directory. This
// lets students leave the trusted original at home and check a mounted copy.
async function sha256Command(words, open, resolve, outputPath, record) {
  async function measure(f) {
    const digest = await fileDigest(f);
    record?.(f, digest);
    return digest;
  }
  const files = [];
  let check = false,
    options = true;
  for (const name of words) {
    if (options && name === "--") {
      options = false;
      continue;
    }
    if (options && (name === "-c" || name === "--check")) {
      check = true;
      continue;
    }
    if (options && name.startsWith("-"))
      fail("Use sha256sum FILE or sha256sum -c CHECKSUM_FILE.");
    files.push(name === "~" || name.startsWith("~/") ? resolve(name) : name);
  }
  if (!files.length)
    fail(check ? "Name a checksum file." : "Name a file to hash.");
  const rows = [];
  function input(name) {
    const p = resolve(name);
    if (outputPath === p)
      fail("Choose a separate output file, such as home.sha256.");
    const f = open(p);
    if (f.text === null) fail(name + ": Is a directory.");
    return f;
  }
  if (!check) {
    for (const name of files)
      rows.push((await measure(input(name))) + "  " + name);
    return rows.join("\n");
  }
  for (const file of files) {
    const manifest = input(file);
    if (manifest.z || manifest.archive)
      fail("Use the text checksum file with -c, not the archive.");
    const lines = manifest.text
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.startsWith("#"));
    if (!lines.length) fail(file + ": No checksums found.");
    for (const line of lines) {
      const match = line.match(/^([a-f0-9]{64}) [ *](.+)$/i);
      if (!match)
        fail(
          file +
            ": Invalid checksum line. Create it with sha256sum home.tar.gz > home.sha256",
        );
      const [, expected, name] = match;
      let f;
      if (outputPath === resolve(name)) fail("Choose a separate output file.");
      try {
        f = input(name);
      } catch (e) {
        rows.push(
          name +
            ": FAILED open or read. " +
            e.message +
            " Check your working directory with pwd.",
        );
        continue;
      }
      const same = (await measure(f)) === expected.toLowerCase();
      rows.push(
        name +
          (same
            ? ": OK"
            : ": FAILED. Do not restore this copy. Recopy the trusted original and check again."),
      );
    }
  }
  return rows.join("\n");
}
