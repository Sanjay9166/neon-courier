const canvas = document.querySelector("#game-canvas");
const ctx = canvas.getContext("2d");

const ui = {
  overlay: document.querySelector("#screen-overlay"),
  overlayKicker: document.querySelector("#overlay-kicker"),
  overlayTitle: document.querySelector("#overlay-title"),
  overlayCopy: document.querySelector("#overlay-copy"),
  overlayButton: document.querySelector("#overlay-button"),
  startButton: document.querySelector("#start-button"),
  pauseButton: document.querySelector("#pause-button"),
  score: document.querySelector("#score-value"),
  best: document.querySelector("#best-value"),
  lives: document.querySelector("#lives-value"),
  level: document.querySelector("#level-value"),
  levelBar: document.querySelector("#level-bar"),
};

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const held = new Set();
const stars = Array.from({ length: 90 }, (_, index) => ({
  x: (index * 127.17) % WIDTH,
  y: (index * 83.31) % HEIGHT,
  size: (index % 4) * 0.35 + 0.35,
  alpha: (index % 5) * 0.09 + 0.13,
}));

let state = "ready";
let player;
let drones = [];
let cores = [];
let particles = [];
let score = 0;
let lives = 3;
let best = readBest();
let elapsed = 0;
let gridOffset = 0;
let droneTimer = 0;
let coreTimer = 0;
let lastFrame = 0;
let hudTimer = 0;
let invulnerable = 0;
let screenShake = 0;

function readBest() {
  try {
    return Number(localStorage.getItem("neon-courier-best") || 0);
  } catch {
    return 0;
  }
}

function writeBest() {
  try {
    localStorage.setItem("neon-courier-best", String(best));
  } catch {
    // The game remains playable when browser storage is unavailable.
  }
}

function beginRun() {
  score = 0;
  lives = 3;
  elapsed = 0;
  droneTimer = 0.5;
  coreTimer = 1.1;
  invulnerable = 0;
  screenShake = 0;
  drones = [];
  cores = [];
  particles = [];
  player = { x: WIDTH / 2, y: HEIGHT - 84, radius: 15, speed: 345, tilt: 0 };
  state = "running";
  ui.overlay.classList.add("is-hidden");
  ui.pauseButton.disabled = false;
  ui.pauseButton.innerHTML = 'Pause <span class="keycap keycap-small">SPACE</span>';
  ui.startButton.innerHTML = 'Restart <span aria-hidden="true">↻</span>';
  updateHud(true);
}

function pauseRun() {
  if (state === "running") {
    state = "paused";
    showOverlay("SIGNAL PAUSED", "Take a breath.<br /><span>The grid can wait.</span>", "Press space or tap resume when you’re ready.", "Resume run →");
    ui.pauseButton.innerHTML = 'Resume <span class="keycap keycap-small">SPACE</span>';
  } else if (state === "paused") {
    state = "running";
    ui.overlay.classList.add("is-hidden");
    ui.pauseButton.innerHTML = 'Pause <span class="keycap keycap-small">SPACE</span>';
  }
}

function showOverlay(kicker, title, copy, buttonText) {
  ui.overlayKicker.textContent = kicker;
  ui.overlayTitle.innerHTML = title;
  ui.overlayCopy.textContent = copy;
  ui.overlayButton.innerHTML = `${buttonText} <span aria-hidden="true">→</span>`;
  ui.overlay.classList.remove("is-hidden");
}

function endRun() {
  state = "gameover";
  ui.pauseButton.disabled = true;
  ui.startButton.innerHTML = 'Play again <span aria-hidden="true">↻</span>';
  showOverlay("RUN COMPLETE", `Signal lost.<br /><span>${String(Math.floor(score)).padStart(4, "0")} points</span>`, "The city grid got the better of you this time. Take another run?", "Run it back");
  burst(player.x, player.y, "#ff5975", 24);
}

function updateHud(force = false) {
  if (!force && hudTimer < 0.09) return;
  hudTimer = 0;
  ui.score.textContent = String(Math.floor(score)).padStart(4, "0");
  ui.best.textContent = String(best).padStart(4, "0");
  ui.lives.textContent = `${"♥ ".repeat(Math.max(0, lives))}${"· ".repeat(3 - Math.max(0, lives))}`.trim();
  ui.lives.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"}`);
  const level = Math.floor(elapsed / 14) + 1;
  const label = level < 3 ? "LOW" : level < 6 ? "RISING" : "CRITICAL";
  ui.level.innerHTML = `${String(level).padStart(2, "0")} <i>/ ${label}</i>`;
  ui.levelBar.style.width = `${Math.min(100, 12 + ((level - 1) % 5) * 18)}%`;
}

function spawnDrone() {
  const radius = 13 + Math.random() * 5;
  drones.push({
    x: 34 + Math.random() * (WIDTH - 68),
    y: -30,
    radius,
    phase: Math.random() * Math.PI * 2,
    drift: (Math.random() - 0.5) * 38,
  });
}

function spawnCore() {
  cores.push({
    x: 34 + Math.random() * (WIDTH - 68),
    y: -20,
    radius: 10,
    spin: Math.random() * Math.PI,
  });
}

function burst(x, y, color, amount = 12) {
  for (let i = 0; i < amount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 190;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.55,
      maxLife: 0.9,
      size: 1.4 + Math.random() * 3,
      color,
    });
  }
}

function collides(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const reach = a.radius + b.radius;
  return dx * dx + dy * dy < reach * reach;
}

function update(dt) {
  elapsed += dt;
  gridOffset = (gridOffset + dt * (100 + Math.min(170, elapsed * 7))) % 42;
  hudTimer += dt;
  invulnerable = Math.max(0, invulnerable - dt);
  screenShake = Math.max(0, screenShake - dt * 30);

  const dx = Number(held.has("right")) - Number(held.has("left"));
  const dy = Number(held.has("down")) - Number(held.has("up"));
  const length = Math.hypot(dx, dy) || 1;
  player.x += (dx / length) * player.speed * dt;
  player.y += (dy / length) * player.speed * dt;
  player.x = clamp(player.x, 28, WIDTH - 28);
  player.y = clamp(player.y, 40, HEIGHT - 36);
  player.tilt += (dx * 0.23 - player.tilt) * Math.min(1, dt * 8);

  const speed = 190 + Math.min(205, elapsed * 5.4);
  const droneGap = Math.max(0.36, 0.98 - elapsed * 0.009);
  droneTimer -= dt;
  coreTimer -= dt;
  if (droneTimer <= 0) {
    spawnDrone();
    droneTimer = droneGap * (0.78 + Math.random() * 0.42);
  }
  if (coreTimer <= 0) {
    spawnCore();
    coreTimer = 1.1 + Math.random() * 1.25;
  }

  for (let i = drones.length - 1; i >= 0; i -= 1) {
    const drone = drones[i];
    drone.y += speed * dt;
    drone.x += Math.sin(elapsed * 2.1 + drone.phase) * drone.drift * dt;
    if (drone.y > HEIGHT + 30) {
      drones.splice(i, 1);
      continue;
    }
    if (invulnerable <= 0 && collides(player, drone)) {
      drones.splice(i, 1);
      lives -= 1;
      invulnerable = 1.05;
      screenShake = 8;
      burst(player.x, player.y, "#ff5975", 17);
      updateHud(true);
      if (lives <= 0) endRun();
    }
  }

  for (let i = cores.length - 1; i >= 0; i -= 1) {
    const core = cores[i];
    core.y += speed * 0.82 * dt;
    core.spin += dt * 3;
    if (core.y > HEIGHT + 20) {
      cores.splice(i, 1);
      continue;
    }
    if (collides(player, core)) {
      cores.splice(i, 1);
      score += 25;
      burst(core.x, core.y, "#63f5db", 10);
      updateHud(true);
    }
  }

  score += dt * 2.2;
  const wholeScore = Math.floor(score);
  if (wholeScore > best) {
    best = wholeScore;
    writeBest();
  }
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.985;
    particle.vy *= 0.985;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(i, 1);
  }
  updateHud();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#091322");
  sky.addColorStop(0.52, "#0a1421");
  sky.addColorStop(1, "#101522");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(WIDTH * 0.52, HEIGHT * 0.48, 8, WIDTH * 0.52, HEIGHT * 0.48, 430);
  glow.addColorStop(0, "rgba(38, 120, 137, .14)");
  glow.addColorStop(1, "rgba(38, 120, 137, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const star of stars) {
    ctx.fillStyle = `rgba(167, 207, 222, ${star.alpha})`;
    ctx.fillRect(star.x, (star.y + gridOffset * 0.2) % HEIGHT, star.size, star.size);
  }

  ctx.save();
  ctx.strokeStyle = "rgba(91, 153, 170, .105)";
  ctx.lineWidth = 1;
  const horizon = HEIGHT * 0.38;
  for (let x = -WIDTH; x <= WIDTH * 2; x += 58) {
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 + (x - WIDTH / 2) * 0.12, horizon);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = horizon + (gridOffset % 42); y < HEIGHT; y += 42) {
    const t = (y - horizon) / (HEIGHT - horizon);
    ctx.globalAlpha = 0.25 + t * 0.7;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "rgba(89, 234, 224, .12)";
  ctx.fillRect(18, 0, 1, HEIGHT);
  ctx.fillRect(WIDTH - 19, 0, 1, HEIGHT);
  ctx.fillStyle = "rgba(99, 245, 219, .35)";
  ctx.fillRect(15, HEIGHT * 0.58, 6, 2);
  ctx.fillRect(WIDTH - 21, HEIGHT * 0.31, 6, 2);
}

function drawCore(core) {
  ctx.save();
  ctx.translate(core.x, core.y);
  ctx.rotate(core.spin);
  ctx.shadowColor = "#63f5db";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "rgba(99,245,219,.12)";
  ctx.strokeStyle = "#63f5db";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c4fff5";
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

function drawDrone(drone) {
  ctx.save();
  ctx.translate(drone.x, drone.y);
  ctx.shadowColor = "#ff5975";
  ctx.shadowBlur = 17;
  ctx.fillStyle = "rgba(255,89,117,.12)";
  ctx.strokeStyle = "#ff5975";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -drone.radius);
  ctx.lineTo(drone.radius * 0.84, -drone.radius * 0.35);
  ctx.lineTo(drone.radius, drone.radius * 0.5);
  ctx.lineTo(drone.radius * 0.45, drone.radius * 0.78);
  ctx.lineTo(-drone.radius * 0.45, drone.radius * 0.78);
  ctx.lineTo(-drone.radius, drone.radius * 0.5);
  ctx.lineTo(-drone.radius * 0.84, -drone.radius * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ff9aaa";
  ctx.fillRect(-4, -2, 8, 3);
  ctx.globalAlpha = 0.75;
  ctx.fillRect(-drone.radius - 7, 1, 5, 2);
  ctx.fillRect(drone.radius + 2, 1, 5, 2);
  ctx.restore();
}

function drawPlayer() {
  if (!player) return;
  if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.tilt);
  ctx.shadowColor = "#63f5db";
  ctx.shadowBlur = 21;
  ctx.fillStyle = "rgba(99,245,219,.15)";
  ctx.strokeStyle = "#63f5db";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(16, 9);
  ctx.lineTo(0, 5);
  ctx.lineTo(-16, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#e6fff9";
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(4, 1);
  ctx.lineTo(-4, 1);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "#75a4ff";
  ctx.fillStyle = "#aebdff";
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(-5, 9);
  ctx.lineTo(5, 9);
  ctx.lineTo(0, 17 + Math.random() * 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 9;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function render() {
  ctx.save();
  if (screenShake > 0) {
    ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
  }
  drawBackground();
  for (const core of cores) drawCore(core);
  for (const drone of drones) drawDrone(drone);
  drawParticles();
  drawPlayer();
  ctx.restore();

  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.2, WIDTH / 2, HEIGHT / 2, WIDTH * 0.64);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,.23)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000 || 0, 0.035);
  lastFrame = now;
  if (state === "running") update(dt);
  else {
    gridOffset = (gridOffset + dt * 22) % 42;
    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
  }
  render();
  requestAnimationFrame(frame);
}

function keyToDirection(key) {
  const normalized = key.toLowerCase();
  if (normalized === "arrowleft" || normalized === "a") return "left";
  if (normalized === "arrowright" || normalized === "d") return "right";
  if (normalized === "arrowup" || normalized === "w") return "up";
  if (normalized === "arrowdown" || normalized === "s") return "down";
  return null;
}

window.addEventListener("keydown", (event) => {
  const direction = keyToDirection(event.key);
  if (direction) {
    event.preventDefault();
    held.add(direction);
  }
  if (event.code === "Space") {
    event.preventDefault();
    if (state === "running" || state === "paused") pauseRun();
  }
  if (event.key === "Enter" && ["ready", "gameover"].includes(state)) beginRun();
});

window.addEventListener("keyup", (event) => {
  const direction = keyToDirection(event.key);
  if (direction) held.delete(direction);
});

window.addEventListener("blur", () => held.clear());

for (const button of document.querySelectorAll(".touch-button")) {
  const direction = button.dataset.key;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    held.add(direction);
  });
  const release = () => held.delete(direction);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

// Long press par browser ka menu/selection band karo
for (const area of document.querySelectorAll(".touch-controls, .canvas-wrap")) {
  for (const type of ["contextmenu", "selectstart", "dragstart"]) {
    area.addEventListener(type, (event) => event.preventDefault());
  }
}

// iOS long-press selection rokne ke liye touch ka default action band karo
for (const button of document.querySelectorAll(".touch-button")) {
  for (const type of ["touchstart", "touchmove", "touchend"]) {
    button.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}

ui.overlayButton.addEventListener("click", () => {
  if (state === "paused") pauseRun();
  else beginRun();
});
ui.startButton.addEventListener("click", beginRun);
ui.pauseButton.addEventListener("click", pauseRun);

ui.best.textContent = String(best).padStart(4, "0");
updateHud(true);
requestAnimationFrame(frame);
