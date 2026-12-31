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
   МАТЕМАТИКА: векторы, матрицы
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
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => {
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
    },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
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
// [R,G,B] — глубокие/светлые оттенки; edge — усиление подсветки краёв
function hexRGB(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
const PALETTE = {
    petalDeep:  hexRGB('#8e1e5e'),   // малиново-бордовый
    petalMid:   hexRGB('#e0457b'),   // малина
    petalLight: hexRGB('#ff8fb3'),   // розовый
    petalPeach: hexRGB('#ffc4a3'),   // персиковый
    petalCream: hexRGB('#ffe9d6'),   // кремовый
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
   ГЕНЕРАЦИЯ БУКЕТА — облако «точек» (пикселей ASCII)
   ========================================================== */
// Каждая точка: { p:[x,y,z], n:[nx,ny,nz], color:[r,g,b], glow:0..1, delay:0..1 }
const points = [];

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

// Плотность точек на единицу площади (зависит от размера "пикселя")
const DENSITY = 42;

function addPoint(p, n, color, glow, delay) {
    points.push({ p: [p[0], p[1], p[2]], n: n ? [...n] : [0, 1, 0], color: [...color], glow, delay });
}

/* ---------- Лепесток (плоская "чешуя" в локальных координатах) ---------- */
// center, normal (нормаль плоскости), u/v — оси, size — радиус, curl — закрученность
function petalPoints(center, normal, u, v, size, colorA, colorB, glowEdge, delay, curl, layers) {
    const nrm = V3.norm(normal);
    const nu = V3.norm(V3.sub(u, V3.scale(nrm, V3.dot(u, nrm))));
    const nv = V3.norm(V3.cross(nrm, nu));

    for (let layer = 0; layer < layers; layer++) {
        const shrink = 1 - layer * 0.28;
        const step = 1 / Math.sqrt(DENSITY) / Math.max(0.4, size * shrink);
        const r = size * shrink;
        for (let y = -r; y <= r; y += step) {
            for (let x = -r; x <= r; x += step) {
                // форма лепестка: эллипс с зауженным основанием
                const nx = x / (r * 0.62), ny = y / r;
                const d = nx * nx + ny * ny;
                if (d > 1) continue;
                if (ny < -0.35 && Math.abs(nx) > 0.35 + (ny + 0.35)) continue; // вырез у основания

                const wobble = Math.sin(x * 9 + y * 7 + layer * 3) * 0.06;
                const cu = Math.sin((ny + 1) * Math.PI * 0.5) * curl; // закрутка к краю
                const pos = V3.add(center,
                    V3.add(V3.scale(nu, x * (1 + wobble)),
                           V3.add(V3.scale(nv, y), V3.scale(nrm, cu + layer * 0.012))));

                const edge = Math.pow(Math.max(0, d - 0.55) / 0.45, 1.6);
                const base = V3.norm([x, y, 1]);
                const col = lerpRGB(colorA, colorB, Math.min(1, edge * 1.2 + rand(0, 0.25)));
                addPoint(pos, base, col, edge * glowEdge, delay + rand(0, 0.12));
            }
        }
    }
}

/* ---------- Цветок: роза/пион из концентрических колец лепестков ---------- */
function flower(cx, cy, cz, scale, paletteIdx, delay) {
    const palettes = [
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalMid,  light: PALETTE.petalLight, peach: PALETTE.petalPeach },
        { deep: PALETTE.petalMid,   mid: PALETTE.petalLight, light: PALETTE.petalPeach, peach: PALETTE.petalCream },
        { deep: PALETTE.petalDeep,  mid: PALETTE.petalPeach, light: PALETTE.petalCream, peach: PALETTE.petalLight }
    ];
    const pal = palettes[paletteIdx % palettes.length];
    const rings = 4; // внутреннее ядро + 3 кольца лепестков

    for (let ring = rings - 1; ring >= 0; ring--) {
        const petals = ring === 0 ? 1 : 5 + ring * 2;
        const ringR = (0.16 + ring * 0.11) * scale;
        const tiltBase = ring === 0 ? 0 : 0.5 + ring * 0.22; // чем дальше кольцо — тем сильнее раскрытие
        const size = (ring === 0 ? 0.2 : 0.24 + ring * 0.05) * scale;
        const layers = ring === 0 ? 3 : 2;

        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2 + ring * 0.7 + rand(-0.1, 0.1);
            const radial = [Math.cos(a), 0, Math.sin(a)];
            const tangent = [-Math.sin(a), 0, Math.cos(a)];
            const up = [0, 1, 0];

            const centerLocal = V3.add([cx, cy + Math.sin(a * 2) * 0.01, cz],
                V3.scale(radial, ring * 0.012 * scale));
            // наклон плоскости лепестка наружу и вверх
            const nrm = V3.norm(V3.add(V3.scale(up, Math.cos(tiltBase)), V3.scale(radial, Math.sin(tiltBase))));
            const u = V3.norm(V3.cross(tangent, nrm));
            const v = V3.norm(V3.cross(nrm, u));

            const t = ring / (rings - 1);
            const colA = lerpRGB(pal.deep, pal.mid, t * 0.7);
            const colB = lerpRGB(pal.light, pal.peach, t);
            petalPoints(centerLocal, nrm, u, v, size, colA, colB, 0.55 + t * 0.4, delay + ring * 0.06, 0.05 + t * 0.12, layers);
        }
    }

    // сердцевина — яркие точки
    for (let i = 0; i < 40; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0, 0.09 * scale);
        const p = [cx + Math.cos(a) * r, cy + rand(-0.01, 0.02) * scale, cz + Math.sin(a) * r];
        addPoint(p, [0, 1, 0], lerpRGB(pal.light, pal.peach, Math.random()), 0.9, delay);
    }
}

/* ---------- Стебель (толстый цилиндр) ---------- */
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

/* ---------- Лист (вытянутая "капля") ---------- */
function leafPoints(base, angle, len, wid, delay) {
    const dir = [Math.cos(angle), 0.55 + rand(-0.1, 0.15), Math.sin(angle)];
    const d = V3.norm(dir);
    const side = V3.norm(V3.cross(d, [0, 1, 0]));
    const side2 = V3.cross(d, side);
    const step = 1 / Math.sqrt(DENSITY);

    for (let t = 0; t <= 1; t += step / len) {
        const w = wid * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.25);
        for (let s = -w; s <= w; s += step) {
            const cup = (s / (wid || 1)) ** 2 * 0.04; // лёгкая V-образная складка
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
    // конус-«кульок» из двух полупрозрачных слоёв бумаги
    const layers = [
        { r: 0.62, h: 1.15, col: lerpRGB(hexRGB('#e8b4c8'), PALETTE.ribbonA, 0.4), alpha: 1 },
        { r: 0.5,  h: 0.9,  col: lerpRGB(hexRGB('#f5d0dc'), PALETTE.petalPeach, 0.5), alpha: 1 }
    ];
    for (const L of layers) {
        const step = 1 / Math.sqrt(DENSITY * 2.2);
        for (let y = -L.h; y <= 0; y += step) {
            const rr = L.r * (1 + y / L.h * 0.9); // расширяется книзу
            const segs = Math.max(6, (Math.PI * 2 * rr) / step);
            for (let i = 0; i < segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const crease = 0.5 + 0.5 * Math.sin(a * 8 + y * 6); // складки бумаги
                const p = [Math.cos(a) * rr, y, Math.sin(a) * rr];
                const nrm = [Math.cos(a), 0.35, Math.sin(a)];
                const col = lerpRGB(L.col, [255, 255, 255], crease * 0.25);
                addPoint(p, nrm, col, 0.12 + crease * 0.15, delay + Math.abs(y) * 0.2);
            }
        }
    }
    // ленты — диагональные полосы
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
    // бантик сверху
    for (let i = 0; i < 90; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0.02, 0.16);
        const p = [Math.cos(a) * r, rand(-0.02, 0.06), Math.sin(a) * r];
        const col = i % 2 ? PALETTE.ribbonA : PALETTE.ribbonB;
        addPoint(p, [0, 1, 0], col, 0.5, 0.6);
    }
}

/* ---------- Сборка композиции ---------- */
function buildBouquet() {
    const flowerDefs = [
        { x:  0.00, y: 1.55, z:  0.00, s: 1.00, p: 0, d: 0.10 },
        { x:  0.42, y: 1.30, z:  0.18, s: 0.82, p: 1, d: 0.18 },
        { x: -0.40, y: 1.34, z:  0.15, s: 0.86, p: 2, d: 0.22 },
        { x:  0.16, y: 1.62, z: -0.30, s: 0.75, p: 1, d: 0.28 },
        { x: -0.18, y: 1.60, z: -0.28, s: 0.78, p: 0, d: 0.32 },
        { x:  0.05, y: 1.78, z:  0.12, s: 0.62, p: 2, d: 0.38 },
        { x: -0.05, y: 0.95, z:  0.42, s: 0.68, p: 1, d: 0.44 }
    ];

    // сначала стебли и листья (задний план)
    for (const f of flowerDefs) {
        stemPoints(f.x * 0.4, f.z * 0.4, f.x, f.z, f.y - 0.22, -1.15, 0.028 * f.s + 0.012, f.d * 0.5);
    }
    // листья на стеблях
    const leafSpots = [
        [-0.15, -0.6, 0.4], [0.18, -0.45, 2.2], [-0.05, -0.85, 4.0],
        [0.1, -0.3, 1.1], [-0.22, -0.5, 5.2]
    ];
    for (const [lx, ly, la] of leafSpots) {
        leafPoints([lx, ly, 0.05], la, rand(0.55, 0.8), rand(0.16, 0.22), 0.15 + Math.random() * 0.15);
    }
    // пара листьев у основания бутона
    leafPoints([0.3, 1.15, 0.1], 0.6, 0.6, 0.2, 0.12);
    leafPoints([-0.32, 1.1, -0.05], 2.6, 0.62, 0.2, 0.14);

    // цветы поверх
    for (const f of flowerDefs) {
        flower(f.x, f.y, f.z, f.s, f.p, f.d);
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

// плотность ASCII-сетки: символ ~ 9x18 px
let COLS = 0, ROWS = 0, CELL_W = 0, CELL_H = 0;
let bufZ = null, bufR = null, bufG = null, bufB = null;
let imgData = null, pxData = null;

const CHARS = '.,:-=+*#%@';
const LIGHT_DIR = V3.norm([-0.5, 0.8, 0.6]); // направление света
const AMBIENT = 0.32;

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    CELL_W = Math.max(7, Math.floor(innerWidth / 95));
    CELL_H = Math.floor(CELL_W * 1.9);
    COLS = Math.ceil(innerWidth / CELL_W);
    ROWS = Math.ceil(innerHeight / CELL_H);

    const N = COLS * ROWS;
    bufZ = new Float32Array(N);
    bufR = new Uint8Array(N);
    bufG = new Uint8Array(N);
    bufB = new Uint8Array(N);
    // offscreen canvas для попиксельной отрисовки ASCII
    const off = document.createElement('canvas');
    off.width = COLS;
    off.height = ROWS;
    imgData = off.getContext('2d').createImageData(COLS, ROWS);
    pxData = imgData.data;
    canvas._off = off;
}
resize();
window.addEventListener('resize', resize);

/* ---------- Состояние камеры / анимации ---------- */
const cam = {
    yaw: 0.6, pitch: -0.15,
    velYaw: 0, velPitch: 0,
    zoom: 1,
    dist: 6.2,
    target: [0, 0.35, 0]
};
let bloom = 0;          // 0..1 раскрытие букета
let bloomTarget = 0;
const PARTICLE_MODE = false; // частицы используются внутри точек через delay

/* ---------- Ввод: вращение, инерция, зум ---------- */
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
    canvas.setPointerCapture(e.pointerId);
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

// авто-вращение
let autoYaw = 0;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* ==========================================================
   РЕНДЕР-КАДР
   ========================================================== */
const cosY = () => Math.cos(cam.yaw), sinY = () => Math.sin(cam.yaw);
const cosP = () => Math.cos(cam.pitch), sinP = () => Math.sin(cam.pitch);

// проекция: мир -> камера -> экран. fov в "пикселях" символа
const FOV = 2.6;

function render(t) {
    // инерция
    if (!dragging) {
        cam.yaw += cam.velYaw * 0.016;
        cam.pitch = clamp(cam.pitch + cam.velPitch * 0.016, -1.1, 1.1);
        cam.velYaw *= 0.94;
        cam.velPitch *= 0.94;
        if (Math.abs(cam.velYaw) < 0.0004) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.0004) cam.velPitch = 0;
    }
    autoYaw += 0.0016;

    // раскрытие букета: плавный «рост» из центра
    bloom += (bloomTarget - bloom) * 0.035;
    if (Math.abs(bloomTarget - bloom) < 0.001) bloom = bloomTarget;

    // дыхание сцены
    const breathe = 1 + Math.sin(t * 0.0012) * 0.008;

    const cy = cam.yaw + autoYaw * 0.25;
    const cp = cam.pitch;
    const dist = cam.dist / cam.zoom * breathe;
    const cx = cam.target[0] + Math.sin(cy) * Math.cos(cp) * dist;
    const cz = cam.target[2] + Math.cos(cy) * Math.cos(cp) * dist;
    const cyy = cam.target[1] + Math.sin(cp) * dist;

    // очистка z-буфера
    bufZ.fill(-1e9);

    const f = (Math.min(COLS, ROWS) * CELL_W) / FOV * cam.zoom * 0.9;
    const cxm = COLS / 2, cym = ROWS / 2;
    const light = LIGHT_DIR;

    // Матрица вида: сначала поворот мира вокруг Y (yaw), потом X (pitch), потом трансляция
    // порядок: p' = R_x(pitch) * R_y(yaw) * (p - campos)... делаем наоборот — поворот объекта
    const ay = -cy, ap = -cp;
    const cY = Math.cos(ay), sY = Math.sin(ay);
    const cP = Math.cos(ap), sP = Math.sin(ap);

    for (let i = 0; i < points.length; i++) {
        const pt = points[i];

        // анимация раскрытия: точка растёт из центра букета (y~0.4) к финальной позиции
        const local = bloomEase(pt.delay);
        let px = pt.p[0], py = pt.p[1], pz = pt.p[2];
        // частицы «собираются»: интерполяция от сжатого состояния
        const k = local;
        px *= (0.15 + 0.85 * k);
        py = 0.35 + (py - 0.35) * (0.1 + 0.9 * k) + Math.sin(t * 0.002 + i) * 0.004 * k;
        pz *= (0.15 + 0.85 * k);
        // лёгкое покачивание раскрытого букета
        const sway = k * (1 - k) * 4;
        px += Math.sin(t * 0.001 + i * 0.7) * 0.006 * sway;
        pz += Math.cos(t * 0.0013 + i * 0.9) * 0.006 * sway;

        // поворот объекта
        let x1 = px * cY + pz * sY;
        let z1 = -px * sY + pz * cY;
        let y1 = py;
        let y2 = y1 * cP - z1 * sP;
        let z2 = y1 * sP + z1 * cP;
        const x2 = x1;

        // вид: точка - камера
        let vx = x2 - cx, vy = y2 - cyy, vz = z2 - cz;
        const vz2 = vz;
        if (vz2 < 0.1) continue; // за камерой

        // перспективная проекция
        const sx = cxm + (vx / vz2) * f;
        const sy = cym - (vy / vz2) * f;
        const ci = (sy | 0) * COLS + (sx | 0);
        if (ci < 0 || ci >= bufZ.length || sx < 0 || sx >= COLS || sy < 0 || sy >= ROWS) continue;

        // z-буфер (глубина = vz)
        if (vz2 >= bufZ[ci]) continue;

        // освещение: нормаль тоже поворачиваем (без перевода)
        let nx = pt.n[0] * cY + pt.n[2] * sY;
        let nz = -pt.n[0] * sY + pt.n[2] * cY;
        let ny = pt.n[1];
        const ny2 = ny * cP - nz * sP;
        const nz2 = ny * sP + nz * cP;

        // свет в пространстве камеры: поворачиваем свет вместе с миром
        const lx = light[0] * cY + light[2] * sY;
        const lz = -light[0] * sY + light[2] * cY;
        const ly = light[1];
        const ly2 = ly * cP - lz * sP;
        const lz2 = ly * sP + lz * cP;

        const ndl = Math.max(0, nx * lx + ny2 * ly2 + nz2 * lz2);
        const rim = Math.pow(1 - Math.max(0, ndl), 2.2); // подсветка краёв
        const intensity = AMBIENT + ndl * 0.75 + rim * 0.55 + pt.glow * 0.35;

        const shade = clamp(intensity, 0.15, 1.6);
        // лёгкое затухание с расстоянием для глубины
        const fog = clamp(1.25 - vz2 * 0.055, 0.35, 1);
        const r = clamp(pt.color[0] * shade * fog, 0, 255);
        const g = clamp(pt.color[1] * shade * fog, 0, 255);
        const b = clamp(pt.color[2] * shade * fog, 0, 255);

        bufZ[ci] = vz2;
        bufR[ci] = r; bufG[ci] = g; bufB[ci] = b;
    }

    /* ---- отрисовка ASCII ---- */
    // фон — почти чёрный с едва заметным градиентом
    pxData.fill(0);
    // каждый "пиксель" offscreen = один символ; заливаем фон
    const bg = 7; // ~rgb(7,7,10)
    for (let i = 0; i < pxData.length; i += 4) {
        pxData[i] = bg; pxData[i + 1] = bg + 1; pxData[i + 2] = bg + 4; pxData[i + 3] = 255;
    }

    ctx.imageSmoothingEnabled = false;
    const off = canvas._off;
    const offCtx = off.getContext('2d');
    offCtx.putImageData(imgData, 0, 0);

    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.drawImage(off, 0, 0, COLS, ROWS, 0, 0, innerWidth, innerHeight);

    // второй проход: яркие точки → символы поверх (самосвечение)
    // (рисуем текстом только для самых ярких ячеек — дёшево и красиво)
    // Для производительности собираем список топ-ячеек
    // Оптимизация: пропускаем, т.к. пиксельная заливка уже даёт объём.
    // Но символы добавляют "ASCII-стиль" — сделаем выборочно.
    drawGlyphs();
}

/* Топ-ячейки для ASCII-глифов: чтобы сцена выглядела именно ASCII-артом,
   самые яркие пиксели заменяем символами с их цветом. */
const glyphList = [];
function drawGlyphs() {
    // выбираем до ~1400 самых ярких занятых ячеек
    glyphList.length = 0;
    // эвристика: берём ячейки с шагом, где z записан и яркость высокая
    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
            const i = y * COLS + x;
            if (bufZ[i] < -1e8) continue;
            const lum = bufR[i] * 0.3 + bufG[i] * 0.6 + bufB[i] * 0.1;
            if (lum > 95) glyphList.push(i);
        }
    }
    if (glyphList.length === 0) return;
    // ограничиваем количество для FPS
    if (glyphList.length > 1600) {
        // прореживаем
        const step = glyphList.length / 1600;
        for (let k = glyphList.length - 1; k > 0; k -= step | 0) glyphList.splice(k, 1);
    }

    ctx.font = `${CELL_H * 0.92}px 'Courier New', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const i of glyphList) {
        const lum = (bufR[i] * 0.3 + bufG[i] * 0.6 + bufB[i] * 0.1) / 255;
        const chIdx = clamp((lum * (CHARS.length - 1)) | 0, 0, CHARS.length - 1);
        const x = (i % COLS) * CELL_W + CELL_W / 2;
        const y = ((i / COLS) | 0) * CELL_H + CELL_H / 2;
        ctx.fillStyle = `rgb(${bufR[i]},${bufG[i]},${bufB[i]})`;
        ctx.fillText(CHARS[chIdx], x, y);
    }
}

/* ease для раскрытия букета: каждая точка «приходит» в своё время */
function bloomEase(delay) {
    // bloom 0..1; точка с delay появляется когда bloom > delay
    const t = clamp((bloom - delay * 0.85) / 0.15, 0, 1);
    // easeOutBack — лёгкий «отскок» при появлении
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

soundBtn.addEventListener('click', () => {
    haptic();
    musicOn = !musicOn;
    soundBtn.textContent = musicOn ? '🔊' : '🔇';
    if (musicStarted) {
        if (musicOn) fadeMusic(1); else fadeMusic(0);
    }
});

let fadeTimer = null;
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

    // прячем заставку
    intro.classList.add('hidden');

    // запускаем букет
    bloomTarget = 1;

    // музыка: плавно нарастает громкость
    music.volume = 0;
    musicStarted = true;
    const playPromise = music.play();
    if (playPromise && playPromise.catch) {
        playPromise.catch(() => {
            // автоплей заблокирован — ждём первого взаимодействия
            const kick = () => { music.play().then(() => fadeMusic(1)).catch(() => {}); };
            document.addEventListener('pointerdown', kick, { once: true });
            document.addEventListener('touchend', kick, { once: true });
        });
    }
    fadeMusic(1);

    // поздравление появляется с задержкой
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
