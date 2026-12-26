"""Split openly licensed papers into passages. Papers without a clear licence keep only their title and link."""

import pandas as pd, re, json, collections

p = pd.read_csv("cambodia_disaster_papers.csv")
ok = p.Licence.astype(str).str.startswith("CC BY") & p["Saved file"].notna()
print(ok.sum(), p[ok].Relevance.value_counts().to_dict())
P = []
C = []
for r in p.itertuples():
    L = str(r.Licence)
    op = bool(ok[r.Index])
    S = lambda v: "" if pd.isna(v) else str(v)
    a = S(r.Authors).split(";")
    au = a[0].strip() + (" et al." if len(a) > 1 else "")
    link = S(r.Link)
    P.append(
        [
            r.ID,
            r.Title,
            au,
            None if pd.isna(r.Year) else int(r.Year),
            S(r._7)[:80],
            link if link.startswith("http") else "",
            L if op else "",
            S(r.Hazards),
            r.Relevance,
        ]
    )
    if not op:
        continue
    pages = open(f"txt/{r.ID}.txt", errors="ignore").read().split("\f")
    n0 = len(C)
    stop = False
    for i, t in enumerate(pages):
        if stop:
            break
        t = re.sub(r"(\w)-\n(\w)", r"\1\2", t)
        m = re.search(r"\n\s*(references|bibliography|literature cited)\s*\n", t, re.I)
        if m and i > len(pages) * 0.5:
            t = t[: m.start()]
            stop = True
        t = re.sub(r"\s+", " ", t).strip()
        sn = re.split(r"(?<=[.!?]) (?=[A-Z])", t)
        b = ""
        for s in sn + [None]:
            if s is None or len(b) + len(s) > 1100:
                al = sum(c.isascii() and c.isalpha() for c in b) / max(1, len(b))
                if len(b) > 220 and al > 0.62:
                    C.append([r.ID, i + 1, b.strip()[:1500]])
                b = ""
            if s:
                b += s + " "
    print(r.ID, len(C) - n0, r.Relevance, L, r.Title[:70])
json.dump({"papers": P}, open("out/papers.json", "w"), ensure_ascii=False, separators=(",", ":"))
open("out/passages.json", "w").write("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in C) + "\n]")
print(len(P), len(C), sum(len(c[2]) for c in C) / 1e6)
