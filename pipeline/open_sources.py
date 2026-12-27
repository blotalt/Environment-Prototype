"""Fetch the keyless open data used by the 25 project prototypes and write small files to data/.

    python pipeline/open_sources.py [cache folder]

Standard library only. Needs a connection. Mostly waits for the 115 MB storm track file, so keep the cache folder.
"""

import csv, json, pathlib, sys, time, urllib.parse, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
CACHE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".cache")
CACHE.mkdir(parents=True, exist_ok=True)
START, END = "2026-01-01", "2026-12-25"
DAILY = {
    "tx": "temperature_2m_max",
    "tn": "temperature_2m_min",
    "rh": "relative_humidity_2m_mean",
    "rain": "precipitation_sum",
    "gust": "wind_gusts_10m_max",
    "et0": "et0_fao_evapotranspiration",
    "cape": "cape_max",
}


def fetch(name, url):
    """Download once and keep the raw file, so a rerun does not ask the source again."""
    f = CACHE / name
    if not f.exists():
        for wait in (5, 20, 65, 0):
            try:
                with urllib.request.urlopen(url, timeout=600) as r:
                    f.write_bytes(r.read())
                break
            except OSError as e:
                if not wait:
                    raise
                print("retrying", name, e)
                time.sleep(wait)
        time.sleep(1)
    return f


def api(name, host, path, **q):
    url = f"https://{host}.open-meteo.com/v1/{path}?" + urllib.parse.urlencode(q, safe=",/")
    return json.loads(fetch(name, url).read_text("utf-8"))


def save(name, value):
    f = DATA / name
    f.write_text(json.dumps(value, separators=(",", ":"), ensure_ascii=False), "utf-8")
    print(name, f.stat().st_size // 1024, "KB")


def rings(g):
    return [p[0] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]


def inside(x, y, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def centre(g):
    """Area centroid of the largest part."""
    best = (0, 0, 0)
    for r in rings(g):
        a = cx = cy = 0
        for (x1, y1), (x2, y2) in zip(r, r[1:]):
            k = x1 * y2 - x2 * y1
            a, cx, cy = a + k, cx + (x1 + x2) * k, cy + (y1 + y2) * k
        if abs(a) > abs(best[0]):
            best = (a, cx / (3 * a), cy / (3 * a))
    return round(best[1], 3), round(best[2], 3)


provinces = json.loads((DATA / "provinces.json").read_text("utf-8"))["features"]
P = {f["properties"]["adm1_srcid"]: (f["properties"]["adm1_name"], centre(f["geometry"]), rings(f["geometry"])) for f in provinces}


def weather():
    out = {"days": None, "prov": {}}
    for k, (name, (lon, lat), _) in P.items():
        at = dict(latitude=lat, longitude=lon, start_date=START, end_date=END, timezone="Asia/Bangkok")
        d = api(f"wx-{k}.json", "historical-forecast-api", "forecast", daily=",".join(DAILY.values()), **at)["daily"]
        h = api(f"air-{k}.json", "air-quality-api", "air-quality", hourly="pm2_5", **at)["hourly"]
        pm = defaultdict(list)
        for t, v in zip(h["time"], h["pm2_5"]):
            if v is not None:
                pm[t[:10]].append(v)
        out["days"] = out["days"] or d["time"]
        assert out["days"] == d["time"], name
        o = {"n": name, "at": [lon, lat]}
        for a, b in DAILY.items():
            o[a] = [None if v is None else round(v, 1) if a not in ("cape", "rh") else round(v) for v in d[b]]
        o["pm"] = [round(sum(pm[t]) / len(pm[t]), 1) if len(pm[t]) >= 18 else None for t in d["time"]]
        out["prov"][k] = o
    save("weather.json", out)


def rivers():
    """GloFAS cells do not line up with gauges, so take the wettest cell close to each town."""
    # The request starts in 1984, but the service only returns values from 1997.
    out = {}
    for name, lon, lat in [("Stung Treng", 105.95, 13.53), ("Kratie", 106.02, 12.48), ("Kampong Cham", 105.47, 11.99)]:
        cells = [(round(lon + i * 0.05, 3), round(lat + j * 0.05, 3)) for i in range(-3, 4) for j in range(-3, 4)]
        probe = api(
            f"river-probe-{name}.json", "flood-api", "flood", daily="river_discharge", start_date="2024-09-01", end_date="2024-09-02",
            latitude=",".join(str(c[1]) for c in cells), longitude=",".join(str(c[0]) for c in cells),
        )
        best = max(range(len(cells)), key=lambda i: probe[i]["daily"]["river_discharge"][0] or 0)
        d = api(
            f"river-{name}.json", "flood-api", "flood", daily="river_discharge", start_date="1984-01-01", end_date=END,
            latitude=cells[best][1], longitude=cells[best][0],
        )["daily"]
        m = defaultdict(list)
        for t, v in zip(d["time"], d["river_discharge"]):
            if v is not None:
                m[t[:7]].append(v)
        out[name] = {"at": cells[best], "m": {t: round(sum(v) / len(v)) for t, v in m.items()}, "peak": {}}
        for t, v in zip(d["time"], d["river_discharge"]):
            if v is not None:
                out[name]["peak"][t[:4]] = max(out[name]["peak"].get(t[:4], 0), round(v))
        print(name, cells[best], "peaks", list(out[name]["peak"].items())[-4:])
    save("rivers.json", out)


def fires():
    pts = []
    for sat, folder in [("J1", "noaa-20-viirs-c2"), ("SUOMI", "suomi-npp-viirs-c2")]:
        f = fetch(f"fires-{sat}.csv", f"https://firms.modaps.eosdis.nasa.gov/data/active_fire/{folder}/csv/{sat}_VIIRS_C2_SouthEast_Asia_7d.csv")
        for r in csv.DictReader(f.open(encoding="utf-8")):
            x, y = float(r["longitude"]), float(r["latitude"])
            if 102.3 < x < 107.7 and 10.3 < y < 14.8:
                k = next((k for k, v in P.items() if any(inside(x, y, ring) for ring in v[2])), None)
                if k:
                    pts.append([round(x, 3), round(y, 3), r["acq_date"], r["confidence"][0], round(float(r["frp"]), 1), k, sat[0]])
    save("fires.json", {"points": pts, "days": sorted({p[2] for p in pts})})
    print(len(pts), "fire points")


def storms():
    f = fetch("ibtracs-wp.csv", "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.WP.list.v04r01.csv")
    T = defaultdict(lambda: ["", 0, []])
    with f.open(encoding="utf-8") as h:
        for r in csv.DictReader(h):
            if not r["SEASON"].strip().isdigit() or int(r["SEASON"]) < 1980 or r["ISO_TIME"][11:13] not in ("00", "06", "12", "18"):
                continue
            x, y = float(r["LON"]), float(r["LAT"])
            w = next((float(r[c]) for c in ("USA_WIND", "TOKYO_WIND", "CMA_WIND") if r[c].strip()), None)
            t = T[r["SID"]]
            t[0], t[1] = r["NAME"].title(), int(r["SEASON"])
            t[2].append([round(x, 1), round(y, 1), w, r["ISO_TIME"][:13]])
    near = [t for t in T.values() if any(101 < p[0] < 109 and 9 < p[1] < 16 for p in t[2])]
    for t in near:
        t[2] = [p for p in t[2] if 97 < p[0] < 122 and 4 < p[1] < 24]
    save("storms.json", near)
    print(len(near), "storms", near[-1][:2])


def crops():
    f = fetch("yield.json", "https://api.worldbank.org/v2/country/KHM/indicator/AG.YLD.CREL.KG?format=json&per_page=100")
    rows = json.loads(f.read_text("utf-8"))[1]
    save("yield.json", {r["date"]: round(r["value"]) for r in sorted(rows, key=lambda r: r["date"]) if r["value"]})


# Each step uses a different source, so they run side by side without asking more of any one server.
with ThreadPoolExecutor() as pool:
    for job in [pool.submit(step) for step in (crops, fires, rivers, storms, weather)]:
        job.result()
