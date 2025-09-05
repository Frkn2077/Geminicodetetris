const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextContext = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const linesElement = document.getElementById('lines');
const timeElement = document.getElementById('time');
const startButton = document.getElementById('start-button');
const restartButton = document.getElementById('restart-button');
const themeButton = document.getElementById('theme-button');
const gameOverScreen = document.getElementById('game-over');

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 24;

context.canvas.width = COLS * BLOCK_SIZE;
context.canvas.height = ROWS * BLOCK_SIZE;
context.scale(BLOCK_SIZE, BLOCK_SIZE);

nextContext.canvas.width = 5 * BLOCK_SIZE;
nextContext.canvas.height = 5 * BLOCK_SIZE;
nextContext.scale(BLOCK_SIZE, BLOCK_SIZE);

const COLORS = {
    'T': '#ae81ff',
    'O': '#f92672',
    'L': '#a6e22e',
    'J': '#66d9ef',
    'I': '#fd971f',
    'S': '#e6db74',
    'Z': '#ff6188'
};

const SHAPES = {
    'T': [[1, 1, 1], [0, 1, 0]],
    'O': [[1, 1], [1, 1]],
    'L': [[0, 0, 1], [1, 1, 1]],
    'J': [[1, 0, 0], [1, 1, 1]],
    'I': [[1, 1, 1, 1]],
    'S': [[0, 1, 1], [1, 1, 0]],
    'Z': [[1, 1, 0], [0, 1, 1]]
};

let board = createBoard();
let player = {
    pos: { x: 0, y: 0 },
    matrix: null,
    type: null,
    score: 0,
    level: 1,
    lines: 0,
    combo: 0,
    isGameOver: true,
};

let nextPiece = randomPiece();
let requestId = null;
let timer = {
    start: 0,
    elapsed: 0,
    interval: null,
};

function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece() {
    const types = 'TOLJISZ';
    const type = types[Math.floor(Math.random() * types.length)];
    return { matrix: SHAPES[type], type: type };
}

function draw() {
    context.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-color');
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    drawMatrix(board, { x: 0, y: 0 });
    if (!player.isGameOver) {
        drawMatrix(player.matrix, player.pos, COLORS[player.type]);
    }
}

function drawMatrix(matrix, offset, color) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) { // Can be a number (from shape) or a string (from board)
                context.fillStyle = color || COLORS[value];
                context.fillRect(x + offset.x, y + offset.y, 1, 1);
            }
        });
    });
}

function drawNextPiece() {
    nextContext.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-color');
    nextContext.fillRect(0, 0, nextContext.canvas.width, nextContext.canvas.height);
    const { matrix, type } = nextPiece;
    const color = COLORS[type];
    const x = (nextContext.canvas.width / BLOCK_SIZE - matrix[0].length) / 2;
    const y = (nextContext.canvas.height / BLOCK_SIZE - matrix.length) / 2;
    drawMatrix(matrix, {x, y}, color);
}

function merge() {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                board[y + player.pos.y][x + player.pos.x] = player.type;
            }
        });
    });
}

function collide() {
    const { matrix, pos } = player;
    for (let y = 0; y < matrix.length; y++) {
        for (let x = 0; x < matrix[y].length; x++) {
            if (matrix[y][x] !== 0 &&
                (board[y + pos.y] && board[y + pos.y][x + pos.x]) !== null) {
                return true;
            }
        }
    }
    return false;
}

function rotate(matrix) {
    const N = matrix.length - 1;
    const result = matrix.map((row, i) => row.map((val, j) => matrix[N - j][i]));
    return result;
}

function playerRotate() {
    const originalMatrix = player.matrix;
    const originalPos = player.pos.x;
    player.matrix = rotate(player.matrix);
    let offset = 1;
    while (collide()) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            player.matrix = originalMatrix;
            player.pos.x = originalPos;
            return;
        }
    }
}

function playerMove(dir) {
    player.pos.x += dir;
    if (collide()) {
        player.pos.x -= dir;
    }
}

function playerDrop() {
    player.pos.y++;
    if (collide()) {
        player.pos.y--;
        lockPiece();
        return;
    }
    dropCounter = 0;
}

function lockPiece() {
    merge();
    const clearedLines = clearLines();
    if (clearedLines > 0) {
        player.combo++;
        addScore(clearedLines);
        player.lines += clearedLines;
    } else {
        player.combo = 0;
    }
    updateLevel();
    resetPlayer();
    updateUI();
}

function clearLines() {
    let linesCleared = 0;
    outer: for (let y = board.length - 1; y > 0; --y) {
        for (let x = 0; x < board[y].length; ++x) {
            if (board[y][x] === null) {
                continue outer;
            }
        }
        const row = board.splice(y, 1)[0].fill(null);
        board.unshift(row);
        linesCleared++;
        y++;
    }
    return linesCleared;
}

function addScore(clearedLines) {
    const linePoints = [0, 100, 300, 500, 800];
    player.score += linePoints[clearedLines] * player.level;
    if (player.combo > 1) {
        player.score += 50 * player.combo * player.level;
    }
}

function updateLevel() {
    if (player.lines >= player.level * 10) {
        player.level++;
    }
}

function resetPlayer() {
    player.matrix = nextPiece.matrix;
    player.type = nextPiece.type;
    player.pos.y = 0;
    player.pos.x = (COLS / 2 | 0) - (player.matrix[0].length / 2 | 0);
    nextPiece = randomPiece();
    if (collide()) {
        gameOver();
    }
}

function updateUI() {
    scoreElement.innerText = player.score;
    levelElement.innerText = player.level;
    linesElement.innerText = player.lines;
    drawNextPiece();
    draw();
}

let dropCounter = 0;
let lastTime = 0;
const dropInterval = () => 1000 / player.level;

function gameLoop(time = 0) {
    if (player.isGameOver) return;
    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;
    if (dropCounter > dropInterval()) {
        playerDrop();
    }
    draw();
    requestId = requestAnimationFrame(gameLoop);
}

function startTimer() {
    timer.start = Date.now();
    timeElement.innerText = '00:00';
    timer.interval = setInterval(() => {
        const seconds = Math.floor((Date.now() - timer.start) / 1000);
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timeElement.innerText = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }, 1000);
}

function stopTimer() {
    clearInterval(timer.interval);
}

function startGame() {
    player.isGameOver = false;
    board = createBoard();
    player = { ...player, score: 0, level: 1, lines: 0, combo: 0, isGameOver: false };
    resetPlayer();
    updateUI();
    startTimer();
    gameLoop();
    startButton.textContent = 'Durdur';
    startButton.blur();
}

function pauseGame() {
    if (player.isGameOver) return;
    if (requestId) {
        cancelAnimationFrame(requestId);
        requestId = null;
        stopTimer();
        startButton.textContent = 'Devam Et';
    } else {
        startButton.textContent = 'Durdur';
        startTimer();
        gameLoop();
    }
}

function gameOver() {
    player.isGameOver = true;
    cancelAnimationFrame(requestId);
    stopTimer();
    gameOverScreen.classList.remove('hidden');
}

// Event Listeners
document.addEventListener('keydown', event => {
    if (player.isGameOver || !requestId) return;
    if (event.key === 'ArrowLeft') playerMove(-1);
    else if (event.key === 'ArrowRight') playerMove(1);
    else if (event.key === 'ArrowDown') playerDrop();
    else if (event.key === 'ArrowUp') playerRotate();
});

startButton.addEventListener('click', () => {
    if (startButton.textContent === 'Oyna') {
        startGame();
    } else {
        pauseGame();
    }
});

restartButton.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    startGame();
});

themeButton.addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
    themeButton.innerText = document.body.classList.contains('light-mode') ? '🌙' : '☀️';
    updateUI();
});

// Initial state
updateUI();