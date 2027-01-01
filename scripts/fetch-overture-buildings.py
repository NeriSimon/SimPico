"""Descarga los edificios reales de General Pico desde Overture Maps (AWS S3 público via DuckDB)."""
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
MAX_BUILDINGS = 16000


def get_latest_release() -> str:
    url = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/"
    req = urllib.request.Request(url, headers={"User-Agent": "SimPicoMapBuilder/3.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        xml = resp.read().decode("utf-8", errors="ignore")
    releases = sorted(re.findall(r"release/(\d{4}-\d{2}-\d{2}\.\d+)/", xml))
    if not releases:
        raise RuntimeError("No se pudo detectar el último release de Overture Maps")
    return releases[-1]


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
            bbox.xmin, bbox.ymin, bbox.xmax, bbox.ymax,
            COALESCE(height, 0),
            COALESCE(num_floors, 0),
            COALESCE(subtype, ''),
            COALESCE(class, '')
        FROM read_parquet('{s3_path}', hive_partitioning=1)
        WHERE bbox.xmin >= {XMIN} AND bbox.xmax <= {XMAX}
          AND bbox.ymin >= {YMIN} AND bbox.ymax <= {YMAX}
    """
    print("Consultando edificios reales de General Pico en Overture Maps...")
    rows = con.execute(query).fetchall()
    print(f"Edificios encontrados en Overture: {len(rows)}")

    out = []
    for xmin, ymin, xmax, ymax, height, floors, subtype, bclass in rows:
        lat_c = (ymin + ymax) / 2.0
        lon_c = (xmin + xmax) / 2.0
        cx = round((lon_c - CENTER_LON) * M_PER_LON)
        cy = round((CENTER_LAT - lat_c) * M_PER_LAT)
        w = round((xmax - xmin) * M_PER_LON)
        d = round((ymax - ymin) * M_PER_LAT)
        if w < 4 or d < 4 or w > 110 or d > 110:
            continue
        if floors and floors > 0:
            h = min(48, max(8, round(floors * 5.2)))
        elif height and height > 0:
            h = min(48, max(8, round(height * 1.4)))
        else:
            h = 8 + (abs(cx + cy) % 5)

        kind = "r"
        sub = (subtype or bclass or "").lower()
        if "medical" in sub or "hospital" in sub:
            kind = "h"
        elif "education" in sub or "school" in sub or "university" in sub:
            kind = "s"
        elif "industrial" in sub or "warehouse" in sub or max(w, d) >= 34:
            kind = "i"
        elif h >= 18:
            kind = "t"
        out.append([cx, cy, w, d, h, kind])

    # Conservar 100% de edificios públicos e industriales y muestrear uniformemente las casas en TODA la ciudad
    if len(out) > MAX_BUILDINGS:
        priority = [b for b in out if b[5] in ("h", "s", "i", "t")]
        residential = [b for b in out if b[5] == "r"]
        # Muestreo espacial uniforme por grilla de 80m para cubrir Centro, Ranqueles, Plan Federal, Rucci y El Molino
        residential.sort(key=lambda b: (b[0] // 80, b[1] // 80, (b[0] * 31 + b[1] * 17) % 97))
        quota = max(1000, MAX_BUILDINGS - len(priority))
        step = max(1, len(residential) / quota)
        sampled = [residential[int(i * step)] for i in range(min(quota, len(residential)))]
        out = priority + sampled

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"Guardado {OUT_PATH}: {len(out)} edificios reales ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
