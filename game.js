import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import { HALF, PITCH, BLOCKS, ROAD_HALF, CITY, buildCity, makeTextures, makeLabel, blockCenter } from './world.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc0dd);
scene.fog = new THREE.Fog(0xc2d4e6, 200, 720);

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.5, 1500);
camera.position.set(0, 8, -16);

const hemi = new THREE.HemisphereLight(0xdceaf6, 0xb0a08a, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 1.45);
sun.position.set(180, 260, 120);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbfd2e8, 0.35);
fill.position.set(-140, 90, -160);
scene.add(fill);

const textures = makeTextures();
const city = buildCity(scene, textures);
const buildings = city.buildings;

// لافتات الأماكن
for (const spot of city.landmarks) {
    const label = makeLabel(spot.name);
    label.position.set(spot.x, 34, spot.z);
    scene.add(label);
}

// ---------------- العربية ----------------

function buildCar(color, cabinColor) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.5), bodyMat);
    body.position.y = 0.78;
    group.add(body);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.42, 4.2), new THREE.MeshLambertMaterial({ color: 0x1d1f24 }));
    lower.position.y = 0.42;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 2.15), new THREE.MeshLambertMaterial({ color: cabinColor || 0x28313a }));
    cabin.position.set(0, 1.4, -0.15);
    group.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 12);
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x14151a });
    for (const dx of [-0.98, 0.98]) {
        for (const dz of [-1.5, 1.5]) {
            const wheel = new THREE.Mesh(wheelGeo, wheelMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(dx, 0.38, dz);
            group.add(wheel);
        }
    }

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4d0 });
    for (const dx of [-0.62, 0.62]) {
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), headMat);
        light.position.set(dx, 0.86, 2.24);
        group.add(light);
    }
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xc0392b });
    for (const dx of [-0.66, 0.66]) {
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.1), tailMat);
        light.position.set(dx, 0.9, -2.26);
        group.add(light);
    }

    const shadowTex = (() => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        grad.addColorStop(0, 'rgba(0,0,0,0.55)');
        grad.addColorStop(0.6, 'rgba(0,0,0,0.3)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
    })();
    const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.6, 6.2),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    return group;
}

const carMesh = buildCar(0x2f8f6b, 0x1e2a31);
scene.add(carMesh);

const player = { x: -HALF + 3 * PITCH, z: -HALF + 3 * PITCH, a: 0, speed: 0 };
carMesh.position.set(player.x, 0, player.z);

// ---------------- المرور ----------------

const TRAFFIC = 34;
const trafficBody = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.72, 4.5), new THREE.MeshLambertMaterial({}), TRAFFIC);
const trafficCabin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.78, 0.68, 2.15), new THREE.MeshLambertMaterial({ color: 0x28313a }), TRAFFIC);
const trafficWheel = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.38, 0.38, 0.32, 8), new THREE.MeshLambertMaterial({ color: 0x14151a }), TRAFFIC * 4);
trafficBody.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trafficCabin.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trafficWheel.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(trafficBody, trafficCabin, trafficWheel);

const CAR_COLORS = [0xb5432f, 0x33587f, 0x8a7233, 0x2f6b4f, 0x6b3a63, 0xb07a34, 0x585b62, 0x9c9a94];
const traffic = [];

function laneSpot() {
    const i = Math.floor(Math.random() * (BLOCKS + 1));
    const axis = Math.random() < 0.5 ? 0 : 1;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const line = -HALF + i * PITCH;
    const lane = dir > 0 ? 8 : -8;
    const along = (Math.random() * 2 - 1) * HALF;
    if (axis === 0) return { x: along, z: line + lane, axis, dir, lane };
    return { x: line + lane, z: along, axis, dir, lane };
}

for (let i = 0; i < TRAFFIC; i++) {
    const spot = laneSpot();
    traffic.push({
        x: spot.x,
        z: spot.z,
        axis: spot.axis,
        dir: spot.dir,
        a: spot.axis === 0 ? (spot.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : spot.dir > 0 ? 0 : Math.PI,
        speed: 9 + Math.random() * 8,
        knocked: 0,
        kx: 0,
        kz: 0,
        color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
    });
    trafficBody.setColorAt(i, new THREE.Color(traffic[i].color));
}
trafficBody.instanceColor.needsUpdate = true;

// ---------------- المشاة ----------------

const PEDS = 84;
const pedBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.34, 1.35, 7), new THREE.MeshLambertMaterial({}), PEDS);
const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshLambertMaterial({ color: 0x8d6a4f }), PEDS);
pedBody.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
pedHead.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(pedBody, pedHead);

const PED_COLORS = [0x2f6f8f, 0x8f4f2f, 0x4f6f2f, 0x6f2f4f, 0x3f3f6f, 0x7f5f2f];
const peds = [];

function sidewalkSpot() {
    const i = Math.floor(Math.random() * BLOCKS);
    const j = Math.floor(Math.random() * BLOCKS);
    const center = blockCenter(i, j);
    const edge = (PITCH - ROAD_HALF * 2) / 2 - 2;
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
        x: spot.x,
        z: spot.z,
        vx: Math.cos(angle) * 1.4,
        vz: Math.sin(angle) * 1.4,
        panic: 0,
        phase: Math.random() * 6.28,
    });
    pedBody.setColorAt(i, new THREE.Color(PED_COLORS[Math.floor(Math.random() * PED_COLORS.length)]));
}
pedBody.instanceColor.needsUpdate = true;

// ---------------- الشرطة ----------------

const police = [];
function makePolice() {
    const group = buildCar(0x1c2734, 0x11161d);
    const bar = new THREE.Group();
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2d3a }));
    red.position.set(-0.4, 1.86, -0.15);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.5), new THREE.MeshBasicMaterial({ color: 0x2d6bff }));
    blue.position.set(0.4, 1.86, -0.15);
    bar.add(red, blue);
    group.add(bar);
    scene.add(group);
    return { group, red, blue, x: 0, z: 0, a: 0, speed: 0, stuck: 0 };
}

// ---------------- الأهداف ----------------

const ringGeo = new THREE.RingGeometry(5.2, 7.2, 40);
const beamGeo = new THREE.CylinderGeometry(1.4, 4.2, 26, 14, 1, true);
function makeMarker(color) {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 13;
    group.add(ring, beam);
    scene.add(group);
    return { group, ring, beam };
}
const pickupMarker = makeMarker(0x39c98a);
const dropMarker = makeMarker(0xff5a5a);

// ---------------- اللعبة ----------------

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
};

function landmarkPair() {
    const spots = city.landmarks;
    const fromIndex = Math.floor(Math.random() * spots.length);
    let toIndex = Math.floor(Math.random() * spots.length);
    if (toIndex === fromIndex) toIndex = (toIndex + 3) % spots.length;
    const from = spots[fromIndex];
    const to = spots[toIndex];
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const limit = Math.round(50 + distance / 14);
    return {
        from,
        to,
        phase: 'pickup',
        time: limit,
        limit,
        reward: Math.round(90 + distance / 4.5),
    };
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

function blocked(x, z, radius) {
    if (Math.abs(x) > HALF + 120 || Math.abs(z) > HALF + 120) return true;
    for (let i = 0; i < buildings.length; i++) {
        const box = buildings[i].box;
        if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) return true;
    }
    return false;
}

function updatePlayer(dt) {
    const maxForward = 47;
    const maxReverse = 13;

    if (input.gas) player.speed += 17 * dt;
    if (input.brake) player.speed -= (player.speed > 1 ? 32 : 10) * dt;
    const coasting = !input.gas && !input.brake;
    player.speed -= player.speed * (coasting ? 0.85 : 0.22) * dt;
    player.speed = Math.max(-maxReverse, Math.min(maxForward, player.speed));

    const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const grip = Math.min(1, Math.abs(player.speed) / 6);
    const stability = 1 - 0.45 * Math.min(1, Math.abs(player.speed) / maxForward);
    player.a += turn * 2.0 * grip * stability * dt * (player.speed < 0 ? -1 : 1);

    const dx = Math.sin(player.a) * player.speed * dt;
    const dz = Math.cos(player.a) * player.speed * dt;
    if (!blocked(player.x + dx, player.z, 1.9)) player.x += dx;
    else player.speed *= 0.35;
    if (!blocked(player.x, player.z + dz, 1.9)) player.z += dz;
    else player.speed *= 0.35;

    player.x = Math.max(-HALF - 100, Math.min(HALF + 100, player.x));
    player.z = Math.max(-HALF - 100, Math.min(HALF + 100, player.z));

    carMesh.position.set(player.x, 0, player.z);
    carMesh.rotation.y = player.a;
    carMesh.rotation.z = -turn * Math.min(0.06, Math.abs(player.speed) / 900);
}

function updateTraffic(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    for (let i = 0; i < traffic.length; i++) {
        const item = traffic[i];
        if (item.knocked > 0) {
            item.knocked -= dt;
            item.x += item.kx * dt;
            item.z += item.kz * dt;
            item.kx *= 1 - 2 * dt;
            item.kz *= 1 - 2 * dt;
            item.a += dt * 2.4;
        } else {
            item.x += Math.sin(item.a) * item.speed * dt;
            item.z += Math.cos(item.a) * item.speed * dt;
            const gap = Math.hypot(item.x - player.x, item.z - player.z);
            if (gap < 4.4) {
                item.knocked = 2.2;
                const angle = Math.atan2(item.z - player.z, item.x - player.x);
                item.kx = Math.cos(angle) * 16;
                item.kz = Math.sin(angle) * 16;
                player.speed *= 0.55;
                if (Math.abs(player.speed) > 6) {
                    crime(1);
                    say('خبطت عربية، خد بالك من الشرطة', 2.2);
                }
            }
            if (Math.abs(item.x) > HALF + 40 || Math.abs(item.z) > HALF + 40) {
                const spot = laneSpot();
                item.x = spot.x;
                item.z = spot.z;
                item.axis = spot.axis;
                item.dir = spot.dir;
                item.a = spot.axis === 0 ? (spot.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : spot.dir > 0 ? 0 : Math.PI;
            }
        }
        q.setFromEuler(new THREE.Euler(0, item.a, 0));
        pos.set(item.x, 0, item.z);
        m.compose(pos, q, s);
        trafficBody.setMatrixAt(i, m);
        const cabinPos = new THREE.Vector3(0, 1.4, -0.15).applyQuaternion(q).add(pos);
        m.compose(cabinPos, q, s);
        trafficCabin.setMatrixAt(i, m);
        let w = 0;
        for (const dx of [-0.98, 0.98]) {
            for (const dz of [-1.5, 1.5]) {
                const wheelPos = new THREE.Vector3(dx, 0.38, dz).applyQuaternion(q).add(pos);
                const wq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)));
                m.compose(wheelPos, wq, s);
                trafficWheel.setMatrixAt(i * 4 + w, m);
                w++;
            }
        }
    }
    trafficBody.instanceMatrix.needsUpdate = true;
    trafficCabin.instanceMatrix.needsUpdate = true;
    trafficWheel.instanceMatrix.needsUpdate = true;
}

function updatePeds(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    for (let i = 0; i < peds.length; i++) {
        const ped = peds[i];
        ped.phase += dt * 7;
        if (ped.panic > 0) {
            ped.panic -= dt;
            ped.vx *= 1 - 0.7 * dt;
            ped.vz *= 1 - 0.7 * dt;
        } else if (Math.random() < dt * 0.4) {
            const angle = Math.random() * Math.PI * 2;
            ped.vx = Math.cos(angle) * 1.4;
            ped.vz = Math.sin(angle) * 1.4;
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
        if (gap < 4.2 && ped.panic <= 0) {
            const angle = Math.atan2(ped.z - player.z, ped.x - player.x);
            ped.vx = Math.cos(angle) * 6;
            ped.vz = Math.sin(angle) * 6;
            ped.panic = 2.4;
            if (Math.abs(player.speed) > 5) {
                crime(1);
                say('قربت تخبط واحد من الناس', 2.2);
            }
        }
        q.setFromEuler(new THREE.Euler(0, Math.atan2(ped.vx, ped.vz), 0));
        pos.set(ped.x, 0.95 + Math.abs(Math.sin(ped.phase)) * 0.05, ped.z);
        m.compose(pos, q, s);
        pedBody.setMatrixAt(i, m);
        pos.set(ped.x, 1.85, ped.z);
        m.compose(pos, q, s);
        pedHead.setMatrixAt(i, m);
    }
    pedBody.instanceMatrix.needsUpdate = true;
    pedHead.instanceMatrix.needsUpdate = true;
}

function updatePolice(dt) {
    const target = Math.min(state.wanted, 3);
    while (police.length < target) {
        const unit = makePolice();
        const angle = Math.random() * Math.PI * 2;
        unit.x = player.x + Math.cos(angle) * 180;
        unit.z = player.z + Math.sin(angle) * 180;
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
        const wanted = distance > 30 ? 34 : 20;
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
        unit.red.material.color.setHex(flash ? 0xff2d3a : 0x5a1015);
        unit.blue.material.color.setHex(flash ? 0x1a2f6b : 0x2d6bff);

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
    player.x = -HALF + 3 * PITCH;
    player.z = -HALF + 3 * PITCH;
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
    if (gap > 9) return;
    if (mission.phase === 'pickup') {
        mission.phase = 'dropoff';
        pickupMarker.group.visible = false;
        dropMarker.group.visible = true;
        say('خدت الطلب، ودّيه ' + mission.to.name, 3);
    } else {
        state.cash += mission.reward;
        say('تم التوصيل، +' + mission.reward + ' جنيه', 3);
        state.nextMission = state.time + 1.4;
        pickupMarker.group.visible = false;
        dropMarker.group.visible = false;
    }
}

// ---------------- الكاميرا ----------------

const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
const camOffset = new THREE.Vector3(0, 6.4, -13.5);

function updateCamera(dt, snap) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, player.a, 0));
    camDesired.copy(camOffset).applyQuaternion(q).add(new THREE.Vector3(player.x, 0, player.z));
    // لو الكاميرا هتدخل في مبنى، قرّبها من العربية
    if (blocked(camDesired.x, camDesired.z, 1.2)) {
        const carPos = new THREE.Vector3(player.x, 0, player.z);
        const dir = camDesired.clone().sub(carPos);
        for (let t = 0.9; t > 0.2; t -= 0.1) {
            const probe = carPos.clone().add(dir.clone().multiplyScalar(t));
            if (!blocked(probe.x, probe.z, 1.2)) {
                camDesired.copy(probe).setY(camOffset.y * t + 2);
                break;
            }
        }
    }
    if (snap) camera.position.copy(camDesired);
    else camera.position.lerp(camDesired, Math.min(1, dt * 4.5));
    camTarget.set(player.x + Math.sin(player.a) * 12, 2.4, player.z + Math.cos(player.a) * 12);
    camera.lookAt(camTarget);
    const speedRatio = Math.abs(player.speed) / 47;
    camera.fov = 64 + speedRatio * 12;
    camera.updateProjectionMatrix();
}

// ---------------- HUD ----------------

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

let hudClock = 0;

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
    return bestGap < 120 ? best.name : 'شوارع أكتوبر';
}

function updateHud(dt) {
    hudClock += dt;
    if (hudClock < 0.12) return;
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
    } else {
        missionEl.textContent = 'استلم طلب جديد';
        targetEl.textContent = '';
        clockEl.textContent = '';
    }
    areaEl.textContent = nearestLandmark();
    if (state.time > state.messageUntil) toastEl.classList.add('hidden');
    else toastEl.classList.remove('hidden');
    linesEl.style.opacity = String(Math.max(0, Math.min(0.75, (Math.abs(player.speed) - 30) / 30)));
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
    state.running = true;
    coverEl.classList.add('hidden');
    say('روح استلم أول طلب', 3);
});

document.addEventListener('touchmove', (event) => {
    if (event.touches.length > 1) event.preventDefault();
}, { passive: false });

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- الحلقة ----------------

const clock = new THREE.Clock();
updateCamera(0.016, true);

function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    if (state.running) {
        state.time += dt;
        updatePlayer(dt);
        updateTraffic(dt);
        updatePeds(dt);
        updatePolice(dt);
        updateMission(dt);
        if (state.wanted > 0 && state.time - state.lastCrime > 22) {
            state.wanted -= 1;
            state.lastCrime = state.time;
            if (state.wanted === 0) say('الشرطة بطلت تدور عليك', 2.4);
        }
    }
    updateCamera(dt, false);
    updateHud(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = { state, player, input, police, traffic, peds, city };
