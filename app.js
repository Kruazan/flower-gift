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
   МАТЕМАТИКА: векторы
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

function rotY(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}
function rotX(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}

/* ==========================================================
   ПАЛИТРА
   ========================================================== */
function hexRGB(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
const PALETTE = {
    petalDeep:  hexRGB('#8e1e5e'),
    petalMid:   hexRGB('#e0457b'),
    petalLight: hexRGB('#ff8fb3'),
    petalPeach: hexRGB('#ffc4a3'),
    petalCream: hexRGB('#ffe9d6'),
    leafDeep:   hexRGB('#1d5c33'),
    leafLight:  hexRGB('#4caf6d'),
    stem:       hexRGB('#2e7d46'),
    ribbonA:    hexRGB('#d6336c'),
    ribbonB:    hexRGB('#8e44ad')
};

function lerpRGB(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/* ==========================================================
   ГЕНЕРАЦИЯ БУКЕТА — облако точек
   ========================================================== */
const points = [];

function rand(a, b) { return a + Math.random() * (b - a); }

const DENSITY = 80;

function addPoint(p, n, color, glow, delay, size) {
    points.push({
        p: [p[0], p[1], p[2]],
        n: n ? [...n] : [0, 1, 0],
        color: [...color],
        glow, delay,
        size: size !== undefined ? size : 0.02
    });
}

/* ---------- Лепесток: плотная «чешуя» с градиентом и рельефом ---------- */
function petalPoints(center, normal, u, v, size, colorA, colorB, glowEdge, delay, curl, layers) {
    const nrm = V3.norm(normal);
    const nu = V3.norm(V3.sub(u, V3.scale(nrm, V3.dot(u, nrm))));
    const nv = V3.norm(V3.cross(nrm, nu));

    for (let layer = 0; layer < layers; layer++) {
        const shrink = 1 - layer * 0.22;
        // шаг по сетке: плотнее для мелких лепестков
        const step = 1 / Math.sqrt(DENSITY * 1.4) / Math.max(0.35, size * shrink);
        const r = size * shrink;
        for (let y = -r; y <= r; y += step) {
            for (let x = -r; x <= r; x += step) {
                // форма лепестка: эллипс с вырезом у основания и волнистым краем
                const nx = x / (r * 0.58), ny = y / r;
                const d = nx * nx + ny * ny;
                if (d > 1) continue;
                // вырез у основания (нижняя часть)
                if (ny < -0.3 && Math.abs(nx) > 0.3 + (ny + 0.3) * 0.8) continue;
                // волнистый край
                const edgeWave = Math.sin(Math.atan2(y, x) * 5 + layer * 2) * 0.04;
                if (d > 1 - edgeWave * 0.5) continue;

                const wobble = Math.sin(x * 11 + y * 9 + layer * 4) * 0.05;
                const cu = Math.sin((ny + 1) * Math.PI * 0.5) * curl;
                const pos = V3.add(center,
                    V3.add(V3.scale(nu, x * (1 + wobble)),
                           V3.add(V3.scale(nv, y), V3.scale(nrm, cu + layer * 0.015))));

                const edge = Math.pow(Math.max(0, d - 0.5) / 0.5, 1.4);
                const col = lerpRGB(colorA, colorB, Math.min(1, edge * 1.3 + rand(0, 0.3)));
                addPoint(pos, [nx, ny, 1], col, edge * glowEdge, delay + rand(0, 0.1), size * 0.35);
            }
        }
    }
}

/* ---------- Цветок: реалистичная кустовая роза ----------
   Структура: 6 колец лепестков от центра к краю.
   Центр — тугой бутон, края — раскрытые лепестки.
   Каждый лепесток — отдельная "чешуя" с градиентом и закруткой. */
function flower(cx, cy, cz, scale, paletteIdx, delay) {
    const palettes = [
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalMid,  light: PALETTE.petalLight, peach: PALETTE.petalPeach },
        { deep: PALETTE.petalMid,   mid: PALETTE.petalLight, light: PALETTE.petalPeach, peach: PALETTE.petalCream },
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalPeach, light: PALETTE.petalCream, peach: PALETTE.petalLight },
        { deep: hexRGB('#b03060'),  mid: PALETTE.petalPeach, light: PALETTE.petalCream, peach: PALETTE.petalLight },
        { deep: hexRGB('#c2185b'),  mid: PALETTE.petalLight, light: PALETTE.petalPeach, peach: PALETTE.petalCream }
    ];
    const pal = palettes[paletteIdx % palettes.length];
    const rings = 6;

    for (let ring = rings - 1; ring >= 0; ring--) {
        const t = ring / (rings - 1);   // 0 = центр, 1 = край
        const petals = ring === 0 ? 1 : 7 + ring * 2;   // больше лепестков к краю
        const tiltBase = ring === 0 ? 0 : 0.35 + t * 0.5;   // раскрытие
        const size = (0.16 - t * 0.05) * scale;   // внутренние крупнее, внешние мельче
        const layers = ring < 2 ? 2 : 1;

        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2 + ring * 0.8 + rand(-0.06, 0.06);
            const radial = [Math.cos(a), 0, Math.sin(a)];
            const tangent = [-Math.sin(a), 0, Math.cos(a)];
            const up = [0, 1, 0];

            // смещение от центра: внутренние кольца плотнее
            const ringOffset = (0.008 + t * 0.025) * scale;
            const centerLocal = V3.add([cx, cy + Math.sin(a * 3) * 0.006, cz],
                V3.scale(radial, ringOffset));

            // нормаль лепестка: от центра вверх и наружу
            const nrm = V3.norm(V3.add(V3.scale(up, Math.cos(tiltBase)), V3.scale(radial, Math.sin(tiltBase))));
            const u = V3.norm(V3.cross(tangent, nrm));
            const v = V3.norm(V3.cross(nrm, u));

            // цвет: от глубокого в центре к светлому на краю
            const colA = lerpRGB(pal.deep, pal.mid, t * 0.8);
            const colB = lerpRGB(pal.light, pal.peach, t);
            petalPoints(centerLocal, nrm, u, v, size, colA, colB,
                0.4 + t * 0.6,   // glow: края ярче
                delay + ring * 0.05 + i * 0.01,
                0.08 + t * 0.2,  // curl: края сильнее закручены
                layers);
        }
    }

    // сердцевина: плотный центр с яркими точками
    for (let i = 0; i < 80; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0, 0.06 * scale);
        const p = [cx + Math.cos(a) * r, cy + rand(-0.005, 0.012) * scale, cz + Math.sin(a) * r];
        const col = lerpRGB(pal.light, pal.peach, Math.random());
        addPoint(p, [0, 1, 0], col, 0.9, delay, 0.02);
    }
}

/* ---------- Стебель ---------- */
function stemPoints(x0, z0, x1, z1, yTop, yBot, thick, delay) {
    const dir = V3.norm([x1 - x0, yTop - yBot, z1 - z0]);
    const side = V3.norm(V3.cross(dir, [0, 1, 0]));
    const side2 = V3.cross(dir, side);
    const len = V3.len([x1 - x0, yTop - yBot, z1 - z0]);
    const step = 1 / Math.sqrt(DENSITY * 4);

    for (let t = 0; t <= 1; t += step / len) {
        const p = [x0 + (x1 - x0) * t, yBot + (yTop - yBot) * t, z0 + (z1 - z0) * t];
        for (let a = 0; a < Math.PI * 2; a += 0.5) {
            const off = V3.add(V3.scale(side, Math.cos(a) * thick), V3.scale(side2, Math.sin(a) * thick));
            const nrm = V3.norm(off);
            const shade = 0.7 + 0.3 * Math.sin(a);
            const col = lerpRGB(PALETTE.stem, PALETTE.leafDeep, rand(0, 0.3));
            addPoint(V3.add(p, off), nrm,
                [col[0] * shade, col[1] * shade, col[2] * shade], 0.05, delay + t * 0.15);
        }
    }
}

/* ---------- Лист ---------- */
function leafPoints(base, angle, len, wid, delay) {
    const dir = [Math.cos(angle), 0.55 + rand(-0.1, 0.15), Math.sin(angle)];
    const d = V3.norm(dir);
    const side = V3.norm(V3.cross(d, [0, 1, 0]));
    const side2 = V3.cross(d, side);
    const step = 1 / Math.sqrt(DENSITY);

    for (let t = 0; t <= 1; t += step / len) {
        const w = wid * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.25);
        for (let s = -w; s <= w; s += step) {
            const cup = (s / (wid || 1)) ** 2 * 0.04;
            const p = V3.add(base,
                V3.add(V3.scale(d, t * len),
                       V3.add(V3.scale(side, s), V3.scale(side2, -cup))));
            const nrm = V3.norm(V3.add([0, 1, 0], V3.scale(d, -0.4)));
            const tcol = t < 0.5 ? PALETTE.leafDeep : PALETTE.leafLight;
            const col = lerpRGB(tcol, PALETTE.leafLight, rand(0, 0.35));
            addPoint(p, nrm, col, 0.25 + t * 0.2, delay + t * 0.2);
        }
    }
}

/* ---------- Упаковка / лента ---------- */
function wrapperPoints(delay) {
    const layers = [
        { r: 0.62, h: 1.15, col: lerpRGB(hexRGB('#e8b4c8'), PALETTE.ribbonA, 0.4) },
        { r: 0.5,  h: 0.9,  col: lerpRGB(hexRGB('#f5d0dc'), PALETTE.petalPeach, 0.5) }
    ];
    for (const L of layers) {
        const step = 1 / Math.sqrt(DENSITY * 2.2);
        for (let y = -L.h; y <= 0; y += step) {
            const rr = L.r * (1 + y / L.h * 0.9);
            const segs = Math.max(6, (Math.PI * 2 * rr) / step);
            for (let i = 0; i < segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const crease = 0.5 + 0.5 * Math.sin(a * 8 + y * 6);
                const p = [Math.cos(a) * rr, y, Math.sin(a) * rr];
                const nrm = [Math.cos(a), 0.35, Math.sin(a)];
                const col = lerpRGB(L.col, [255, 255, 255], crease * 0.25);
                addPoint(p, nrm, col, 0.12 + crease * 0.15, delay + Math.abs(y) * 0.2);
            }
        }
    }
    for (let k = 0; k < 3; k++) {
        const a0 = k * (Math.PI * 2 / 3) + 0.4;
        for (let t = -1.2; t <= 0; t += 0.02) {
            for (let w = -0.045; w <= 0.045; w += 0.02) {
                const rr = 0.62 * (1 + t / 1.15 * 0.9) + w;
                const a = a0 + t * 0.9;
                const p = [Math.cos(a) * rr, t, Math.sin(a) * rr];
                const col = k % 2 ? PALETTE.ribbonA : PALETTE.ribbonB;
                const shade = 0.75 + 0.25 * Math.sin(t * 10);
                addPoint(p, [Math.cos(a), 0, Math.sin(a)],
                    [col[0] * shade, col[1] * shade, col[2] * shade], 0.35, 0.55 + Math.abs(t) * 0.15);
            }
        }
    }
    for (let i = 0; i < 90; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0.02, 0.16);
        const p = [Math.cos(a) * r, rand(-0.02, 0.06), Math.sin(a) * r];
        const col = i % 2 ? PALETTE.ribbonA : PALETTE.ribbonB;
        addPoint(p, [0, 1, 0], col, 0.5, 0.6);
    }
}

/* ---------- Кустовая роза: ветка с множеством мелких цветков ---------- */
function roseSpray(x, y, z, scale, paletteIdx, delay) {
    // центральная ветка — изогнутая, с несколькими побегами
    const h = rand(0.45, 0.7) * scale;
    const bendX = rand(-0.2, 0.2) * scale;
    const bendZ = rand(-0.2, 0.2) * scale;

    // главный стебель (несколько сегментов для изгиба)
    const segs = 3;
    let px = x, py = y, pz = z;
    for (let s = 0; s < segs; s++) {
        const t = (s + 1) / segs;
        const nx = x + bendX * t * t;
        const nz = z + bendZ * t * t;
        const ny = y - h * t;
        stemPoints(px, pz, nx, nz, ny, py, 0.014 * scale + 0.006, delay * 0.3 + s * 0.05);
        px = nx; py = ny; pz = nz;
    }

    // боковые веточки — 3-5 штук
    const sideBranches = 3 + (Math.random() * 3 | 0);
    const branchTips = [];
    for (let b = 0; b < sideBranches; b++) {
        const ba = rand(0, Math.PI * 2);
        const bl = rand(0.15, 0.35) * scale;
        const bx = x + Math.cos(ba) * bl;
        const bz = z + Math.sin(ba) * bl;
        const by = y - h * rand(0.25, 0.75);
        stemPoints(x, z, bx, bz, by, y - h * 0.1, 0.008 * scale + 0.004, delay * 0.3 + 0.08);
        branchTips.push([bx, by, bz]);
    }
    branchTips.push([x + bendX, y - h, z + bendZ]); // верхушка

    // листья: 4-7 на ветке
    const leafCount = 4 + (Math.random() * 4 | 0);
    for (let l = 0; l < leafCount; l++) {
        const la = rand(0, Math.PI * 2);
        const ly = y - h * rand(0.15, 0.85);
        const lr = rand(0.03, 0.08) * scale;
        leafPoints(
            [x + Math.cos(la) * lr, ly, z + Math.sin(la) * lr],
            la, rand(0.2, 0.4) * scale, rand(0.08, 0.14) * scale,
            delay * 0.3 + 0.12
        );
    }

    // цветки: 1-3 на каждой веточке + верхушка
    for (const [tx, ty, tz] of branchTips) {
        const count = 1 + (Math.random() * 3 | 0);   // до 3 цветков на ветку
        for (let c = 0; c < count; c++) {
            const cs = rand(0.08, 0.15) * scale;   // мелкие, но читаемые
            const ox = rand(-0.04, 0.04) * scale;
            const oz = rand(-0.04, 0.04) * scale;
            const oy = rand(-0.03, 0.04) * scale;
            flower(tx + ox, ty + oy, tz + oz, cs, paletteIdx + (Math.random() * 3 | 0), delay + rand(0.15, 0.35));
        }
    }
}

/* ---------- Сборка композиции: букет из кустовых роз ---------- */
function buildBouquet() {
    // 5–7 кустовых роз, разбросанных по кругу
    const sprays = 6;
    for (let i = 0; i < sprays; i++) {
        const a = (i / sprays) * Math.PI * 2 + rand(-0.3, 0.3);
        const r = rand(0.05, 0.45);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const y = rand(1.15, 1.65);   // верхушка куста
        const s = rand(0.8, 1.15);    // размер куста
        const pal = i % 4;
        const delay = 0.08 + i * 0.07;
        roseSpray(x, y, z, s, pal, delay);
    }

    // несколько одиночных крупных роз для акцента
    const accents = 2;
    for (let i = 0; i < accents; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(0.0, 0.25);
        flower(Math.cos(a) * r, rand(1.7, 1.9), Math.sin(a) * r,
            rand(0.35, 0.5), i % 4, 0.55 + i * 0.08);
    }

    // общие листья между кустами
    for (let i = 0; i < 8; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(0.15, 0.55);
        leafPoints(
            [Math.cos(a) * r, rand(-0.7, -0.2), Math.sin(a) * r],
            a, rand(0.5, 0.8), rand(0.16, 0.24),
            0.12 + Math.random() * 0.2
        );
    }

    // упаковка снизу
    wrapperPoints(0.5);
}

buildBouquet();

/* ==========================================================
   ASCII-РЕНДЕРЕР С Z-БУФЕРОМ
   ========================================================== */
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

let COLS = 0, ROWS = 0, CELL_W = 0, CELL_H = 0;
let bufZ = null, bufR = null, bufG = null, bufB = null;

const CHARS = '.,:;irsXA253hMHGS#9B&@'; // плотный набор для градации яркости
const LIGHT_DIR = V3.norm([-0.5, 0.8, 0.6]);
const AMBIENT = 0.32;

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Ячейка: ширина ~6px, высота ~12px — плотная сетка для детализированного ASCII.
    // CELL_W = innerWidth/160 → на телефоне ~4-5px, COLS ~ 160-200.
    // Уменьшаем CELL_W для большей плотности символов.
    CELL_W = Math.max(5, Math.floor(innerWidth / 160));
    CELL_H = Math.floor(CELL_W * 2.1);
    COLS = Math.ceil(innerWidth / CELL_W);
    ROWS = Math.ceil(innerHeight / CELL_H);

    const N = COLS * ROWS;
    bufZ = new Float32Array(N);
    bufR = new Uint8Array(N);
    bufG = new Uint8Array(N);
    bufB = new Uint8Array(N);
    // для ASCII-арта offscreen canvas не нужен
    canvas._off = null;
    canvas._offCtx = null;
}
resize();
window.addEventListener('resize', resize);

/* ---------- Камера ----------
   Камера стоит на +Z и смотрит на цель (вдоль -Z).
   Базис камеры:
     right  = (1, 0, 0)
     up     = (0, 1, 0)
     forward= (0, 0, -1)  — направление взгляда
   View-координаты точки p:
     vx = p.x - cam.x
     vy = p.y - cam.y
     vz = cam.z - p.z   →  положительная глубина = расстояние перед камерой
   Экран: sx = cxm + (vx/vz)*f,  sy = cym - (vy/vz)*f
---------------------------------------------------- */
const cam = {
    yaw: 0.6,          // вращение объекта вокруг Y
    pitch: -0.15,      // вращение объекта вокруг X
    velYaw: 0, velPitch: 0,
    zoom: 1,
    dist: 6.2,
    target: [0, 0.35, 0]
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
            cam.zoom = clamp(cam.zoom * (d / pinchDist), 0.55, 1.9);
        }
        pinchDist = d;
        return;
    }
    if (!dragging) return;

    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    const dx = e.clientX - lastX, dy = e.clientY - lastY;

    cam.yaw += dx * 0.006;
    cam.pitch = clamp(cam.pitch + dy * 0.005, -1.1, 1.1);
    cam.velYaw = (dx * 0.006) / (dt / 1000) * 0.35;
    cam.velPitch = (dy * 0.005) / (dt / 1000) * 0.35;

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
    cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 0.92 : 1.09), 0.55, 1.9);
}, { passive: false });

let autoYaw = 0;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* ==========================================================
   РЕНДЕР-КАДР
   ========================================================== */
const FOV = 2.6;

function render(t) {
    /* --- инерция и автовращение --- */
    if (!dragging) {
        cam.yaw += cam.velYaw * 0.016;
        cam.pitch = clamp(cam.pitch + cam.velPitch * 0.016, -1.1, 1.1);
        cam.velYaw *= 0.94;
        cam.velPitch *= 0.94;
        if (Math.abs(cam.velYaw) < 0.0004) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.0004) cam.velPitch = 0;
    }
    autoYaw += 0.0016;

    /* --- раскрытие букета --- */
    bloom += (bloomTarget - bloom) * 0.035;
    if (Math.abs(bloomTarget - bloom) < 0.001) bloom = bloomTarget;

    const breathe = 1 + Math.sin(t * 0.0012) * 0.008;
    const dist = (cam.dist / cam.zoom) * breathe;

    /* --- позиция и ориентация камеры ---
       Камера на +Z, смотрит на цель. Позиция вычисляется из
       сферических координат вокруг target: yaw вращает
       «орбиту», pitch — высоту. Букет всегда перед камерой. */
    const viewYaw = cam.yaw + autoYaw * 0.25;
    const viewPitch = cam.pitch;

    const campos = [
        cam.target[0] + Math.sin(viewYaw) * Math.cos(viewPitch) * dist,
        cam.target[1] - Math.sin(viewPitch) * dist,
        cam.target[2] + Math.cos(viewYaw) * Math.cos(viewPitch) * dist
    ];
    // взгляд: campos -> target
    const fwd = V3.norm(V3.sub(cam.target, campos));       // forward (в пространстве мира)
    const worldUp = [0, 1, 0];
    const right = V3.norm(V3.cross(fwd, worldUp));         // right
    const up = V3.cross(right, fwd);                       // up камеры (ортонормированный базис)

    /* --- z-буфер: глубина = расстояние до камеры, больше = дальше --- */
    bufZ.fill(1e9);

    const f = (Math.min(COLS, ROWS) * CELL_W) / FOV * cam.zoom * 0.9;
    const cxm = COLS / 2, cym = ROWS / 2;

    // свет — направление НА источник; трансформируем в view-базис ниже
    const light = LIGHT_DIR;

    for (let i = 0; i < points.length; i++) {
        const pt = points[i];

        /* --- анимация раскрытия --- */
        const k = bloomEase(pt.delay);
        let px = pt.p[0], py = pt.p[1], pz = pt.p[2];
        px *= (0.15 + 0.85 * k);
        py = 0.35 + (py - 0.35) * (0.1 + 0.9 * k) + Math.sin(t * 0.002 + i) * 0.004 * k;
        pz *= (0.15 + 0.85 * k);
        const sway = k * (1 - k) * 4;
        px += Math.sin(t * 0.001 + i * 0.7) * 0.006 * sway;
        pz += Math.cos(t * 0.0013 + i * 0.9) * 0.006 * sway;

        /* --- view-трансформация: p -> камера --- */
        const wx = px - campos[0];
        const wy = py - campos[1];
        const wz = pz - campos[2];

        const vx = V3.dot([wx, wy, wz], right);
        const vy = V3.dot([wx, wy, wz], up);
        const vz = V3.dot([wx, wy, wz], fwd);   // >0 — перед камерой

        if (vz < 0.1) continue;

        const sx = cxm + (vx / vz) * f;
        const sy = cym - (vy / vz) * f;

        /* --- адаптивное уплотнение: на отдалении точка занимает
               больше ячеек, чтобы детали не пропадали --- */
        // worldSize — примерный размер точки в мировых координатах
        const worldSize = pt.size || 0.02;
        // проекция размера на экран: сколько ячеек покрывает точка
        const cellPx = CELL_W; // ширина ячейки в CSS-пикселях
        const projSize = (worldSize / vz) * f;   // в "пикселях" проекции
        const cover = Math.max(1, Math.ceil(projSize / cellPx));
        // ограничиваем cover, чтобы не убить FPS
        const maxCover = cover > 4 ? 4 : cover;

        const xi0 = sx | 0, yi0 = sy | 0;
        if (xi0 < -maxCover || xi0 >= COLS + maxCover || yi0 < -maxCover || yi0 >= ROWS + maxCover) continue;

        /* --- освещение (один раз на точку) --- */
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
        const rim = Math.pow(1 - Math.max(0, ndl), 2.2);
        const intensity = AMBIENT + ndl * 0.75 + rim * 0.55 + pt.glow * 0.35;
        const shade = clamp(intensity, 0.15, 1.6);
        const fog = clamp(1.25 - vz * 0.055, 0.35, 1);
        const cr = clamp(pt.color[0] * shade * fog, 0, 255);
        const cg = clamp(pt.color[1] * shade * fog, 0, 255);
        const cb = clamp(pt.color[2] * shade * fog, 0, 255);

        /* --- запись в z-буфер с учётом cover --- */
        for (let dy = -maxCover; dy <= maxCover; dy++) {
            for (let dx = -maxCover; dx <= maxCover; dx++) {
                // только внутри "круга" покрытия
                if (dx * dx + dy * dy > maxCover * maxCover) continue;
                const xi = xi0 + dx, yi = yi0 + dy;
                if (xi < 0 || xi >= COLS || yi < 0 || yi >= ROWS) continue;
                const ci = yi * COLS + xi;
                if (vz >= bufZ[ci]) continue;
                // затухание к краю пятна — мягче, чем резкий обрыв
                const falloff = 1 - Math.sqrt(dx * dx + dy * dy) / (maxCover + 0.5);
                const f2 = clamp(falloff, 0.3, 1);
                bufZ[ci] = vz;
                bufR[ci] = clamp(cr * f2, 0, 255);
                bufG[ci] = clamp(cg * f2, 0, 255);
                bufB[ci] = clamp(cb * f2, 0, 255);
            }
        }
    }

    /* ---- отрисовка: чистый ASCII-арт, только символы ---- */
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    // фон — почти чёрный
    ctx.fillStyle = '#07070a';
    ctx.fillRect(0, 0, innerWidth, innerHeight);

    drawGlyphs();
}

/* ---- ASCII-арт: каждый символ — одна ячейка буфера ---- */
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

    // шрифт под ячейку: Courier New ширина символа ≈ 0.6em.
    // font-size = CELL_W * 1.42 → ширина символа ≈ 85% ячейки.
    const fontSize = CELL_W * 1.42;
    ctx.font = `${fontSize}px 'Courier New', 'Lucida Console', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.imageSmoothingEnabled = false;

    for (const i of glyphList) {
        const lum = (bufR[i] * 0.3 + bufG[i] * 0.6 + bufB[i] * 0.1) / 255;
        const chIdx = clamp((lum * (CHARS.length - 1)) | 0, 0, CHARS.length - 1);
        // центрируем символ в ячейке: x = центр по ширине, y = центр по высоте
        const x = (i % COLS) * CELL_W + CELL_W * 0.5;
        const y = ((i / COLS) | 0) * CELL_H + CELL_H * 0.5;
        ctx.fillStyle = `rgb(${bufR[i]},${bufG[i]},${bufB[i]})`;
        ctx.fillText(CHARS[chIdx], x, y);
    }
}

/* easeOutBack для раскрытия */
function bloomEase(delay) {
    const t = clamp((bloom - delay * 0.85) / 0.15, 0, 1);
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
    const step = target > music.volume ? 0.05 : -0.05;
    fadeTimer = setInterval(() => {
        music.volume = clamp(music.volume + step, 0, 1);
        if ((step > 0 && music.volume >= target) || (step < 0 && music.volume <= target)) {
            clearInterval(fadeTimer);
            fadeTimer = null;
        }
    }, 60);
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

    setTimeout(() => greeting.classList.add('visible'), 1400);
});

/* ==========================================================
   ГЛАВНЫЙ ЦИКЛ
   ========================================================== */
function loop(t) {
    render(t);
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
