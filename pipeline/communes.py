"""Join UNICEF and WFP scores to the 2026 commune boundaries, matching on names because codes differ."""

import json, re, pandas as pd, numpy as np
from collections import defaultdict

n = lambda s: re.sub("[^a-z]", "", str(s).lower())
z = lambda s: re.sub(r"\D", "", str(s)).zfill(6)
g = json.load(open("a3.json"))
B = {z(f["properties"]["adm3_srcid"]): f["properties"] for f in g["features"]}
print("bound", len(g["features"]), len(B))
c = pd.read_excel("ccri-cambodia-model.xlsx", sheet_name="CCRI-DRM Cambodia", header=None).iloc[2:]
c = c[pd.to_numeric(c[4], errors="coerce").notna()]
C = {z(int(x[4])): list(x) for x in c.itertuples(index=False)}
w = pd.read_csv("khm_commune_flood_hazard_and_vulnerability_index.csv", dtype={"commune_code": str})
W = {z(r.commune_code): [r.commune, r.flood_hazard_index, r.district] for r in w.itertuples()}
from difflib import SequenceMatcher as SM
from scipy.optimize import linear_sum_assignment as LSA


def nz(x):
    x = str(x).lower().replace("'", "")
    x = re.sub(r"(sangkat|krong)", "", x)
    for a, c in [("muoy", "1"), ("pir", "2"), ("bei", "3"), ("buon", "4")]:
        x = re.sub(r"\b(ti )?" + a + r"\b", c, x)
    x = re.sub(r"ti (?=\d)", "", x)
    x = re.sub("[^a-z0-9]", "", x)
    for a, c in [
        ("oeu", "eu"),
        ("ae", "e"),
        ("ea", "e"),
        ("ue", "u"),
        ("ou", "o"),
        ("kh", "k"),
        ("ph", "p"),
        ("th", "t"),
        ("ch", "c"),
        ("ei", "e"),
        ("ai", "i"),
    ]:
        x = x.replace(a, c)
    return x


def match(S, name, dist):
    m = {}
    for pr in sorted({b[:2] for b in B}):
        b_ = [b for b in B if b[:2] == pr]
        k_ = [k for k in S if k[:2] == pr]
        if not k_:
            continue
        X = np.zeros((len(b_), len(k_)))
        T = X.copy()
        kn = [(nz(name(S[k])), nz(dist(S[k]))) for k in k_]
        for i, b in enumerate(b_):
            bn = nz(B[b]["adm3_name"])
            bd = nz(B[b]["adm2_name"])
            for j, (a, d) in enumerate(kn):
                q = 1.0 if a == bn else SM(None, a, bn).ratio()
                T[i, j] = q
                if q and a and bn and re.sub(r"\D", "", a) != re.sub(r"\D", "", bn):
                    T[i, j] = q = 0
                X[i, j] = q + 0.5 * (1 if d == bd else SM(None, d, bd).ratio()) + (0.05 if b == k_[j] else 0)
        for i, j in zip(*LSA(-X)):
            if T[i, j] >= 0.72:
                m[b_[i]] = (k_[j], "exact" if T[i, j] == 1 else "fuzzy")
    return m, set(S) - {v[0] for v in m.values()}


mc, uc = match(C, lambda v: v[5], lambda v: v[3])
mw, uw = match(W, lambda v: v[0], lambda v: v[2])
print(
    "ccri",
    len(mc),
    pd.Series([v[1] for v in mc.values()]).value_counts().to_dict(),
    "unused",
    [(k, C[k][5]) for k in uc],
    "noccri",
    [(b, B[b]["adm3_name"]) for b in B if b not in mc],
)
print(
    "fuzzy",
    [(B[b]["adm2_name"], B[b]["adm3_name"], C[k][3], C[k][5]) for b, (k, h) in mc.items() if h == "fuzzy"],
)
print("wfp", len(mw), len(uw))
f = lambda v: None if v is None or pd.isna(v) else round(float(v), 1)
rows = []
for ft in g["features"]:
    p = ft["properties"]
    b = z(p["adm3_srcid"])
    r = C[mc[b][0]] if b in mc else None
    fw = W[mw[b][0]][1] if b in mw else None
    if r:
        q = [r[7], r[9], r[10], r[8], r[14], r[15], r[16], r[17], r[18], r[19], r[13], r[20]]
        q = [f(x) for x in q] + [int(r[21]), int(r[23])]
    ft["properties"] = {
        "c": b,
        "n": p["adm3_name"],
        "d": p["adm2_name"],
        "p": p["adm1_name"],
        "v": q if r else None,
        "w": f(fw),
    }
D = pd.DataFrame(
    [[*x["properties"]["v"], x["properties"]["w"]] for x in g["features"] if x["properties"]["v"]],
    columns="dr fl wi he hn wash ed li pr vu ex tot rank u18 wfp".split(),
)
print(D[["fl", "wfp", "dr", "wi", "vu"]].corr("spearman").round(2))
print(pd.crosstab(D.fl.ge(5), D.wfp.ge(5)))
json.dump({b: k[0] for b, k in mc.items()}, open("ccri_match.json", "w"))
print(D.duplicated("rank").sum(), (D["rank"].astype(float)).max())
json.dump(g, open("out/communes.json", "w"), separators=(",", ":"), ensure_ascii=False)
