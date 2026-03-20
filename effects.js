/**
 * effects.js — Canvas-based jutsu animation engine
 *
 * Uses requestAnimationFrame for smooth 60fps rendering.
 * Each jutsu has its own particle / geometry system.
 */

"use strict";

const canvas = document.getElementById("effectCanvas");
const ctx    = canvas.getContext("2d");

// Active particle pools
let particles   = [];
let activeEffect = null;
let animFrameId  = null;
let effectTimer  = null;

// ── Resize canvas to match video wrapper ──────────────────────────────────
function resizeCanvas() {
  const wrap = document.getElementById("videoWrap");
  canvas.width  = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();


// ── Public API ─────────────────────────────────────────────────────────────

/**
 * triggerEffect(gesture, handPos)
 * Called from app.js when a gesture is confirmed.
 * handPos = { x, y, nx, ny } in canvas pixels.
 */
function triggerEffect(gesture, handPos) {
  clearEffects();

  // Determine effect center — if we have hand pos, use it; otherwise center
  const cx = handPos ? (handPos.nx * canvas.width)  : canvas.width  / 2;
  const cy = handPos ? (handPos.ny * canvas.height) : canvas.height / 2;

  activeEffect = gesture;

  switch (gesture) {
    case "rasengan":  spawnRasengan(cx, cy);  break;
    case "chidori":   spawnChidori(cx, cy);   break;
    case "fireball":  spawnFireball(cx, cy);  break;
  }

  // Auto-clear after 3 seconds
  effectTimer = setTimeout(clearEffects, 3000);

  // Start render loop if not running
  if (!animFrameId) {
    renderLoop();
  }
}

function clearEffects() {
  particles   = [];
  activeEffect = null;
  if (effectTimer)  { clearTimeout(effectTimer); effectTimer = null; }
  if (animFrameId)  { cancelAnimationFrame(animFrameId); animFrameId = null; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}


// ── Render loop ────────────────────────────────────────────────────────────

function renderLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Update & draw all particles
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.update();
    p.draw(ctx);
  });

  // Draw persistent effect geometry on top
  drawPersistentEffect();

  if (particles.length > 0 || activeEffect) {
    animFrameId = requestAnimationFrame(renderLoop);
  } else {
    animFrameId = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}


// ── ① RASENGAN — blue rotating energy sphere ──────────────────────────────

let rasengAngle = 0;
let rasengX = 0, rasengY = 0;

function spawnRasengan(cx, cy) {
  rasengX = cx; rasengY = cy; rasengAngle = 0;

  // Burst particles
  for (let i = 0; i < 60; i++) {
    particles.push(new RasengParticle(cx, cy));
  }
}

class RasengParticle {
  constructor(cx, cy) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    this.x    = cx;
    this.y    = cy;
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = 60 + Math.random() * 40;
    this.maxLife = this.life;
    this.size = 2 + Math.random() * 3;
    this.orbitAngle = angle;
    this.orbitR = 30 + Math.random() * 30;
    this.orbitSpeed = (Math.random() - 0.5) * 0.15;
    this.cx = cx; this.cy = cy;
  }
  update() {
    this.life--;
    this.orbitAngle += this.orbitSpeed;
    this.x = this.cx + Math.cos(this.orbitAngle) * this.orbitR;
    this.y = this.cy + Math.sin(this.orbitAngle) * this.orbitR;
    this.orbitR *= 0.998;
  }
  draw(c) {
    const alpha = this.life / this.maxLife;
    c.globalAlpha = alpha * 0.9;
    c.fillStyle = `hsl(${190 + Math.random() * 30}, 100%, ${60 + alpha * 30}%)`;
    c.beginPath();
    c.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  }
}

function drawRasengan() {
  rasengAngle += 0.06;
  const r = 45;

  // Outer glow ring
  const grad = ctx.createRadialGradient(rasengX, rasengY, 0, rasengX, rasengY, r);
  grad.addColorStop(0,   "rgba(0,220,255,0.55)");
  grad.addColorStop(0.5, "rgba(0,180,255,0.25)");
  grad.addColorStop(1,   "rgba(0,100,255,0.00)");
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(rasengX, rasengY, r, 0, Math.PI * 2);
  ctx.fill();

  // Core sphere
  const core = ctx.createRadialGradient(rasengX-8, rasengY-8, 2, rasengX, rasengY, 24);
  core.addColorStop(0,   "#ffffff");
  core.addColorStop(0.3, "#00eeff");
  core.addColorStop(1,   "rgba(0,150,255,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(rasengX, rasengY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Rotating arcs
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 3; i++) {
    const a = rasengAngle + (i * Math.PI * 2) / 3;
    ctx.strokeStyle = "#00eeff";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "#00eeff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(rasengX, rasengY, r * 0.6, a, a + Math.PI * 0.8);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}


// ── ② CHIDORI — yellow/white lightning ─────────────────────────────────────

let chidoriX = 0, chidoriY = 0;

function spawnChidori(cx, cy) {
  chidoriX = cx; chidoriY = cy;

  for (let i = 0; i < 40; i++) {
    particles.push(new ChidoriSpark(cx, cy));
  }
}

class ChidoriSpark {
  constructor(cx, cy) {
    this.x    = cx + (Math.random() - 0.5) * 20;
    this.y    = cy + (Math.random() - 0.5) * 20;
    this.vx   = (Math.random() - 0.5) * 6;
    this.vy   = (Math.random() - 0.5) * 6;
    this.life = 20 + Math.random() * 30;
    this.maxLife = this.life;
    this.len  = 10 + Math.random() * 20;
    this.angle = Math.random() * Math.PI * 2;
  }
  update() {
    this.life--;
    this.x += this.vx * 0.5;
    this.y += this.vy * 0.5;
    this.vx *= 0.92;
    this.vy *= 0.92;
    this.angle += (Math.random() - 0.5) * 0.8;
  }
  draw(c) {
    const alpha = this.life / this.maxLife;
    c.globalAlpha = alpha;
    c.strokeStyle = Math.random() > 0.3 ? "#ffe600" : "#ffffff";
    c.lineWidth = 1 + Math.random();
    c.shadowColor = "#ffe600";
    c.shadowBlur = 6;
    c.beginPath();
    c.moveTo(this.x, this.y);
    // Zig-zag lightning bolt
    const mid = {
      x: this.x + Math.cos(this.angle) * this.len * 0.5 + (Math.random()-0.5)*8,
      y: this.y + Math.sin(this.angle) * this.len * 0.5 + (Math.random()-0.5)*8
    };
    c.lineTo(mid.x, mid.y);
    c.lineTo(
      this.x + Math.cos(this.angle) * this.len,
      this.y + Math.sin(this.angle) * this.len
    );
    c.stroke();
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  }
}

function drawChidori() {
  // Electric aura around hand
  const numBolts = 6;
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < numBolts; i++) {
    drawLightningBolt(
      chidoriX, chidoriY,
      chidoriX + (Math.random() - 0.5) * 80,
      chidoriY + (Math.random() - 0.5) * 80
    );
  }

  // Core glow
  const g = ctx.createRadialGradient(chidoriX, chidoriY, 0, chidoriX, chidoriY, 35);
  g.addColorStop(0, "rgba(255,255,200,0.8)");
  g.addColorStop(0.4, "rgba(255,230,0,0.4)");
  g.addColorStop(1, "rgba(255,200,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(chidoriX, chidoriY, 35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // New sparks continuously
  if (Math.random() > 0.3) {
    for (let i = 0; i < 3; i++) {
      particles.push(new ChidoriSpark(chidoriX, chidoriY));
    }
  }
}

function drawLightningBolt(x1, y1, x2, y2) {
  const segments = 6;
  const dx = (x2 - x1) / segments;
  const dy = (y2 - y1) / segments;
  ctx.strokeStyle = Math.random() > 0.4 ? "#ffe600" : "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "#ffe600";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segments; i++) {
    const px = x1 + dx * i + (Math.random() - 0.5) * 18;
    const py = y1 + dy * i + (Math.random() - 0.5) * 18;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.shadowBlur = 0;
}


// ── ③ FIREBALL — animated fire particles ───────────────────────────────────

let fireX = 0, fireY = 0;

function spawnFireball(cx, cy) {
  fireX = cx; fireY = cy;
  for (let i = 0; i < 80; i++) {
    particles.push(new FireParticle(cx, cy));
  }
}

class FireParticle {
  constructor(cx, cy) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const speed = 1.5 + Math.random() * 3.5;
    this.x    = cx + (Math.random() - 0.5) * 30;
    this.y    = cy + (Math.random() - 0.5) * 10;
    this.vx   = Math.cos(angle) * speed * 0.4;
    this.vy   = Math.sin(angle) * speed - 1;
    this.life = 40 + Math.random() * 40;
    this.maxLife = this.life;
    this.size = 4 + Math.random() * 10;
    this.hue  = 10 + Math.random() * 30;   // orange-red
  }
  update() {
    this.life--;
    this.x += this.vx + (Math.random() - 0.5) * 0.8;
    this.y += this.vy;
    this.vy -= 0.04;   // buoyancy
    this.size *= 0.97;
  }
  draw(c) {
    const alpha = (this.life / this.maxLife);
    c.globalAlpha = alpha * 0.85;
    const sat = 90 + alpha * 10;
    const lum = 40 + (1 - alpha) * 40;
    c.fillStyle = `hsl(${this.hue + (1-alpha)*20}, ${sat}%, ${lum}%)`;
    c.shadowColor = `hsl(${this.hue}, 100%, 50%)`;
    c.shadowBlur = 12;
    c.beginPath();
    c.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  }
}

function drawFireball() {
  // Continuously emit fire particles
  if (Math.random() > 0.1) {
    for (let i = 0; i < 5; i++) {
      particles.push(new FireParticle(fireX, fireY));
    }
  }

  // Ember/base glow
  const g = ctx.createRadialGradient(fireX, fireY, 0, fireX, fireY, 40);
  g.addColorStop(0,   "rgba(255,200,50,0.5)");
  g.addColorStop(0.5, "rgba(255,80,0,0.3)");
  g.addColorStop(1,   "rgba(200,0,0,0)");
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(fireX, fireY, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}


// ── Persistent effect dispatcher ──────────────────────────────────────────

function drawPersistentEffect() {
  if (!activeEffect) return;
  switch (activeEffect) {
    case "rasengan":  drawRasengan(); break;
    case "chidori":   drawChidori();  break;
    case "fireball":  drawFireball(); break;
  }
}


// ── Background starfield (header canvas) ──────────────────────────────────

const bgCanvas = document.getElementById("bgCanvas");
const bgCtx    = bgCanvas.getContext("2d");

function resizeBg() {
  bgCanvas.width  = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeBg);
resizeBg();

const stars = Array.from({ length: 120 }, () => ({
  x: Math.random() * bgCanvas.width,
  y: Math.random() * bgCanvas.height,
  r: Math.random() * 1.2,
  a: Math.random(),
  da: (Math.random() - 0.5) * 0.01,
}));

(function bgLoop() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  stars.forEach(s => {
    s.a = Math.max(0.05, Math.min(1, s.a + s.da));
    if (s.a <= 0.05 || s.a >= 1) s.da *= -1;
    bgCtx.globalAlpha = s.a * 0.4;
    bgCtx.fillStyle = "#a0d4ff";
    bgCtx.beginPath();
    bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    bgCtx.fill();
  });
  bgCtx.globalAlpha = 1;
  requestAnimationFrame(bgLoop);
})();
