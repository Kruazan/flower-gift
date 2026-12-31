/* ==========================================================
   Telegram Mini App: интерактивный 3D ASCII-букет + музыка
   ========================================================== */

'use strict';

/* ---------- Telegram WebApp ---------- */
const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
    try {
        tg.setHeaderColor('#0a0a0f');
        tg.setBackgroundColor('#0a0a0f');
    } catch (e) { /* старые клиенты */ }
}

function haptic() {
    try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light'); } catch (e) {}
}

/* ---------- ?name=Имя ---------- */
(function personalize() {
    const params = new URLSearchParams(location.search);
    const name = params.get('name');
    const el = document.getElementById('greeting-text');
    if (el && name && name.trim()) {
        el.textContent = 'Для тебя, ' + name.trim() + ' ✨';
    }
})();

/* ==========================================================
   МАТЕМАТИКА
   ========================================================== */
const V3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ],
    norm: (a) => {
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
    },
    len: (a) => Math.hypot(a[0], a[1], a[2])
};

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }

/* ==========================================================
   ПАЛИТРА — розы: малиновые, бордовые, персиковые
   ========================================================== */
function hexRGB(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
const PALETTE = {
    petalDeep:  hexRGB('#7a1040'),   // глубокий бордо
    petalMid:   hexRGB('#c9184a'),   // малина
    petalLight: hexRGB('#ff5c8a'),   // ярко-розовый
    petalPeach: hexRGB('#ffb38a'),   // персиковый
    petalCream: hexRGB('#ffd9c2'),   // кремовый
    leafDeep:   hexRGB('#14532d'),   // тёмно-зелёный
    leafLight:  hexRGB('#4ade80'),   // светло-зелёный
    stem:       hexRGB('#166534'),   // стебель
    ribbonA:    hexRGB('#be185d'),   // лента малиновая
    ribbonB:    hexRGB('#7c3aed'),   // лента фиолетовая
    sepals:     hexRGB('#1a472a')    // чашелистики
};

function lerpRGB(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/* ==========================================================
   ГЕНЕРАЦИЯ ТОЧЕК
   ========================================================== */
const points = [];

// Плотность: очень высокая для реалистичности. 600 — букет как живая роза.
const DENSITY = 600;

function addPoint(p, n, color, glow, delay, size) {
    points.push({
        p: [p[0], p[1], p[2]],
        n: n ? [...n] : [0, 1, 0],
        color: [...color],
        glow, delay,
        size: size !== undefined ? size : 0.02
    });
}

/* ==========================================================
   ЛЕПЕСТОК РОЗЫ — реалистичная форма
   - Эллиптический контур с заострённым кончиком
   - Продольная складка (центральная жилка)
   - Поперечные морщинки (текстура лепестка)
   - Градиент: тёмный у основания → светлый на краю
   - Лёгкая волнистость края
   ========================================================== */
function petalPoints(center, normal, u, v, size, colorA, colorB, glowEdge, delay, curl, layers) {
    const nrm = V3.norm(normal);
    const nu = V3.norm(V3.sub(u, V3.scale(nrm, V3.dot(u, nrm))));
    const nv = V3.norm(V3.cross(nrm, nu));

    for (let layer = 0; layer < layers; layer++) {
        const shrink = 1 - layer * 0.25;
        const step = 1 / Math.sqrt(DENSITY) / Math.max(0.2, size * shrink);
        const r = size * shrink;
        for (let y = -r; y <= r; y += step) {
            for (let x = -r; x <= r; x += step) {
                // Координаты в пространстве лепестка: nx ∈ [-1,1] по ширине, ny ∈ [-1,1] по длине
                const nx = x / (r * 0.55);   // ширина уже длины — лепесток вытянут
                const ny = y / r;
                const d = nx * nx + ny * ny;
                if (d > 1) continue;

                // Вырез у основания (где лепесток крепится к чашелистику)
                if (ny < -0.3) {
                    const cutW = 0.3 + (ny + 0.3) * 0.9;
                    if (Math.abs(nx) > cutW) continue;
                }
                // Заострённый кончик: сужаем на ny > 0.6
                if (ny > 0.6 && Math.abs(nx) > (1 - ny) * 0.8) continue;

                // Продольная складка: приподнята по центру (nx≈0)
                const fold = Math.exp(-nx * nx * 8) * 0.015;
                // Поперечные морщинки: синусоидальные складки
                const wrinkles = Math.sin(ny * 12 + layer * 2) * 0.008 * (1 - Math.abs(nx));
                // Волнение края
                const edgeWobble = Math.sin(Math.atan2(ny, nx) * 7) * 0.02;

                const cu = Math.sin((ny + 1) * Math.PI * 0.5) * curl;
                const pos = V3.add(center,
                    V3.add(V3.scale(nu, x * (1 + edgeWobble)),
                           V3.add(V3.scale(nv, y),
                                  V3.scale(nrm, cu + fold + wrinkles + layer * 0.01))));

                // Цвет: градиент от основания (тёмный) к краю (светлый)
                const edge = Math.pow(Math.max(0, d - 0.35) / 0.65, 1.1);
                // Текстура: тонкие полосы по длине лепестка
                const veins = 0.92 + 0.08 * Math.sin(ny * 20);
                const col = lerpRGB(colorA, colorB, Math.min(1, edge * 1.3 + rand(0, 0.15)));
                const colShaded = [col[0] * veins, col[1] * veins, col[2] * veins];

                // Нормаль: базовая + рельеф складок
                const nrmX = nx * 0.3 + Math.cos(ny * 12) * 0.15;
                const nrmY = ny * 0.2;
                addPoint(pos, [nrmX, nrmY, 1], colShaded, edge * glowEdge, delay + rand(0, 0.05), size * 0.35);
            }
        }
    }
}

/* ==========================================================
   ЦВЕТОК РОЗЫ — 5 колец лепестков + чашелистики + сердцевина
   ========================================================== */
function flower(cx, cy, cz, scale, paletteIdx, delay) {
    const palettes = [
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalMid,  light: PALETTE.petalLight, peach: PALETTE.petalPeach },
        { deep: PALETTE.petalMid,   mid: PALETTE.petalLight, light: PALETTE.petalPeach, peach: PALETTE.petalCream },
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalPeach, light: PALETTE.petalCream, peach: PALETTE.petalLight },
        { deep: hexRGB('#9d174d'),  mid: PALETTE.petalLight, light: PALETTE.petalPeach, peach: PALETTE.petalCream },
        { deep: hexRGB('#be185d'),  mid: PALETTE.petalPeach, light: PALETTE.petalCream, peach: PALETTE.petalLight }
    ];
    const pal = palettes[paletteIdx % palettes.length];
    const rings = 5;

    // Чашелистики — зелёные «звёздочки» под бутоном
    const sepals = 5;
    for (let i = 0; i < sepals; i++) {
        const a = (i / sepals) * Math.PI * 2 + 0.3;
        const radial = [Math.cos(a), 0, Math.sin(a)];
        const tangent = [-Math.sin(a), 0, Math.cos(a)];
        const up = [0, 1, 0];
        const centerLocal = V3.add([cx, cy - 0.02 * scale, cz],
            V3.scale(radial, 0.03 * scale));
        // чашелистик смотрит вниз и наружу
        const nrm = V3.norm(V3.add(V3.scale(up, -0.3), V3.scale(radial, 0.7)));
        const u = V3.norm(V3.cross(tangent, nrm));
        const v = V3.norm(V3.cross(nrm, u));
        petalPoints(centerLocal, nrm, u, v, 0.12 * scale, PALETTE.sepals, PALETTE.leafDeep,
            0.2, delay - 0.02, 0.15, 1);
    }

    // Лепестки: от центра (ring=0) к краю (ring=rings-1)
    for (let ring = rings - 1; ring >= 0; ring--) {
        const t = ring / (rings - 1);   // 0 = центр, 1 = край
        const petals = ring === 0 ? 1 : 6 + ring * 2;
        // Раскрытие: внутренние кольца почти вертикальны, внешние — горизонтальны
        const tiltBase = ring === 0 ? 0.1 : 0.4 + t * 0.6;
        // Размер: внешние лепестки крупнее
        const size = (0.14 + t * 0.08) * scale;
        const layers = ring < 2 ? 2 : 1;

        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2 + ring * 0.85 + rand(-0.05, 0.05);
            const radial = [Math.cos(a), 0, Math.sin(a)];
            const tangent = [-Math.sin(a), 0, Math.cos(a)];
            const up = [0, 1, 0];

            // Смещение от центра: внутренние кольца плотнее
            const ringOffset = (0.005 + t * 0.03) * scale;
            const centerLocal = V3.add([cx, cy + Math.sin(a * 2.5) * 0.004, cz],
                V3.scale(radial, ringOffset));

            // Нормаль: от центра вверх и наружу
            const nrm = V3.norm(V3.add(V3.scale(up, Math.cos(tiltBase)), V3.scale(radial, Math.sin(tiltBase))));
            const u = V3.norm(V3.cross(tangent, nrm));
            const v = V3.norm(V3.cross(nrm, u));

            // Цвет: от глубокого в центре к светлому на краю
            const colA = lerpRGB(pal.deep, pal.mid, t * 0.8);
            const colB = lerpRGB(pal.light, pal.peach, t);
            petalPoints(centerLocal, nrm, u, v, size, colA, colB,
                0.4 + t * 0.6,   // glow: края ярче
                delay + ring * 0.04 + i * 0.008,
                0.15 + t * 0.35, // curl: края сильнее закручены
                layers);
        }
    }

    // Сердцевина: тугой центр с яркими точками
    for (let i = 0; i < 200; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0, 0.045 * scale);
        const p = [cx + Math.cos(a) * r, cy + rand(-0.004, 0.01) * scale, cz + Math.sin(a) * r];
        const col = lerpRGB(pal.light, pal.peach, Math.random());
        addPoint(p, [0, 1, 0], col, 0.9, delay, 0.015);
    }
}

/* ==========================================================
   СТЕБЕЛЬ — цилиндр с текстурой
   ========================================================== */
function stemPoints(x0, z0, x1, z1, yTop, yBot, thick, delay) {
    const dir = V3.norm([x1 - x0, yTop - yBot, z1 - z0]);
    const side = V3.norm(V3.cross(dir, [0, 1, 0]));
    const side2 = V3.cross(dir, side);
    const len = V3.len([x1 - x0, yTop - yBot, z1 - z0]);
    const step = 1 / Math.sqrt(DENSITY * 2);

    for (let t = 0; t <= 1; t += step / len) {
        const p = [x0 + (x1 - x0) * t, yBot + (yTop - yBot) * t, z0 + (z1 - z0) * t];
        for (let a = 0; a < Math.PI * 2; a += 0.35) {
            const off = V3.add(V3.scale(side, Math.cos(a) * thick), V3.scale(side2, Math.sin(a) * thick));
            const nrm = V3.norm(off);
            const shade = 0.55 + 0.45 * Math.sin(a);
            const col = lerpRGB(PALETTE.stem, PALETTE.leafDeep, rand(0, 0.3));
            addPoint(V3.add(p, off), nrm,
                [col[0] * shade, col[1] * shade, col[2] * shade], 0.03, delay + t * 0.1, 0.012);
        }
    }
}

/* ==========================================================
   ЛИСТ — вытянутая «капля» с центральной жилкой
   ========================================================== */
function leafPoints(base, angle, len, wid, delay) {
    const dir = [Math.cos(angle), 0.5 + rand(-0.08, 0.12), Math.sin(angle)];
    const d = V3.norm(dir);
    const side = V3.norm(V3.cross(d, [0, 1, 0]));
    const side2 = V3.cross(d, side);
    const step = 1 / Math.sqrt(DENSITY);

    for (let t = 0; t <= 1; t += step / len) {
        const w = wid * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.2);
        for (let s = -w; s <= w; s += step * 0.8) {
            const cup = (s / (wid || 1)) ** 2 * 0.03;
            const p = V3.add(base,
                V3.add(V3.scale(d, t * len),
                       V3.add(V3.scale(side, s), V3.scale(side2, -cup))));
            const nrm = V3.norm(V3.add([0, 1, 0], V3.scale(d, -0.35)));
            const tcol = t < 0.5 ? PALETTE.leafDeep : PALETTE.leafLight;
            const col = lerpRGB(tcol, PALETTE.leafLight, rand(0, 0.3));
            addPoint(p, nrm, col, 0.18 + t * 0.15, delay + t * 0.12, 0.018);
        }
    }
}

/* ==========================================================
   УПАКОВКА — конус с складками + ленты + бантик
   ========================================================== */
function wrapperPoints(delay) {
    const layers = [
        { r: 0.55, h: 1.05, col: lerpRGB(hexRGB('#e8b4c8'), PALETTE.ribbonA, 0.4) },
        { r: 0.44, h: 0.8, col: lerpRGB(hexRGB('#f5d0dc'), PALETTE.petalPeach, 0.5) }
    ];
    for (const L of layers) {
        const step = 1 / Math.sqrt(DENSITY * 1.3);
        for (let y = -L.h; y <= 0; y += step) {
            const rr = L.r * (1 + y / L.h * 0.8);
            const segs = Math.max(10, (Math.PI * 2 * rr) / step);
            for (let i = 0; i < segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const crease = 0.5 + 0.5 * Math.sin(a * 8 + y * 5);
                const p = [Math.cos(a) * rr, y, Math.sin(a) * rr];
                const nrm = [Math.cos(a), 0.3, Math.sin(a)];
                const col = lerpRGB(L.col, [255, 255, 255], crease * 0.2);
                addPoint(p, nrm, col, 0.1 + crease * 0.15, delay + Math.abs(y) * 0.12, 0.02);
            }
        }
    }
    // Ленты
    for (let k = 0; k < 3; k++) {
        const a0 = k * (Math.PI * 2 / 3) + 0.4;
        for (let t = -1.1; t <= 0; t += 0.015) {
            for (let w = -0.03; w <= 0.03; w += 0.015) {
                const rr = 0.55 * (1 + t / 1.05 * 0.8) + w;
                const a = a0 + t * 0.85;
                const p = [Math.cos(a) * rr, t, Math.sin(a) * rr];
                const col = k % 2 ? PALETTE.ribbonA : PALETTE.ribbonB;
                const shade = 0.7 + 0.3 * Math.sin(t * 9);
                addPoint(p, [Math.cos(a), 0, Math.sin(a)],
                    [col[0] * shade, col[1] * shade, col[2] * shade], 0.3, 0.5 + Math.abs(t) * 0.1, 0.018);
            }
        }
    }
    // Бантик
    for (let i = 0; i < 70; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0.02, 0.13);
        const p = [Math.cos(a) * r, rand(-0.02, 0.04), Math.sin(a) * r];
        const col = i % 2 ? PALETTE.ribbonA : PALETTE.ribbonB;
        addPoint(p, [0, 1, 0], col, 0.5, 0.55, 0.02);
    }
}

/* ==========================================================
   КУСТОВАЯ РОЗА — ветка с множеством мелких цветков
   ========================================================== */
function roseSpray(x, y, z, scale, paletteIdx, delay) {
    const h = rand(0.3, 0.45) * scale;   // ниже стебель — цветы ближе к упаковке
    const bendX = rand(-0.15, 0.15) * scale;
    const bendZ = rand(-0.15, 0.15) * scale;

    // Главный стебель — изогнутый
    const segs = 3;
    let px = x, py = y, pz = z;
    for (let s = 0; s < segs; s++) {
        const t = (s + 1) / segs;
        const nx = x + bendX * t * t;
        const nz = z + bendZ * t * t;
        const ny = y - h * t;
        stemPoints(px, pz, nx, nz, ny, py, 0.008 * scale + 0.004, delay * 0.3 + s * 0.03);
        px = nx; py = ny; pz = nz;
    }

    // Боковые веточки — 4-5
    const sideBranches = 4 + (Math.random() * 2 | 0);
    const branchTips = [];
    for (let b = 0; b < sideBranches; b++) {
        const ba = rand(0, Math.PI * 2);
        const bl = rand(0.12, 0.28) * scale;
        const bx = x + Math.cos(ba) * bl;
        const bz = z + Math.sin(ba) * bl;
        const by = y - h * rand(0.2, 0.65);
        stemPoints(x, z, bx, bz, by, y - h * 0.08, 0.005 * scale + 0.003, delay * 0.3 + 0.05);
        branchTips.push([bx, by, bz]);
    }
    branchTips.push([x + bendX, y - h, z + bendZ]); // верхушка

    // Листья — 5-7
    const leafCount = 5 + (Math.random() * 3 | 0);
    for (let l = 0; l < leafCount; l++) {
        const la = rand(0, Math.PI * 2);
        const ly = y - h * rand(0.1, 0.75);
        const lr = rand(0.02, 0.05) * scale;
        leafPoints(
            [x + Math.cos(la) * lr, ly, z + Math.sin(la) * lr],
            la, rand(0.15, 0.3) * scale, rand(0.06, 0.1) * scale,
            delay * 0.3 + 0.08
        );
    }

    // Цветки — 2-3 на ветку
    for (const [tx, ty, tz] of branchTips) {
        const count = 2 + (Math.random() * 2 | 0);
        for (let c = 0; c < count; c++) {
            const cs = rand(0.1, 0.17) * scale;
            const ox = rand(-0.025, 0.025) * scale;
            const oz = rand(-0.025, 0.025) * scale;
            const oy = rand(-0.02, 0.025) * scale;
            flower(tx + ox, ty + oy, tz + oz, cs, paletteIdx + (Math.random() * 3 | 0), delay + rand(0.08, 0.2));
        }
    }
}

/* ==========================================================
   СБОРКА БУКЕТА — 5 кустовых роз + акценты + листья
   ========================================================== */
function buildBouquet() {
    // 6 кустовых роз по кругу — ближе к упаковке
    const sprays = 6;
    for (let i = 0; i < sprays; i++) {
        const a = (i / sprays) * Math.PI * 2 + rand(-0.2, 0.2);
        const r = rand(0.02, 0.28);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const y = rand(0.95, 1.3);   // ниже — цветы ближе к упаковке
        const s = rand(0.75, 1.0);
        roseSpray(x, y, z, s, i % 5, 0.05 + i * 0.05);
    }

    // 3 акцентные розы — крупнее, но не высоко
    for (let i = 0; i < 3; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(0, 0.1);
        flower(Math.cos(a) * r, rand(1.4, 1.6), Math.sin(a) * r,
            rand(0.28, 0.42), i % 5, 0.4 + i * 0.05);
    }

    // Листья между кустами — тоже ниже
    for (let i = 0; i < 10; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(0.08, 0.38);
        leafPoints(
            [Math.cos(a) * r, rand(-0.45, -0.05), Math.sin(a) * r],
            a, rand(0.35, 0.55), rand(0.1, 0.16),
            0.07 + Math.random() * 0.1
        );
    }

    wrapperPoints(0.42);
}

buildBouquet();

/* ==========================================================
   ASCII-РЕНДЕРЕР С Z-БУФЕРОМ
   ========================================================== */
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

let COLS = 0, ROWS = 0, CELL_W = 0, CELL_H = 0;
let bufZ = null, bufR = null, bufG = null, bufB = null;

// Плотные символы для градации яркости
const CHARS = '@%#*+=-:. ';  // от яркого к тёмному
const CHARS_DENSE = '█▓▒░·'; // альтернатива для очень ярких участков
const LIGHT_DIR = V3.norm([-0.5, 0.8, 0.6]);
const AMBIENT = 0.4;

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Ячейка ~2px — экстремально мелкая, максимум колонок.
    // innerWidth/350 → на телефоне ~390 колонок, символы ~1.2px.
    // Это даёт «кинематографическое» разрешение ASCII.
    CELL_W = Math.max(2, Math.floor(innerWidth / 350));
    CELL_H = Math.floor(CELL_W * 1.3);
    COLS = Math.ceil(innerWidth / CELL_W);
    ROWS = Math.ceil(innerHeight / CELL_H);

    const N = COLS * ROWS;
    bufZ = new Float32Array(N);
    bufR = new Uint8Array(N);
    bufG = new Uint8Array(N);
    bufB = new Uint8Array(N);
    canvas._off = null;
    canvas._offCtx = null;
}
resize();
window.addEventListener('resize', resize);

/* ---------- Камера ---------- */
const cam = {
    yaw: 0.8,
    pitch: -0.08,
    velYaw: 0, velPitch: 0,
    zoom: 1,
    dist: 5.5,
    target: [0, 0.4, 0]
};
let bloom = 0;
let bloomTarget = 0;

/* ---------- Ввод ---------- */
let dragging = false, lastX = 0, lastY = 0, lastT = 0;
let pinchDist = 0;
const pointers = new Map();

canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
        dragging = true;
        lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        cam.velYaw = cam.velPitch = 0;
    } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        dragging = false;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});

canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) {
            cam.zoom = clamp(cam.zoom * (d / pinchDist), 0.5, 2.0);
        }
        pinchDist = d;
        return;
    }
    if (!dragging) return;

    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    const dx = e.clientX - lastX, dy = e.clientY - lastY;

    cam.yaw += dx * 0.004;
    cam.pitch = clamp(cam.pitch + dy * 0.0035, -0.9, 0.9);
    cam.velYaw = (dx * 0.004) / (dt / 1000) * 0.3;
    cam.velPitch = (dy * 0.0035) / (dt / 1000) * 0.3;

    lastX = e.clientX; lastY = e.clientY; lastT = now;
});

function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0) dragging = false;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.5, 2.0);
}, { passive: false });

let autoYaw = 0;

/* ==========================================================
   РЕНДЕР-КАДР
   ========================================================== */
const FOV = 3.0;

function render(t) {
    /* --- инерция --- */
    if (!dragging) {
        cam.yaw += cam.velYaw * 0.016;
        cam.pitch = clamp(cam.pitch + cam.velPitch * 0.016, -0.9, 0.9);
        cam.velYaw *= 0.92;
        cam.velPitch *= 0.92;
        if (Math.abs(cam.velYaw) < 0.0003) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.0003) cam.velPitch = 0;
    }
    autoYaw += 0.0012;

    /* --- раскрытие --- */
    bloom += (bloomTarget - bloom) * 0.04;
    if (Math.abs(bloomTarget - bloom) < 0.001) bloom = bloomTarget;

    const breathe = 1 + Math.sin(t * 0.0009) * 0.004;
    const dist = (cam.dist / cam.zoom) * breathe;

    /* --- камера --- */
    const viewYaw = cam.yaw + autoYaw * 0.15;
    const viewPitch = cam.pitch;

    const campos = [
        cam.target[0] + Math.sin(viewYaw) * Math.cos(viewPitch) * dist,
        cam.target[1] - Math.sin(viewPitch) * dist,
        cam.target[2] + Math.cos(viewYaw) * Math.cos(viewPitch) * dist
    ];
    const fwd = V3.norm(V3.sub(cam.target, campos));
    const worldUp = [0, 1, 0];
    const right = V3.norm(V3.cross(fwd, worldUp));
    const up = V3.cross(right, fwd);

    /* --- z-буфер --- */
    bufZ.fill(1e9);

    const f = (Math.min(COLS, ROWS) * CELL_W) / FOV * cam.zoom * 0.75;
    const cxm = COLS / 2, cym = ROWS / 2;
    const light = LIGHT_DIR;

    /* --- проход по точкам --- */
    for (let i = 0; i < points.length; i++) {
        const pt = points[i];

        /* --- раскрытие букета --- */
        const k = bloomEase(pt.delay);
        let px = pt.p[0], py = pt.p[1], pz = pt.p[2];
        px *= (0.08 + 0.92 * k);
        py = 0.25 + (py - 0.25) * (0.03 + 0.97 * k) + Math.sin(t * 0.0015 + i) * 0.002 * k;
        pz *= (0.08 + 0.92 * k);
        const sway = k * (1 - k) * 2.5;
        px += Math.sin(t * 0.0007 + i * 0.4) * 0.003 * sway;
        pz += Math.cos(t * 0.0009 + i * 0.6) * 0.003 * sway;

        /* --- view-трансформация --- */
        const wx = px - campos[0];
        const wy = py - campos[1];
        const wz = pz - campos[2];

        const vx = V3.dot([wx, wy, wz], right);
        const vy = V3.dot([wx, wy, wz], up);
        const vz = V3.dot([wx, wy, wz], fwd);

        if (vz < 0.15) continue;

        const sx = cxm + (vx / vz) * f;
        const sy = cym - (vy / vz) * f;

        /* --- размер пятна на экране --- */
        const worldSize = pt.size || 0.015;
        const projSize = (worldSize / vz) * f;
        const cover = Math.max(1, Math.ceil(projSize / CELL_W));
        const maxCover = Math.min(cover, 2);

        const xi0 = sx | 0, yi0 = sy | 0;
        if (xi0 < -maxCover || xi0 >= COLS + maxCover || yi0 < -maxCover || yi0 >= ROWS + maxCover) continue;

        /* --- освещение --- */
        const nView = [
            V3.dot(pt.n, right),
            V3.dot(pt.n, up),
            V3.dot(pt.n, fwd)
        ];
        const lView = [
            V3.dot(light, right),
            V3.dot(light, up),
            V3.dot(light, fwd)
        ];

        const ndl = Math.max(0, nView[0] * lView[0] + nView[1] * lView[1] + nView[2] * lView[2]);
        const rim = Math.pow(1 - Math.max(0, ndl), 1.6);
        const intensity = AMBIENT + ndl * 0.6 + rim * 0.4 + pt.glow * 0.2;
        const shade = clamp(intensity, 0.08, 1.3);
        const fog = clamp(1.4 - vz * 0.04, 0.4, 1);
        const cr = clamp(pt.color[0] * shade * fog, 0, 255);
        const cg = clamp(pt.color[1] * shade * fog, 0, 255);
        const cb = clamp(pt.color[2] * shade * fog, 0, 255);

        /* --- запись в z-буфер --- */
        for (let dy = -maxCover; dy <= maxCover; dy++) {
            for (let dx = -maxCover; dx <= maxCover; dx++) {
                if (dx * dx + dy * dy > maxCover * maxCover) continue;
                const xi = xi0 + dx, yi = yi0 + dy;
                if (xi < 0 || xi >= COLS || yi < 0 || yi >= ROWS) continue;
                const ci = yi * COLS + xi;
                if (vz >= bufZ[ci]) continue;
                const falloff = 1 - Math.sqrt(dx * dx + dy * dy) / (maxCover + 0.2);
                const f2 = clamp(falloff, 0.1, 1);
                bufZ[ci] = vz;
                bufR[ci] = clamp(cr * f2, 0, 255);
                bufG[ci] = clamp(cg * f2, 0, 255);
                bufB[ci] = clamp(cb * f2, 0, 255);
            }
        }
    }

    /* ---- отрисовка ---- */
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#07070a';
    ctx.fillRect(0, 0, innerWidth, innerHeight);

    drawGlyphs();
}

/* ---- ASCII-отрисовка ---- */
const glyphList = [];
function drawGlyphs() {
    glyphList.length = 0;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = y * COLS + x;
            if (bufZ[i] > 1e8) continue;
            glyphList.push(i);
        }
    }
    if (glyphList.length === 0) return;

    // Шрифт: символ ~80% ширины ячейки — очень мелко.
    // Courier New ширина ≈ 0.6em → fontSize = CELL_W * 0.8 / 0.6 = CELL_W * 1.33.
    const fontSize = CELL_W * 1.33;
    ctx.font = `${fontSize}px 'Courier New', 'Lucida Console', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.imageSmoothingEnabled = false;

    for (const i of glyphList) {
        const lum = (bufR[i] * 0.3 + bufG[i] * 0.6 + bufB[i] * 0.1) / 255;
        // Яркие участки → плотные символы (@#%), тёмные → разреженные (.·)
        const chIdx = clamp((lum * (CHARS.length - 1)) | 0, 0, CHARS.length - 1);
        const x = (i % COLS) * CELL_W + CELL_W * 0.5;
        const y = ((i / COLS) | 0) * CELL_H + CELL_H * 0.5;
        ctx.fillStyle = `rgb(${bufR[i]},${bufG[i]},${bufB[i]})`;
        ctx.fillText(CHARS[chIdx], x, y);
    }
}

/* easeOutBack для раскрытия */
function bloomEase(delay) {
    const t = clamp((bloom - delay * 0.75) / 0.25, 0, 1);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/* ==========================================================
   СТАРТОВЫЙ ЭКРАН + МУЗЫКА
   ========================================================== */
const intro = document.getElementById('intro');
const openBtn = document.getElementById('open-btn');
const soundBtn = document.getElementById('sound-toggle');
const greeting = document.getElementById('greeting');
const music = document.getElementById('bg-music');

let musicOn = true;
let musicStarted = false;
let fadeTimer = null;

soundBtn.addEventListener('click', () => {
    haptic();
    musicOn = !musicOn;
    soundBtn.textContent = musicOn ? '🔊' : '🔇';
    if (musicStarted) {
        if (musicOn) fadeMusic(1); else fadeMusic(0);
    }
});

function fadeMusic(target) {
    if (fadeTimer) clearInterval(fadeTimer);
    const step = target > music.volume ? 0.04 : -0.04;
    fadeTimer = setInterval(() => {
        music.volume = clamp(music.volume + step, 0, 1);
        if ((step > 0 && music.volume >= target) || (step < 0 && music.volume <= target)) {
            clearInterval(fadeTimer);
            fadeTimer = null;
        }
    }, 50);
}

openBtn.addEventListener('click', () => {
    haptic();
    intro.classList.add('hidden');
    bloomTarget = 1;

    music.volume = 0;
    musicStarted = true;
    const playPromise = music.play();
    if (playPromise && playPromise.catch) {
        playPromise.catch(() => {
            const kick = () => { music.play().then(() => fadeMusic(1)).catch(() => {}); };
            document.addEventListener('pointerdown', kick, { once: true });
            document.addEventListener('touchend', kick, { once: true });
        });
    }
    fadeMusic(1);

    setTimeout(() => greeting.classList.add('visible'), 1200);
});

/* ==========================================================
   ГЛАВНЫЙ ЦИКЛ
   ========================================================== */
function loop(t) {
    render(t);
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
