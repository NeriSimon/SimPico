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
  pavedBarrioIds: string[];
  heatmap: HeatmapLayerId;
  focusTarget: { x: number; y: number; zoom?: number; ts: number } | null;
  placingWorkLabel?: string | null;
  onSelectClaim: (claim: Claim) => void;
  onSelectBarrio: (barrio: Barrio) => void;
  onSelectWork?: (work: WorkOrder) => void;
  onPlaceWorkAt?: (wx: number, wy: number) => void;
}

const ISO_Y = 0.68;
const TILE_PX = 512;
const MAX_TILES = 48;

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

function drawPoly(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  stroke?: string,
  lineWidth = 0.7
) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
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
  const cosA = Math.cos(b.angle);
  const sinA = Math.sin(b.angle);
  const hw = b.w * 0.5;
  const hd = b.d * 0.5;
  const sh = Math.max(2.5, b.h * scale * 0.62);

  // Transforma punto local (u, v) del edificio a coordenadas de tile (con elevación opcional z)
  const pt = (u: number, v: number, z = 0): [number, number] => {
    const wx = b.x + u * cosA - v * sinA;
    const wy = b.y + u * sinA + v * cosA;
    return [toX(wx), toY(wy) - z];
  };

  // Base de las 4 esquinas reales rotadas
  const b0 = pt(-hw, -hd);
  const b1 = pt(hw, -hd);
  const b2 = pt(hw, hd);
  const b3 = pt(-hw, hd);

  // Playa de maniobras de hormigón bajo galpones industriales / patio bajo escuelas y hospitales
  if (detailed && !isNight && b.hasYardPatio) {
    const yp = b.style === 'warehouse' ? 7 : 3.5;
    const p0 = pt(-hw - yp, -hd - yp);
    const p1 = pt(hw + yp, -hd - yp);
    const p2 = pt(hw + yp, hd + yp);
    const p3 = pt(-hw - yp, hd + yp);
    drawPoly(
      ctx,
      [p0, p1, p2, p3],
      b.style === 'warehouse' ? 'rgba(216, 211, 200, 0.9)' : 'rgba(232, 228, 218, 0.75)',
      b.style === 'warehouse' ? 'rgba(100, 116, 139, 0.35)' : 'rgba(100, 116, 139, 0.18)',
      0.8
    );
  }

  // Sombra proyectada alineada al polígono real
  if (!isNight) {
    const sOffX = Math.max(2, b.h * scale * 0.25);
    const sOffY = Math.max(1.5, b.h * scale * 0.2);
    drawPoly(
      ctx,
      [
        [b0[0] + sOffX, b0[1] + sOffY],
        [b1[0] + sOffX, b1[1] + sOffY],
        [b2[0] + sOffX, b2[1] + sOffY],
        [b3[0] + sOffX, b3[1] + sOffY],
      ],
      'rgba(24, 44, 28, 0.22)'
    );
  }

  // Piletita celeste rotada en el patio trasero de algunas casas
  if (detailed && b.hasPool && !isNight) {
    const pw = Math.min(7, b.w * 0.35);
    const pd = Math.min(4.5, b.d * 0.32);
    const pu = hw + 3.5;
    drawPoly(
      ctx,
      [pt(pu, -pd), pt(pu + pw, -pd), pt(pu + pw, pd), pt(pu, pd)],
      '#38bdf8',
      '#e5e7eb',
      1.2
    );
  }

  // 4 esquinas del techo (extruidas hacia arriba sh)
  const t0 = pt(-hw, -hd, sh);
  const t1 = pt(hw, -hd, sh);
  const t2 = pt(hw, hd, sh);
  const t3 = pt(-hw, hd, sh);

  const wallLight = isNight ? '#1e293b' : b.wallColor;
  const wallDark = isNight ? '#131b29' : b.sideColor;
  const outline = isNight ? 'rgba(15,23,42,0.75)' : 'rgba(55,65,81,0.28)';
  const baseArr = [b0, b1, b2, b3];
  const topArr = [t0, t1, t2, t3];

  // Dibujar solo las 2 caras visibles (las que miran hacia abajo / pantalla)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const cross = (baseArr[j][0] - baseArr[i][0]);
    if (cross < 0) {
      const shade = i % 2 === 0 ? wallLight : wallDark;
      drawPoly(ctx, [baseArr[i], baseArr[j], topArr[j], topArr[i]], shade, outline, 0.55);

      // Detalle de fachadas: portón en galpones, ventanas en edificios/casas
      if (detailed) {
        const edgeLen = Math.hypot(baseArr[j][0] - baseArr[i][0], baseArr[j][1] - baseArr[i][1]);
        if (b.style === 'warehouse' && edgeLen >= 10) {
          // Zócalo inferior gris hormigón
          const zH = sh * 0.25;
          const lerp = (a: [number, number], c: [number, number], t: number): [number, number] => [
            a[0] + (c[0] - a[0]) * t,
            a[1] + (c[1] - a[1]) * t,
          ];
          drawPoly(
            ctx,
            [baseArr[i], baseArr[j], lerp(baseArr[j], topArr[j], 0.25), lerp(baseArr[i], topArr[i], 0.25)],
            isNight ? '#1e293b' : '#b8b2a6'
          );
          // Portón corredizo metálico grande
          const gA = lerp(baseArr[i], baseArr[j], 0.3);
          const gB = lerp(baseArr[i], baseArr[j], 0.72);
          const gC = [gB[0], gB[1] - sh * 0.68] as [number, number];
          const gD = [gA[0], gA[1] - sh * 0.68] as [number, number];
          drawPoly(ctx, [gA, gB, gC, gD], isNight ? '#0f172a' : '#475569', '#1e293b', 0.8);
          if (zH > 1.5 && !isNight) {
            ctx.strokeStyle = 'rgba(203,213,225,0.45)';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(gA[0], gA[1] - sh * 0.34);
            ctx.lineTo(gB[0], gB[1] - sh * 0.34);
            ctx.stroke();
          }
        } else if (
          (b.style === 'apartment' || b.style === 'hospital' || b.style === 'school' || b.style === 'civic') &&
          edgeLen >= 10
        ) {
          const cols = Math.max(2, Math.min(5, Math.floor(edgeLen / 6.5)));
          const rows = Math.max(1, Math.min(5, Math.floor(sh / 5.5)));
          ctx.fillStyle = isNight ? 'rgba(253,224,71,0.82)' : '#3b526b';
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const t = (c + 0.5) / cols;
              const wx = baseArr[i][0] + (baseArr[j][0] - baseArr[i][0]) * t;
              const wy = baseArr[i][1] + (baseArr[j][1] - baseArr[i][1]) * t - (r + 0.45) * (sh / (rows + 0.25));
              ctx.fillRect(wx - 1.5, wy - 1.5, 3, 2.6);
            }
          }
        }
      }
    }
  }

  // TECHO según estilo arquitectónico
  const roof = isNight ? '#2a374b' : b.roofColor;

  if (b.style === 'warehouse') {
    if (b.warehouseVariant === 'arched') {
      // Galpón PARABÓLICO / tinglado curvo auténtico pampeano
      const ridgeH = sh + Math.max(4, hd * scale * 0.42);
      const rLeft = pt(-hw, 0, ridgeH);
      const rRight = pt(hw, 0, ridgeH);
      const midFront = [(t3[0] + t2[0]) / 2, (t3[1] + t2[1]) / 2] as [number, number];
      const midBack = [(t0[0] + t1[0]) / 2, (t0[1] + t1[1]) / 2] as [number, number];

      // Gradiente metálico cilíndrico de chapa zinc
      const grad = ctx.createLinearGradient(midBack[0], midBack[1] - 4, midFront[0], midFront[1] + 2);
      if (isNight) {
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(0.5, '#334155');
        grad.addColorStop(1, '#1f2937');
      } else {
        grad.addColorStop(0, '#9fb0c1');
        grad.addColorStop(0.45, '#f2f6fa');
        grad.addColorStop(0.75, '#cad6e2');
        grad.addColorStop(1, '#7f93a8');
      }

      ctx.beginPath();
      ctx.moveTo(t0[0], t0[1]);
      ctx.lineTo(t1[0], t1[1]);
      ctx.quadraticCurveTo(rRight[0], rRight[1] - 2, t2[0], t2[1]);
      ctx.lineTo(t3[0], t3[1]);
      ctx.quadraticCurveTo(rLeft[0], rLeft[1] - 2, t0[0], t0[1]);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Costillas de chapa acanalada y tragaluces celestes
      if (detailed) {
        const ribs = Math.max(4, Math.min(14, Math.floor(b.w / 5)));
        ctx.strokeStyle = isNight ? 'rgba(148,163,184,0.18)' : 'rgba(71,85,105,0.28)';
        ctx.lineWidth = 0.7;
        for (let k = 1; k < ribs; k++) {
          const u = -hw + (b.w * k) / ribs;
          const a = pt(u, -hd, sh);
          const c = pt(u, hd, sh);
          const peak = pt(u, 0, ridgeH);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.quadraticCurveTo(peak[0], peak[1] - 2, c[0], c[1]);
          ctx.stroke();
        }
        // Chapas traslúcidas celestes
        if (!isNight && ribs >= 6) {
          for (const frac of [0.3, 0.7]) {
            const u = -hw + b.w * frac;
            const s1 = pt(u - 1.5, -hd * 0.55, sh + (ridgeH - sh) * 0.72);
            const s2 = pt(u + 1.5, -hd * 0.55, sh + (ridgeH - sh) * 0.72);
            const s3 = pt(u + 1.5, hd * 0.55, sh + (ridgeH - sh) * 0.72);
            const s4 = pt(u - 1.5, hd * 0.55, sh + (ridgeH - sh) * 0.72);
            drawPoly(ctx, [s1, s2, s3, s4], 'rgba(125,211,252,0.55)');
          }
        }
      }
    } else {
      // Nave industrial a DOS AGUAS con chapa acanalada, cumbrera blanca y tragaluces
      const ridgeH = sh + Math.max(4, hd * scale * 0.36);
      const r0 = pt(-hw, 0, ridgeH);
      const r1 = pt(hw, 0, ridgeH);
      drawPoly(ctx, [t0, t1, r1, r0], roof, outline, 0.6);
      drawPoly(ctx, [r0, r1, t2, t3], isNight ? '#1f2937' : shadeHex(b.roofColor, 0.84), outline, 0.6);
      ctx.strokeStyle = isNight ? 'rgba(203,213,225,0.2)' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(r0[0], r0[1]);
      ctx.lineTo(r1[0], r1[1]);
      ctx.stroke();

      if (detailed && !isNight) {
        const ribs = Math.max(4, Math.min(12, Math.floor(b.w / 6)));
        ctx.strokeStyle = 'rgba(51,65,85,0.22)';
        ctx.lineWidth = 0.6;
        for (let k = 1; k < ribs; k++) {
          const u = -hw + (b.w * k) / ribs;
          const a = pt(u, -hd, sh);
          const m = pt(u, 0, ridgeH);
          const c = pt(u, hd, sh);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(m[0], m[1]);
          ctx.lineTo(c[0], c[1]);
          ctx.stroke();
        }
      }
    }

    // Silos metálicos agroindustriales junto a galpones grandes de la traza ferroviaria / Parque Industrial
    if (detailed && b.hasSilos) {
      for (const sIdx of [0, 1]) {
        const sCenter = pt(hw + 7, -hd + 8 + sIdx * 13);
        const sr = Math.max(4.5, 5.4 * scale);
        const sHeight = Math.max(10, 14 * scale);
        ctx.fillStyle = isNight ? '#334155' : '#cbd5e1';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.8;
        ctx.fillRect(sCenter[0] - sr, sCenter[1] - sHeight, sr * 2, sHeight);
        ctx.strokeRect(sCenter[0] - sr, sCenter[1] - sHeight, sr * 2, sHeight);
        // Techo cónico brillante del silo
        ctx.beginPath();
        ctx.moveTo(sCenter[0] - sr - 0.8, sCenter[1] - sHeight);
        ctx.lineTo(sCenter[0], sCenter[1] - sHeight - sr * 1.15);
        ctx.lineTo(sCenter[0] + sr + 0.8, sCenter[1] - sHeight);
        ctx.closePath();
        ctx.fillStyle = isNight ? '#475569' : '#f1f5f9';
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (b.style === 'gable_house') {
    // Casa a dos aguas REAL rotada siguiendo el eje largo de la cuadra
    const ridgeH = sh + Math.max(2.6, Math.min(8, hd * scale * 0.45));
    const r0 = pt(-hw, 0, ridgeH);
    const r1 = pt(hw, 0, ridgeH);
    drawPoly(ctx, [t0, t1, r1, r0], roof, outline, 0.55);
    drawPoly(ctx, [r0, r1, t2, t3], isNight ? '#1f2937' : shadeHex(b.roofColor, 0.82), outline, 0.55);
    // Cumbrera iluminada
    ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(r0[0], r0[1]);
    ctx.lineTo(r1[0], r1[1]);
    ctx.stroke();
  } else {
    // Techo plano (terraza, edificio, hospital, escuela, cívico)
    drawPoly(ctx, [t0, t1, t2, t3], roof, outline, 0.6);

    if (detailed && b.style !== 'hospital') {
      const m = Math.min(2.2, Math.min(hw, hd) * 0.25);
      drawPoly(
        ctx,
        [pt(-hw + m, -hd + m, sh), pt(hw - m, -hd + m, sh), pt(hw - m, hd - m, sh), pt(-hw + m, hd - m, sh)],
        isNight ? '#1e293b' : shadeHex(b.roofColor, 0.92)
      );
    }

    // Cruz roja orientada en Hospital y CAPS
    if (b.style === 'hospital') {
      const cr = Math.max(4.5, Math.min(hw, hd) * 0.52);
      const ct = cr * 0.36;
      drawPoly(ctx, [pt(-cr, -ct, sh), pt(cr, -ct, sh), pt(cr, ct, sh), pt(-cr, ct, sh)], '#ef4444');
      drawPoly(ctx, [pt(-ct, -cr, sh), pt(ct, -cr, sh), pt(ct, cr, sh), pt(-ct, cr, sh)], '#ef4444');
    }

    // Bandera argentina en el mástil de edificios cívicos (Municipalidad / Concejo)
    if (detailed && b.style === 'civic') {
      const mast = pt(0, 0, sh);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mast[0], mast[1]);
      ctx.lineTo(mast[0], mast[1] - 13);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(mast[0], mast[1] - 13, 9, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mast[0], mast[1] - 11, 9, 2);
    }

    // Tanque de agua celeste en terrazas y departamentos
    if (detailed && b.hasTank && b.w >= 9) {
      const tk = pt(hw * 0.48, -hd * 0.35, sh);
      const tw = Math.max(2.6, 3.3 * scale);
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 0.6;
      ctx.fillRect(tk[0] - tw / 2, tk[1] - tw, tw, tw * 1.15);
      ctx.strokeRect(tk[0] - tw / 2, tk[1] - tw, tw, tw * 1.15);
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
  const rad = Math.max(2.4, r * scale);
  if (rad < 2) return;
  ctx.fillStyle = isNight ? 'rgba(0,0,0,0.28)' : 'rgba(20, 48, 24, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + rad * 0.22, y + rad * 0.32, rad * 0.9, rad * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isNight ? '#1f2937' : '#6b4c35';
  ctx.fillRect(x - rad * 0.16, y - rad * 0.1, rad * 0.32, rad * 0.5);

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
    ctx.moveTo(x, y - rad * 1.4);
    ctx.lineTo(x + rad * 0.8, y + rad * 0.1);
    ctx.lineTo(x - rad * 0.8, y + rad * 0.1);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y - rad * 0.42, rad * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x - rad * 0.22, y - rad * 0.68, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const IsometricMap: React.FC<IsometricMapProps> = ({
  barrios,
  claims,
  works,
  pavedBarrioIds,
  heatmap,
  focusTarget,
  placingWorkLabel,
  onSelectClaim,
  onSelectBarrio,
  onSelectWork,
  onPlaceWorkAt,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cityRef = useRef(getBuiltCity());
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  const camRef = useRef({ x: 0, y: 10, zoom: isMobile ? 0.72 : 0.84 });
  const targetCamRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);
  const dragRef = useRef<{ moved: boolean; startX: number; startY: number }>({
    moved: false,
    startX: 0,
    startY: 0,
  });

  const tileCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const pavedKeyRef = useRef<string>('');
  const [cursorHint, setCursorHint] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  // Invalidar caché si se asfaltó un barrio nuevo
  useEffect(() => {
    const nextKey = [...pavedBarrioIds].sort().join(',');
    if (nextKey !== pavedKeyRef.current) {
      pavedKeyRef.current = nextKey;
      tileCacheRef.current.clear();
    }
  }, [pavedBarrioIds]);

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
      zoom: focusTarget.zoom ?? Math.max(camRef.current.zoom, isMobile ? 0.82 : 0.94),
    };
  }, [focusTarget, isMobile]);

  const toScreen = (wx: number, wy: number, w: number, h: number) => {
    const cam = camRef.current;
    return {
      sx: (wx - cam.x) * cam.zoom + w / 2,
      sy: (wy * ISO_Y - cam.y) * cam.zoom + h / 2,
    };
  };

  const toWorld = (sx: number, sy: number, w: number, h: number) => {
    const cam = camRef.current;
    return {
      wx: (sx - w / 2) / cam.zoom + cam.x,
      wy: ((sy - h / 2) / cam.zoom + cam.y) / ISO_Y,
    };
  };

  const clampCamera = () => {
    const c = camRef.current;
    c.x = Math.max(-2800, Math.min(5800, c.x));
    c.y = Math.max(-2100, Math.min(3400, c.y));
    c.zoom = Math.max(0.24, Math.min(2.2, c.zoom));
  };

  const isRoadAsphaltNow = (r: RoadSeg): boolean => {
    if (r.s === 'asphalt') return true;
    if (pavedBarrioIds.length === 0) return false;
    const mid = r.p[Math.floor(r.p.length / 2)];
    for (const id of pavedBarrioIds) {
      const b = barrios.find((x) => x.id === id);
      if (b && Math.hypot(mid[0] - b.x, mid[1] - b.y) < b.radius) return true;
    }
    return false;
  };

  const getOrRenderTile = (lod: 'overview' | 'detail', tx: number, ty: number, isNight: boolean): HTMLCanvasElement => {
    const key = `${lod}_${isNight ? 'n' : 'd'}_${tx}_${ty}`;
    const cache = tileCacheRef.current;
    const hit = cache.get(key);
    if (hit) {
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

    // 1. Fondo pasto diurno vibrante estilo MuniSim
    tctx.fillStyle = isNight ? '#111d29' : '#94d577';
    tctx.fillRect(0, 0, TILE_PX, TILE_PX);

    // 2. Plazas y parques reales con caminos beige (sin parche gris industrial)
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
      tctx.lineWidth = 1.4;
      tctx.stroke();

      if (lod === 'detail' && !isNight && poly.length >= 4) {
        cx /= poly.length;
        cy /= poly.length;
        tctx.strokeStyle = '#e7dec8';
        tctx.lineWidth = 5;
        tctx.beginPath();
        // Senderos radiales / diagonales desde las esquinas hacia el centro
        const stepP = Math.max(1, Math.floor(poly.length / 4));
        for (let pi = 0; pi < poly.length; pi += stepP) {
          tctx.moveTo(toX(poly[pi][0]), toY(poly[pi][1]));
          tctx.lineTo(toX(cx), toY(cy));
        }
        tctx.stroke();
        // Explanada circular central en la plaza
        tctx.fillStyle = '#efe6d2';
        tctx.beginPath();
        tctx.arc(toX(cx), toY(cy), 8 * scale, 0, Math.PI * 2);
        tctx.fill();
      }
    }

    // 3. Canchas deportivas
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
        tctx.beginPath();
        tctx.arc(toX((minX + maxX) / 2), toY((minY + maxY) / 2), Math.max(4, (maxX - minX) * scale * 0.14), 0, Math.PI * 2);
        tctx.stroke();
      }
    }

    // 4. Agua real (Laguna Delfín Pérez)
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

    // 5. Pistas del aeropuerto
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

    const city = cityRef.current;
    const cs = city.chunkSize;
    const cMinX = Math.floor(minWX / cs);
    const cMaxX = Math.floor(maxWX / cs);
    const cMinY = Math.floor(minWY / cs);
    const cMaxY = Math.floor(maxWY / cs);

    const tileRoads = new Set<RoadSeg>();
    const tileBuildings: CityBuilding[] = [];
    const tileTrees = [];
    const tileLabels = [];

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cy = cMinY; cy <= cMaxY; cy++) {
        const k = `${cx}_${cy}`;
        city.roadChunks.get(k)?.forEach((r) => tileRoads.add(r));
        const bs = city.buildingChunks.get(k);
        if (bs) tileBuildings.push(...bs);
        const ts = city.treeChunks.get(k);
        if (ts) tileTrees.push(...ts);
        const ls = city.labelChunks.get(k);
        if (ls) tileLabels.push(...ls);
      }
    }

    const asphaltRoads: RoadSeg[] = [];
    const dirtRoads: RoadSeg[] = [];
    tileRoads.forEach((r) => {
      if (isRoadAsphaltNow(r)) asphaltRoads.push(r);
      else dirtRoads.push(r);
    });

    const widthFor = (t: RoadSeg['t']) =>
      t === 'trunk' ? 18 : t === 'primary' ? 15 : t === 'secondary' ? 12 : t === 'tertiary' ? 10 : 8.5;

    tctx.lineCap = 'round';
    tctx.lineJoin = 'round';

    // 6A. CALLES DE TIERRA (ocre/tierra pampeana, SIN vereda de cemento)
    if (dirtRoads.length > 0) {
      // Borde polvoriento
      tctx.strokeStyle = isNight ? '#3d3024' : '#b28c5e';
      for (const r of dirtRoads) {
        tctx.lineWidth = (widthFor(r.t) + 2.5) * scale;
        tctx.beginPath();
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
        tctx.stroke();
      }
      // Calzada de tierra ocre
      tctx.strokeStyle = isNight ? '#504031' : '#cfa97a';
      for (const r of dirtRoads) {
        tctx.lineWidth = widthFor(r.t) * scale;
        tctx.beginPath();
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
        tctx.stroke();
      }
      // Huellas sutiles
      if (!isNight && lod === 'detail') {
        tctx.save();
        tctx.strokeStyle = 'rgba(155,116,71,0.35)';
        tctx.lineWidth = 1.4;
        tctx.setLineDash([7, 8]);
        for (const r of dirtRoads) {
          tctx.beginPath();
          r.p.forEach(([px, py], idx) => {
            if (idx === 0) tctx.moveTo(toX(px), toY(py));
            else tctx.lineTo(toX(px), toY(py));
          });
          tctx.stroke();
        }
        tctx.restore();
      }
    }

    // 6B. CALLES DE ASFALTO (vereda gris clara + asfalto gris oscuro + líneas amarillas)
    if (!isNight) {
      for (const t of ['residential', 'tertiary', 'secondary', 'primary', 'trunk'] as const) {
        tctx.strokeStyle = '#dde3e9';
        tctx.lineWidth = (widthFor(t) + 7) * scale;
        tctx.beginPath();
        for (const r of asphaltRoads) {
          if (r.t !== t) continue;
          r.p.forEach(([px, py], idx) => {
            if (idx === 0) tctx.moveTo(toX(px), toY(py));
            else tctx.lineTo(toX(px), toY(py));
          });
        }
        tctx.stroke();
      }
    }

    for (const t of ['residential', 'tertiary', 'secondary', 'primary', 'trunk'] as const) {
      tctx.strokeStyle = isNight
        ? t === 'primary' || t === 'trunk' ? '#334155' : '#253142'
        : t === 'trunk' || t === 'primary' ? '#4b5563' : '#5c6673';
      tctx.lineWidth = widthFor(t) * scale;
      tctx.beginPath();
      for (const r of asphaltRoads) {
        if (r.t !== t) continue;
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
      }
      tctx.stroke();
    }

    if (!isNight) {
      tctx.save();
      tctx.strokeStyle = '#fbbf24';
      tctx.lineWidth = Math.max(1, 1.5 * scale);
      tctx.setLineDash([8 * scale, 6 * scale]);
      tctx.beginPath();
      for (const r of asphaltRoads) {
        if (r.t !== 'primary' && r.t !== 'trunk') continue;
        r.p.forEach(([px, py], idx) => {
          if (idx === 0) tctx.moveTo(toX(px), toY(py));
          else tctx.lineTo(toX(px), toY(py));
        });
      }
      tctx.stroke();
      tctx.restore();
    }

    // 7. Vías del ferrocarril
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

    // 8. Edificios reales (Overture + Públicos OSM) y árboles ordenados por Y
    // (Los nombres de calles se dibujan en la capa vectorial nítida por encima de los tiles)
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
      const lod: 'overview' | 'detail' = cam.zoom >= 0.54 ? 'detail' : 'overview';
      const tileScale = lod === 'detail' ? 1.25 : 0.42;
      const worldTileW = TILE_PX / tileScale;
      const screenTileW = worldTileW * cam.zoom;

      ctx.fillStyle = isNight ? '#111d29' : '#94d577';
      ctx.fillRect(0, 0, w, h);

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

      // Autos y colectivos rotados según la dirección real de cada calle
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

      // Capas de mapa de calor con polígonos oficiales exactos de General Pico (admin_level=9)
      if (heatmap !== 'none' && heatmap !== 'alumbrado') {
        const barrioPolys = MAP_DATA.barrioPolys || [];
        for (const b of barrios) {
          const hc = heatColor(heatmap, b);
          const wantedNames = (b.osmPolyNames && b.osmPolyNames.length > 0 ? b.osmPolyNames : [b.name]).map((n) =>
            n.toLowerCase()
          );
          const matches = barrioPolys.filter((p) => wantedNames.includes(p.name.toLowerCase()));
          if (matches.length > 0) {
            ctx.fillStyle = hc.color;
            ctx.strokeStyle = hc.color.replace(/0\.\d+\)/, '0.88)');
            ctx.lineWidth = 2;
            for (const match of matches) {
              for (const ring of match.rings) {
                if (ring.length < 3) continue;
                ctx.beginPath();
                ring.forEach(([px, py], idx) => {
                  const pt = toScreen(px, py, w, h);
                  if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
                  else ctx.lineTo(pt.sx, pt.sy);
                });
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
              }
            }
          } else {
            const { sx, sy } = toScreen(b.x, b.y, w, h);
            const rad = b.radius * cam.zoom * 0.9;
            ctx.fillStyle = hc.color;
            ctx.beginPath();
            ctx.arc(sx, sy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = hc.color.replace(/0\.\d+\)/, '0.85)');
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }

      // Nombres de calles NÍTIDOS en capa vectorial nativa (siempre legibles al hacer zoom)
      if (cam.zoom >= 0.5) {
        const city = cityRef.current;
        const cs = city.chunkSize;
        const cMinX = Math.floor(minWX / cs);
        const cMaxX = Math.floor(maxWX / cs);
        const cMinY = Math.floor((minIsoY / ISO_Y) / cs);
        const cMaxY = Math.floor((maxIsoY / ISO_Y) / cs);
        const seenLbls = new Set<string>();
        const labelBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
        const candidates: { n: string; sx: number; sy: number; a: number; prio: number }[] = [];

        for (let cx = cMinX; cx <= cMaxX; cx++) {
          for (let cy = cMinY; cy <= cMaxY; cy++) {
            const ls = city.labelChunks.get(`${cx}_${cy}`);
            if (!ls) continue;
            for (const lbl of ls) {
              if (cam.zoom < 0.72 && lbl.t === 'residential') continue;
              const { sx, sy } = toScreen(lbl.x, lbl.y, w, h);
              if (sx < -40 || sx > w + 40 || sy < 110 || sy > h - 64) continue;
              const key = `${lbl.n}_${Math.round(lbl.x / 180)}_${Math.round(lbl.y / 180)}`;
              if (seenLbls.has(key)) continue;
              seenLbls.add(key);
              const prio = lbl.t === 'trunk' ? 0 : lbl.t === 'primary' ? 1 : lbl.t === 'secondary' ? 2 : 3;
              candidates.push({ n: lbl.n, sx, sy, a: lbl.a, prio });
            }
          }
        }
        candidates.sort((a, b) => a.prio - b.prio);

        ctx.save();
        ctx.font = `700 ${cam.zoom >= 0.9 ? 12 : 10.5}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let drawn = 0;
        for (const c of candidates) {
          if (drawn >= 34) break;
          const tw = ctx.measureText(c.n).width + 8;
          const bx1 = c.sx - tw * 0.45;
          const by1 = c.sy - 10;
          const bx2 = c.sx + tw * 0.45;
          const by2 = c.sy + 10;
          if (labelBoxes.some((r) => !(bx2 < r.x1 || bx1 > r.x2 || by2 < r.y1 || by1 > r.y2))) continue;
          labelBoxes.push({ x1: bx1, y1: by1, x2: bx2, y2: by2 });
          const isoAngle = Math.atan2(Math.sin(c.a) * ISO_Y, Math.cos(c.a));
          ctx.save();
          ctx.translate(c.sx, c.sy);
          ctx.rotate(isoAngle);
          ctx.lineWidth = 3.5;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = isNight ? 'rgba(15,23,42,0.92)' : 'rgba(17,24,39,0.85)';
          ctx.strokeText(c.n, 0, 0);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(c.n, 0, 0);
          ctx.restore();
          drawn++;
        }
        ctx.restore();
      }

      const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const pulse = (Math.sin(ts / 260) + 1) / 2;

      // Obras en curso y listas para inaugurar (marcadores claros, etiquetados e interactivos)
      for (const wrk of works) {
        if (wrk.status === 'inaugurada') continue;
        const { sx, sy } = toScreen(wrk.x, wrk.y, w, h);
        if (sx < -100 || sx > w + 100 || sy < -60 || sy > h + 60) continue;

        const cleanName = wrk.name.trim();
        const shortName = cleanName.length > 14 ? `${cleanName.slice(0, 13).trimEnd()}…` : cleanName;

        if (wrk.status === 'en_curso') {
          // 1) Lote de obra en el suelo con rayado diagonal y cerco punteado naranja
          const pw = 32;
          const ph = 18;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(sx - pw / 2, sy - ph / 2, pw, ph, 4);
          ctx.fillStyle = '#e7d7bc';
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
          ctx.lineWidth = 3;
          for (let d = -ph; d < pw + ph; d += 8) {
            ctx.beginPath();
            ctx.moveTo(sx - pw / 2 + d, sy + ph / 2);
            ctx.lineTo(sx - pw / 2 + d + ph, sy - ph / 2);
            ctx.stroke();
          }
          ctx.restore();
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.restore();

          // 2) Píldora legible con ícono + nombre + días restantes + barra de progreso
          const pct = Math.max(0.06, Math.min(1, (wrk.daysTotal - wrk.daysLeft) / Math.max(1, wrk.daysTotal)));
          const label = `${wrk.emoji || '🚧'} ${shortName} · ${wrk.daysLeft}d`;
          ctx.font = '800 10px system-ui, -apple-system, sans-serif';
          const tw = ctx.measureText(label).width;
          const bw = Math.max(92, tw + 16);
          const bh = 26;
          const bx = sx - bw / 2;
          const by = sy - 37;

          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, sx, by + 10.5);

          // Barra de progreso redondeada dentro de la píldora
          const barX = bx + 7;
          const barY = by + 18.5;
          const barW = bw - 14;
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW, 4, 2);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(barX, barY, Math.max(4, barW * pct), 4, 2);
          ctx.fill();
          ctx.restore();

          placedBoxes.push({ x1: bx - 4, y1: by - 3, x2: bx + bw + 4, y2: sy + ph / 2 + 4 });
        } else {
          // Lista para inaugurar: píldora verde esmeralda pulsante
          const label = `✂️ Inaugurar · ${shortName}`;
          ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
          const tw = ctx.measureText(label).width;
          const bw = tw + 18;
          const bh = 24;
          const bx = sx - bw / 2;
          const by = sy - 30;

          ctx.save();
          ctx.strokeStyle = '#22c55e';
          ctx.globalAlpha = 0.65 - pulse * 0.4;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.roundRect(bx - pulse * 4, by - pulse * 3, bw + pulse * 8, bh + pulse * 6, 12);
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.fillStyle = '#16a34a';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, sx, by + bh / 2 + 0.5);
          ctx.restore();

          placedBoxes.push({ x1: bx - 4, y1: by - 3, x2: bx + bw + 4, y2: by + bh + 4 });
        }
      }

      // Etiquetas de barrios (con decluttering para los 20 barrios oficiales) + píldoras de edificios públicos
      for (const b of barrios) {
        const { sx, sy } = toScreen(b.x, b.y, w, h);
        if (sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40) continue;
        const badgeColor = b.approval >= 60 ? '#16a34a' : b.approval >= 45 ? '#d97706' : '#dc2626';
        ctx.font = '800 10px system-ui, -apple-system, sans-serif';
        const label = `${b.name.toUpperCase()} · ${Math.round(b.approval)}%`;
        const tw = ctx.measureText(label).width + 14;
        const bx1 = sx - tw / 2;
        const by1 = sy - 10;
        const bx2 = bx1 + tw;
        const by2 = by1 + 20;
        if (placedBoxes.some((r) => !(bx2 < r.x1 || bx1 > r.x2 || by2 < r.y1 || by1 > r.y2))) continue;
        placedBoxes.push({ x1: bx1 - 4, y1: by1 - 3, x2: bx2 + 4, y2: by2 + 3 });
        ctx.fillStyle = 'rgba(27,36,51,0.92)';
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(bx1, by1, tw, 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, sy + 0.5);
      }

      if (cam.zoom >= 0.46) {
        for (const lm of MAP_LANDMARKS) {
          if (lm.kind === 'escuela' && cam.zoom < 0.62) continue;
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
          const overlaps = placedBoxes.some((r) => !(bx2 < r.x1 || bx1 > r.x2 || by2 < r.y1 || by1 > r.y2));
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

      // Pines interactivos de reclamos y emergencias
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
  }, [barrios, claims, works, heatmap, pavedBarrioIds, placingWorkLabel]);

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
        camRef.current.zoom = Math.max(0.24, Math.min(2.2, camRef.current.zoom * (dist / lastPinchDistRef.current)));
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
    setCursorHint(placingWorkLabel ? 'pointer' : 'grab');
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

    if (placingWorkLabel && onPlaceWorkAt) {
      const { wx, wy } = toWorld(sx, sy, rect.width, rect.height);
      onPlaceWorkAt(wx, wy);
      return;
    }

    for (const c of claims) {
      const p = toScreen(c.x, c.y, rect.width, rect.height);
      if (Math.hypot(p.sx - sx, p.sy - sy) < 22) {
        onSelectClaim(c);
        return;
      }
    }

    if (onSelectWork) {
      for (const wrk of works) {
        if (wrk.status === 'inaugurada') continue;
        const p = toScreen(wrk.x, wrk.y, rect.width, rect.height);
        if (Math.abs(p.sx - sx) < 62 && sy >= p.sy - 38 && sy <= p.sy + 18) {
          onSelectWork(wrk);
          return;
        }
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
    camRef.current.zoom *= e.deltaY < 0 ? 1.16 : 0.86;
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
    targetCamRef.current = { x: 0, y: 10, zoom: isMobile ? 0.72 : 0.84 };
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

      {placingWorkLabel && (
        <div className="absolute top-[134px] left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-[#4fb3ff] text-slate-950 font-extrabold text-xs shadow-lg border border-sky-200 pointer-events-none whitespace-nowrap">
          📍 Tocá el mapa donde va: {placingWorkLabel}
        </div>
      )}

      {/* Leyenda calles de tierra vs asfalto */}
      {heatmap === 'none' && (
        <div className="hidden sm:flex absolute bottom-[74px] left-3 z-10 px-2.5 py-1 rounded-full bg-[#1b2433]/88 border border-slate-400/25 text-[10px] text-slate-200 items-center gap-2.5 shadow">
          <span className="flex items-center gap-1"><span className="w-3 h-1.5 rounded bg-[#4b5563]" /> Asfalto</span>
          <span className="flex items-center gap-1"><span className="w-3 h-1.5 rounded bg-[#cfa97a]" /> Tierra</span>
        </div>
      )}

      <div className="absolute bottom-[74px] right-2.5 sm:right-3 z-10 flex flex-col gap-1.5">
        <button onClick={() => zoomBy(1.28)} className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg" aria-label="Acercar mapa"><Plus size={16} /></button>
        <button onClick={() => zoomBy(0.78)} className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg" aria-label="Alejar mapa"><Minus size={16} /></button>
        <button onClick={recenter} className="w-9 h-9 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-400/30 flex items-center justify-center text-white shadow-lg" aria-label="Centrar en Plaza San Martín"><Crosshair size={16} /></button>
      </div>

      {heatmap !== 'none' && (
        <div className="absolute bottom-[74px] left-2.5 sm:left-3 z-10 px-2.5 py-1 rounded-full bg-[#1b2433]/92 border border-slate-400/30 text-[10.5px] text-slate-100 flex items-center gap-1.5 shadow-lg">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" /><span>Pocos</span>
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /><span>Muchos</span>
        </div>
      )}
    </div>
  );
};
