const { Jimp } = require('jimp');
const fs = require('fs');

async function cropFrames() {
    console.log("Loading game_sheet.png...");
    const image = await Jimp.read('assets/game_sheet.png');
    const width = image.bitmap.width;
    const height = image.bitmap.height;

    const visited = new Uint8Array(width * height);
    const components = [];

    function getIndex(x, y) {
        return y * width + x;
    }

    console.log("Finding connected components...");
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (visited[getIndex(x, y)]) continue;

            const idx = (y * width + x) * 4;
            const alpha = image.bitmap.data[idx + 3];

            if (alpha < 10) {
                visited[getIndex(x, y)] = 1;
                continue;
            }

            // BFS
            let minX = x, maxX = x, minY = y, maxY = y;
            const queue = [[x, y]];
            visited[getIndex(x, y)] = 1;

            let head = 0;
            while (head < queue.length) {
                const [cx, cy] = queue[head++];
                if (cx < minX) minX = cx;
                if (cx > maxX) maxX = cx;
                if (cy < minY) minY = cy;
                if (cy > maxY) maxY = cy;

                const neighbors = [
                    [cx-1, cy], [cx+1, cy], [cx, cy-1], [cx, cy+1],
                    [cx-1, cy-1], [cx+1, cy-1], [cx-1, cy+1], [cx+1, cy+1]
                ];

                for (const [nx, ny] of neighbors) {
                    if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                        const nIdx = getIndex(nx, ny);
                        if (!visited[nIdx]) {
                            const pIdx = (ny * width + nx) * 4;
                            if (image.bitmap.data[pIdx + 3] >= 10) {
                                visited[nIdx] = 1;
                                queue.push([nx, ny]);
                            }
                        }
                    }
                }
            }

            components.push({ minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 });
        }
    }

    console.log(`Found ${components.length} components.`);

    // Filter text and tiny artifacts (avatars are approx 100x100)
    // Filter out huge things like backgrounds if any
    const valid = components.filter(c => c.w > 40 && c.h > 50 && c.w < 200 && c.h < 200 && c.minY < 550);
    console.log(`Filtered to ${valid.length} character components.`);

    // Group into rows
    valid.sort((a, b) => a.minY - b.minY);
    
    const rows = [];
    let currentRow = [];
    let lastY = -1;

    for (const c of valid) {
        if (lastY === -1 || Math.abs(c.minY - lastY) < 40) {
            currentRow.push(c);
        } else {
            rows.push(currentRow);
            currentRow = [c];
        }
        lastY = c.minY;
    }
    if (currentRow.length > 0) rows.push(currentRow);

    console.log(`Found ${rows.length} rows of animations.`);

    const states = ['idle', 'run', 'chase', 'escape'];
    for (let r = 0; r < rows.length && r < states.length; r++) {
        const row = rows[r];
        row.sort((a, b) => a.minX - b.minX);
        const state = states[r];
        
        console.log(`Row ${state}: found ${row.length} frames.`);
        for (let f = 0; f < Math.min(row.length, 6); f++) {
            const c = row[f];
            // Add padding
            const pad = 10;
            let px = Math.max(0, c.minX - pad);
            let py = Math.max(0, c.minY - pad);
            let pw = Math.min(width - px, c.w + pad*2);
            let ph = Math.min(height - py, c.h + pad*2);

            // Make sure all frames are a uniform size (e.g. 128x128) if possible, or just exact bounds
            // The user wanted individual frames, so we can just crop them exact
            const clone = image.clone();
            clone.crop(px, py, pw, ph);
            await clone.writeAsync(`assets/${state}_${f}.png`);
            console.log(`Saved assets/${state}_${f}.png`);
        }
    }

    console.log("Done.");
}

cropFrames().catch(console.error);
