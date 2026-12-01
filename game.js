/* ============================================================
   Nokia Bounce
   A faithful browser port of the classic Nokia "Bounce" game.

   Core rules (faithful to the original):
   - A ball bounces around a rectangular arena.
   - The player moves a paddle (bar) at the bottom.
   - Each time the ball hits the paddle, the paddle moves
     FASTER (the signature escalating difficulty of Bounce).
   - Numbered levels, each with its own obstacle layout:
     vertical bars / "wires", moving obstacles, and holes the
     ball must pass through.
   - Miss the ball (it falls past the paddle) -> lose a life /
     game over.
   - Score grows with every paddle hit.
   ============================================================ */

"use strict";

/* ----------------------------------------------------------
   1. Canvas setup & Nokia monochrome palette
   ---------------------------------------------------------- */
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Logical (internal) resolution — the classic Nokia screen ratio.
const W = canvas.width;   // 240
const H = canvas.height; // 320

// Monochrome Nokia display palette (green-on-dark, like the
// classic 320x240 monochrome phones).
const COLOR = {
  bg: "#0a1a0f",        // dark unlit screen
  bg2: "#0d2214",       // slightly lighter panel
  fg: "#9fe8b0",        // the "lit" pixel color
  dim: "#3f7a54",       // dimmed lit color
  off: "#12331f",
};

// Pixel grid size for the retro look.
const PX = 4;

// Crisp pixel rendering.
ctx.imageSmoothingEnabled = false;

/* ----------------------------------------------------------
   2. Game constants
   ---------------------------------------------------------- */
const ARENA = {
  x: 12,
  y: 56,      // below the HUD
  w: W - 24,
  h: H - 68,
};

const PADDLE = {
  w: 56,
  h: 8,
  y: ARENA.y + ARENA.h - 14, // sits near the bottom
};

const BALL = {
  r: 6,
};

const START_LIVES = 3;

// High-score persistence.
const HS_KEY = "nokia-bounce-highscore";

/* ----------------------------------------------------------
   3. Game state
   ---------------------------------------------------------- */
const STATE = {
  TITLE: "title",
  LEVEL_INTRO: "levelIntro",
  PLAYING: "playing",
  GAME_OVER: "gameOver",
  PAUSED: "paused",
};

let state = STATE.TITLE;

let score = 0;
let lives = START_LIVES;
let level = 1;
let highScore = 0;

// Ball
let ball = { x: 0, y: 0, vx: 0, vy: 0 };

// Paddle
let paddle = { x: 0, y: PADDLE.y, speed: 0, dir: 1 };

// Paddle auto-speed: the signature "each hit = faster" mechanic.
let paddleAutoSpeed = 0;

// Obstacles for the current level
let obstacles = [];
// Holes (gaps the ball must pass through)
let holes = [];
// Moving obstacles
let movers = [];

// Level intro timer
let introTimer = 0;
let introMax = 150; // frames (~2.5s)

// Ball speed grows over time / per level.
let ballSpeed = 0;
let ballSpeedTarget = 0;

// "Ready" pause after a life is lost.
let readyTimer = 0;

// Input
const keys = { left: false, right: false };
let touchActive = false;
let touchX = 0;

/* ----------------------------------------------------------
   4. Level definitions (faithful to the original layouts)
   ----------------------------------------------------------
   Each level describes:
     - walls: vertical bars (x, top, bottom) — the "wires"
     - holes: gaps in the floor / bars the ball passes through
     - movers: moving obstacles
     - ballSpeed: base ball speed for the level
     - paddleSpeed: base auto paddle speed for the level
   ---------------------------------------------------------- */
const LEVELS = [
  // Level 1 — open, no obstacles (the original's first level).
  {
    ballSpeed: 2.2,
    paddleSpeed: 1.6,
    walls: [],
    holes: [],
    movers: [],
  },
  // Level 2 — a single central vertical bar ("wire").
  {
    ballSpeed: 2.5,
    paddleSpeed: 2.0,
    walls: [
      { x: ARENA.x + ARENA.w * 0.5, top: ARENA.y + 40, bottom: ARENA.y + ARENA.h * 0.62 },
    ],
    holes: [],
    movers: [],
  },
  // Level 3 — multiple vertical bars.
  {
    ballSpeed: 2.8,
    paddleSpeed: 2.4,
    walls: [
      { x: ARENA.x + ARENA.w * 0.32, top: ARENA.y + 30, bottom: ARENA.y + ARENA.h * 0.55 },
      { x: ARENA.x + ARENA.w * 0.68, top: ARENA.y + 70, bottom: ARENA.y + ARENA.h * 0.7 },
    ],
    holes: [],
    movers: [],
  },
  // Level 4 — bars + a moving obstacle.
  {
    ballSpeed: 3.1,
    paddleSpeed: 2.8,
    walls: [
      { x: ARENA.x + ARENA.w * 0.5, top: ARENA.y + 20, bottom: ARENA.y + ARENA.h * 0.5 },
    ],
    holes: [],
    movers: [
      {
        x: ARENA.x + ARENA.w * 0.25,
        y: ARENA.y + ARENA.h * 0.4,
        w: 40,
        h: 8,
        axis: "x",
        range: ARENA.w * 0.5,
        speed: 1.4,
        dir: 1,
        base: ARENA.x + ARENA.w * 0.25,
      },
    ],
  },
  // Level 5 — a hole in the floor the ball must pass through.
  {
    ballSpeed: 3.3,
    paddleSpeed: 3.2,
    walls: [
      { x: ARENA.x + ARENA.w * 0.4, top: ARENA.y + 40, bottom: ARENA.y + ARENA.h * 0.6 },
    ],
    holes: [
      { x: ARENA.x + ARENA.w * 0.62, w: 44 }, // gap in the floor
    ],
    movers: [],
  },
  // Level 6 — two movers + bars.
  {
    ballSpeed: 3.6,
    paddleSpeed: 3.6,
    walls: [
      { x: ARENA.x + ARENA.w * 0.5, top: ARENA.y + 30, bottom: ARENA.y + ARENA.h * 0.55 },
    ],
    holes: [],
    movers: [
      {
        x: ARENA.x + ARENA.w * 0.2,
        y: ARENA.y + ARENA.h * 0.35,
        w: 36,
        h: 8,
        axis: "y",
        range: ARENA.h * 0.4,
        speed: 1.6,
        dir: 1,
        base: ARENA.y + ARENA.h * 0.35,
      },
      {
        x: ARENA.x + ARENA.w * 0.7,
        y: ARENA.y + ARENA.h * 0.6,
        w: 44,
        h: 8,
        axis: "x",
        range: ARENA.w * 0.35,
        speed: 1.8,
        dir: -1,
        base: ARENA.x + ARENA.w * 0.7,
      },
    ],
  },
];

// After the defined levels, generate escalating procedural levels.
function getLevelDef(n) {
  if (n <= LEVELS.length) return LEVELS[n - 1];
  // Procedural: more walls, faster, more movers.
  const extra = n - LEVELS.length;
  const walls = [];
  const movers = [];
  const count = Math.min(2 + extra, 6);
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    walls.push({
      x: ARENA.x + ARENA.w * t,
      top: ARENA.y + 20 + (i % 2) * 40,
      bottom: ARENA.y + ARENA.h * (0.5 + 0.08 * (i % 3)),
    });
  }
  const mCount = Math.min(1 + Math.floor(extra / 2), 3);
  for (let i = 0; i < mCount; i++) {
    const axis = i % 2 === 0 ? "x" : "y";
    movers.push({
      x: ARENA.x + ARENA.w * (0.2 + 0.3 * i),
      y: ARENA.y + ARENA.h * (0.3 + 0.2 * i),
      w: 36 + 8 * i,
      h: 8,
      axis,
      range: axis === "x" ? ARENA.w * 0.4 : ARENA.h * 0.35,
      speed: 1.6 + 0.2 * i,
      dir: i % 2 === 0 ? 1 : -1,
      base: axis === "x" ? ARENA.x + ARENA.w * (0.2 + 0.3 * i) : ARENA.y + ARENA.h * (0.3 + 0.2 * i),
    });
  }
  return {
    ballSpeed: 3.6 + extra * 0.15,
    paddleSpeed: 3.6 + extra * 0.2,
    walls,
    holes: [],
    movers,
  };
}

/* ----------------------------------------------------------
   5. Level setup
   ---------------------------------------------------------- */
function setupLevel(n) {
  const def = getLevelDef(n);
  obstacles = def.walls.map((w) => ({
    x: w.x,
    top: w.top,
    bottom: w.bottom,
    w: 6,
  }));
  holes = def.holes.map((h) => ({
    x: h.x,
    w: h.w,
    y: ARENA.y + ARENA.h, // the floor
  }));
  movers = def.movers.map((m) => ({ ...m }));

  ballSpeed = def.ballSpeed;
  ballSpeedTarget = def.ballSpeed;
  paddleAutoSpeed = def.paddleSpeed;

  // Reset ball to the top-center, moving down.
  resetBall();
  // Reset paddle to center.
  paddle.x = ARENA.x + ARENA.w / 2 - PADDLE.w / 2;
  paddle.dir = Math.random() < 0.5 ? -1 : 1;

  // Reset movers to base position.
  for (const m of movers) {
    if (m.axis === "x") m.x = m.base;
    else m.y = m.base;
  }
}

function resetBall() {
  ball.x = ARENA.x + ARENA.w / 2;
  ball.y = ARENA.y + 30;
  const angle = (Math.random() * 0.6 + 0.2) * Math.PI; // downward-ish
  ball.vx = Math.cos(angle) * ballSpeed * (Math.random() < 0.5 ? -1 : 1);
  ball.vy = Math.sin(angle) * ballSpeed;
}

/* ----------------------------------------------------------
   6. Game flow
   ---------------------------------------------------------- */
function startGame() {
  score = 0;
  lives = START_LIVES;
  level = 1;
  setupLevel(level);
  state = STATE.LEVEL_INTRO;
  introTimer = introMax;
}

function nextLevel() {
  level += 1;
  setupLevel(level);
  state = STATE.LEVEL_INTRO;
  introTimer = introMax;
}

function loseLife() {
  lives -= 1;
  if (lives <= 0) {
    // Game over.
    if (score > highScore) {
      highScore = score;
      saveHighScore();
    }
    state = STATE.GAME_OVER;
  } else {
    // Restart the current level with a short "ready" pause.
    setupLevel(level);
    state = STATE.PLAYING;
    readyTimer = 70;
  }
}

function saveHighScore() {
  try {
    localStorage.setItem(HS_KEY, String(highScore));
  } catch (e) {
    /* storage unavailable — ignore */
  }
}

function loadHighScore() {
  try {
    const v = localStorage.getItem(HS_KEY);
    if (v) highScore = parseInt(v, 10) || 0;
  } catch (e) {
    /* ignore */
  }
}

/* ----------------------------------------------------------
   7. Physics & collision
   ---------------------------------------------------------- */
function updateBall() {
  // Slightly grow ball speed toward target over time.
  if (ballSpeed < ballSpeedTarget) {
    ballSpeed += 0.0008;
  }

  // Normalize velocity to the current speed.
  const mag = Math.hypot(ball.vx, ball.vy);
  if (mag > 0) {
    ball.vx = (ball.vx / mag) * ballSpeed;
    ball.vy = (ball.vy / mag) * ballSpeed;
  }

  // Move.
  ball.x += ball.vx;
  ball.y += ball.vy;

  const r = BALL.r;

  // --- Arena walls ---
  // Left
  if (ball.x - r < ARENA.x) {
    ball.x = ARENA.x + r;
    ball.vx = Math.abs(ball.vx);
  }
  // Right
  if (ball.x + r > ARENA.x + ARENA.w) {
    ball.x = ARENA.x + ARENA.w - r;
    ball.vx = -Math.abs(ball.vx);
  }
  // Top
  if (ball.y - r < ARENA.y) {
    ball.y = ARENA.y + r;
    ball.vy = Math.abs(ball.vy);
  }

  // --- Bottom: the floor, with holes ---
  const floorY = ARENA.y + ARENA.h;
  if (ball.y + r > floorY) {
    // Check if we are inside a hole -> pass through.
    const inHole = holes.some(
      (h) => ball.x > h.x && ball.x < h.x + h.w
    );
    if (!inHole) {
      // The floor is solid: the ball bounces back up.
      // (In the original, the floor is solid and the paddle
      //  is the only thing at the bottom. Missing the paddle
      //  means the ball hits the floor and we lose a life.)
      ball.y = floorY - r;
      ball.vy = -Math.abs(ball.vy);
      // Treat floor contact (not paddle) as a miss.
      onMiss();
    }
    // If in a hole, the ball falls through and is lost.
    else {
      onMiss();
    }
  }

  // --- Vertical wall obstacles ("wires") ---
  for (const o of obstacles) {
    const ow = o.w;
    // Ball intersects the vertical bar's bounding box.
    if (
      ball.x + r > o.x &&
      ball.x - r < o.x + ow &&
      ball.y + r > o.top &&
      ball.y - r < o.bottom
    ) {
      // Determine which side we came from by comparing the
      // ball center to the bar's horizontal center.
      const barCenter = o.x + ow / 2;
      if (ball.x < barCenter) {
        ball.x = o.x - r;
        ball.vx = -Math.abs(ball.vx);
      } else {
        ball.x = o.x + ow + r;
        ball.vx = Math.abs(ball.vx);
      }
    }
  }

  // --- Moving obstacles ---
  for (const m of movers) {
    if (
      ball.x + r > m.x &&
      ball.x - r < m.x + m.w &&
      ball.y + r > m.y &&
      ball.y - r < m.y + m.h
    ) {
      // Simple: bounce based on the closest face.
      const fromLeft = ball.x < m.x + m.w / 2;
      const fromTop = ball.y < m.y + m.h / 2;
      if (Math.abs(ball.x - (m.x + m.w / 2)) > Math.abs(ball.y - (m.y + m.h / 2))) {
        ball.vx = fromLeft ? -Math.abs(ball.vx) : Math.abs(ball.vx);
        ball.x = fromLeft ? m.x - r : m.x + m.w + r;
      } else {
        ball.vy = fromTop ? -Math.abs(ball.vy) : Math.abs(ball.vy);
        ball.y = fromTop ? m.y - r : m.y + m.h + r;
      }
    }
  }

  // --- Paddle collision ---
  if (
    ball.vy > 0 && // moving downward
    ball.y + r >= paddle.y &&
    ball.y + r <= paddle.y + PADDLE.h + Math.abs(ball.vy) &&
    ball.x + r >= paddle.x &&
    ball.x - r <= paddle.x + PADDLE.w
  ) {
    // Bounce up.
    ball.y = paddle.y - r;
    ball.vy = -Math.abs(ball.vy);

    // Spin: the paddle's motion imparts horizontal velocity.
    const rel = (ball.x - (paddle.x + PADDLE.w / 2)) / (PADDLE.w / 2);
    ball.vx += rel * paddleAutoSpeed * paddle.dir * 0.6;

    // Re-normalize.
    const m2 = Math.hypot(ball.vx, ball.vy);
    if (m2 > 0) {
      ball.vx = (ball.vx / m2) * ballSpeed;
      ball.vy = (ball.vy / m2) * ballSpeed;
    }

    onPaddleHit();
  }
}

function onPaddleHit() {
  score += 1;
  // THE signature mechanic: the paddle gets faster with each hit.
  paddleAutoSpeed += 0.12;
}

function onMiss() {
  // Only count once per fall.
  if (state !== STATE.PLAYING) return;
  loseLife();
}

/* ----------------------------------------------------------
   8. Paddle movement
   ---------------------------------------------------------- */
function updatePaddle() {
  if (readyTimer > 0) {
    readyTimer -= 1;
    return; // frozen during the "ready" pause
  }

  // Touch takes priority: follow the finger.
  if (touchActive) {
    paddle.x = touchX - PADDLE.w / 2;
  } else {
    // Keyboard.
    let move = 0;
    if (keys.left) move -= 1;
    if (keys.right) move += 1;
    if (move !== 0) {
      paddle.x += move * (paddleAutoSpeed + 2.5);
      paddle.dir = move;
    } else {
      // Auto-move (the original: the paddle moves on its own
      // and bounces off the walls; the player steers it).
      paddle.x += paddleAutoSpeed * paddle.dir;
    }
  }

  // Clamp to the arena.
  if (paddle.x < ARENA.x) {
    paddle.x = ARENA.x;
    paddle.dir = 1;
  }
  if (paddle.x + PADDLE.w > ARENA.x + ARENA.w) {
    paddle.x = ARENA.x + ARENA.w - PADDLE.w;
    paddle.dir = -1;
  }
}

/* ----------------------------------------------------------
   9. Movers
   ---------------------------------------------------------- */
function updateMovers() {
  for (const m of movers) {
    if (m.axis === "x") {
      m.x += m.speed * m.dir;
      if (m.x < m.base - m.range / 2 || m.x > m.base + m.range / 2) {
        m.dir *= -1;
      }
    } else {
      m.y += m.speed * m.dir;
      if (m.y < m.base - m.range / 2 || m.y > m.base + m.range / 2) {
        m.dir *= -1;
      }
    }
  }
}

/* ----------------------------------------------------------
   10. Update (per frame)
   ---------------------------------------------------------- */
function update() {
  switch (state) {
    case STATE.TITLE:
      break;
    case STATE.LEVEL_INTRO:
      introTimer -= 1;
      if (introTimer <= 0) {
        state = STATE.PLAYING;
        readyTimer = 50;
      }
      break;
    case STATE.PLAYING:
      if (readyTimer <= 0) {
        updateBall();
        updateMovers();
      }
      updatePaddle();
      break;
    case STATE.PAUSED:
      break;
    case STATE.GAME_OVER:
      break;
  }
}

/* ----------------------------------------------------------
   11. Rendering (monochrome Nokia style)
   ---------------------------------------------------------- */
function clear() {
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, W, H);
}

function drawRect(x, y, w, h, color) {
  ctx.fillStyle = color || COLOR.fg;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawText(text, x, y, size, color, align) {
  ctx.fillStyle = color || COLOR.fg;
  ctx.font = `${size}px "Courier New", monospace`;
  ctx.textAlign = align || "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, Math.round(x), Math.round(y));
}

function drawArena() {
  // Arena border.
  ctx.strokeStyle = COLOR.dim;
  ctx.lineWidth = 2;
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

  // Vertical wall obstacles.
  for (const o of obstacles) {
    drawRect(o.x, o.top, o.w, o.bottom - o.top, COLOR.fg);
  }

  // Holes: draw the floor, leaving gaps.
  drawFloor();

  // Movers.
  for (const m of movers) {
    drawRect(m.x, m.y, m.w, m.h, COLOR.fg);
  }
}

function drawFloor() {
  const y = ARENA.y + ARENA.h;
  const h = 4;
  // Draw floor segments, skipping hole gaps.
  let segStart = ARENA.x;
  const sorted = [...holes].sort((a, b) => a.x - b.x);
  for (const hole of sorted) {
    if (hole.x > segStart) {
      drawRect(segStart, y - h, hole.x - segStart, h, COLOR.fg);
    }
    segStart = hole.x + hole.w;
  }
  if (segStart < ARENA.x + ARENA.w) {
    drawRect(segStart, y - h, ARENA.x + ARENA.w - segStart, h, COLOR.fg);
  }
}

function drawBall() {
  ctx.fillStyle = COLOR.fg;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.r, 0, Math.PI * 2);
  ctx.fill();
}

function drawPaddle() {
  drawRect(paddle.x, paddle.y, PADDLE.w, PADDLE.h, COLOR.fg);
}

function drawHUD() {
  // Top bar.
  ctx.fillStyle = COLOR.bg2;
  ctx.fillRect(0, 0, W, ARENA.y);
  drawText(`SCORE ${score}`, 12, 18, 13, COLOR.fg, "left");
  drawText(`LV ${level}`, W / 2, 18, 13, COLOR.fg, "center");
  // Lives as small dots.
  for (let i = 0; i < START_LIVES; i++) {
    ctx.fillStyle = i < lives ? COLOR.fg : COLOR.dim;
    ctx.beginPath();
    ctx.arc(W - 16 - i * 14, 18, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle() {
  clear();
  drawText("NOKIA", W / 2, 70, 20, COLOR.dim);
  drawText("BOUNCE", W / 2, 110, 34, COLOR.fg);
  drawText("THE CLASSIC GAME", W / 2, 145, 11, COLOR.dim);

  drawText(`HIGH  ${highScore}`, W / 2, 190, 14, COLOR.fg);
  drawText("PRESS START", W / 2, 240, 14, COLOR.fg);
  drawText("TO PLAY", W / 2, 262, 14, COLOR.fg);
}

function drawLevelIntro() {
  clear();
  drawText("LEVEL", W / 2, 110, 18, COLOR.dim);
  drawText(String(level), W / 2, 160, 48, COLOR.fg);
  drawText(`SCORE ${score}`, W / 2, 230, 13, COLOR.fg);
  // Progress bar for the intro.
  const barW = 140;
  const barX = (W - barW) / 2;
  drawRect(barX, 270, barW, 8, COLOR.dim);
  const frac = Math.max(0, introTimer / introMax);
  drawRect(barX, 270, barW * frac, 8, COLOR.fg);
}

function drawGame() {
  clear();
  drawHUD();
  drawArena();
  drawBall();
  drawPaddle();
}

function drawGameOver() {
  clear();
  drawText("GAME", W / 2, 100, 26, COLOR.fg);
  drawText("OVER", W / 2, 135, 26, COLOR.fg);
  drawText(`SCORE  ${score}`, W / 2, 185, 15, COLOR.fg);
  if (score >= highScore && score > 0) {
    drawText("NEW HIGH SCORE!", W / 2, 215, 13, COLOR.fg);
  } else {
    drawText(`HIGH   ${highScore}`, W / 2, 215, 13, COLOR.dim);
  }
  drawText("PRESS START", W / 2, 260, 14, COLOR.fg);
}

function drawPaused() {
  drawGame();
  ctx.fillStyle = "rgba(10,26,15,0.7)";
  ctx.fillRect(0, 0, W, H);
  drawText("PAUSED", W / 2, H / 2, 24, COLOR.fg);
}

function render() {
  switch (state) {
    case STATE.TITLE:
      drawTitle();
      break;
    case STATE.LEVEL_INTRO:
      drawLevelIntro();
      break;
    case STATE.PLAYING:
      drawGame();
      break;
    case STATE.PAUSED:
      drawPaused();
      break;
    case STATE.GAME_OVER:
      drawGameOver();
      break;
  }
}

/* ----------------------------------------------------------
   12. Main loop
   ---------------------------------------------------------- */
function frame() {
  update();
  render();
  requestAnimationFrame(frame);
}

/* ----------------------------------------------------------
   13. Input
   ---------------------------------------------------------- */
function handleStart() {
  if (state === STATE.TITLE || state === STATE.GAME_OVER) {
    startGame();
  } else if (state === STATE.PLAYING) {
    state = STATE.PAUSED;
  } else if (state === STATE.PAUSED) {
    state = STATE.PLAYING;
  }
}

function handlePause() {
  if (state === STATE.PLAYING) {
    state = STATE.PAUSED;
  } else if (state === STATE.PAUSED) {
    state = STATE.PLAYING;
  }
}

// Keyboard.
window.addEventListener("keydown", (e) => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") keys.left = true;
  if (k === "ArrowRight" || k === "d" || k === "D") keys.right = true;
  if (k === " " || k === "Enter") {
    e.preventDefault();
    handleStart();
  }
  if (k === "p" || k === "P" || k === "Escape") {
    handlePause();
  }
});
window.addEventListener("keyup", (e) => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") keys.left = false;
  if (k === "ArrowRight" || k === "d" || k === "D") keys.right = false;
});

// Touch — follow the finger's X position.
function canvasXFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const scale = W / rect.width;
  return (clientX - rect.left) * scale;
}

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  touchActive = true;
  touchX = canvasXFromEvent(e);
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  touchX = canvasXFromEvent(e);
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();
  touchActive = false;
}, { passive: false });

// Also allow mouse drag for desktop testing.
let mouseDown = false;
canvas.addEventListener("mousedown", (e) => {
  mouseDown = true;
  touchActive = true;
  touchX = canvasXFromEvent(e);
});
window.addEventListener("mousemove", (e) => {
  if (mouseDown) touchX = canvasXFromEvent(e);
});
window.addEventListener("mouseup", () => {
  mouseDown = false;
  touchActive = false;
});

// Click / tap on the screen to start (when not playing).
canvas.addEventListener("click", () => {
  if (state === STATE.TITLE || state === STATE.GAME_OVER) {
    startGame();
  }
});

// On-screen keypad buttons.
document.querySelectorAll(".key").forEach((btn) => {
  const action = btn.getAttribute("data-key");
  const press = (e) => {
    e.preventDefault();
    if (action === "left") keys.left = true;
    if (action === "right") keys.right = true;
    if (action === "center" || action === "start") handleStart();
    if (action === "pause") handlePause();
  };
  const release = (e) => {
    e.preventDefault();
    if (action === "left") keys.left = false;
    if (action === "right") keys.right = false;
  };
  btn.addEventListener("touchstart", press, { passive: false });
  btn.addEventListener("touchend", release, { passive: false });
  btn.addEventListener("mousedown", press);
  btn.addEventListener("mouseup", release);
});

// Prevent the whole page from scrolling on touch.
document.body.addEventListener("touchmove", (e) => {
  e.preventDefault();
}, { passive: false });

/* ----------------------------------------------------------
   14. Boot
   ---------------------------------------------------------- */
loadHighScore();
// Pre-populate the first level so the title screen looks right.
setupLevel(1);
requestAnimationFrame(frame);
