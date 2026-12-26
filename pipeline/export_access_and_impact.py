"""Fit the chosen flood impact model and export data for the two flood planning tools."""

import pandas as pd, numpy as np, json, re, geopandas as gpd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

R = lambda v, n=0: None if pd.isna(v) else (round(float(v), n) if n else int(round(float(v))))
# ---- project 6
X = pd.read_pickle("x6.pkl")
river = set(
    "Stung Treng,Kratie,Kampong Cham,Kandal,Phnom Penh,Prey Veng,Svay Rieng,Takeo,Kampong Chhnang,Kampong Thom,Pursat,Battambang,Siem Reap,Banteay Meanchey".split(
        ","
    )
)


def prep(X, tr):
    c = X[tr].groupby("p").e.agg(["sum", "count"])
    Z = X.copy()
    b = (c["sum"] + 1) / (c["count"] + 2)
    full = np.log(b / (1 - b))
    Z["b"] = full.reindex(Z.p).values
    g = X[tr].groupby("p").e.transform("sum")
    n = X[tr].groupby("p").e.transform("count")
    bb = (g - X.e[tr] + 1) / (n + 1)
    Z.loc[tr, "b"] = np.log(bb / (1 - bb))
    rv = Z.p.isin(river).astype(float)
    Z["kx"] = (Z.k - 52) / 10 * rv
    Z["kk"] = (Z.k - 52) / 10 * (1 - rv)
    return Z, full


fs = ["b", "kx", "kk"]
pr = np.zeros(len(X))
hist = np.zeros(len(X))
for y in range(1996, 2017):
    tr = X.y != y
    Z, f = prep(X, tr)
    m = LogisticRegression().fit(Z.loc[tr, fs], X.e[tr])
    pr[~tr] = m.predict_proba(Z.loc[~tr, fs])[:, 1]
    hist[~tr] = 1 / (1 + np.exp(-Z.b[~tr]))
print("AUC", roc_auc_score(X.e, pr), roc_auc_score(X.e, hist))
X["pr"] = pr
X["hi"] = hist
t5 = lambda c: [X[X.y == y].nlargest(5, c).e.sum() for y in range(1996, 2017)]
print("top5 hits", sum(t5("pr")), "/105 history", sum(t5("hi")), "random", 5 * X.e.mean() * 21)
cal = X.groupby(pd.cut(X.pr, [0, 0.15, 0.3, 0.45, 0.6, 1])).agg(
    n=("e", "size"), p=("pr", "mean"), o=("e", "mean")
)
print(cal)
Z, f = prep(X, X.y > 0)
m = LogisticRegression().fit(Z[fs], X.e)
print(m.coef_, m.intercept_)
json.dump(
    dict(
        coef=[round(x, 4) for x in m.coef_[0]],
        int=round(m.intercept_[0], 4),
        b={("Siemreap" if p == "Siem Reap" else p): round(v, 4) for p, v in f.items()},
        river=["Siemreap" if p == "Siem Reap" else p for p in sorted(river)],
        k={int(y): round(v, 1) for y, v in X.groupby("y").k.first().items()},
        rows=[
            ["Siemreap" if r.p == "Siem Reap" else r.p, int(r.y), round(r.pr, 3), int(r.e), R(r.r)]
            for r in X.itertuples()
        ],
        cal=[[int(a.n), round(a.p, 3), round(a.o, 3)] for a in cal.itertuples()],
    ),
    open("out/flood-impact.json", "w"),
    separators=(",", ":"),
)
X["big"] = X.k >= 52
print(X.groupby("big").e.mean(), X.groupby(["big", "y"]).e.sum().to_dict())
print("corr rain/e", X.r.corr(X.e.astype(float)), X.groupby("y")[["r", "k", "e"]].mean().corr())
# ---- project 4
t = pd.read_pickle("t4.pkl")
D = {}
for k, r in t.iterrows():
    D[k] = [
        R(r.total_pop),
        R(r.ex),
        R(r.ex100),
        R(r.RP10_evac_time_minutes_median, 1),
        R(r.RP100_evac_time_minutes_median, 1),
        R(r.education_count),
        R(r.RP10_education_30cm_count),
        R(r.hospitals_count),
        R(r.RP10_hospitals_30cm_count),
        R(min(1, r.access_pop_hospitals_1h / r.total_pop) * 100),
    ]
s = gpd.read_file("a1f4_school_flood_prone.geojson").to_crs(4326)
e = gpd.read_file("evac/EvacuationSites_PUR_OMC.shp")
q = e[e.PROVINCE == "Pursat"].to_crs(32648)
u = s.to_crs(32648)
dist = [
    round(q.distance(p).min() / 1000, 1) if v == "Pursat" else None for p, v in zip(u.geometry, s.PROVINCE)
]
json.dump(
    dict(
        d=D,
        schools=[
            [round(g.x, 4), round(g.y, 4), n, di, p, int(en), dd]
            for g, n, di, p, en, dd in zip(
                s.geometry, s.SCHOOL_NAM, s.DISTRICT, s.PROVINCE, s.Enrol_2012, dist
            )
        ],
        sites=[
            [round(g.x, 4), round(g.y, 4), str(ty).strip().capitalize(), p, R(f)]
            for g, ty, p, f in zip(e.geometry, e.SITE_TYPE, e.PROVINCE, e.FAMI_DISAS)
        ],
    ),
    open("out/flood-access.json", "w"),
    separators=(",", ":"),
    ensure_ascii=False,
)
print(s.Enrol_2012.sum(), t[["ex", "RP10_education_30cm_count", "education_count"]].sum())
