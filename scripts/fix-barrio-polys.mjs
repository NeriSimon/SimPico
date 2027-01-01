import fs from 'node:fs';
import path from 'node:path';

// Misma proyección exacta que scripts/fetch-general-pico-osm.mjs
const CENTER_LAT = -35.659137;
const CENTER_LON = -63.757585;
const M_PER_LAT = 111320;
const M_PER_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

const BBOX = {
  south: -35.72,
  west: -63.84,
  north: -35.61,
  east: -63.66,
};

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function toMeters(lat, lon) {
  const x = (lon - CENTER_LON) * M_PER_LON;
  const y = (CENTER_LAT - lat) * M_PER_LAT;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function simplifyClosedRing(pts, minDist = 8) {
  if (pts.length <= 4) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= minDist) {
      out.push(p);
      last = p;
    }
  }
  const end = pts[pts.length - 1];
  if (Math.hypot(end[0] - out[0][0], end[1] - out[0][1]) > 1) {
    out.push(end);
  }
  out.push([out[0][0], out[0][1]]);
  return out;
}

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function stitchSegments(rawSegments, tol = 6) {
  const segs = rawSegments.filter((s) => s.length >= 2).map((s) => s.slice());
  const rings = [];

  while (segs.length > 0) {
    let cur = segs.shift();
    let changed = true;

    while (changed) {
      changed = false;
      const head = cur[0];
      const tail = cur[cur.length - 1];

      // Si ya cerró con el inicio, dejar de unir a este anillo
      if (cur.length >= 4 && dist(head, tail) <= tol) break;

      let bestIdx = -1;
      let bestMode = '';
      let bestD = tol;

      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const sh = s[0];
        const st = s[s.length - 1];

        const d1 = dist(tail, sh);
        if (d1 <= bestD) { bestD = d1; bestIdx = i; bestMode = 'tail-head'; }
        const d2 = dist(tail, st);
        if (d2 <= bestD) { bestD = d2; bestIdx = i; bestMode = 'tail-tail'; }
        const d3 = dist(head, st);
        if (d3 <= bestD) { bestD = d3; bestIdx = i; bestMode = 'head-tail'; }
        const d4 = dist(head, sh);
        if (d4 <= bestD) { bestD = d4; bestIdx = i; bestMode = 'head-head'; }
      }

      if (bestIdx >= 0) {
        const s = segs.splice(bestIdx, 1)[0];
        if (bestMode === 'tail-head') cur = cur.concat(s.slice(1));
        else if (bestMode === 'tail-tail') cur = cur.concat(s.slice(0, -1).reverse());
        else if (bestMode === 'head-tail') cur = s.concat(cur.slice(1));
        else if (bestMode === 'head-head') cur = s.slice(1).reverse().concat(cur);
        changed = true;
      }
    }

    // Cerrar el anillo uniendo último punto con el primero si tiene al menos 3 vértices
    if (cur.length >= 3) {
      const closed = simplifyClosedRing(cur, 8);
      if (closed.length >= 4) rings.push(closed);
    }
  }

  return rings;
}

function stitchWithFallback(rawSegments) {
  let rings = stitchSegments(rawSegments, 6);
  // Si quedaron varios fragmentos abiertos del mismo polígono exterior, intentar un segundo pase con mayor tolerancia
  if (rings.length > 1) {
    const merged = stitchSegments(rawSegments, 30);
    if (merged.length > 0 && merged.length < rings.length) {
      rings = merged;
    }
  }
  return rings.filter((r) => Math.abs(signedArea(r)) > 5000);
}

function signedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area * 0.5;
}

function centroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const a = x0 * y1 - x1 * y0;
    area += a;
    cx += (x0 + x1) * a;
    cy += (y0 + y1) * a;
  }
  area *= 0.5;
  if (Math.abs(area) < 1) {
    const sx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const sy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    return [Math.round(sx), Math.round(sy)];
  }
  return [Math.round(cx / (6 * area)), Math.round(cy / (6 * area))];
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

async function queryOverpass(ql) {
  let lastErr;
  for (const url of ENDPOINTS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`Consultando ${url} (intento ${attempt})...`);
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'SimPico/1.5 (https://github.com/NeriSimon/SimPico)',
            Accept: 'application/json',
          },
          body: new URLSearchParams({ data: ql }).toString(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
        return await res.json();
      } catch (err) {
        console.warn(`Fallo ${url} intento ${attempt}:`, err.message);
        lastErr = err;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }
  throw lastErr;
}

async function main() {
  const mapPath = path.resolve('src/data/generalPicoMap.json');
  const mapData = JSON.parse(fs.readFileSync(mapPath, 'utf8'));

  const ql = `[out:json][timeout:45];
relation["boundary"="administrative"]["admin_level"="9"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
out geom;`;

  const data = await queryOverpass(ql);
  const barrioPolys = [];

  for (const el of data.elements || []) {
    if (el.type !== 'relation' || !el.tags?.name || !Array.isArray(el.members)) continue;
    const rawSegs = [];
    for (const m of el.members) {
      if (m.role !== 'outer' || !Array.isArray(m.geometry) || m.geometry.length < 2) continue;
      rawSegs.push(m.geometry.map((g) => toMeters(g.lat, g.lon)));
    }
    if (rawSegs.length === 0) continue;
    const rings = stitchWithFallback(rawSegs);
    if (rings.length === 0) {
      console.warn(`Polígono vacío luego de coser: ${el.tags.name}`);
      continue;
    }
    // Ordenar anillos por área descendente
    rings.sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
    barrioPolys.push({ name: el.tags.name.trim(), rings });
  }

  // Polígonos complementarios para barrios en expansión no presentes como relación admin_level=9 en OSM
  const hasName = (n) => barrioPolys.some((p) => p.name.toLowerCase() === n.toLowerCase());
  if (!hasName('Barrio Federal / Bicentenario')) {
    // Delimitado por Calles 405–452 / 438–444 en el sector norte (centro real aprox. 250, -2340)
    barrioPolys.push({
      name: 'Barrio Federal / Bicentenario',
      rings: [[
        [-380, -2060],
        [860, -2060],
        [860, -2640],
        [-380, -2640],
        [-380, -2060],
      ]],
    });
  }
  if (!hasName('La Loma')) {
    // Sector noreste (Calles 405–415, 460–472, aprox. 1634, -2010)
    barrioPolys.push({
      name: 'La Loma',
      rings: [[
        [1240, -1720],
        [2040, -1720],
        [2040, -2300],
        [1240, -2300],
        [1240, -1720],
      ]],
    });
  }

  mapData.barrioPolys = barrioPolys;
  if (mapData.meta) {
    mapData.meta.barrioPolyCount = barrioPolys.length;
  }

  fs.writeFileSync(mapPath, JSON.stringify(mapData));

  console.log(`\nGuardados ${barrioPolys.length} polígonos cerrados en ${mapPath}:`);
  for (const p of barrioPolys) {
    const r = p.rings[0];
    const [cx, cy] = centroid(r);
    const inside = pointInPoly(cx, cy, r);
    const areaHa = Math.round(Math.abs(signedArea(r)) / 10000);
    console.log(
      `${p.name.padEnd(32)} | rings=${p.rings.length} | verts=${String(r.length).padStart(3)} | area=${String(areaHa).padStart(3)} ha | centroid=(${cx}, ${cy}) | inside=${inside}`
    );
  }
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
