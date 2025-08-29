// Game Constants
const GRID_COLS = 36;
const GRID_ROWS = 24;
const CELL_SIZE = 21; // Pixels per grid cell

const CANVAS_WIDTH = GRID_COLS * CELL_SIZE;
const CANVAS_HEIGHT = GRID_ROWS * CELL_SIZE;

// ZX Spectrum Colors (simplified palette)
const COLORS = {
    BLACK: '#000000',
    BLUE: '#0000CD', // Darker blue
    RED: '#CD0000',  // Darker red
    MAGENTA: '#CD00CD', // Darker magenta
    GREEN: '#00CD00', // Darker green
    CYAN: '#00CDCD',  // Darker cyan
    YELLOW: '#CDCD00', // Darker yellow
    WHITE: '#CDCDCD', // Darker white
    BRIGHT_BLUE: '#0000FF',
    BRIGHT_RED: '#FF0000',
    BRIGHT_MAGENTA: '#FF00FF',
    BRIGHT_GREEN: '#00FF00',
    BRIGHT_CYAN: '#00FFFF',
    BRIGHT_YELLOW: '#FFFF00',
    BRIGHT_WHITE: '#FFFFFF',
    GREY: '#808080' // A mid-grey color
};

// Debugging/Testing Flags
const urlParams = new URLSearchParams(window.location.search);
const DISABLE_SNAKE_COLLISION = urlParams.has('noeat'); // Enable with ?noeat
const SKIP_EGGS = urlParams.has('noegg'); // Enable with ?noegg

// Game State
let gameCanvas;
let ctx;
let score = 0;
let grid = []; // 2D array representing the game board
let player = {};
let snakes = [];
let eggsRemaining = 0;
let gamePhase = 'egg_eating'; // 'egg_eating' or 'snake_eating'
let gameRunning = true;
let currentEatingSnake = null;
let eatingAnimationIndex = 0; // To track which segment is being eaten
let tick = 0;

// Input State
let keydownTimes = {
    ArrowUp: 0,
    ArrowDown: 0,
    ArrowLeft: 0,
    ArrowRight: 0
};
let keysDown = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false
};


// Touch input state
let touchDirection = { dx: 0, dy: 0 }; // Persistent direction from touch input

// UI Elements
let gameMessageOverlay;
let gameMessageText;
let playAgainButton;

// Snake Pen Coordinates (top-left cell of each 3x4 pen)
const SNAKE_PENS = [
    { col: 5, row: 3, color: COLORS.BRIGHT_BLUE },
    { col: 12, row: 3, color: COLORS.BRIGHT_RED },
    { col: 19, row: 3, color: COLORS.BRIGHT_MAGENTA },
    { col: 26, row: 3, color: COLORS.BRIGHT_GREEN },
    { col: 5, row: 15, color: COLORS.BRIGHT_CYAN },
    { col: 12, row: 15, color: COLORS.BRIGHT_YELLOW },
    { col: 19, row: 15, color: COLORS.BRIGHT_WHITE }
];


// Game Initialization
window.onload = () => {
    gameCanvas = document.getElementById('gameCanvas');
    ctx = gameCanvas.getContext('2d');

    gameCanvas.width = CANVAS_WIDTH;
    gameCanvas.height = CANVAS_HEIGHT;

    // Get UI element references
    gameMessageOverlay = document.getElementById('gameMessageOverlay');
    gameMessageText = document.getElementById('gameMessageText');
    playAgainButton = document.getElementById('playAgainButton');

    // Add event listener for play again button
    playAgainButton.addEventListener('click', (e) => {
        console.log('Play Again button clicked'); // Debug log
        gameMessageOverlay.classList.add('hidden'); // Hide overlay
        initGame(); // Restart game
        gameLoop(); // Start game loop again
        e.stopPropagation(); // Prevent event bubbling
    });

    initGame();
    gameLoop();
};

function initGame() {
    score = 0;
    document.getElementById('score').textContent = score;
    gamePhase = SKIP_EGGS ? 'snake_eating' : 'egg_eating';
    gameRunning = true;
    currentEatingSnake = null;
    eatingAnimationIndex = 0;
    tick = 0;

    // Ensure overlay is hidden when a new game starts
    if (gameMessageOverlay) { // Check if element exists (important for first load)
        gameMessageOverlay.classList.add('hidden');
    }

    initGrid();
    initPlayer();
    initSnakes();
}

function initGrid() {
    eggsRemaining = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
        grid[r] = [];
        for (let c = 0; c < GRID_COLS; c++) {
            if (SKIP_EGGS) {
                grid[r][c] = 'empty';
            } else {
                grid[r][c] = 'egg';
                eggsRemaining++;
            }
        }
    }

    // Clear snake pens (3x4 gaps) and mark them as empty
    SNAKE_PENS.forEach(pen => {
        for (let r = pen.row; r < pen.row + 4; r++) {
            for (let c = pen.col; c < pen.col + 3; c++) {
                if (grid[r] && grid[r][c]) {
                    if (grid[r][c] === 'egg') { // Only decrement if it was an egg
                        eggsRemaining--;
                    }
                    grid[r][c] = 'empty';
                }
            }
        }
    });

    // Basic arena walls (border)
    for (let r = 0; r < GRID_ROWS; r++) {
        if (grid[r][0] === 'egg') eggsRemaining--;
        if (grid[r][GRID_COLS - 1] === 'egg') eggsRemaining--;
        grid[r][0] = 'wall';
        grid[r][GRID_COLS - 1] = 'wall';
    }
    for (let c = 0; c < GRID_COLS; c++) {
        if (grid[0][c] === 'egg') eggsRemaining--;
        if (grid[GRID_ROWS - 1][c] === 'egg') eggsRemaining--;
        grid[0][c] = 'wall';
        grid[GRID_ROWS - 1][c] = 'wall';
    }

    // Ensure player start point is empty
    const playerStartX = GRID_COLS - 7;
    const playerStartY = GRID_ROWS - 7;
    if (grid[playerStartY][playerStartX] === 'egg') {
        grid[playerStartY][playerStartX] = 'empty';
        eggsRemaining--;
    }
}

function initPlayer() {
    // Player starts at original position
    player = {
        x: GRID_COLS - 7, // 6 spaces diagonally from bottom right
        y: GRID_ROWS - 7, // 6 spaces diagonally from bottom right
        dx: 0, // direction x
        dy: 0, // direction y
        next_dx: 0, // next direction x
        next_dy: 0, // next direction y
        color: COLORS.BRIGHT_YELLOW,
        sprite: SPRITES.PLAYER
    };
}

function initSnakes() {
    snakes = [];
    SNAKE_PENS.forEach(pen => {
        const snake = {
            segments: [],
            color: pen.color,
            moveDx: 0, // Actual movement direction
            moveDy: 0, // Actual movement direction
            isRed: pen.color === COLORS.BRIGHT_RED, // Identify the red snake
            movesSinceLastTurn: 0 // Counter for progressive turn probability
        };
        // Place snake head in the center of the pen initially
        const headX = pen.col + 1;
        const headY = pen.row + 1;
        snake.segments.push({ x: headX, y: headY }); // First segment is a new object

        // Add 29 more segments for a total of 30 (head + 28 body + tail)
        // Each segment must be a NEW object
        for (let i = 0; i < 29; i++) {
            snake.segments.push({ x: headX, y: headY }); // Create a new object for each segment
        }
        snakes.push(snake);
    });
}

// Helper function to check if a snake's move is valid (hard constraints only)
function isValidMove(snake, newX, newY) {
    // 1. Check if new position is within bounds
    if (newY < 0 || newY >= GRID_ROWS || newX < 0 || newX >= GRID_COLS) {
        return false;
    }

    // 2. Check for wall collision
    if (grid[newY][newX] === 'wall') {
        return false;
    }

    // 3. Check for egg collision (unless it's the red snake)
    if (grid[newY][newX] === 'egg' && !snake.isRed) {
        return false;
    }

    // 4. Check for collision with other snakes' segments (but allow own body crossing)
    for (const otherSnake of snakes) {
        if (otherSnake !== snake) { // Only check collision with OTHER snakes
            for (const segment of otherSnake.segments) {
                if (newX === segment.x && newY === segment.y) {
                    return false;
                }
            }
        }
    }

    return true;
}

// Helper function to check if a move would cross snake's own body
function wouldCrossOwnBody(snake, newX, newY) {
    // Check all body segments except tail (tail moves out of the way)
    for (let i = 0; i < snake.segments.length - 1; i++) {
        if (newX === snake.segments[i].x && newY === snake.segments[i].y) {
            return true;
        }
    }
    return false;
}



// Game Loop
function gameLoop() {
    if (gameRunning) {
        update();
        draw();
        setTimeout(gameLoop, 150); // Game tick every 150ms
    }
}

// Update Game State
function update() {
    tick++;
    player.sprite = (tick % 2 === 0) ? SPRITES.PLAYER : SPRITES.PLAYER_2;
    // --- Handle Input ---
    handlePlayerInput();

    // --- Player Movement and Collision ---
    const newPlayerX = player.x + player.dx;
    const newPlayerY = player.y + player.dy;

    // Don't reset player direction - let it persist for continuous movement

    let playerMoved = false; // Flag to track if player actually moved this tick

    // Only process player movement if player is trying to move
    if (newPlayerX !== player.x || newPlayerY !== player.y) {
        // Check if new position is within bounds and not a wall
        if (newPlayerY < 0 || newPlayerY >= GRID_ROWS || newPlayerX < 0 || newPlayerX >= GRID_COLS || grid[newPlayerY][newPlayerX] === 'wall') {
            // Player is blocked, do not move
        } else {
            // Process player-snake collisions
            let collisionType = 'none'; // 'head', 'body', 'tail'
            let collidedSnake = null;

            for (const snake of snakes) {
                // Check for head collision
                if (newPlayerX === snake.segments[0].x && newPlayerY === snake.segments[0].y) {
                    collisionType = 'head';
                    collidedSnake = snake;
                    break; // Head collision is highest priority
                }

                // Check for body segment collision (excluding head and tail)
                for (let i = 1; i < snake.segments.length - 1; i++) {
                    if (newPlayerX === snake.segments[i].x && newPlayerY === snake.segments[i].y) {
                        if (collisionType !== 'head') {
                            collisionType = 'body';
                            collidedSnake = snake;
                        }
                    }
                }

                // Check for tail collision
                const tail = snake.segments[snake.segments.length - 1];
                if (newPlayerX === tail.x && newPlayerY === tail.y) {
                    if (collisionType === 'none') {
                        collisionType = 'tail';
                        collidedSnake = snake;
                    }
                }
            }

            // Handle player collisions based on priority
            if (collisionType === 'head') {
                if (!DISABLE_SNAKE_COLLISION) {
                    gameOver();
                    return; // Exit update if game over
                }
            } else if (collisionType === 'body') {
                // Player is blocked by body, do not move
            } else if (collisionType === 'tail') {
                if (gamePhase === 'egg_eating') {
                    // Player is blocked by tail, do not move
                } else if (gamePhase === 'snake_eating') {
                    startEatingSnake(collidedSnake);
                    return; // Exit update if eating animation starts
                }
            }
            // If no blocking collision, move the player
            else {
                player.x = newPlayerX;
                player.y = newPlayerY;
                playerMoved = true;
            }
        }
    }

    // --- Player-Egg Interaction (only if player moved and not blocked) ---
    if (playerMoved && grid[player.y][player.x] === 'egg') {
        grid[player.y][player.x] = 'empty';
        eggsRemaining--;
        score += 10; // Example score for eating an egg
        document.getElementById('score').textContent = score;

        if (eggsRemaining === 0) {
            gamePhase = 'snake_eating';
        }
    }

    // --- Snake AI and Movement ---
    snakes.forEach(snake => {
        // Move snake segments (body follows head)
        for (let i = snake.segments.length - 1; i > 0; i--) {
            snake.segments[i].x = snake.segments[i - 1].x;
            snake.segments[i].y = snake.segments[i - 1].y;
        }

        // Use the stored movement direction (more reliable than segment positions)
        let currentDx = snake.moveDx;
        let currentDy = snake.moveDy;

        // Calculate relative directions based on current movement
        let ahead, left, right, behind;
        
        if (currentDx === 0 && currentDy === 0) {
            // Initial movement - use any direction
            ahead = { dx: 0, dy: -1 }; // Default to up
            left = { dx: -1, dy: 0 };
            right = { dx: 1, dy: 0 };
            behind = { dx: 0, dy: 1 };
        } else {
            // Calculate directions relative to current movement
            ahead = { dx: currentDx, dy: currentDy };
            
            if (currentDx === 0) { // Moving vertically
                left = currentDy === -1 ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 }; // Up->Left, Down->Right
                right = currentDy === -1 ? { dx: 1, dy: 0 } : { dx: -1, dy: 0 }; // Up->Right, Down->Left
            } else { // Moving horizontally  
                left = currentDx === 1 ? { dx: 0, dy: -1 } : { dx: 0, dy: 1 }; // Right->Up, Left->Down
                right = currentDx === 1 ? { dx: 0, dy: 1 } : { dx: 0, dy: -1 }; // Right->Down, Left->Up
            }
            
            behind = { dx: -currentDx, dy: -currentDy };
        }

        // Check what spaces are available and if they cross own body
        const aheadPos = { x: snake.segments[0].x + ahead.dx, y: snake.segments[0].y + ahead.dy };
        const leftPos = { x: snake.segments[0].x + left.dx, y: snake.segments[0].y + left.dy };
        const rightPos = { x: snake.segments[0].x + right.dx, y: snake.segments[0].y + right.dy };
        
        const canGoAhead = isValidMove(snake, aheadPos.x, aheadPos.y);
        const canGoLeft = isValidMove(snake, leftPos.x, leftPos.y);
        const canGoRight = isValidMove(snake, rightPos.x, rightPos.y);
        
        // Check if moves would cross own body (for preference weighting)
        const aheadCrossesBody = wouldCrossOwnBody(snake, aheadPos.x, aheadPos.y);
        const leftCrossesBody = wouldCrossOwnBody(snake, leftPos.x, leftPos.y);
        const rightCrossesBody = wouldCrossOwnBody(snake, rightPos.x, rightPos.y);

        let chosenDir = null;

        // Calculate progressive turn chance (10% to 40% based on moves since last turn)
        const baseTurnChance = 0.1;
        const maxTurnChance = 0.4;
        const turnChanceIncrease = 0.1;
        const currentTurnChance = Math.min(baseTurnChance + (snake.movesSinceLastTurn * turnChanceIncrease), maxTurnChance);

        // Check if we just U-turned (to avoid immediately going back into dead end)
        const justUTurned = (currentDx === -ahead.dx && currentDy === -ahead.dy) && 
                           snake.movesSinceLastTurn === 0;

        // Decision logic with preference against self-crossing
        // Don't go straight if we just U-turned (would go back into dead end)
        if (canGoAhead && Math.random() >= currentTurnChance && !justUTurned && !aheadCrossesBody) {
            // Continue straight (most of the time, if not crossing body)
            chosenDir = ahead;
        } else {
            // Need to turn - check left and right options, prefer non-body-crossing moves
            const availableTurns = [];
            const nonBodyCrossingTurns = [];
            
            if (canGoLeft) {
                availableTurns.push(left);
                if (!leftCrossesBody) nonBodyCrossingTurns.push(left);
            }
            if (canGoRight) {
                availableTurns.push(right);
                if (!rightCrossesBody) nonBodyCrossingTurns.push(right);
            }
            
            if (nonBodyCrossingTurns.length > 0) {
                // Prefer non-body-crossing turns
                chosenDir = nonBodyCrossingTurns[Math.floor(Math.random() * nonBodyCrossingTurns.length)];
            } else if (availableTurns.length > 0) {
                // Fall back to body-crossing turns if necessary
                chosenDir = availableTurns[Math.floor(Math.random() * availableTurns.length)];
            } else if (canGoAhead) {
                // No turns available, go straight (even if crossing body)
                chosenDir = ahead;
            } else {
                // Completely blocked - U-turn (always possible since tail moves out of the way)
                chosenDir = behind;
            }
        }

        // Move the snake (should always have a direction now)
        if (chosenDir) {
            // Move the head
            snake.segments[0].x += chosenDir.dx;
            snake.segments[0].y += chosenDir.dy;
            
            // Check if snake turned and update counters
            const previousDx = snake.moveDx;
            const previousDy = snake.moveDy;
            const didTurn = (chosenDir.dx !== previousDx || chosenDir.dy !== previousDy) && 
                           (previousDx !== 0 || previousDy !== 0); // Don't count initial movement as turn
            
            if (didTurn) {
                snake.movesSinceLastTurn = 0; // Reset counter when snake turns
            } else {
                snake.movesSinceLastTurn++; // Increment counter for straight moves
            }
            
            snake.moveDx = chosenDir.dx; // Store the actual movement direction
            snake.moveDy = chosenDir.dy;

            // Red snake eats eggs
            if (snake.isRed && grid[snake.segments[0].y][snake.segments[0].x] === 'egg') {
                grid[snake.segments[0].y][snake.segments[0].x] = 'empty';
                eggsRemaining--;
                if (eggsRemaining === 0) {
                    gamePhase = 'snake_eating';
                }
            }
        } 
        // Note: chosenDir should ALWAYS be set now - U-turn is always possible
    });

    // --- Check for Snake-into-Player Collision ---
    if (!DISABLE_SNAKE_COLLISION) {
        snakes.forEach(snake => {
            // Check if snake's new head position is on the player's current position
            if (player.x === snake.segments[0].x && player.y === snake.segments[0].y) {
                gameOver();
                return; // Exit update if game over
            }
        });
    }

    // --- Check Win Condition ---
    if (snakes.length === 0 && gamePhase === 'snake_eating') {
        gameWin();
    }
}

// Draw Game Elements
function draw() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw grid and eggs
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            const x = c * CELL_SIZE;
            const y = r * CELL_SIZE;

            if (grid[r][c] === 'wall') {
                SPRITES.drawPixelSprite(ctx, x, y, SPRITES.WALL, COLORS.BRIGHT_BLUE);
            } else if (grid[r][c] === 'egg') {
                drawEgg(x, y);
            }
        }
    }

    // Draw snakes
    snakes.forEach(snake => {
        drawSnake(snake);
    });

    // Draw player
    drawPlayer();

}

function drawEgg(x, y) {
    SPRITES.drawPixelSprite(ctx, x, y, SPRITES.EGG, COLORS.BRIGHT_GREEN);
}

function drawPlayer() {
    const x = player.x * CELL_SIZE;
    const y = player.y * CELL_SIZE;
    SPRITES.drawPixelSprite(ctx, x, y, player.sprite, player.color);
}

function drawSnake(snake) {
    // Draw from tail to head so head is always visible on top
    for (let i = snake.segments.length - 1; i >= 0; i--) {
        const segment = snake.segments[i];
        const index = i;
        const x = segment.x * CELL_SIZE;
        const y = segment.y * CELL_SIZE;
        let sprite;

        if (index === 0) { // Head
            // Choose head sprite based on movement direction
            if (snake.moveDx === 1) {
                sprite = SPRITES.SNAKE_HEAD_RIGHT;
            } else if (snake.moveDx === -1) {
                sprite = SPRITES.SNAKE_HEAD_LEFT;
            } else if (snake.moveDy === -1) {
                sprite = SPRITES.SNAKE_HEAD_UP;
            } else if (snake.moveDy === 1) {
                sprite = SPRITES.SNAKE_HEAD_DOWN;
            } else {
                sprite = SPRITES.SNAKE_HEAD_UP; // Default
            }
        } else if (index === snake.segments.length - 1 && snake !== currentEatingSnake) { // Tail (only if not being eaten)
            // Choose tail sprite based on direction from previous segment
            const prevSegment = snake.segments[index - 1];
            const dx = segment.x - prevSegment.x;
            const dy = segment.y - prevSegment.y;
            
            if (dx === 1) {
                sprite = SPRITES.SNAKE_TAIL_RIGHT;
            } else if (dx === -1) {
                sprite = SPRITES.SNAKE_TAIL_LEFT;
            } else if (dy === -1) {
                sprite = SPRITES.SNAKE_TAIL_UP;
            } else if (dy === 1) {
                sprite = SPRITES.SNAKE_TAIL_DOWN;
            } else {
                sprite = SPRITES.SNAKE_TAIL_UP; // Default
            }
        } else { // Body segments
            // Determine if this is a corner or straight segment
            let fromDir = null;
            let toDir = null;
            
            // Get direction from previous segment
            if (index > 0) {
                const prevSegment = snake.segments[index - 1];
                const dx = segment.x - prevSegment.x;
                const dy = segment.y - prevSegment.y;
                if (dx === 1) fromDir = 'right';
                else if (dx === -1) fromDir = 'left';
                else if (dy === -1) fromDir = 'up';
                else if (dy === 1) fromDir = 'down';
            }
            
            // Get direction to next segment
            if (index < snake.segments.length - 1) {
                const nextSegment = snake.segments[index + 1];
                const dx = nextSegment.x - segment.x;
                const dy = nextSegment.y - segment.y;
                if (dx === 1) toDir = 'right';
                else if (dx === -1) toDir = 'left';
                else if (dy === -1) toDir = 'up';
                else if (dy === 1) toDir = 'down';
            }
            
            // Choose sprite based on directions
            // First check for u-turns (180-degree reversals)
            if (fromDir === 'left' && toDir === 'right') {
                sprite = SPRITES.SNAKE_UTURN_LEFT; // Coming from left, going to right
            } else if (fromDir === 'right' && toDir === 'left') {
                sprite = SPRITES.SNAKE_UTURN_RIGHT; // Coming from right, going to left
            } else if (fromDir === 'up' && toDir === 'down') {
                sprite = SPRITES.SNAKE_UTURN_UP; // Coming from up, going down
            } else if (fromDir === 'down' && toDir === 'up') {
                sprite = SPRITES.SNAKE_UTURN_DOWN; // Coming from down, going up
            }
            // Then check for regular corners (90-degree turns)
            else if ((fromDir === 'left' && toDir === 'up') || (fromDir === 'down' && toDir === 'right')) {
                sprite = SPRITES.SNAKE_CORNER_UP_LEFT;
            } else if ((fromDir === 'right' && toDir === 'up') || (fromDir === 'down' && toDir === 'left')) {
                sprite = SPRITES.SNAKE_CORNER_UP_RIGHT;
            } else if ((fromDir === 'left' && toDir === 'down') || (fromDir === 'up' && toDir === 'right')) {
                sprite = SPRITES.SNAKE_CORNER_DOWN_LEFT;
            } else if ((fromDir === 'right' && toDir === 'down') || (fromDir === 'up' && toDir === 'left')) {
                sprite = SPRITES.SNAKE_CORNER_DOWN_RIGHT;
            }
            // Finally, straight segments
            else if (fromDir === 'left' || fromDir === 'right' || toDir === 'left' || toDir === 'right') {
                sprite = SPRITES.SNAKE_BODY_HORIZONTAL;
            } else {
                sprite = SPRITES.SNAKE_BODY_VERTICAL;
            }
        }
        
        if (sprite) {
            SPRITES.drawPixelSprite(ctx, x, y, sprite, snake.color);
        }
    }
}

// Snake eating animation functions
function startEatingSnake(snake) {
    gameRunning = false; // Pause main game loop
    currentEatingSnake = snake;
    eatingAnimationIndex = 0;
    // Store the original snake segments to follow the correct path
    currentEatingSnake.originalSegments = [...snake.segments];
    eatSnakeSegment(); // Start the eating animation
}

function eatSnakeSegment() {
    if (currentEatingSnake && eatingAnimationIndex < currentEatingSnake.originalSegments.length) {
        // Move player to the position of the segment being eaten (from tail to head)
        const segmentToEat = currentEatingSnake.originalSegments[currentEatingSnake.originalSegments.length - 1 - eatingAnimationIndex];

        player.x = segmentToEat.x;
        player.y = segmentToEat.y;

        // Remove the specific segment that was just eaten from the current snake
        // Find and remove the segment at the position the player just moved to
        const segmentIndex = currentEatingSnake.segments.findIndex(seg => 
            seg.x === segmentToEat.x && seg.y === segmentToEat.y
        );
        if (segmentIndex !== -1) {
            currentEatingSnake.segments.splice(segmentIndex, 1);
        }

        // Update score for eating a segment
        score += 50; // Example score
        document.getElementById('score').textContent = score;

        draw(); // Redraw to show the segment disappearing

        eatingAnimationIndex++;
        setTimeout(eatSnakeSegment, 100); // Speed of eating animation (slower for better visibility)
    } else {
        // Snake fully eaten
        snakes = snakes.filter(s => s !== currentEatingSnake); // Remove snake from active snakes
        currentEatingSnake = null;
        eatingAnimationIndex = 0;
        gameRunning = true; // Resume main game loop
        gameLoop(); // Restart the game loop

        if (snakes.length === 0) {
            gameWin(); // All snakes eaten, player wins
        }
    }
}

// Input handling functions
function handlePlayerInput() {
    if (!gameRunning) return;

    // Find the most recent keydown time
    let mostRecentTime = 0;
    let directionToMove = null;

    for (const key in keydownTimes) {
        if (keydownTimes[key] > mostRecentTime) {
            mostRecentTime = keydownTimes[key];
            directionToMove = key;
        }
    }

    // Determine next direction based on the most recent key press or touch input
    if (directionToMove) {
        // Keyboard input takes priority
        if (directionToMove === 'ArrowUp') {
            player.next_dy = -1;
            player.next_dx = 0;
        } else if (directionToMove === 'ArrowDown') {
            player.next_dy = 1;
            player.next_dx = 0;
        } else if (directionToMove === 'ArrowLeft') {
            player.next_dx = -1;
            player.next_dy = 0;
        } else if (directionToMove === 'ArrowRight') {
            player.next_dx = 1;
            player.next_dy = 0;
        }
    } else if (touchDirection.dx !== 0 || touchDirection.dy !== 0) {
        // Fallback to touch controls
        player.next_dx = touchDirection.dx;
        player.next_dy = touchDirection.dy;
    } else {
        // No keys are pressed and no touch input, so plan to stop
        player.next_dx = 0;
        player.next_dy = 0;
    }

    // Update direction only at grid intersections
    if (player.x % 1 === 0 && player.y % 1 === 0) {
        player.dx = player.next_dx;
        player.dy = player.next_dy;
    }
}

// Event Listeners
document.addEventListener('keydown', (e) => {
    if (e.key in keydownTimes && !keysDown[e.key]) {
        keysDown[e.key] = true;
        keydownTimes[e.key] = Date.now();
        e.preventDefault(); // Prevent page scrolling
    }
});

document.addEventListener('keyup', (e) => {
    if (e.key in keydownTimes) {
        keysDown[e.key] = false;
        keydownTimes[e.key] = 0;
        e.preventDefault();
    }
});



// Touch/Swipe support for mobile
let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;
let lastSwipeDirection = null; // Track last swipe direction

const minSwipeDistance = 30; // Minimum distance for a swipe to register

document.addEventListener('touchstart', (e) => {
    // Don't interfere with button clicks
    if (e.target.tagName === 'BUTTON') {
        return;
    }
    
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
    e.preventDefault(); // Prevent scrolling
}, { passive: false });

document.addEventListener('touchend', (e) => {
    // Don't interfere with button clicks
    if (e.target.tagName === 'BUTTON') {
        return;
    }
    
    if (!gameRunning) return;
    
    touchEndX = e.changedTouches[0].screenX;
    touchEndY = e.changedTouches[0].screenY;
    
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;
    
    // Calculate absolute distances
    const absDeltaX = Math.abs(deltaX);
    const absDeltaY = Math.abs(deltaY);
    
    // Check if swipe is long enough
    if (Math.max(absDeltaX, absDeltaY) < minSwipeDistance) {
        return; // Too short to be a swipe
    }
    
    // Determine primary direction (horizontal or vertical)
    let swipeDirection = null;
    
    if (absDeltaX > absDeltaY) {
        // Horizontal swipe
        if (deltaX > 0) {
            swipeDirection = 'right';
        } else {
            swipeDirection = 'left';
        }
    } else {
        // Vertical swipe
        if (deltaY > 0) {
            swipeDirection = 'down';
        } else {
            swipeDirection = 'up';
        }
    }
    
    // Check if this is the same direction as last swipe
    if (lastSwipeDirection === swipeDirection) {
        // Same direction - stop movement
        touchDirection.dx = 0;
        touchDirection.dy = 0;
        lastSwipeDirection = null;
    } else {
        // Different direction - set continuous movement
        lastSwipeDirection = swipeDirection;
        switch (swipeDirection) {
            case 'right':
                touchDirection.dx = 1;
                touchDirection.dy = 0;
                break;
            case 'left':
                touchDirection.dx = -1;
                touchDirection.dy = 0;
                break;
            case 'down':
                touchDirection.dx = 0;
                touchDirection.dy = 1;
                break;
            case 'up':
                touchDirection.dx = 0;
                touchDirection.dy = -1;
                break;
        }
    }
    
    e.preventDefault();
}, { passive: false });

// Mobile button controls
document.addEventListener('DOMContentLoaded', () => {
    const dpadButtons = document.querySelectorAll('.dpad-btn');
    
    dpadButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            if (!gameRunning) return;
            
            const direction = e.target.getAttribute('data-direction');
            lastSwipeDirection = null; // Reset swipe tracking when using buttons
            
            switch (direction) {
                case 'up':
                    touchDirection.dx = 0;
                    touchDirection.dy = -1;
                    break;
                case 'down':
                    touchDirection.dx = 0;
                    touchDirection.dy = 1;
                    break;
                case 'left':
                    touchDirection.dx = -1;
                    touchDirection.dy = 0;
                    break;
                case 'right':
                    touchDirection.dx = 1;
                    touchDirection.dy = 0;
                    break;
                case 'stop':
                    touchDirection.dx = 0;
                    touchDirection.dy = 0;
                    break;
            }
            
            e.preventDefault();
        });
        
        // Prevent event bubbling to avoid conflicts
        button.addEventListener('touchstart', (e) => {
            e.stopPropagation();
        });
        
        button.addEventListener('touchend', (e) => {
            e.stopPropagation();
        });
    });
});

function gameOver() {
    gameRunning = false;
    gameMessageText.textContent = 'Game Over! Score: ' + score;
    gameMessageOverlay.classList.remove('hidden');
}

function gameWin() {
    gameRunning = false;
    gameMessageText.textContent = 'You Win! Score: ' + score;
    gameMessageOverlay.classList.remove('hidden');
}