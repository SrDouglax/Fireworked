import sys, os, json, glob
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
sys.path.insert(0, os.path.dirname(__file__))
from features import db

BANDS = [(40, 120), (120, 300), (300, 800), (800, 2500), (2500, 8000)]
T = [0, 0.01, 0.03, 0.06, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2.0]

def curves(x, sr, t_peak):
    out = []
    ip = int(t_peak * sr)
    for lo, hi in BANDS:
        sos = butter(4, [lo, hi], btype="band", fs=sr, output="sos")
        # so o trecho em volta do evento, para ser rapido
        a = max(0, ip - int(1.0*sr)); b = min(len(x), ip + int(3.0*sr))
        y = sosfiltfilt(sos, x[a:b])
        w = int(sr * 0.008)
        e = np.sqrt(np.convolve(y**2, np.ones(w)/w, mode="same"))
        ref = e[(ip-a)-int(0.05*sr):(ip-a)+int(0.05*sr)].max()
        out.append([db(e[(ip-a) + int(t*sr)]) - db(ref) for t in T])
    return np.array(out)  # bandas x tempos

def real_events(wavdir):
    ev = json.load(open(os.path.join(wavdir, "events.json")))
    feats = json.load(open(os.path.join(wavdir, "real_features.json")))
    crisp = {round(r["t"], 2) for r in feats if r["rise_ms"] < 40 and r["snr"] and r["snr"] > 22}
    sel = []
    for name, info in ev.items():
        sr, x = wavfile.read(os.path.join(wavdir, name)); x = x.astype(np.float64)
        for te in info["events"]:
            if any(abs(te - c) < 0.5 for c in crisp):
                sel.append((x, sr, te))
    return sel

if __name__ == "__main__":
    wavdir = sys.argv[1]
    sel = real_events(wavdir)
    allc = np.array([curves(x, sr, te) for x, sr, te in sel])
    med = np.median(allc, axis=0)
    print("eventos", len(sel))
    print("curva mediana em dB relativo ao pico de cada banda (linhas = bandas, colunas = tempo em ms)")
    print("banda         " + " ".join(f"{int(t*1000):6d}" for t in T))
    for (lo, hi), row in zip(BANDS, med):
        print(f"{lo:5d}-{hi:<5d}Hz " + " ".join(f"{v:6.1f}" for v in row))
    np.save(os.path.join(wavdir, "real_curves.npy"), med)
