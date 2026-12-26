"""Train and cross-validate the water model on the 30 labelled radar tiles."""

import rasterio, glob, numpy as np, os, json, sys
from scipy.ndimage import uniform_filter, minimum_filter
from sklearn.neural_network import MLPClassifier
from sklearn.cluster import KMeans
from concurrent.futures import ProcessPoolExecutor

Q = lambda a, lo, hi: np.clip(np.round((np.nan_to_num(a, nan=lo) - lo) / (hi - lo) * 255), 0, 255).astype(
    "uint8"
)
T = {}
for f in sorted(glob.glob("s1/LabelHand/*")):
    i = os.path.basename(f)[7:-14]
    r = rasterio.open(f)
    l = r.read(1)
    s = rasterio.open(f"S1".replace("S1", "s1/S1Hand/") + f"Mekong_{i}_S1Hand.tif").read()
    l = np.where(np.isfinite(s).all(0), l, -1)
    T[i] = (Q(s[0], -30, 0), Q(s[1], -40, 0), l, r.bounds)
ids = list(T)
cen = np.array([[T[i][3].left, T[i][3].bottom] for i in ids])


def feat(vv, vh):  # exactly reproducible in the browser: box means on quantised 8-bit values
    a = vv / 255.0
    b = vh / 255.0
    o = [a, b]
    for k in (5, 15):
        o += [uniform_filter(a, k, mode="nearest"), uniform_filter(b, k, mode="nearest")]
    return np.stack(o, -1).reshape(-1, 6)


# five folds in north-south strips so held-out tiles are mostly away from training tiles
od = np.argsort(cen[:, 1])
fold = np.zeros(len(ids), int)
for j, ch in enumerate(np.array_split(od, 5)):
    fold[ch] = j


def otsu(x):
    h, _ = np.histogram(x, 256, (0, 256))
    p = h / h.sum()
    w = p.cumsum()
    m = (p * np.arange(256)).cumsum()
    v = (m[-1] * w - m) ** 2 / np.maximum(w * (1 - w), 1e-9)
    return v[1:-1].argmax() + 1


def one(j):
    rng = np.random.default_rng(j)
    X = []
    Y = []
    for n, i in enumerate(ids):
        if fold[n] == j:
            continue
        vv, vh, l, _ = T[i]
        F = feat(vv, vh)
        L = l.ravel()
        for c in (0, 1):
            ix = np.flatnonzero(L == c)
            ix = rng.choice(ix, min(len(ix), 2500), False)
            X.append(F[ix])
            Y.append(L[ix])
    X = np.concatenate(X)
    Y = np.concatenate(Y)
    m = MLPClassifier(
        (12, 8), max_iter=60, early_stopping=True, random_state=0, batch_size=512, alpha=1e-4
    ).fit((X - 0.5) * 4, Y)
    th = otsu(np.concatenate([T[i][1][T[i][2] >= 0] for n, i in enumerate(ids) if fold[n] != j]))
    R = {}
    for n, i in enumerate(ids):
        if fold[n] != j:
            continue
        vv, vh, l, _ = T[i]
        p = m.predict_proba((feat(vv, vh) - 0.5) * 4)[:, 1]
        L = l.ravel()
        ok = L >= 0
        c = lambda q: [
            int((q & (L == 1)).sum()),
            int((q & (L == 0)).sum()),
            int((~q & (L == 1)).sum()),
            int((~q & (L == 0)).sum()),
        ]
        R[i] = dict(
            m=[c((p >= t) & ok) if 0 else c(p >= t) for t in np.arange(0.1, 1, 0.1)], o=c(vh.ravel() <= th)
        )
    return j, [w.tolist() for w in m.coefs_], [b.tolist() for b in m.intercepts_], int(th), R


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as e:
        out = list(e.map(one, range(5)))
    R = {k: v for o in out for k, v in o[4].items()}
    iou = lambda c: c[0] / max(1, c[0] + c[1] + c[2])
    S = lambda k, t=None: np.sum([R[i][k] if t is None else R[i][k][t] for i in ids], 0)
    for t in range(9):
        c = S("m", t)
        print(
            "thr%.1f iou %.3f prec %.3f rec %.3f"
            % ((t + 1) / 10, iou(c), c[0] / (c[0] + c[1]), c[0] / (c[0] + c[2]))
        )
    c = S("o")
    print(
        "otsu iou %.3f prec %.3f rec %.3f" % (iou(c), c[0] / (c[0] + c[1]), c[0] / (c[0] + c[2])),
        [o[3] for o in out],
    )
    for n, i in enumerate(ids):
        print(
            i,
            fold[n],
            "mlp %.2f otsu %.2f" % (iou(R[i]["m"][4]), iou(R[i]["o"])),
            "water%.1f" % ((T[i][2] == 1).mean() * 100),
        )
    json.dump(
        dict(
            models=[
                dict(
                    w=[np.round(w, 4).tolist() for w in o[1]],
                    b=[np.round(b, 4).tolist() for b in o[2]],
                    otsu=o[3],
                )
                for o in sorted(out)
            ],
            fold={i: int(fold[n]) for n, i in enumerate(ids)},
            R=R,
            bounds={i: [round(x, 4) for x in T[i][3]] for i in ids},
        ),
        open("out/m5.json", "w"),
    )
