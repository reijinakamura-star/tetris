const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const COLORS = [
  null,
  '#00f0f0', // I - cyan
  '#0000f0', // J - blue
  '#f0a000', // L - orange
  '#f0f000', // O - yellow
  '#00f000', // S - green
  '#a000f0', // T - purple
  '#f00000', // Z - red
];

const SHAPES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,0,0],[2,2,2],[0,0,0]],                   // J
  [[0,0,3],[3,3,3],[0,0,0]],                   // L
  [[4,4],[4,4]],                                 // O
  [[0,5,5],[5,5,0],[0,0,0]],                   // S
  [[0,6,0],[6,6,6],[0,0,0]],                   // T
  [[7,7,0],[0,7,7],[0,0,0]],                   // Z
];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');

let board = createBoard();
let piece = null;
let nextPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let gameOver = false;
let paused = false;
let dropInterval = 1000;
let lastDrop = 0;
let animationId = null;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomType() {
  return Math.floor(Math.random() * 7) + 1;
}

function createPiece(type) {
  const shape = SHAPES[type].map(row => [...row]);
  return {
    type,
    shape,
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };
}

function rotate(shape) {
  const rows = shape.length;
  const cols = shape[0].length;
  const rotated = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rotated[c][rows - 1 - r] = shape[r][c];
    }
  }
  return rotated;
}

function collides(board, shape, x, y) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c] === 0) continue;
      const nx = x + c;
      const ny = y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== 0) return true;
    }
  }
  return false;
}

function merge(board, piece) {
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c] === 0) continue;
      const y = piece.y + r;
      const x = piece.x + c;
      if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
        board[y][x] = piece.shape[r][c];
      }
    }
  }
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(cell => cell !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += (points[cleared] || 800) * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 80);
    updateUI();
  }
}

function ghostY() {
  let gy = piece.y;
  while (!collides(board, piece.shape, piece.x, gy + 1)) gy++;
  return gy;
}

function drawBlock(ctx, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  ctx.fillRect(x * size + 1, y * size + 1, 4, size - 2);
}

function drawBoard() {
  ctx.fillStyle = '#0f0f23';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);
    }
  }

  // placed blocks
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== 0) {
        drawBlock(ctx, c, r, COLORS[board[r][c]], BLOCK);
      }
    }
  }

  if (!piece) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c] === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect((piece.x + c) * BLOCK + 1, (gy + r) * BLOCK + 1, BLOCK - 2, BLOCK - 2);
    }
  }

  // current piece
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c] === 0) continue;
      if (piece.y + r < 0) continue;
      drawBlock(ctx, piece.x + c, piece.y + r, COLORS[piece.shape[r][c]], BLOCK);
    }
  }
}

function drawNext() {
  nextCtx.fillStyle = '#16213e';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!nextPiece) return;
  const shape = SHAPES[nextPiece];
  const size = 24;
  const offsetX = (nextCanvas.width - shape[0].length * size) / 2;
  const offsetY = (nextCanvas.height - shape.length * size) / 2;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c] === 0) continue;
      nextCtx.fillStyle = COLORS[shape[r][c]];
      nextCtx.fillRect(offsetX + c * size + 1, offsetY + r * size + 1, size - 2, size - 2);
    }
  }
}

function updateUI() {
  document.getElementById('score').textContent = score;
  document.getElementById('level').textContent = level;
  document.getElementById('lines').textContent = lines;
}

function spawnPiece() {
  const type = nextPiece || randomType();
  nextPiece = randomType();
  piece = createPiece(type);
  drawNext();
  if (collides(board, piece.shape, piece.x, piece.y)) {
    gameOver = true;
    document.getElementById('overlay').classList.remove('hidden');
    document.getElementById('final-score').textContent = `スコア: ${score}`;
  }
}

function drop() {
  if (!collides(board, piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
  } else {
    merge(board, piece);
    clearLines();
    spawnPiece();
  }
}

function hardDrop() {
  while (!collides(board, piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
    score += 2;
  }
  merge(board, piece);
  clearLines();
  updateUI();
  spawnPiece();
}

function moveLeft() {
  if (!collides(board, piece.shape, piece.x - 1, piece.y)) piece.x--;
}

function moveRight() {
  if (!collides(board, piece.shape, piece.x + 1, piece.y)) piece.x++;
}

function rotatePiece() {
  const rotated = rotate(piece.shape);
  // wall kick
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collides(board, rotated, piece.x + kick, piece.y)) {
      piece.shape = rotated;
      piece.x += kick;
      return;
    }
  }
}

function softDrop() {
  if (!collides(board, piece.shape, piece.x, piece.y + 1)) {
    piece.y++;
    score += 1;
    updateUI();
  }
}

function gameLoop(time) {
  if (gameOver) {
    drawBoard();
    return;
  }
  animationId = requestAnimationFrame(gameLoop);
  if (paused) return;
  if (time - lastDrop > dropInterval) {
    drop();
    lastDrop = time;
  }
  drawBoard();
}

function startGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 1000;
  gameOver = false;
  paused = false;
  piece = null;
  nextPiece = null;
  updateUI();
  document.getElementById('overlay').classList.add('hidden');
  spawnPiece();
  if (animationId) cancelAnimationFrame(animationId);
  lastDrop = performance.now();
  animationId = requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', (e) => {
  if (gameOver) return;
  if (e.key === 'p' || e.key === 'P') {
    paused = !paused;
    return;
  }
  if (paused) return;
  switch (e.key) {
    case 'ArrowLeft':  moveLeft(); break;
    case 'ArrowRight': moveRight(); break;
    case 'ArrowDown':  softDrop(); break;
    case 'ArrowUp':    rotatePiece(); break;
    case ' ':          hardDrop(); break;
  }
  if (['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' '].includes(e.key)) {
    e.preventDefault();
  }
});

document.getElementById('restart-btn').addEventListener('click', startGame);

// mobile controls
document.getElementById('btn-left').addEventListener('click', () => { if (!gameOver && !paused) moveLeft(); });
document.getElementById('btn-right').addEventListener('click', () => { if (!gameOver && !paused) moveRight(); });
document.getElementById('btn-down').addEventListener('click', () => { if (!gameOver && !paused) softDrop(); });
document.getElementById('btn-rotate').addEventListener('click', () => { if (!gameOver && !paused) rotatePiece(); });
document.getElementById('btn-drop').addEventListener('click', () => { if (!gameOver && !paused) hardDrop(); });

startGame();
