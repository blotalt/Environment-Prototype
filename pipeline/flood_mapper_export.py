"""Export tiles, model weights and accuracy figures for the browser."""

import json, numpy as np, rasterio, glob, os, zlib, struct, pandas as pd, sys

from pyproj import Transformer

J = json.load(open("out/m5.json"))
pick = "52610 1248200 16233 382276 922373 98310 774566 596495 1191208 474783 1111068 269835".split()
Q = lambda a, lo, hi: np.clip(np.round((np.nan_to_num(a, nan=lo) - lo) / (hi - lo) * 255), 0, 255).astype(
    "uint8"
)


def png(a, f):
    h, w, _ = a.shape
    raw = np.zeros((h, w * 3 + 1), "uint8")
    raw[:, 0] = 1
    b = a.reshape(h, -1).astype(int)
    d = b.copy()
    d[:, 3:] -= b[:, :-3]
    raw[:, 1:] = d % 256
    c = lambda t, x: struct.pack(">I", len(x)) + t + x + struct.pack(">I", zlib.crc32(t + x))
    open(f, "wb").write(
        b"\x89PNG\r\n\x1a\n"
        + c(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + c(b"IDAT", zlib.compress(raw.tobytes(), 7))
        + c(b"IEND", b"")
    )


iou = lambda c: c[0] / max(1, c[0] + c[1] + c[2])
T = []
for i in pick:
    l = rasterio.open(f"s1/LabelHand/Mekong_{i}_LabelHand.tif").read(1)
    s = rasterio.open(f"s1/S1Hand/Mekong_{i}_S1Hand.tif").read()
    l = np.where(np.isfinite(s).all(0), l, -1)
    png(
        np.stack([Q(s[0], -30, 0), Q(s[1], -40, 0), np.choose(l + 1, [128, 0, 255]).astype("uint8")], -1),
        f"out/flood-mapper/t{i}.png",
    )
    b = J["bounds"][i]
    T.append(
        dict(
            id=i,
            fold=J["fold"][i],
            at=[round((b[1] + b[3]) / 2, 3), round((b[0] + b[2]) / 2, 3)],
            w=round(float((l == 1).sum() / (l >= 0).sum() * 100), 1),
            iou=round(iou(J["R"][i]["m"][4]), 2),
            ot=round(iou(J["R"][i]["o"]), 2),
            conf=J["R"][i]["m"][4],
        )
    )
S = lambda f: np.sum([f(r) for r in J["R"].values()], 0)
met = lambda c: [round(iou(c), 3), round(c[0] / (c[0] + c[1]), 3), round(c[0] / (c[0] + c[2]), 3)]
O = "products/"
r = pd.read_csv("reference_data_cambodia_20241001.csv")
r = r[(~r.flagged) & ((r["water?:yes"] == 100) | (r["water?:no"] == 100))]
y = (r["water?:yes"] == 100).values
x, z = Transformer.from_crs(4326, 32648, always_xy=True).transform(r.center_lon, r.center_lat)
N = dict(
    dswxhls="DSWx-HLS (optical)",
    dswxs1="DSWx-S1 (radar)",
    gfm="GFM (radar)",
    hydrafloods="HYDRAFloods",
    hydrosar="HydroSAR (radar)",
    mcdwd="MCDWD (optical, 250 m)",
    vfm="VFM (optical, 375 m)",
)
P = []
for k, n in N.items():
    with rasterio.open(O + k + "_cambodia.tif") as d:
        v = np.array([a[0] for a in d.sample(zip(x, z))])
    g = v < 2
    q = v == 1
    c = [int((q & y & g).sum()), int((q & ~y & g).sum()), int((~q & y & g).sum()), int((~q & ~y & g).sum())]
    P.append([n, *met(c), int(g.sum())])
P.sort(key=lambda a: -a[1])
print(P, len(r), y.sum())
o = dict(
    models=J["models"], tiles=T, all=dict(m=met(S(lambda r: r["m"][4])), o=met(S(lambda r: r["o"]))), prod=P
)
json.dump(o, open("out/flood-mapper/model.json", "w"), separators=(",", ":"))
print(o["all"], [(t["id"], t["iou"], t["ot"]) for t in T])
