import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import { HALF, PITCH, BLOCKS, ROAD_HALF, CITY, BLOCK_SIZE, buildCity, makeTextures, mergeGeoms } from './world.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc6d6e4, 340, 1500);

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.5, 3000);
camera.position.set(0, 9, -18);

// ---------------- السما ----------------

function makeSky() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#2f6bb0');
    grad.addColorStop(0.42, '#7fb0d8');
    grad.addColorStop(0.72, '#cfe0ea');
    grad.addColorStop(1, '#e9e2d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    // وهج الشمس
    const glow = ctx.createRadialGradient(760, 150, 10, 760, 150, 300);
    glow.addColorStop(0, 'rgba(255,244,214,0.95)');
    glow.addColorStop(0.25, 'rgba(255,232,180,0.35)');
    glow.addColorStop(1, 'rgba(255,232,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 512);
    // سحاب
    for (let i = 0; i < 26; i++) {
        const x = Math.random() * 1024;
        const y = 40 + Math.random() * 170;
        const w = 60 + Math.random() * 150;
        const h = 12 + Math.random() * 22;
        const cloud = ctx.createRadialGradient(x, y, 1, x, y, w / 2);
        cloud.addColorStop(0, 'rgba(255,255,255,0.5)');
        cloud.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = cloud;
        ctx.beginPath();
        ctx.ellipse(x, y, w / 2, h, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(
        new THREE.SphereGeometry(2400, 32, 20),
        new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    scene.add(sky);
    return sky;
}
const sky = makeSky();

const hemi = new THREE.HemisphereLight(0xd8e8f6, 0xa89880, 0.85);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0xffffff, 0.18);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff0d4, 2.1);
sun.position.set(220, 320, 160);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 320;
sun.shadow.camera.left = -70;
sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70;
sun.shadow.camera.bottom = -70;
sun.shadow.bias = -0.0012;
scene.add(sun);
scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xbfd2e8, 0.4);
fill.position.set(-180, 120, -200);
scene.add(fill);

// ---------------- المدينة ----------------

const textures = makeTextures();
const city = buildCity(scene, textures);
const collide = city.collide;

// ---------------- أشكال العربيات ----------------

function taperGeo(geo, sx, sz, shiftZ) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0) {
            pos.setX(i, pos.getX(i) * sx);
            pos.setZ(i, pos.getZ(i) * sz + (shiftZ || 0));
        }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

const CAR = (() => {
    const parts = [];
    const lower = new THREE.BoxGeometry(2.02, 0.6, 4.5);
    lower.translate(0, 0.76, 0);
    parts.push(lower);
    const hood = new THREE.BoxGeometry(1.94, 0.16, 1.34);
    hood.translate(0, 1.04, 1.44);
    parts.push(hood);
    const trunk = new THREE.BoxGeometry(1.94, 0.16, 1.06);
    trunk.translate(0, 1.04, -1.6);
    parts.push(trunk);
    const skirt = new THREE.BoxGeometry(1.9, 0.3, 4.2);
    skirt.translate(0, 0.44, 0);
    parts.push(skirt);
    const body = mergeGeoms(parts);

    const cabin = taperGeo(new THREE.BoxGeometry(1.88, 0.72, 2.45), 0.86, 0.72, -0.04);
    cabin.translate(0, 1.4, -0.06);

    const tire = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 14);
    tire.rotateZ(Math.PI / 2);
    const rim = new THREE.CylinderGeometry(0.21, 0.21, 0.27, 10);
    rim.rotateZ(Math.PI / 2);

    const frontParts = [];
    for (const dx of [-0.64, 0.64]) {
        const light = new THREE.BoxGeometry(0.5, 0.2, 0.12);
        light.translate(dx, 0.92, 2.24);
        frontParts.push(light);
    }
    const frontLights = mergeGeoms(frontParts);
    const backParts = [];
    for (const dx of [-0.66, 0.66]) {
        const light = new THREE.BoxGeometry(0.46, 0.18, 0.1);
        light.translate(dx, 0.96, -2.27);
        backParts.push(light);
    }
    const backLights = mergeGeoms(backParts);

    const roofParts = [];
    const roof = new THREE.BoxGeometry(1.5, 0.12, 1.6);
    roof.translate(0, 1.76, -0.14);
    roofParts.push(roof);
    const roofGeo = mergeGeoms(roofParts);

    return { body, cabin, tire, rim, frontLights, backLights, roof: roofGeo };
})();

const WHEEL_POS = [[-0.98, 0.38, 1.48], [0.98, 0.38, 1.48], [-0.98, 0.38, -1.5], [0.98, 0.38, -1.5]];

function buildCar(color, cabinTint, detailed) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x555555 });
    const body = new THREE.Mesh(CAR.body, bodyMat);
    body.castShadow = !!detailed;
    group.add(body);
    const cabinMat = new THREE.MeshPhongMaterial({ color: cabinTint || 0x1c2a36, shininess: 110, specular: 0x9fc0d8 });
    const cabin = new THREE.Mesh(CAR.cabin, cabinMat);
    cabin.castShadow = !!detailed;
    group.add(cabin);
    const roof = new THREE.Mesh(CAR.roof, bodyMat);
    roof.castShadow = !!detailed;
    group.add(roof);
    const wheels = [];
    for (const p of WHEEL_POS) {
        const wheel = new THREE.Group();
        const tire = new THREE.Mesh(CAR.tire, new THREE.MeshLambertMaterial({ color: 0x15161a }));
        const rim = new THREE.Mesh(CAR.rim, new THREE.MeshPhongMaterial({ color: 0xb9bcc0, shininess: 90 }));
        wheel.add(tire, rim);
        wheel.position.set(p[0], p[1], p[2]);
        group.add(wheel);
        wheels.push(wheel);
    }
    const head = new THREE.Mesh(CAR.frontLights, new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
    group.add(head);
    const tailMat = new THREE.MeshBasicMaterial({ color: 0x8f2020 });
    const tail = new THREE.Mesh(CAR.backLights, tailMat);
    group.add(tail);
    if (detailed) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.05), new THREE.MeshLambertMaterial({ color: 0xf2ede0 }));
        plate.position.set(0, 0.62, 2.26);
        group.add(plate);
        for (const dx of [-1.02, 1.02]) {
            const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.1), bodyMat);
            mirror.position.set(dx, 1.34, 0.86);
            group.add(mirror);
        }
    }
    return { group, wheels, tailMat, bodyMat };
}

// عربية اللاعب
const playerCar = buildCar(0x2f8f6b, 0x1b2833, true);
scene.add(playerCar.group);
const carShadow = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(0,0,0,0.5)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.26)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 6.4),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    scene.add(mesh);
    return mesh;
})();

const player = { x: -HALF + 4 * PITCH + 8, z: -HALF + 4 * PITCH + 8, a: 0, speed: 0, steer: 0, spin: 0 };
playerCar.group.position.set(player.x, 0, player.z);

// ---------------- المرور ----------------

const TRAFFIC = 110;
const dyn = (mesh) => {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
};
const trafficBody = dyn(new THREE.InstancedMesh(CAR.body, new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 65, specular: 0x4a4a4a }), TRAFFIC));
const trafficCabin = dyn(new THREE.InstancedMesh(CAR.cabin, new THREE.MeshPhongMaterial({ color: 0x1e2c38, shininess: 110, specular: 0x93b6cc }), TRAFFIC));
const trafficFront = dyn(new THREE.InstancedMesh(CAR.frontLights, new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), TRAFFIC));
const trafficBack = dyn(new THREE.InstancedMesh(CAR.backLights, new THREE.MeshBasicMaterial({ color: 0x7d1d1d }), TRAFFIC));
const trafficRoof = dyn(new THREE.InstancedMesh(CAR.roof, new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 65, specular: 0x4a4a4a }), TRAFFIC));
const trafficTire = dyn(new THREE.InstancedMesh(CAR.tire, new THREE.MeshLambertMaterial({ color: 0x15161a }), TRAFFIC * 4));
const trafficRim = dyn(new THREE.InstancedMesh(CAR.rim, new THREE.MeshPhongMaterial({ color: 0xa8acb2, shininess: 80 }), TRAFFIC * 4));

const CAR_COLORS = [0xb5432f, 0x33587f, 0x8a7233, 0x2f6b4f, 0x6b3a63, 0xb07a34, 0x585b62, 0x9c9a94, 0xd8d3c8, 0x1f2a33, 0xc9b23a];
const traffic = [];

function laneSpawn() {
    const i = Math.floor(Math.random() * (BLOCKS + 1));
    const axis = Math.random() < 0.5 ? 0 : 1;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const line = -HALF + i * PITCH;
    const lane = axis === 0 ? -dir * 8 : dir * 8;
    const along = (Math.random() * 2 - 1) * (HALF - 20);
    const a = axis === 0 ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    return axis === 0 ? { x: line + lane, z: along, axis, dir, a } : { x: along, z: line + lane, axis, dir, a };
}

for (let i = 0; i < TRAFFIC; i++) {
    const spot = laneSpawn();
    traffic.push({
        x: spot.x, z: spot.z, axis: spot.axis, dir: spot.dir, a: spot.a,
        speed: 10 + Math.random() * 9, knocked: 0, kx: 0, kz: 0,
        color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
    });
    trafficBody.setColorAt(i, new THREE.Color(traffic[i].color));
    trafficRoof.setColorAt(i, new THREE.Color(traffic[i].color));
}
trafficBody.instanceColor.needsUpdate = true;
trafficRoof.instanceColor.needsUpdate = true;

// ---------------- عربيات واقفة ----------------

const parkedSpots = [];
for (let n = 0; n < 90; n++) {
    const i = Math.floor(Math.random() * (BLOCKS + 1));
    const axis = Math.random() < 0.5 ? 0 : 1;
    const line = -HALF + i * PITCH;
    const side = Math.random() < 0.5 ? 1 : -1;
    const along = (Math.random() * 2 - 1) * (HALF - 40);
    const offset = side * (ROAD_HALF - 2.4);
    const x = axis === 0 ? line + offset : along;
    const z = axis === 0 ? along : line + offset;
    if (collide(x, z, 3.5)) continue;
    if (Math.hypot(x - player.x, z - player.z) < 16) continue;
    parkedSpots.push({ x, z, a: axis === 0 ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
    city.addCollider(x, z, 2.6, 5, 2);
}
const PARKED = parkedSpots.length;
const parkedBody = dyn(new THREE.InstancedMesh(CAR.body, new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 55, specular: 0x3a3a3a }), PARKED));
const parkedCabin = dyn(new THREE.InstancedMesh(CAR.cabin, new THREE.MeshPhongMaterial({ color: 0x1e2c38, shininess: 90, specular: 0x88aacc }), PARKED));
const parkedRoof = dyn(new THREE.InstancedMesh(CAR.roof, new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 55, specular: 0x3a3a3a }), PARKED));
const parkedTire = dyn(new THREE.InstancedMesh(CAR.tire, new THREE.MeshLambertMaterial({ color: 0x15161a }), PARKED * 4));
const parkedRim = dyn(new THREE.InstancedMesh(CAR.rim, new THREE.MeshPhongMaterial({ color: 0x9fa3a9, shininess: 70 }), PARKED * 4));

(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    parkedSpots.forEach((spot, index) => {
        q.setFromEuler(new THREE.Euler(0, spot.a, 0));
        m.compose(new THREE.Vector3(spot.x, 0, spot.z), q, one);
        parkedBody.setMatrixAt(index, m);
        parkedBody.setColorAt(index, new THREE.Color(CAR_COLORS[index % CAR_COLORS.length]));
        parkedRoof.setColorAt(index, new THREE.Color(CAR_COLORS[index % CAR_COLORS.length]));
        parkedCabin.setMatrixAt(index, m);
        parkedRoof.setMatrixAt(index, m);
        let w = 0;
        for (const p of WHEEL_POS) {
            const wp = new THREE.Vector3(p[0], p[1], p[2]).applyQuaternion(q).add(new THREE.Vector3(spot.x, 0, spot.z));
            m.compose(wp, q, one);
            parkedTire.setMatrixAt(index * 4 + w, m);
            parkedRim.setMatrixAt(index * 4 + w, m);
            w++;
        }
    });
    parkedBody.instanceColor.needsUpdate = true;
    parkedRoof.instanceColor.needsUpdate = true;
    parkedBody.instanceMatrix.needsUpdate = true;
    parkedCabin.instanceMatrix.needsUpdate = true;
    parkedRoof.instanceMatrix.needsUpdate = true;
    parkedTire.instanceMatrix.needsUpdate = true;
    parkedRim.instanceMatrix.needsUpdate = true;
})();

// ---------------- المشاة ----------------

const PEDS = 170;
const pedTorso = dyn(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.31, 0.95, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), PEDS));
const pedHead = dyn(new THREE.InstancedMesh(new THREE.SphereGeometry(0.23, 8, 6), new THREE.MeshLambertMaterial({ color: 0xa07a5c }), PEDS));
const pedLegs = dyn(new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.78, 0.19), new THREE.MeshLambertMaterial({ color: 0x2b2f38 }), PEDS * 2));

const PED_COLORS = [0x2f6f8f, 0x8f4f2f, 0x4f6f2f, 0x6f2f4f, 0x3f3f6f, 0x7f5f2f, 0xc7c0b0, 0x8f2f2f];
const peds = [];

function sidewalkSpot() {
    const i = Math.floor(Math.random() * BLOCKS);
    const j = Math.floor(Math.random() * BLOCKS);
    const center = { x: -HALF + i * PITCH + PITCH / 2, z: -HALF + j * PITCH + PITCH / 2 };
    const edge = BLOCK_SIZE / 2 - 3;
    const side = Math.floor(Math.random() * 4);
    const along = (Math.random() * 2 - 1) * edge;
    if (side === 0) return { x: center.x + along, z: center.z - edge };
    if (side === 1) return { x: center.x + along, z: center.z + edge };
    if (side === 2) return { x: center.x - edge, z: center.z + along };
    return { x: center.x + edge, z: center.z + along };
}

for (let i = 0; i < PEDS; i++) {
    const spot = sidewalkSpot();
    const angle = Math.random() * Math.PI * 2;
    peds.push({
        x: spot.x, z: spot.z,
        vx: Math.cos(angle) * 1.5, vz: Math.sin(angle) * 1.5,
        panic: 0, phase: Math.random() * 6.28,
    });
    pedTorso.setColorAt(i, new THREE.Color(PED_COLORS[Math.floor(Math.random() * PED_COLORS.length)]));
}
pedTorso.instanceColor.needsUpdate = true;

// ---------------- الشرطة ----------------

const police = [];
function makePolice() {
    const built = buildCar(0x1b2530, 0x101820, true);
    const bar = new THREE.Group();
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.45), new THREE.MeshBasicMaterial({ color: 0xff2d3a }));
    red.position.set(-0.38, 1.84, -0.1);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.45), new THREE.MeshBasicMaterial({ color: 0x2d6bff }));
    blue.position.set(0.38, 1.84, -0.1);
    bar.add(red, blue);
    built.group.add(bar);
    scene.add(built.group);
    return { group: built.group, wheels: built.wheels, tailMat: built.tailMat, red, blue, x: 0, z: 0, a: 0, speed: 0, stuck: 0 };
}

// ---------------- علامات الأهداف ----------------

const ringGeo = new THREE.RingGeometry(5.2, 7.4, 40);
const beamGeo = new THREE.CylinderGeometry(1.6, 4.6, 30, 16, 1, true);
function makeMarker(color) {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.7;
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 15;
    group.add(ring, beam);
    scene.add(group);
    return { group, ring, beam };
}
const pickupMarker = makeMarker(0x39c98a);
const dropMarker = makeMarker(0xff5a5a);

// ---------------- حالة اللعبة ----------------

const state = {
    cash: 0,
    wanted: 0,
    lastCrime: -99,
    time: 0,
    mission: null,
    nextMission: 0,
    message: '',
    messageUntil: 0,
    bustTimer: 0,
    running: false,
    muted: false,
    delivered: 0,
};

function landmarkPair() {
    const spots = city.landmarks;
    const fromIndex = Math.floor(Math.random() * spots.length);
    let toIndex = Math.floor(Math.random() * spots.length);
    if (toIndex === fromIndex) toIndex = (toIndex + 3) % spots.length;
    const from = spots[fromIndex];
    const to = spots[toIndex];
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const limit = Math.round(55 + distance / 15);
    return { from, to, phase: 'pickup', time: limit, limit, reward: Math.round(110 + distance / 4.2) };
}

function say(text, seconds) {
    state.message = text;
    state.messageUntil = state.time + (seconds || 2.6);
    toastEl.textContent = text;
    toastEl.classList.remove('hidden');
}

function crime(amount) {
    state.wanted = Math.min(5, state.wanted + (amount || 1));
    state.lastCrime = state.time;
}

const input = { gas: false, brake: false, left: false, right: false };
const blocked = (x, z, r) => {
    if (Math.abs(x) > HALF + 140 || Math.abs(z) > HALF + 140) return true;
    return collide(x, z, r);
};

const MAX_SPEED = 52;
let bumpCooldown = 0;

function checkBumps(dt) {
    if (bumpCooldown > 0) bumpCooldown -= dt;
    if (bumpCooldown > 0) return;
    for (const bump of city.bumps) {
        const across = bump.axis === 0 ? Math.abs(player.x - bump.x) : Math.abs(player.z - bump.z);
        const along = bump.axis === 0 ? Math.abs(player.z - bump.z) : Math.abs(player.x - bump.x);
        if (across < ROAD_HALF && along < 1.8 && Math.abs(player.speed) > 6) {
            player.speed *= 0.76;
            bumpCooldown = 0.7;
            shake = 0.4;
            crashSound(7);
            return;
        }
    }
}

function updatePlayer(dt) {
    if (input.gas) player.speed += 18 * dt;
    if (input.brake) player.speed -= (player.speed > 1 ? 34 : 11) * dt;
    const coasting = !input.gas && !input.brake;
    player.speed -= player.speed * (coasting ? 0.9 : 0.2) * dt;
    player.speed = Math.max(-14, Math.min(MAX_SPEED, player.speed));

    const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    player.steer += (turn - player.steer) * Math.min(1, dt * 8);
    const grip = Math.min(1, Math.abs(player.speed) / 5);
    const stability = 1 - 0.42 * Math.min(1, Math.abs(player.speed) / MAX_SPEED);
    player.a += player.steer * 2.1 * grip * stability * dt * (player.speed < 0 ? -1 : 1);

    const dx = Math.sin(player.a) * player.speed * dt;
    const dz = Math.cos(player.a) * player.speed * dt;
    if (!blocked(player.x + dx, player.z, 1.9)) player.x += dx;
    else {
        player.speed *= 0.3;
        crashSound(Math.abs(player.speed));
    }
    if (!blocked(player.x, player.z + dz, 1.9)) player.z += dz;
    else {
        player.speed *= 0.3;
        crashSound(Math.abs(player.speed));
    }

    player.x = Math.max(-HALF - 120, Math.min(HALF + 120, player.x));
    player.z = Math.max(-HALF - 120, Math.min(HALF + 120, player.z));

    playerCar.group.position.set(player.x, 0, player.z);
    playerCar.group.rotation.y = player.a;
    playerCar.group.rotation.z = -player.steer * Math.min(0.05, Math.abs(player.speed) / 900);
    player.spin += (player.speed / 0.37) * dt;
    for (let i = 0; i < playerCar.wheels.length; i++) {
        const wheel = playerCar.wheels[i];
        wheel.rotation.order = 'YXZ';
        wheel.rotation.x = player.spin;
        wheel.rotation.y = i < 2 ? player.steer * 0.42 : 0;
    }
    checkBumps(dt);
    const braking = input.brake && Math.abs(player.speed) > 0.5;
    playerCar.tailMat.color.setHex(braking ? 0xff3b30 : 0x8f2020);
    carShadow.position.set(player.x, 0.03, player.z);
    carShadow.rotation.z = -player.a;
    engineSound(player.speed);
}

function updateTraffic(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    const wheelQ = new THREE.Quaternion();
    const spinAxis = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < traffic.length; i++) {
        const item = traffic[i];
        if (item.knocked > 0) {
            item.knocked -= dt;
            item.x += item.kx * dt;
            item.z += item.kz * dt;
            item.kx *= 1 - 2 * dt;
            item.kz *= 1 - 2 * dt;
            item.a += dt * 2.2;
        } else {
            item.x += Math.sin(item.a) * item.speed * dt;
            item.z += Math.cos(item.a) * item.speed * dt;
            const gap = Math.hypot(item.x - player.x, item.z - player.z);
            if (gap < 4.6) {
                item.knocked = 2.2;
                const angle = Math.atan2(item.z - player.z, item.x - player.x);
                item.kx = Math.cos(angle) * 18;
                item.kz = Math.sin(angle) * 18;
                player.speed *= 0.5;
                if (Math.abs(player.speed) > 5) {
                    crime(1);
                    crashSound(18);
                    say('خبطت عربية، خد بالك من الشرطة', 2.2);
                }
            }
            if (Math.abs(item.x) > HALF + 30 || Math.abs(item.z) > HALF + 30) {
                const spot = laneSpawn();
                item.x = spot.x;
                item.z = spot.z;
                item.axis = spot.axis;
                item.dir = spot.dir;
                item.a = spot.a;
            }
        }
        q.setFromEuler(new THREE.Euler(0, item.a, 0));
        pos.set(item.x, 0, item.z);
        m.compose(pos, q, one);
        trafficBody.setMatrixAt(i, m);
        trafficCabin.setMatrixAt(i, m);
        trafficRoof.setMatrixAt(i, m);
        trafficFront.setMatrixAt(i, m);
        trafficBack.setMatrixAt(i, m);
        let w = 0;
        for (const p of WHEEL_POS) {
            const wp = new THREE.Vector3(p[0], p[1], p[2]).applyQuaternion(q).add(pos);
            wheelQ.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(spinAxis, item.knocked > 0 ? 0 : state.time * 6));
            m.compose(wp, wheelQ, one);
            trafficTire.setMatrixAt(i * 4 + w, m);
            trafficRim.setMatrixAt(i * 4 + w, m);
            w++;
        }
    }
    trafficBody.instanceMatrix.needsUpdate = true;
    trafficCabin.instanceMatrix.needsUpdate = true;
    trafficRoof.instanceMatrix.needsUpdate = true;
    trafficFront.instanceMatrix.needsUpdate = true;
    trafficBack.instanceMatrix.needsUpdate = true;
    trafficTire.instanceMatrix.needsUpdate = true;
    trafficRim.instanceMatrix.needsUpdate = true;
}

function updatePeds(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    for (let i = 0; i < peds.length; i++) {
        const ped = peds[i];
        ped.phase += dt * 8;
        if (ped.panic > 0) {
            ped.panic -= dt;
            ped.vx *= 1 - 0.6 * dt;
            ped.vz *= 1 - 0.6 * dt;
        } else if (Math.random() < dt * 0.4) {
            const angle = Math.random() * Math.PI * 2;
            ped.vx = Math.cos(angle) * 1.5;
            ped.vz = Math.sin(angle) * 1.5;
        }
        const nx = ped.x + ped.vx * dt;
        const nz = ped.z + ped.vz * dt;
        if (blocked(nx, nz, 0.5)) {
            ped.vx = -ped.vx;
            ped.vz = -ped.vz;
        } else {
            ped.x = nx;
            ped.z = nz;
        }
        const gap = Math.hypot(ped.x - player.x, ped.z - player.z);
        if (gap < 4.4 && ped.panic <= 0) {
            const angle = Math.atan2(ped.z - player.z, ped.x - player.x);
            ped.vx = Math.cos(angle) * 7;
            ped.vz = Math.sin(angle) * 7;
            ped.panic = 2.4;
            if (Math.abs(player.speed) > 5) {
                crime(1);
                say('قربت تخبط واحد من الناس', 2.2);
            }
        }
        const facing = Math.atan2(ped.vx, ped.vz);
        q.setFromEuler(new THREE.Euler(0, facing, 0));
        pos.set(ped.x, 1.28 + Math.abs(Math.sin(ped.phase)) * 0.04, ped.z);
        m.compose(pos, q, one);
        pedTorso.setMatrixAt(i, m);
        pos.set(ped.x, 1.92, ped.z);
        m.compose(pos, q, one);
        pedHead.setMatrixAt(i, m);
        const swing = Math.sin(ped.phase) * 0.5;
        for (let leg = 0; leg < 2; leg++) {
            const side = leg === 0 ? -0.13 : 0.13;
            const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(swing * (leg === 0 ? 1 : -1), facing, 0, 'YXZ'));
            const lp = new THREE.Vector3(side, 0, 0).applyQuaternion(q).add(new THREE.Vector3(ped.x, 0.78, ped.z));
            m.compose(lp, lq, one);
            pedLegs.setMatrixAt(i * 2 + leg, m);
        }
    }
    pedTorso.instanceMatrix.needsUpdate = true;
    pedHead.instanceMatrix.needsUpdate = true;
    pedLegs.instanceMatrix.needsUpdate = true;
}

function updatePolice(dt) {
    const target = Math.min(state.wanted, 3);
    while (police.length < target) {
        const unit = makePolice();
        const angle = Math.random() * Math.PI * 2;
        unit.x = player.x + Math.cos(angle) * 220;
        unit.z = player.z + Math.sin(angle) * 220;
        unit.a = Math.atan2(player.x - unit.x, player.z - unit.z);
        police.push(unit);
    }
    while (police.length > target) {
        const unit = police.pop();
        scene.remove(unit.group);
    }
    const flash = Math.floor(state.time * 6) % 2 === 0;
    for (const unit of police) {
        const desired = Math.atan2(player.x - unit.x, player.z - unit.z);
        let diff = desired - unit.a;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        unit.a += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
        const distance = Math.hypot(player.x - unit.x, player.z - unit.z);
        const wanted = distance > 30 ? 36 : 21;
        unit.speed += (wanted - unit.speed) * Math.min(1, dt * 2);
        const dx = Math.sin(unit.a) * unit.speed * dt;
        const dz = Math.cos(unit.a) * unit.speed * dt;
        let moved = false;
        if (!blocked(unit.x + dx, unit.z, 1.9)) {
            unit.x += dx;
            moved = true;
        }
        if (!blocked(unit.x, unit.z + dz, 1.9)) {
            unit.z += dz;
            moved = true;
        }
        unit.stuck = moved ? 0 : unit.stuck + dt;
        if (unit.stuck > 1.2) {
            unit.a += 1.6;
            unit.stuck = 0;
        }
        unit.group.position.set(unit.x, 0, unit.z);
        unit.group.rotation.y = unit.a;
        for (const wheel of unit.wheels) wheel.rotation.x = state.time * 9;
        unit.red.material.color.setHex(flash ? 0xff2d3a : 0x5a1015);
        unit.blue.material.color.setHex(flash ? 0x1a2f6b : 0x2d6bff);
        unit.tailMat.color.setHex(0xff3b30);

        if (distance < 6) {
            if (Math.abs(player.speed) < 6) {
                state.bustTimer += dt;
                if (state.bustTimer > 0.8) bust();
            } else {
                state.bustTimer = 0;
                crime(1);
                player.speed *= 0.8;
            }
        }
    }
}

function bust() {
    const fine = Math.min(state.cash, 150);
    state.cash -= fine;
    state.wanted = 0;
    state.bustTimer = 0;
    state.lastCrime = state.time;
    for (const unit of police) scene.remove(unit.group);
    police.length = 0;
    player.x = -HALF + 4 * PITCH + 8;
    player.z = -HALF + 4 * PITCH + 8;
    player.speed = 0;
    say(fine > 0 ? 'اتقبض عليك، غرامة ' + fine + ' جنيه' : 'اتقبض عليك، المرة الجاية خد بالك', 3.2);
    state.nextMission = state.time + 1;
}

function updateMission(dt) {
    if (!state.mission) {
        state.mission = landmarkPair();
        pickupMarker.group.position.set(state.mission.from.x, 0, state.mission.from.z);
        dropMarker.group.position.set(state.mission.to.x, 0, state.mission.to.z);
        dropMarker.group.visible = false;
    }
    if (state.nextMission > 0) {
        if (state.time >= state.nextMission) {
            state.nextMission = 0;
            state.mission = landmarkPair();
            pickupMarker.group.position.set(state.mission.from.x, 0, state.mission.from.z);
            dropMarker.group.position.set(state.mission.to.x, 0, state.mission.to.z);
            pickupMarker.group.visible = true;
            dropMarker.group.visible = false;
            say('طلب جديد: استلم من ' + state.mission.from.name, 3);
        }
        return;
    }
    const mission = state.mission;
    mission.time -= dt;
    if (mission.time <= 0) {
        say('الوقت خلص، الطلب راح', 2.6);
        state.nextMission = state.time + 1.2;
        pickupMarker.group.visible = false;
        dropMarker.group.visible = false;
        return;
    }
    const target = mission.phase === 'pickup' ? mission.from : mission.to;
    const gap = Math.hypot(target.x - player.x, target.z - player.z);
    const pulse = 1 + Math.sin(state.time * 3) * 0.06;
    const marker = mission.phase === 'pickup' ? pickupMarker : dropMarker;
    marker.group.scale.setScalar(pulse);
    if (gap > 10) return;
    if (mission.phase === 'pickup') {
        mission.phase = 'dropoff';
        pickupMarker.group.visible = false;
        dropMarker.group.visible = true;
        chime(660);
        say('خدت الطلب، ودّيه ' + mission.to.name, 3);
    } else {
        state.cash += mission.reward;
        state.delivered += 1;
        chime(880);
        say('تم التوصيل، +' + mission.reward + ' جنيه', 3);
        state.nextMission = state.time + 1.4;
        pickupMarker.group.visible = false;
        dropMarker.group.visible = false;
    }
}

// ---------------- الكاميرا ----------------

const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
const camOffset = new THREE.Vector3(0, 7.2, -15.5);
const camLook = new THREE.Vector3();
let shake = 0;

function updateCamera(dt, snap) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, player.a, 0));
    camDesired.copy(camOffset).applyQuaternion(q).add(new THREE.Vector3(player.x, 0, player.z));
    if (blocked(camDesired.x, camDesired.z, 1.2)) {
        const carPos = new THREE.Vector3(player.x, 0, player.z);
        const dir = camDesired.clone().sub(carPos);
        for (let t = 0.85; t > 0.2; t -= 0.08) {
            const probe = carPos.clone().add(dir.clone().multiplyScalar(t));
            if (!blocked(probe.x, probe.z, 1.2)) {
                camDesired.copy(probe).setY(camOffset.y * t + 2.6);
                break;
            }
        }
    }
    if (snap) camera.position.copy(camDesired);
    else camera.position.lerp(camDesired, Math.min(1, dt * 4.2));
    shake = Math.max(0, shake - dt * 3);
    if (shake > 0) {
        camera.position.x += (Math.random() - 0.5) * shake * 0.6;
        camera.position.y += (Math.random() - 0.5) * shake * 0.4;
    }
    camLook.set(player.x + Math.sin(player.a) * 16, 2.6, player.z + Math.cos(player.a) * 16);
    camera.lookAt(camLook);
    const ratio = Math.abs(player.speed) / MAX_SPEED;
    camera.fov = 63 + ratio * 13;
    camera.updateProjectionMatrix();
    sun.position.set(player.x + 170, 260, player.z + 120);
    sun.target.position.set(player.x, 0, player.z);
}

// ---------------- الواجهة ----------------

const cashEl = document.getElementById('cash');
const speedEl = document.getElementById('speed');
const wantedEl = document.getElementById('wanted');
const starsEl = document.getElementById('stars');
const missionEl = document.getElementById('missionText');
const targetEl = document.getElementById('target');
const clockEl = document.getElementById('clock');
const areaEl = document.getElementById('area');
const toastEl = document.getElementById('toast');
const linesEl = document.getElementById('speedlines');
const coverEl = document.getElementById('cover');
const barEl = document.getElementById('missionBar');
const arrowEl = document.getElementById('arrow');
const miniEl = document.getElementById('minimap');
const mapOverlay = document.getElementById('mapOverlay');
const bigMapEl = document.getElementById('bigmap');

let hudClock = 0;
let mapClock = 0;

function nearestLandmark() {
    let best = city.landmarks[0];
    let bestGap = Infinity;
    for (const spot of city.landmarks) {
        const gap = Math.hypot(spot.x - player.x, spot.z - player.z);
        if (gap < bestGap) {
            bestGap = gap;
            best = spot;
        }
    }
    return bestGap < 170 ? best.name : 'شوارع أكتوبر';
}

function updateHud(dt) {
    hudClock += dt;
    if (hudClock < 0.1) return;
    hudClock = 0;
    cashEl.textContent = String(state.cash);
    speedEl.textContent = String(Math.round(Math.abs(player.speed) * 3.6));
    if (state.wanted > 0) {
        wantedEl.classList.remove('hidden');
        starsEl.textContent = '★'.repeat(state.wanted);
    } else {
        wantedEl.classList.add('hidden');
    }
    const mission = state.mission;
    if (mission && state.nextMission === 0) {
        const target = mission.phase === 'pickup' ? mission.from : mission.to;
        const gap = Math.round(Math.hypot(target.x - player.x, target.z - player.z));
        missionEl.textContent = mission.phase === 'pickup' ? 'استلم الطلب من ' + mission.from.name : 'وصّل الطلب لـ ' + mission.to.name;
        targetEl.textContent = gap + ' م';
        clockEl.textContent = Math.max(0, Math.ceil(mission.time)) + ' ثانية';
        barEl.style.width = Math.max(0, Math.min(100, (mission.time / mission.limit) * 100)) + '%';
        const bearing = Math.atan2(target.x - player.x, target.z - player.z) - player.a;
        arrowEl.classList.remove('hidden');
        arrowEl.style.transform = 'translateX(-50%) rotate(' + bearing.toFixed(3) + 'rad)';
        arrowEl.style.color = mission.phase === 'pickup' ? '#39c98a' : '#ff6b6b';
    } else {
        missionEl.textContent = 'استلم طلب جديد';
        targetEl.textContent = '';
        clockEl.textContent = '';
        barEl.style.width = '0%';
        arrowEl.classList.add('hidden');
    }
    areaEl.textContent = nearestLandmark();
    if (state.time > state.messageUntil) toastEl.classList.add('hidden');
    else toastEl.classList.remove('hidden');
    linesEl.style.opacity = String(Math.max(0, Math.min(0.8, (Math.abs(player.speed) - 32) / 30)));
}

// ---------------- الخريطة ----------------

const KIND_COLORS = {
    mall: '#e0b64a',
    park: '#5fbf7a',
    campus: '#6aa8e0',
    square: '#d07ab0',
    hospital: '#e06a6a',
    factory: '#b08a5a',
    district: '#9aa4b0',
};

function drawMap(ctx, w, h, detailed) {
    const pad = detailed ? 26 : 6;
    const size = Math.min(w, h) - pad * 2;
    const ox = (w - size) / 2;
    const oy = (h - size) / 2;
    const scale = size / CITY;
    const toX = (x) => ox + (x + HALF) * scale;
    const toY = (z) => oy + (z + HALF) * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#12141a';
    ctx.fillRect(0, 0, w, h);
    // البلوكات
    ctx.fillStyle = '#232833';
    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            const x = -HALF + i * PITCH + ROAD_HALF;
            const z = -HALF + j * PITCH + ROAD_HALF;
            ctx.fillRect(toX(x), toY(z), BLOCK_SIZE * scale, BLOCK_SIZE * scale);
        }
    }
    // الشوارع
    ctx.strokeStyle = '#454c5a';
    ctx.lineWidth = Math.max(1.5, ROAD_HALF * 2 * scale);
    ctx.beginPath();
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        ctx.moveTo(toX(line), toY(-HALF));
        ctx.lineTo(toX(line), toY(HALF));
        ctx.moveTo(toX(-HALF), toY(line));
        ctx.lineTo(toX(HALF), toY(line));
    }
    ctx.stroke();

    // الأماكن
    const placed = [];
    const ordered = city.landmarks.slice().sort((a, b) => a.z - b.z);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    for (const spot of ordered) {
        ctx.fillStyle = KIND_COLORS[spot.kind] || '#cccccc';
        const r = detailed ? 6 : 3;
        const cx = toX(spot.x);
        const cy = toY(spot.z);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (!detailed) continue;
        const textWidth = ctx.measureText(spot.name).width + 10;
        const offsets = [[0, -16], [0, 24], [-textWidth / 2 - 10, 0], [textWidth / 2 + 10, 0], [0, -34], [0, 42], [0, -52]];
        let rect = null;
        for (const offset of offsets) {
            const candidate = { x: cx + offset[0] - textWidth / 2, y: cy + offset[1] - 11, w: textWidth, h: 17 };
            const clash = placed.some((p) => !(candidate.x > p.x + p.w || candidate.x + candidate.w < p.x || candidate.y > p.y + p.h || candidate.y + candidate.h < p.y));
            if (!clash) {
                rect = candidate;
                break;
            }
        }
        if (!rect) continue;
        placed.push(rect);
        ctx.fillStyle = 'rgba(10,12,16,0.78)';
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
        ctx.fill();
        ctx.fillStyle = '#eceae4';
        ctx.fillText(spot.name, rect.x + rect.w / 2, rect.y + 13);
    }

    // الهدف
    const mission = state.mission;
    if (mission && state.nextMission === 0) {
        const target = mission.phase === 'pickup' ? mission.from : mission.to;
        ctx.strokeStyle = mission.phase === 'pickup' ? '#39c98a' : '#ff5a5a';
        ctx.lineWidth = detailed ? 3 : 2;
        ctx.beginPath();
        ctx.arc(toX(target.x), toY(target.z), detailed ? 11 : 6, 0, Math.PI * 2);
        ctx.stroke();
    }

    // الشرطة
    for (const unit of police) {
        ctx.fillStyle = '#5aa0ff';
        ctx.beginPath();
        ctx.arc(toX(unit.x), toY(unit.z), detailed ? 5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // اللاعب
    const px = toX(player.x);
    const py = toY(player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.a + Math.PI);
    ctx.fillStyle = '#7cf0b8';
    ctx.beginPath();
    ctx.moveTo(0, -(detailed ? 11 : 6));
    ctx.lineTo(detailed ? 8 : 4.5, detailed ? 9 : 5);
    ctx.lineTo(-(detailed ? 8 : 4.5), detailed ? 9 : 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawMinimap() {
    const ctx = miniEl.getContext('2d');
    drawMap(ctx, miniEl.width, miniEl.height, false);
}

function drawBigMap() {
    bigMapEl.width = Math.floor(window.innerWidth * Math.min(2, window.devicePixelRatio || 1));
    bigMapEl.height = Math.floor(window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
    const ctx = bigMapEl.getContext('2d');
    drawMap(ctx, bigMapEl.width, bigMapEl.height, true);
}

// ---------------- الصوت ----------------

const audio = { ctx: null, engine: null, engine2: null, filter: null, engineGain: null, noiseBuffer: null, enabled: true };

function initAudio() {
    if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
        const ctx = new Ctx();
        audio.ctx = ctx;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const osc2 = ctx.createOscillator();
        osc2.type = 'square';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 600;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc2.start();
        audio.engine = osc;
        audio.engine2 = osc2;
        audio.filter = filter;
        audio.engineGain = gain;
        const len = Math.floor(ctx.sampleRate * 0.4);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        audio.noiseBuffer = buffer;
    } catch (error) {
        audio.ctx = null;
    }
}

function engineSound(speed) {
    if (!audio.ctx || !audio.enabled || !audio.engine) return;
    const ratio = Math.min(1, Math.abs(speed) / MAX_SPEED);
    const now = audio.ctx.currentTime;
    audio.engine.frequency.setTargetAtTime(54 + ratio * 128, now, 0.09);
    audio.engine2.frequency.setTargetAtTime(27 + ratio * 64, now, 0.09);
    audio.filter.frequency.setTargetAtTime(420 + ratio * 1500, now, 0.12);
    audio.engineGain.gain.setTargetAtTime(0.018 + ratio * 0.045, now, 0.12);
}

function crashSound(strength) {
    if (!audio.ctx || !audio.enabled || !audio.noiseBuffer) return;
    const ctx = audio.ctx;
    const src = ctx.createBufferSource();
    src.buffer = audio.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    const level = Math.min(0.35, 0.05 + (strength || 10) / 90);
    gain.gain.setValueAtTime(level, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + 0.36);
}

function chime(freq) {
    if (!audio.ctx || !audio.enabled) return;
    const ctx = audio.ctx;
    for (let i = 0; i < 2; i++) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * (i === 0 ? 1 : 1.5);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.09 + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.09);
        osc.stop(ctx.currentTime + i * 0.09 + 0.32);
    }
}

// ---------------- الإدخال ----------------

const keyMap = {
    ArrowUp: 'gas', KeyW: 'gas',
    ArrowDown: 'brake', KeyS: 'brake',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
};

window.addEventListener('keydown', (event) => {
    const key = keyMap[event.code];
    if (key) {
        input[key] = true;
        event.preventDefault();
    }
});
window.addEventListener('keyup', (event) => {
    const key = keyMap[event.code];
    if (key) {
        input[key] = false;
        event.preventDefault();
    }
});

for (const button of document.querySelectorAll('.pad')) {
    const key = button.dataset.key;
    const down = (event) => {
        event.preventDefault();
        input[key] = true;
        button.classList.add('is-down');
        if (button.setPointerCapture && event.pointerId !== undefined) {
            try { button.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
        }
    };
    const up = (event) => {
        if (event) event.preventDefault();
        input[key] = false;
        button.classList.remove('is-down');
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
}

const params = new URLSearchParams(location.search);
if (params.has('autostart')) {
    state.running = true;
    coverEl.classList.add('hidden');
}

document.getElementById('start').addEventListener('click', () => {
    initAudio();
    state.running = true;
    coverEl.classList.add('hidden');
    say('روح استلم أول طلب', 3);
});

const mapBtn = document.getElementById('mapBtn');
const mapClose = document.getElementById('mapClose');
const muteBtn = document.getElementById('muteBtn');

mapBtn.addEventListener('click', () => {
    mapOverlay.classList.remove('hidden');
    drawBigMap();
});
mapClose.addEventListener('click', () => {
    mapOverlay.classList.add('hidden');
});
muteBtn.addEventListener('click', () => {
    audio.enabled = !audio.enabled;
    muteBtn.textContent = audio.enabled ? '🔊' : '🔇';
    if (audio.engineGain && audio.ctx) audio.engineGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
});

document.addEventListener('touchmove', (event) => {
    if (event.touches.length > 1) event.preventDefault();
}, { passive: false });

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (!mapOverlay.classList.contains('hidden')) drawBigMap();
});

// ---------------- الحلقة ----------------

const clock = new THREE.Clock();
updateCamera(0.016, true);

function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;
    if (state.running) {
        state.time += dt;
        updatePlayer(dt);
        updateTraffic(dt);
        updatePeds(dt);
        updatePolice(dt);
        updateMission(dt);
        if (state.wanted > 0 && state.time - state.lastCrime > 24) {
            state.wanted -= 1;
            state.lastCrime = state.time;
            if (state.wanted === 0) say('الشرطة بطلت تدور عليك', 2.4);
        }
        if (Math.abs(player.speed) > 40) shake = Math.min(0.5, shake + dt * 0.6);
    } else if (audio.engineGain && audio.ctx) {
        audio.engineGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
    }
    for (const animate of city.animators) animate(elapsed);
    updateCamera(dt, false);
    updateHud(dt);
    mapClock += dt;
    if (mapClock > 0.18) {
        mapClock = 0;
        drawMinimap();
        if (!mapOverlay.classList.contains('hidden')) drawBigMap();
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = { state, player, input, police, traffic, peds, city, camera, renderer, scene, THREE, drawBigMap, mapOverlay };
