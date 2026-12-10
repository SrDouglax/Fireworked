import sys, os
import numpy as np
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(__file__))
from features import analyze, summarize, BANDS, band_env
from curves import curves, BANDS as CB, T
sr, x = wavfile.read(sys.argv[1]); x = x.astype(np.float64)
if x.ndim > 1: x = x.mean(axis=1)
x = np.concatenate([x, np.zeros(int(4*sr))])
bb = band_env(x, sr, 60, 3000, 0.002)
tp = float(np.argmax(bb)) / sr
rows = analyze(x, sr, [tp])
summarize(rows, "SINTETICO")
c = curves(x, sr, tp)
print("curva do sintetico (dB relativo ao pico de cada banda)")
print("banda         " + " ".join(f"{int(t*1000):6d}" for t in T))
for (lo, hi), row in zip(CB, c):
    print(f"{lo:5d}-{hi:<5d}Hz " + " ".join(f"{v:6.1f}" for v in row))
if len(sys.argv) > 2:
    real = np.load(sys.argv[2])
    print("diferenca sintetico - real")
    for (lo, hi), row in zip(CB, c - real):
        print(f"{lo:5d}-{hi:<5d}Hz " + " ".join(f"{v:6.1f}" for v in row))
