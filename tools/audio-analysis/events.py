import sys, glob, os, json
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, find_peaks
wavdir = sys.argv[1]
res = {}
for path in sorted(glob.glob(os.path.join(wavdir, "Fireworks_in_distance_*.wav")) + [os.path.join(wavdir, "Fireworks.wav")]):
    sr, x = wavfile.read(path); x = x.astype(np.float64)
    sos = butter(4, [40, 400], btype="band", fs=sr, output="sos")
    lo = sosfiltfilt(sos, x)
    win = int(sr * 0.02)
    env = np.sqrt(np.convolve(lo**2, np.ones(win)/win, mode="same"))
    db = 20*np.log10(env + 1e-9)
    floor = np.percentile(db, 30)
    pk, props = find_peaks(db, height=floor + 18, distance=int(sr*2.5), prominence=12)
    name = os.path.basename(path)
    res[name] = {"sr": sr, "dur": len(x)/sr, "floor_db": round(float(floor),1), "events": [round(p/sr,2) for p in pk], "peak_db": [round(float(db[p]),1) for p in pk]}
    print(name, "dur", round(len(x)/sr), "floor", round(floor,1), "events", len(pk))
json.dump(res, open(os.path.join(wavdir, "events.json"), "w"))
