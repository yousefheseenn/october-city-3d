import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

export const TILE = 8;
export const BLOCK = 24;
export const ROAD = 4;
export const BLOCKS = 9;
export const PITCH = BLOCK * TILE;
export const CITY = BLOCKS * PITCH;
export const HALF = CITY / 2;
export const ROAD_HALF = (ROAD * TILE) / 2;
export const BLOCK_SIZE = PITCH - ROAD * TILE;

export const LANDMARKS = [
    { name: 'مول العرب', i: 2, j: 2, kind: 'mall' },
    { name: 'مول مصر', i: 5, j: 2, kind: 'mall' },
    { name: 'دريم لاند', i: 2, j: 6, kind: 'park' },
    { name: 'جامعة 6 أكتوبر', i: 4, j: 4, kind: 'campus' },
    { name: 'ميدان الحصري', i: 5, j: 3, kind: 'square' },
    { name: 'الحي المتميز', i: 7, j: 2, kind: 'district' },
    { name: 'مستشفى أكتوبر', i: 2, j: 4, kind: 'hospital' },
    { name: 'بيت الوطن', i: 7, j: 6, kind: 'district' },
    { name: 'المنطقة الصناعية', i: 5, j: 8, kind: 'factory' },
    { name: 'الحي الأول', i: 1, j: 4, kind: 'district' },
];

export function blockCenter(i, j) {
    return { x: -HALF + i * PITCH + PITCH / 2, z: -HALF + j * PITCH + PITCH / 2 };
}

const SHOPS = ['سوبر ماركت', 'كافيه', 'صيدلية', 'مخبز', 'كشري', 'فراخ', 'موبايلات', 'حلاق', 'بقالة', 'عصير', 'بيتزا', 'مطعم', 'حلويات', 'أدوات منزلية'];

function rand(min, max) {
    return min + Math.random() * (max - min);
}

function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
}

function canvas2d(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
}

function canvasTexture(w, h, draw) {
    const canvas = canvas2d(w, h);
    draw(canvas.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.colorSpace = THREE.SRGBColorSpace;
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

// ---------------- التكستشرز ----------------

function asphaltTexture() {
    return canvasTexture(512, 512, (ctx, S) => {
        noise(ctx, S, '#3b3b42', 14000, 0.16);
        // بقع زيت وترقيعات في الأسفلت
        for (let i = 0; i < 26; i++) {
            const x = Math.random() * S;
            const y = Math.random() * S;
            const r = 8 + Math.random() * 34;
            const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
            const dark = Math.random() < 0.6;
            grad.addColorStop(0, dark ? 'rgba(18,18,22,0.30)' : 'rgba(120,118,110,0.16)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        // شقوق
        ctx.strokeStyle = 'rgba(16,16,20,0.35)';
        for (let i = 0; i < 22; i++) {
            ctx.lineWidth = 0.6 + Math.random();
            ctx.beginPath();
            let x = Math.random() * S;
            let y = Math.random() * S;
            ctx.moveTo(x, y);
            for (let s = 0; s < 5; s++) {
                x += rand(-26, 26);
                y += rand(-26, 26);
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
    });
}

function sidewalkTexture() {
    return canvasTexture(256, 256, (ctx, S) => {
        noise(ctx, S, '#cdc4b4', 2600, 0.14);
        const tile = S / 4;
        for (let y = 0; y < 4; y++) {
            for (let x = 0; x < 4; x++) {
                ctx.strokeStyle = 'rgba(120,112,100,0.45)';
                ctx.lineWidth = 2;
                ctx.strokeRect(x * tile + 1, y * tile + 1, tile - 2, tile - 2);
                ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`;
                ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
            }
        }
    });
}

function grassTexture() {
    return canvasTexture(256, 256, (ctx, S) => {
        noise(ctx, S, '#5c7a45', 5000, 0.32);
        for (let i = 0; i < 700; i++) {
            ctx.strokeStyle = `rgba(${70 + Math.random() * 60 | 0},${110 + Math.random() * 60 | 0},60,0.5)`;
            ctx.lineWidth = 1;
            const x = Math.random() * S;
            const y = Math.random() * S;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + rand(-2, 2), y - rand(2, 6));
            ctx.stroke();
        }
    });
}

function plazaTexture() {
    return canvasTexture(256, 256, (ctx, S) => {
        noise(ctx, S, '#c2b8a8', 2200, 0.12);
        ctx.strokeStyle = 'rgba(120,110,96,0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i <= 4; i++) {
            ctx.beginPath();
            ctx.moveTo(i * S / 4, 0);
            ctx.lineTo(i * S / 4, S);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * S / 4);
            ctx.lineTo(S, i * S / 4);
            ctx.stroke();
        }
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                if ((i + j) % 2 === 0) {
                    ctx.fillStyle = 'rgba(255,255,255,0.08)';
                    ctx.fillRect(i * S / 4, j * S / 4, S / 4, S / 4);
                }
            }
        }
    });
}

function roofTexture() {
    return canvasTexture(256, 256, (ctx, S) => {
        noise(ctx, S, '#8b857a', 6000, 0.2);
        for (let i = 0; i < 40; i++) {
            ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
            ctx.fillRect(Math.random() * S, Math.random() * S, rand(6, 30), rand(4, 18));
        }
    });
}

function concreteTexture() {
    return canvasTexture(128, 128, (ctx, S) => {
        noise(ctx, S, '#b9b2a4', 1200, 0.14);
    });
}

function residentialFacade(base, accent, glassTop) {
    return canvasTexture(512, 512, (ctx, S) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, S, S);
        noise(ctx, S, base, 4200, 0.06);
        const cols = 4;
        const rows = 4;
        const cw = S / cols;
        const rh = S / rows;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = c * cw;
                const y = r * rh;
                ctx.fillStyle = 'rgba(0,0,0,0.07)';
                ctx.fillRect(x, y + rh - 5, cw, 5);
                ctx.fillStyle = 'rgba(255,255,255,0.10)';
                ctx.fillRect(x, y, cw, 3);
                const wx = x + cw * 0.22;
                const wy = y + rh * 0.16;
                const ww = cw * 0.56;
                const wh = rh * 0.4;
                ctx.fillStyle = 'rgba(0,0,0,0.22)';
                ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
                const glass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
                glass.addColorStop(0, glassTop || '#a7c4d8');
                glass.addColorStop(0.5, '#4e6678');
                glass.addColorStop(1, '#2b3a46');
                ctx.fillStyle = glass;
                ctx.fillRect(wx, wy, ww, wh);
                ctx.strokeStyle = accent;
                ctx.lineWidth = 2;
                ctx.strokeRect(wx, wy, ww, wh);
                ctx.beginPath();
                ctx.moveTo(wx + ww / 2, wy);
                ctx.lineTo(wx + ww / 2, wy + wh);
                ctx.stroke();
                if (Math.random() < 0.6) {
                    ctx.fillStyle = 'rgba(255,255,255,0.4)';
                    ctx.fillRect(wx - 7, wy + wh + 4, ww + 14, 4);
                    ctx.fillStyle = 'rgba(0,0,0,0.22)';
                    ctx.fillRect(wx - 7, wy + wh + 8, ww + 14, 3);
                    ctx.strokeStyle = 'rgba(70,70,70,0.45)';
                    ctx.lineWidth = 1.5;
                    for (let i = 0; i <= 6; i++) {
                        const bx = wx - 7 + (ww + 14) * i / 6;
                        ctx.beginPath();
                        ctx.moveTo(bx, wy + wh + 8);
                        ctx.lineTo(bx, wy + wh + 18);
                        ctx.stroke();
                    }
                }
                if (Math.random() < 0.22) {
                    ctx.fillStyle = '#dcdcd6';
                    ctx.fillRect(x + cw * 0.05, y + rh * 0.72, 15, 10);
                    ctx.fillStyle = 'rgba(0,0,0,0.25)';
                    ctx.fillRect(x + cw * 0.05, y + rh * 0.72 + 10, 15, 2);
                }
            }
        }
    });
}

function officeFacade(base) {
    return canvasTexture(512, 512, (ctx, S) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, S, S);
        noise(ctx, S, base, 3000, 0.05);
        const rows = 6;
        const rh = S / rows;
        for (let r = 0; r < rows; r++) {
            const y = r * rh;
            const grad = ctx.createLinearGradient(0, y, S, y + rh * 0.7);
            grad.addColorStop(0, '#7fa4bd');
            grad.addColorStop(0.35, '#43606f');
            grad.addColorStop(0.7, '#2e4450');
            grad.addColorStop(1, '#4b6b7c');
            ctx.fillStyle = grad;
            ctx.fillRect(0, y + rh * 0.16, S, rh * 0.58);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(0, y + rh * 0.16, S, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.fillRect(0, y + rh * 0.74, S, 5);
            ctx.strokeStyle = 'rgba(235,240,245,0.5)';
            ctx.lineWidth = 2;
            for (let c = 0; c <= 8; c++) {
                const x = c * S / 8;
                ctx.beginPath();
                ctx.moveTo(x, y + rh * 0.16);
                ctx.lineTo(x, y + rh * 0.74);
                ctx.stroke();
            }
        }
    });
}

function shopStrip() {
    return canvasTexture(512, 256, (ctx, S, H) => {
        ctx.fillStyle = '#b9ad9a';
        ctx.fillRect(0, 0, S, H);
        noise(ctx, S, '#b9ad9a', 2200, 0.1);
        const count = 4;
        const w = S / count;
        for (let i = 0; i < count; i++) {
            const x = i * w;
            // واجهة محل
            ctx.fillStyle = '#efe9dd';
            ctx.fillRect(x + 3, 18, w - 6, H - 24);
            // اللافتة
            const hue = Math.floor(Math.random() * 360);
            ctx.fillStyle = `hsl(${hue},45%,32%)`;
            ctx.fillRect(x + 3, 18, w - 6, 46);
            ctx.fillStyle = '#f7f1e6';
            ctx.font = '700 26px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.direction = 'rtl';
            ctx.fillText(pick(SHOPS), x + w / 2, 42, w - 20);
            // زجاج
            const grad = ctx.createLinearGradient(x, 70, x + w, H);
            grad.addColorStop(0, 'rgba(120,150,168,0.85)');
            grad.addColorStop(1, 'rgba(48,62,72,0.9)');
            ctx.fillStyle = grad;
            ctx.fillRect(x + 12, 74, w - 24, H - 96);
            ctx.strokeStyle = 'rgba(255,255,255,0.35)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 12, 74, w - 24, H - 96);
            // مظلة
            if (Math.random() < 0.5) {
                ctx.fillStyle = i % 2 === 0 ? '#c0483f' : '#3f7f5c';
                ctx.fillRect(x + 6, 64, w - 12, 12);
                ctx.fillStyle = 'rgba(255,255,255,0.35)';
                for (let s = 0; s < 6; s++) ctx.fillRect(x + 8 + s * (w - 16) / 6, 64, (w - 16) / 12, 12);
            }
        }
    });
}

// ---------------- أدوات الهندسة ----------------

export function mergeGeoms(list) {
    let total = 0;
    const prepared = [];
    for (const item of list) {
        const geo = item.index ? item.toNonIndexed() : item;
        if (!geo.attributes.uv) {
            const count = geo.attributes.position.count;
            geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }
        total += geo.attributes.position.count;
        prepared.push(geo);
    }
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let offset = 0;
    for (const geo of prepared) {
        pos.set(geo.attributes.position.array, offset * 3);
        nor.set(geo.attributes.normal.array, offset * 3);
        uv.set(geo.attributes.uv.array, offset * 2);
        offset += geo.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
}

function boxGeo(w, h, d, opt) {
    const settings = opt || {};
    const hRep = settings.hRepeat || 14;
    const vRep = settings.vRepeat || 11;
    const roofRep = settings.roofRepeat || 12;
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const scales = [
        [d / hRep, h / vRep],
        [d / hRep, h / vRep],
        settings.roof ? [w / roofRep, d / roofRep] : [0.03, 0.03],
        [0.03, 0.03],
        [w / hRep, h / vRep],
        [w / hRep, h / vRep],
    ];
    for (let face = 0; face < 6; face++) {
        for (let v = 0; v < 4; v++) {
            const index = face * 4 + v;
            uv.setXY(index, uv.getX(index) * scales[face][0], uv.getY(index) * scales[face][1]);
        }
    }
    uv.needsUpdate = true;
    return geo;
}

function cylinderGeo(rTop, rBottom, h, seg) {
    return new THREE.CylinderGeometry(rTop, rBottom, h, seg || 10);
}

// ---------------- التكستشرز ----------------

export function makeTextures() {
    const t = {
        asphalt: asphaltTexture(),
        sidewalk: sidewalkTexture(),
        grass: grassTexture(),
        plaza: plazaTexture(),
        roof: roofTexture(),
        concrete: concreteTexture(),
        facadeA: residentialFacade('#d8cebe', '#b3a794'),
        facadeA2: residentialFacade('#c6b4a0', '#9d8c7a'),
        facadeB: officeFacade('#9aa7b0'),
        facadeC: residentialFacade('#b98a72', '#dccbbb', '#c9dde8'),
        facadeD: officeFacade('#c9c3b6'),
        shop: shopStrip(),
    };
    t.asphalt.repeat.set(200, 200);
    t.shop.wrapT = THREE.ClampToEdgeWrapping;
    return t;
}

// ---------------- اللافتات ----------------

export function makeSign(text, widthMeters, heightMeters, opts) {
    const settings = opts || {};
    const canvas = canvas2d(1024, 256);
    const ctx = canvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 1024, 256);
    bg.addColorStop(0, settings.bg || '#12202c');
    bg.addColorStop(1, settings.bg2 || '#1e3648');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = settings.border || '#d8b46a';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 996, 228);
    ctx.fillStyle = settings.color || '#f7f0e2';
    ctx.font = '700 120px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 512, 132, 900);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthMeters, heightMeters), material);
    return mesh;
}

export function makeLabel(text, color) {
    const canvas = canvas2d(512, 128);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(14,13,17,0.62)';
    ctx.beginPath();
    ctx.roundRect(10, 24, 492, 80, 24);
    ctx.fill();
    ctx.fillStyle = color || '#fdf7ef';
    ctx.font = '700 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 256, 66, 460);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.92 });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(24, 6, 1);
    return sprite;
}

// ---------------- بناء المدينة ----------------

export function buildCity(scene, textures) {
    const group = new THREE.Group();
    scene.add(group);

    const boxes = [];
    const grid = new Map();
    const CELL = 48;

    const register = (box) => {
        boxes.push(box);
        const cx0 = Math.floor(box.minX / CELL);
        const cx1 = Math.floor(box.maxX / CELL);
        const cz0 = Math.floor(box.minZ / CELL);
        const cz1 = Math.floor(box.maxZ / CELL);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cz = cz0; cz <= cz1; cz++) {
                const key = cx + ',' + cz;
                let arr = grid.get(key);
                if (!arr) {
                    arr = [];
                    grid.set(key, arr);
                }
                arr.push(box);
            }
        }
    };

    const addCollider = (x, z, w, d, height) => {
        register({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: height || 12 });
    };

    const collide = (x, z, r) => {
        const cx0 = Math.floor((x - r) / CELL);
        const cx1 = Math.floor((x + r) / CELL);
        const cz0 = Math.floor((z - r) / CELL);
        const cz1 = Math.floor((z + r) / CELL);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cz = cz0; cz <= cz1; cz++) {
                const arr = grid.get(cx + ',' + cz);
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const b = arr[i];
                    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
                }
            }
        }
        return false;
    };

    const batches = new Map();
    const addGeo = (key, geo) => {
        let arr = batches.get(key);
        if (!arr) {
            arr = [];
            batches.set(key, arr);
        }
        arr.push(geo);
    };
    const addBox = (key, x, y, z, w, h, d, opt) => {
        const geo = boxGeo(w, h, d, opt);
        geo.translate(x, y + h / 2, z);
        addGeo(key, geo);
    };

    const wallDefs = [
        { key: 'wallA', tex: textures.facadeA, color: 0xffffff },
        { key: 'wallA2', tex: textures.facadeA2, color: 0xffffff },
        { key: 'wallB', tex: textures.facadeB, color: 0xffffff },
        { key: 'wallC', tex: textures.facadeC, color: 0xffffff },
        { key: 'wallD', tex: textures.facadeD, color: 0xffffff },
        { key: 'wallA3', tex: textures.facadeA, color: 0xd6cec4 },
    ];
    const materials = new Map();
    for (const def of wallDefs) {
        materials.set(def.key, new THREE.MeshLambertMaterial({ map: def.tex, color: def.color }));
    }
    materials.set('shop', new THREE.MeshLambertMaterial({ map: textures.shop }));
    materials.set('roof', new THREE.MeshLambertMaterial({ map: textures.roof }));
    materials.set('concrete', new THREE.MeshLambertMaterial({ map: textures.concrete }));
    materials.set('plaza', new THREE.MeshLambertMaterial({ map: textures.plaza }));
    materials.set('sidewalk', new THREE.MeshLambertMaterial({ map: textures.sidewalk }));
    materials.set('grass', new THREE.MeshLambertMaterial({ map: textures.grass }));

    const groundGeo = new THREE.PlaneGeometry(CITY + 1200, CITY + 1200);
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: textures.asphalt }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    const landmarks = [];
    const parked = [];
    const animators = [];
    const palms = [];
    const trees = [];

    const addBuilding = (x, z, w, d, h, styleIndex, opts) => {
        const settings = opts || {};
        const style = wallDefs[styleIndex % wallDefs.length];
        const baseY = 0.5;
        const shopH = settings.noShop ? 0 : 3.4;
        if (shopH > 0) {
            addBox('shop', x, baseY, z, w, shopH, d, { hRepeat: 12, vRepeat: shopH });
        }
        const bodyH = h - shopH;
        addBox(style.key, x, baseY + shopH, z, w, bodyH, d, { hRepeat: 14, vRepeat: 11 });
        addBox('roof', x, baseY + h, z, w + 0.3, 0.3, d + 0.3, { roof: true, roofRepeat: 10 });
        const pw = 0.5;
        addBox('concrete', x, baseY + h + 0.3, z - d / 2, w, 1.1, pw);
        addBox('concrete', x, baseY + h + 0.3, z + d / 2, w, 1.1, pw);
        addBox('concrete', x - w / 2, baseY + h + 0.3, z, pw, 1.1, d);
        addBox('concrete', x + w / 2, baseY + h + 0.3, z, pw, 1.1, d);
        const tanks = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < tanks; i++) {
            const tank = cylinderGeo(1.15, 1.15, 2.1, 8);
            tank.translate(x + rand(-w / 2 + 4, w / 2 - 4), baseY + h + 1.35, z + rand(-d / 2 + 4, d / 2 - 4));
            addGeo('concrete', tank);
        }
        for (let i = 0; i < 2; i++) {
            addBox('concrete', x + rand(-w / 2 + 4, w / 2 - 4), baseY + h + 0.3, z + rand(-d / 2 + 4, d / 2 - 4), 2.4, 1.1, 2.4);
        }
        if (h > 34) {
            const topH = rand(8, 16);
            const tw = w * 0.62;
            const td = d * 0.62;
            addBox(style.key, x, baseY + h + 0.6, z, tw, topH, td, { hRepeat: 14, vRepeat: 11 });
            addBox('roof', x, baseY + h + 0.6 + topH, z, tw + 0.2, 0.3, td + 0.2, { roof: true, roofRepeat: 10 });
            addCollider(x, z, tw, td, h + topH);
        }
        addCollider(x, z, w, d, h);
        return { x, z, w, d, h };
    };

    const addPalm = (x, z, scale) => {
        palms.push([x, z, scale || 1]);
    };
    const addTree = (x, z, scale) => {
        trees.push([x, z, scale || 1]);
    };

    const blockKinds = new Map();
    for (const item of LANDMARKS) blockKinds.set(item.i + ',' + item.j, item.kind);

    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            const center = blockCenter(i, j);
            const kind = blockKinds.get(i + ',' + j) || 'district';
            const platformMat = kind === 'park' ? 'grass' : kind === 'mall' || kind === 'square' ? 'plaza' : 'sidewalk';
            addBox(platformMat, center.x, 0.1, center.z, BLOCK_SIZE, 0.5, BLOCK_SIZE, { roof: true, roofRepeat: 8, hRepeat: 8, vRepeat: 8 });
            addBox('concrete', center.x, 0.0, center.z, BLOCK_SIZE + 1.6, 0.36, BLOCK_SIZE + 1.6);
        }
    }

    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            const kind = blockKinds.get(i + ',' + j);
            if (kind) continue;
            const center = blockCenter(i, j);
            const quadrant = 78;
            for (let q = 0; q < 4; q++) {
                const dx = q % 2 === 0 ? -1 : 1;
                const dz = q < 2 ? -1 : 1;
                const w = rand(42, 64);
                const d = rand(42, 64);
                const h = Math.random() < 0.22 ? rand(34, 58) : rand(11, 30);
                addBuilding(
                    center.x + dx * (quadrant / 2 + rand(-4, 4)),
                    center.z + dz * (quadrant / 2 + rand(-4, 4)),
                    w, d, h,
                    Math.floor(Math.random() * wallDefs.length)
                );
            }
            for (let n = 0; n < 5; n++) {
                const edge = BLOCK_SIZE / 2 - 5;
                const along = rand(-edge, edge);
                const side = Math.floor(Math.random() * 4);
                if (side === 0) addPalm(center.x + along, center.z - edge);
                else if (side === 1) addPalm(center.x + along, center.z + edge);
                else if (side === 2) addPalm(center.x - edge, center.z + along);
                else addPalm(center.x + edge, center.z + along);
            }
        }
    }

    const addSignAt = (text, x, y, z, rotY, w, h, opts) => {
        const sign = makeSign(text, w, h, opts);
        sign.position.set(x, y, z);
        sign.rotation.y = rotY;
        group.add(sign);
        return sign;
    };

    const addParkedRow = (x0, z0, count, step, angle) => {
        for (let i = 0; i < count; i++) {
            const px = x0 + Math.cos(angle) * step * i;
            const pz = z0 + Math.sin(angle) * step * i;
            parked.push({ x: px, z: pz, a: angle });
            addCollider(px, pz, 2.6, 5, 2);
        }
    };

    for (const item of LANDMARKS) {
        const center = blockCenter(item.i, item.j);
        const x = center.x;
        const z = center.z;
        landmarks.push({ name: item.name, kind: item.kind, x, z });

        if (item.kind === 'mall') {
            addBuilding(x, z - 10, 112, 66, 17, 2);
            addSignAt(item.name, x, 12.6, z + 23.6, 0, 52, 11);
            addBox('concrete', x, 12.4, z + 28, 46, 1.1, 16);
            for (const dx of [-20, 20]) {
                for (const dz of [21, 35]) {
                    const col = cylinderGeo(0.5, 0.5, 12.4, 8);
                    col.translate(x + dx, 6.7, z + dz);
                    addGeo('concrete', col);
                }
            }
            const basin = cylinderGeo(9, 10, 1.2, 20);
            basin.translate(x, 1.1, z + 52);
            addGeo('concrete', basin);
            addParkedRow(x - 46, z + 44, 9, 11, 0);
            addParkedRow(x + 30, z + 44, 5, 11, 0);
            for (let n = 0; n < 8; n++) addPalm(x - 52 + n * 15, z + 62);
        }

        if (item.kind === 'park') {
            const wheel = new THREE.Group();
            wheel.position.set(x, 0, z - 6);
            const rim = new THREE.Mesh(new THREE.TorusGeometry(20, 0.7, 8, 44), new THREE.MeshLambertMaterial({ color: 0xd94b3f }));
            rim.position.y = 24;
            rim.rotation.y = Math.PI / 2;
            wheel.add(rim);
            const spokes = new THREE.Group();
            const spokeMat = new THREE.MeshLambertMaterial({ color: 0xe8e2d4 });
            for (let s = 0; s < 14; s++) {
                const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 19.6), spokeMat);
                spoke.position.set(0, 0, 9.8);
                const holder = new THREE.Group();
                holder.rotation.x = (s / 14) * Math.PI * 2;
                holder.add(spoke);
                spokes.add(holder);
            }
            spokes.position.y = 24;
            wheel.add(spokes);
            const cabinMat = [0x3b6ea5, 0xe0a52c, 0x4b9b6a, 0xc45a8a];
            const cabins = [];
            for (let s = 0; s < 14; s++) {
                const ang = (s / 14) * Math.PI * 2;
                const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 2.6), new THREE.MeshLambertMaterial({ color: cabinMat[s % cabinMat.length] }));
                cabin.position.set(0, 24 + Math.cos(ang) * 20, Math.sin(ang) * 20);
                wheel.add(cabin);
                cabins.push(cabin);
            }
            for (const dz of [-10, 10]) {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), new THREE.MeshLambertMaterial({ color: 0x9aa2a8 }));
                leg.position.set(dz * 0.35, 12, dz);
                leg.rotation.z = dz > 0 ? -0.32 : 0.32;
                wheel.add(leg);
            }
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3, 12), new THREE.MeshLambertMaterial({ color: 0xb8bcc0 }));
            hub.rotation.z = Math.PI / 2;
            hub.position.y = 24;
            wheel.add(hub);
            group.add(wheel);
            addCollider(x, z - 6, 22, 22, 44);
            animators.push((t) => {
                spokes.rotation.x = t * 0.16;
                for (let s = 0; s < 14; s++) {
                    const ang = (s / 14) * Math.PI * 2 + t * 0.16;
                    cabins[s].position.set(0, 24 + Math.cos(ang) * 20, Math.sin(ang) * 20);
                }
            });
            addSignAt('دريم لاند', x, 8, z + 40, 0, 34, 8, { bg: '#3a1f4d', bg2: '#6a2f7a' });
            for (let n = 0; n < 5; n++) addBox('concrete', x - 55 + n * 27, 0.6, z + 52, 8, 3.4, 6);
            for (let n = 0; n < 22; n++) addPalm(x + rand(-66, 66), z + rand(-66, 66));
            for (let n = 0; n < 12; n++) addTree(x + rand(-70, 70), z + rand(-70, 70));
        }

        if (item.kind === 'campus') {
            addBuilding(x - 34, z - 30, 58, 44, 17, 4);
            addBuilding(x + 38, z - 30, 48, 44, 14, 1);
            addBuilding(x, z + 30, 96, 34, 12, 4);
            addSignAt(item.name, x, 13.4, z + 47.4, 0, 50, 10, { bg: '#0f2b1f', bg2: '#1d4a34', border: '#cfe3c4' });
            addBox('concrete', x, 0.6, z - 64, 9, 30, 9);
            const clockFace = canvasTexture(128, 128, (ctx, S) => {
                ctx.fillStyle = '#f4efe2';
                ctx.beginPath();
                ctx.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#2b2b2b';
                ctx.lineWidth = 6;
                ctx.stroke();
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(S / 2, S / 2);
                ctx.lineTo(S / 2, S / 2 - 32);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(S / 2, S / 2);
                ctx.lineTo(S / 2 + 24, S / 2 + 8);
                ctx.stroke();
            });
            const face = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: clockFace }));
            face.position.set(x, 26, z - 59.4);
            group.add(face);
            addBox('roof', x, 30.6, z - 64, 10.5, 0.4, 10.5, { roof: true });
            addBox('concrete', x - 30, 0.6, z + 56, 4, 7, 4);
            addBox('concrete', x + 30, 0.6, z + 56, 4, 7, 4);
            addBox('concrete', x, 7.2, z + 56, 64, 1.2, 1.6);
            for (let n = 0; n < 8; n++) addPalm(x - 56 + n * 16, z + 62);
        }

        if (item.kind === 'square') {
            const round = new THREE.Mesh(new THREE.CircleGeometry(36, 32), new THREE.MeshLambertMaterial({ map: textures.plaza }));
            round.rotation.x = -Math.PI / 2;
            round.position.set(x, 0.62, z);
            group.add(round);
            addBox('concrete', x, 0.6, z, 7, 2, 7);
            const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.2, 22, 4), new THREE.MeshLambertMaterial({ color: 0xd9d3c4 }));
            obelisk.position.set(x, 12.6, z);
            obelisk.rotation.y = Math.PI / 4;
            group.add(obelisk);
            addCollider(x, z, 6, 6, 24);
            addSignAt(item.name, x, 4.2, z + 24, 0, 30, 7, { bg: '#1d2a38', bg2: '#2f4a5f' });
            for (let n = 0; n < 10; n++) {
                const ang = (n / 10) * Math.PI * 2;
                addPalm(x + Math.cos(ang) * 30, z + Math.sin(ang) * 30);
            }
            for (let n = 0; n < 4; n++) {
                const ang = (n / 4) * Math.PI * 2 + 0.6;
                const pole = cylinderGeo(0.18, 0.18, 12, 6);
                pole.translate(x + Math.cos(ang) * 12, 6.6, z + Math.sin(ang) * 12);
                addGeo('concrete', pole);
            }
        }

        if (item.kind === 'hospital') {
            addBuilding(x, z - 14, 96, 58, 21, 4);
            addSignAt(item.name, x, 17.4, z + 15.4, 0, 46, 10, { bg: '#0d2b3a', bg2: '#12455c' });
            const cross = canvas2d(128, 128);
            const cx = cross.getContext('2d');
            cx.fillStyle = '#f6f2ea';
            cx.fillRect(0, 0, 128, 128);
            cx.fillStyle = '#c8322f';
            cx.fillRect(52, 20, 24, 88);
            cx.fillRect(20, 52, 88, 24);
            const crossTex = new THREE.CanvasTexture(cross);
            crossTex.colorSpace = THREE.SRGBColorSpace;
            const crossMesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: crossTex }));
            crossMesh.position.set(x + 52, 18, z + 15.4);
            group.add(crossMesh);
            addBuilding(x - 50, z + 44, 44, 34, 10, 4);
            for (let n = 0; n < 6; n++) addPalm(x - 40 + n * 17, z + 62);
        }

        if (item.kind === 'factory') {
            addBuilding(x - 20, z - 34, 100, 48, 12, 2, { noShop: true });
            addBuilding(x + 46, z + 26, 52, 56, 11, 3, { noShop: true });
            addSignAt(item.name, x, 12.4, z - 9.4, 0, 52, 10, { bg: '#3a2c18', bg2: '#5c4526' });
            for (let n = 0; n < 2; n++) {
                const chimney = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 42, 10), new THREE.MeshLambertMaterial({ color: 0xb8a89a }));
                chimney.position.set(x - 46 + n * 22, 21.5, z - 62);
                group.add(chimney);
                addCollider(x - 46 + n * 22, z - 62, 6, 6, 42);
            }
            for (let n = 0; n < 3; n++) {
                const silo = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 18, 12), new THREE.MeshLambertMaterial({ color: 0xcfc7b6 }));
                silo.position.set(x + 34 + n * 12, 9.5, z - 50);
                group.add(silo);
                addCollider(x + 34 + n * 12, z - 50, 10, 10, 18);
            }
            for (let n = 0; n < 8; n++) addBox('concrete', x - 60 + n * 15, 0.6, z + 56, 12, 2.8, 6);
        }

        if (item.kind === 'district') {
            for (let n = 0; n < 6; n++) {
                const row = n < 3 ? -1 : 1;
                const col = n % 3;
                const vx = x - 52 + col * 52;
                const vz = z + row * 40;
                addBuilding(vx, vz, 26, 22, rand(7, 12), 0);
                addBox('concrete', vx, 0.6, vz + 16, 30, 1.5, 0.5);
                addBox('concrete', vx - 15, 0.6, vz, 0.5, 1.5, 32);
                addBox('concrete', vx + 15, 0.6, vz, 0.5, 1.5, 32);
                addPalm(vx + 12, vz + 14, 0.9);
                addTree(vx - 12, vz + 14, 0.8);
            }
            addSignAt(item.name, x, 5.2, z + 68, 0, 34, 7.5, { bg: '#1f2b1c', bg2: '#37472f' });
        }
    }

    // ---------------- الطرق ----------------

    const dashGeo = new THREE.BoxGeometry(0.42, 0.06, 5);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xefe7d5 });
    const dashPositions = [];
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (let t = -HALF; t < HALF; t += 11) {
            const nearest = -HALF + Math.round((t + HALF) / PITCH) * PITCH;
            if (Math.abs(t - nearest) < ROAD_HALF + 8) continue;
            dashPositions.push([line, t, 0]);
            dashPositions.push([t, line, 1]);
        }
    }
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    dashPositions.forEach((item, index) => {
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, item[2] ? Math.PI / 2 : 0, 0));
        matrix.compose(new THREE.Vector3(item[0], 0.04, item[1]), rotation, one);
        dashes.setMatrixAt(index, matrix);
    });
    dashes.instanceMatrix.needsUpdate = true;
    group.add(dashes);

    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xd6cfc0 });
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (const side of [-1, 1]) {
            const offset = side * (ROAD_HALF - 1.2);
            const hLine = new THREE.Mesh(new THREE.BoxGeometry(CITY, 0.05, 0.34), edgeMat);
            hLine.position.set(0, 0.045, line + offset);
            group.add(hLine);
            const vLine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, CITY), edgeMat);
            vLine.position.set(line + offset, 0.045, 0);
            group.add(vLine);
        }
    }

    const zebraPositions = [];
    for (let i = 0; i <= BLOCKS; i++) {
        for (let j = 0; j <= BLOCKS; j++) {
            const xi = -HALF + i * PITCH;
            const zj = -HALF + j * PITCH;
            for (const side of [-1, 1]) {
                for (let s = 0; s < 12; s++) {
                    const across = -ROAD_HALF + 1.6 + s * 2.6;
                    zebraPositions.push([xi + across, zj + side * (ROAD_HALF + 3.2), 0]);
                    zebraPositions.push([xi + side * (ROAD_HALF + 3.2), zj + across, 1]);
                }
            }
        }
    }
    const zebraGeo = new THREE.BoxGeometry(0.95, 0.04, 4.2);
    const zebra = new THREE.InstancedMesh(zebraGeo, new THREE.MeshBasicMaterial({ color: 0xe9e2d2 }), zebraPositions.length);
    zebraPositions.forEach((item, index) => {
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, item[2] ? Math.PI / 2 : 0, 0));
        matrix.compose(new THREE.Vector3(item[0], 0.045, item[1]), rotation, one);
        zebra.setMatrixAt(index, matrix);
    });
    zebra.instanceMatrix.needsUpdate = true;
    group.add(zebra);

    // ---------------- مطبات ----------------

    const bumpTex = canvasTexture(128, 64, (ctx, S, H) => {
        ctx.fillStyle = '#2b2b2b';
        ctx.fillRect(0, 0, S, H);
        ctx.fillStyle = '#e0b13a';
        for (let i = -H; i < S; i += 32) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(i, H);
            ctx.lineTo(i + 16, H);
            ctx.lineTo(i + 16 + H, 0);
            ctx.lineTo(i + H, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    });
    const bumpMat = new THREE.MeshLambertMaterial({ map: bumpTex });
    const bumps = [];
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (let j = 0; j < BLOCKS; j++) {
            if ((i + j) % 3 !== 0) continue;
            const t = -HALF + j * PITCH + PITCH / 2;
            const horizontal = (i + j) % 2 === 0;
            const geo = new THREE.BoxGeometry(horizontal ? 1.8 : ROAD_HALF * 2, 0.16, horizontal ? ROAD_HALF * 2 : 1.8);
            geo.translate(horizontal ? line : t, 0.09, horizontal ? t : line);
            addGeo('bump', geo);
            bumps.push(horizontal ? { x: line, z: t, axis: 0 } : { x: t, z: line, axis: 1 });
        }
    }
    materials.set('bump', bumpMat);

    // ---------------- أعمدة النور ----------------

    const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 8, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x6d6a63 });
    const lampGeo = new THREE.BoxGeometry(1.8, 0.3, 0.6);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2cc });
    const poleSpots = [];
    for (let i = 0; i <= BLOCKS; i++) {
        const line = -HALF + i * PITCH;
        for (let t = -HALF + 24; t < HALF - 24; t += 40) {
            const nearest = -HALF + Math.round((t + HALF) / PITCH) * PITCH;
            if (Math.abs(t - nearest) < ROAD_HALF + 6) continue;
            poleSpots.push([line + (ROAD_HALF + 2.6), t, 0]);
            poleSpots.push([line - (ROAD_HALF + 2.6), t, 0]);
            poleSpots.push([t, line + (ROAD_HALF + 2.6), 1]);
            poleSpots.push([t, line - (ROAD_HALF + 2.6), 1]);
        }
    }
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleSpots.length);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, poleSpots.length);
    poleSpots.forEach((spot, index) => {
        matrix.compose(new THREE.Vector3(spot[0], 4, spot[1]), quat.identity(), one);
        poles.setMatrixAt(index, matrix);
        const lampRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot[2] ? Math.PI / 2 : 0, 0));
        const lampOffset = spot[2] ? new THREE.Vector3(0, 0, spot[0] > 0 ? -0.9 : 0.9) : new THREE.Vector3(spot[0] > 0 ? -0.9 : 0.9, 0, 0);
        matrix.compose(new THREE.Vector3(spot[0], 7.9, spot[1]).add(lampOffset), lampRotation, one);
        lamps.setMatrixAt(index, matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    group.add(poles, lamps);

    // ---------------- النخل والشجر ----------------

    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.44, 7.5, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a6f4d });
    const frondGeos = [];
    for (let f = 0; f < 7; f++) {
        const frond = new THREE.BoxGeometry(0.5, 0.16, 3.6);
        frond.translate(0, 0, 1.8);
        frond.rotateX(-0.42);
        frond.rotateY((f / 7) * Math.PI * 2);
        frondGeos.push(frond);
    }
    const crownGeo = mergeGeoms(frondGeos);
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x3f6b34 });
    const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, palms.length));
    const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, Math.max(1, palms.length));
    palms.forEach((spot, index) => {
        const scale = spot[2];
        const s = new THREE.Vector3(scale, scale, scale);
        matrix.compose(new THREE.Vector3(spot[0], 3.75 * scale, spot[1]), quat.identity(), s);
        palmTrunks.setMatrixAt(index, matrix);
        matrix.compose(new THREE.Vector3(spot[0], 7.4 * scale, spot[1]), quat.identity(), s);
        palmCrowns.setMatrixAt(index, matrix);
    });
    palmTrunks.instanceMatrix.needsUpdate = true;
    palmCrowns.instanceMatrix.needsUpdate = true;
    group.add(palmTrunks, palmCrowns);

    const treeTrunkGeo = new THREE.CylinderGeometry(0.3, 0.4, 3.4, 6);
    const leafGeo = new THREE.IcosahedronGeometry(2.7, 0);
    const treeTrunks = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, Math.max(1, trees.length));
    const treeLeaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ color: 0x4d7040 }), Math.max(1, trees.length));
    trees.forEach((spot, index) => {
        const scale = spot[2];
        const s = new THREE.Vector3(scale, scale, scale);
        matrix.compose(new THREE.Vector3(spot[0], 1.7 * scale, spot[1]), quat.identity(), s);
        treeTrunks.setMatrixAt(index, matrix);
        matrix.compose(new THREE.Vector3(spot[0], 4.6 * scale, spot[1]), quat.identity(), s);
        treeLeaves.setMatrixAt(index, matrix);
    });
    treeTrunks.instanceMatrix.needsUpdate = true;
    treeLeaves.instanceMatrix.needsUpdate = true;
    group.add(treeTrunks, treeLeaves);

    // ---------------- لوحات إعلانات ----------------

    const billboards = [
        { text: 'أكتوبر سيتي', bg: '#12324a', bg2: '#1d5c7a' },
        { text: 'بيت الوطن', bg: '#3a2418', bg2: '#6b4326' },
        { text: 'مول العرب', bg: '#2a1440', bg2: '#4a2470' },
    ];
    let billboardIndex = 0;
    for (let i = 0; i < BLOCKS; i++) {
        for (let j = 0; j < BLOCKS; j++) {
            if ((i + j) % 3 !== 0) continue;
            const center = blockCenter(i, j);
            const side = (i + j) % 4;
            const bx = center.x + (side === 0 ? -70 : side === 1 ? 70 : 0);
            const bz = center.z + (side === 2 ? -70 : side === 3 ? 70 : 0);
            const info = billboards[billboardIndex % billboards.length];
            billboardIndex++;
            const sign = makeSign(info.text, 22, 6.5, { bg: info.bg, bg2: info.bg2 });
            sign.position.set(bx, 11, bz);
            sign.rotation.y = side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI;
            group.add(sign);
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5), new THREE.MeshLambertMaterial({ color: 0x55524c }));
            leg.position.set(bx, 4.5, bz);
            group.add(leg);
            addCollider(bx, bz, 2, 2, 9);
        }
    }

    // ---------------- دمج الميشات ----------------

    for (const [key, list] of batches) {
        const material = materials.get(key) || new THREE.MeshLambertMaterial({ color: 0xcccccc });
        const merged = new THREE.Mesh(mergeGeoms(list), material);
        merged.castShadow = false;
        merged.receiveShadow = true;
        group.add(merged);
    }

    for (const spot of landmarks) {
        const label = makeLabel(spot.name);
        label.position.set(spot.x, spot.kind === 'park' ? 46 : 38, spot.z); label.scale.set(16, 4, 1);
        group.add(label);
    }

    return { buildings: boxes, landmarks, group, collide, addCollider, parked, animators, bumps, palmCount: palms.length };
        }
