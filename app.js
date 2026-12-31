/* ==========================================================
   Telegram Mini App: 3D ASCII-букет на Three.js (WebGL) + музыка
   ========================================================== */

'use strict';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AsciiEffect } from 'three/addons/effects/AsciiEffect.js';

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

function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* ==========================================================
   СЦЕНА / РЕНДЕРЕР / ASCII-ЭФФЕКТ
   ========================================================== */
const wrap = document.getElementById('scene-wrap');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x0a0a0f, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const effect = new AsciiEffect(renderer, ' .:-=+*#%@', {
    invert: true,
    color: true,
    resolution: 0.22
});
effect.setSize(innerWidth, innerHeight);
wrap.appendChild(effect.domElement);
effect.domElement.style.background = '#0a0a0f';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0f);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(2.6, 1.6, 3.4);

/* ---------- OrbitControls ---------- */
const controls = new OrbitControls(camera, effect.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.8;
controls.enablePan = false;
controls.target.set(0, 0.9, 0);
controls.minDistance = 1.8;
controls.maxDistance = 8;
controls.maxPolarAngle = Math.PI * 0.62;

window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    effect.setSize(innerWidth, innerHeight);
});

/* ==========================================================
   СВЕТ — 3 источника
   ========================================================== */
scene.add(new THREE.AmbientLight(0x2a2438, 0.85));

const keyLight = new THREE.DirectionalLight(0xfff2e0, 2.2);
keyLight.position.set(2.5, 4.5, 2.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -2;
keyLight.shadow.camera.right = 2;
keyLight.shadow.camera.top = 2;
keyLight.shadow.camera.bottom = -2;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 12;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const neonLight = new THREE.PointLight(0xff5c8a, 18, 12, 1.8);
neonLight.position.set(-2.4, 1.2, -1.6);
scene.add(neonLight);

/* ==========================================================
   МАТЕРИАЛЫ
   ========================================================== */
const petalMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    shininess: 90,
    specular: 0xffd9e8,
    side: THREE.DoubleSide
});
const leafMat = new THREE.MeshPhongMaterial({
    color: 0x1f8a4c,
    shininess: 25,
    specular: 0x9fffc4,
    side: THREE.DoubleSide
});
const stemMat = new THREE.MeshPhongMaterial({
    color: 0x1a5c33,
    shininess: 10,
    side: THREE.DoubleSide
});
const heartMat = new THREE.MeshPhongMaterial({
    color: 0xffd9a0,
    shininess: 140,
    specular: 0xffffff,
    side: THREE.DoubleSide
});

/* ==========================================================
   ЛЕПЕСТОК — сфера/цилиндр, вершины сплюснуты в «ложку»
   ========================================================== */
function makePetalGeometry(radius, length, curl, widthFactor = 0.62) {
    const geo = new THREE.SphereGeometry(radius, 12, 8);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);   // ширина
        let y = pos.getY(i);   // длина (ось Y — вверх вдоль лепестка)
        let z = pos.getZ(i);   // толщина

        // Сплющиваем: лепесток — широкая плоская «ложка», а не шар
        x *= widthFactor;
        z *= 0.22;

        // Вытягиваем по Y → чашеобразная форма: края загнуты назад (curl)
        const t = (y / radius + 1) / 2;            // 0 у основания → 1 у кончика
        const cup = t * t * curl;                  // загиб
        y *= (length / radius) * 0.5;
        z -= cup * radius * 0.8;                   // загиб назад
        // Лёгкая волнистость края
        z += Math.sin(t * Math.PI * 3) * 0.012 * radius;

        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
}

/* ==========================================================
   ЦВЕТОК РОЗЫ — бутон + 15 лепестков
   ========================================================== */
const ROSE_COLORS = [
    { deep: 0xb01646, mid: 0xd61f4f, light: 0xf2557f },
    { deep: 0xd61f4f, mid: 0xf2557f, light: 0xffa08a },
    { deep: 0x9d174d, mid: 0xe83a6e, light: 0xffc4d4 },
    { deep: 0xc9184a, mid: 0xff5c8a, light: 0xffd9a0 },
    { deep: 0xa1144e, mid: 0xe83a6e, light: 0xffb38a }
];

function makeRose(scale, colorIdx, tilt) {
    const flower = new THREE.Group();
    const pal = ROSE_COLORS[colorIdx % ROSE_COLORS.length];
    const s = scale;

    // --- сердцевина-бутон ---
    const heart = new THREE.Mesh(
        new THREE.SphereGeometry(0.085 * s, 12, 10),
        new THREE.MeshPhongMaterial({
            color: pal.light,
            shininess: 160,
            specular: 0xffffff,
            emissive: 0x2a0a14,
            side: THREE.DoubleSide
        })
    );
    heart.scale.set(1, 0.75, 1);
    heart.position.y = 0.02 * s;
    flower.add(heart);

    // --- 15 лепестков: 3 ряда (5 + 5 + 5) ---
    const rows = [
        { count: 5, radius: 0.10 * s, len: 0.24 * s, curl: 0.10 * s, y: 0.045 * s, tilt: 0.55 },
        { count: 5, radius: 0.135 * s, len: 0.30 * s, curl: 0.14 * s, y: 0.055 * s, tilt: 0.85 },
        { count: 5, radius: 0.17 * s,  len: 0.36 * s, curl: 0.19 * s, y: 0.06 * s,  tilt: 1.15 }
    ];

    const tmpColor = new THREE.Color();
    let petalIdx = 0;
    for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const geo = makePetalGeometry(row.radius, row.len, row.curl);
        for (let i = 0; i < row.count; i++) {
            const angle = (i / row.count) * Math.PI * 2 + r * 0.6;
            const mat = petalMat.clone();
            // Градиент: внутренние темнее, внешние светлее
            const t = (r / (rows.length - 1)) * 0.7 + (petalIdx % 3) * 0.08;
            tmpColor.setHex(pal.deep).lerp(new THREE.Color(pal.light), Math.min(1, t));
            mat.color.copy(tmpColor);
            mat.emissive.setHex(pal.deep);
            mat.emissiveIntensity = 0.12;

            const petal = new THREE.Mesh(geo, mat);
            petal.castShadow = true;

            // База лепестка у сердцевины, кончик — наружу и вверх (tilt)
            petal.position.set(
                Math.cos(angle) * 0.02 * s,
                row.y,
                Math.sin(angle) * 0.02 * s
            );
            const pivot = new THREE.Group();
            pivot.add(petal);
            petal.position.set(0, 0, 0);   // лепесток растёт от оси Y
            // наклон: поворот вокруг радиальной оси + вокруг центра
            pivot.rotation.z = -row.tilt + rand(-0.08, 0.08);        // загиб наружу
            pivot.rotation.y = angle;
            pivot.rotation.x = rand(-0.06, 0.06);
            // Сдвиг по радиусу чтобы лепестки не все из одной точки
            pivot.position.set(Math.cos(angle) * 0.01 * s, row.y, Math.sin(angle) * 0.01 * s);
            flower.add(pivot);
            petalIdx++;
        }
    }

    flower.rotation.x = tilt;
    flower.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    return flower;
}

/* ==========================================================
   СТЕБЕЛЬ — TubeGeometry по CatmullRomCurve3 + листья
   ========================================================== */
function makeStem(points, radius) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 24, radius, 8, false);
    const mesh = new THREE.Mesh(geo, stemMat);
    mesh.castShadow = true;
    return mesh;
}

function makeLeaf(len, wid) {
    const geo = new THREE.PlaneGeometry(wid, len, 4, 8);
    geo.translate(0, len / 2, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = y / len;
        // Лист «каплей»: сужается к кончику и загибается
        pos.setX(i, pos.getX(i) * (1 - t * 0.6));
        pos.setZ(i, Math.sin(t * Math.PI) * 0.02 + t * t * 0.05);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, leafMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

/* ==========================================================
   БУКЕТ — 7 пышных роз + стебли + листья
   ========================================================== */
const bouquet = new THREE.Group();
scene.add(bouquet);

const FLOWER_POSITIONS = [
    { x:  0.00, z:  0.00, y: 1.55, s: 0.42, c: 0, tilt:  0.15 },
    { x: -0.28, z:  0.10, y: 1.45, s: 0.36, c: 1, tilt: -0.25 },
    { x:  0.28, z:  0.10, y: 1.50, s: 0.38, c: 2, tilt:  0.30 },
    { x: -0.15, z: -0.25, y: 1.42, s: 0.34, c: 3, tilt: -0.35 },
    { x:  0.15, z: -0.25, y: 1.48, s: 0.36, c: 4, tilt:  0.40 },
    { x: -0.35, z: -0.05, y: 1.35, s: 0.32, c: 0, tilt: -0.50 },
    { x:  0.35, z: -0.05, y: 1.40, s: 0.34, c: 1, tilt:  0.55 }
];

FLOWER_POSITIONS.forEach((fp, idx) => {
    // Роза
    const rose = makeRose(fp.s, fp.c, fp.tilt);
    rose.position.set(fp.x, fp.y, fp.z);
    bouquet.add(rose);

    // Стебель — плавная кривая от низа букета к цветку
    const stemPts = [
        new THREE.Vector3(fp.x * 0.3, 0.0,  fp.z * 0.3),
        new THREE.Vector3(fp.x * 0.55 + rand(-0.04, 0.04), 0.4, fp.z * 0.55),
        new THREE.Vector3(fp.x * 0.8 + rand(-0.05, 0.05), 0.85, fp.z * 0.8),
        new THREE.Vector3(fp.x, fp.y - fp.s * 0.15, fp.z)
    ];
    bouquet.add(makeStem(stemPts, 0.012));

    // 2–3 листа на стебле
    const leafCount = 2 + (idx % 2);
    for (let l = 0; l < leafCount; l++) {
        const t = 0.25 + l * 0.22;
        const leaf = makeLeaf(rand(0.22, 0.32), rand(0.07, 0.10));
        leaf.position.set(
            fp.x * 0.55 * (1 - t) + rand(-0.03, 0.03),
            0.35 + t * 0.55,
            fp.z * 0.55 * (1 - t) + rand(-0.03, 0.03)
        );
        leaf.rotation.y = rand(0, Math.PI * 2);
        leaf.rotation.z = rand(-0.4, 0.4);
        bouquet.add(leaf);
    }
});

/* ---------- «ваза» / основание ---------- */
const vaseMat = new THREE.MeshPhongMaterial({
    color: 0x2a1a2e,
    shininess: 120,
    specular: 0xbb99ff,
    transparent: true,
    opacity: 0.55
});
const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.5, 24, 1, true),
    vaseMat
);
vase.position.y = 0.05;
vase.castShadow = true;
vase.receiveShadow = true;
bouquet.add(vase);

/* ==========================================================
   АНИМАЦИЯ РАСКРЫТИЯ + ЖИЗНЬ
   ========================================================== */
let bloom = 0;
let bloomTarget = 0;
const initialScale = 0.01;
bouquet.scale.setScalar(initialScale);

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const dt = clock.getDelta();
    const t = clock.elapsedTime;

    // Плавное раскрытие: easeOutBack от 0.01 до 1
    if (Math.abs(bloomTarget - bloom) > 0.0005) {
        bloom += (bloomTarget - bloom) * Math.min(1, dt * 3.2);
        const k = bloom;
        // easeOutBack
        const c1 = 1.70158, c3 = c1 + 1;
        const e = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
        bouquet.scale.setScalar(Math.max(0.01, initialScale + (1 - initialScale) * e));
        // Лёгкое «дыхание» после раскрытия
        const breathe = 1 + Math.sin(t * 0.8) * 0.006 * Math.min(1, bloom);
        bouquet.scale.multiplyScalar(breathe);
    }

    // Мягкое покачивание буквов
    bouquet.rotation.z = Math.sin(t * 0.5) * 0.02 * bloom;
    bouquet.rotation.x = Math.cos(t * 0.4) * 0.015 * bloom;

    // Неоновая подсветка пульсирует
    neonLight.intensity = 14 + Math.sin(t * 1.8) * 5;

    controls.update();
    effect.render(scene, camera);
}
animate();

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
    controls.autoRotate = true;   // авто-вращение включено всегда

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
