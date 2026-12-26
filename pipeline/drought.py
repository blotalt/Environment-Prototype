"""Monthly rain and vegetation series per province, and a check against past drought reports."""

import pandas as pd, json, numpy as np

r = pd.read_csv("khm-rainfall-subnat-full.csv", parse_dates=["date"])
r = r[(r.adm_level == 1) & (r.adm_id != 900411)]
r["m"] = r.date.dt.to_period("M")
last = r.sort_values("date").groupby(["PCODE", "m"]).last()
nm = {
    f["properties"]["adm1_srcid"]: f["properties"]["adm1_name"]
    for f in json.load(open("a1.json"))["features"]
}
print(nm)
v = pd.read_csv("vhi_adm1_dekad_data.csv", skipinitialspace=True)
v["date"] = pd.to_datetime(v.Date)
print(v.Data.describe())
v["Province"] = v.Province.replace({"Otdar Meanchey": "Oddar Meanchey", "Siem Reap": "Siemreap"})
v = v[v.Province != "Area under National Administration 1"]
v["m"] = v.date.dt.to_period("M")
vm = v.groupby(["Province", "m"]).Data.mean()
print(set(v.Province) - set(nm.values()), set(nm.values()) - set(v.Province))
P = sorted(nm)
M = pd.period_range("1984-01", "2026-12", freq="M")
out = {"months": [str(m) for m in M], "prov": {}}
for k in P:
    L = last.loc[k].reindex(M)
    name = nm[k]
    vn = name if name in set(v.Province) else "Kampong Cham"
    V = vm.loc[vn].reindex(M)
    out["prov"][k] = {
        "n": name,
        "r": [None if pd.isna(x) else round(x) for x in L.r3q],
        "a": [None if pd.isna(x) else round(x) for x in L.r3h_avg],
        "v": [None if pd.isna(x) else round(x * 100) for x in V],
    }
json.dump(out, open("out/drought.json", "w"), separators=(",", ":"))
# alert + backtest
A = []
for k, o in out["prov"].items():
    for i, m in enumerate(M):
        ra, av, vh = o["r"][i], o["a"][i], o["v"][i]
        rs = 0 if ra is None or av is None or av < 100 else (2 if ra < 60 else 1 if ra < 80 else 0)
        vs = 0 if vh is None else (2 if vh < 35 else 1 if vh < 40 else 0)
        A.append((o["n"], m.year, m.month, rs, vs, rs + vs))
A = pd.DataFrame(A, columns="p y m rs vs s".split())
print(A.groupby("y").s.agg([lambda s: (s >= 2).sum(), lambda s: (s >= 1).mean().round(2)]).T.to_string())
d = pd.read_csv("khm_disaster_records_clean.csv", encoding="utf-8-sig")
d = d[d.Event == "Drought"]
print(sorted(set(d.Province) - set(nm.values())))
d["Province"] = d.Province.replace({"Siem Reap": "Siemreap"})
R = set(zip(d.Province, d.year))
print(len(R), d.groupby("year").Province.nunique().to_dict())
Y = A[(A.y.between(1996, 2016)) & A.m.between(5, 11) & (A.p != "Tboung Khmum")]
Y = (
    Y.groupby(["p", "y"])
    .agg(s=("s", "max"), rs=("rs", "max"), vs=("vs", "max"), n=("s", lambda s: (s >= 2).sum()))
    .reset_index()
)
Y["e"] = [(a, b) in R for a, b in zip(Y.p, Y.y)]
for nme, c in {
    "s>=1": Y.s >= 1,
    "s>=2": Y.s >= 2,
    "s>=3": Y.s >= 3,
    "rain": Y.rs >= 1,
    "veg": Y.vs >= 1,
    "both": (Y.rs >= 1) & (Y.vs >= 1),
}.items():
    print(
        nme,
        "flag",
        c.sum(),
        "of",
        len(Y),
        "hit",
        (c & Y.e).sum(),
        "of",
        Y.e.sum(),
        "P(report|flag)%.2f P(report|no)%.2f" % (Y.e[c].mean(), Y.e[~c].mean()),
    )
print(A[(A.y == 2026) & (A.m >= 10) & (A.s > 0)].to_string())
