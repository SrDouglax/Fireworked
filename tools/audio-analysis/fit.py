import sys, os, json
import numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.dirname(__file__))
from features import analyze, BANDS, band_env, db
from curves import curves, BANDS as CB, T

SR = 44100
rng = np.random.default_rng(7)
REAL_E = np.array([4.2, 9.0, 52.7, 23.1, 0.8, 0.1]) / 100
REAL_C = np.load(sys.argv[1])

# parametros por banda: ganho, decaimento rapido, nivel da cauda, decaimento lento (s)
P = [
    dict(g=1.0, t1=0.018, L=0.10, t2=0.30),
    dict(g=1.0, t1=0.012, L=0.09, t2=0.40),
    dict(g=1.0, t1=0.010, L=0.07, t2=0.55),
    dict(g=1.0, t1=0.012, L=0.28, t2=0.45),
    dict(g=1.0, t1=0.015, L=0.12, t2=0.35),
    dict(g=1.0, t1=0.010, L=0.02, t2=0.20),
]

def nwave(n_ms, length):
    d = np.zeros(length); n = int(SR * n_ms / 1000)
    for i in range(int(n * 1.7)):
        x = i / n
        d[i] = 1 - 2 * x if x < 1 else -1 + (x - 1) / 0.7
    return d

def synth(params, seed, nw_amp=0.5, nw_ms=2.0, dur=2.5):
    r = np.random.default_rng(seed)
    n = int(SR * dur); t = np.arange(n) / SR
    out = np.zeros(n)
    for (lo, hi), p in zip(BANDS, params):
        sos = butter(2, [lo, min(hi, SR/2 - 100)], btype="band", fs=SR, output="sos")
        nz = sosfilt(sos, r.standard_normal(n))
        nz /= np.std(nz) + 1e-9
        env = (1 - p["L"]) * np.exp(-t / p["t1"]) + p["L"] * np.exp(-t / p["t2"])
        # ataque curtissimo para nao estalar
        env *= np.minimum(1, t / 0.0008)
        out += p["g"] * nz * env
    out += nw_amp * nwave(nw_ms, n)
    return out

def measure(params, seeds=range(8)):
    es, cs, rs = [], [], []
    for s in seeds:
        sig = np.concatenate([np.zeros(SR), synth(params, s), np.zeros(int(4.5*SR))])
        row = analyze(sig, SR, [1.0])[0]
        es.append(row["s1"][0]); rs.append(row["rise_ms"])
        cs.append(curves(sig, SR, 1.0))
    return np.median(es, axis=0), np.median(cs, axis=0), float(np.median(rs))

if __name__ == "__main__":
    for it in range(6):
        e, c, rise = measure(P)
        ratio = REAL_E / (e + 1e-9)
        for p, r in zip(P, ratio):
            p["g"] *= float(np.clip(r, 0.2, 5)) ** 0.5
        print(f"iter {it} energia sint (%)", np.round(e * 100, 1), "rise", rise)
    e, c, rise = measure(P)
    print("alvo   (%)", np.round(REAL_E * 100, 1))
    print("sint   (%)", np.round(e * 100, 1), "subida ms", rise)
    print("curva sint - real (dB), colunas ms", [int(x*1000) for x in T])
    for (lo, hi), row in zip(CB, c - REAL_C):
        print(f"{lo:5d}-{hi:<5d}", " ".join(f"{v:6.1f}" for v in row))
    json.dump(P, open(os.path.join(os.path.dirname(__file__), "fit_params.json"), "w"), indent=1)
    print(json.dumps(P))
