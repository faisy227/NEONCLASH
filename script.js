const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d");
const colors = [
  "#b5ff56",
  "#ff527b",
  "#5eeaff",
  "#a88bff",
  "#ffb54a",
  "#e9edf9",
];
let mode = "human",
  level = "medium",
  a1 = 0,
  a2 = 1,
  activeMode = "human",
  activeLevel = "medium",
  p,
  q,
  playing = false,
  paused = false,
  round = 1,
  time = 60,
  wins = [0, 0],
  nextRound = 0,
  matchOver = false,
  keys = new Set(),
  touch = new Set(),
  particles = [],
  logs = [],
  last = 0,
  sim = 0,
  shake = 0;
const rules = {
  punch: { cd: 0.55, dur: 0.23, range: 105, damage: 9, cost: 8 },
  kick: { cd: 0.95, dur: 0.36, range: 145, damage: 14, cost: 15 },
  block: { cd: 1.65, dur: 0.65, cost: 10 },
  special: { cd: 4, dur: 0.48, range: 190, damage: 24, cost: 32 },
};
function choices(id, fn) {
  $(id).onclick = (e) => {
    let b = e.target.closest("button");
    if (!b) return;
    $(id)
      .querySelectorAll("button")
      .forEach((x) => x.classList.toggle("active", x === b));
    fn(b.dataset.v);
  };
}
choices("modes", (v) => (mode = v));
choices("levels", (v) => (level = v));
function avatars(id, which) {
  $(id).innerHTML = colors
    .map(
      (c, i) =>
        `<button aria-label="Avatar ${i + 1}" class="avatar ${i === (which === 1 ? a1 : a2) ? "active" : ""}" data-v="${i}" style="--c:${c}"><span></span></button>`,
    )
    .join("");
  choices(id, (v) => {
    if (which === 1) a1 = +v;
    else a2 = +v;
  });
}
avatars("av1", 1);
avatars("av2", 2);
function fighter(x, c) {
  return {
    x,
    y: 0,
    vy: 0,
    c,
    hp: 100,
    st: 100,
    dir: x < 500 ? 1 : -1,
    act: "idle",
    until: 0,
    cd: { punch: 0, kick: 0, block: 0, special: 0 },
    hit: false,
    think: 0,
    move: 0,
    damage: 0,
    blocks: 0,
    attacks: 0,
    flash: 0,
  };
}
function setup() {
  p = fighter(270, colors[a1]);
  q = fighter(730, colors[a2]);
  time = 60;
  particles = [];
  nextRound = 0;
  playing = true;
  paused = false;
  $("overlay").classList.add("hidden");
  $("round").textContent = "ROUND " + String(round).padStart(2, "0");
  log("Round " + round + " started");
}
function log(t) {
  logs.unshift(t);
  logs = logs.slice(0, 5);
  $("log").innerHTML = logs.join("<br>");
}
function start() {
  activeMode = mode;
  activeLevel = level;
  wins = [0, 0];
  round = 1;
  sim = 0;
  matchOver = false;
  logs = [];
  setup();
  $("n1").textContent = activeMode === "auto" ? "ALPHA AI" : "PLAYER";
  $("n2").textContent = "OMEGA AI";
}
$("start").onclick = start;
$("pause").onclick = () => {
  if (playing && !nextRound) {
    paused = !paused;
    show(
      paused ? "PAUSED" : "",
      paused ? "Press Pause / Resume to continue" : "",
    );
    if (!paused) $("overlay").classList.add("hidden");
  }
};
function show(t, s) {
  $("overlay").innerHTML =
    `<small>NEON CLASH / ARENA</small><h2>${t}</h2><p>${s}</p>`;
  $("overlay").classList.remove("hidden");
}
function action(f, a) {
  if (f.until > sim) return;
  if (a === "jump") {
    if (f.y === 0) f.vy = 540;
    return;
  }
  let r = rules[a];
  if (!r || f.cd[a] > sim || f.st < r.cost) return;
  f.act = a;
  f.until = sim + r.dur;
  f.cd[a] = sim + r.cd;
  f.st -= r.cost;
  f.hit = false;
  if (a !== "block") f.attacks++;
}
function ai(f, o) {
  if (sim < f.think) return;
  let cfg = { easy: [0.55, 30], medium: [0.24, 12], hard: [0.11, 3] }[
    activeLevel
  ];
  f.think = sim + cfg[0];
  let d = Math.abs(f.x - o.x),
    incoming = ["punch", "kick", "special"].includes(o.act) && o.until > sim;
  let sc = {
    approach: d > 120 ? 75 : 8,
    retreat: f.st < 25 ? 80 : f.hp < 25 ? 42 : 10,
    block: incoming && d < 190 ? 95 : 8,
    punch: d < 105 ? 65 : 0,
    kick: d < 145 ? 72 : 0,
    special: d < 190 ? 82 : 0,
    idle: 12,
  };
  if (o.act === "block") {
    sc.retreat += 25;
    sc.punch -= 40;
    sc.kick -= 40;
    sc.special -= 30;
  }
  if (f.hp < o.hp - 25) sc.special += 10;
  for (let a in rules) if (f.cd[a] > sim || f.st < rules[a].cost) sc[a] = -100;
  for (let a in sc) sc[a] += Math.random() * cfg[1];
  let best = Object.keys(sc).sort((a, b) => sc[b] - sc[a])[0];
  f.move =
    best === "approach"
      ? Math.sign(o.x - f.x)
      : best === "retreat"
        ? -Math.sign(o.x - f.x)
        : 0;
  if (rules[best]) action(f, best);
  if (f === q) {
    $("decision").textContent = best.toUpperCase();
    $("reason").textContent =
      `Distance ${Math.round(d)} · stamina ${Math.round(f.st)} · opponent ${o.act}. Highest available utility wins.`;
    $("scores").innerHTML = Object.entries(sc)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(
        ([k, v]) =>
          `<div style="font-size:11px;margin-top:5px">${k.toUpperCase()} ${Math.max(0, Math.round(v))}<div class="bar stamina"><div class="fill" style="width:${Math.max(0, Math.min(100, v))}%"></div></div></div>`,
      )
      .join("");
  }
}
function update(f, o, dt) {
  if (f.until <= sim) f.act = "idle";
  f.dir = o.x >= f.x ? 1 : -1;
  if (f.act === "idle") {
    f.x += f.move * 205 * dt;
    f.st = Math.min(100, f.st + 23 * dt);
  } else f.st = Math.min(100, f.st + 7 * dt);
  f.x = Math.max(45, Math.min(955, f.x));
  if (f.vy || f.y) {
    f.y += f.vy * dt;
    f.vy -= 1450 * dt;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
    }
  }
  let r = rules[f.act];
  if (r && r.damage && !f.hit && sim >= f.until - r.dur * 0.48) {
    f.hit = true;
    if (Math.abs(f.x - o.x) <= r.range && Math.abs(f.y - o.y) < 85) {
      let blocked = o.act === "block" && o.until > sim;
      let dmg = blocked ? Math.ceil(r.damage * 0.2) : r.damage;
      o.hp = Math.max(0, o.hp - dmg);
      f.damage += dmg;
      if (blocked) o.blocks++;
      o.flash = sim + 0.13;
      shake = blocked ? 3 : 9;
      o.x += f.dir * (blocked ? 9 : 22);
      for (let i = 0; i < 16; i++)
        particles.push({
          x: o.x,
          y: 335 - o.y,
          vx: (Math.random() - 0.5) * 380,
          vy: (Math.random() - 0.5) * 350,
          life: 0.35,
          c: blocked ? "#77dcff" : f.c,
        });
      log(
        `${f === p ? "Alpha" : "Omega"} ${f.act} · ${blocked ? "BLOCKED / " : ""}${dmg} damage`,
      );
    }
  }
}
function endRound() {
  let winner = p.hp === q.hp ? -1 : p.hp > q.hp ? 0 : 1;
  if (winner >= 0) wins[winner]++;
  matchOver = wins.some((x) => x >= 2);
  show(
    matchOver
      ? winner === 0
        ? activeMode === "auto"
          ? "ALPHA WINS"
          : "YOU WIN"
        : "OMEGA WINS"
      : winner < 0
        ? "DRAW"
        : winner === 0
          ? "ALPHA TAKES ROUND"
          : "OMEGA TAKES ROUND",
    matchOver ? "Start a new match to fight again." : "Next round in 3 seconds",
  );
  if (matchOver) playing = false;
  else nextRound = sim + 3;
}
function human() {
  let k = (a) => keys.has(a) || touch.has(a);
  p.move = (k("right") ? 1 : 0) - (k("left") ? 1 : 0);
  for (let a of ["block", "special", "kick", "punch", "jump"])
    if (k(a)) action(p, a);
}
const map = {
  a: "left",
  d: "right",
  w: "jump",
  j: "punch",
  k: "kick",
  l: "block",
  " ": "special",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "jump",
};
window.addEventListener("keydown", (e) => {
  let a = map[e.key] || map[e.key.toLowerCase()];
  if (a) {
    e.preventDefault();
    keys.add(a);
  }
});
window.addEventListener("keyup", (e) =>
  keys.delete(map[e.key] || map[e.key.toLowerCase()]),
);
window.addEventListener("blur", () => {
  keys.clear();
  touch.clear();
});
document.querySelectorAll("[data-act]").forEach((b) => {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch.add(b.dataset.act);
  };
  b.onpointerup =
    b.onpointercancel =
    b.onlostpointercapture =
      () => touch.delete(b.dataset.act);
});
function draw() {
  ctx.save();
  ctx.clearRect(0, 0, 1000, 500);
  let g = ctx.createLinearGradient(0, 0, 0, 500);
  g.addColorStop(0, "#10152c");
  g.addColorStop(0.7, "#38204c");
  g.addColorStop(1, "#10131e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1000, 500);
  ctx.fillStyle = "#f9a6c5";
  ctx.beginPath();
  ctx.arc(770, 115, 65, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 22; i++) {
    let x = i * 49,
      h = 55 + ((i * 71) % 155);
    ctx.fillStyle = i % 2 ? "#171c34" : "#20233c";
    ctx.fillRect(x, 350 - h, 42, h);
    ctx.fillStyle = "#665078";
    for (let j = 0; j < h - 15; j += 19)
      for (let k = 8; k < 35; k += 13)
        if ((i + j + k) % 3) ctx.fillRect(x + k, 360 - h + j, 4, 7);
  }
  ctx.fillStyle = "#171a28";
  ctx.fillRect(0, 410, 1000, 90);
  ctx.strokeStyle = "#53415e";
  ctx.lineWidth = 1;
  for (let x = -500; x < 1500; x += 100) {
    ctx.beginPath();
    ctx.moveTo(500 + (x - 500) * 0.3, 410);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }
  for (let y of [420, 438, 465, 499]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1000, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#b5ff56";
  ctx.fillRect(0, 408, 1000, 2);
  ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  function person(f) {
    let walk = f.act === "idle" && f.move ? Math.sin(sim * 15) * 17 : 0,
      bob = Math.sin(sim * 5) * 2;
    ctx.fillStyle = "#0007";
    ctx.beginPath();
    ctx.ellipse(f.x, 412, 40, 8, 0, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.translate(f.x, 410 - f.y + bob);
    ctx.scale(f.dir, 1);
    function limb(x, y, x2, y2, w, c) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    let c = f.flash > sim ? "#fff" : f.c;
    limb(-12, -65, -25 + walk, -12, 19, "#202637");
    limb(12, -65, 25 - walk, -12, 19, "#30384b");
    limb(-25 + walk, -12, -13 + walk, -5, 13, c);
    limb(25 - walk, -12, 38 - walk, -5, 13, c);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-27, -125);
    ctx.lineTo(25, -125);
    ctx.lineTo(18, -65);
    ctx.lineTo(-18, -65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#202637";
    ctx.fillRect(-20, -82, 40, 12);
    ctx.fillStyle = "#34394c";
    ctx.fillRect(-20, -161, 40, 34);
    ctx.fillStyle = c;
    ctx.fillRect(-23, -164, 46, 13);
    ctx.fillRect(0, -147, 24, 6);
    limb(-20, -118, -32, -91, 15, "#353b50");
    limb(-32, -91, -10, -98, 13, c);
    let reach = f.act === "punch" ? 83 : f.act === "special" ? 105 : 36;
    limb(20, -118, reach, -105, 17, c);
    ctx.fillStyle = "#e7eaf2";
    ctx.fillRect(reach - 5, -113, 14, 15);
    if (f.act === "kick") limb(12, -65, 112, -79, 22, c);
    if (f.act === "block") {
      ctx.strokeStyle = "#72e8ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(10, -90, 70, -1.2, 1.2);
      ctx.stroke();
    }
    if (f.act === "special") {
      ctx.strokeStyle = c;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(35, -95, 100, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = f.c;
    ctx.font = "bold 12px Syne,Arial";
    ctx.textAlign = "center";
    ctx.fillText(f.act.toUpperCase(), f.x, 225 - f.y);
  }
  person(p);
  person(q);
  for (let a of particles) {
    ctx.globalAlpha = Math.max(0, a.life / 0.35);
    ctx.fillStyle = a.c;
    ctx.fillRect(a.x, a.y, 5, 5);
  }
  ctx.restore();
}
function hud() {
  for (let [i, f] of [
    [1, p],
    [2, q],
  ]) {
    $("hp" + i).textContent = Math.ceil(f.hp);
    $("h" + i).style.width = f.hp + "%";
    $("h" + i).style.background = f.c;
    $("s" + i).style.width = f.st + "%";
    $("s" + i).style.background = f.c;
    $("w" + i).textContent = Array.from({ length: 2 }, (_, j) =>
      j < wins[i - 1] ? "●" : "○",
    ).join(" ");
  }
  $("time").textContent = Math.ceil(time);
  for (let [id, a] of [
    ["cp", "punch"],
    ["ck", "kick"],
    ["cb", "block"],
    ["cs", "special"],
  ])
    $(id).textContent =
      p.cd[a] > sim ? (p.cd[a] - sim).toFixed(1) + "s" : "READY";
  $("stats").textContent =
    `Alpha: ${p.damage} damage / ${p.blocks} blocks · Omega: ${q.damage} damage / ${q.blocks} blocks`;
}
function frame(t) {
  let dt = Math.min(0.035, (t - last) / 1000 || 0);
  last = t;
  if (playing && !paused) {
    sim += dt;
    if (nextRound) {
      if (sim >= nextRound) {
        round++;
        setup();
      }
    } else {
      time = Math.max(0, time - dt);
      if (activeMode === "human") human();
      else ai(p, q);
      ai(q, p);
      update(p, q, dt);
      if (q.hp > 0) update(q, p, dt);
      if (Math.abs(p.x - q.x) < 48) {
        let mid = (p.x + q.x) / 2;
        let sign = p.x <= q.x ? 1 : -1;
        p.x = Math.max(45, Math.min(955, mid - 24 * sign));
        q.x = Math.max(45, Math.min(955, mid + 24 * sign));
      }
      if (!p.hp || !q.hp || time <= 0) endRound();
    }
    for (let a of particles) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.life -= dt;
    }
    particles = particles.filter((a) => a.life > 0);
    shake *= 0.85;
  }
  draw();
  hud();
  requestAnimationFrame(frame);
}
p = fighter(270, colors[a1]);
q = fighter(730, colors[a2]);
requestAnimationFrame(frame);
