document.addEventListener('DOMContentLoaded', () => {
    const spriteSelect = document.getElementById('sprite-select');
    const gridContainer = document.getElementById('grid-container');
    const generateBtn = document.getElementById('generate-btn');
    const exportOutput = document.getElementById('export-output');
    const mirrorHorizontalBtn = document.getElementById('mirror-horizontal-btn');
    const mirrorVerticalBtn = document.getElementById('mirror-vertical-btn');
    const rotateClockwiseBtn = document.getElementById('rotate-clockwise-btn');
    const rotateAntiClockwiseBtn = document.getElementById('rotate-anticlockwise-btn');
    const copyFromSelect = document.getElementById('copy-from-select');
    const pasteBtn = document.getElementById('paste-btn');
    const color1Btn = document.getElementById('color1-btn');
    const color2Btn = document.getElementById('color2-btn');

    let sprites = window.SPRITES || {};
    let currentSpriteName = '';
    let currentSpriteData = [];
    let allSpritesData = {};
    let isMouseDown = false;
    let drawMode = 0; // 0 = none, 1 = draw color1, 2 = draw color2, 3 = erase (transparent)
    let selectedColor = 1; // 1 = color1, 2 = color2/black

    function init() {
        for (const name in sprites) {
            if (typeof sprites[name] === 'object' && Array.isArray(sprites[name])) {
                allSpritesData[name] = JSON.parse(JSON.stringify(sprites[name]));
            }
        }

        populateSpriteSelect();
        populateCopyFromSelect();
        createGrid();
        loadSprite(Object.keys(allSpritesData)[0]);
        spriteSelect.addEventListener('change', (e) => loadSprite(e.target.value));
        generateBtn.addEventListener('click', generateGraphicsFile);

        mirrorHorizontalBtn.addEventListener('click', mirrorHorizontal);
        mirrorVerticalBtn.addEventListener('click', mirrorVertical);
        rotateClockwiseBtn.addEventListener('click', rotateClockwise);
        rotateAntiClockwiseBtn.addEventListener('click', rotateAntiClockwise);
        pasteBtn.addEventListener('click', pasteSprite);

        // Color selection buttons
        color1Btn.addEventListener('click', () => selectColor(1));
        color2Btn.addEventListener('click', () => selectColor(2));

        gridContainer.addEventListener('contextmenu', (e) => e.preventDefault());

        gridContainer.addEventListener('mousedown', (e) => {
            isMouseDown = true;
            if (e.button === 0) { // Left click - draw selected color
                drawMode = selectedColor;
            } else if (e.button === 2) { // Right click - transparent
                drawMode = 3;
            }
            applyTool(e);
        });

        gridContainer.addEventListener('mousemove', (e) => {
            if (isMouseDown) {
                applyTool(e);
            }
        });

        window.addEventListener('mouseup', () => {
            isMouseDown = false;
            drawMode = 0;
        });
    }

    function selectColor(color) {
        selectedColor = color;
        // Update button states
        color1Btn.classList.toggle('active', color === 1);
        color2Btn.classList.toggle('active', color === 2);
    }

    function populateSpriteSelect() {
        for (const name in allSpritesData) {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            spriteSelect.appendChild(option);
        }
    }

    function populateCopyFromSelect() {
        for (const name in allSpritesData) {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            copyFromSelect.appendChild(option);
        }
    }

    function createGrid() {
        for (let i = 0; i < 21 * 21; i++) {
            const pixel = document.createElement('div');
            pixel.classList.add('pixel');
            pixel.dataset.index = i;
            gridContainer.appendChild(pixel);
        }
    }

    function loadSprite(name) {
        if (!name || !allSpritesData[name]) return;
        spriteSelect.value = name;
        currentSpriteName = name;
        currentSpriteData = allSpritesData[name];
        renderSprite();
    }

    function renderSprite() {
        for (let i = 0; i < 21 * 21; i++) {
            const row = Math.floor(i / 21);
            const col = i % 21;
            const pixel = gridContainer.children[i];
            const value = currentSpriteData[row][col];
            
            // Remove all color classes
            pixel.classList.remove('color1', 'color2', 'transparent');
            
            // Add appropriate class based on value
            if (value === 1) {
                pixel.classList.add('color1');
            } else if (value === 2) {
                pixel.classList.add('color2');
            } else {
                pixel.classList.add('transparent');
            }
        }
    }

    function applyTool(e) {
        if (e.target.classList.contains('pixel')) {
            const index = parseInt(e.target.dataset.index, 10);
            const row = Math.floor(index / 21);
            const col = index % 21;
            let value = currentSpriteData[row][col];

            if (drawMode === 1) { // Color 1
                value = 1;
            } else if (drawMode === 2) { // Color 2 (black)
                value = 2;
            } else if (drawMode === 3) { // Transparent
                value = 0;
            }

            if (currentSpriteData[row][col] !== value) {
                currentSpriteData[row][col] = value;
                renderSprite();
            }
        }
    }

    function mirrorHorizontal() {
        currentSpriteData.forEach(row => row.reverse());
        renderSprite();
    }

    function mirrorVertical() {
        currentSpriteData.reverse();
        renderSprite();
    }

    function rotateClockwise() {
        const size = currentSpriteData.length;
        const newSprite = Array.from({ length: size }, () => Array(size).fill(0));
        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                newSprite[col][size - 1 - row] = currentSpriteData[row][col];
            }
        }
        allSpritesData[currentSpriteName] = newSprite;
        currentSpriteData = newSprite;
        renderSprite();
    }

    function rotateAntiClockwise() {
        const size = currentSpriteData.length;
        const newSprite = Array.from({ length: size }, () => Array(size).fill(0));
        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                newSprite[size - 1 - col][row] = currentSpriteData[row][col];
            }
        }
        allSpritesData[currentSpriteName] = newSprite;
        currentSpriteData = newSprite;
        renderSprite();
    }

    function pasteSprite() {
        const spriteToCopyName = copyFromSelect.value;
        const spriteToCopy = allSpritesData[spriteToCopyName];
        if (spriteToCopy) {
            allSpritesData[currentSpriteName] = JSON.parse(JSON.stringify(spriteToCopy));
            loadSprite(currentSpriteName);
        }
    }

    function generateGraphicsFile() {
        let output = `// Snake Pit Game Graphics - 21x21 Pixel Art Sprites\n// Each sprite is a 21x21 array where 0 = transparent, 1 = filled pixel, 2 = black\n\n`;

        for (const name in allSpritesData) {
            output += `const ${name} = [\n`;
            for (let row = 0; row < 21; row++) {
                const comma = row < 20 ? ',' : '';
                output += `  [${allSpritesData[name][row].join(',')}]${comma}\n`;
            }
            output += `];\n\n`;
        }

        output += `// Sprite drawing function\nfunction drawPixelSprite(ctx, x, y, sprite, color) {\n    for (let row = 0; row < 21; row++) {\n        for (let col = 0; col < 21; col++) {\n            const pixel = sprite[row][col];\n            if (pixel === 1) {\n                ctx.fillStyle = color;\n                ctx.fillRect(x + col, y + row, 1, 1);\n            } else if (pixel === 2) {\n                ctx.fillStyle = '#000000'; // Black pixels\n                ctx.fillRect(x + col, y + row, 1, 1);\n            }\n            // pixel === 0 = transparent, don't draw anything\n        }\n    }\n}\n\n`;

        output += `// Export sprites for use in game\nwindow.SPRITES = {\n`;
        output += `    // Snake parts\n`;
        for (const name in allSpritesData) {
            output += `    ${name},\n`;
        }
        output += `    // Drawing function\n`;
        output += `    drawPixelSprite\n`;
        output += `};\n`;

        exportOutput.value = output;
    }

    init();
});