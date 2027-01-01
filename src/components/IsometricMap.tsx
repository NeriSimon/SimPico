import React, { useEffect, useRef, useState } from 'react';
import { MAP_LANDMARKS } from '../data/generalPico';
import {
  CityBuilding,
  getBuiltCity,
  MAP_DATA,
  RoadSeg,
} from '../engine/cityBuilder';
import { Barrio, Claim, HeatmapLayerId, WorkOrder } from '../types/game';
import { Minus, Plus, Crosshair } from 'lucide-react';

interface IsometricMapProps {
  barrios: Barrio[];
  claims: Claim[];
  works: WorkOrder[];
  heatmap: HeatmapLayerId;
  focusTarget: { x: number; y: number; zoom?: number; ts: number } | null;
  selectingBarrioFor?: string | null;
  onSelectClaim: (claim: Claim) => void;
  onSelectBarrio: (barrio: Barrio) => void;
}

const ISO_Y = 0.68;
const TILE_PX = 512;
const MAX_TILES = 44;

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function heatColor(layer: HeatmapLayerId, b: Barrio): { color: string; value: number } {
  let score = 50;
  switch (layer) {
    case 'seguridad': score = b.security; break;
    case 'camaras': score = b.cameras; break;
    case 'salud': score = b.health; break;
    case 'educacion': score = b.education; break;
    case 'servicios': score = b.services; break;
    case 'alumbrado': score = b.lightingPct; break;
    case 'calles': score = b.goodRoadPct; break;
    case 'inundaciones': score = 100 - b.floodRisk; break;
    case 'transito': score = 100 - b.traffic; break;
    case 'aprobacion': score = b.approval; break;
    default: score = 50;
  }
  const v = Math.max(0, Math.min(100, score));
  if (v >= 65) return { color: `rgba(34, 197, 94, ${0.24 + (v - 60) / 150})`, value: v };
  if (v >= 48) return { color: `rgba(234, 179, 8, 0.30)`, value: v };
  return { color: `rgba(239, 68, 68, ${0.28 + (50 - v) / 150})`, value: v };
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  b: CityBuilding,
  toX: (wx: number) => number,
  toY: (wy: number) => number,
  scale: number,
  isNight: boolean,
  detailed: boolean
) {
  const sx = toX(b.x);
  const sy = toY(b.y);
  const sw = Math.max(4, b.w * scale);
  const sd = Math.max(3.5, b.d * scale * ISO_Y);
  const sh = Math.max(3, b.h * scale * 0.72);
  const left = sx - sw / 2;
  const top = sy - sd / 2;

  // Sombra proyectada diurna suave
  if (!isNight) {
    ctx.fillStyle = 'rgba(28, 45, 32, 0.22)';
    ctx.fillRect(left + Math.max(2, sw * 0.14), top + Math.max(1.5, sd * 0.16), sw, sd);
  }

  // Piletita celeste en patios
  if (detailed && b.hasPool && !isNight) {
    const pw = Math.max(4, sw * 0.34);
    const pd = Math.max(3, sd * 0.32);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(left + sw + 2 - 1, top + sd * 0.45 - 1, pw + 2, pd + 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(left + sw + 2, top + sd * 0.45, pw, pd);
  }

  const wall = isNight ? '#1e293b' : b.wallColor;
  const side = isNight ? '#131b29' : b.sideColor;
  const roof = isNight ? '#263244' : b.roofColor;

  // Cuerpo / fachadas 2.5D
  const wallLeftW = sw * 0.74;
  ctx.fillStyle = wall;
  ctx.fillRect(left, top - sh, wallLeftW, sd + sh);
  ctx.fillStyle = side;
  ctx.fillRect(left + wallLeftW, top - sh, sw - wallLeftW, sd + sh);

  // Contorno fino estilo ilustración limpia MuniSim
  ctx.strokeStyle = isNight ? 'rgba(15,23,42,0.75)' : 'rgba(51,65,85,0.28)';
  ctx.lineWidth = Math.max(0.5, scale * 0.7);
  ctx.strokeRect(left, top - sh, sw, sd + sh);

  // Techo según estilo
  if (b.style === 'gable_house') {
    const peakH = Math.max(3.5, sh * 0.58);
    // Falda izquierda (iluminada)
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(left - 1, top - sh + sd * 0.52);
    ctx.lineTo(left + sw * 0.5, top - sh - peakH);
    ctx.lineTo(left + sw + 1, top - sh + sd * 0.52);
    ctx.closePath();
    ctx.fill();

    // Falda frontal oscura (sombreada)
    ctx.fillStyle = isNight ? '#1e293b' : shadeHex(b.roofColor, 0.85);
    ctx.beginPath();
    ctx.moveTo(left - 1, top - sh + sd * 0.52);
    ctx.lineTo(left + sw * 0.5, top - sh - peakH);
    ctx.lineTo(left + sw * 0.5, top - sh + sd * 0.92);
    ctx.lineTo(left - 1, top - sh + sd);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cumbrera fina
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(left + sw * 0.5, top - sh - peakH);
    ctx.lineTo(left + sw + 1, top - sh + sd * 0.52);
    ctx.stroke();
  } else {
    // Techo plano
    ctx.fillStyle = roof;
    ctx.fillRect(left, top - sh, sw, sd);
    ctx.strokeStyle = isNight ? 'rgba(15,23,42,0.8)' : 'rgba(71,85,105,0.32)';
    ctx.strokeRect(left, top - sh, sw, sd);

    // Detalle parapeto superior
    if (detailed && sw > 10) {
      ctx.fillStyle = isNight ? '#1e293b' : shadeHex(roof === '#ffffff' ? '#e2e8f0' : b.roofColor, 0.9);
      ctx.fillRect(left + 2, top - sh + 2, sw - 4, sd - 4);
    }

    // Cruz roja en Hospital y CAPS
    if (b.style === 'hospital') {
      const cw = Math.max(5, Math.min(sw, sd) * 0.5);
      const thick = Math.max(2, cw * 0.34);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx - cw / 2, top - sh + sd / 2 - thick / 2, cw, thick);
      ctx.fillRect(sx - thick / 2, top - sh + sd / 2 - cw / 2, thick, cw);
    }

    // Tanque de agua argentino azul/gris en terrazas
    if (detailed && b.hasTank && sw > 8) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(left + sw * 0.65, top - sh + sd * 0.16, Math.max(2.5, 3.2 * scale), Math.max(3, 3.8 * scale));
    }

    // Toldo comercial
    if (b.style === 'commercial' && b.awningColor) {
      ctx.fillStyle = b.awningColor;
      ctx.fillRect(left + 1, top + sd * 0.52, wallLeftW - 2, Math.max(2, 2.6 * scale));
    }
  }

  // Ventanas / puertas en zoom detallado
  if (detailed && sw >= 8) {
    const winColor = isNight ? 'rgba(253, 224, 71, 0.78)' : '#3b526b';
    if (b.style === 'apartment' || b.style === 'hospital' || b.style === 'school' || b.style === 'civic') {
      const cols = Math.max(2, Math.min(5, Math.floor(wallLeftW / 5.5)));
      const rows = Math.max(2, Math.min(6, Math.floor((sh + sd * 0.3) / 6)));
      const gx = wallLeftW / (cols + 0.8);
      const gy = (sh + sd * 0.25) / (rows + 0.8);
      ctx.fillStyle = winColor;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillRect(left + 2 + c * gx, top - sh + sd + 1.5 + r * gy - sd * 0.1, Math.max(1.6, gx * 0.52), Math.max(1.8, gy * 0.52));
        }
      }
    } else if (b.style === 'gable_house' || b.style === 'flat_house' || b.style === 'commercial') {
      ctx.fillStyle = winColor;
      ctx.fillRect(left + 2.5, top + sd * 0.56, Math.max(2, wallLeftW * 0.22), Math.max(2, 3 * scale));
      ctx.fillStyle = b.style === 'commercial' ? '#1e293b' : '#7c4d35';
      ctx.fillRect(left + wallLeftW * 0.55, top + sd * 0.58, Math.max(2, wallLeftW * 0.24), Math.max(3, 4.2 * scale));
    }
  }
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kind: 'green' | 'jacaranda' | 'lapacho' | 'pine',
  scale: number,
  isNight: boolean
) {
  const rad = Math.max(2.6, r * scale);
  if (rad < 2) return;
  // Sombra
  ctx.fillStyle = isNight ? 'rgba(0,0,0,0.28)' : 'rgba(20, 48, 24, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + rad * 0.25, y + rad * 0.35, rad * 0.95, rad * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tronco
  ctx.fillStyle = isNight ? '#1f2937' : '#6b4c35';
  ctx.fillRect(x - rad * 0.18, y - rad * 0.1, rad * 0.36, rad * 0.55);

  const color = isNight
    ? '#163529'
    : kind === 'jacaranda'
      ? '#a78bfa'
      : kind === 'lapacho'
        ? '#f472b6'
        : kind === 'pine'
          ? '#2f8f5b'
          : '#57bd4a';

  if (kind === 'pine') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - rad * 1.45);
    ctx.lineTo(x + rad * 0.85, y + rad * 0.1);
    ctx.lineTo(x - rad * 0.85, y + rad * 0.1);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y - rad * 0.45, rad * 0.92, 0, Math.PI * 2);
    ctx.fill();
    // Brillo superior
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x - rad * 0.25, y - rad * 0.72, rad * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const IsometricMap: React.FC<IsometricMapProps> = ({
  barrios,
  claims,
  works,
  heatmap,
  focusTarget,
  selectingBarrioFor,
  onSelectClaim,
  onSelectBarrio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cityRef = useRef(getBuiltCity());
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  // Cámara inicial centrada en Plaza San Martín con zoom detallado estilo MuniSim
  const camRef = useRef({ x: 0, y: 10, zoom: isMobile ? 0.74 : 0.86 });
  const targetCamRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);
  const dragRef = useRef<{ moved: boolean; startX: number; startY: number }>({
    moved: false,
    startX: 0,
    startY: 0,
  });

  // Caché LRU de tiles offscreen 512x512
  const tileCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const [cursorHint, setCursorHint] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  // Autos y colectivos animados
  const carsRef = useRef<{ seg: RoadSeg; progress: number; speed: number; color: string; dir: 1 | -1; isBus: boolean }[]>([]);
  useEffect(() => {
    const mainRoads = MAP_DATA.roads.filter(
      (r) => (r.t === 'primary' || r.t === 'secondary' || r.t === 'trunk') && r.p.length >= 2
    );
    const carColors = ['#ef4444', '#f8fafc', '#2563eb', '#f59e0b', '#10b981', '#e2e8f0', '#ec4899'];
    const cars = [];
    for (let i = 0; i < Math.min(96, mainRoads.length * 2); i++) {
      cars.push({
        seg: mainRoads[i % mainRoads.length],
        progress: Math.random(),
        speed: 0.08 + Math.random() * 0.14,
        color: i % 9 === 0 ? '#facc15' : carColors[i % carColors.length],
        dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
        isBus: i % 9 === 0,
      });
    }
    carsRef.current = cars;
  }, []);

  useEffect(() => {
    if (!focusTarget) return;
    targetCamRef.current = {
      x: focusTarget.x,
      y: focusTarget.y * ISO_Y,
      zoom: focusTarget.zoom ?? Math.max(camRef.current.zoom, isMobile ? 0.85 : 0.95),
    };
  }, [focusTarget, isMobile]);

  const toScreen = (wx: number, wy: number, w: number, h: number) => {
    const cam = camRef.current;
    return {
      sx: (wx - cam.x) * cam.zoom + w / 2,
      sy: (wy * ISO_Y - cam.y) * cam.zoom + h / 2,
    };
  };

  const clampCamera = () => {
    const c = camRef.current;
    c.x = Math.max(-2800, Math.min(5800, c.x));
    c.y = Math.max(-2100, Math.min(3400, c.y));
    c.zoom = Math.max(0.24, Math.min(2.2, c.zoom));
  };

  const getOrRenderTile = (lod: 'overview' | 'detail', tx: number, ty: number, isNight: boolean): HTMLCanvasElement => {
    const key = `${lod}_${isNight ? 'n' : 'd'}_${tx}_${ty}`;
    const cache = tileCacheRef.current;
    const hit = cache.get(key);
    if (hit) {
      // LRU bump
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }

    const tile = document.createElement('canvas');
    tile.width = TILE_PX;
    tile.height = TILE_PX;
    const tctx = tile.getContext('2d')!;
    const scale = lod === 'detail' ? 1.25 : 0.42;
    const worldW = TILE_PX / scale;
    const worldH = TILE_PX / scale;
    const originX = tx * worldW;
    const originIsoY = ty * worldH;
    const pad = 110;
    const minWX = originX - pad;
    const maxWX = originX + worldW + pad;
    const minWY = (originIsoY - pad) / ISO_Y;
    const maxWY = (originIsoY + worldH + pad) / ISO_Y;

    const toX = (wx: number) => (wx - originX) * scale;
    const toY = (wy: number) => (wy * ISO_Y - originIsoY) * scale;

    // 1. Fondo pasto diurno estilo MuniSim
    tctx.fillStyle = isNight ? '#111d29' : '#94d577';
    tctx.fillRect(0, 0, TILE_PX, TILE_PX);

    // 2. Zonas industriales
    tctx.fillStyle = isNight ? '#192230' : '#cfd5dc';
    for (const poly of MAP_DATA.industrial) {
      let ok = false;
      for (const [px, py] of poly) {
        if (px >= minWX && px <= maxWX && py >= minWY && py <= maxWY) { ok = true; break; }
      }
      if (!ok) continue;
      tctx.beginPath();
      poly.forEach(([px, py], idx) => {
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
      tctx.closePath();
      tctx.fill();
    }

    // 3. Plazas y parques reales con caminos beige
    for (const poly of MAP_DATA.parks) {
      let ok = false;
      for (const [px, py] of poly) {
        if (px >= minWX && px <= maxWX && py >= minWY && py <= maxWY) { ok = true; break; }
      }
      if (!ok) continue;
      tctx.fillStyle = isNight ? '#132d25' : '#79cf5e';
      tctx.beginPath();
      let cx = 0, cy = 0;
      poly.forEach(([px, py], idx) => {
        cx += px; cy += py;
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
      tctx.closePath();
      tctx.fill();
      tctx.strokeStyle = isNight ? '#1e3a32' : '#65b84b';
      tctx.lineWidth = 1.5;
      tctx.stroke();

      // Caminos beige cruzados en plazas principales
      if (lod === 'detail' && !isNight && poly.length >= 4) {
        cx /= poly.length;
        cy /= poly.length;
        tctx.strokeStyle = '#e7dec8';
        tctx.lineWidth = 4;
        tctx.beginPath();
        tctx.moveTo(toX(poly[0][0]), toY(poly[0][1]));
        tctx.lineTo(toX(cx), toY(cy));
        const mid = Math.floor(poly.length / 2);
        tctx.lineTo(toX(poly[mid][0]), toY(poly[mid][1]));
        tctx.stroke();
      }
    }

    // 4. Canchas deportivas (líneas blancas de fútbol)
    for (const poly of MAP_DATA.pitches || []) {
      let ok = false;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [px, py] of poly) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px >= minWX && px <= maxWX && py >= minWY && py <= maxWY) ok = true;
      }
      if (!ok) continue;
      tctx.fillStyle = isNight ? '#123828' : '#43b662';
      tctx.beginPath();
      poly.forEach(([px, py], idx) => {
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
      tctx.closePath();
      tctx.fill();
      tctx.strokeStyle = 'rgba(255,255,255,0.72)';
      tctx.lineWidth = 1.4;
      tctx.stroke();
      if (lod === 'detail') {
        const mx = toX((minX + maxX) / 2);
        const my = toY((minY + maxY) / 2);
        tctx.beginPath();
        tctx.arc(mx, my, Math.max(4, (maxX - minX) * scale * 0.14), 0, Math.PI * 2);
        tctx.stroke();
      }
    }

    // 5. Agua real (Laguna Delfín Pérez y espejos)
    for (const poly of MAP_DATA.water) {
      let ok = false;
      for (const [px, py] of poly) {
        if (px >= minWX && px <= maxWX && py >= minWY && py <= maxWY) { ok = true; break; }
      }
      if (!ok) continue;
      tctx.fillStyle = isNight ? '#0e3b56' : '#5bc0eb';
      tctx.strokeStyle = isNight ? '#155e75' : '#e6dcb8';
      tctx.lineWidth = 4;
      tctx.beginPath();
      poly.forEach(([px, py], idx) => {
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
      tctx.closePath();
      tctx.fill();
      tctx.stroke();
    }

    // 6. Pistas del aeropuerto
    for (const rw of MAP_DATA.runways || []) {
      tctx.strokeStyle = isNight ? '#334155' : '#64748b';
      tctx.lineWidth = (rw.t === 'runway' ? 30 : 12) * scale;
      tctx.beginPath();
      rw.p.forEach(([px, py], idx) => {
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
      tctx.stroke();
    }

    // Recolectar chunks que tocan este tile
    const city = cityRef.current;
    const cs = city.chunkSize;
    const cMinX = Math.floor(minWX / cs);
    const cMaxX = Math.floor(maxWX / cs);
    const cMinY = Math.floor(minWY / cs);
    const cMaxY = Math.floor(maxWY / cs);

    const tileRoads = new Set<RoadSeg>();
    const tileBuildings: CityBuilding[] = [];
    const tileTrees = [];
    const tileWires = [];
    const tileLabels = [];

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cy = cMinY; cy <= cMaxY; cy++) {
        const k = `${cx}_${cy}`;
        city.roadChunks.get(k)?.forEach((r) => tileRoads.add(r));
        const bs = city.buildingChunks.get(k);
        if (bs) tileBuildings.push(...bs);
        const ts = city.treeChunks.get(k);
        if (ts) tileTrees.push(...ts);
        if (lod === 'detail') {
          const ws = city.wireChunks.get(k);
          if (ws) tileWires.push(...ws);
        }
        const ls = city.labelChunks.get(k);
        if (ls) tileLabels.push(...ls);
      }
    }

    const roadsList = Array.from(tileRoads);

    // 7. Calles en 3 capas: vereda gris clara -> asfalto gris -> líneas amarillas/blancas
    const widthFor = (t: RoadSeg['t']) =>
      t === 'trunk' ? 18 : t === 'primary' ? 15 : t === 'secondary' ? 12 : t === 'tertiary' ? 10 : 8.5;

    // Capa vereda / cordón
    if (!isNight) {
      tctx.lineCap = 'round';
      tctx.lineJoin = 'round';
      for (const t of ['residential', 'tertiary', 'secondary', 'primary', 'trunk'] as const) {
        tctx.strokeStyle = '#dde3e9';
        tctx.lineWidth = (widthFor(t) + 7) * scale;
        tctx.beginPath();
        for (const r of roadsList) {
          if (r.t !== t) continue;
          r.p.forEach(([px, py], idx) => {
            if (idx === 0) tctx.moveTo(toX(px), toY(py));
            else tctx.lineTo(toX(px), toY(py));
          });
        }
        tctx.stroke();
      }
    }

    // Capa asfalto
    tctx.lineCap = 'round';
    tctx.lineJoin = 'round';
    for (const t of ['residential', 'tertiary', 'secondary', 'primary', 'trunk'] as const) {
      tctx.strokeStyle = isNight
        ? t === 'primary' || t === 'trunk' ? '#334155' : '#253142'
        : t === 'trunk' || t === 'primary'
          ? '#4b5563'
          : '#5c6673';
      tctx.lineWidth = widthFor(t) * scale;
      tctx.beginPath();
      for (const r of roadsList) {
        if (r.t !== t) continue;
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
      }
      tctx.stroke();
    }

    // Líneas amarillas en avenidas / blancas en secundarias
    if (!isNight) {
      tctx.save();
      tctx.strokeStyle = '#fbbf24';
      tctx.lineWidth = Math.max(1, 1.5 * scale);
      tctx.setLineDash([8 * scale, 6 * scale]);
      tctx.beginPath();
      for (const r of roadsList) {
        if (r.t !== 'primary' && r.t !== 'trunk') continue;
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
      }
      tctx.stroke();
      tctx.restore();
    }

    // 8. Vías del ferrocarril
    tctx.save();
    tctx.strokeStyle = isNight ? '#475569' : '#8d6e63';
    tctx.lineWidth = Math.max(1.8, 3.2 * scale);
    tctx.setLineDash([4 * scale, 5 * scale]);
    tctx.beginPath();
    for (const rail of MAP_DATA.rails) {
      rail.forEach(([px, py], idx) => {
        if (idx === 0) tctx.moveTo(toX(px), toY(py));
        else tctx.lineTo(toX(px), toY(py));
      });
    }
    tctx.stroke();
    tctx.restore();

    // 9. Nombres de calles escritos directamente sobre el asfalto
    tctx.save();
    tctx.font = `700 ${lod === 'detail' ? 10.5 : 8.5}px system-ui, -apple-system, sans-serif`;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    for (const lbl of tileLabels) {
      if (lod === 'overview' && lbl.t === 'residential') continue;
      const lx = toX(lbl.x);
      const ly = toY(lbl.y);
      if (lx < -40 || lx > TILE_PX + 40 || ly < -40 || ly > TILE_PX + 40) continue;
      // Ajustar ángulo al achatamiento isométrico
      const isoAngle = Math.atan2(Math.sin(lbl.a) * ISO_Y, Math.cos(lbl.a));
      tctx.save();
      tctx.translate(lx, ly);
      tctx.rotate(isoAngle);
      tctx.lineWidth = 3;
      tctx.strokeStyle = isNight ? 'rgba(15,23,42,0.85)' : 'rgba(31,41,55,0.78)';
      tctx.strokeText(lbl.n, 0, 0);
      tctx.fillStyle = '#f8fafc';
      tctx.fillText(lbl.n, 0, 0);
      tctx.restore();
    }
    tctx.restore();

    // 10. Edificios + Árboles ordenados por profundidad Y (painter's algorithm)
    const drawList: { y: number; fn: () => void }[] = [];
    for (const b of tileBuildings) {
      if (b.x < minWX || b.x > maxWX || b.y < minWY || b.y > maxWY) continue;
      drawList.push({
        y: b.y + b.d * 0.4,
        fn: () => drawBuilding(tctx, b, toX, toY, scale, isNight, lod === 'detail'),
      });
    }
    for (const tr of tileTrees) {
      if (tr.x < minWX || tr.x > maxWX || tr.y < minWY || tr.y > maxWY) continue;
      drawList.push({
        y: tr.y,
        fn: () => drawTree(tctx, toX(tr.x), toY(tr.y), tr.r, tr.kind, scale, isNight),
      });
    }
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // 11. Cableado fino urbano en detalle
    if (lod === 'detail' && !isNight && tileWires.length > 0) {
      tctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
      tctx.lineWidth = 0.7;
      tctx.beginPath();
      for (const w of tileWires) {
        tctx.moveTo(toX(w.x1), toY(w.y1) - 10);
        tctx.lineTo(toX(w.x2), toY(w.y2) - 10);
      }
      tctx.stroke();
    }

    // LRU eviction
    cache.set(key, tile);
    if (cache.size > MAX_TILES) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    return tile;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (targetCamRef.current) {
        const t = targetCamRef.current;
        const c = camRef.current;
        c.x += (t.x - c.x) * Math.min(1, dt * 6);
        c.y += (t.y - c.y) * Math.min(1, dt * 6);
        c.zoom += (t.zoom - c.zoom) * Math.min(1, dt * 6);
        if (Math.hypot(t.x - c.x, t.y - c.y) < 1 && Math.abs(t.zoom - c.zoom) < 0.005) {
          targetCamRef.current = null;
        }
      }

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cam = camRef.current;
      const isNight = heatmap === 'alumbrado';
      const lod: 'overview' | 'detail' = cam.zoom >= 0.56 ? 'detail' : 'overview';
      const tileScale = lod === 'detail' ? 1.25 : 0.42;
      const worldTileW = TILE_PX / tileScale;
      const screenTileW = worldTileW * cam.zoom;

      // Fondo
      ctx.fillStyle = isNight ? '#111d29' : '#94d577';
      ctx.fillRect(0, 0, w, h);

      // Dibujar tiles visibles
      const minWX = cam.x - w / 2 / cam.zoom;
      const maxWX = cam.x + w / 2 / cam.zoom;
      const minIsoY = cam.y - h / 2 / cam.zoom;
      const maxIsoY = cam.y + h / 2 / cam.zoom;

      const tMinX = Math.floor(minWX / worldTileW);
      const tMaxX = Math.floor(maxWX / worldTileW);
      const tMinY = Math.floor(minIsoY / worldTileW);
      const tMaxY = Math.floor(maxIsoY / worldTileW);

      for (let tx = tMinX; tx <= tMaxX; tx++) {
        for (let ty = tMinY; ty <= tMaxY; ty++) {
          const tile = getOrRenderTile(lod, tx, ty, isNight);
          const sx = (tx * worldTileW - cam.x) * cam.zoom + w / 2;
          const sy = (ty * worldTileW - cam.y) * cam.zoom + h / 2;
          ctx.drawImage(tile, Math.floor(sx), Math.floor(sy), Math.ceil(screenTileW + 1), Math.ceil(screenTileW + 1));
        }
      }

      // Halos cálidos nocturnos en capa Alumbrado
      if (isNight) {
        for (const b of barrios) {
          const { sx, sy } = toScreen(b.x, b.y, w, h);
          const rad = b.radius * cam.zoom * 1.15;
          const intensity = 0.14 + (b.lightingPct / 100) * 0.48;
          const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          grad.addColorStop(0, `rgba(253, 224, 71, ${intensity})`);
          grad.addColorStop(0.6, `rgba(250, 204, 21, ${intensity * 0.38})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Autos y colectivos circulando sobre avenidas
      for (const car of carsRef.current) {
        car.progress += dt * car.speed * car.dir;
        if (car.progress > 1) car.progress = 0;
        if (car.progress < 0) car.progress = 1;
        const pts = car.seg.p;
        const fIdx = car.progress * (pts.length - 1);
        const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
        const frac = fIdx - i0;
        const p0 = pts[i0];
        const p1 = pts[i0 + 1];
        const wx = p0[0] + (p1[0] - p0[0]) * frac;
        const wy = p0[1] + (p1[1] - p0[1]) * frac;
        const { sx, sy } = toScreen(wx, wy, w, h);
        if (sx < -15 || sx > w + 15 || sy < -15 || sy > h + 15) continue;
        const angle = Math.atan2((p1[1] - p0[1]) * ISO_Y, p1[0] - p0[0]);
        const cw = Math.max(4.8, (car.isBus ? 11.5 : 6.6) * cam.zoom);
        const ch = Math.max(3.2, (car.isBus ? 5.6 : 3.8) * cam.zoom);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);
        ctx.fillStyle = isNight ? '#fef08a' : car.color;
        ctx.strokeStyle = 'rgba(15,23,42,0.72)';
        ctx.lineWidth = 0.9;
        ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
        ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
        ctx.restore();
      }

      // Capas de mapa de calor (excepto alumbrado que es nocturno)
      if ((heatmap !== 'none' && heatmap !== 'alumbrado') || selectingBarrioFor) {
        for (const b of barrios) {
          const { sx, sy } = toScreen(b.x, b.y, w, h);
          const rad = b.radius * cam.zoom * 0.9;
          if (heatmap !== 'none' && heatmap !== 'alumbrado') {
            const hc = heatColor(heatmap, b);
            ctx.fillStyle = hc.color;
            ctx.beginPath();
            ctx.arc(sx, sy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = hc.color.replace(/0\.\d+\)/, '0.85)');
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(hc.value)}%`, sx, sy + 24);
          } else if (selectingBarrioFor) {
            ctx.fillStyle = 'rgba(79,179,255,0.22)';
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(sx, sy, rad * 0.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Cajas compartidas para evitar cualquier solapamiento entre barrios y píldoras POI
      const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];

      // Etiquetas de barrios (prioridad alta)
      for (const b of barrios) {
        const { sx, sy } = toScreen(b.x, b.y, w, h);
        if (sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40) continue;
        const badgeColor = b.approval >= 60 ? '#16a34a' : b.approval >= 45 ? '#d97706' : '#dc2626';
        ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
        const label = `${b.name.toUpperCase()} · ${Math.round(b.approval)}%`;
        const tw = ctx.measureText(label).width + 16;
        const bx1 = sx - tw / 2;
        const by1 = sy - 10;
        placedBoxes.push({ x1: bx1 - 4, y1: by1 - 3, x2: bx1 + tw + 4, y2: by1 + 23 });

        ctx.fillStyle = selectingBarrioFor ? 'rgba(79,179,255,0.95)' : 'rgba(27,36,51,0.92)';
        ctx.strokeStyle = selectingBarrioFor ? '#e0f2fe' : badgeColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(bx1, by1, tw, 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = selectingBarrioFor ? '#0f172a' : '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, sy + 0.5);
      }

      // Etiquetas de POIs tipo píldora blanca con puntito de color (sin pisar barrios ni otras píldoras)
      if (cam.zoom >= 0.48) {
        for (const lm of MAP_LANDMARKS) {
          if (lm.kind === 'comercio' && cam.zoom < 0.72) continue;
          if (lm.kind === 'escuela' && cam.zoom < 0.65) continue;
          const { sx, sy } = toScreen(lm.x, lm.y, w, h);
          if (sx < -100 || sx > w + 100 || sy < -40 || sy > h + 40) continue;

          ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
          const tw = ctx.measureText(lm.name).width;
          const pw = tw + 22;
          const ph = 20;
          const bx1 = sx - pw / 2;
          const by1 = sy - (lm.kind === 'hospital' || lm.kind === 'muni' || lm.kind === 'concejo' ? 48 : 26);
          const bx2 = bx1 + pw;
          const by2 = by1 + ph;

          const overlaps = placedBoxes.some(
            (r) => !(bx2 < r.x1 || bx1 > r.x2 || by2 < r.y1 || by1 > r.y2)
          );
          if (overlaps) continue;
          placedBoxes.push({ x1: bx1 - 4, y1: by1 - 2, x2: bx2 + 4, y2: by2 + 2 });

          ctx.fillStyle = isNight ? 'rgba(27,36,51,0.94)' : 'rgba(255,255,255,0.96)';
          ctx.strokeStyle = isNight ? 'rgba(148,163,184,0.4)' : 'rgba(15,23,42,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx1, by1, pw, ph, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = lm.color;
          ctx.beginPath();
          ctx.arc(bx1 + 10, by1 + ph / 2, 3.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isNight ? '#f8fafc' : '#1e293b';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(lm.name, bx1 + 17, by1 + ph / 2 + 0.5);
        }
      }

      // Obras en curso / listas
      for (const wrk of works) {
        if (wrk.status === 'inaugurada') continue;
        const { sx, sy } = toScreen(wrk.x, wrk.y, w, h);
        ctx.fillStyle = wrk.status === 'lista_inaugurar' ? '#22c55e' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wrk.emoji, sx, sy + 0.5);
      }

      // Pines interactivos de reclamos y emergencias
      const pulse = (Math.sin(ts / 260) + 1) / 2;
      for (const c of claims) {
        if (c.resolved) continue;
        const { sx, sy } = toScreen(c.x, c.y, w, h);
        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
        const pinColor =
          c.isEmergency || c.urgency === 'emergencia'
            ? '#ef4444'
            : c.urgency === 'critico'
              ? '#f97316'
              : c.urgency === 'amarillo'
                ? '#eab308'
                : '#2563eb';

        if (c.isEmergency || c.urgency === 'critico') {
          ctx.strokeStyle = pinColor;
          ctx.globalAlpha = 0.7 - pulse * 0.45;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(sx, sy, 15 + pulse * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = pinColor;
        ctx.beginPath();
        ctx.arc(sx, sy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.font = '14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.icon, sx, sy + 0.5);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [barrios, claims, works, heatmap, selectingBarrioFor]);

  // Multi-touch: paneo con 1 dedo + pinch-to-zoom con 2 dedos
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    targetCamRef.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragRef.current = { moved: false, startX: e.clientX, startY: e.clientY };
      setCursorHint('grabbing');
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prev = pointersRef.current.get(e.pointerId);

    if (prev && pointersRef.current.size === 2) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDistRef.current && dist > 10) {
        const factor = dist / lastPinchDistRef.current;
        camRef.current.zoom = Math.max(0.24, Math.min(2.2, camRef.current.zoom * factor));
        clampCamera();
      }
      lastPinchDistRef.current = dist;
      dragRef.current.moved = true;
      return;
    }

    if (prev && pointersRef.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 6) {
        dragRef.current.moved = true;
      }
      camRef.current.x -= dx / camRef.current.zoom;
      camRef.current.y -= dy / camRef.current.zoom;
      clampCamera();
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const hitClaim = claims.some((c) => {
      const p = toScreen(c.x, c.y, rect.width, rect.height);
      return Math.hypot(p.sx - sx, p.sy - sy) < 20;
    });
    const hitBarrio = barrios.some((b) => {
      const p = toScreen(b.x, b.y, rect.width, rect.height);
      return Math.abs(p.sx - sx) < 66 && Math.abs(p.sy - sy) < 16;
    });
    setCursorHint(hitClaim || hitBarrio || selectingBarrioFor ? 'pointer' : 'grab');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasSingleTap = pointersRef.current.size === 1 && !dragRef.current.moved;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) lastPinchDistRef.current = null;
    if (pointersRef.current.size === 0) setCursorHint('grab');
    if (!wasSingleTap) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (selectingBarrioFor) {
      let best: Barrio | null = null;
      let bestDist = Infinity;
      for (const b of barrios) {
        const p = toScreen(b.x, b.y, rect.width, rect.height);
        const d = Math.hypot(p.sx - sx, p.sy - sy);
        if (d < bestDist) { bestDist = d; best = b; }
      }
      if (best) onSelectBarrio(best);
      return;
    }

    for (const c of claims) {
      const p = toScreen(c.x, c.y, rect.width, rect.height);
      if (Math.hypot(p.sx - sx, p.sy - sy) < 22) {
        onSelectClaim(c);
        return;
      }
    }

    for (const b of barrios) {
      const p = toScreen(b.x, b.y, rect.width, rect.height);
      if (Math.abs(p.sx - sx) < 70 && Math.abs(p.sy - sy) < 18) {
        onSelectBarrio(b);
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    targetCamRef.current = null;
    const factor = e.deltaY < 0 ? 1.16 : 0.86;
    camRef.current.zoom *= factor;
    clampCamera();
  };

  const zoomBy = (mult: number) => {
    targetCamRef.current = {
      x: camRef.current.x,
      y: camRef.current.y,
      zoom: Math.max(0.24, Math.min(2.2, camRef.current.zoom * mult)),
    };
  };

  const recenter = () => {
    targetCamRef.current = { x: 0, y: 10, zoom: isMobile ? 0.74 : 0.86 };
  };

  return (
    <div className="relative w-full h-full select-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        style={{ cursor: cursorHint }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      />

      {selectingBarrioFor && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-[#4fb3ff] text-slate-950 font-semibold text-xs shadow-lg border border-sky-200 pointer-events-none whitespace-nowrap">
          Tocá un barrio: {selectingBarrioFor}
        </div>
      )}

      {/* Controles de zoom cómodos para celular */}
      <div className="absolute bottom-[74px] right-2.5 sm:right-3 z-10 flex flex-col gap-1.5">
        <button
          onClick={() => zoomBy(1.28)}
          className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg"
          aria-label="Acercar mapa"
        >
          <Plus size={16} />
        </button>
        <button
          onClick={() => zoomBy(0.78)}
          className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg"
          aria-label="Alejar mapa"
        >
          <Minus size={16} />
        </button>
        <button
          onClick={recenter}
          className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg"
          aria-label="Centrar en Plaza San Martín"
        >
          <Crosshair size={16} />
        </button>
      </div>

      {/* Leyenda del mapa de calor */}
      {heatmap !== 'none' && (
        <div className="absolute bottom-[74px] left-2.5 sm:left-3 z-10 px-2.5 py-1 rounded-full bg-[#1b2433]/92 border border-slate-400/30 text-[10.5px] text-slate-100 flex items-center gap-1.5 shadow-lg">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          <span>Pocos</span>
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>Muchos</span>
        </div>
      )}
    </div>
  );
};
