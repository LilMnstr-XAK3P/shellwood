// Shellwood • "The orchard wakes", a slow six-eight miniature for plucked strings and bells.
const villageSound = (() => {
  const defaults = {
      music: 38,
      nature: 40,
      voices: 76,
      effects: 35,
      muted: false,
    },
    key = "shellwood-sound-1";
  let prefs = { ...defaults };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(key)));
  } catch {}
  let ctx,
    master,
    buses = {},
    next = 0,
    birdAt = 0,
    bar = 0,
    duck = false,
    voice,
    watch,
    chirps = [],
    timer;
  const speech = window.speechSynthesis;
  const notes = [
    [50, 57, 62, 66, 69],
    [45, 52, 61, 64, 69],
    [47, 54, 59, 62, 66],
    [43, 50, 59, 62, 69],
    [42, 50, 57, 62, 66],
    [40, 47, 55, 59, 64],
    [45, 52, 57, 62, 64],
    [45, 52, 57, 61, 64],
    [43, 50, 59, 62, 67],
    [50, 57, 62, 66, 69],
    [40, 47, 55, 59, 62],
    [47, 54, 59, 62, 66],
    [43, 50, 57, 59, 62],
    [45, 52, 57, 61, 64],
    [50, 57, 62, 66, 76],
    [50, 57, 62, 66, 69],
  ];
  const melody = [
    [
      [0, 74],
      [2, 76],
      [3, 78],
    ],
    [
      [1, 76],
      [3, 73],
    ],
    [
      [0, 71],
      [3, 69],
      [5, 66],
    ],
    [],
    [
      [0, 69],
      [2, 74],
      [4, 78],
    ],
    [
      [0, 76],
      [3, 71],
    ],
    [
      [0, 74],
      [4, 76],
    ],
    [],
    [
      [0, 79],
      [2, 78],
      [3, 74],
    ],
    [
      [0, 69],
      [3, 66],
    ],
    [
      [1, 67],
      [2, 71],
      [4, 74],
    ],
    [],
    [
      [0, 71],
      [3, 69],
      [5, 67],
    ],
    [
      [0, 64],
      [2, 69],
      [4, 73],
    ],
    [[0, 74]],
    [],
  ];
  function gain(target, level = 1) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(target);
    return g;
  }
  function mix() {
    if (ctx) {
      const set = (g, v) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
      set(master, prefs.muted ? 0 : 0.86);
      for (const [name, bus] of Object.entries(buses))
        set(bus, (prefs[name] / 100) * (duck && name !== "voices" ? 0.26 : 1));
    }
    for (const el of document.querySelectorAll(".soundButton")) {
      el.textContent = prefs.muted ? "♪ Off" : "♫ Sound";
      el.title = "Sound settings";
    }
  }
  function tone(bus, t, hz, dur, level, pan = 0, attack = 0.018, end = hz) {
    const osc = ctx.createOscillator(),
      p = ctx.createStereoPanner(),
      env = gain(p, 0);
    p.pan.value = pan;
    p.connect(buses[bus]);
    osc.connect(env);
    osc.frequency.setValueAtTime(hz, t);
    if (end !== hz)
      osc.frequency.exponentialRampToValueAtTime(end, t + dur * 0.85);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    if (bus === "voices") chirps.push(osc);
  }
  function pluck(bus, t, n, d, v, pan, bell = false) {
    const f = 440 * 2 ** ((n - 69) / 12);
    tone(bus, t, f, d, v, pan, bell ? 0.022 : 0.012);
    tone(bus, t, f * 2.002, d * 0.62, v * (bell ? 0.22 : 0.34), pan, 0.009);
    tone(bus, t, f * (bell ? 3.99 : 3.001), d * 0.34, v * 0.085, pan, 0.006);
    if (bell) tone(bus, t + 0.006, f * 0.998, d * 1.1, v * 0.23, -pan, 0.035);
  }
  function phrase(t, index) {
    const i = index % 16,
      chord = notes[i],
      verse = Math.floor(index / 16) % 3,
      beat = 0.303;
    const pattern = [
      [0, 2, 3, 1, 4, 3],
      [0, 3, 4, 1, 2, 3],
      [0, 1, 2, 4, 3, 2],
    ][(index + verse) % 3];
    pattern.forEach((k, j) => {
      if ((i === 15 && j > 0) || (j === 5 && i % 2) || (verse === 2 && j % 2))
        return;
      pluck(
        "music",
        t + j * beat + (j % 2 ? 0.012 : 0),
        chord[k],
        j === 0 ? 3.65 : 2,
        j === 0 ? 0.205 : j === 3 ? 0.135 : 0.087,
        j % 2 ? -0.27 : 0.17,
      );
    });
    if (verse !== 2 || i % 4 === 0)
      for (const [j, n] of melody[i]) {
        pluck(
          "music",
          t + j * beat + 0.028,
          n - (verse === 1 ? 12 : 0),
          2.55,
          0.099,
          0.28,
          true,
        );
      }
  }
  function birds(t) {
    const side = (Math.random() > 0.5 ? 1 : -1) * (0.3 + 0.5 * Math.random()),
      f = 1550 + Math.random() * 620;
    const call =
      Math.random() < 0.5
        ? [
            [0, 1, 1.46, 0.15],
            [0.18, 1.34, 1.05, 0.17],
            [0.44, 1.2, 1.55, 0.13],
          ]
        : [
            [0, 1.24, 0.94, 0.23],
            [0.32, 1, 1.36, 0.13],
            [0.47, 1.03, 1.32, 0.12],
            [0.61, 1, 1.23, 0.14],
          ];
    for (const [dt, a, b, len] of call) {
      tone("nature", t + dt, f * a, len, 0.054, side, len * 0.37, f * b);
      tone(
        "nature",
        t + dt,
        f * a * 2,
        len,
        0.004,
        side,
        len * 0.31,
        f * b * 2,
      );
    }
    if (Math.random() < 0.48)
      tone("nature", t + 1.33, f * 0.84, 0.28, 0.033, -side, 0.09, f * 1.19);
  }
  function tick() {
    if (ctx.state !== "running" || document.hidden || prefs.muted) return;
    const now = ctx.currentTime;
    if (next < now - 0.2) next = now + 0.04;
    while (next < now + 0.32) {
      phrase(next, bar++);
      next += 0.303 * 6;
    }
    if (birdAt < now + 0.32) {
      birds(Math.max(now + 0.05, birdAt));
      birdAt = now + 9 + Math.random() * 15;
    }
  }
  function start() {
    if (document.hidden || prefs.muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = gain(ctx.destination, 0);
        for (const name of ["music", "nature", "voices", "effects"])
          buses[name] = gain(master, 0);
        mix();
        next = ctx.currentTime + 0.08;
        birdAt = next + 1.75;
        timer = setInterval(tick, 120);
      }
      if (ctx.state !== "running")
        ctx
          .resume()
          .then(tick)
          .catch(() => {});
      else if (!bar) tick();
    } catch {}
  }
  function chime(big = false) {
    if (!ctx || prefs.muted || !prefs.effects) return;
    (big ? [62, 66, 69, 74] : [74, 81]).forEach((n, i) =>
      pluck(
        "effects",
        ctx.currentTime + 0.02 + i * 0.115,
        n,
        1.35,
        big ? 0.14 : 0.093,
        0,
        true,
      ),
    );
  }
  const roles = {
    Tux: [1.28, 1.04, "Samantha|Flo|Zira"],
    "Mayor Root": [0.8, 0.9, "Daniel|David|George"],
    Iris: [1.09, 0.98, "Karen|Samantha|Hazel"],
    "Pip the archivist": [1.13, 1.04, "Eddy|Alex|David"],
    Rowan: [0.96, 0.94, "Moira|Karen|Zira"],
    "Council keeper": [0.93, 0.95, "Tessa|Ava|Hazel"],
    "Guild keeper": [0.9, 0.99, "Reed|Rishi|George"],
    Gatekeeper: [1.02, 0.95, "Daniel|David"],
    "Pine watchkeeper": [1.06, 0.96, "Karen|Ava|Zira"],
    Linus: [0.76, 0.93, "Alex|Reed|David"],
  };
  function stopVoice() {
    clearTimeout(watch);
    if (voice) {
      voice = null;
      speech?.cancel();
    }
    for (const o of chirps)
      try {
        o.stop();
      } catch {}
    chirps = [];
    duck = false;
    mix();
  }
  // Short vowel-like greetings on devices without English speech synthesis.
  function greeting(pitch) {
    if (!ctx) return;
    duck = true;
    mix();
    [1, 1.18, 1.06, 0.88, 1.12].forEach((m, i) => {
      const t = ctx.currentTime + 0.04 + i * 0.142 + (i >= 3 ? 0.076 : 0),
        f = 230 * pitch * m;
      for (let j = 1; j <= 8; j++) {
        const a =
          0.038 / j +
          0.035 *
            Math.exp(-(((j * f - [600, 370, 720, 440, 610][i]) / 210) ** 2));
        tone(
          "voices",
          t,
          j * f,
          i === 4 ? 0.31 : 0.17,
          a,
          0,
          0.035,
          j * f * (i === 4 ? 0.76 : 1.12),
        );
      }
    });
    watch = setTimeout(stopVoice, 1100);
  }
  function speak(who, text) {
    stopVoice();
    if (!prefs.voices || prefs.muted || document.hidden) return;
    start();
    const [pitch, rate, match] = roles[who] || roles.Tux;
    try {
      const english = speech
        .getVoices()
        .filter((v) => /^en\b/i.test(v.lang) && v.localService);
      if (!english.length) return greeting(pitch);
      const selected =
        english.find((v) => new RegExp(match, "i").test(v.name)) ||
        english[Object.keys(roles).indexOf(who) % english.length] ||
        english[0];
      const words = text
        .replace("ls -l", "L S, dash L")
        .replaceAll("ls -a", "L S, dash A")
        .replaceAll("rmdir", "R M dir")
        .replaceAll("pwd", "P W D")
        .replaceAll("↑", "up arrow")
        .replace(" . and .. ", " dot and dot dot ")
        .replaceAll("/", " slash ");
      const u = new SpeechSynthesisUtterance(words);
      voice = u;
      u.voice = selected;
      u.lang = selected.lang;
      u.pitch = pitch;
      u.rate = rate;
      u.volume = prefs.voices / 100;
      duck = true;
      mix();
      u.onend = () => {
        if (voice === u) {
          voice = null;
          stopVoice();
        }
      };
      u.onerror = () => {
        if (voice === u) {
          voice = null;
          clearTimeout(watch);
          greeting(pitch);
        }
      };
      watch = setTimeout(stopVoice, 26000);
      speech.speak(u);
    } catch {
      voice = null;
      greeting(pitch);
    }
  }
  function change(k, v) {
    prefs[k] = v;
    if (k === "muted" || k === "voices") stopVoice();
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {}
    mix();
    if (!prefs.muted) start();
  }
  function controls() {
    const rows = Object.entries({
      music: "Music",
      nature: "Birdsong",
      voices: "Voices",
      effects: "Spell chimes",
    });
    modal(
      '<small>Shellwood</small><h2>Village sounds</h2><div id="mixer">' +
        rows
          .map(
            ([k, label]) =>
              "<label>" +
              label +
              '<input type="range" min="0" max="100" value="' +
              prefs[k] +
              '" data-channel="' +
              k +
              '"><output>' +
              prefs[k] +
              "%</output></label>",
          )
          .join("") +
        '</div><button id="silence"></button><button id="sample">Hear Tux</button><button class="gold" id="doneSound">Done</button>',
    );
    const mute = $("silence"),
      sample = $("sample");
    function sync() {
      mute.textContent = prefs.muted ? "Unmute" : "Mute all";
      sample.disabled = prefs.muted || !prefs.voices;
    }
    sync();
    mute.onclick = () => {
      change("muted", !prefs.muted);
      sync();
    };
    sample.onclick = () =>
      speak("Tux", "Hello, little mage! I’m Tux, your penguin familiar.");
    $("doneSound").onclick = () => $("modal").close();
    for (const slider of $("mixer").querySelectorAll("input")) {
      const k = slider.dataset.channel;
      slider.oninput = () => {
        change(k, +slider.value);
        slider.nextElementSibling.textContent = slider.value + "%";
        sync();
      };
      slider.onchange = () => {
        if (!ctx || prefs.muted) return;
        if (k === "effects") chime();
        if (k === "nature") birds(ctx.currentTime + 0.05);
      };
    }
  }
  speech?.getVoices();
  document.addEventListener("pointerdown", start, true);
  document.addEventListener("keydown", start, true);
  function pause() {
    stopVoice();
    if (ctx) ctx.suspend().catch(() => {});
  }
  document.addEventListener("visibilitychange", () =>
    document.hidden ? pause() : ctx && start(),
  );
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", () => ctx && start());
  document.getElementById("modal").addEventListener("close", stopVoice);
  mix();
  return { controls, speak, chime };
})();
