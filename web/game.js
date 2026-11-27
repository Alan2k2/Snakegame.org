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
const score = document.querySelector('#score');
const best = document.querySelector('#best');
const status = document.querySelector('#status');
const levels = document.querySelectorAll('[data-level]');
const bestKey = 'snake-arcade-best';

let level = 'normal';
let phase = 'ready';
let snake;
let food;
let direction;
let nextDirection;
let points;
let timer;
let highScore = 0;

try {
  const stored = Number(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(stored) && stored > 0) highScore = stored;
} catch {
  // The game can keep the score for this session if storage is unavailable.
}

function resetBoard() {
  snake = [[10, 10], [9, 10], [8, 10]];
  direction = vectors.right;
  nextDirection = null;
  points = 0;
  food = [14, 10];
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

  if (food) {
    ctx.fillStyle = '#fa896e';
    ctx.beginPath();
    ctx.arc((food[0] + 0.5) * cell, (food[1] + 0.5) * cell, cell * 0.29, 0, Math.PI * 2);
    ctx.fill();
  }

  snake.forEach(([x, y], index) => {
    ctx.fillStyle = index === 0 ? '#d7ff8e' : '#85b34e';
    ctx.beginPath();
    ctx.roundRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4, 4);
    ctx.fill();
  });

  score.textContent = String(points).padStart(2, '0');
  best.textContent = String(highScore).padStart(2, '0');
}

function setPhase(next) {
  clearInterval(timer);
  phase = next;
  const labels = {
    ready: ['Ready', 'Ready to play?', 'Play game'],
    running: ['Playing'],
    paused: ['Paused', 'Game paused', 'Resume'],
    over: ['Game over', 'Game over', 'Play again'],
    won: ['Board cleared', 'Board cleared!', 'Play again'],
  };
  const [label, title, action] = labels[phase];
  status.textContent = label;
  overlay.hidden = phase === 'running';
  pause.disabled = phase !== 'running' && phase !== 'paused';
  pause.textContent = phase === 'paused' ? 'Resume' : 'Pause';
  if (phase === 'running') {
    timer = setInterval(tick, speed[level]);
  } else {
    message.textContent = title;
    play.firstChild.textContent = action + ' ';
  }
}

function start() {
  resetBoard();
  draw();
  setPhase('running');
}

function togglePlay() {
  if (phase === 'running') setPhase('paused');
  else if (phase === 'paused') setPhase('running');
  else start();
}

function pickFood() {
  const occupied = new Set(snake.map(([x, y]) => y * side + x));
  const free = [];
  for (let i = 0; i < side * side; i += 1) {
    if (!occupied.has(i)) free.push(i);
  }
  if (free.length === 0) return null;
  const index = free[Math.floor(Math.random() * free.length)];
  return [index % side, Math.floor(index / side)];
}

function tick() {
  direction = nextDirection ?? direction;
  nextDirection = null;
  const [x, y] = snake[0];
  const next = [x + direction[0], y + direction[1]];
  const [nx, ny] = next;
  const eating = food && nx === food[0] && ny === food[1];
  // The last tail cell clears on this tick unless the snake grows.
  const body = eating ? snake : snake.slice(0, -1);
  if (nx < 0 || nx >= side || ny < 0 || ny >= side || body.some(([a, b]) => a === nx && b === ny)) {
    setPhase('over');
    return;
  }

  snake.unshift(next);
  if (eating) {
    points += 1;
    if (points > highScore) {
      highScore = points;
      try {
        localStorage.setItem(bestKey, String(highScore));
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

play.addEventListener('click', togglePlay);
pause.addEventListener('click', togglePlay);
document.querySelector('#restart').addEventListener('click', start);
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
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const name = keys[event.key.toLowerCase()];
  if (name) {
    if (phase === 'running') event.preventDefault();
    steer(name);
  } else if (event.code === 'Space' && !event.target.closest('button, a')) {
    event.preventDefault();
    if (!event.repeat) togglePlay();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'running') setPhase('paused');
});

resetBoard();
draw();
