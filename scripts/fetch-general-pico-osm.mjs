import fs from 'node:fs';
import path from 'node:path';

// Centro: Plaza San Martín, General Pico, La Pampa
const CENTER_LAT = -35.6566;
const CENTER_LON = -63.7568;
// Bbox urbana + Laguna Delfín Pérez + Parque Industrial + Zona Franca
const BBOX = {
  south: -35.692,
  west: -63.798,
  north: -35.622,
  east: -63.710,
};

const M_PER_LAT = 111320;
const M_PER_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

function toMeters(lat, lon) {
  // x: Este (+), y: Sur (+) para canvas
  const x = (lon - CENTER_LON) * M_PER_LON;
  const y = (CENTER_LAT - lat) * M_PER_LAT;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function simplifyPoints(pts, minDist = 8) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const dx = p[0] - last[0];
    const dy = p[1] - last[1];
    if (dx * dx + dy * dy >= minDist * minDist) {
      out.push(p);
      last = p;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function queryOverpass(ql) {
  let lastErr;
  for (const url of ENDPOINTS) {
    try {
      console.log(`Consultando ${url} ...`);
      const body = new URLSearchParams({ data: ql }).toString();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'SimPicoMapBuilder/1.0 (https://github.com/NeriSimon/SimPico)',
          Accept: 'application/json',
        },
        body,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      return await res.json();
    } catch (err) {
      console.warn(`Fallo en ${url}:`, err.message);
      lastErr = err;
    }
  }
  throw lastErr;
}

async function main() {
  const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;

  const roadsQuery = `[out:json][timeout:60];
(
  way["highway"~"trunk|primary|secondary|tertiary|residential|unclassified"](${b});
  way["railway"="rail"](${b});
);
out body geom;`;

  const featuresQuery = `[out:json][timeout:60];
(
  way["leisure"~"park|pitch|recreation_ground"](${b});
  way["landuse"~"grass|recreation_ground|meadow|industrial"](${b});
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["amenity"~"school|hospital|clinic|townhall|university|library|theatre|police|fire_station"](${b});
  node["amenity"~"school|hospital|clinic|townhall|university|library|theatre|police|fire_station"](${b});
);
out body geom;`;

  const buildingsQuery = `[out:json][timeout:60];
(
  way["building"](-35.676,-63.778,-35.638,-63.736);
);
out body geom;`;

  const roadsData = await queryOverpass(roadsQuery);
  const featData = await queryOverpass(featuresQuery);
  let buildData = { elements: [] };
  try {
    buildData = await queryOverpass(buildingsQuery);
  } catch (e) {
    console.warn('No se pudieron descargar edificios, se generarán por manzana:', e.message);
  }

  const roads = [];
  const rails = [];
  const seenNamedCenters = new Map();
  const roadLabels = [];

  for (const el of roadsData.elements || []) {
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    const rawPts = el.geometry.map((g) => toMeters(g.lat, g.lon));
    const pts = simplifyPoints(rawPts, 7);
    if (pts.length < 2) continue;
    const tags = el.tags || {};
    if (tags.railway === 'rail') {
      rails.push(pts);
      continue;
    }
    const hw = tags.highway || 'residential';
    const typeMap = {
      trunk: 'trunk',
      primary: 'primary',
      secondary: 'secondary',
      tertiary: 'tertiary',
      residential: 'residential',
      unclassified: 'residential',
    };
    const t = typeMap[hw] || 'residential';
    const name = tags.name || tags.ref || '';
    roads.push({
      t,
      n: name || undefined,
      p: pts,
    });

    if (name && pts.length >= 2) {
      const mid = pts[Math.floor(pts.length / 2)];
      const prev = seenNamedCenters.get(name);
      const isTooClose =
        prev &&
        prev.some(([px, py]) => (px - mid[0]) ** 2 + (py - mid[1]) ** 2 < 420 * 420);
      if (!isTooClose) {
        const p0 = pts[0];
        const p1 = pts[pts.length - 1];
        const angle = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        roadLabels.push({
          n: name,
          x: Math.round(mid[0]),
          y: Math.round(mid[1]),
          a: Math.round(angle * 100) / 100,
          t,
        });
        seenNamedCenters.set(name, [...(prev || []), mid]);
      }
    }
  }

  const parks = [];
  const water = [];
  const industrial = [];
  const pois = [];

  for (const el of featData.elements || []) {
    const tags = el.tags || {};
    if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
      const poly = simplifyPoints(
        el.geometry.map((g) => toMeters(g.lat, g.lon)),
        10
      );
      if (poly.length < 3) continue;
      if (tags.natural === 'water') {
        water.push(poly);
      } else if (tags.landuse === 'industrial') {
        industrial.push(poly);
      } else if (tags.leisure || tags.landuse) {
        parks.push(poly);
      }
      if (tags.amenity && tags.name) {
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        pois.push({
          n: tags.name,
          k: tags.amenity,
          x: Math.round(cx),
          y: Math.round(cy),
        });
      }
    } else if (el.type === 'relation' && Array.isArray(el.members)) {
      if (tags.natural === 'water') {
        for (const m of el.members) {
          if (m.role === 'outer' && Array.isArray(m.geometry) && m.geometry.length >= 3) {
            const poly = simplifyPoints(
              m.geometry.map((g) => toMeters(g.lat, g.lon)),
              14
            );
            if (poly.length >= 3) water.push(poly);
          }
        }
      }
    } else if (el.type === 'node' && tags.amenity && tags.name) {
      const [x, y] = toMeters(el.lat, el.lon);
      pois.push({
        n: tags.name,
        k: tags.amenity,
        x: Math.round(x),
        y: Math.round(y),
      });
    }
  }

  // Muestrear edificios reales para mantener el bundle liviano y fluido a 60fps
  const buildings = [];
  const rawBuildings = (buildData.elements || []).filter(
    (el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3
  );
  const maxBuildings = 1200;
  const step = Math.max(1, Math.ceil(rawBuildings.length / maxBuildings));

  for (let i = 0; i < rawBuildings.length; i += step) {
    const el = rawBuildings[i];
    const pts = el.geometry.map((g) => toMeters(g.lat, g.lon));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const w = maxX - minX;
    const d = maxY - minY;
    if (w < 4 || d < 4 || w > 220 || d > 220) continue;
    const cx = Math.round((minX + maxX) / 2);
    const cy = Math.round((minY + maxY) / 2);
    const tags = el.tags || {};
    const levels = parseInt(tags['building:levels'] || '0', 10);
    const h =
      levels > 0
        ? Math.min(48, Math.max(8, levels * 5.5))
        : tags.building === 'commercial' || tags.building === 'industrial' || tags.building === 'retail'
          ? 12 + (i % 8)
          : tags.building === 'apartments'
            ? 20 + (i % 14)
            : 7 + (i % 7);
    const c =
      tags.building === 'industrial'
        ? 'ind'
        : tags.building === 'commercial' || tags.building === 'retail'
          ? 'com'
          : levels >= 4 || tags.building === 'apartments'
            ? 'tall'
            : 'res';
    buildings.push([cx, cy, Math.round(w), Math.round(d), Math.round(h), c]);
  }

  // Deduplicar POIs por nombre cercano
  const uniquePois = [];
  for (const poi of pois) {
    const dup = uniquePois.some(
      (u) => u.n === poi.n && Math.hypot(u.x - poi.x, u.y - poi.y) < 120
    );
    if (!dup) uniquePois.push(poi);
  }

  const outData = {
    meta: {
      city: 'General Pico',
      province: 'La Pampa',
      centerLat: CENTER_LAT,
      centerLon: CENTER_LON,
      source: 'OpenStreetMap contributors (ODbL)',
      generatedAt: new Date().toISOString(),
      roadCount: roads.length,
      railCount: rails.length,
      parkCount: parks.length,
      waterCount: water.length,
      buildingCount: buildings.length,
      poiCount: uniquePois.length,
    },
    roads,
    roadLabels: roadLabels.slice(0, 220),
    rails,
    parks,
    water,
    industrial,
    buildings,
    pois: uniquePois.slice(0, 80),
  };

  const outDir = path.resolve('src/data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'generalPicoMap.json');
  const json = JSON.stringify(outData);
  fs.writeFileSync(outPath, json, 'utf-8');
  console.log(`Mapa guardado en ${outPath}`);
  console.log(`Tamaño: ${(json.length / 1024).toFixed(1)} KB`);
  console.log('Resumen:', outData.meta);
}

main().catch((err) => {
  console.error('Error fatal extrayendo mapa OSM:', err);
  process.exit(1);
});
