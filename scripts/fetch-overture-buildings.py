"""Descarga edificios reales de General Pico desde Overture Maps con ORIENTACIÓN REAL (damero 45° / ortogonal)."""
import json
import math
import os
import re
import sys
import urllib.request

CENTER_LAT = -35.659137
CENTER_LON = -63.757585
XMIN, YMIN, XMAX, YMAX = -63.796, -35.702, -63.686, -35.628
M_PER_LAT = 111320.0
M_PER_LON = 111320.0 * math.cos(math.radians(CENTER_LAT))
OUT_PATH = os.path.join("src", "data", "overtureBuildings.json")
MAX_BUILDINGS = 24000

POLY_RE = re.compile(r"POLYGON\s*\(\(([^)]+)\)")
MPOLY_RE = re.compile(r"MULTIPOLYGON\s*\(\(\(([^)]+)\)")


def get_latest_release() -> str:
    url = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/"
    req = urllib.request.Request(url, headers={"User-Agent": "SimPicoMapBuilder/4.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        xml = resp.read().decode("utf-8", errors="ignore")
    releases = sorted(re.findall(r"release/(\d{4}-\d{2}-\d{2}\.\d+)/", xml))
    if not releases:
        raise RuntimeError("No se pudo detectar el último release de Overture Maps")
    return releases[-1]


def parse_oriented_box(wkt: str):
    """Extrae el centro, largo (w), profundidad (d) y ángulo real del lado más largo."""
    if not wkt:
        return None
    m = POLY_RE.search(wkt) or MPOLY_RE.search(wkt)
    if not m:
        return None
    ring_str = m.group(1)
    pts = []
    for pair in ring_str.split(","):
        parts = pair.strip().replace("(", "").replace(")", "").split()
        if len(parts) < 2:
            continue
        lon = float(parts[0])
        lat = float(parts[1])
        x = (lon - CENTER_LON) * M_PER_LON
        y = (CENTER_LAT - lat) * M_PER_LAT
        pts.append((x, y))
    if len(pts) < 4:
        return None

    # Buscar el lado más largo para alinear la orientación real (en Pico suelen ser ±45° o 0°/90°)
    best_len = 0.0
    best_angle = 0.0
    for i in range(len(pts) - 1):
        dx = pts[i + 1][0] - pts[i][0]
        dy = pts[i + 1][1] - pts[i][1]
        seg_len = math.hypot(dx, dy)
        if seg_len > best_len:
            best_len = seg_len
            best_angle = math.atan2(dy, dx)

    # Normalizar a [-90°, 90°]
    deg = math.degrees(best_angle)
    while deg >= 90.0:
        deg -= 180.0
    while deg < -90.0:
        deg += 180.0
    rad = math.radians(deg)
    cos_a = math.cos(-rad)
    sin_a = math.sin(-rad)

    min_u = min_v = float("inf")
    max_u = max_v = float("-inf")
    for x, y in pts[:-1]:
        u = x * cos_a - y * sin_a
        v = x * sin_a + y * cos_a
        if u < min_u: min_u = u
        if u > max_u: max_u = u
        if v < min_v: min_v = v
        if v > max_v: max_v = v

    w = max_u - min_u
    d = max_v - min_v
    cu = (min_u + max_u) / 2.0
    cv = (min_v + max_v) / 2.0

    # Rotar centro de vuelta a coordenadas de mundo
    cos_p = math.cos(rad)
    sin_p = math.sin(rad)
    cx = cu * cos_p - cv * sin_p
    cy = cu * sin_p + cv * cos_p

    # Asegurar que w >= d (w es el eje largo a lo largo de deg)
    if d > w:
        w, d = d, w
        deg = deg + 90.0 if deg < 0 else deg - 90.0

    return round(cx), round(cy), round(w), round(d), round(deg)


def main():
    try:
        import duckdb
    except ImportError:
        print("duckdb no está instalado", file=sys.stderr)
        sys.exit(2)

    release = get_latest_release()
    print(f"Usando Overture Maps release: {release}")

    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial;")
    con.execute("INSTALL httpfs; LOAD httpfs;")
    con.execute("SET s3_region = 'us-west-2';")
    con.execute("SET s3_url_style = 'path';")

    s3_path = f"s3://overturemaps-us-west-2/release/{release}/theme=buildings/type=building/*"
    query = f"""
        SELECT
            ST_AsText(geometry),
            COALESCE(height, 0),
            COALESCE(num_floors, 0),
            COALESCE(subtype, ''),
            COALESCE(class, '')
        FROM read_parquet('{s3_path}', hive_partitioning=1)
        WHERE bbox.xmin >= {XMIN} AND bbox.xmax <= {XMAX}
          AND bbox.ymin >= {YMIN} AND bbox.ymax <= {YMAX}
    """
    print("Consultando polígonos orientados de General Pico en Overture Maps...")
    rows = con.execute(query).fetchall()
    print(f"Edificios encontrados en Overture: {len(rows)}")

    out = []
    for wkt, height, floors, subtype, bclass in rows:
        parsed = parse_oriented_box(wkt)
        if not parsed:
            continue
        cx, cy, w, d, deg = parsed
        if w < 5 or d < 4 or w > 120 or d > 90:
            continue
        if floors and floors > 0:
            h = min(48, max(8, round(floors * 5.2)))
        elif height and height > 0:
            h = min(48, max(8, round(height * 1.4)))
        else:
            h = 8 + (abs(cx + cy) % 5)

        sub = (subtype or bclass or "").lower()
        in_industrial = cx < -1000 and cy > 1800
        near_rail = abs(cy - (0.34 * cx - 50)) < 260
        aspect = w / max(1, d)

        kind = "r"
        if "medical" in sub or "hospital" in sub:
            kind = "h"
        elif "education" in sub or "school" in sub or "university" in sub:
            kind = "s"
        elif (
            "industrial" in sub
            or "warehouse" in sub
            or "agricultural" in sub
            or (in_industrial and w >= 18)
            or (near_rail and w >= 22)
            or (w >= 28 and aspect >= 1.5)
        ):
            kind = "i"
        elif h >= 18:
            kind = "t"

        out.append([cx, cy, w, d, h, kind, deg])

    # Conservar 100% de edificios públicos, torres y galpones; muestrear uniformemente residenciales
    if len(out) > MAX_BUILDINGS:
        priority = [b for b in out if b[5] in ("h", "s", "i", "t")]
        residential = [b for b in out if b[5] == "r"]
        residential.sort(key=lambda b: (b[0] // 70, b[1] // 70, (b[0] * 31 + b[1] * 17) % 97))
        quota = max(1500, MAX_BUILDINGS - len(priority))
        step = max(1, len(residential) / quota)
        sampled = [residential[int(i * step)] for i in range(min(quota, len(residential)))]
        out = priority + sampled

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    galpones = sum(1 for b in out if b[5] == "i")
    print(f"Guardado {OUT_PATH}: {len(out)} edificios reales ({galpones} galpones) en {size_kb:.1f} KB")


if __name__ == "__main__":
    main()
