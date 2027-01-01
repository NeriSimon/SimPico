import rawMapData from '../data/generalPicoMap.json';
import rawOvertureData from '../data/overtureBuildings.json';
import { MAP_LANDMARKS } from '../data/generalPico';

export interface RoadSeg {
  t: 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential';
  s: 'asphalt' | 'dirt';
  n?: string;
  p: [number, number][];
}

export interface RoadLabel {
  n: string;
  x: number;
  y: number;
  a: number;
  t: string;
}

export interface MapJson {
  roads: RoadSeg[];
  roadLabels: RoadLabel[];
  rails: [number, number][][];
  runways: { t: string; p: [number, number][] }[];
  parks: [number, number][][];
  pitches: [number, number][][];
  water: [number, number][][];
  industrial: [number, number][][];
  barrioPolys?: { name: string; rings: [number, number][][] }[];
  buildings: [number, number, number, number, number, string][];
  pois: { n: string; k: string; x: number; y: number }[];
}

export const MAP_DATA = rawMapData as unknown as MapJson;
// [cx, cy, w, d, h, kind, angleDeg]
const OVERTURE_BUILDINGS = rawOvertureData as unknown as [number, number, number, number, number, string, number?][];

export type BuildingStyle =
  | 'gable_house' // casa techo a dos aguas colorido
  | 'flat_house'  // casa moderna/terraza crema con tanque de agua
  | 'apartment'   // edificio de departamentos 3-6 pisos
  | 'warehouse'   // galpón parabólico / nave industrial a dos aguas
  | 'hospital'    // blanco con cruz roja
  | 'school'      // edificio escolar celeste/crema
  | 'civic';      // edificio público/municipal

export interface CityBuilding {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  angle: number; // radianes de orientación real (ej. ±45° en el casco de Pico)
  style: BuildingStyle;
  warehouseVariant?: 'arched' | 'pitched';
  hasSilos?: boolean;
  hasYardPatio?: boolean;
  roofColor: string;
  wallColor: string;
  sideColor: string;
  hasPool?: boolean;
  hasTank?: boolean;
  seed: number;
}

export interface CityTree {
  x: number;
  y: number;
  r: number;
  kind: 'green' | 'jacaranda' | 'lapacho' | 'pine';
}

export interface BuiltCity {
  buildings: CityBuilding[];
  trees: CityTree[];
  chunkSize: number;
  buildingChunks: Map<string, CityBuilding[]>;
  treeChunks: Map<string, CityTree[]>;
  roadChunks: Map<string, RoadSeg[]>;
  labelChunks: Map<string, RoadLabel[]>;
}

const GABLE_ROOFS = [
  '#ea6b4b', // terracota vivo
  '#f08a5d', // coral
  '#d97b93', // rosa viejo
  '#6db4a3', // verde agua
  '#6e8fae', // azul pizarra cálido
  '#e2a556', // ocre dorado
  '#c95d4c', // teja bordó
  '#d4a373', // teja arena
];

const WAREHOUSE_PITCHED_ROOFS = [
  '#cfd9e2', // chapa zinc brillante
  '#7e9eb8', // azul acero industrial
  '#c96e57', // chapa roja galpón
  '#8fb0a5', // chapa verde industrial
];

const TERRACE_ROOFS = [
  '#efe5d1', // crema arena
  '#f2e8da', // piedra cálida
  '#e7dcc8', // beige terracota claro
  '#eae2d3', // marfil suave
];

const WALL_COLORS = [
  '#f7f2e8', '#f4ebd9', '#f6ede0', '#f0f3f0', '#f7ebe2', '#f3ede4',
];

const SIDE_COLORS = [
  '#d8cfc0', '#d1c4b2', '#d2c6b6', '#cdd4cc', '#d7c6b9', '#cfc6ba',
];

const ISO_Y = 0.68;

function hash2(x: number, y: number): number {
  let n = Math.imul(Math.round(x) * 37 + Math.round(y) * 91, 2654435761);
  n = (n ^ (n >>> 15)) >>> 0;
  return (n % 10000) / 10000;
}

function pointInPoly(px: number, py: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roadHalfClearance(r: RoadSeg): number {
  const roadW = r.t === 'trunk' ? 18 : r.t === 'primary' ? 15 : r.t === 'secondary' ? 12 : r.t === 'tertiary' ? 10 : 8.5;
  const sidewalk = r.s === 'asphalt' ? 3.5 : 1.0;
  return roadW * 0.5 + sidewalk;
}

function chunkKey(cx: number, cy: number): string {
  return `${cx}_${cy}`;
}

function pushToChunk<T>(map: Map<string, T[]>, x: number, y: number, chunkSize: number, item: T) {
  const k = chunkKey(Math.floor(x / chunkSize), Math.floor(y / chunkSize));
  const arr = map.get(k);
  if (arr) arr.push(item);
  else map.set(k, [item]);
}

let cachedCity: BuiltCity | null = null;

export function getBuiltCity(): BuiltCity {
  if (cachedCity) return cachedCity;

  const CHUNK = 440;
  const roadChunks = new Map<string, RoadSeg[]>();
  const labelChunks = new Map<string, RoadLabel[]>();

  for (const r of MAP_DATA.roads) {
    const added = new Set<string>();
    for (let i = 0; i < r.p.length - 1; i++) {
      const [x1, y1] = r.p[i];
      const [x2, y2] = r.p[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (CHUNK * 0.4)));
      for (let s = 0; s <= steps; s++) {
        const px = x1 + ((x2 - x1) * s) / steps;
        const py = y1 + ((y2 - y1) * s) / steps;
        const k = chunkKey(Math.floor(px / CHUNK), Math.floor(py / CHUNK));
        if (!added.has(k)) {
          added.add(k);
          const arr = roadChunks.get(k);
          if (arr) arr.push(r);
          else roadChunks.set(k, [r]);
        }
      }
    }
  }
  for (const lbl of MAP_DATA.roadLabels) pushToChunk(labelChunks, lbl.x, lbl.y, CHUNK, lbl);

  const nearbyRoads = (x: number, y: number): RoadSeg[] => {
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const seen = new Set<RoadSeg>();
    const out: RoadSeg[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = roadChunks.get(chunkKey(cx + dx, cy + dy));
        if (!arr) continue;
        for (const r of arr) {
          if (!seen.has(r)) { seen.add(r); out.push(r); }
        }
      }
    }
    return out;
  };

  const isClearOfRoads = (x: number, y: number, extraPad = 1.2): boolean => {
    const roads = nearbyRoads(x, y);
    for (const r of roads) {
      const minClear = roadHalfClearance(r) + extraPad;
      for (let i = 0; i < r.p.length - 1; i++) {
        const d = distToSegment(x, y, r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]);
        if (d < minClear) return false;
      }
    }
    return true;
  };

  const maxSafeHeight = (cx: number, cy: number, halfSpan: number, desiredH: number): number => {
    const northEdgeY = cy - halfSpan * 0.6;
    const roads = nearbyRoads(cx, northEdgeY);
    let minGap = 999;
    for (const r of roads) {
      const clr = roadHalfClearance(r);
      for (let i = 0; i < r.p.length - 1; i++) {
        const [x1, y1] = r.p[i];
        const [x2, y2] = r.p[i + 1];
        if (y1 > northEdgeY && y2 > northEdgeY) continue;
        const dist = distToSegment(cx, northEdgeY, x1, y1, x2, y2) - clr;
        if (dist < minGap) minGap = dist;
      }
    }
    if (minGap <= 0) return 0;
    const maxIsoH = (minGap * ISO_Y) / 0.65;
    return Math.min(desiredH, Math.max(5.5, maxIsoH));
  };

  const isInsideWaterOrPark = (x: number, y: number): boolean => {
    for (const poly of MAP_DATA.water) {
      if (pointInPoly(x, y, poly)) return true;
    }
    for (const poly of MAP_DATA.parks) {
      if (pointInPoly(x, y, poly)) return true;
    }
    for (const poly of MAP_DATA.pitches || []) {
      if (pointInPoly(x, y, poly)) return true;
    }
    return false;
  };

  const buildings: CityBuilding[] = [];
  const trees: CityTree[] = [];
  const publicSeen = new Set<string>();
  const publicHospitals = MAP_LANDMARKS.filter((l) => l.kind === 'hospital');
  const isNearPublicHospital = (x: number, y: number): boolean =>
    publicHospitals.some((h) => Math.hypot(h.x - x, h.y - y) < 75);

  const tryAddBuilding = (raw: {
    x: number;
    y: number;
    w: number;
    d: number;
    h: number;
    angle: number;
    style: BuildingStyle;
    seed: number;
    force?: boolean;
  }) => {
    const cosA = Math.cos(raw.angle);
    const sinA = Math.sin(raw.angle);
    const hw = raw.w * 0.44;
    const hd = raw.d * 0.44;

    if (!raw.force) {
      if (isInsideWaterOrPark(raw.x, raw.y)) return;
      if (!isClearOfRoads(raw.x, raw.y, 0.8)) return;
      // Validar las 4 esquinas REALES rotadas contra las calles cercanas
      const corners = [
        [hw, hd], [hw, -hd], [-hw, hd], [-hw, -hd],
      ];
      for (const [lu, lv] of corners) {
        const wx = raw.x + lu * cosA - lv * sinA;
        const wy = raw.y + lu * sinA + lv * cosA;
        if (!isClearOfRoads(wx, wy, 0.4)) return;
      }
    }

    const yExtent = Math.abs(raw.w * 0.5 * sinA) + Math.abs(raw.d * 0.5 * cosA);
    const safeH = raw.force ? raw.h : maxSafeHeight(raw.x, raw.y, yExtent, raw.h);
    if (safeH < 5) return;

    const wallIdx = Math.floor(raw.seed * WALL_COLORS.length) % WALL_COLORS.length;
    const roofIdx = Math.floor(hash2(raw.y + 5, raw.x - 3) * GABLE_ROOFS.length) % GABLE_ROOFS.length;
    const whRoofIdx = Math.floor(hash2(raw.x + 17, raw.y - 11) * WAREHOUSE_PITCHED_ROOFS.length) % WAREHOUSE_PITCHED_ROOFS.length;
    const terraceIdx = Math.floor(raw.seed * TERRACE_ROOFS.length) % TERRACE_ROOFS.length;

    const isWarehouse = raw.style === 'warehouse';
    const warehouseVariant: 'arched' | 'pitched' | undefined = isWarehouse
      ? raw.seed < 0.54 ? 'arched' : 'pitched'
      : undefined;
    const inAgroRail = (raw.x < -950 && raw.y > 1750) || (Math.hypot(raw.x, raw.y) > 480 && Math.abs(raw.y - (0.34 * raw.x - 50)) < 280);
    const hasSilos = isWarehouse && inAgroRail && raw.w >= 34 && raw.seed > 0.62;

    buildings.push({
      x: raw.x,
      y: raw.y,
      w: raw.w,
      d: raw.d,
      h: Math.round(safeH),
      angle: raw.angle,
      style: raw.style,
      warehouseVariant,
      hasSilos,
      hasYardPatio: isWarehouse || raw.style === 'school' || raw.style === 'hospital' || raw.style === 'civic',
      roofColor:
        raw.style === 'hospital'
          ? '#ffffff'
          : raw.style === 'school'
            ? '#bfe3fa'
            : raw.style === 'civic'
              ? '#c7dcf5'
              : isWarehouse
                ? warehouseVariant === 'arched'
                  ? '#cfd9e2'
                  : WAREHOUSE_PITCHED_ROOFS[whRoofIdx]
                : raw.style === 'apartment'
                  ? '#e6dfd3'
                  : raw.style === 'flat_house'
                    ? TERRACE_ROOFS[terraceIdx]
                    : GABLE_ROOFS[roofIdx],
      wallColor:
        raw.style === 'hospital'
          ? '#ffffff'
          : raw.style === 'school'
            ? '#e6f4fd'
            : isWarehouse
              ? '#ece5d9'
              : WALL_COLORS[wallIdx],
      sideColor:
        raw.style === 'hospital'
          ? '#e2e8f0'
          : isWarehouse
            ? '#cfc6b8'
            : SIDE_COLORS[wallIdx],
      hasPool: (raw.style === 'gable_house' || raw.style === 'flat_house') && Math.hypot(raw.x, raw.y) > 420 && raw.seed > 0.87,
      hasTank: raw.style === 'flat_house' || raw.style === 'apartment' || raw.style === 'hospital',
      seed: raw.seed,
    });
  };

  // 1) Edificios públicos emblemáticos orientados al damero real de General Pico (45° = 0.785 rad)
  const DEG45 = Math.PI / 4;
  const iconics: { x: number; y: number; w: number; d: number; h: number; angle: number; style: BuildingStyle }[] = [
    { x: -758, y: 1534, w: 62, d: 38, h: 22, angle: -DEG45, style: 'hospital' }, // Hospital Gobernador Centeno
    { x: 353, y: -2261, w: 54, d: 34, h: 18, angle: 0, style: 'hospital' },      // Hospital Comunitario Barrio Federal (Calle 409 N° 2051)
    { x: -35, y: 33, w: 36, d: 24, h: 20, angle: -DEG45, style: 'civic' },       // Municipalidad de General Pico (Av. San Martín 451)
    { x: 431, y: -223, w: 34, d: 22, h: 16, angle: -DEG45, style: 'civic' },     // Concejo Deliberante (Calle 24 esq. 13)
    { x: 390, y: -269, w: 26, d: 20, h: 15, angle: -DEG45, style: 'civic' },     // MEDANO (Calle 11 N° 1185 esq. 24)
    { x: -110, y: -21, w: 26, d: 20, h: 16, angle: -DEG45, style: 'civic' },     // Unidad Regional II (Calle 9 N° 748)
    { x: -342, y: 464, w: 28, d: 18, h: 16, angle: -DEG45, style: 'civic' },     // Corpico Central (Calle 11 N° 341)
    { x: 182, y: 1028, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },  // CAPS Dr. Salvador Abudara (23 y 8)
    { x: -1455, y: 1326, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },// CAPS Guillermo Brown (9 Oeste y 116)
    { x: 374, y: -1116, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' }, // CAPS Frank Allan (1 y 34)
    { x: 924, y: 1148, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },  // CAPS Barrio Este (33 y 16)
    { x: -1210, y: -208, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },// CAPS Barrio Rucci (107 y 6 bis)
    { x: -1964, y: -281, w: 18, d: 13, h: 11, angle: 0, style: 'hospital' },     // CIC Barrio Rucci (302 y 329)
    { x: 233, y: 1425, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },  // CAPS Dr. Mauricio Knobel (4 y 29)
    { x: 1899, y: 165, w: 18, d: 13, h: 11, angle: -DEG45, style: 'hospital' },  // CAPS Energía y Progreso (33 y 36 bis)
  ];
  for (const ic of iconics) {
    tryAddBuilding({ ...ic, seed: 0.5, force: true });
    publicSeen.add(`${Math.round(ic.x / 28)}_${Math.round(ic.y / 28)}`);
  }

  // 2) Edificios públicos de OSM (respetando calles)
  for (const b of MAP_DATA.buildings) {
    const [cx, cy, w, d, h, kind] = b;
    if (kind !== 'hospital' && kind !== 'school' && kind !== 'civic') continue;
    const pk = `${Math.round(cx / 28)}_${Math.round(cy / 28)}`;
    if (publicSeen.has(pk)) continue;
    publicSeen.add(pk);
    const angle = Math.hypot(cx, cy) < 1900 ? -DEG45 : 0;
    tryAddBuilding({
      x: cx, y: cy, w: Math.min(48, Math.max(w, d)), d: Math.min(34, Math.min(w, d)), h: Math.min(20, h),
      angle,
      style:
        kind === 'hospital'
          ? isNearPublicHospital(cx, cy)
            ? 'hospital'
            : 'flat_house'
          : kind === 'school'
            ? 'school'
            : 'civic',
      seed: hash2(cx, cy),
      force: false,
    });
  }

  // 3) 24.000 EDIFICIOS REALES ORIENTADOS DE GENERAL PICO (Overture Maps)
  for (const ob of OVERTURE_BUILDINGS) {
    const [cx, cy, w, d, h, k, angleDeg] = ob;
    const pk = `${Math.round(cx / 26)}_${Math.round(cy / 26)}`;
    if (publicSeen.has(pk)) continue;
    const seed = hash2(cx, cy);
    const distC = Math.hypot(cx, cy);
    const angle = ((angleDeg ?? (distC < 1900 ? -45 : 0)) * Math.PI) / 180;

    let style: BuildingStyle;
    if (k === 'h') style = isNearPublicHospital(cx, cy) ? 'hospital' : 'flat_house';
    else if (k === 's') style = 'school';
    else if (k === 'i' && distC > 440) style = 'warehouse';
    else if (k === 't' || (distC < 480 && seed < 0.34)) style = 'apartment';
    else style = seed < 0.78 ? 'gable_house' : 'flat_house';

    const cw = Math.max(6, Math.min(style === 'warehouse' ? 76 : 28, w));
    const cd = Math.max(5, Math.min(style === 'warehouse' ? 42 : 22, d));
    const ch = style === 'apartment' ? Math.max(16, Math.min(32, h)) : style === 'warehouse' ? Math.max(9, Math.min(15, h)) : Math.max(7, Math.min(12, h));

    tryAddBuilding({ x: cx, y: cy, w: cw, d: cd, h: ch, angle, style, seed });
  }

  // 4) Arbolado dentro de plazas y parques reales
  for (const poly of MAP_DATA.parks) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > 1500 || maxY - minY > 1500) continue;
    const step = 24;
    for (let x = minX + 10; x < maxX - 8; x += step) {
      for (let y = minY + 10; y < maxY - 8; y += step) {
        const s = hash2(x, y);
        if (s > 0.64) continue;
        const jx = x + (s - 0.32) * 14;
        const jy = y + (hash2(y, x) - 0.5) * 14;
        if (!pointInPoly(jx, jy, poly)) continue;
        if (!isClearOfRoads(jx, jy, 3)) continue;
        trees.push({
          x: Math.round(jx),
          y: Math.round(jy),
          r: 4.8 + s * 4.4,
          kind: s > 0.52 ? 'jacaranda' : s > 0.44 ? 'lapacho' : s > 0.36 ? 'pine' : 'green',
        });
      }
    }
  }

  // Arbolado de corazón de manzana (patios internos de casas)
  for (let i = 0; i < OVERTURE_BUILDINGS.length; i += 7) {
    const [cx, cy, , , , k, angleDeg] = OVERTURE_BUILDINGS[i];
    if (k === 'i') continue; // sin árboles sobre playas de galpones
    const s = hash2(cy + 11, cx - 7);
    const ang = ((angleDeg ?? -45) * Math.PI) / 180;
    const tx = cx + Math.cos(ang + Math.PI / 2) * (s > 0.5 ? 11 : -11);
    const ty = cy + Math.sin(ang + Math.PI / 2) * (s > 0.5 ? 11 : -11);
    if (!isClearOfRoads(tx, ty, 3)) continue;
    if (isInsideWaterOrPark(tx, ty)) continue;
    trees.push({
      x: Math.round(tx),
      y: Math.round(ty),
      r: 4.2 + s * 3,
      kind: s > 0.88 ? 'jacaranda' : s > 0.78 ? 'lapacho' : s > 0.66 ? 'pine' : 'green',
    });
  }

  const buildingChunks = new Map<string, CityBuilding[]>();
  const treeChunks = new Map<string, CityTree[]>();
  for (const b of buildings) pushToChunk(buildingChunks, b.x, b.y, CHUNK, b);
  for (const t of trees) pushToChunk(treeChunks, t.x, t.y, CHUNK, t);

  cachedCity = {
    buildings,
    trees,
    chunkSize: CHUNK,
    buildingChunks,
    treeChunks,
    roadChunks,
    labelChunks,
  };
  return cachedCity;
}
