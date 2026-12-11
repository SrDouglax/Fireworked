# Audio analysis

Scripts that fit the explosion sound model in `src/modules/Audio.ts` to real recordings. Pick any empty folder for the data, here called `data/`, and run them in this order.

```bash
python3 fetch.py data       # download open recordings from Wikimedia Commons
python3 events.py data      # find isolated booms in each recording
python3 features.py data    # rise time, band energy, decay and centroid of each boom
python3 curves.py data      # average band energy curves, saved to data/real_curves.npy
python3 fit.py data/real_curves.npy   # fit the six band model and write fit_params.json
python3 synth_cmp.py synth.wav data/real_curves.npy   # compare a rendered boom with the recordings
```

The recordings are not committed. Each one keeps its own license on Commons, and `fetch.py` backs off when Commons rate limits the download.

It needs Python 3 with `numpy` and `scipy`, and `ffmpeg` on the path. `synth_cmp.py` expects a mono WAV of a boom rendered from the app, for example with an `OfflineAudioContext`.
