const side = 20;
const speed = { easy: 190, normal: 125, hard: 80 };
const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const keys = {
  arrowup: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left',
  arrowright: 'right', d: 'right',
};

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const cell = canvas.width / side;
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const play = document.querySelector('#play');
const pause = document.querySelector('#pause');
const sound = document.querySelector('#sound');
const score = document.querySelector('#score');
const best = document.querySelector('#best');
const fruitCount = document.querySelector('#fruit-count');
const status = document.querySelector('#status');
const levels = document.querySelectorAll('[data-level]');
const modeButtons = document.querySelectorAll('[data-mode]');
const modeRules = document.querySelector('#mode-rules');
const modes = {
  classic: { bestKey: 'snake-arcade-best', rules: 'Hitting a wall ends the run.' },
  wrap: { bestKey: 'snake-arcade-best-wrap', rules: 'Cross edges freely. Every fifth fruit earns 3 points.' },
  obstacles: { bestKey: 'snake-arcade-best-obstacles', rules: 'Dodge the blocks and stay inside the board.' },
  daily: { bestKey: 'snake-arcade-best-daily', rules: 'Fixed speed and repeatable food placements.' },
};
const obstacleLayout = [
  [5, 4], [5, 5], [5, 6], [6, 6], [7, 6],
  [14, 4], [14, 5], [14, 6],
  [16, 9], [16, 10], [16, 11], [16, 12],
  [4, 13], [5, 13], [6, 13], [6, 14], [6, 15],
  [11, 15], [12, 15], [13, 15], [13, 16],
];
const obstacleCells = new Set(obstacleLayout.map(([x, y]) => y * side + x));
const highScores = {};
const soundKey = 'snake-arcade-sound';
let soundEnabled = false;
let audio;

try {
  soundEnabled = localStorage.getItem(soundKey) === 'on';
} catch {
  // The sound setting can still be changed for this session.
}
sound.setAttribute('aria-pressed', String(soundEnabled));

function activateAudio() {
  if (!soundEnabled || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    // Gameplay remains available if audio output is blocked.
  }
}

function playTone(frequency, duration) {
  if (!soundEnabled || audio?.state !== 'running') return;
  const note = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  note.type = 'triangle';
  note.frequency.value = frequency;
  volume.gain.setValueAtTime(0.08, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
  note.connect(volume).connect(audio.destination);
  note.start(now);
  note.stop(now + duration);
}

function readBest(key) {
  try {
    const stored = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(stored) && stored > 0) return stored;
  } catch {
    // Scores are still tracked for the current session.
  }
  return 0;
}

let level = 'normal';
let mode = 'classic';
let phase = 'ready';
let resumePhase = 'running';
let snake;
let food;
let direction;
let nextDirection;
let points;
let fruitEaten;
let swipe;
let timer;
let bestKey;
let dailySeed;

function runSpeed() {
  return speed[mode === 'daily' ? 'normal' : level];
}

function nextFoodRoll() {
  if (mode !== 'daily') return Math.random();
  // A seeded 32-bit generator gives identical rolls for the same UTC date.
  dailySeed = (Math.imul(dailySeed, 1664525) + 1013904223) >>> 0;
  return dailySeed / 2 ** 32;
}

function resetBoard() {
  snake = [[10, 10], [9, 10], [8, 10]];
  direction = vectors.right;
  nextDirection = null;
  points = 0;
  fruitEaten = 0;
  food = [14, 10];
  bestKey = modes[mode].bestKey;
  if (mode === 'daily') {
    const day = new Date().toISOString().slice(0, 10);
    dailySeed = Math.imul(Number(day.replaceAll('-', '')), 0x9e3779b1) >>> 0;
    bestKey += '-' + day;
    modeRules.textContent = `${day} UTC · ${modes.daily.rules}`;
  }
  highScores[bestKey] = Math.max(highScores[bestKey] ?? 0, readBest(bestKey));
}

function isBonusFruit() {
  return mode === 'wrap' && (fruitEaten + 1) % 5 === 0;
}

function draw() {
  ctx.fillStyle = '#131d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#243626';
  ctx.beginPath();
  for (let i = 1; i < side; i += 1) {
    const offset = i * cell + 0.5;
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset, canvas.height);
    ctx.moveTo(0, offset);
    ctx.lineTo(canvas.width, offset);
  }
  ctx.stroke();

  if (mode === 'obstacles') {
    ctx.fillStyle = '#9bafaa';
    ctx.beginPath();
    for (const [x, y] of obstacleLayout) {
      ctx.roundRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4, 3);
    }
    ctx.fill();
  }

  if (food) {
    ctx.fillStyle = isBonusFruit() ? '#ffd460' : '#fa896e';
    ctx.beginPath();
    const x = (food[0] + 0.5) * cell;
    const y = (food[1] + 0.5) * cell;
    if (isBonusFruit()) {
      const radius = cell * 0.36;
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
    } else {
      ctx.arc(x, y, cell * 0.29, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  snake.forEach(([x, y], index) => {
    ctx.fillStyle = index === 0 ? '#d7ff8e' : '#85b34e';
    ctx.beginPath();
    ctx.roundRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4, 4);
    ctx.fill();
  });

  score.textContent = String(points).padStart(2, '0');
  best.textContent = String(highScores[bestKey]).padStart(2, '0');
  fruitCount.textContent = String(fruitEaten).padStart(2, '0');
}

function setPhase(next) {
  clearInterval(timer);
  phase = next;
  swipe = null;
  const labels = {
    ready: ['Ready', 'Ready to play?', 'Play game'],
    running: ['Playing'],
    countdown: ['Get ready', '3'],
    paused: ['Paused', 'Game paused', 'Resume'],
    over: ['Game over', 'Game over', 'Play again'],
    won: ['Board cleared', 'Board cleared!', 'Play again'],
  };
  const [label, title, action] = labels[phase];
  status.textContent = label;
  overlay.hidden = phase === 'running';
  overlay.dataset.phase = phase;
  play.hidden = phase === 'countdown';
  pause.disabled = !['running', 'countdown', 'paused'].includes(phase);
  pause.textContent = phase === 'paused' ? 'Resume' : 'Pause';
  if (phase === 'running') {
    timer = setInterval(tick, runSpeed());
  } else {
    message.textContent = title;
    if (action) play.firstChild.textContent = action + ' ';
  }
  if (phase === 'countdown') {
    let remaining = 3;
    timer = setInterval(() => {
      remaining -= 1;
      if (remaining === 0) {
        setPhase('running');
        playTone(660, 0.12);
      } else {
        message.textContent = String(remaining);
        playTone(420, 0.08);
      }
    }, 1000);
  }
}

function start() {
  activateAudio();
  resetBoard();
  draw();
  canvas.focus({ preventScroll: true });
  setPhase('countdown');
}

function togglePlay() {
  if (phase === 'running' || phase === 'countdown') {
    resumePhase = phase;
    setPhase('paused');
  } else if (phase === 'paused') {
    activateAudio();
    canvas.focus({ preventScroll: true });
    setPhase(resumePhase);
  } else {
    start();
  }
}

function pickFood() {
  const occupied = new Set(snake.map(([x, y]) => y * side + x));
  const free = [];
  for (let i = 0; i < side * side; i += 1) {
    if (!occupied.has(i) && !(mode === 'obstacles' && obstacleCells.has(i))) free.push(i);
  }
  if (free.length === 0) return null;
  const index = free[Math.floor(nextFoodRoll() * free.length)];
  return [index % side, Math.floor(index / side)];
}

function tick() {
  direction = nextDirection ?? direction;
  nextDirection = null;
  const [x, y] = snake[0];
  const next = [x + direction[0], y + direction[1]];
  if (mode === 'wrap') {
    next[0] = (next[0] + side) % side;
    next[1] = (next[1] + side) % side;
  }
  const [nx, ny] = next;
  const eating = food && nx === food[0] && ny === food[1];
  // The last tail cell clears on this tick unless the snake grows.
  const body = eating ? snake : snake.slice(0, -1);
  const hitObstacle = mode === 'obstacles' && obstacleCells.has(ny * side + nx);
  if (nx < 0 || nx >= side || ny < 0 || ny >= side || hitObstacle || body.some(([a, b]) => a === nx && b === ny)) {
    setPhase('over');
    playTone(180, 0.28);
    return;
  }

  snake.unshift(next);
  if (eating) {
    const bonus = isBonusFruit();
    points += bonus ? 3 : 1;
    playTone(bonus ? 1000 : 740, 0.12);
    fruitEaten += 1;
    if (points > highScores[bestKey]) {
      highScores[bestKey] = Math.max(points, readBest(bestKey));
      try {
        localStorage.setItem(bestKey, String(highScores[bestKey]));
      } catch {
        // The in-memory best score still updates.
      }
    }
    food = pickFood();
    if (!food) setPhase('won');
  } else {
    snake.pop();
  }
  draw();
}

function steer(name) {
  const vector = vectors[name];
  if (phase !== 'running' || nextDirection) return;
  if (vector[0] * direction[0] + vector[1] * direction[1] === 0) {
    nextDirection = vector;
  }
}

sound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  sound.setAttribute('aria-pressed', String(soundEnabled));
  try {
    localStorage.setItem(soundKey, soundEnabled ? 'on' : 'off');
  } catch {
    // Keep the current setting when storage is unavailable.
  }
  activateAudio();
});
play.addEventListener('click', togglePlay);
pause.addEventListener('click', togglePlay);
document.querySelector('#restart').addEventListener('click', start);
for (const button of modeButtons) {
  button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    for (const choice of modeButtons) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    modeRules.textContent = modes[mode].rules;
    for (const choice of levels) {
      choice.disabled = mode === 'daily';
      const visibleLevel = mode === 'daily' ? 'normal' : level;
      choice.setAttribute('aria-pressed', String(choice.dataset.level === visibleLevel));
    }
    resetBoard();
    draw();
    setPhase('ready');
  });
}
for (const button of levels) {
  button.addEventListener('click', () => {
    level = button.dataset.level;
    for (const choice of levels) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    if (phase === 'running') setPhase('running');
  });
}
for (const button of document.querySelectorAll('[data-direction]')) {
  button.addEventListener('click', () => steer(button.dataset.direction));
}
canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary || phase !== 'running') return;
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointerup', (event) => {
  if (swipe?.id !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 'right' : 'left');
  else steer(dy > 0 ? 'down' : 'up');
});
canvas.addEventListener('lostpointercapture', (event) => {
  if (swipe?.id === event.pointerId) swipe = null;
});
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (key === 'r' && !event.repeat) {
    start();
    return;
  }
  const name = keys[key];
  if (name) {
    if (phase === 'running') event.preventDefault();
    steer(name);
  } else if (event.code === 'Space' && !event.target.closest('button, a')) {
    event.preventDefault();
    if (!event.repeat) togglePlay();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (phase === 'running' || phase === 'countdown')) togglePlay();
});

resetBoard();
draw();
