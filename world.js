import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import { DATA } from './citydata.js';

// ---------------------------------------------------------------------------
// مدينة 6 أكتوبر: الشوارع والمباني والأماكن مبنية من بيانات OpenStreetMap
// (c) OpenStreetMap contributors - ODbL
// ---------------------------------------------------------------------------

export const ROADS = [];
export const BUILDINGS = [];
export const PLACES = [];
export const NAMES = DATA.names;
export const CLASSES = DATA.cls;

const EXT = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };

function ptsFrom(row, start) {
    const pts = [[row[start] / 10, row[start + 1] / 10]];
    for (let i = start + 2; i < row.length; i += 2) {
        const prev = pts[pts.length - 1];
        pts.push([prev[0] + row[i] / 10, prev[1] + row[i + 1] / 10]);
    }
    return pts;
}

function grow(pts) {
    for (const p of pts) {
        if (p[0] < EXT.minX) EXT.minX = p[0];
        if (p[0] > EXT.maxX) EXT.maxX = p[0];
        if (p[1] < EXT.minZ) EXT.minZ = p[1];
        if (p[1] > EXT.maxZ) EXT.maxZ = p[1];
    }
}

for (let i = 0; i < DATA.roads.length; i++) {
    const row = DATA.roads[i];
    const pts = ptsFrom(row, 5);
    if (pts.length < 2) continue;
    const cum = [0];
    for (let k = 1; k < pts.length; k++) {
        cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    }
    const cls = CLASSES[row[1]] || 'unclassified';
    ROADS.push({
        i: i,
        name: NAMES[row[0]] || '',
        cls: cls,
        lanes: row[2],
        oneway: !!row[3],
        width: row[4] / 10,
        pts: pts,
        cum: cum,
        len: cum[cum.length - 1],
    });
}

for (let i = 0; i < DATA.bld.length; i++) {
    const row = DATA.bld[i];
    const pts = ptsFrom(row, 3);
    if (pts.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minZ) minZ = p[1];
        if (p[1] > maxZ) maxZ = p[1];
    }
    BUILDINGS.push({
        h: row[0] / 10,
        kind: DATA.kinds[row[1]] || 'yes',
        tint: row[2],
        pts: pts,
        minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ,
        cx: (minX + maxX) / 2,
        cz: (minZ + maxZ) / 2,
    });
}

for (const row of DATA.places) {
    const p = [row[2] / 10, row[3] / 10];
    PLACES.push({ name: NAMES[row[0]] || '', kind: DATA.pkinds[row[1]] || 'other', x: p[0], z: p[1] });
}

// ---------------- ضغط المدينة ----------------

const RAW = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
for (const road of ROADS) {
    for (const p of road.pts) {
        if (p[0] < RAW.minX) RAW.minX = p[0];
        if (p[0] > RAW.maxX) RAW.maxX = p[0];
        if (p[1] < RAW.minZ) RAW.minZ = p[1];
        if (p[1] > RAW.maxZ) RAW.maxZ = p[1];
    }
}
const RAW_CX = (RAW.minX + RAW.maxX) / 2;
const RAW_CZ = (RAW.minZ + RAW.maxZ) / 2;
const CORE = 1500;
const K_CORE = 0.66;
const K_OUT = 0.34;

const tf = (p) => {
    const dx = p[0] - RAW_CX;
    const dz = p[1] - RAW_CZ;
    const r = Math.hypot(dx, dz);
    if (r < 0.5) return;
    const scaled = r <= CORE ? r * K_CORE : CORE * K_CORE + (r - CORE) * K_OUT;
    const s = scaled / r;
    p[0] = RAW_CX + dx * s;
    p[1] = RAW_CZ + dz * s;
};

for (const road of ROADS) {
    for (const p of road.pts) tf(p);
    road.cum = [0];
    for (let k = 1; k < road.pts.length; k++) {
        road.cum.push(road.cum[k - 1] + Math.hypot(road.pts[k][0] - road.pts[k - 1][0], road.pts[k][1] - road.pts[k - 1][1]));
    }
    road.len = road.cum[road.cum.length - 1];
}

for (const b of BUILDINGS) {
    for (const p of b.pts) tf(p);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of b.pts) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minZ) minZ = p[1];
        if (p[1] > maxZ) maxZ = p[1];
    }
    b.minX = minX; b.maxX = maxX; b.minZ = minZ; b.maxZ = maxZ;
    b.cx = (minX + maxX) / 2;
    b.cz = (minZ + maxZ) / 2;
}

for (const place of PLACES) {
    const p = [place.x, place.z];
    tf(p);
    place.x = p[0];
    place.z = p[1];
}

for (const road of ROADS) {
    for (const p of road.pts) {
        if (p[0] < EXT.minX) EXT.minX = p[0];
        if (p[0] > EXT.maxX) EXT.maxX = p[0];
        if (p[1] < EXT.minZ) EXT.minZ = p[1];
        if (p[1] > EXT.maxZ) EXT.maxZ = p[1];
    }
}
for (const b of BUILDINGS) {
    if (b.minX < EXT.minX) EXT.minX = b.minX;
    if (b.maxX > EXT.maxX) EXT.maxX = b.maxX;
    if (b.minZ < EXT.minZ) EXT.minZ = b.minZ;
    if (b.maxZ > EXT.maxZ) EXT.maxZ = b.maxZ;
}

export const EXTENT = EXT;
export const HALF = Math.max(EXT.maxX - EXT.minX, EXT.maxZ - EXT.minZ) / 2;
export const CITY = HALF * 2;
export const CENTER = { x: (EXT.minX + EXT.maxX) / 2, z: (EXT.minZ + EXT.maxZ) / 2 };
export const ROAD_HALF = 7;
export const AREA_KM2 = ((EXT.maxX - EXT.minX) / 1000) * ((EXT.maxZ - EXT.minZ) / 1000);

// ---------------- عُقد الشوارع (لتقاطعات المرور) ----------------

const nodes = new Map();
const nodeKey = (x, z) => Math.round(x) + ',' + Math.round(z);

ROADS.forEach((road, index) => {
    const first = road.pts[0];
    const last = road.pts[road.pts.length - 1];
    for (const [p, end] of [[first, 0], [last, 1]]) {
        const key = nodeKey(p[0], p[1]);
        let list = nodes.get(key);
        if (!list) {
            list = [];
            nodes.set(key, list);
        }
        list.push({ i: index, end: end });
    }
});

const nodeWide = new Map();
for (const road of ROADS) {
    const key = nodeKey(road.pts[0][0], road.pts[0][1]);
    const key2 = nodeKey(road.pts[road.pts.length - 1][0], road.pts[road.pts.length - 1][1]);
    nodeWide.set(key, Math.max(nodeWide.get(key) || 0, road.width));
    nodeWide.set(key2, Math.max(nodeWide.get(key2) || 0, road.width));
}

export function nextRoad(index, atEnd) {
    const road = ROADS[index];
    const p = atEnd ? road.pts[road.pts.length - 1] : road.pts[0];
    const list = nodes.get(nodeKey(p[0], p[1]));
    if (!list || list.length < 2) return null;
    const options = [];
    for (const item of list) {
        if (item.i === index) continue;
        const other = ROADS[item.i];
        if (!other || other.len < 8) continue;
        options.push({ i: item.i, atStart: item.end === 0 });
    }
    if (!options.length) return null;
    return options[Math.floor(Math.random() * options.length)];
}

export function roadPoint(road, s) {
    const cum = road.cum;
    if (s <= 0) s = 0;
    if (s >= road.len) s = road.len;
    let lo = 0, hi = cum.length - 1;
    while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= s) lo = mid;
        else hi = mid;
    }
    const a = road.pts[lo];
    const b = road.pts[hi];
    const span = cum[hi] - cum[lo] || 1;
    const t = (s - cum[lo]) / span;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const angle = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return { x: x, z: z, a: angle };
}

// ---------------- أرضية المدينة ----------------

function urbanGroundTexture() {
    return canvasTexture(512, 512, (ctx, S) => {
        ctx.fillStyle = '#b9a684';
        ctx.fillRect(0, 0, S, S);
        for (let i = 0; i < 900; i++) {
            const r = 4 + Math.random() * 26;
            const g = ctx.createRadialGradient(Math.random() * S, Math.random() * S, 1, Math.random() * S, Math.random() * S, r);
            g.addColorStop(0, Math.random() < 0.5 ? 'rgba(160,142,110,0.18)' : 'rgba(206,192,166,0.16)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, S, S);
        }
        noise(ctx, S, '#b9a684', 9000, 0.12);
        // عشب جاف خفيف
        for (let i = 0; i < 700; i++) {
            ctx.fillStyle = Math.random() < 0.5 ? 'rgba(120,124,78,0.20)' : 'rgba(96,110,72,0.16)';
            ctx.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 5, 1 + Math.random() * 3);
        }
    });
}

// ---------------- أسفلت بعلامات حارات ----------------

function roadSurfaceTexture(lanes, oneway) {
    return canvasTexture(128, 256, (ctx, S, H) => {
        ctx.fillStyle = '#63636b';
        ctx.fillRect(0, 0, S, H);
        noise(ctx, S, '#63636b', 5200, 0.16);
        for (let i = 0; i < 14; i++) {
            const x = Math.random() * S;
            const y = Math.random() * H;
            const r = 6 + Math.random() * 26;
            const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
            grad.addColorStop(0, Math.random() < 0.6 ? 'rgba(18,18,22,0.30)' : 'rgba(130,128,120,0.14)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, S, H);
        }
        // خطوط الحدود
        ctx.fillStyle = 'rgba(232,228,214,0.82)';
        ctx.fillRect(4, 0, 3, H);
        ctx.fillRect(S - 7, 0, 3, H);
        // خطوط الحارات
        const dash = (x, w, color) => {
            ctx.fillStyle = color;
            for (let y = 0; y < H; y += 64) ctx.fillRect(x, y, w, 38);
        };
        const total = Math.max(1, lanes);
        if (oneway) {
            for (let i = 1; i < total; i++) {
                dash(Math.round((S * i) / total) - 1, 3, 'rgba(236,232,220,0.7)');
            }
        } else {
            // خطين أصفر في النص
            ctx.fillStyle = 'rgba(226,190,84,0.85)';
            ctx.fillRect(S / 2 - 5, 0, 3, H);
            ctx.fillRect(S / 2 + 2, 0, 3, H);
            const perSide = Math.max(1, Math.round(total / 2));
            for (let i = 1; i < perSide; i++) {
                const off = (S / 2) * (i / perSide);
                dash(Math.round(S / 2 - off) - 1, 3, 'rgba(236,232,220,0.62)');
                dash(Math.round(S / 2 + off) - 1, 3, 'rgba(236,232,220,0.62)');
            }
        }
    });
}

function plainAsphaltTexture() {
    return canvasTexture(256, 256, (ctx, S) => {
        ctx.fillStyle = '#5f5f67';
        ctx.fillRect(0, 0, S, S);
        noise(ctx, S, '#5f5f67', 4200, 0.15);
        for (let i = 0; i < 16; i++) {
            const x = Math.random() * S;
            const y = Math.random() * S;
            const r = 6 + Math.random() * 24;
            const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
            grad.addColorStop(0, Math.random() < 0.6 ? 'rgba(24,24,28,0.26)' : 'rgba(140,138,130,0.12)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    });
}

// ---------------- واجهة المباني ----------------

function buildingTexture() {
    return canvasTexture(512, 512, (ctx, S) => {
        ctx.fillStyle = '#d9d1c4';
        ctx.fillRect(0, 0, S, S);
        noise(ctx, S, '#d9d1c4', 5000, 0.08);
        const floors = 4;
        const cols = 4;
        const fh = S / floors;
        const cw = S / cols;
        for (let f = 0; f < floors; f++) {
            // بلاطة الدور
            ctx.fillStyle = 'rgba(150,140,124,0.35)';
            ctx.fillRect(0, f * fh, S, 3);
            for (let c = 0; c < cols; c++) {
                const x = c * cw + cw * 0.22;
                const y = f * fh + fh * 0.22;
                const w = cw * 0.56;
                const h = fh * 0.46;
                // إطار
                ctx.fillStyle = 'rgba(120,112,100,0.55)';
                ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
                // زجاج
                const g = ctx.createLinearGradient(x, y, x + w, y + h);
                g.addColorStop(0, '#3b4a56');
                g.addColorStop(0.45, '#6f8ea4');
                g.addColorStop(1, '#2c3742');
                ctx.fillStyle = g;
                ctx.fillRect(x, y, w, h);
                // انعكاس
                ctx.fillStyle = 'rgba(255,255,255,0.14)';
                ctx.beginPath();
                ctx.moveTo(x, y + h);
                ctx.lineTo(x + w * 0.5, y);
                ctx.lineTo(x + w * 0.72, y);
                ctx.lineTo(x + w * 0.2, y + h);
                ctx.closePath();
                ctx.fill();
                // بلكونة
                ctx.fillStyle = 'rgba(158,148,132,0.75)';
                ctx.fillRect(x - 6, y + h + 3, w + 12, 5);
            }
        }
        // ركن عادي (بيستخدم لأسطح المباني)
        ctx.fillStyle = '#8f8a80';
        ctx.fillRect(0, 0, 22, 22);
    });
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
    // بلاط انترلوك رمادي فاتح زي أرصفة أكتوبر، قطع صغيرة متساوية تقريباً
    return canvasTexture(256, 256, (ctx, S) => {
        ctx.fillStyle = '#b3ada1';
        ctx.fillRect(0, 0, S, S);
        noise(ctx, S, '#b3ada1', 5200, 0.10);
        const cols = 8;
        const rows = 20;
        const cw = S / cols;
        const ch = S / rows;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const shade = Math.random();
                ctx.fillStyle = shade < 0.34
                    ? 'rgba(196,190,180,0.22)'
                    : shade < 0.68
                        ? 'rgba(150,144,134,0.16)'
                        : 'rgba(176,170,160,0.10)';
                ctx.fillRect(x * cw + 0.6, y * ch + 0.6, cw - 1.2, ch - 1.2);
            }
        }
        // بقع غبار وأوساخ خفيفة
        for (let i = 0; i < 90; i++) {
            const r = 6 + Math.random() * 26;
            const gx = Math.random() * S;
            const gy = Math.random() * S;
            const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
            grad.addColorStop(0, Math.random() < 0.5 ? 'rgba(122,112,96,0.16)' : 'rgba(206,200,188,0.12)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
        }
        // فواصل رقيقة
        ctx.strokeStyle = 'rgba(120,114,104,0.16)';
        ctx.lineWidth = 0.7;
        for (let x = 0; x <= cols; x++) {
            ctx.beginPath();
            ctx.moveTo(x * cw, 0);
            ctx.lineTo(x * cw, S);
            ctx.stroke();
        }
        for (let y = 0; y <= rows; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * ch);
            ctx.lineTo(S, y * ch);
            ctx.stroke();
        }
        // شريط أوساخ عند حافة الرصيف
        ctx.fillStyle = 'rgba(96,88,74,0.14)';
        ctx.fillRect(0, 0, 3, S);
        ctx.fillRect(S - 3, 0, 3, S);
    });
}

function zebraTexture() {
    return canvasTexture(128, 128, (ctx, S) => {
        ctx.clearRect(0, 0, S, S);
        const bars = 7;
        const slot = S / bars;
        ctx.fillStyle = 'rgba(238,236,228,0.9)';
        for (let i = 0; i < bars; i++) {
            ctx.fillRect(i * slot + slot * 0.22, 0, slot * 0.5, S);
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


// ---------------- بناء المشهد ----------------

function makeAcc() {
    return { pos: [], nor: [], uv: [], col: [], idx: [] };
}

function accGeometry(acc, withColor) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
    if (withColor) geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
    geo.setIndex(acc.idx);
    geo.computeBoundingSphere();
    return geo;
}

function roadNormals(pts) {
    const n = pts.length;
    const out = [];
    for (let i = 0; i < n; i++) {
        let dx = 0, dz = 0;
        if (i > 0) {
            dx += pts[i][0] - pts[i - 1][0];
            dz += pts[i][1] - pts[i - 1][1];
        }
        if (i < n - 1) {
            dx += pts[i + 1][0] - pts[i][0];
            dz += pts[i + 1][1] - pts[i][1];
        }
        const len = Math.hypot(dx, dz) || 1;
        out.push([-dz / len, dx / len]);
    }
    return out;
}

function extendRoad(road, extra) {
    const pts = road.pts;
    const n = pts.length;
    const out = [];
    const d0x = pts[0][0] - pts[1][0];
    const d0z = pts[0][1] - pts[1][1];
    const l0 = Math.hypot(d0x, d0z) || 1;
    out.push([pts[0][0] + (d0x / l0) * extra, pts[0][1] + (d0z / l0) * extra]);
    for (let i = 0; i < n; i++) out.push(pts[i]);
    const d1x = pts[n - 1][0] - pts[n - 2][0];
    const d1z = pts[n - 1][1] - pts[n - 2][1];
    const l1 = Math.hypot(d1x, d1z) || 1;
    out.push([pts[n - 1][0] + (d1x / l1) * extra, pts[n - 1][1] + (d1z / l1) * extra]);
    const cum = [0];
    for (let i = 1; i < out.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    }
    return { pts: out, cum: cum };
}

function pushRibbon(acc, pts, cum, offset, halfWidth, y, vScale) {
    const normals = roadNormals(pts);
    const n = pts.length;
    const base = acc.pos.length / 3;
    for (let i = 0; i < n; i++) {
        const nx = normals[i][0] * offset;
        const nz = normals[i][1] * offset;
        const lx = pts[i][0] + normals[i][0] * halfWidth + nx;
        const lz = pts[i][1] + normals[i][1] * halfWidth + nz;
        const rx = pts[i][0] - normals[i][0] * halfWidth + nx;
        const rz = pts[i][1] - normals[i][1] * halfWidth + nz;
        acc.pos.push(lx, y, lz, rx, y, rz);
        acc.nor.push(0, 1, 0, 0, 1, 0);
        const v = cum[i] / vScale;
        acc.uv.push(0, v, 1, v);
    }
    for (let i = 0; i < n - 1; i++) {
        const a = base + i * 2;
        acc.idx.push(a, a + 3, a + 1, a, a + 2, a + 3);
    }
}

const TINTS = [
    [1.0, 0.97, 0.92],
    [0.93, 0.88, 0.8],
    [0.86, 0.82, 0.78],
    [0.9, 0.85, 0.72],
    [0.8, 0.8, 0.83],
    [0.95, 0.9, 0.86],
];

function pushPrism(acc, poly, height, tint, uvU, uvV) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        area += a[0] * b[1] - b[0] * a[1];
    }
    const pts = area < 0 ? poly.slice().reverse() : poly;
    const color = TINTS[tint % TINTS.length];
    for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const dx = p1[0] - p0[0];
        const dz = p1[1] - p0[1];
        const w = Math.hypot(dx, dz);
        if (w < 0.4) continue;
        const nx = dz / w;
        const nz = -dx / w;
        const base = acc.pos.length / 3;
        // A=p0b, D=p0t, C=p1t, B=p1b  (winding gives outward normals)
        acc.pos.push(p0[0], 0, p0[1], p0[0], height, p0[1], p1[0], height, p1[1], p1[0], 0, p1[1]);
        acc.nor.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
        const u0 = 0.05;
        const u1 = 0.05 + w / 12.8;
        const v1 = 0.05 + height / 12.8;
        acc.uv.push(u0, 0.05, u0, v1, u1, v1, u1, 0.05);
        for (let k = 0; k < 4; k++) acc.col.push(color[0], color[1], color[2]);
        acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // السطح
    let cx = 0, cz = 0;
    for (const p of pts) {
        cx += p[0];
        cz += p[1];
    }
    cx /= pts.length;
    cz /= pts.length;
    const roofBase = acc.pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const base = acc.pos.length / 3;
        acc.pos.push(cx, height, cz, p0[0], height, p0[1], p1[0], height, p1[1]);
        acc.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        // الركن الفاضي في التكستشر بيستخدم للأسطح
        acc.uv.push(0.02, 0.02, 0.02, 0.02, 0.02, 0.02);
        const shade = 0.72 + (tint % 3) * 0.06;
        for (let k = 0; k < 3; k++) acc.col.push(color[0] * shade, color[1] * shade, color[2] * shade);
        acc.idx.push(base, base + 2, base + 1);
    }
}

// ---------------- لافتات أسماء الشوارع ----------------

function signAtlas(names) {
    const cellW = 256, cellH = 64, cols = 8, rows = Math.max(1, Math.ceil(names.length / cols));
    const height = Math.min(2048, rows * cellH);
    const canvas = canvas2d(cellW * cols, height);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const uv = new Map();
    names.forEach((name, index) => {
        const cx = (index % cols) * cellW;
        const cy = Math.floor(index / cols) * cellH;
        ctx.fillStyle = '#12503a';
        ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        ctx.strokeStyle = '#e8e4d6';
        ctx.lineWidth = 3;
        ctx.strokeRect(cx + 6, cy + 6, cellW - 12, cellH - 12);
        ctx.fillStyle = '#f6f3e8';
        ctx.font = '700 34px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        ctx.fillText(name, cx + cellW / 2, cy + cellH / 2 + 1, cellW - 26);
        uv.set(name, {
            u0: cx / canvas.width,
            u1: (cx + cellW) / canvas.width,
            v0: 1 - (cy + cellH) / canvas.height,
            v1: 1 - cy / canvas.height,
        });
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { texture: texture, uv: uv };
}


// ---------------- تفاصيل المباني: بلكونات وتكييفات ومحلات ----------------

function shopSignAtlas(names) {
    const cellW = 256, cellH = 64, cols = 8;
    const rows = Math.max(1, Math.ceil(names.length / cols));
    const canvas = canvas2d(cellW * cols, cellH * rows);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const palettes = [
        ['#1d3f66', '#ffffff'], ['#8f2b2b', '#fff3d8'], ['#14513c', '#f4f1e6'],
        ['#5a2d64', '#ffe9f4'], ['#b8842a', '#1b1408'], ['#232830', '#ffd75e'],
        ['#0f5b78', '#eaf6ff'], ['#7a3b18', '#ffefd6'],
    ];
    const uv = new Map();
    names.forEach((name, index) => {
        const cx = (index % cols) * cellW;
        const cy = Math.floor(index / cols) * cellH;
        const pal = palettes[index % palettes.length];
        ctx.fillStyle = pal[0];
        ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(cx + 2, cy + cellH - 8, cellW - 4, 6);
        ctx.fillStyle = pal[1];
        ctx.font = '700 36px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        ctx.fillText(name, cx + cellW / 2, cy + cellH / 2, cellW - 26);
        uv.set(name, {
            u0: (cx + 3) / canvas.width,
            u1: (cx + cellW - 3) / canvas.width,
            v0: 1 - (cy + cellH - 3) / canvas.height,
            v1: 1 - (cy + 3) / canvas.height,
        });
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { texture: texture, uv: uv };
}

function pushSignQuad(acc, cx, cz, nx, nz, y, w, h, rect) {
    const tx = -nz;
    const tz = nx;
    const hw = w / 2;
    const hh = h / 2;
    const base = acc.pos.length / 3;
    acc.pos.push(
        cx - tx * hw, y - hh, cz - tz * hw,
        cx - tx * hw, y + hh, cz - tz * hw,
        cx + tx * hw, y + hh, cz + tz * hw,
        cx + tx * hw, y - hh, cz + tz * hw
    );
    for (let i = 0; i < 4; i++) acc.nor.push(nx, 0, nz);
    acc.uv.push(rect.u0, rect.v0, rect.u0, rect.v1, rect.u1, rect.v1, rect.u1, rect.v0);
    acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function buildingDetails(group) {
    const SHOP_NAMES = [
        'سوبر ماركت', 'كافيه', 'صيدلية', 'مخبز', 'مطعم', 'جيم', 'كوافير', 'بقالة',
        'موبايلات', 'عصائر', 'حلواني', 'فرن', 'مكتبة', 'ملابس', 'أحذية', 'مفروشات',
        'أدوات منزلية', 'فطائر', 'مشويات', 'بيتزا', 'شاورما', 'كشري', 'عطارة', 'لحوم',
        'دواجن', 'ألبان', 'مياه', 'غاز', 'سباكة', 'كهرباء',
    ];
    const atlas = shopSignAtlas(SHOP_NAMES);
    const signAcc = makeAcc();
    const balconySpots = [];
    const acSpots = [];
    const awningSpots = [];
    const wallSpots = [];
    const hedgeSpots = [];
    const plotTreeSpots = [];
    const WALL_BUDGET = 1300;
    const TREE_BUDGET = 450;

    let floorsTotal = 0;
    for (const b of BUILDINGS) {
        if (b.h < 7) continue;
        floorsTotal += Math.max(0, Math.floor((b.h - 3.6) / 3.1));
    }
    const BALCONY_BUDGET = 1700;
    const AC_BUDGET = 1300;
    const pBalcony = Math.min(0.55, BALCONY_BUDGET / Math.max(1, floorsTotal));
    const pAc = Math.min(0.5, AC_BUDGET / Math.max(1, floorsTotal));

    for (const b of BUILDINGS) {
        const n = b.pts.length;
        if (n < 3) continue;
        const edges = [];
        for (let i = 0; i < n; i++) {
            const p0 = b.pts[i];
            const p1 = b.pts[(i + 1) % n];
            const dx = p1[0] - p0[0];
            const dz = p1[1] - p0[1];
            const len = Math.hypot(dx, dz);
            if (len < 5.2) continue;
            let nx = dz / len;
            let nz = -dx / len;
            const mx = (p0[0] + p1[0]) / 2 - b.cx;
            const mz = (p0[1] + p1[1]) / 2 - b.cz;
            if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
            edges.push({ p0: p0, dx: dx, dz: dz, len: len, nx: nx, nz: nz });
        }
        if (!edges.length) continue;
        edges.sort((a, c) => c.len - a.len);

        // سور وهيدج وشجرة في حوش المبنى عشان الشارع ميخلصش على أرض فاضية
        if (WALL_BUDGET > wallSpots.length && edges[0].len >= 8) {
            const edge = edges[0];
            const cx = edge.p0[0] + edge.dx * 0.5;
            const cz = edge.p0[1] + edge.dz * 0.5;
            const len = edge.len * 0.9;
            const a = Math.atan2(edge.dx, edge.dz);
            wallSpots.push({ x: cx + edge.nx * 2.9, z: cz + edge.nz * 2.9, a: a, w: len });
            hedgeSpots.push({ x: cx + edge.nx * 2.2, z: cz + edge.nz * 2.2, a: a, w: len * 0.96 });
            if (plotTreeSpots.length < TREE_BUDGET && Math.random() < 0.45) {
                const t = 0.2 + Math.random() * 0.6;
                plotTreeSpots.push({
                    x: edge.p0[0] + edge.dx * t + edge.nx * 1.2,
                    z: edge.p0[1] + edge.dz * t + edge.nz * 1.2,
                    s: 0.75 + Math.random() * 0.45,
                });
            }
        }

        // محل في الدور الأرضي بلافتة ومظلة
        if (b.h >= 5.2 && Math.random() < 0.72) {
            const edge = edges[0];
            const cx = edge.p0[0] + edge.dx * 0.5;
            const cz = edge.p0[1] + edge.dz * 0.5;
            const width = Math.min(3.6, edge.len * 0.62);
            const name = SHOP_NAMES[Math.floor(Math.random() * SHOP_NAMES.length)];
            const rect = atlas.uv.get(name);
            if (rect) {
                pushSignQuad(signAcc, cx + edge.nx * 0.1, cz + edge.nz * 0.1, edge.nx, edge.nz, 2.5, width, 1.05, rect);
                awningSpots.push({
                    x: cx + edge.nx * 0.62, z: cz + edge.nz * 0.62, y: 3.16,
                    a: Math.atan2(edge.nx, edge.nz), w: Math.min(4.4, edge.len * 0.72),
                });
            }
        }

        if (b.h < 7) continue;
        const floors = Math.floor((b.h - 3.6) / 3.1);
        for (let f = 0; f < floors; f++) {
            const y = 3.95 + f * 3.1;
            if (Math.random() < pBalcony) {
                const edge = edges[Math.floor(Math.random() * Math.min(2, edges.length))];
                const t = 0.24 + Math.random() * 0.52;
                balconySpots.push({
                    x: edge.p0[0] + edge.dx * t + edge.nx * 0.05,
                    z: edge.p0[1] + edge.dz * t + edge.nz * 0.05,
                    y: y,
                    a: Math.atan2(edge.nx, edge.nz),
                });
            }
            if (Math.random() < pAc) {
                const edge = edges[Math.floor(Math.random() * edges.length)];
                const t = 0.12 + Math.random() * 0.76;
                acSpots.push({
                    x: edge.p0[0] + edge.dx * t + edge.nx * 0.22,
                    z: edge.p0[1] + edge.dz * t + edge.nz * 0.22,
                    y: y + 1.6,
                    a: Math.atan2(edge.nx, edge.nz),
                });
            }
        }
    }

    const holder = new THREE.Group();

    const placeInstances = (geometry, material, spots, offsetY) => {
        if (!spots.length) return null;
        const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const one = new THREE.Vector3(1, 1, 1);
        for (let i = 0; i < spots.length; i++) {
            const spot = spots[i];
            q.setFromEuler(new THREE.Euler(0, spot.a, 0));
            m.compose(new THREE.Vector3(spot.x, spot.y + (offsetY || 0), spot.z), q, one);
            mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        holder.add(mesh);
        return mesh;
    };

    const slab = new THREE.BoxGeometry(2.8, 0.16, 1.05);
    slab.translate(0, 0, 0.52);
    const rail = new THREE.BoxGeometry(2.8, 0.82, 0.08);
    rail.translate(0, 0.49, 1.02);
    const balconyGeo = mergeGeoms([slab, rail]);
    placeInstances(balconyGeo, new THREE.MeshLambertMaterial({ color: 0xe6e0d4 }), balconySpots);

    const acGeo = new THREE.BoxGeometry(0.82, 0.58, 0.44);
    acGeo.translate(0, 0, 0.22);
    placeInstances(acGeo, new THREE.MeshLambertMaterial({ color: 0xdedbd2 }), acSpots);

    const awningTop = new THREE.BoxGeometry(1, 0.1, 1.2);
    awningTop.translate(0, 0, 0.6);
    const awningSkirt = new THREE.BoxGeometry(1, 0.34, 0.09);
    awningSkirt.translate(0, -0.2, 1.16);
    const awningGeo = mergeGeoms([awningTop, awningSkirt]);
    if (awningSpots.length) {
        const mesh = new THREE.InstancedMesh(awningGeo, new THREE.MeshLambertMaterial({ color: 0x9c3b32 }), awningSpots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        for (let i = 0; i < awningSpots.length; i++) {
            const spot = awningSpots[i];
            q.setFromEuler(new THREE.Euler(0, spot.a, 0));
            m.compose(new THREE.Vector3(spot.x, spot.y, spot.z), q, new THREE.Vector3(spot.w, 1, 1));
            mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.frustumCulled = false;
        holder.add(mesh);
    }

    const wallGeo = new THREE.BoxGeometry(1, 0.92, 0.34);
    wallGeo.translate(0, 0.46, 0);
    if (wallSpots.length) {
        const walls = new THREE.InstancedMesh(wallGeo, new THREE.MeshLambertMaterial({ color: 0xcdc1ab }), wallSpots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        for (let i = 0; i < wallSpots.length; i++) {
            const spot = wallSpots[i];
            q.setFromEuler(new THREE.Euler(0, spot.a + Math.PI / 2, 0));
            m.compose(new THREE.Vector3(spot.x, 0, spot.z), q, new THREE.Vector3(Math.max(2, spot.w), 1, 1));
            walls.setMatrixAt(i, m);
        }
        walls.instanceMatrix.needsUpdate = true;
        walls.frustumCulled = false;
        walls.receiveShadow = true;
        holder.add(walls);
    }

    const hedgeGeo = new THREE.BoxGeometry(1, 0.78, 0.55);
    hedgeGeo.translate(0, 0.39, 0);
    if (hedgeSpots.length) {
        const hedges = new THREE.InstancedMesh(hedgeGeo, new THREE.MeshLambertMaterial({ color: 0x44662f }), hedgeSpots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        for (let i = 0; i < hedgeSpots.length; i++) {
            const spot = hedgeSpots[i];
            q.setFromEuler(new THREE.Euler(0, spot.a + Math.PI / 2, 0));
            m.compose(new THREE.Vector3(spot.x, 0, spot.z), q, new THREE.Vector3(Math.max(2, spot.w), 1, 1));
            hedges.setMatrixAt(i, m);
        }
        hedges.instanceMatrix.needsUpdate = true;
        hedges.frustumCulled = false;
        holder.add(hedges);
    }

    if (plotTreeSpots.length) {
        const leafGeo = new THREE.IcosahedronGeometry(2.1, 0);
        const trunkGeo2 = new THREE.CylinderGeometry(0.2, 0.28, 3, 6);
        const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ color: 0x4f7440 }), plotTreeSpots.length);
        const trunks2 = new THREE.InstancedMesh(trunkGeo2, new THREE.MeshLambertMaterial({ color: 0x7d6446 }), plotTreeSpots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        for (let i = 0; i < plotTreeSpots.length; i++) {
            const spot = plotTreeSpots[i];
            const sc = new THREE.Vector3(spot.s, spot.s, spot.s);
            m.compose(new THREE.Vector3(spot.x, 1.5 * spot.s, spot.z), q, sc);
            trunks2.setMatrixAt(i, m);
            m.compose(new THREE.Vector3(spot.x, 3.9 * spot.s, spot.z), q, sc);
            leaves.setMatrixAt(i, m);
        }
        leaves.instanceMatrix.needsUpdate = true;
        trunks2.instanceMatrix.needsUpdate = true;
        leaves.frustumCulled = false;
        trunks2.frustumCulled = false;
        holder.add(leaves, trunks2);
    }

    if (signAcc.pos.length) {
        const signs = new THREE.Mesh(
            accGeometry(signAcc),
            new THREE.MeshBasicMaterial({ map: atlas.texture, transparent: true, side: THREE.DoubleSide })
        );
        signs.frustumCulled = false;
        holder.add(signs);
    }

    holder.userData.balconies = balconySpots.length;
    holder.userData.acs = acSpots.length;
    holder.userData.shops = awningSpots.length;
    holder.userData.walls = wallSpots.length;
    holder.userData.hedges = hedgeSpots.length;
    holder.userData.gardenTrees = plotTreeSpots.length;
    group.add(holder);
    return holder;
}

export function buildCity(scene, textures) {
    const group = new THREE.Group();
    scene.add(group);

    // ---------------- التصادم ----------------

    const CELL = 64;
    const boxGrid = new Map();
    const polyGrid = new Map();
    const cellKey = (cx, cz) => cx + ',' + cz;
    const pushCell = (grid, cx, cz, item) => {
        const key = cellKey(cx, cz);
        let arr = grid.get(key);
        if (!arr) {
            arr = [];
            grid.set(key, arr);
        }
        arr.push(item);
    };
    const addCollider = (x, z, w, d) => {
        const box = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
        for (let cx = Math.floor(box.minX / CELL); cx <= Math.floor(box.maxX / CELL); cx++) {
            for (let cz = Math.floor(box.minZ / CELL); cz <= Math.floor(box.maxZ / CELL); cz++) {
                pushCell(boxGrid, cx, cz, box);
            }
        }
    };

    for (const b of BUILDINGS) {
        b.minX -= 0.2;
        b.maxX += 0.2;
        b.minZ -= 0.2;
        b.maxZ += 0.2;
        for (let cx = Math.floor(b.minX / CELL); cx <= Math.floor(b.maxX / CELL); cx++) {
            for (let cz = Math.floor(b.minZ / CELL); cz <= Math.floor(b.maxZ / CELL); cz++) {
                pushCell(polyGrid, cx, cz, b);
            }
        }
    }

    const pointInPoly = (pts, x, z) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
            if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
        }
        return inside;
    };

    const distToPoly = (pts, x, z) => {
        let best = Infinity;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const ax = pts[j][0], az = pts[j][1], bx = pts[i][0], bz = pts[i][1];
            const dx = bx - ax, dz = bz - az;
            const l2 = dx * dx + dz * dz || 1;
            let t = ((x - ax) * dx + (z - az) * dz) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const px = ax + dx * t;
            const pz = az + dz * t;
            const d = Math.hypot(x - px, z - pz);
            if (d < best) best = d;
        }
        return best;
    };

    const collide = (x, z, r) => {
        const cx0 = Math.floor((x - r) / CELL);
        const cx1 = Math.floor((x + r) / CELL);
        const cz0 = Math.floor((z - r) / CELL);
        const cz1 = Math.floor((z + r) / CELL);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cz = cz0; cz <= cz1; cz++) {
                const key = cellKey(cx, cz);
                const polys = polyGrid.get(key);
                if (polys) {
                    for (let i = 0; i < polys.length; i++) {
                        const b = polys[i];
                        if (x + r < b.minX || x - r > b.maxX || z + r < b.minZ || z - r > b.maxZ) continue;
                        if (pointInPoly(b.pts, x, z)) return true;
                        if (distToPoly(b.pts, x, z) < r) return true;
                    }
                }
                const boxes = boxGrid.get(key);
                if (boxes) {
                    for (let i = 0; i < boxes.length; i++) {
                        const b = boxes[i];
                        if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
                    }
                }
            }
        }
        return false;
    };

    // ---------------- الأرض ----------------

    const gSpanX = (EXTENT.maxX - EXTENT.minX) * 1.14;
    const gSpanZ = (EXTENT.maxZ - EXTENT.minZ) * 1.14;
    const gW = 3072;
    const gScale = gW / gSpanX;
    const gH = Math.max(8, Math.round(gSpanZ * gScale));
    const groundCanvas = canvas2d(gW, gH);
    const gctx = groundCanvas.getContext('2d');
    const gx = (x) => (x - EXTENT.minX + (gSpanX - (EXTENT.maxX - EXTENT.minX)) / 2) * gScale;
    const gz = (z) => (z - EXTENT.minZ + (gSpanZ - (EXTENT.maxZ - EXTENT.minZ)) / 2) * gScale;
    gctx.fillStyle = '#a2967f';
    gctx.fillRect(0, 0, gW, gH);
    // مساحات رملية وأرض فضاء بلونين عشان الأرض متبقاش لون واحد مسطح
    for (let i = 0; i < 420; i++) {
        const w = 60 + Math.random() * 320;
        const h = 60 + Math.random() * 320;
        const x = Math.random() * gW;
        const y = Math.random() * gH;
        gctx.fillStyle = Math.random() < 0.5 ? 'rgba(178,166,140,0.10)' : 'rgba(150,138,112,0.10)';
        gctx.beginPath();
        gctx.ellipse(x, y, w / 2, h / 2, Math.random() * Math.PI, 0, Math.PI * 2);
        gctx.fill();
    }
    for (let i = 0; i < 2600; i++) {
        const r = 6 + Math.random() * 70;
        const x = Math.random() * gW;
        const y = Math.random() * gH;
        const grad = gctx.createRadialGradient(x, y, 1, x, y, r);
        const dark = Math.random() < 0.5;
        grad.addColorStop(0, dark ? 'rgba(150,132,102,0.16)' : 'rgba(214,200,172,0.14)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        gctx.fillStyle = grad;
        gctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // قطع أراضي حول المباني
    gctx.fillStyle = 'rgba(140,124,98,0.42)';
    for (const b of BUILDINGS) {
        const pad = 16;
        gctx.fillRect(gx(b.minX - pad), gz(b.minZ - pad), Math.max(2, (b.maxX - b.minX + pad * 2) * gScale), Math.max(2, (b.maxZ - b.minZ + pad * 2) * gScale));
    }
    // شريط تنمية على طول الشوارع
    gctx.lineCap = 'round';
    gctx.lineJoin = 'round';
    // بقع أسفلت عند التقاطعات في الأرضية نفسها
    gctx.fillStyle = '#5b5b62';
    for (const [key, list] of nodes) {
        if (list.length < 2) continue;
        const parts = key.split(',');
        const cx = parseInt(parts[0], 10);
        const cz = parseInt(parts[1], 10);
        let radius = 0;
        for (const item of list) radius = Math.max(radius, ROADS[item.i].width);
        radius = radius * 1.5 + 6;
        gctx.beginPath();
        gctx.arc(gx(cx), gz(cz), Math.max(2, radius * gScale), 0, Math.PI * 2);
        gctx.fill();
    }
    // أسفلت مطلي على الأرضية: بيسد أي فراغ بين أسطح الشوارع
    for (const pass of [{ color: 'rgba(140,126,102,0.30)', mul: 9 }, { color: 'rgba(150,136,110,0.55)', mul: 3.4 }, { color: '#5b5b62', mul: 1.06 }]) {
        gctx.strokeStyle = pass.color;
        for (const road of ROADS) {
            if (road.len < 8) continue;
            gctx.lineWidth = Math.max(1.6, road.width * gScale * pass.mul);
            gctx.beginPath();
            for (let i = 0; i < road.pts.length; i++) {
                const p = road.pts[i];
                if (i === 0) gctx.moveTo(gx(p[0]), gz(p[1]));
                else gctx.lineTo(gx(p[0]), gz(p[1]));
            }
            gctx.stroke();
        }
    }
    const groundTex = new THREE.CanvasTexture(groundCanvas);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.anisotropy = 8;
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(gSpanX, gSpanZ),
        new THREE.MeshLambertMaterial({ map: groundTex })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(CENTER.x, -0.06, CENTER.z);
    ground.receiveShadow = true;
    group.add(ground);

    // ---------------- الشوارع ----------------

    const roadAccs = new Map();
    const sidewalkAcc = makeAcc();
    const SIDEWALK = 2.4;
    for (const road of ROADS) {
        if (road.len < 4) continue;
        const key = road.lanes + '|' + (road.oneway ? 1 : 0);
        let acc = roadAccs.get(key);
        if (!acc) {
            acc = makeAcc();
            roadAccs.set(key, acc);
        }
        const half = road.width / 2;
        const k0 = nodeKey(road.pts[0][0], road.pts[0][1]);
        const k1 = nodeKey(road.pts[road.pts.length - 1][0], road.pts[road.pts.length - 1][1]);
        const wide = Math.max(nodeWide.get(k0) || road.width, nodeWide.get(k1) || road.width);
        const ext = extendRoad(road, Math.max(half, wide / 2 + 4));
        pushRibbon(acc, ext.pts, ext.cum, 0, half, 0.02, 12);
        const walkable = road.cls !== 'service' && road.cls !== 'track' && road.cls !== 'pedestrian' && road.cls !== 'motorway' && road.cls !== 'trunk';
        if (walkable && road.width < 30) {
            const wOff = half + SIDEWALK / 2 - 0.35;
            pushRibbon(sidewalkAcc, ext.pts, ext.cum, wOff, SIDEWALK / 2, 0.13, 6);
            pushRibbon(sidewalkAcc, ext.pts, ext.cum, -wOff, SIDEWALK / 2, 0.13, 6);
        }
    }

    const roadMeshes = [];
    for (const [key, acc] of roadAccs) {
        if (!acc.pos.length) continue;
        const parts = key.split('|');
        const tex = roadSurfaceTexture(parseInt(parts[0], 10) || 2, parts[1] === '1');
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 8;
        const mesh = new THREE.Mesh(accGeometry(acc), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
        mesh.receiveShadow = true;
        group.add(mesh);
        roadMeshes.push(mesh);
    }

    // ---------------- تقاطعات الشوارع ----------------

    const plainAsphalt = plainAsphaltTexture();
    plainAsphalt.wrapS = THREE.RepeatWrapping;
    plainAsphalt.wrapT = THREE.RepeatWrapping;
    plainAsphalt.repeat.set(3, 3);
    const hull = (pts) => {
        const list = pts.slice().sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
        if (list.length < 3) return list;
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lower = [];
        for (const p of list) {
            while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
            lower.push(p);
        }
        const upper = [];
        for (let i = list.length - 1; i >= 0; i--) {
            const p = list[i];
            while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
            upper.push(p);
        }
        lower.pop();
        upper.pop();
        return lower.concat(upper);
    };

    const discPos = [];
    const discUv = [];
    const discIdx = [];
    for (const [key, list] of nodes) {
        if (list.length < 2) continue;
        const parts = key.split(',');
        const cx = parseInt(parts[0], 10);
        const cz = parseInt(parts[1], 10);
        const mouth = [];
        for (const item of list) {
            const road = ROADS[item.i];
            const n = road.pts.length;
            const p = item.end === 0 ? road.pts[0] : road.pts[n - 1];
            const q = item.end === 0 ? road.pts[1] : road.pts[n - 2];
            let dx = q[0] - p[0];
            let dz = q[1] - p[1];
            const l = Math.hypot(dx, dz) || 1;
            dx /= l;
            dz /= l;
            const hw = road.width / 2 + 1.1;
            const d = hw + 3.2;
            mouth.push([cx + dx * d - dz * hw, cz + dz * d + dx * hw]);
            mouth.push([cx + dx * d + dz * hw, cz + dz * d - dx * hw]);
        }
        const poly = hull(mouth);
        if (poly.length < 3) continue;
        const base = discPos.length / 3;
        discPos.push(cx, 0.03, cz);
        discUv.push(0.5, 0.5);
        for (const p of poly) {
            discPos.push(p[0], 0.03, p[1]);
            discUv.push(0.5 + (p[0] - cx) / 40, 0.5 + (p[1] - cz) / 40);
        }
        for (let i = 1; i <= poly.length; i++) {
            discIdx.push(base, base + i, base + i + 1);
        }
    }
    const discGeo = new THREE.BufferGeometry();
    discGeo.setAttribute('position', new THREE.Float32BufferAttribute(discPos, 3));
    discGeo.setAttribute('uv', new THREE.Float32BufferAttribute(discUv, 2));
    discGeo.setIndex(discIdx);
    discGeo.computeVertexNormals();
    const discs = new THREE.Mesh(discGeo, new THREE.MeshLambertMaterial({ map: plainAsphalt, side: THREE.DoubleSide }));
    discs.receiveShadow = true;
    group.add(discs);

    // ---------------- ممرات المشاة وإشارات المرور ----------------

    const pushQuadXZ = (acc, cx, cz, ux, uz, width, depth, y, uRepeat, vRepeat) => {
        const ax = -uz;
        const az = ux;
        const hw = width / 2;
        const hd = depth / 2;
        const base = acc.pos.length / 3;
        acc.pos.push(
            cx - ax * hw - ux * hd, y, cz - az * hw - uz * hd,
            cx - ax * hw + ux * hd, y, cz - az * hw + uz * hd,
            cx + ax * hw + ux * hd, y, cz + az * hw + uz * hd,
            cx + ax * hw - ux * hd, y, cz + az * hw - uz * hd
        );
        for (let i = 0; i < 4; i++) acc.nor.push(0, 1, 0);
        const uR = uRepeat || 1;
        const vR = vRepeat || 1;
        acc.uv.push(0, 0, 0, vR, uR, vR, uR, 0);
        acc.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    };

    const crossAcc = makeAcc();
    const lightSpots = [];
    let crosswalks = 0;
    const usedNodes = new Set();
    for (const road of ROADS) {
        if (road.len < 34 || road.width < 6) continue;
        const last = road.pts.length - 1;
        const ends = [
            { p: road.pts[0], q: road.pts[1] },
            { p: road.pts[last], q: road.pts[last - 1] },
        ];
        for (const end of ends) {
            const key = Math.round(end.p[0]) + ',' + Math.round(end.p[1]);
            if (!nodes.has(key) || usedNodes.has(key)) continue;
            usedNodes.add(key);
            const dx = end.p[0] - end.q[0];
            const dz = end.p[1] - end.q[1];
            const len = Math.hypot(dx, dz) || 1;
            const ux = dx / len;
            const uz = dz / len;
            const dist = road.width / 2 + 3.6;
            const cx = end.p[0] + ux * dist;
            const cz = end.p[1] + uz * dist;
            if (!collide(cx, cz, 1.2)) {
                pushQuadXZ(crossAcc, cx, cz, ux, uz, road.width * 0.94, 3.1, 0.165, 1, 1);
                crosswalks++;
            }
            const junction = nodes.get(key) || [];
            if (lightSpots.length < 260 && junction.length >= 2 && road.width >= 6) {
                const ax = -uz;
                const az = ux;
                const off = road.width / 2 + 1.9;
                const lx = end.p[0] + ux * 1.4 + ax * off;
                const lz = end.p[1] + uz * 1.4 + az * off;
                if (!collide(lx, lz, 0.6)) {
                    lightSpots.push({ x: lx, z: lz, a: Math.atan2(-ux, -uz) });
                }
            }
            if (crosswalks > 1400 && lightSpots.length >= 260) break;
        }
        if (crosswalks > 1400 && lightSpots.length >= 260) break;
    }

    if (crossAcc.pos.length) {
        const crossMesh = new THREE.Mesh(
            accGeometry(crossAcc),
            new THREE.MeshLambertMaterial({ map: zebraTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
        );
        crossMesh.receiveShadow = false;
        group.add(crossMesh);
    }

    if (lightSpots.length) {
        const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.9, 6);
        poleGeo.translate(0, 1.95, 0);
        const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x3b4046 }), lightSpots.length);
        const boxGeo = new THREE.BoxGeometry(0.36, 0.98, 0.3);
        boxGeo.translate(0, 3.62, 0);
        const boxes = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial({ color: 0x1d2126 }), lightSpots.length);
        const lampGeo = new THREE.SphereGeometry(0.105, 8, 6);
        const redLights = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xd6362c }), lightSpots.length);
        const amberLights = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xe0a52c }), lightSpots.length);
        const greenLights = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x2fbf6a }), lightSpots.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const one = new THREE.Vector3(1, 1, 1);
        lightSpots.forEach((spot, index) => {
            q.setFromEuler(new THREE.Euler(0, spot.a, 0));
            m.compose(new THREE.Vector3(spot.x, 0, spot.z), q, one);
            poles.setMatrixAt(index, m);
            boxes.setMatrixAt(index, m);
            const front = new THREE.Vector3(0, 0, 0.19);
            const heights = [3.92, 3.62, 3.32];
            const targets = [redLights, amberLights, greenLights];
            for (let k = 0; k < 3; k++) {
                const local = new THREE.Vector3(0, heights[k], front.z).applyQuaternion(q);
                m.compose(new THREE.Vector3(spot.x + local.x, local.y, spot.z + local.z), q, one);
                targets[k].setMatrixAt(index, m);
            }
        });
        for (const mesh of [poles, boxes, redLights, amberLights, greenLights]) {
            mesh.instanceMatrix.needsUpdate = true;
            mesh.frustumCulled = false;
            group.add(mesh);
        }
    }

    const walkTex = textures.sidewalk;
    walkTex.wrapS = THREE.RepeatWrapping;
    walkTex.wrapT = THREE.RepeatWrapping;
    const sidewalks = new THREE.Mesh(
        accGeometry(sidewalkAcc),
        new THREE.MeshLambertMaterial({ map: walkTex, side: THREE.DoubleSide, color: 0xd6cfc2 })
    );
    sidewalks.receiveShadow = true;
    group.add(sidewalks);

    // ---------------- المباني (مربعات للتحميل التدريجي) ----------------

    const TILE = 700;
    const tiles = new Map();
    for (const b of BUILDINGS) {
        const key = Math.floor(b.cx / TILE) + ',' + Math.floor(b.cz / TILE);
        let tile = tiles.get(key);
        if (!tile) {
            tile = { acc: makeAcc(), cx: 0, cz: 0, n: 0 };
            tiles.set(key, tile);
        }
        pushPrism(tile.acc, b.pts, b.h, b.tint, true, true);
        tile.cx += b.cx;
        tile.cz += b.cz;
        tile.n++;
    }

    const facadeTex = buildingTexture();
    facadeTex.wrapS = THREE.RepeatWrapping;
    facadeTex.wrapT = THREE.RepeatWrapping;
    facadeTex.anisotropy = 4;
    const facadeHi = new THREE.MeshLambertMaterial({ map: facadeTex, vertexColors: true, side: THREE.DoubleSide });
    const facadeLo = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

    const tileList = [];
    for (const tile of tiles.values()) {
        if (!tile.acc.pos.length) continue;
        const geo = accGeometry(tile.acc, true);
        const hi = new THREE.Mesh(geo, facadeHi);
        const lo = new THREE.Mesh(geo, facadeLo);
        hi.castShadow = true;
        hi.receiveShadow = true;
        lo.receiveShadow = true;
        lo.visible = false;
        group.add(hi, lo);
        tileList.push({ cx: tile.cx / tile.n, cz: tile.cz / tile.n, hi: hi, lo: lo });
    }

    const details = buildingDetails(group);

    // ---------------- النخل والشجر وأعمدة النور ----------------

    const palms = [];
    const trees = [];
    const lamps = [];
    for (const road of ROADS) {
        if (road.len < 40) continue;
        const step = road.cls === 'primary' || road.cls === 'secondary' ? 34 : 52;
        const off = road.width / 2 + SIDEWALK + 1.4;
        for (let s = 12; s < road.len - 12; s += step) {
            const p = roadPoint(road, s);
            const nx = Math.cos(p.a);
            const nz = -Math.sin(p.a);
            const side = (Math.floor(s / step) % 2) ? 1 : -1;
            const x = p.x + nx * off * side;
            const z = p.z + nz * off * side;
            if (collide(x, z, 1.4)) continue;
            if (palms.length < 1550 && Math.random() < 0.46) palms.push([x, z, 0.85 + Math.random() * 0.4]);
            else if (trees.length < 1000 && Math.random() < 0.44) trees.push([x, z, 0.8 + Math.random() * 0.5]);
            if (road.cls !== 'service' && road.cls !== 'residential' && s % (step * 2) < step) lamps.push([x, z, p.a]);
        }
    }

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 7, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a6f4d });
    const frondGeos = [];
    for (let f = 0; f < 5; f++) {
        const frond = new THREE.BoxGeometry(0.55, 0.14, 3.2);
        frond.translate(0, 0, 1.6);
        frond.rotateX(-0.4);
        frond.rotateY((f / 5) * Math.PI * 2);
        frondGeos.push(frond);
    }
    const crownGeo = mergeGeoms(frondGeos);
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x3f6b34 });
    const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, palms.length));
    const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, Math.max(1, palms.length));
    const mtx = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    palms.forEach((spot, index) => {
        const sc = new THREE.Vector3(spot[2], spot[2], spot[2]);
        mtx.compose(new THREE.Vector3(spot[0], 3.5 * spot[2], spot[1]), quat.identity(), sc);
        palmTrunks.setMatrixAt(index, mtx);
        mtx.compose(new THREE.Vector3(spot[0], 6.9 * spot[2], spot[1]), quat.identity(), sc);
        palmCrowns.setMatrixAt(index, mtx);
    });
    palmTrunks.instanceMatrix.needsUpdate = true;
    palmCrowns.instanceMatrix.needsUpdate = true;
    palmTrunks.castShadow = true;
    group.add(palmTrunks, palmCrowns);

    const treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.34, 3.2, 6), trunkMat, Math.max(1, trees.length));
    const treeLeaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 0), new THREE.MeshLambertMaterial({ color: 0x4d7040 }), Math.max(1, trees.length));
    trees.forEach((spot, index) => {
        const sc = new THREE.Vector3(spot[2], spot[2], spot[2]);
        mtx.compose(new THREE.Vector3(spot[0], 1.6 * spot[2], spot[1]), quat.identity(), sc);
        treeTrunks.setMatrixAt(index, mtx);
        mtx.compose(new THREE.Vector3(spot[0], 4.3 * spot[2], spot[1]), quat.identity(), sc);
        treeLeaves.setMatrixAt(index, mtx);
    });
    treeTrunks.instanceMatrix.needsUpdate = true;
    treeLeaves.instanceMatrix.needsUpdate = true;
    treeLeaves.castShadow = true;
    group.add(treeTrunks, treeLeaves);

    const poleGeo = new THREE.CylinderGeometry(0.13, 0.18, 8, 5);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x6d6a63 });
    const lampGeo = new THREE.BoxGeometry(1.6, 0.26, 0.5);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2cc });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, Math.max(1, lamps.length));
    const lampHeads = new THREE.InstancedMesh(lampGeo, lampMat, Math.max(1, lamps.length));
    lamps.forEach((spot, index) => {
        mtx.compose(new THREE.Vector3(spot[0], 4, spot[1]), quat.identity(), one);
        poles.setMatrixAt(index, mtx);
        const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot[2], 0));
        mtx.compose(new THREE.Vector3(spot[0], 7.9, spot[1]), rot, one);
        lampHeads.setMatrixAt(index, mtx);
    });
    poles.instanceMatrix.needsUpdate = true;
    lampHeads.instanceMatrix.needsUpdate = true;
    group.add(poles, lampHeads);

    // ---------------- لافتات أسماء الشوارع ----------------

    const named = ROADS.filter((r) => r.name && r.name.length > 2 && r.len > 70)
        .sort((a, b) => b.len - a.len)
        .slice(0, 200);
    const atlas = signAtlas(named.map((r) => r.name));
    const signAcc = makeAcc();
    const signSpots = [];
    for (const road of named) {
        const cell = atlas.uv.get(road.name);
        if (!cell) continue;
        const step = Math.max(90, road.len / 6);
        for (let s = step * 0.5; s < road.len; s += step) {
            const p = roadPoint(road, s);
            const nx = Math.cos(p.a);
            const nz = -Math.sin(p.a);
            const side = Math.random() < 0.5 ? 1 : -1;
            const off = road.width / 2 + SIDEWALK + 0.8;
            const x = p.x + nx * off * side;
            const z = p.z + nz * off * side;
            if (collide(x, z, 1.2)) continue;
            signSpots.push([x, z, p.a]);
            const w = 3.4;
            const h = 0.85;
            const y = 3.4;
            // اتجاه اللافتة عمودي على الشارع
            const ax = Math.sin(p.a);
            const az = Math.cos(p.a);
            const base = signAcc.pos.length / 3;
            for (const flip of [1, -1]) {
                const b2 = signAcc.pos.length / 3;
                const sx = flip * ax * (w / 2);
                const sz = flip * az * (w / 2);
                signAcc.pos.push(
                    x - sx, y - h / 2, z - sz,
                    x + sx, y - h / 2, z + sz,
                    x + sx, y + h / 2, z + sz,
                    x - sx, y + h / 2, z - sz
                );
                const nxn = flip * az;
                const nzn = -flip * ax;
                for (let k = 0; k < 4; k++) signAcc.nor.push(nxn, 0, nzn);
                if (flip > 0) signAcc.uv.push(cell.u0, cell.v0, cell.u1, cell.v0, cell.u1, cell.v1, cell.u0, cell.v1);
                else signAcc.uv.push(cell.u1, cell.v0, cell.u0, cell.v0, cell.u0, cell.v1, cell.u1, cell.v1);
                signAcc.idx.push(b2, b2 + 1, b2 + 2, b2, b2 + 2, b2 + 3);
            }
            addCollider(x, z, 0.6, 0.6);
        }
    }
    const signs = new THREE.Mesh(
        accGeometry(signAcc),
        new THREE.MeshLambertMaterial({ map: atlas.texture, transparent: true, side: THREE.DoubleSide })
    );
    group.add(signs);

    // ---------------- لافتات الأماكن ----------------

    const landmarks = [];
    const majorKinds = { mall: 1, university: 1, park: 1, hospital: 1, square: 1, district: 1, factory: 1, school: 1, mosque: 1 };
    for (const place of PLACES) {
        if (!place.name) continue;
        const gap = Math.hypot(place.x - CENTER.x, place.z - CENTER.z);
        if (gap > 4200) continue;
        landmarks.push({
            name: place.name,
            x: place.x,
            z: place.z,
            kind: place.kind === 'university' ? 'campus' : place.kind,
        });
    }

    const billboards = landmarks
        .filter((p) => majorKinds[p.kind] || majorKinds[p.kind === 'campus' ? 'university' : p.kind])
        .sort((a, b) => Math.hypot(a.x - CENTER.x, a.z - CENTER.z) - Math.hypot(b.x - CENTER.x, b.z - CENTER.z))
        .slice(0, 14);
    const billboardGroup = new THREE.Group();
    for (const spot of billboards) {
        const sign = makeSign(spot.name, 20, 5.6, { bg: '#132a3d', bg2: '#1f4f6b' });
        sign.position.set(spot.x, 12, spot.z);
        sign.rotation.y = Math.random() * Math.PI * 2;
        billboardGroup.add(sign);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10, 0.5), new THREE.MeshLambertMaterial({ color: 0x55524c }));
        leg.position.set(spot.x, 5, spot.z);
        billboardGroup.add(leg);
        addCollider(spot.x, spot.z, 2, 2);
    }
    group.add(billboardGroup);

    // ---------------- ظلال المباني ----------------

    const SHX = -0.732;
    const SHZ = 0.659;
    const shPos = [];
    const shIdx = [];
    for (const b of BUILDINGS) {
        const t = b.h;
        const tx = SHX * t;
        const tz = SHZ * t;
        const pts = b.pts;
        for (let i = 0; i < pts.length; i++) {
            const p0 = pts[i];
            const p1 = pts[(i + 1) % pts.length];
            const base = shPos.length / 3;
            shPos.push(p0[0], 0, p0[1], p1[0], 0, p1[1], p1[0] + tx, 0, p1[1] + tz, p0[0] + tx, 0, p0[1] + tz);
            shIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
    }
    const shGeo = new THREE.BufferGeometry();
    shGeo.setAttribute('position', new THREE.Float32BufferAttribute(shPos, 3));
    shGeo.setIndex(shIdx);
    shGeo.computeVertexNormals();
    const shadows = new THREE.Mesh(
        shGeo,
        new THREE.MeshBasicMaterial({ color: 0x1a2430, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
    );
    shadows.position.y = 0.055;
    shadows.renderOrder = 2;
    group.add(shadows);

    // ---------------- نقطة البداية ----------------

    let spawn = { x: CENTER.x, z: CENTER.z, a: 0 };
    let bestScore = -1;
    for (const road of ROADS) {
        if (road.len < 140) continue;
        const street = road.cls === 'residential' || road.cls === 'tertiary' || road.cls === 'secondary' || road.cls === 'unclassified';
        if (!street || road.width > 18 || road.width < 5) continue;
        const p = roadPoint(road, road.len / 2);
        let near = 0;
        for (const b of BUILDINGS) {
            const d = Math.hypot(b.cx - p.x, b.cz - p.z);
            if (d < 260) near += 1 - d / 260;
        }
        const score = near - Math.hypot(p.x - CENTER.x, p.z - CENTER.z) / 4000;
        if (score > bestScore) {
            bestScore = score;
            spawn = p;
        }
    }
    if (collide(spawn.x, spawn.z, 2.6)) {
        let fixed = null;
        for (const road of ROADS) {
            if (road.len < 60) continue;
            for (let s = 4; s < road.len; s += 6) {
                const p = roadPoint(road, s);
                if (!collide(p.x, p.z, 2.6)) {
                    fixed = p;
                    break;
                }
            }
            if (fixed) break;
        }
        if (fixed) spawn = fixed;
    }

    // ---------------- التحميل التدريجي ----------------

    const view = { hi: 900, lo: 2600 };
    const updateTiles = (px, pz) => {
        for (const tile of tileList) {
            const gap = Math.hypot(tile.cx - px, tile.cz - pz);
            const near = gap < view.hi;
            tile.hi.visible = near;
            tile.lo.visible = !near && gap < view.lo;
        }
    };
    updateTiles(spawn.x, spawn.z);

    const setQuality = (level) => {
        if (details) details.visible = level === 'high';
        if (level === 'high') {
            view.hi = 1200;
            view.lo = 3400;
            signs.visible = true;
            palmCrowns.visible = true;
            treeLeaves.visible = true;
        } else if (level === 'mid') {
            view.hi = 700;
            view.lo = 2000;
            signs.visible = true;
            palmCrowns.visible = true;
            treeLeaves.visible = true;
        } else {
            view.hi = 380;
            view.lo = 1100;
            signs.visible = false;
            palmCrowns.visible = false;
            treeLeaves.visible = false;
        }
    };

    return {
        buildings: BUILDINGS,
        landmarks: landmarks.length > 3 ? landmarks : PLACES,
        group: group,
        collide: collide,
        addCollider: addCollider,
        parked: [],
        animators: [],
        bumps: [],
        trafficLights: lightSpots,
        spawn: spawn,
        updateTiles: updateTiles,
        setQuality: setQuality,
        stats: {
            roads: ROADS.length,
            roadKm: Math.round(ROADS.reduce((sum, r) => sum + r.len, 0) / 100) / 10,
            buildings: BUILDINGS.length,
            places: PLACES.length,
            palms: palms.length,
            trees: trees.length,
            signs: signSpots.length,
            tiles: tileList.length,
            crosswalks: crosswalks,
            trafficLights: lightSpots.length,
            balconies: details ? details.userData.balconies : 0,
            acs: details ? details.userData.acs : 0,
            shops: details ? details.userData.shops : 0,
            walls: details ? details.userData.walls : 0,
            hedges: details ? details.userData.hedges : 0,
            gardenTrees: details ? details.userData.gardenTrees : 0,
        },
    };
                                              }
