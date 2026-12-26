"""Build the district flood exposure table."""

import pandas as pd, json, re, numpy as np, geopandas as gpd

z = lambda s: re.sub(r"\D", "", str(s)).zfill(4)
g = json.load(open("a2.json"))
nm = {
    z(f["properties"]["adm2_srcid"]): (f["properties"]["adm2_name"], f["properties"]["adm1_name"])
    for f in g["features"]
}
t = None
for f in ["demographics", "flood_exposure", "evacuability", "access", "facilities"]:
    d = pd.read_csv(f"h/KHM_ADM2_{f}.csv").drop(columns=["ADM_PCODE"], errors="ignore")
    d["k"] = d.ADM2_PCODE.map(z)
    d = d.drop(columns="ADM2_PCODE").set_index("k")
    t = d if t is None else t.join(d)
c = json.load(open("out/communes.json"))
u = {}
b3 = json.load(open("a3.json"))
dc = {
    re.sub(r"\D", "", f["properties"]["adm3_srcid"]).zfill(6): z(f["properties"]["adm2_srcid"])
    for f in b3["features"]
}
for f in c["features"]:
    p = f["properties"]
    if p["v"]:
        k = dc[p["c"]]
        u[k] = u.get(k, 0) + p["v"][13]
t["u18"] = pd.Series(u)
t["ratio"] = t.u18 / t.total_pop
t["name"] = [nm.get(k, ("?", "?"))[0] for k in t.index]
t["prov"] = [nm.get(k, ("?", "?"))[1] for k in t.index]
print("missing heigit", [nm[k] for k in nm if k not in t.index], "extra", [k for k in t.index if k not in nm])
print(t.ratio.describe().round(2).to_dict())
print(
    t[(t.ratio > 0.7) | (t.ratio < 0.18) | (t.index.str[:2] == "25")][
        ["name", "prov", "total_pop", "u18", "ratio"]
    ].to_string()
)
t["ex"] = (t.RP10_female_pop_30cm / t.female_pop * t.total_pop).round()
t["ex100"] = (t.RP100_female_pop_30cm / t.female_pop * t.total_pop).round()
print(t.total_pop.sum(), t.ex.sum(), t.ex100.sum())
print(
    t[
        [
            "RP10_evac_time_minutes_median",
            "RP10_evac_time_minutes_mean",
            "RP10_education_30cm_count",
            "education_count",
            "RP10_hospitals_30cm_count",
            "access_pop_hospitals_1h",
        ]
    ]
    .describe()
    .round(1)
    .to_string(),
    t.isna().sum()[lambda s: s > 0].to_dict(),
)
t.to_pickle("t4.pkl")
s = gpd.read_file("a1f4_school_flood_prone.geojson").to_crs(4326)
e = gpd.read_file("evac/EvacuationSites_PUR_OMC.shp")
print(
    e.PROVINCE.value_counts().to_dict(),
    e.SITE_TYPE.value_counts().to_dict(),
    e.FAMI_DISAS.describe().to_dict(),
    e.TOILETS.unique()[:12],
    e.is_empty.sum(),
    e.total_bounds,
    s.total_bounds,
    s.duplicated("SCHOOL_COD").sum(),
)
m = s[s.PROVINCE == "Pursat"].to_crs(32648)
q = e.to_crs(32648)
q = q[q.PROVINCE.str.contains("Pursat")]
d = m.geometry.apply(lambda p: q.distance(p).min() / 1000)
print(d.describe(), m[d > 5][["SCHOOL_NAM", "DISTRICT"]].assign(d=d).to_string())
