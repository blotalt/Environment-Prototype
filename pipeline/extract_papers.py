"""Extract text from the saved PDFs, one file per paper, into txt/."""

import subprocess, pandas as pd, glob, os, sys
from concurrent.futures import ThreadPoolExecutor


def f(p):
    o = "txt/" + os.path.basename(p)[:5] + ".txt"
    subprocess.run(["pdftotext", "-q", p, o], timeout=60)
    return os.path.getsize(o) if os.path.exists(o) else 0


os.makedirs("txt", exist_ok=True)
F = glob.glob("pdf/*.pdf")
with ThreadPoolExecutor(2) as e:
    s = list(e.map(f, F))
print(len(F), "papers", sum(s), "characters")
