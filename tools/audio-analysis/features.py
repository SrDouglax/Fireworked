import sys, os, json, glob
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, find_peaks, stft

BANDS = [(30, 80), (80, 200), (200, 500), (500, 1500), (1500, 4000), (4000, 9000)]

def band_env(x, sr, lo, hi, smooth):
    sos = butter(4, [lo, hi], btype="band", fs=sr, output="sos")
    y = sosfiltfilt(sos, x)
    w = max(1, int(sr * smooth))
    return np.sqrt(np.convolve(y**2, np.ones(w)/w, mode="same"))

def db(a): return 20*np.log10(np.asarray(a) + 1e-9)

def analyze(x, sr, t_events):
    out = []
    bb = band_env(x, sr, 60, 3000, 0.002)
    envs = [band_env(x, sr, lo, hi, 0.05) for lo, hi in BANDS]
    lf = band_env(x, sr, 60, 600, 0.03)
    for te in t_events:
        i0 = int(max(0, (te - 0.5) * sr)); i1 = int(min(len(x), (te + 0.5) * sr))
        seg = bb[i0:i1]
        ip = i0 + int(np.argmax(seg)); pk = bb[ip]
        if ip + int(4.2*sr) > len(x): continue
        # onset: primeiro ponto antes do pico acima de pico-15 dB
        back = bb[max(0, ip - int(0.5*sr)):ip]
        idx = np.where(db(back) > db(pk) - 15)[0]
        on = (max(0, ip - int(0.5*sr)) + (idx[0] if len(idx) else len(back))) 
        lo10, hi90 = pk*0.1, pk*0.9
        r = bb[on:ip+1]
        t10 = np.argmax(r >= lo10) if (r >= lo10).any() else 0
        t90 = np.argmax(r >= hi90) if (r >= hi90).any() else len(r)-1
        rise = max(0.0, (t90 - t10) / sr)
        # espectro nas janelas
        def spec(a, b):
            seg = x[on + int(a*sr): on + int(b*sr)]
            if len(seg) < 512: return None
            w = np.hanning(len(seg)); f = np.fft.rfftfreq(len(seg), 1/sr)
            p = np.abs(np.fft.rfft(seg*w))**2
            tot = p.sum()
            bands = [p[(f>=lo)&(f<hi)].sum()/tot for lo, hi in BANDS]
            cen = (f*p).sum()/tot
            return bands, cen
        s1 = spec(0, 0.15); s2 = spec(0.15, 0.7); s3 = spec(0.7, 2.0)
        # decaimento por banda: inclinacao em dB/s entre 0.15 e 1.5 s
        slopes = []
        for e in envs:
            t = np.arange(int(0.15*sr), int(1.5*sr), int(0.02*sr))
            y = db(e[on + t])
            slopes.append(float(np.polyfit(t/sr, y, 1)[0]))
        # nivel relativo do rabo
        tail = {f"{s}s": float(db(bb[on + int(s*sr)]) - db(pk)) for s in (0.3, 0.6, 1.0, 2.0)}
        # ecos: picos secundarios na banda grave
        seg = lf[on + int(0.2*sr): on + int(3.5*sr)]
        d = db(seg)
        pks, pr = find_peaks(d, prominence=3, distance=int(0.12*sr))
        echoes = [(round(0.2 + p/sr, 2), round(float(d[p] - db(lf[ip])), 1)) for p in pks[:8]]
        noise = float(np.median(db(bb[max(0, on - int(2*sr)): max(1, on - int(0.5*sr))]))) if on > 3*sr else None
        out.append(dict(t=round(ip/sr, 2), rise_ms=round(rise*1000, 1), s1=s1, s2=s2, s3=s3, slopes=slopes, tail=tail, echoes=echoes, snr=None if noise is None else round(float(db(pk))-noise, 1)))
    return out

def summarize(rows, label):
    def med(vals): 
        v = [a for a in vals if a is not None]
        return None if not v else float(np.median(v))
    print(f"== {label}: {len(rows)} eventos")
    print("subida 10-90% (ms)      mediana", med([r['rise_ms'] for r in rows]), " p25/p75", np.percentile([r['rise_ms'] for r in rows],[25,75]).round(1))
    for name, key in (("0-150 ms", "s1"), ("150-700 ms", "s2"), ("0.7-2 s", "s3")):
        rr = [r[key] for r in rows if r[key]]
        bands = np.median([b[0] for b in rr], axis=0)
        cen = np.median([b[1] for b in rr])
        print(f"energia por banda {name:11s}", " ".join(f"{lo}-{hi}:{v*100:4.1f}%" for (lo, hi), v in zip(BANDS, bands)), f"| centroide {cen:.0f} Hz")
    sl = np.median([r['slopes'] for r in rows], axis=0)
    print("decaimento dB/s por banda ", " ".join(f"{lo}-{hi}:{s:5.1f}" for (lo, hi), s in zip(BANDS, sl)))
    print("rabo relativo ao pico (dB)", {k: round(float(np.median([r['tail'][k] for r in rows])),1) for k in rows[0]['tail']})
    ne = [len(r['echoes']) for r in rows]
    first = [r['echoes'][0][0] for r in rows if r['echoes']]
    print("ecos (picos secundarios)  mediana", np.median(ne), " 1o eco em (s)", np.percentile(first,[25,50,75]).round(2) if first else None)
    snr = [r['snr'] for r in rows if r['snr'] is not None]
    if snr: print("SNR mediano (dB)", round(float(np.median(snr)),1))

if __name__ == "__main__":
    wavdir = sys.argv[1]
    ev = json.load(open(os.path.join(wavdir, "events.json")))
    rows_all = {}
    for name, info in ev.items():
        sr, x = wavfile.read(os.path.join(wavdir, name)); x = x.astype(np.float64)
        rows = analyze(x, sr, info["events"])
        rows_all[name] = rows
        summarize(rows, name)
    allrows = [r for rows in rows_all.values() for r in rows]
    print()
    summarize(allrows, "TODAS")
    json.dump(allrows, open(os.path.join(wavdir, "real_features.json"), "w"), default=float)
