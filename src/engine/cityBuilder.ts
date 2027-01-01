import rawMapData from '../data/generalPicoMap.json';

export interface RoadSeg {
  t: 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential';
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
  buildings: [number, number, number, number, number, string][];
  pois: { n: string; k: string; x: number; y: number }[];
}

export const MAP_DATA = rawMapData as unknown as MapJson;

export type BuildingStyle =
  | 'gable_house' // casa techo a dos aguas colorido
  | 'flat_house'  // casa moderna/terraza con tanque de agua
  | 'apartment'   // edificio de departamentos 3-6 pisos
  | 'commercial'  // local con toldo
  | 'warehouse'   // galpón industrial
  | 'hospital'    // blanco con cruz roja
  | 'school'      // edificio escolar celeste/blanco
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
  awningColor?: string;
  seed: number;
}

export interface CityTree {
  x: number;
  y: number;
  r: number;
  kind: 'green' | 'jacaranda' | 'lapacho' | 'pine';
}

export interface UtilityWire {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BuiltCity {
  buildings: CityBuilding[];
  trees: CityTree[];
  wires: UtilityWire[];
  chunkSize: number;
  buildingChunks: Map<string, CityBuilding[]>;
  treeChunks: Map<string, CityTree[]>;
  wireChunks: Map<string, UtilityWire[]>;
  roadChunks: Map<string, RoadSeg[]>;
  labelChunks: Map<string, RoadLabel[]>;
}

const GABLE_ROOFS = [
  '#ea6b4b', // terracota vivo
  '#f08a5d', // coral
  '#d97b93', // rosa viejo
  '#6db4a3', // verde agua/zinc
  '#7490ac', // azul pizarra
  '#e2a556', // ocre
  '#c95d4c', // teja bordó
  '#9ca9b8', // zinc gris
];

const WALL_COLORS = [
  '#f7f2e8', '#f2e8d9', '#f5ece1', '#edf2f4', '#f7ebe2', '#e8eef2', '#f3ede4',
];

const SIDE_COLORS = [
  '#d6cfc2', '#cfc4b4', '#d1c6b8', '#c6d0d6', '#d6c6ba', '#c4cfd6', '#cec6ba',
];

const AWNING_COLORS = ['#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#ec4899'];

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

  const CELL = 12; // 12m por celda para ocupación
  const CHUNK = 440;
  const occupied = new Set<string>();
  const waterSet = new Set<string>();
  const parkSet = new Set<string>();
  const indSet = new Set<string>();

  const markCell = (x: number, y: number, target = occupied, padCells = 0) => {
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    for (let dx = -padCells; dx <= padCells; dx++) {
      for (let dy = -padCells; dy <= padCells; dy++) {
        target.add(`${gx + dx}_${gy + dy}`);
      }
    }
  };

  const isFree = (x: number, y: number, padCells = 0): boolean => {
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    for (let dx = -padCells; dx <= padCells; dx++) {
      for (let dy = -padCells; dy <= padCells; dy++) {
        const k = `${gx + dx}_${gy + dy}`;
        if (occupied.has(k) || waterSet.has(k) || parkSet.has(k)) return false;
      }
    }
    return true;
  };

  const markLine = (pts: [number, number][], padCells: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(1, Math.ceil(dist / (CELL * 0.8)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        markCell(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, occupied, padCells);
      }
    }
  };

  // Marcar agua, parques, canchas e industrial (muestreo de bbox por polígono)
  const markPoly = (poly: [number, number][], target: Set<string>, step = 18) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > 3600 || maxY - minY > 3600) return;
    for (let x = minX; x <= maxX; x += step) {
      for (let y = minY; y <= maxY; y += step) {
        if (pointInPoly(x, y, poly)) markCell(x, y, target, 0);
      }
    }
  };

  for (const w of MAP_DATA.water) markPoly(w, waterSet, 16);
  for (const p of MAP_DATA.parks) markPoly(p, parkSet, 14);
  for (const p of MAP_DATA.pitches) markPoly(p, parkSet, 14);
  for (const ind of MAP_DATA.industrial) markPoly(ind, indSet, 24);

  // Marcar calles + veredas
  for (const r of MAP_DATA.roads) {
    const pad = r.t === 'trunk' || r.t === 'primary' ? 1 : r.t === 'secondary' ? 1 : 0;
    markLine(r.p, pad);
  }
  for (const rail of MAP_DATA.rails) markLine(rail, 1);
  for (const rw of MAP_DATA.runways || []) markLine(rw.p, 2);

  const buildings: CityBuilding[] = [];
  const trees: CityTree[] = [];
  const wires: UtilityWire[] = [];

  // 1) Incorporar TODOS los edificios reales de OSM primero
  for (const b of MAP_DATA.buildings) {
    const [cx, cy, w, d, h, kind] = b;
    const seed = hash2(cx, cy);
    let style: BuildingStyle = 'flat_house';
    if (kind === 'hospital') style = 'hospital';
    else if (kind === 'school') style = 'school';
    else if (kind === 'civic') style = 'civic';
    else if (kind === 'ind') style = 'warehouse';
    else if (kind === 'tall') style = 'apartment';
    else if (kind === 'com') style = 'commercial';
    else style = seed < 0.62 ? 'gable_house' : 'flat_house';

    const wallIdx = Math.floor(seed * WALL_COLORS.length) % WALL_COLORS.length;
    const roofIdx = Math.floor(hash2(cy, cx) * GABLE_ROOFS.length) % GABLE_ROOFS.length;

    buildings.push({
      x: cx,
      y: cy,
      w: Math.max(9, Math.min(85, w)),
      d: Math.max(9, Math.min(85, d)),
      h: Math.max(9, h),
      style,
      roofColor:
        style === 'hospital'
          ? '#f8fafc'
          : style === 'school'
            ? '#cbd5e1'
            : style === 'civic'
              ? '#dbeafe'
              : style === 'warehouse'
                ? '#94a3b8'
                : style === 'apartment'
                  ? '#cbd5e1'
                  : style === 'flat_house'
                    ? '#e2e8f0'
                    : GABLE_ROOFS[roofIdx],
      wallColor: style === 'hospital' ? '#ffffff' : style === 'school' ? '#e0f2fe' : WALL_COLORS[wallIdx],
      sideColor: style === 'hospital' ? '#e2e8f0' : SIDE_COLORS[wallIdx],
      hasTank: style === 'flat_house' || style === 'apartment',
      awningColor: style === 'commercial' ? AWNING_COLORS[Math.floor(seed * AWNING_COLORS.length)] : undefined,
      seed,
    });

    const pCells = Math.min(3, Math.floor(Math.max(w, d) / 24));
    markCell(cx, cy, occupied, pCells);
  }

  // 2) Poblar densamente casas y edificios reales a ambos lados de TODAS las calles urbanas de General Pico
  const urbanLimitX = 2900;
  const urbanLimitY = 2600;

  for (const r of MAP_DATA.roads) {
    if (r.t === 'trunk') continue; // Rutas externas sin casas pegadas
    const offset1 = r.t === 'primary' ? 20 : r.t === 'secondary' ? 18 : 15;
    const offset2 = offset1 + 19;

    for (let i = 0; i < r.p.length - 1; i++) {
      const [x1, y1] = r.p[i];
      const [x2, y2] = r.p[i + 1];
      if (
        Math.abs(x1) > urbanLimitX && Math.abs(x2) > urbanLimitX ||
        Math.abs(y1) > urbanLimitY && Math.abs(y2) > urbanLimitY
      ) continue;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 24) continue;
      const nx = -dy / len;
      const ny = dx / len;

      const lotSpacing = 17;
      const count = Math.floor((len - 18) / lotSpacing);

      // Postes y cableado sutil en calles residenciales dentro del radio urbano
      if (r.t === 'residential' && len >= 60 && Math.hypot((x1 + x2) / 2, (y1 + y2) / 2) < 2200) {
        if (hash2(x1, y2) > 0.45) {
          wires.push({
            x1: x1 + nx * 10,
            y1: y1 + ny * 10,
            x2: x2 + nx * 10,
            y2: y2 + ny * 10,
          });
        }
      }

      for (let k = 0; k <= count; k++) {
        const t = (k * lotSpacing + 10) / len;
        if (t > 0.94) continue;
        const bx = x1 + dx * t;
        const by = y1 + dy * t;

        for (const side of [-1, 1]) {
          // Primera fila frente a la calle + segunda fila interior en manzanas grandes
          for (const row of [0, 1]) {
            const off = (row === 0 ? offset1 : offset2) * side;
            const px = bx + nx * off;
            const py = by + ny * off;
            if (Math.abs(px) > urbanLimitX || Math.abs(py) > urbanLimitY) continue;
            const distCenter = Math.hypot(px, py);
            const seed = hash2(px * 0.7, py * 0.7);
            if (row === 1 && seed > 0.58) continue;

            // Zona industrial o muy alejada
            const inInd = indSet.has(`${Math.floor(px / CELL)}_${Math.floor(py / CELL)}`);
            if (!isFree(px, py, 0)) continue;

            let style: BuildingStyle;
            let w: number;
            let d: number;
            let h: number;

            if (inInd || (px < -1050 && py > 1800)) {
              style = 'warehouse';
              w = 24 + seed * 14;
              d = 18 + hash2(py, px) * 12;
              h = 12 + seed * 5;
            } else if (distCenter < 560 && row === 0) {
              // Microcentro: mezcla de edificios de departamentos y locales
              if (seed < 0.34) {
                style = 'apartment';
                w = 14 + seed * 6;
                d = 14 + hash2(py, px) * 5;
                h = 26 + seed * 24;
              } else if (seed < 0.72) {
                style = 'commercial';
                w = 13 + seed * 5;
                d = 12 + hash2(py, px) * 4;
                h = 12 + seed * 8;
              } else {
                style = 'gable_house';
                w = 12 + seed * 4;
                d = 11 + hash2(py, px) * 4;
                h = 10 + seed * 5;
              }
            } else {
              // Barrios de General Pico: casas coloridas a dos aguas y terrazas
              if (seed < 0.58) {
                style = 'gable_house';
                w = 11 + seed * 5;
                d = 10 + hash2(py, px) * 4;
                h = 9 + seed * 4.5;
              } else if (seed < 0.94) {
                style = 'flat_house';
                w = 11 + (seed - 0.5) * 6;
                d = 10 + hash2(px, py) * 5;
                h = 8 + (seed - 0.5) * 7;
              } else {
                style = 'commercial';
                w = 13;
                d = 12;
                h = 12;
              }
            }

            const wallIdx = Math.floor(seed * WALL_COLORS.length) % WALL_COLORS.length;
            const roofIdx = Math.floor(hash2(px + 13, py - 7) * GABLE_ROOFS.length) % GABLE_ROOFS.length;

            buildings.push({
              x: Math.round(px),
              y: Math.round(py),
              w: Math.round(w),
              d: Math.round(d),
              h: Math.round(h),
              style,
              roofColor:
                style === 'warehouse'
                  ? '#94a3b8'
                  : style === 'apartment'
                    ? '#d1d8e0'
                    : style === 'flat_house'
                      ? seed > 0.78 ? '#d9dde2' : '#e6dfd3'
                      : GABLE_ROOFS[roofIdx],
              wallColor: WALL_COLORS[wallIdx],
              sideColor: SIDE_COLORS[wallIdx],
              hasPool: (style === 'gable_house' || style === 'flat_house') && distCenter > 450 && seed > 0.85,
              hasTank: style === 'flat_house' || style === 'apartment',
              awningColor: style === 'commercial' ? AWNING_COLORS[Math.floor(seed * AWNING_COLORS.length)] : undefined,
              seed,
            });
            markCell(px, py, occupied, 0);

            // Árbol de vereda o patio junto a cada 3ra casa (verificando que NO caiga sobre asfalto)
            if (seed > 0.35 && seed < 0.7) {
              const tSeed = hash2(px + 3, py + 9);
              const tx = px + nx * side * 8.5;
              const ty = py + ny * side * 8.5;
              if (isFree(tx, ty, 0)) {
                trees.push({
                  x: Math.round(tx),
                  y: Math.round(ty),
                  r: 4.5 + tSeed * 3.5,
                  kind: tSeed > 0.88 ? 'jacaranda' : tSeed > 0.78 ? 'lapacho' : tSeed > 0.65 ? 'pine' : 'green',
                });
              }
            }
          }
        }
      }
    }
  }

  // 2.5) Asegurar edificios emblemáticos en sus coordenadas exactas (Hospital Centeno, Municipalidad, Plaza San Martín)
  const ensureIconic = (b: CityBuilding) => {
    const existsClose = buildings.some((e) => Math.hypot(e.x - b.x, e.y - b.y) < 35 && e.style === b.style);
    if (!existsClose) buildings.push(b);
  };
  ensureIconic({
    x: -758, y: 1534, w: 68, d: 46, h: 28, style: 'hospital',
    roofColor: '#f8fafc', wallColor: '#ffffff', sideColor: '#e2e8f0', hasTank: true, seed: 0.5,
  });
  ensureIconic({
    x: -35, y: 33, w: 38, d: 28, h: 26, style: 'civic',
    roofColor: '#dbeafe', wallColor: '#f8fafc', sideColor: '#cbd5e1', seed: 0.3,
  });
  // Arbolado perimetral en Plaza General San Martín
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    trees.push({
      x: Math.round(Math.cos(ang) * 46),
      y: Math.round(Math.sin(ang) * 40),
      r: 7.5,
      kind: i % 4 === 0 ? 'jacaranda' : i % 4 === 2 ? 'lapacho' : 'green',
    });
  }

  // 3) Árboles dentro de los parques y plazas reales de General Pico
  for (const poly of MAP_DATA.parks) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > 1500 || maxY - minY > 1500) continue;
    const step = 28;
    for (let x = minX + 10; x < maxX - 8; x += step) {
      for (let y = minY + 10; y < maxY - 8; y += step) {
        const s = hash2(x, y);
        if (s > 0.68) continue;
        const jx = x + (s - 0.34) * 18;
        const jy = y + (hash2(y, x) - 0.5) * 18;
        if (!pointInPoly(jx, jy, poly)) continue;
        trees.push({
          x: Math.round(jx),
          y: Math.round(jy),
          r: 5.5 + s * 5,
          kind: s > 0.56 ? 'jacaranda' : s > 0.48 ? 'lapacho' : s > 0.4 ? 'pine' : 'green',
        });
      }
    }
  }

  // 4) Indexar por chunks espaciales para renderizado rápido por tile
  const buildingChunks = new Map<string, CityBuilding[]>();
  const treeChunks = new Map<string, CityTree[]>();
  const wireChunks = new Map<string, UtilityWire[]>();
  const roadChunks = new Map<string, RoadSeg[]>();
  const labelChunks = new Map<string, RoadLabel[]>();

  for (const b of buildings) pushToChunk(buildingChunks, b.x, b.y, CHUNK, b);
  for (const t of trees) pushToChunk(treeChunks, t.x, t.y, CHUNK, t);
  for (const w of wires) {
    pushToChunk(wireChunks, w.x1, w.y1, CHUNK, w);
    const k2 = chunkKey(Math.floor(w.x2 / CHUNK), Math.floor(w.y2 / CHUNK));
    const k1 = chunkKey(Math.floor(w.x1 / CHUNK), Math.floor(w.y1 / CHUNK));
    if (k2 !== k1) pushToChunk(wireChunks, w.x2, w.y2, CHUNK, w);
  }
  for (const r of MAP_DATA.roads) {
    const added = new Set<string>();
    for (const [x, y] of r.p) {
      const k = chunkKey(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
      if (!added.has(k)) {
        added.add(k);
        const arr = roadChunks.get(k);
        if (arr) arr.push(r);
        else roadChunks.set(k, [r]);
      }
    }
  }
  for (const lbl of MAP_DATA.roadLabels) pushToChunk(labelChunks, lbl.x, lbl.y, CHUNK, lbl);

  cachedCity = {
    buildings,
    trees,
    wires,
    chunkSize: CHUNK,
    buildingChunks,
    treeChunks,
    wireChunks,
    roadChunks,
    labelChunks,
  };
  return cachedCity;
}
