import rawMapData from '../data/generalPicoMap.json';
import rawOvertureData from '../data/overtureBuildings.json';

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
// [cx, cy, w, d, h, kind] donde kind: 'r'|'t'|'i'|'h'|'s'
const OVERTURE_BUILDINGS = rawOvertureData as unknown as [number, number, number, number, number, string][];

export type BuildingStyle =
  | 'gable_house' // casa techo a dos aguas colorido
  | 'flat_house'  // casa moderna/terraza crema con tanque de agua
  | 'apartment'   // edificio de departamentos 3-6 pisos
  | 'warehouse'   // galpón industrial con franjas metálicas
  | 'hospital'    // blanco con cruz roja
  | 'school'      // edificio escolar celeste/crema
  | 'civic';      // edificio público/municipal

export interface CityBuilding {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  style: BuildingStyle;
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

  // Indexar calles primero para chequeos geométricos estrictos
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

  // Devuelve true si un punto está estrictamente despejado de calles y vías
  const isClearOfRoads = (x: number, y: number, extraPad = 1.5): boolean => {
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

  // Ajusta la altura de extrusión para que el techo jamás tape una calle ubicada al norte
  const maxSafeHeight = (cx: number, cy: number, d: number, desiredH: number): number => {
    const northEdgeY = cy - d * 0.5;
    const roads = nearbyRoads(cx, northEdgeY);
    let minGap = 999;
    for (const r of roads) {
      const clr = roadHalfClearance(r);
      for (let i = 0; i < r.p.length - 1; i++) {
        const [x1, y1] = r.p[i];
        const [x2, y2] = r.p[i + 1];
        // Solo nos preocupa si la calle pasa al norte del edificio (y < northEdgeY)
        if (y1 > northEdgeY && y2 > northEdgeY) continue;
        const dist = distToSegment(cx, northEdgeY, x1, y1, x2, y2) - clr;
        if (dist < minGap) minGap = dist;
      }
    }
    if (minGap <= 0) return 0; // descartar si pisa calle
    const maxIsoH = (minGap * ISO_Y) / 0.72;
    return Math.min(desiredH, Math.max(5, maxIsoH));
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

  const tryAddBuilding = (raw: {
    x: number;
    y: number;
    w: number;
    d: number;
    h: number;
    style: BuildingStyle;
    seed: number;
    force?: boolean;
  }) => {
    if (!raw.force) {
      if (isInsideWaterOrPark(raw.x, raw.y)) return;
      // Chequear centro y 4 esquinas contra calles
      if (!isClearOfRoads(raw.x, raw.y, 1.0)) return;
      const hw = raw.w * 0.44;
      const hd = raw.d * 0.44;
      if (
        !isClearOfRoads(raw.x - hw, raw.y - hd, 0.5) ||
        !isClearOfRoads(raw.x + hw, raw.y - hd, 0.5) ||
        !isClearOfRoads(raw.x - hw, raw.y + hd, 0.5) ||
        !isClearOfRoads(raw.x + hw, raw.y + hd, 0.5)
      ) {
        return;
      }
    }
    const safeH = raw.force ? raw.h : maxSafeHeight(raw.x, raw.y, raw.d, raw.h);
    if (safeH < 5) return;

    const wallIdx = Math.floor(raw.seed * WALL_COLORS.length) % WALL_COLORS.length;
    const roofIdx = Math.floor(hash2(raw.y + 5, raw.x - 3) * GABLE_ROOFS.length) % GABLE_ROOFS.length;
    const terraceIdx = Math.floor(raw.seed * TERRACE_ROOFS.length) % TERRACE_ROOFS.length;

    buildings.push({
      x: raw.x,
      y: raw.y,
      w: raw.w,
      d: raw.d,
      h: Math.round(safeH),
      style: raw.style,
      roofColor:
        raw.style === 'hospital'
          ? '#ffffff'
          : raw.style === 'school'
            ? '#e0f2fe'
            : raw.style === 'civic'
              ? '#dbeafe'
              : raw.style === 'warehouse'
                ? '#c7d2da'
                : raw.style === 'apartment'
                  ? '#e6dfd3'
                  : raw.style === 'flat_house'
                    ? TERRACE_ROOFS[terraceIdx]
                    : GABLE_ROOFS[roofIdx],
      wallColor: raw.style === 'hospital' ? '#ffffff' : raw.style === 'school' ? '#e6f4fd' : WALL_COLORS[wallIdx],
      sideColor: raw.style === 'hospital' ? '#e2e8f0' : SIDE_COLORS[wallIdx],
      hasPool: (raw.style === 'gable_house' || raw.style === 'flat_house') && Math.hypot(raw.x, raw.y) > 420 && raw.seed > 0.87,
      hasTank: raw.style === 'flat_house' || raw.style === 'apartment' || raw.style === 'hospital',
      seed: raw.seed,
    });
  };

  // 1) Edificios públicos emblemáticos garantizados en sus coordenadas GPS exactas
  const iconics: { x: number; y: number; w: number; d: number; h: number; style: BuildingStyle }[] = [
    { x: -758, y: 1534, w: 62, d: 42, h: 24, style: 'hospital' }, // Hospital Gobernador Centeno
    { x: 340, y: -2220, w: 46, d: 30, h: 18, style: 'hospital' }, // Hospital Comunitario Barrio Federal
    { x: -35, y: 33, w: 36, d: 26, h: 22, style: 'civic' },       // Municipalidad de General Pico
    { x: -115, y: 90, w: 28, d: 22, h: 18, style: 'civic' },      // Concejo Deliberante
    { x: -171, y: 1216, w: 24, d: 18, h: 13, style: 'hospital' }, // CAPS Abudara
    { x: -1455, y: 1326, w: 24, d: 18, h: 13, style: 'hospital' },// CAPS Brown
    { x: 15, y: -916, w: 24, d: 18, h: 13, style: 'hospital' },   // CAPS Frank Allan
    { x: 558, y: 1374, w: 24, d: 18, h: 13, style: 'hospital' },  // CAPS Barrio Este
    { x: -1610, y: 45, w: 24, d: 18, h: 13, style: 'hospital' },  // CAPS Rucci
    { x: -162, y: 1686, w: 24, d: 18, h: 13, style: 'hospital' }, // CAPS Knobel
    { x: 1398, y: 494, w: 24, d: 18, h: 13, style: 'hospital' },  // CAPS Energía y Progreso
  ];
  for (const ic of iconics) {
    tryAddBuilding({ ...ic, seed: 0.5, force: true });
    publicSeen.add(`${Math.round(ic.x / 30)}_${Math.round(ic.y / 30)}`);
  }

  // 2) Edificios públicos etiquetados en OSM (respetando calles para no pisar Av. San Martín)
  for (const b of MAP_DATA.buildings) {
    const [cx, cy, w, d, h, kind] = b;
    if (kind !== 'hospital' && kind !== 'school' && kind !== 'civic') continue;
    const pk = `${Math.round(cx / 30)}_${Math.round(cy / 30)}`;
    if (publicSeen.has(pk)) continue;
    publicSeen.add(pk);
    tryAddBuilding({
      x: cx, y: cy, w: Math.min(48, w), d: Math.min(40, d), h: Math.min(20, h),
      style: kind === 'hospital' ? 'hospital' : kind === 'school' ? 'school' : 'civic',
      seed: hash2(cx, cy),
      force: false,
    });
  }

  // 3) 12.000 EDIFICIOS REALES DE GENERAL PICO (Overture Maps 2026-12-16.0)
  for (const ob of OVERTURE_BUILDINGS) {
    const [cx, cy, w, d, h, k] = ob;
    const pk = `${Math.round(cx / 30)}_${Math.round(cy / 30)}`;
    if (publicSeen.has(pk)) continue;
    const seed = hash2(cx, cy);
    const distC = Math.hypot(cx, cy);
    let style: BuildingStyle;
    if (k === 'h') style = 'hospital';
    else if (k === 's') style = 'school';
    else if (k === 'i' || (cx < -1050 && cy > 1800 && Math.max(w, d) >= 24)) style = 'warehouse';
    else if (k === 't' || (distC < 520 && seed < 0.28)) style = 'apartment';
    else style = seed < 0.78 ? 'gable_house' : 'flat_house';

    // Limitar tamaños raros para evitar bloques rectangulares feos
    const cw = Math.max(7, Math.min(style === 'warehouse' ? 68 : 28, w));
    const cd = Math.max(7, Math.min(style === 'warehouse' ? 48 : 24, d));
    const ch = style === 'apartment' ? Math.max(16, Math.min(34, h)) : Math.max(7, Math.min(13, h));

    tryAddBuilding({ x: cx, y: cy, w: cw, d: cd, h: ch, style, seed });
  }

  // 4) Arbolado dentro de plazas y parques reales (nunca sobre calles)
  for (const poly of MAP_DATA.parks) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > 1500 || maxY - minY > 1500) continue;
    const step = 26;
    for (let x = minX + 10; x < maxX - 8; x += step) {
      for (let y = minY + 10; y < maxY - 8; y += step) {
        const s = hash2(x, y);
        if (s > 0.66) continue;
        const jx = x + (s - 0.33) * 16;
        const jy = y + (hash2(y, x) - 0.5) * 16;
        if (!pointInPoly(jx, jy, poly)) continue;
        if (!isClearOfRoads(jx, jy, 3)) continue;
        trees.push({
          x: Math.round(jx),
          y: Math.round(jy),
          r: 5 + s * 4.5,
          kind: s > 0.54 ? 'jacaranda' : s > 0.46 ? 'lapacho' : s > 0.38 ? 'pine' : 'green',
        });
      }
    }
  }

  // Arbolado urbano disperso en espacios verdes libres lejos de calles y edificios
  for (let i = 0; i < OVERTURE_BUILDINGS.length; i += 6) {
    const [cx, cy] = OVERTURE_BUILDINGS[i];
    const s = hash2(cy + 11, cx - 7);
    const tx = cx + (s > 0.5 ? 11 : -11);
    const ty = cy + 6;
    if (!isClearOfRoads(tx, ty, 3)) continue;
    if (isInsideWaterOrPark(tx, ty)) continue;
    trees.push({
      x: Math.round(tx),
      y: Math.round(ty),
      r: 4.5 + s * 3,
      kind: s > 0.88 ? 'jacaranda' : s > 0.78 ? 'lapacho' : s > 0.66 ? 'pine' : 'green',
    });
  }

  // Indexar por chunks espaciales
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
