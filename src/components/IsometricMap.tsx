import React, { useEffect, useRef, useState } from 'react';
import rawMapData from '../data/generalPicoMap.json';
import { MAP_LANDMARKS } from '../data/generalPico';
import { Barrio, Claim, HeatmapLayerId, WorkOrder } from '../types/game';
import { Minus, Plus, Crosshair } from 'lucide-react';

interface RoadSeg {
  t: 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential';
  n?: string;
  p: [number, number][];
}

interface RoadLabel {
  n: string;
  x: number;
  y: number;
  a: number;
  t: string;
}

interface MapJson {
  roads: RoadSeg[];
  roadLabels: RoadLabel[];
  rails: [number, number][][];
  parks: [number, number][][];
  water: [number, number][][];
  industrial: [number, number][][];
  buildings: [number, number, number, number, number, string][]; // [cx, cy, w, d, h, kind]
}

const MAP_DATA = rawMapData as unknown as MapJson;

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

// Proyección isométrica suave 2.5D estilo SimCity
const ISO_Y = 0.62;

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
  if (v >= 65) return { color: `rgba(34, 197, 94, ${0.18 + (v - 60) / 140})`, value: v };
  if (v >= 48) return { color: `rgba(234, 179, 8, 0.28)`, value: v };
  return { color: `rgba(239, 68, 68, ${0.24 + (50 - v) / 140})`, value: v };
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
  const camRef = useRef({ x: 40, y: -40, zoom: 0.31 });
  const targetCamRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; camX: number; camY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
  });
  const [cursorHint, setCursorHint] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  // Cars animados sobre tramos principales
  const carsRef = useRef<{ seg: RoadSeg; progress: number; speed: number; color: string; dir: 1 | -1 }[]>([]);
  useEffect(() => {
    const mainRoads = MAP_DATA.roads.filter(
      (r) => (r.t === 'primary' || r.t === 'secondary' || r.t === 'trunk') && r.p.length >= 2
    );
    const carColors = ['#f8fafc', '#fbbf24', '#38bdf8', '#f87171', '#a3e635', '#e2e8f0'];
    const cars = [];
    for (let i = 0; i < Math.min(48, mainRoads.length * 2); i++) {
      cars.push({
        seg: mainRoads[i % mainRoads.length],
        progress: Math.random(),
        speed: 0.04 + Math.random() * 0.07,
        color: carColors[i % carColors.length],
        dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
      });
    }
    carsRef.current = cars;
  }, []);

  useEffect(() => {
    if (!focusTarget) return;
    targetCamRef.current = {
      x: focusTarget.x,
      y: focusTarget.y * ISO_Y,
      zoom: focusTarget.zoom ?? Math.max(camRef.current.zoom, 0.78),
    };
  }, [focusTarget]);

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

      // Suavizar cámara hacia target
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

      // Fondo pampa
      ctx.fillStyle = isNight ? '#0a111d' : '#1f2d28';
      ctx.fillRect(0, 0, w, h);

      // Grilla de loteo sutil
      ctx.strokeStyle = isNight ? 'rgba(30,58,95,0.22)' : 'rgba(148,163,184,0.06)';
      ctx.lineWidth = 1;
      const gridStep = 240;
      const tl = toWorld(0, 0, w, h);
      const br = toWorld(w, h, w, h);
      const startX = Math.floor(tl.wx / gridStep) * gridStep;
      const startY = Math.floor(tl.wy / gridStep) * gridStep;
      for (let gx = startX; gx <= br.wx + gridStep; gx += gridStep) {
        const p1 = toScreen(gx, tl.wy, w, h);
        const p2 = toScreen(gx, br.wy, w, h);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }
      for (let gy = startY; gy <= br.wy + gridStep; gy += gridStep) {
        const p1 = toScreen(tl.wx, gy, w, h);
        const p2 = toScreen(br.wx, gy, w, h);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }

      // Zona industrial
      ctx.fillStyle = isNight ? '#1b202d' : '#2f3542';
      for (const poly of MAP_DATA.industrial || []) {
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const { sx, sy } = toScreen(pt[0], pt[1], w, h);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
      }

      // Espacios verdes y plazas reales
      ctx.fillStyle = isNight ? '#112922' : '#275940';
      for (const poly of MAP_DATA.parks) {
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const { sx, sy } = toScreen(pt[0], pt[1], w, h);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
      }

      // Laguna Delfín Pérez y agua real
      ctx.fillStyle = isNight ? '#0a334a' : '#1b7da8';
      ctx.strokeStyle = isNight ? '#155e75' : '#38bdf8';
      ctx.lineWidth = 1.5;
      for (const poly of MAP_DATA.water) {
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const { sx, sy } = toScreen(pt[0], pt[1], w, h);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Halo suave en modo Alumbrado (luz LED real por barrio)
      if (isNight) {
        for (const b of barrios) {
          const { sx, sy } = toScreen(b.x, b.y, w, h);
          const rad = b.radius * cam.zoom * 1.15;
          const intensity = 0.1 + (b.lightingPct / 100) * 0.48;
          const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          grad.addColorStop(0, `rgba(253, 224, 71, ${intensity})`);
          grad.addColorStop(0.55, `rgba(250, 204, 21, ${intensity * 0.4})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Red vial real de General Pico (con jerarquía de anchos)
      const order: RoadSeg['t'][] = ['residential', 'tertiary', 'secondary', 'primary', 'trunk'];
      for (const t of order) {
        const widthBase =
          t === 'trunk' ? 12 : t === 'primary' ? 9 : t === 'secondary' ? 6.5 : t === 'tertiary' ? 4.5 : 3;
        ctx.lineWidth = Math.max(0.8, widthBase * cam.zoom);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isNight
          ? t === 'trunk' || t === 'primary'
            ? '#334155'
            : '#1e293b'
          : t === 'trunk'
            ? '#475569'
            : t === 'primary'
              ? '#526071'
              : t === 'secondary'
                ? '#3d4a5c'
                : t === 'tertiary'
                  ? '#344052'
                  : '#293446';

        ctx.beginPath();
        for (const r of MAP_DATA.roads) {
          if (r.t !== t) continue;
          let moved = false;
          for (const pt of r.p) {
            const { sx, sy } = toScreen(pt[0], pt[1], w, h);
            if (!moved) {
              ctx.moveTo(sx, sy);
              moved = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          }
        }
        ctx.stroke();

        // Línea central punteada en avenidas al hacer zoom
        if ((t === 'trunk' || t === 'primary') && cam.zoom > 0.55) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
          ctx.lineWidth = Math.max(0.8, 1.2 * cam.zoom);
          ctx.setLineDash([8 * cam.zoom, 10 * cam.zoom]);
          ctx.beginPath();
          for (const r of MAP_DATA.roads) {
            if (r.t !== t) continue;
            r.p.forEach((pt, idx) => {
              const { sx, sy } = toScreen(pt[0], pt[1], w, h);
              if (idx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // Vías del ferrocarril reales
      ctx.save();
      ctx.strokeStyle = isNight ? '#475569' : '#94a3b8';
      ctx.lineWidth = Math.max(1.2, 2.5 * cam.zoom);
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (const rail of MAP_DATA.rails) {
        rail.forEach((pt, idx) => {
          const { sx, sy } = toScreen(pt[0], pt[1], w, h);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
      }
      ctx.stroke();
      ctx.restore();

      // Edificios 2.5D extruidos reales (OSM)
      if (cam.zoom > 0.25) {
        for (const bld of MAP_DATA.buildings) {
          const [cx, cy, bw, bd, bh, kind] = bld;
          const { sx, sy } = toScreen(cx, cy, w, h);
          if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;
          const sw = Math.max(3, bw * cam.zoom);
          const sd = Math.max(2.5, bd * cam.zoom * ISO_Y);
          const sh = Math.max(2, bh * cam.zoom * 0.9);

          const topColor = isNight
            ? kind === 'com' ? '#334155' : '#1e293b'
            : kind === 'ind'
              ? '#64748b'
              : kind === 'com'
                ? '#4b6584'
                : kind === 'tall'
                  ? '#5c7292'
                  : '#3e516b';
          const sideColor = isNight
            ? '#0f172a'
            : kind === 'ind'
              ? '#334155'
              : kind === 'com'
                ? '#2d3f58'
                : '#273449';

          // Sombra
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(sx - sw / 2 + 2, sy - sd / 2 + 2, sw, sd);
          // Fachada 3D
          ctx.fillStyle = sideColor;
          ctx.fillRect(sx - sw / 2, sy - sd / 2 - sh, sw, sd + sh);
          // Techo extruido
          ctx.fillStyle = topColor;
          ctx.fillRect(sx - sw / 2, sy - sd / 2 - sh, sw, sd);

          // Ventanitas encendidas en modo nocturno
          if (isNight && cam.zoom > 0.5 && kind === 'tall') {
            ctx.fillStyle = 'rgba(253,224,71,0.55)';
            ctx.fillRect(sx - sw / 4, sy - sh + 2, Math.max(1.5, sw * 0.18), Math.max(1.5, sh * 0.25));
          }
        }
      }

      // Autos animados en avenidas principales
      for (const car of carsRef.current) {
        car.progress += dt * car.speed * car.dir;
        if (car.progress > 1) car.progress = 0;
        if (car.progress < 0) car.progress = 1;
        const pts = car.seg.p;
        const fIdx = car.progress * (pts.length - 1);
        const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
        const frac = fIdx - i0;
        const wx = pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * frac;
        const wy = pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * frac;
        const { sx, sy } = toScreen(wx, wy, w, h);
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        ctx.fillStyle = isNight ? '#fef08a' : car.color;
        const r = Math.max(1.6, 2.5 * cam.zoom);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Capa de calor o contorno de selección de barrio
      if (heatmap !== 'none' || selectingBarrioFor) {
        for (const b of barrios) {
          const { sx, sy } = toScreen(b.x, b.y, w, h);
          const rad = b.radius * cam.zoom * 0.92;
          if (heatmap !== 'none' && heatmap !== 'alumbrado') {
            const hc = heatColor(heatmap, b);
            ctx.fillStyle = hc.color;
            ctx.beginPath();
            ctx.arc(sx, sy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = hc.color.replace(/0\.\d+\)/, '0.75)');
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(hc.value)}%`, sx, sy + 18);
          } else if (selectingBarrioFor) {
            ctx.fillStyle = 'rgba(79, 179, 255, 0.16)';
            ctx.strokeStyle = '#4fb3ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, rad * 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Nombres de calles reales de General Pico (visibles con zoom medio/alto)
      if (cam.zoom >= 0.62) {
        ctx.save();
        ctx.font = `${Math.round(Math.max(9, Math.min(12, 11 * cam.zoom)))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const lbl of MAP_DATA.roadLabels) {
          if (cam.zoom < 0.95 && lbl.t === 'residential') continue;
          const { sx, sy } = toScreen(lbl.x, lbl.y, w, h);
          if (sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40) continue;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          const tw = ctx.measureText(lbl.n).width + 6;
          ctx.fillRect(sx - tw / 2, sy - 7, tw, 14);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(lbl.n, sx, sy);
        }
        ctx.restore();
      }

      // Hitos reales y comercios parodia
      if (cam.zoom >= 0.48) {
        for (const lm of MAP_LANDMARKS) {
          if (lm.kind === 'comercio' && cam.zoom < 0.62) continue;
          if (lm.kind === 'escuela' && cam.zoom < 0.6) continue;
          if ((lm.kind === 'muni' || lm.kind === 'concejo' || lm.kind === 'cultura' || lm.kind === 'coop' || lm.kind === 'policia') && cam.zoom < 0.64) continue;
          const { sx, sy } = toScreen(lm.x, lm.y, w, h);
          if (sx < -100 || sx > w + 100 || sy < -40 || sy > h + 40) continue;

          if (lm.kind === 'comercio') {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeStyle = lm.color;
            ctx.lineWidth = 1;
            ctx.font = 'bold 9.5px system-ui, sans-serif';
            const tw = ctx.measureText(lm.name).width + 10;
            ctx.beginPath();
            ctx.roundRect(sx - tw / 2, sy - 9, tw, 18, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = lm.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lm.name, sx, sy);
          } else {
            ctx.fillStyle = lm.color;
            ctx.beginPath();
            ctx.arc(sx, sy, lm.kind === 'muni' ? 6 : 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.font = lm.kind === 'muni' ? 'bold 11px system-ui, sans-serif' : '600 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            const tw = ctx.measureText(lm.name).width + 8;
            ctx.fillRect(sx - tw / 2, sy - 23, tw, 15);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(lm.name, sx, sy - 10);
          }
        }
      }

      // Etiquetas de barrios
      for (const b of barrios) {
        const { sx, sy } = toScreen(b.x, b.y, w, h);
        if (sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40) continue;
        const badgeColor = b.approval >= 60 ? '#22c55e' : b.approval >= 45 ? '#eab308' : '#ef4444';
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        const label = `${b.name.toUpperCase()} · ${Math.round(b.approval)}%`;
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = selectingBarrioFor ? 'rgba(79,179,255,0.92)' : 'rgba(27,36,51,0.88)';
        ctx.strokeStyle = selectingBarrioFor ? '#e0f2fe' : badgeColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(sx - tw / 2, sy - 11, tw, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = selectingBarrioFor ? '#0f172a' : '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, sy + 0.5);
      }

      // Pines de obras en curso o listas para inaugurar
      for (const wrk of works) {
        if (wrk.status === 'inaugurada') continue;
        const { sx, sy } = toScreen(wrk.x, wrk.y, w, h);
        ctx.fillStyle = wrk.status === 'lista_inaugurar' ? '#22c55e' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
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
                : '#4fb3ff';

        if (c.isEmergency || c.urgency === 'critico') {
          ctx.strokeStyle = pinColor;
          ctx.globalAlpha = 0.65 - pulse * 0.45;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sx, sy, 14 + pulse * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = pinColor;
        ctx.beginPath();
        ctx.arc(sx, sy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.2;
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

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    targetCamRef.current = null;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: camRef.current.x,
      camY: camRef.current.y,
    };
    setCursorHint('grabbing');
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      camRef.current.x = dragRef.current.camX - dx / camRef.current.zoom;
      camRef.current.y = dragRef.current.camY - dy / camRef.current.zoom;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const hitClaim = claims.some((c) => {
      const p = toScreen(c.x, c.y, rect.width, rect.height);
      return Math.hypot(p.sx - sx, p.sy - sy) < 18;
    });
    const hitBarrio = barrios.some((b) => {
      const p = toScreen(b.x, b.y, rect.width, rect.height);
      return Math.abs(p.sx - sx) < 62 && Math.abs(p.sy - sy) < 16;
    });
    setCursorHint(hitClaim || hitBarrio || selectingBarrioFor ? 'pointer' : 'grab');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    setCursorHint('grab');
    if (wasMoved) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Si estamos eligiendo un barrio para una obra/operativo/acto
    if (selectingBarrioFor) {
      let best: Barrio | null = null;
      let bestDist = Infinity;
      for (const b of barrios) {
        const p = toScreen(b.x, b.y, rect.width, rect.height);
        const d = Math.hypot(p.sx - sx, p.sy - sy);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      if (best) onSelectBarrio(best);
      return;
    }

    // Hit test reclamos
    for (const c of claims) {
      const p = toScreen(c.x, c.y, rect.width, rect.height);
      if (Math.hypot(p.sx - sx, p.sy - sy) < 19) {
        onSelectClaim(c);
        return;
      }
    }

    // Hit test etiquetas de barrio
    for (const b of barrios) {
      const p = toScreen(b.x, b.y, rect.width, rect.height);
      if (Math.abs(p.sx - sx) < 68 && Math.abs(p.sy - sy) < 18) {
        onSelectBarrio(b);
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    targetCamRef.current = null;
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    camRef.current.zoom = Math.max(0.2, Math.min(2.4, camRef.current.zoom * factor));
  };

  const zoomBy = (mult: number) => {
    targetCamRef.current = {
      x: camRef.current.x,
      y: camRef.current.y,
      zoom: Math.max(0.2, Math.min(2.4, camRef.current.zoom * mult)),
    };
  };

  const recenter = () => {
    targetCamRef.current = { x: 40, y: -40, zoom: 0.31 };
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
        <div className="absolute top-36 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-[#4fb3ff] text-slate-950 font-semibold text-sm shadow-lg border border-sky-200 pointer-events-none">
          Tocá un barrio en el mapa para: {selectingBarrioFor}
        </div>
      )}

      {/* Controles de zoom discretos */}
      <div className="absolute bottom-20 right-3 z-10 flex flex-col gap-1.5">
        <button
          onClick={() => zoomBy(1.25)}
          className="w-9 h-9 rounded-full bg-[#1b2433]/90 hover:bg-[#26324a] border border-slate-500/30 flex items-center justify-center text-slate-200 shadow"
          aria-label="Acercar mapa"
        >
          <Plus size={16} />
        </button>
        <button
          onClick={() => zoomBy(0.8)}
          className="w-9 h-9 rounded-full bg-[#1b2433]/90 hover:bg-[#26324a] border border-slate-500/30 flex items-center justify-center text-slate-200 shadow"
          aria-label="Alejar mapa"
        >
          <Minus size={16} />
        </button>
        <button
          onClick={recenter}
          className="w-9 h-9 rounded-full bg-[#1b2433]/90 hover:bg-[#26324a] border border-slate-500/30 flex items-center justify-center text-slate-200 shadow"
          aria-label="Centrar en Plaza San Martín"
        >
          <Crosshair size={16} />
        </button>
      </div>

      {/* Leyenda del mapa de calor */}
      {heatmap !== 'none' && (
        <div className="absolute bottom-20 left-3 z-10 px-3 py-1.5 rounded-full bg-[#1b2433]/90 border border-slate-500/30 text-[11px] text-slate-200 flex items-center gap-2 shadow">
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
