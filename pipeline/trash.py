"""Build data/trash.json from the trash CSVs: python pipeline/trash.py path/to/cambodia_trash_csv.zip"""
import csv, io, json, pathlib, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
RENAME = {"Siem Reap": "Siemreap", "Thboung Khmum": "Tboung Khmum"}
MAKEUP = ["food", "paper", "plastic", "metal", "textile", "glass", "wood_dry_matter", "other"]
z = zipfile.ZipFile(sys.argv[1])


def rows(name):
    return list(csv.DictReader(io.StringIO(z.read(f"csv/{name}.csv").decode("utf-8-sig"))))


def number(text):
    """Blank stays blank. Pursat is printed as ranges such as 50–65, so the middle is used."""
    if not text:
        return None
    parts = [float(x) for x in text.split("–")]
    value = sum(parts) / len(parts)
    return int(value) if value == int(value) else value


geo = json.loads((ROOT / "data/provinces.json").read_text("utf-8"))
code = {f["properties"]["adm1_name"]: f["properties"]["adm1_srcid"] for f in geo["features"]}
find = lambda name: code[RENAME.get(name, name)]

prov = {}
for r in rows("waste_by_province_2021"):
    prov[find(r["province"])] = [number(r[k]) for k in ("cities_districts", "with_service", "generated_t_per_day", "collected_t_per_day", "landfills", "landfill_ha", "incinerators")]
assert len(prov) == 25

makeup = [[r["place"], None if r["place"].startswith("Cambodia") else find(r["place"]), *[number(r[k + "_pct"]) for k in MAKEUP]] for r in rows("waste_composition")]

methane = {"months": [], "prov": {}, "city": {}}
source = sorted(rows("waste_methane_monthly"), key=lambda r: (int(r["year"]), int(r["month"])))
for r in source:
    month = f"{r['year']}-{int(r['month']):02d}"
    if month not in methane["months"]:
        methane["months"].append(month)
    if r["level"] == "Province":
        methane["prov"].setdefault(find(r["place"]), []).append(round(float(r["methane_t"]), 2))
    elif r["level"] == "City":
        methane["city"].setdefault(r["place"], []).append(round(float(r["methane_t"]), 2))
assert all(len(v) == len(methane["months"]) for g in ("prov", "city") for v in methane[g].values())

khans = [["KH" + r["district_code"], r["khan"], *[number(r[k]) for k in ("population", "area_km2", "trash_carts", "urban_poor_communities")]] for r in rows("phnom_penh_trash_carts")]

out = {"prov": dict(sorted(prov.items())), "makeup": makeup, "methane": {**methane, "prov": dict(sorted(methane["prov"].items())), "city": dict(sorted(methane["city"].items()))}, "khans": khans}
(ROOT / "data/trash.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf-8")
print(len(prov), "provinces,", len(khans), "khans,", len(methane["months"]), "months")
