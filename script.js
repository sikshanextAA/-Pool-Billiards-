// --- Get Elements ---
const arena = document.getElementById('game-arena');
const playButton = document.getElementById('play-button');
const ballsDisplay = document.getElementById('balls-display');
const timerDisplay = document.getElementById('timer-display');
const messageDisplay = document.getElementById('message-display');
const canvas = document.getElementById('aim-canvas');
const ctx = canvas.getContext('2d');

// --- Game Settings & State ---
const arenaWidth = 400, arenaHeight = 800;
canvas.width = arenaWidth; canvas.height = arenaHeight;
const friction = 0.985;
let balls = [];
let cueBall;
let isAiming = false;
let isPlayerTurn = true;
let gameInterval, timerInterval;
let timeLeft = 90;
let coloredBallsLeft = 7;
let canPotEightBall = false;

// --- Ball Class ---
class Ball {
    constructor(x, y, color = 'red', isEightBall = false) {
        this.x = x; this.y = y; this.radius = 15;
        this.vx = 0; this.vy = 0;
        this.element = document.createElement('div');
        this.id = Math.random();
        
        if (color === 'cue') {
            this.isCueBall = true;
            this.element.className = 'cue-ball';
        } else {
            this.element.className = 'ball';
            this.element.classList.add(isEightBall ? 'eight-ball' : color === 'red' ? 'red-ball' : 'blue-ball');
            this.isEightBall = isEightBall;
        }
        arena.appendChild(this.element);
        this.updatePosition();
    }
    updatePosition() {
        this.element.style.left = `${this.x - this.radius}px`;
        this.element.style.top = `${this.y - this.radius}px`;
    }
    move() {
        if (Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1) {
            this.vx *= friction; this.vy *= friction;
            this.x += this.vx; this.y += this.vy;
            // Wall collisions
            if (this.x - this.radius < 0 || this.x + this.radius > arenaWidth) { this.vx *= -1; this.x += this.vx; }
            if (this.y - this.radius < 0 || this.y + this.radius > arenaHeight) { this.vy *= -1; this.y += this.vy; }
            this.updatePosition();
        } else { this.vx = 0; this.vy = 0; }
    }
}

// --- Game Logic ---
function setupTable() {
    arena.querySelectorAll('.ball, .cue-ball').forEach(el => el.remove());
    balls = [];
    
    // Create rack
    const startX = arenaWidth / 2, startY = arenaHeight / 4;
    let row = 0, col = 0;
    for (let i = 0; i < 8; i++) {
        if (i === 4) { // 8-ball position
            balls.push(new Ball(startX, startY + row * 28, 'black', true));
        } else {
            balls.push(new Ball(startX + (col - row/2) * 32, startY + row * 28, i % 2 === 0 ? 'red' : 'blue'));
        }
        col++;
        if(col > row) { row++; col = 0; }
    }
    
    cueBall = new Ball(arenaWidth / 2, arenaHeight * 0.75, 'cue');
    balls.push(cueBall);
    
    coloredBallsLeft = 7;
    canPotEightBall = false;
}

function gameLoop() {
    balls.forEach(b => b.move());
    checkCollisions();
    checkPockets();
    
    let ballsAreMoving = balls.some(b => b.vx !== 0 || b.vy !== 0);
    if (!ballsAreMoving && !isPlayerTurn) {
        isPlayerTurn = true;
        messageDisplay.textContent = "Your Shot";
    }
}

function checkCollisions() {
    for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
            const b1 = balls[i], b2 = balls[j];
            const dx = b2.x - b1.x, dy = b2.y - b1.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < b1.radius + b2.radius) {
                // Simplified physics
                const angle = Math.atan2(dy, dx);
                const sin = Math.sin(angle), cos = Math.cos(angle);
                let v1 = { x: b1.vx * cos + b1.vy * sin, y: b1.vy * cos - b1.vx * sin };
                let v2 = { x: b2.vx * cos + b2.vy * sin, y: b2.vy * cos - b2.vx * sin };
                [v1.x, v2.x] = [v2.x, v1.x]; // Swap x velocities
                b1.vx = v1.x * cos - v1.y * sin; b1.vy = v1.y * cos + v1.x * sin;
                b2.vx = v2.x * cos - v2.y * sin; b2.vy = v2.y * cos + v2.x * sin;
                b1.x += b1.vx; b1.y += b1.vy; b2.x += b2.vx; b2.y += b2.vy;
            }
        }
    }
}

function checkPockets() {
    const pockets = [
        {x: 0, y: 0}, {x: arenaWidth/2, y: 0}, {x: arenaWidth, y: 0},
        {x: 0, y: arenaHeight}, {x: arenaWidth/2, y: arenaHeight}, {x: arenaWidth, y: arenaHeight}
    ];
    for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        for (const p of pockets) {
            const dx = b.x - p.x, dy = b.y - p.y;
            if (Math.sqrt(dx*dx + dy*dy) < 25) { // Pocket radius
                if (b.isCueBall) {
                    b.x = arenaWidth / 2; b.y = arenaHeight * 0.75; b.vx = 0; b.vy = 0;
                } else {
                    b.element.remove();
                    balls.splice(i, 1);
                    if (b.isEightBall) {
                        endGame(!canPotEightBall); // Win if allowed, lose if not
                    } else {
                        coloredBallsLeft--;
                        if (coloredBallsLeft === 0) canPotEightBall = true;
                    }
                }
                break;
            }
        }
    }
}

function updateHUD() {
    ballsDisplay.textContent = canPotEightBall ? "Pot the 8-Ball!" : `BALLS LEFT: ${coloredBallsLeft}`;
    timerDisplay.textContent = `TIME: ${timeLeft}`;
}

function endGame(didWin) {
    clearInterval(gameInterval); clearInterval(timerInterval);
    isPlayerTurn = false;
    playButton.disabled = false;
    playButton.textContent = "PLAY AGAIN";
    if (didWin) {
        messageDisplay.textContent = "VICTORY! YOU CLEARED THE VOID!";
    } else {
        messageDisplay.textContent = "DEFEAT! THE VOID CONSUMES YOU.";
    }
}

// --- Event Handlers ---
function handleAim(e) {
    if (!isPlayerTurn || !isAiming) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const dx = mouseX - cueBall.x;
    const dy = mouseY - cueBall.y;
    const angle = Math.atan2(dy, dx);
    const power = Math.min(150, Math.sqrt(dx*dx + dy*dy));
    
    ctx.clearRect(0, 0, arenaWidth, arenaHeight);
    ctx.beginPath();
    ctx.moveTo(cueBall.x, cueBall.y);
    ctx.lineTo(cueBall.x - Math.cos(angle) * power * 2, cueBall.y - Math.sin(angle) * power * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${power / 150})`;
    ctx.lineWidth = 3;
    ctx.stroke();
}

function handleShoot(e) {
    if (!isPlayerTurn || !isAiming) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const dx = mouseX - cueBall.x;
    const dy = mouseY - cueBall.y;
    const angle = Math.atan2(dy, dx);
    const power = Math.min(150, Math.sqrt(dx*dx + dy*dy)) / 10;

    cueBall.vx = -Math.cos(angle) * power;
    cueBall.vy = -Math.sin(angle) * power;

    isAiming = false;
    isPlayerTurn = false;
    messageDisplay.textContent = "";
    ctx.clearRect(0, 0, arenaWidth, arenaHeight);
}

// --- Game Start ---
playButton.addEventListener('click', () => {
    playButton.disabled = true;
    messageDisplay.textContent = "Break Shot!";
    timeLeft = 90;
    setupTable();
    updateHUD();
    isPlayerTurn = true;
    
    cueBall.element.addEventListener('mousedown', () => { if(isPlayerTurn) isAiming = true; });
    window.addEventListener('mousemove', handleAim);
    window.addEventListener('mouseup', handleShoot);
    
    gameInterval = setInterval(() => { gameLoop(); updateHUD(); }, 16);
    timerInterval = setInterval(() => {
        timeLeft--;
        if (timeLeft <= 0) endGame(false);
    }, 1000);
});