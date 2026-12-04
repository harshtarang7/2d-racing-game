import { CyberpunkBackground } from './background.js';
import { Terrain } from './terrain.js';
import { ParticleSystem } from './particles.js';
import { Bike } from './bike.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const hud = document.getElementById('hud');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');

const scoreEl = document.getElementById('scoreValue');
const distanceEl = document.getElementById('distanceValue');
const bestEl = document.getElementById('bestValue');
const speedEl = document.getElementById('speedValue');
const nitroBarEl = document.getElementById('nitroBar');
const nitroPercentEl = document.getElementById('nitroPercent');

const finalScoreEl = document.getElementById('finalScore');
const finalDistanceEl = document.getElementById('finalDistance');
const finalTopSpeedEl = document.getElementById('finalTopSpeed');
const finalBestEl = document.getElementById('finalBest');
const crashReasonEl = document.getElementById('crashReason');

const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const muteBtn = document.getElementById('muteBtn');
const soundOnIcon = document.getElementById('soundOnIcon');
const soundOffIcon = document.getElementById('soundOffIcon');

const background = new CyberpunkBackground();
const terrain = new Terrain();
const particles = new ParticleSystem();
const bike = new Bike();
const audio = new SoundEngine();

let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Game state
let state = 'start'; // 'start' | 'playing' | 'gameover'
let bestScore = Number(localStorage.getItem('neon_apex_best') || 0);
bestEl.textContent = bestScore.toLocaleString();

// Camera state
let camX = 0;
let camY = -120;
let camZoom = 1;
let shake = 0;

// Input state
const keys = new Set();
let jumpQueued = false;

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (!keys.has(e.code)) {
    if (e.code === 'Space') jumpQueued = true;
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyR' && state !== 'start') startRun();
    if ((e.code === 'Space' || e.code === 'Enter') && state === 'start') startRun();
    else if ((e.code === 'Space' || e.code === 'Enter') && state === 'gameover') startRun();
  }
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

function toggleMute() {
  audio.init();
  audio.setMuted(!audio.muted);
  soundOnIcon.classList.toggle('hidden', audio.muted);
  soundOffIcon.classList.toggle('hidden', !audio.muted);
}

muteBtn.addEventListener('click', toggleMute);
startBtn.addEventListener('click', startRun);
restartBtn.addEventListener('click', startRun);

function startRun() {
  audio.init();
  terrain.reset();
  particles.reset();
  bike.reset();

  camX = bike.x - width * 0.25;
  camY = bike.y - height * 0.55;
  camZoom = 1;
  shake = 0;
  jumpQueued = false;

  state = 'playing';
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  hud.classList.remove('hidden');
}

function showGameOver() {
  state = 'gameover';
  audio.updateEngine(0, false, false);
  shake = 14;

  const totalScore = Math.floor(bike.score + bike.distanceMeters * 2);
  if (totalScore > bestScore) {
    bestScore = totalScore;
    localStorage.setItem('neon_apex_best', String(bestScore));
  }

  bestEl.textContent = bestScore.toLocaleString();
  finalScoreEl.textContent = totalScore.toLocaleString();
  finalDistanceEl.textContent = `${bike.distanceMeters}m`;
  finalTopSpeedEl.textContent = `${bike.topSpeedKmh} km/h`;
  finalBestEl.textContent = bestScore.toLocaleString();
  crashReasonEl.textContent = `SYSTEM CRITICAL // ${bike.crashReason}`;

  gameOverScreen.classList.remove('hidden');
}

let lastTime = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 60;

function loop(now) {
  requestAnimationFrame(loop);
  const frameDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  accumulator += frameDt;
  while (accumulator >= FIXED_DT) {
    fixedUpdate(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  render(now / 1000);
}

function fixedUpdate(dt) {
  background.update(dt);

  if (state === 'start') {
    // Gentle idle showcase scroll
    camX += 90 * dt;
    terrain.ensureGenerated(camX + width * 1.5);
    terrain.pruneBefore(camX - 800);
    return;
  }

  const input = {
    throttle: keys.has('KeyW') || keys.has('ArrowUp'),
    brake: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    jumpPressed: jumpQueued,
  };
  jumpQueued = false;

  if (state === 'playing') {
    bike.update(dt, input, terrain, particles, audio);

    if (!bike.alive) {
      showGameOver();
    }

    const speedRatio = Math.min(1, Math.hypot(bike.vx, bike.vy) / 850);
    particles.update(dt, speedRatio);
    audio.updateEngine(speedRatio, bike.isBoosting || bike.boostPadTimer > 0, bike.alive);

    if (bike.isBoosting || bike.boostPadTimer > 0) {
      shake = Math.max(shake, 2.2);
    }

    // Smooth camera look-ahead & speed zoom
    const targetZoom = 1 - speedRatio * 0.14;
    camZoom += (targetZoom - camZoom) * (1 - Math.exp(-2.8 * dt));

    const lookAhead = 140 + speedRatio * 180;
    const targetCamX = bike.x + lookAhead - (width * 0.36) / camZoom;
    const targetCamY = bike.y - (height * 0.54) / camZoom;

    camX += (targetCamX - camX) * (1 - Math.exp(-6.5 * dt));
    camY += (targetCamY - camY) * (1 - Math.exp(-5.0 * dt));

    terrain.ensureGenerated(bike.x + 2600);
    terrain.pruneBefore(bike.x - 1400);

    // Update HUD
    const liveScore = Math.floor(bike.score + bike.distanceMeters * 2);
    scoreEl.textContent = liveScore.toLocaleString();
    distanceEl.innerHTML = `${bike.distanceMeters}<small>m</small>`;
    speedEl.textContent = bike.getSpeedKmh();
    const nitroPct = Math.round(bike.nitro);
    nitroBarEl.style.width = `${nitroPct}%`;
    nitroPercentEl.textContent = `${nitroPct}%`;
  } else if (state === 'gameover') {
    particles.update(dt, 0);
  }

  if (shake > 0) {
    shake = Math.max(0, shake - 28 * dt);
  }
}

function render(time) {
  background.render(ctx, width, height, camX, time);

  ctx.save();
  const shakeX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  const shakeY = shake > 0 ? (Math.random() - 0.5) * shake : 0;

  ctx.scale(camZoom, camZoom);
  ctx.translate(-camX + shakeX, -camY + shakeY);

  terrain.render(ctx, camX, camY, width / camZoom, height / camZoom, time);
  bike.render(ctx);
  particles.renderWorld(ctx);

  ctx.restore();

  particles.renderScreen(ctx, width, height);
}

requestAnimationFrame(loop);
