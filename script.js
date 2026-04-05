document.addEventListener('DOMContentLoaded', () => {
    const boardSize = 4;
    let grid = [];
    let score = 0;
    let bestScore = localStorage.getItem('2048-bestScore') || 0;
    let gameWon = false;
    let gameOver = false;

    // DOM Элементы
    const scoreElement = document.getElementById('score');
    const bestScoreElement = document.getElementById('best-score');
    const tileContainer = document.getElementById('tile-container');
    const gameBoard = document.getElementById('game-board');
    const dialog = document.getElementById('game-dialog');
    const dialogTitle = document.getElementById('dialog-title');
    const dialogScore = document.getElementById('dialog-score');
    const dialogPrimaryBtn = document.getElementById('dialog-primary-btn');
    const dialogSecondaryBtn = document.getElementById('dialog-secondary-btn');

    // Инициализация
    bestScoreElement.textContent = bestScore;
    initGrid();
    setupInput();

    document.getElementById('new-game-btn').addEventListener('click', resetGame);
    dialogPrimaryBtn.addEventListener('click', () => {
        dialog.close();
        if (gameOver) resetGame();
        else { gameWon = true; /* Продолжаем игру */ }
    });

    function initGrid() {
        // Создаем фоновую сетку
        for (let i = 0; i < boardSize; i++) {
            const row = document.createElement('div');
            row.className = 'grid-row';
            for (let j = 0; j < boardSize; j++) {
                const cell = document.createElement('div');
                cell.className = 'grid-cell';
                row.appendChild(cell);
            }
            gameBoard.appendChild(row);
        }
        resetGame();
    }

    function resetGame() {
        grid = Array(boardSize).fill().map(() => Array(boardSize).fill(0));
        score = 0;
        gameWon = false;
        gameOver = false;
        tileContainer.innerHTML = '';
        updateScore(0);
        addRandomTile();
        addRandomTile();
        renderBoard();
        
        // Восстановление стейта из localStorage если нужно
        localStorage.removeItem('2048-gameState'); 
    }

    function addRandomTile() {
        const emptyCells = [];
        for (let r = 0; r < boardSize; r++) {
            for (let c = 0; c < boardSize; c++) {
                if (grid[r][c] === 0) emptyCells.push({ r, c });
            }
        }
        if (emptyCells.length > 0) {
            const { r, c } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
            grid[r][c] = Math.random() < 0.9 ? 2 : 4;
        }
    }

    // Рендер плиток
    function renderBoard(mergedTiles = []) {
        tileContainer.innerHTML = '';
        
        // Получаем CSS переменные для расчета позиций
        const computedStyle = getComputedStyle(document.documentElement);
        const gap = parseInt(computedStyle.getPropertyValue('--cell-gap')) || 12;

        for (let r = 0; r < boardSize; r++) {
            for (let c = 0; c < boardSize; c++) {
                if (grid[r][c] !== 0) {
                    const tile = document.createElement('div');
                    const val = grid[r][c];
                    tile.className = `tile tile-${val > 2048 ? 'super' : val}`;
                    tile.textContent = val;
                    
                    // Вычисляем позицию: gap + (размер_ячейки + gap) * индекс
                    // Проще использовать calc() для точного совпадения с CSS
                    tile.style.top = `calc(var(--cell-gap) + ${r} * (var(--cell-size) + var(--cell-gap)))`;
                    tile.style.left = `calc(var(--cell-gap) + ${c} * (var(--cell-size) + var(--cell-gap)))`;

                    // Эффект слияния
                    if (mergedTiles.some(m => m.r === r && m.c === c)) {
                        tile.classList.add('tile-merged');
                    }

                    tileContainer.appendChild(tile);
                }
            }
        }
        saveGameState();
    }

    // Логика движения
    function move(direction) {
        if (gameOver) return;
        
        let moved = false;
        let mergedThisTurn = [];
        
        // Создаем копию для проверки изменений
        const oldGrid = JSON.stringify(grid);

        // Функция поворота матрицы (упрощает логику до одного направления)
        const rotateLeft = (matrix) => matrix[0].map((val, index) => matrix.map(row => row[index]).reverse());
        const rotateRight = (matrix) => matrix[0].map((val, index) => matrix.map(row => row[index]).reverse()).reverse();

        // Всегда сдвигаем влево, просто поворачиваем доску перед этим
        let rotations = 0;
        if (direction === 'Right') rotations = 2;
        else if (direction === 'Down') rotations = 1;
        else if (direction === 'Up') rotations = 3;

        for (let i = 0; i < rotations; i++) grid = rotateLeft(grid);

        // Сдвиг и слияние влево
        for (let r = 0; r < boardSize; r++) {
            let row = grid[r].filter(val => val !== 0);
            for (let c = 0; c < row.length - 1; c++) {
                if (row[c] === row[c + 1]) {
                    row[c] *= 2;
                    updateScore(row[c]);
                    if (row[c] === 2048 && !gameWon) showWinDialog();
                    
                    // Вычисляем оригинальные координаты для анимации
                    let origR = r, origC = c;
                    if (rotations === 1) { origR = c; origC = boardSize - 1 - r; } // Down
                    else if (rotations === 2) { origR = boardSize - 1 - r; origC = boardSize - 1 - c; } // Right
                    else if (rotations === 3) { origR = boardSize - 1 - c; origC = r; } // Up
                    mergedThisTurn.push({r: origR, c: origC});

                    row.splice(c + 1, 1);
                }
            }
            while (row.length < boardSize) row.push(0);
            grid[r] = row;
        }

        // Поворачиваем обратно
        for (let i = 0; i < (4 - rotations) % 4; i++) grid = rotateLeft(grid);

        if (oldGrid !== JSON.stringify(grid)) {
            addRandomTile();
            renderBoard(mergedThisTurn);
            checkGameOver();
        }
    }

    function updateScore(points) {
        if (points > 0) score += points;
        scoreElement.textContent = score;
        if (score > bestScore) {
            bestScore = score;
            bestScoreElement.textContent = bestScore;
            localStorage.setItem('2048-bestScore', bestScore);
        }
    }

    function checkGameOver() {
        let hasMoves = false;
        for (let r = 0; r < boardSize; r++) {
            for (let c = 0; c < boardSize; c++) {
                if (grid[r][c] === 0) hasMoves = true;
                if (c < boardSize - 1 && grid[r][c] === grid[r][c + 1]) hasMoves = true;
                if (r < boardSize - 1 && grid[r][c] === grid[r + 1][c]) hasMoves = true;
            }
        }
        if (!hasMoves) {
            gameOver = true;
            showGameOverDialog();
        }
    }

    // Диалоговые окна (M3)
    function showWinDialog() {
        dialogTitle.textContent = "Победа!";
        dialogScore.textContent = score;
        dialogPrimaryBtn.textContent = "Продолжить играть";
        dialogSecondaryBtn.style.display = 'inline-block';
        dialogSecondaryBtn.onclick = () => { dialog.close(); resetGame(); };
        dialog.showModal();
    }

    function showGameOverDialog() {
        dialogTitle.textContent = "Игра окончена";
        dialogScore.textContent = score;
        dialogPrimaryBtn.textContent = "Попробовать снова";
        dialogSecondaryBtn.style.display = 'none';
        dialog.showModal();
    }

    function saveGameState() {
        const state = { grid, score, gameWon, gameOver };
        localStorage.setItem('2048-gameState', JSON.stringify(state));
    }

    // Управление
    function setupInput() {
        // Клавиатура
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowUp') { e.preventDefault(); move('Up'); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); move('Down'); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); move('Left'); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); move('Right'); }
        });

        // Свайпы для мобильных (отлично работает на телефонах)
        let touchStartX = 0;
        let touchStartY = 0;

        gameBoard.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        }, { passive: false });

        gameBoard.addEventListener('touchend', (e) => {
            if (!touchStartX || !touchStartY) return;
            
            let touchEndX = e.changedTouches[0].clientX;
            let touchEndY = e.changedTouches[0].clientY;
            
            let dx = touchEndX - touchStartX;
            let dy = touchEndY - touchStartY;
            
            if (Math.abs(dx) > Math.abs(dy)) {
                if (Math.abs(dx) > 30) {
                    if (dx > 0) move('Right');
                    else move('Left');
                }
            } else {
                if (Math.abs(dy) > 30) {
                    if (dy > 0) move('Down');
                    else move('Up');
                }
            }
            touchStartX = 0;
            touchStartY = 0;
        }, { passive: false });

        // Восстановление игры
        const savedState = localStorage.getItem('2048-gameState');
        if (savedState) {
            const state = JSON.parse(savedState);
            if (!state.gameOver) {
                grid = state.grid;
                score = state.score;
                gameWon = state.gameWon;
                gameOver = state.gameOver;
                updateScore(0);
                renderBoard();
            }
        }
    }
});
