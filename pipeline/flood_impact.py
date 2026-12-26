"""Province-year flood damage table, and the comparison of candidate models."""

import pandas as pd, numpy as np

d = pd.read_csv("khm_disaster_records_clean.csv", encoding="utf-8-sig")
d = d[d.Event == "Flood"]
print(d[d.crop_value_impossible][["Province", "year", "Damages in crops Ha."]])
d.loc[d.crop_value_impossible, "Damages in crops Ha."] = np.nan
print(d.Province.nunique(), sorted(d.Province.unique()))
d["h"] = d["Houses Destroyed"] + d["Houses Damaged"]
q = d.groupby(["Province", "year"]).agg(
    n=("Serial", "size"),
    dea=("Deaths", "sum"),
    h=("h", "sum"),
    vic=("Victims", "max"),
    aff=("Affected", "max"),
    ev=("Evacuated", "max"),
    crop=("Damages in crops Ha.", "max"),
    cs=("Damages in crops Ha.", "sum"),
    com=("Code Commune", "nunique"),
)
print(q.describe().round(0).to_string())
print(q.groupby("year").agg(["size", "sum"])["n"].T.to_string())
k = pd.read_csv("flow/CA_014901_Kratie.txt", sep=r"\s+", header=None)
print(k[k[0] >= 1990].groupby(0)[3].agg(["max", "count"]).T.to_string())
import json, warnings

warnings.filterwarnings("ignore")
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score, average_precision_score

r = pd.read_csv("khm-rainfall-subnat-full.csv", parse_dates=["date"])
r = r[(r.adm_level == 1) & (r.adm_id != 900411)]
nm = {
    f["properties"]["adm1_srcid"]: f["properties"]["adm1_name"]
    for f in json.load(open("a1.json"))["features"]
}
r["p"] = r.PCODE.map(nm).replace({"Siemreap": "Siem Reap"})
r["y"] = r.date.dt.year
w = r[r.date.dt.month.between(5, 10)]
an = w.groupby(["p", "y"]).rfh.sum() / w.groupby(["p", "y"]).rfh_avg.sum() * 100
mx = w.assign(x=w.r1h - w.r1h_avg).groupby(["p", "y"]).x.max()
kp = k[k[1].between(6, 11)].groupby(0)[3].max() / 1000
q["ser"] = (q.dea >= 1) | (q.crop >= 1000) | (q.h >= 50) | (q.vic >= 5000)
P = sorted(d.Province.unique())
X = pd.DataFrame([(p, y) for p in P for y in range(1996, 2017)], columns=["p", "y"])
X["r"] = [an[p, y] for p, y in zip(X.p, X.y)]
X["m"] = [mx[p, y] for p, y in zip(X.p, X.y)]
X["k"] = X.y.map(kp)
X["e"] = [bool(q.ser.get((p, y), False)) for p, y in zip(X.p, X.y)]
print("serious", X.e.sum(), len(X), X.groupby("y").e.sum().to_dict())
h = pd.read_csv("h/KHM_ADM2_flood_exposure.csv")
h["c"] = h.ADM2_PCODE.astype(str).str.replace("KH", "").str.zfill(4).str[:2]
de = pd.read_csv("h/KHM_ADM2_demographics.csv")
de["c"] = de.ADM2_PCODE.astype(str).str.replace("KH", "").str.zfill(4).str[:2]
ex = h.groupby("c").RP10_female_pop_30cm.sum() / de.groupby("c").female_pop.sum() * 100
inv = {v.replace("Siemreap", "Siem Reap"): a[2:] for a, v in nm.items()}
X["x"] = X.p.map(lambda p: ex[inv[p]])
print(X.drop_duplicates("p").set_index("p").x.round(1).to_dict())
river = set(
    "Stung Treng,Kratie,Kampong Cham,Kandal,Phnom Penh,Prey Veng,Svay Rieng,Takeo,Kampong Chhnang,Kampong Thom,Pursat,Battambang,Siem Reap,Banteay Meanchey".split(
        ","
    )
)
res = {}


def run(name, fs, mk):
    pr = np.zeros(len(X))
    for y in range(1996, 2017):
        tr = X.y != y
        c = X[tr].groupby("p").e.agg(["sum", "count"])
        Z = X.copy()
        b = (c["sum"] + 1) / (c["count"] + 2)
        Z["b"] = np.log(b / (1 - b)).reindex(Z.p).values
        # leave-own-year out for training rows
        g = X[tr].groupby("p").e.transform("sum")
        cnt = 20
        bb = (g - X[tr].e + 1) / (cnt - 1 + 2)
        Z.loc[tr, "b"] = np.log(bb / (1 - bb))
        rv = Z.p.isin(river).astype(float)
        Z["kx"] = (Z.k - 52) * rv
        Z["kk"] = (Z.k - 52) * (1 - rv)
        Z["rx"] = Z.r - 100
        if mk is None:
            pr[~tr] = Z.b[~tr]
            continue
        pr[~tr] = mk().fit(Z.loc[tr, fs], X.e[tr]).predict_proba(Z.loc[~tr, fs])[:, 1]
    top = [
        X[X.y == y].assign(s=pr[X.y == y]).nlargest(5, "s").e.mean()
        for y in range(1996, 2017)
        if X[X.y == y].e.sum() >= 1
    ]
    within = [
        roc_auc_score(X.e[X.y == y], pr[X.y == y]) for y in range(1996, 2017) if 0 < X[X.y == y].e.sum() < 24
    ]
    print(
        name,
        "AUC %.3f AP %.3f top5 %.2f withinAUC %.3f"
        % (roc_auc_score(X.e, pr), average_precision_score(X.e, pr), np.mean(top), np.mean(within)),
    )
    res[name] = pr


L = lambda: make_pipeline(StandardScaler(), LogisticRegression(C=0.5))
run("history", [], None)
run("hist+rain", ["b", "rx", "m"], L)
run("hist+kratie", ["b", "kx", "kk"], L)
run("all", ["b", "rx", "m", "kx", "kk"], L)
run("all+exp", ["b", "x", "rx", "m", "kx", "kk"], L)
run("noh", ["x", "rx", "m", "kx", "kk"], L)
run("RF", ["b", "x", "rx", "m", "k"], lambda: RandomForestClassifier(300, min_samples_leaf=6, random_state=0))
X.to_pickle("x6.pkl")
