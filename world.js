import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

export const TILE = 8;
export const BLOCK = 24;
export const ROAD = 4;
export const BLOCKS = 6;
export const PITCH = BLOCK * TILE;
export const CITY = BLOCKS * PITCH;
export const HALF = CITY / 2;
export const ROAD_HALF = (ROAD * TILE) / 2;
export const BLOCK_SIZE = PITCH - ROAD * TILE;

export const LANDMARKS = [
    { name: 'مول العرب', i: 1, j: 1, kind: 'mall' },
    { name: 'مول مصر', i: 3, j: 1, kind: 'mall' },
    { name: 'دريم لاند', i: 1, j: 4, kind: 'park' },
    { name: 'جامعة 6 أكتوبر', i: 2, j: 3, kind: 'campus' },
    { name: 'ميدان الحصري', i: 3, j: 2, kind: 'square' },
    { name: 'الحي المتميز', i: 4, j: 1, kind: 'district' },
    { name: 'مستشفى أكتوبر', i: 1, j: 3, kind: 'hospital' },
    { name: 'بيت الوطن', i: 4, j: 4, kind: 'district' },
    { name: 'المنطقة الصناعية', i: 3, j: 5, kind: 'factory' },
    { name: 'الحي الأول', i: 0, j: 3, kind: 'district' },
];

export function blockCenter(i, j) {
    return { x: -HALF + i * PITCH + PITCH / 2, z: -HALF + j * PITCH + PITCH / 2 };
}

function rand(min, max) {
    return min + Math.random() * (max - min);
}

function makeCanvas(size, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    draw(ctx, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
}

function noise(ctx, size, base, amount, alpha) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < amount; i++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * alpha})`;
        const s = 1 + Math.random() * 3;
        ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
    }
    for (let i = 0; i < amount / 2; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * alpha * 0.7})`;
        const s = 1 + Math.random() * 2;
        ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
    }
}

export function makeTextures() {
    const asphalt = makeCanvas(256, (ctx, size) => {
        noise(ctx, size, '#2f2e34', 9000, 0.18);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.moveTo(Math.random() * size, 0);
            ctx.lineTo(Math.random() * size, size);
            ctx.stroke();
        }
    });
    asphalt.repeat.set(160, 160);

    const sidewalk = makeCanvas(128, (ctx, size) => {
        noise(ctx, size, '#d3cabb', 900, 0.16);
        ctx.strokeStyle = 'rgba(120,112,100,0.35)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= size; i += 32) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, size);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(size, i);
            ctx.stroke();
        }
    });
    sidewalk.repeat.set(1, 1);

    const grass = makeCanvas(128, (ctx, size) => {
        noise(ctx, size, '#5f7c4a', 2200, 0.4);
    });
    grass.repeat.set(6, 6);

    const windows = makeCanvas(128, (ctx, size) => {
        ctx.fillStyle = '#cfc6b8';
        ctx.fillRect(0, 0, size, size);
        noise(ctx, size, '#cfc6b8', 700, 0.12);
        const cols = 4;
        const rows = 4;
        const cw = size / cols;
        const rh = size / rows;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const lit = Math.random();
                const shade = lit > 0.82 ? '#e8d9a8' : lit > 0.5 ? '#4c5a66' : '#39434d';
                ctx.fillStyle = shade;
                ctx.fillRect(x * cw + cw * 0.2, y * rh + rh * 0.22, cw * 0.6, rh * 0.44);
                ctx.fillStyle = 'rgba(255,255,255,0.16)';
                ctx.fillRect(x * cw + cw * 0.2, y * rh + rh * 0.22, cw * 0.6, rh * 0.1);
            }
        }
    });
    windows.repeat.set(1, 1);
    // الحافة اليسرى العليا في التكستشر لون سادة، بتستخدم كسطح للمباني
    return { asphalt, sidewalk, grass, windows };
}

const BUILDING_TINTS = [0xd8cec1, 0xc9bda9, 0xe2d9cc, 0xbfb4a4, 0xd2c8bb, 0xc4b7a6];

function scaleBoxUV(geometry, w, h, d) {
    const uv = geometry.attributes.uv;
    const scale = [
        [d / 13, h / 7],
        [d / 13, h / 7],
        [0, 0],
        [0, 0],
        [w / 13, h / 7],
        [w / 13, h / 7],
    ];
    for (let face = 0; face < 6; face++) {
        for (let v = 0; v < 4; v++) {
            const index = face * 4 + v;
            if (face === 2 || face === 3) {
                uv.setXY(index, 0.03, 0.03);
            } else {
                uv.setXY(index, uv.getX(index) * scale[face][0], uv.getY(index) * scale[face][1]);
            }
        }
    }
    uv.needsUpdate = true;
}

export function buildCity(scene, textures) {
    const buildings = [];
    const group = new THREE.Group();
    scene.add(group);

    const groundGeo = new THREE.PlaneGeometry(CITY + 900, CITY + 900);
    const groundMat = new THREE.MeshLambertMaterial({ map: textures.asphalt });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    group.add(ground);

    const sidewalkMat = new THREE.MeshLambertMaterial({ map: textures.sidewalk });
    const grassMat = new THREE.MeshLambertMaterial({ map: textures.grass });
    const curbMat = new THREE.MeshLambertMaterial({ color: 0x8d8679 });

    const materials = BUILDING_TINTS.map((tint) =>
        new THREE.MeshLambertMaterial({ map: textures.windows, color: tint })
    );

    const blockKinds = new Map();
    for (const item of LANDMARKS) blockKinds.set(`${item.i},${item.j}`, item.kind);

    const addBuilding = (x, z, w, d, h, tint) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        scaleBoxUV(geo, w, h, d);
        const mesh = new THREE.Mesh(geo, materials[tint % materials.length]);
        mesh.position.set(x, h / 2 + 0.25, z);
        group.add(mesh);
        buildings.push({ x, z, w, d, h, box: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 } });
    };

    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            const center = blockCenter(i, j);
            const kind = blockKinds.get(`${i},${j}`) || 'district';
            const isPark = kind === 'park';
            const isSquare = kind === 'square';

            const platformGeo = new THREE.BoxGeometry(BLOCK_SIZE, 0.5, BLOCK_SIZE);
            scaleBoxUV(platformGeo, BLOCK_SIZE, 0.5, BLOCK_SIZE);
            const platform = new THREE.Mesh(platformGeo, isPark ? grassMat : sidewalkMat);
            platform.position.set(center.x, 0.25, center.z);
            group.add(platform);

            const curb = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE + 1.4, 0.34, BLOCK_SIZE + 1.4), curbMat);
            curb.position.set(center.x, 0.17, center.z);
            group.add(curb);

            if (isPark || isSquare) {
                continue;
            }
            if (kind === 'mall') {
                addBuilding(center.x, center.z - 12, 118, 74, 17, 2);
                addBuilding(center.x - 30, center.z + 54, 44, 30, 9, 0);
                continue;
            }
            if (kind === 'factory') {
                addBuilding(center.x - 26, center.z - 34, 100, 52, 12, 3);
                addBuilding(center.x + 46, center.z + 34, 52, 60, 10, 4);
                continue;
            }
            if (kind === 'campus') {
                addBuilding(center.x - 36, center.z - 34, 62, 46, 16, 0);
                addBuilding(center.x + 40, center.z - 34, 52, 46, 13, 1);
                addBuilding(center.x, center.z + 46, 110, 40, 11, 5);
                continue;
            }
            if (kind === 'hospital') {
                addBuilding(center.x, center.z - 16, 96, 62, 21, 2);
                addBuilding(center.x - 48, center.z + 50, 50, 40, 10, 0);
                continue;
            }

            const quadrant = 78;
            for (let q = 0; q < 4; q++) {
                const dx = q % 2 === 0 ? -1 : 1;
                const dz = q < 2 ? -1 : 1;
                const w = rand(44, 66);
                const d = rand(44, 66);
                const h = Math.random() < 0.18 ? rand(38, 62) : rand(9, 30);
                addBuilding(
                    center.x + dx * (quadrant / 2 + rand(-4, 4)),
                    center.z + dz * (quadrant / 2 + rand(-4, 4)),
                    w,
                    d,
                    h,
                    Math.floor(Math.random() * materials.length)
                );
            }
        }
    }

    // علامات الطريق المتقطعة
    const dashGeo = new THREE.BoxGeometry(0.4, 0.06, 5);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf1e9d6 });
    const dashPositions = [];
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (let t = -HALF; t < HALF; t += 11) {
            const nearest = -HALF + Math.round((t + HALF) / PITCH) * PITCH;
            if (Math.abs(t - nearest) < ROAD_HALF + 7) continue;
            dashPositions.push([line, t, 0]);
            dashPositions.push([t, line, 1]);
        }
    }
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scaleVec = new THREE.Vector3(1, 1, 1);
    dashPositions.forEach((item, index) => {
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, item[2] ? Math.PI / 2 : 0, 0));
        matrix.compose(new THREE.Vector3(item[0], 0.03, item[1]), rotation, scaleVec);
        dashes.setMatrixAt(index, matrix);
    });
    dashes.instanceMatrix.needsUpdate = true;
    group.add(dashes);

    // خطوط حافة الطريق
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xd9d2c4 });
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (const side of [-1, 1]) {
            const offset = side * (ROAD_HALF - 1.1);
            const hLine = new THREE.Mesh(new THREE.BoxGeometry(CITY, 0.05, 0.32), edgeMat);
            hLine.position.set(0, 0.035, line + offset);
            group.add(hLine);
            const vLine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, CITY), edgeMat);
            vLine.position.set(line + offset, 0.035, 0);
            group.add(vLine);
        }
    }

    // أعمدة نور على الأرصفة
    const poleGeo = new THREE.CylinderGeometry(0.16, 0.2, 7.4, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x6d6a63 });
    const lampGeo = new THREE.BoxGeometry(1.6, 0.28, 0.5);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
    const poleSpots = [];
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (let t = -HALF + 24; t < HALF - 24; t += 46) {
            const nearest = -HALF + Math.round((t + HALF) / PITCH) * PITCH;
            if (Math.abs(t - nearest) < ROAD_HALF + 6) continue;
            poleSpots.push([line + (ROAD_HALF + 2.4), t, 0]);
            poleSpots.push([line - (ROAD_HALF + 2.4), t, 0]);
            poleSpots.push([t, line + (ROAD_HALF + 2.4), 1]);
            poleSpots.push([t, line - (ROAD_HALF + 2.4), 1]);
        }
    }
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleSpots.length);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, poleSpots.length);
    poleSpots.forEach((spot, index) => {
        matrix.compose(new THREE.Vector3(spot[0], 3.7, spot[1]), quat.identity(), scaleVec);
        poles.setMatrixAt(index, matrix);
        const lampRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot[2] ? Math.PI / 2 : 0, 0));
        const lampOffset = spot[2] ? new THREE.Vector3(0, 0, spot[0] > 0 ? -0.9 : 0.9) : new THREE.Vector3(spot[0] > 0 ? -0.9 : 0.9, 0, 0);
        matrix.compose(new THREE.Vector3(spot[0], 7.4, spot[1]).add(lampOffset), lampRotation, scaleVec);
        lamps.setMatrixAt(index, matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    group.add(poles, lamps);

    // أشجار على الأرصفة وفي دريم لاند
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.36, 3.2, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6a4f35 });
    const leafGeo = new THREE.ConeGeometry(2.6, 5.4, 7);
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x4a6b39 });
    const treeSpots = [];
    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            const center = blockCenter(i, j);
            const kind = blockKinds.get(`${i},${j}`) || 'district';
            if (kind === 'park') {
                for (let n = 0; n < 26; n++) treeSpots.push([center.x + rand(-70, 70), center.z + rand(-70, 70)]);
            } else if (kind === 'square') {
                for (let n = 0; n < 10; n++) treeSpots.push([center.x + rand(-66, 66), center.z + rand(-66, 66)]);
            } else {
                const edge = BLOCK_SIZE / 2 - 4;
                for (let n = 0; n < 6; n++) {
                    const side = Math.floor(Math.random() * 4);
                    const along = rand(-edge, edge);
                    if (side === 0) treeSpots.push([center.x + along, center.z - edge]);
                    else if (side === 1) treeSpots.push([center.x + along, center.z + edge]);
                    else if (side === 2) treeSpots.push([center.x - edge, center.z + along]);
                    else treeSpots.push([center.x + edge, center.z + along]);
                }
            }
        }
    }
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeSpots.length);
    treeSpots.forEach((spot, index) => {
        matrix.compose(new THREE.Vector3(spot[0], 1.6, spot[1]), quat.identity(), scaleVec);
        trunks.setMatrixAt(index, matrix);
        matrix.compose(new THREE.Vector3(spot[0], 5.4, spot[1]), quat.identity(), scaleVec);
        leaves.setMatrixAt(index, matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    group.add(trunks, leaves);

    const landmarks = LANDMARKS.map((item) => {
        const center = blockCenter(item.i, item.j);
        return { name: item.name, kind: item.kind, x: center.x, z: center.z };
    });

    return { buildings, landmarks, group };
}

export function makeLabel(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(16,14,18,0.72)';
    ctx.beginPath();
    ctx.roundRect(8, 20, 496, 88, 22);
    ctx.fill();
    ctx.fillStyle = color || '#fdf7ef';
    ctx.font = '700 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 256, 66);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(26, 6.5, 1);
    return sprite;
      }
