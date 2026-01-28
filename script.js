
// Helper classes defined first to ensure availability

class Paddle {
    constructor(game) {
        this.game = game;
        this.width = 120;
        this.height = 20;
        // Check if canvas exists
        if (game.canvas) {
            this.x = game.canvas.width / 2 - this.width / 2;
            this.y = game.canvas.height - 40;
        } else {
            this.x = 0;
            this.y = 0;
        }
        this.speed = 8;
        this.dx = 0;
        this.color = '#00ADB5';
    }

    update() {
        this.x += this.dx;

        // Wall boundaries
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > this.game.canvas.width) {
            this.x = this.game.canvas.width - this.width;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }

    handleKeyDown(e) {
        if (e.key === 'ArrowRight' || e.key === 'd') this.dx = this.speed;
        if (e.key === 'ArrowLeft' || e.key === 'a') this.dx = -this.speed;
    }

    handleKeyUp(e) {
        if (e.key === 'ArrowRight' || e.key === 'd') {
            if (this.dx > 0) this.dx = 0;
        }
        if (e.key === 'ArrowLeft' || e.key === 'a') {
            if (this.dx < 0) this.dx = 0;
        }
    }

    handleMouseMove(e) {
        const rect = this.game.canvas.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        this.x = relativeX - this.width / 2;
    }

    reset() {
        this.x = this.game.canvas.width / 2 - this.width / 2;
        this.dx = 0;
    }
}

class Ball {
    constructor(game) {
        this.game = game;
        this.size = 10;
        this.color = '#EEEEEE';
        // Defer reset until needed to avoid issues if game not fully init
        if (game.canvas) this.reset();
    }

    reset() {
        this.x = this.game.canvas.width / 2;
        this.y = this.game.canvas.height - 60;
        this.speed = 5;
        this.dx = this.speed * (Math.random() < 0.5 ? 1 : -1);
        this.dy = -this.speed;
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;

        // Wall collisions
        if (this.x + this.size > this.game.canvas.width || this.x - this.size < 0) {
            this.dx *= -1;
        }
        if (this.y - this.size < 0) {
            this.dy *= -1;
        }

        // Bottom collision (death)
        if (this.y - this.size > this.game.canvas.height) {
            this.game.lives--;
            this.game.updateUI();
            if (this.game.lives > 0) {
                this.reset();
            }
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.closePath();
    }
}

class Brick {
    constructor(game, x, y, w, h, row) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = w;
        this.height = h;
        this.active = true;

        // Colors based on row
        const colors = ['#FF5722', '#FFC107', '#8BC34A', '#03A9F4', '#9C27B0'];
        this.color = colors[row % colors.length];
    }

    draw(ctx) {
        if (!this.active) return;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Add a slight bevel/shadow for simple look
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.strokeRect(this.x, this.y, this.width, this.height);
    }
}

class Item {
    constructor(game, x, y) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 20;
        this.dy = 3;
        this.active = true;

        // Random type
        const types = ['WIDEN', 'SHRINK', 'FAST', 'SLOW'];
        this.type = types[Math.floor(Math.random() * types.length)];

        // Color based on type
        this.colors = {
            'WIDEN': '#4CAF50', // Green
            'SHRINK': '#F44336', // Red
            'FAST': '#FF9800', // Orange
            'SLOW': '#2196F3'  // Blue
        };
    }

    update() {
        this.y += this.dy;
        if (this.y > this.game.canvas.height) {
            this.active = false;
        }
    }

    draw(ctx) {
        if (!this.active) return;
        ctx.fillStyle = this.colors[this.type];
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Draw icon/text
        ctx.fillStyle = '#FFF';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.type[0], this.x + this.width / 2, this.y + 15);
    }
}

// Main Game Class
class Game {
    constructor(canvasId) {
        console.log("Initializing Game...");
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            console.error("Canvas not found!", canvasId);
            return;
        }
        this.ctx = this.canvas.getContext('2d');

        // Canvas size
        this.canvas.width = 800;
        this.canvas.height = 600;

        this.state = 'START'; // START, PLAYING, GAMEOVER
        this.score = 0;
        this.lives = 3;
        this.level = 1;

        // UI Elements - Fetch carefully
        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.scoreEl = document.getElementById('score');
        this.livesEl = document.getElementById('lives');
        this.levelEl = document.getElementById('level');
        this.finalScoreEl = document.getElementById('final-score');
        this.restartBtn = document.getElementById('restart-btn');

        // Check if UI elements exist
        if (!this.startScreen || !this.gameOverScreen || !this.restartBtn) {
            console.error("Critical UI elements missing!", {
                startScreen: this.startScreen,
                gameOverScreen: this.gameOverScreen,
                restartBtn: this.restartBtn
            });
        }

        // Entities
        this.paddle = new Paddle(this);
        this.ball = new Ball(this);
        this.bricks = [];
        this.items = [];

        // Input
        this.setupInput();

        // Bind loops
        this.loop = this.loop.bind(this);

        if (this.restartBtn) {
            this.restartBtn.addEventListener('click', () => this.restartGame());
        }
    }

    setupInput() {
        document.addEventListener('keydown', (e) => {
            if (this.state === 'START' && e.code === 'Space') {
                this.startGame();
            }
            this.paddle.handleKeyDown(e);
        });
        document.addEventListener('keyup', (e) => this.paddle.handleKeyUp(e));
        document.addEventListener('mousemove', (e) => this.paddle.handleMouseMove(e));

        if (this.startScreen) {
            this.startScreen.addEventListener('click', () => {
                if (this.state === 'START') this.startGame();
            });
        }
    }

    startGame() {
        this.state = 'PLAYING';
        if (this.startScreen) this.startScreen.classList.remove('active');
        if (this.gameOverScreen) this.gameOverScreen.classList.remove('active');
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.updateUI();
        this.initLevel();
        requestAnimationFrame(this.loop);
    }

    restartGame() {
        this.state = 'START';
        this.paddle.reset();
        this.ball.reset();
        this.bricks = [];
        this.items = [];
        if (this.startScreen) this.startScreen.classList.add('active');
        if (this.gameOverScreen) this.gameOverScreen.classList.remove('active');
    }

    initLevel() {
        this.bricks = [];
        this.items = []; // Clear falling items
        this.ball.reset(); // Reset ball position
        this.paddle.reset();

        // Increase difficulty based on level
        const baseRows = 3;
        const rows = Math.min(baseRows + Math.floor((this.level - 1) / 2), 8); // Max 8 rows
        const cols = 8;
        const padding = 10;
        const offsetTop = 50;
        const offsetLeft = 35;
        const width = 80;
        const height = 30;

        // Ball speed increases slightly with level
        this.ball.speed = 5 + (this.level - 1) * 0.5;

        for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows; r++) {
                const brickX = (c * (width + padding)) + offsetLeft;
                const brickY = (r * (height + padding)) + offsetTop;
                this.bricks.push(new Brick(this, brickX, brickY, width, height, r));
            }
        }
    }

    update() {
        if (this.state !== 'PLAYING') return;

        this.paddle.update();
        this.ball.update();

        // Update Items
        this.items.forEach(item => item.update());
        this.items = this.items.filter(item => item.active); // Remove fallen/collected items

        // Check collisions
        this.checkCollisions();

        // Update bricks (remove inactive ones)
        this.bricks = this.bricks.filter(brick => brick.active);

        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    draw() {
        // Clear canvas
        this.ctx.fillStyle = '#393E46';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.paddle.draw(this.ctx);
        this.ball.draw(this.ctx);
        this.bricks.forEach(brick => brick.draw(this.ctx));
        this.items.forEach(item => item.draw(this.ctx));
    }

    loop() {
        if (this.state === 'PLAYING') {
            this.update();
            this.draw();
            requestAnimationFrame(this.loop);
        }
    }

    updateUI() {
        if (this.scoreEl) this.scoreEl.innerText = this.score;
        if (this.livesEl) this.livesEl.innerText = this.lives;
        if (this.levelEl) this.levelEl.innerText = this.level;
    }

    gameOver() {
        this.state = 'GAMEOVER';
        if (this.finalScoreEl) this.finalScoreEl.innerText = this.score;
        if (this.gameOverScreen) this.gameOverScreen.classList.add('active');
    }

    checkCollisions() {
        // Ball with Paddle
        if (this.intersects(this.ball, this.paddle)) {
            // Calculate hit point relative to center of paddle
            let hitPoint = this.ball.x - (this.paddle.x + this.paddle.width / 2);

            // Normalize hit point (-1 to 1)
            hitPoint = hitPoint / (this.paddle.width / 2);

            // Calculate angle (max 60 degrees = PI/3)
            let angle = hitPoint * (Math.PI / 3);

            // Set new velocity
            this.ball.dx = this.ball.speed * Math.sin(angle);
            this.ball.dy = -this.ball.speed * Math.cos(angle);

            // Increase speed slightly per hit?
            this.ball.speed = Math.min(this.ball.speed * 1.02, 12);
        }

        // Ball with Bricks
        for (let brick of this.bricks) {
            if (brick.active && this.intersects(this.ball, brick)) {
                brick.active = false;
                this.score += 10;
                this.updateUI();

                this.ball.dy *= -1;

                // Spawn Item chance (20%)
                if (Math.random() < 0.2) {
                    this.items.push(new Item(this, brick.x, brick.y));
                }

                // Check win condition
                if (this.bricks.every(b => !b.active)) {
                    this.level++;
                    this.updateUI();
                    this.initLevel();
                }
                break;
            }
        }

        // Items with Paddle
        for (let item of this.items) {
            if (item.active && this.intersectsBox(item, this.paddle)) {
                item.active = false;
                this.applyItemEffect(item.type);
            }
        }
    }

    applyItemEffect(type) {
        switch (type) {
            case 'WIDEN':
                this.paddle.width = Math.min(this.paddle.width + 20, 200);
                break;
            case 'SHRINK':
                this.paddle.width = Math.max(this.paddle.width - 20, 60);
                break;
            case 'FAST':
                this.ball.speed = Math.min(this.ball.speed + 2, 12);
                break;
            case 'SLOW':
                this.ball.speed = Math.max(this.ball.speed - 2, 4);
                break;
        }
    }

    intersects(ball, rect) {
        const ballSize = ball.size;
        return (ball.x + ballSize > rect.x &&
            ball.x - ballSize < rect.x + rect.width &&
            ball.y + ballSize > rect.y &&
            ball.y - ballSize < rect.y + rect.height);
    }

    intersectsBox(rect1, rect2) {
        return (rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.y + rect1.height > rect2.y);
    }
}

// Initialize when valid
window.addEventListener('load', () => {
    console.log("Window Load Event Fired. Creating Game...");
    const game = new Game('gameCanvas');
});
