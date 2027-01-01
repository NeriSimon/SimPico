import fs from 'node:fs';
import path from 'node:path';

// Centro exacto: Plaza General San Martín, General Pico, La Pampa (verificado en OSM)
const CENTER_LAT = -35.659137;
const CENTER_LON = -63.757585;

// Bbox completa: planta urbana + Parque Delfín Pérez (Laguna) + Aeropuerto + Parque Industrial + Zona Franca
const BBOX = {
  south: -35.702,
  west: -63.796,
  north: -35.628,
  east: -63.686,
};

const M_PER_LAT = 111320;
const M_PER_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

function toMeters(lat, lon) {
  const x = (lon - CENTER_LON) * M_PER_LON;
  const y = (CENTER_LAT - lat) * M_PER_LAT;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function simplifyPoints(pts, minDist = 7) {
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
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`Consultando ${url} (intento ${attempt})...`);
        const body = new URLSearchParams({ data: ql }).toString();
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'SimPicoMapBuilder/3.0 (https://github.com/NeriSimon/SimPico)',
            Accept: 'application/json',
          },
          body,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
        return await res.json();
      } catch (err) {
        console.warn(`Fallo en ${url} intento ${attempt}:`, err.message);
        lastErr = err;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }
  throw lastErr;
}

function classifySurface(tags, roadType, midX, midY) {
  const surf = (tags.surface || '').toLowerCase();
  if (['asphalt', 'paved', 'concrete', 'paving_stones', 'sett'].includes(surf)) return 'asphalt';
  if (['unpaved', 'dirt', 'ground', 'gravel', 'sand', 'earth', 'compacted', 'fine_gravel'].includes(surf)) return 'dirt';
  if (roadType === 'trunk' || roadType === 'primary' || roadType === 'secondary' || roadType === 'tertiary') {
    return 'asphalt';
  }
  return Math.hypot(midX, midY) < 1700 ? 'asphalt' : 'dirt';
}

function classifyBuilding(tags, w, d) {
  const b = tags.building || '';
  const am = tags.amenity || '';
  if (am === 'hospital' || am === 'clinic' || b === 'hospital') return 'hospital';
  if (am === 'school' || am === 'university' || am === 'college' || b === 'school' || b === 'university') return 'school';
  if (am === 'townhall' || b === 'civic' || b === 'public') return 'civic';
  if (b === 'industrial' || b === 'warehouse' || Math.max(w, d) >= 38) return 'ind';
  if (b === 'apartments' || Number(tags['building:levels'] || 0) >= 3) return 'tall';
  return 'res';
}

async function main() {
  const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;

  const roadsQuery = `[out:json][timeout:60];
(
  way["highway"~"trunk|primary|secondary|tertiary|residential|unclassified|living_street"](${b});
  way["railway"="rail"](${b});
  way["aeroway"~"runway|taxiway"](${b});
);
out body geom;`;

  // Solo edificios públicos, salud, educación, clubes, parques y agua (sin comercios)
  const featuresQuery = `[out:json][timeout:60];
(
  way["leisure"~"park|pitch|recreation_ground|playground|sports_centre|stadium"](${b});
  way["landuse"~"grass|recreation_ground|meadow|industrial"](${b});
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  nwr["amenity"~"hospital|clinic|school|university|townhall|police|fire_station|library|theatre|bus_station|arts_centre"](${b});
  nwr["leisure"~"stadium|sports_centre"](${b});
);
out body geom;`;

  const buildingsQuery = `[out:json][timeout:60];
(
  way["building"](${b});
);
out body geom;`;

  const barriosQuery = `[out:json][timeout:45];
relation["boundary"="administrative"]["admin_level"="9"](${b});
out body geom;`;

  const roadsData = await queryOverpass(roadsQuery);
  const featData = await queryOverpass(featuresQuery);
  const buildData = await queryOverpass(buildingsQuery);
  let barriosData = { elements: [] };
  try {
    barriosData = await queryOverpass(barriosQuery);
  } catch (err) {
    console.warn('No se pudieron descargar polígonos admin_level=9 de barrios:', err.message);
  }

  const roads = [];
  const rails = [];
  const runways = [];
  const seenLabels = new Map();
  const roadLabels = [];
  let asphaltCount = 0;
  let dirtCount = 0;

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
    if (tags.aeroway === 'runway' || tags.aeroway === 'taxiway') {
      runways.push({ t: tags.aeroway, p: pts });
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
      living_street: 'residential',
    };
    const t = typeMap[hw] || 'residential';
    const midPt = pts[Math.floor(pts.length / 2)];
    const s = classifySurface(tags, t, midPt[0], midPt[1]);
    if (s === 'asphalt') asphaltCount++;
    else dirtCount++;

    const rawName = (tags.name || tags.ref || '').trim();
    const shortName = rawName
      .replace(/^Avenida\s+/i, 'Av. ')
      .replace(/^Calle\s+/i, 'Calle ')
      .replace(/General José de San Martín/i, 'San Martín');

    roads.push({
      t,
      s,
      n: rawName || undefined,
      p: pts,
    });

    if (shortName && pts.length >= 2) {
      let bestLen = 0;
      let bestMid = pts[0];
      let bestAngle = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const c = pts[i + 1];
        const segLen = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (segLen > bestLen) {
          bestLen = segLen;
          bestMid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
          bestAngle = Math.atan2(c[1] - a[1], c[0] - a[0]);
        }
      }
      if (bestLen < 24) continue;
      while (bestAngle > Math.PI / 2) bestAngle -= Math.PI;
      while (bestAngle < -Math.PI / 2) bestAngle += Math.PI;

      const prev = seenLabels.get(shortName) || [];
      const minSpacing = t === 'primary' || t === 'trunk' ? 160 : 140;
      const tooClose = prev.some(
        ([px, py]) => (px - bestMid[0]) ** 2 + (py - bestMid[1]) ** 2 < minSpacing * minSpacing
      );
      if (!tooClose) {
        roadLabels.push({
          n: shortName,
          x: Math.round(bestMid[0]),
          y: Math.round(bestMid[1]),
          a: Math.round(bestAngle * 100) / 100,
          t,
        });
        prev.push(bestMid);
        seenLabels.set(shortName, prev);
      }
    }
  }

  const parks = [];
  const pitches = [];
  const water = [];
  const industrial = [];
  const pois = [];

  for (const el of featData.elements || []) {
    const tags = el.tags || {};
    if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
      const poly = simplifyPoints(
        el.geometry.map((g) => toMeters(g.lat, g.lon)),
        8
      );
      if (poly.length < 3) continue;
      if (tags.natural === 'water') {
        water.push(poly);
      } else if (tags.landuse === 'industrial') {
        industrial.push(poly);
      } else if (tags.leisure === 'pitch' || tags.leisure === 'stadium') {
        pitches.push(poly);
      } else if (tags.leisure || tags.landuse) {
        parks.push(poly);
      }
      if ((tags.amenity || tags.leisure === 'stadium' || tags.leisure === 'sports_centre') && tags.name) {
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        pois.push({
          n: tags.name,
          k: tags.amenity || tags.leisure,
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
              12
            );
            if (poly.length >= 3) water.push(poly);
          }
        }
      }
    } else if (el.type === 'node' && tags.name && tags.amenity) {
      const [x, y] = toMeters(el.lat, el.lon);
      pois.push({
        n: tags.name,
        k: tags.amenity,
        x: Math.round(x),
        y: Math.round(y),
      });
    }
  }

  const buildings = [];
  for (const el of buildData.elements || []) {
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 3) continue;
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
    if (w < 4 || d < 4 || w > 180 || d > 180) continue;
    const cx = Math.round((minX + maxX) / 2);
    const cy = Math.round((minY + maxY) / 2);
    const tags = el.tags || {};
    const kind = classifyBuilding(tags, w, d);
    const levels = parseInt(tags['building:levels'] || '0', 10);
    const h =
      levels > 0
        ? Math.min(54, Math.max(9, levels * 6.5))
        : kind === 'hospital' || kind === 'civic'
          ? 24
          : kind === 'school'
            ? 14
            : kind === 'ind'
              ? 13
              : kind === 'tall'
                ? 28
                : 8 + (Math.abs(cx + cy) % 5);
    buildings.push([cx, cy, Math.round(w), Math.round(d), Math.round(h), kind]);
  }

  const uniquePois = [];
  for (const poi of pois) {
    const dup = uniquePois.some(
      (u) => u.n === poi.n && Math.hypot(u.x - poi.x, u.y - poi.y) < 120
    );
    if (!dup) uniquePois.push(poi);
  }

  // Polígonos reales de barrios oficiales (admin_level=9)
  const barrioPolys = [];
  for (const el of barriosData.elements || []) {
    if (el.type !== 'relation' || !el.tags?.name || !Array.isArray(el.members)) continue;
    const rings = [];
    for (const m of el.members) {
      if (m.role !== 'outer' || !Array.isArray(m.geometry) || m.geometry.length < 3) continue;
      const pts = simplifyPoints(
        m.geometry.map((g) => toMeters(g.lat, g.lon)),
        18
      );
      if (pts.length >= 3) rings.push(pts);
    }
    if (rings.length > 0) {
      barrioPolys.push({ name: el.tags.name, rings });
    }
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
      roadLabelCount: roadLabels.length,
      barrioPolyCount: barrioPolys.length,
      asphaltCount,
      dirtCount,
      railCount: rails.length,
      runwayCount: runways.length,
      parkCount: parks.length,
      pitchCount: pitches.length,
      waterCount: water.length,
      buildingCount: buildings.length,
      poiCount: uniquePois.length,
    },
    roads,
    roadLabels,
    barrioPolys,
    rails,
    runways,
    parks,
    pitches,
    water,
    industrial,
    buildings,
    pois: uniquePois.slice(0, 140),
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
