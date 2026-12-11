# Fireworked

![A show over a lake, with shells, fountains and their reflection in the water](docs/demo.gif)

A fireworks simulator in TypeScript and Canvas 2D with no runtime dependencies. The goal is to reproduce how a real show behaves, in meters and seconds, instead of just drawing pretty particles.

**[Open the live demo](https://srdouglax.github.io/fireworked/)**. Tap anywhere to launch a shell, press `A` for an automatic show and turn the sound on.

## Highlights

- **Real dynamics.** Quadratic drag, gravity, real flight times, and a sound that arrives with the physical delay of the distance (about 1 s at 350 m).
- **16 shell types** (peony, mum, ring, heart, willow, palm, crossette, crackle, strobe, color change, pistil, brocade, dahlia, horsetail, whistle and salute) and **ground pieces** (cakes, Roman candles, fountains and gerbs).
- **Sound built from measurements.** Synthesized in real time with no audio files, fitted to 66 distant booms from open recordings.
- **A choreographed show.** The automatic show runs in acts (sweeps, mirrored pairs, curtains, a single large feature, glitter barrages, a crescendo) and ends in a finale.
- **Lake scene** with a rippling reflection, a sky with twinkling stars that rotate at the real sidereal rate, and the occasional meteor.
- **Fast.** Typed-array particle pool, batched strokes and adaptive quality. In tests, 14 ground pieces at once held 60 fps.

## Controls

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Launch a shell | click or tap on the sky | |
| Shell type | picker in the bar, with a live preview on hover | `1` to `9`, `Q W E R T Y U`, `0` random, `[` and `]` cycle |
| Automatic show (off by default) | play button | `A` |
| Size, color and distance | options button | `-` and `=` change size |
| Slow motion (sound slows too) | clock button | `S` |
| Sound | speaker button | `M` |
| Finale | burst button | `Space` |
| Ground pieces | ground button | `G` next, `U` fountain, `R` Roman candle, `C` cake, `E` gerb |
| Fullscreen, hide the bar | | `F`, `H` |

The bar fades when idle. With `prefers-reduced-motion`, flashes and twinkling are much softer.

## Running locally

```bash
pnpm install
pnpm dev
```

`pnpm build` type-checks and builds to `dist/`. Pushing to `main` deploys to GitHub Pages.

## How it works

- **Shell flight.** Quadratic drag and gravity. The launch speed is solved so the apex lands at the requested altitude, and the fuse fires there. A 6 inch shell climbs about 130 m in roughly 5 s, in real time.
- **Stars.** Each star follows `a = g - k·|v|·v` in 3D. The initial speed comes from `r(t) = ln(1 + k·v0·t) / k`, so the sphere reaches its final radius in a formation time that grows with the square root of the radius (0.8 s for 3 inch, 1.25 s for 6 inch, 1.6 s for 10 inch).
- **Caliber.** Burst altitude grows with caliber (22 m per inch) and so does the sphere radius (7.5 m per inch).
- **Camera.** Pinhole at 350 m from the tubes, with real perspective. The distance control moves the viewer, the altitude in meters does not change, so shells get smaller and the sound arrives later and duller.
- **Look.** Each star is a thin streak along its velocity with a small head. No big halos and no haze, which is what gives computer graphics away.
- **Lake.** The reflection is the frame itself mirrored below the horizon in thin bands, with ripples that grow toward the viewer and a brightness that fades with depth. It is vertically compressed (factor 0.55) rather than a one to one mirror, so more sky fits in the water.
- **Ground pieces.** Fountains and gerbs emit ballistic sparks, each with the speed that takes it to a drawn height given its drag. Cakes fire tubes in fans, Vs or lines with a lean angle. Roman candles throw star balls, and some open at the apex.

## Sound

The booms are built from a six band noise model fitted to 66 isolated explosions from open recordings on Wikimedia Commons. An early version was all subwoofer, and the recordings showed why. In the first 150 ms, most of the energy sits at 200 to 500 Hz (53%) and 500 to 1500 Hz (23%), with almost nothing below 80 Hz or above 4 kHz. The rise takes about 2 ms and a boom is a series of pulses rather than a single hit.

| Measure | Recordings | Synthesized |
| --- | --- | --- |
| Rise (10 to 90%) | 2.2 ms | 1.9 ms |
| 200 to 500 Hz in the first 150 ms | 53% | 53% |
| 500 to 1500 Hz in the first 150 ms | 23% | 32% |
| Spectral centroid | 428 Hz | 461 Hz |

Loudness grows with caliber (about 15 dB from 3 to 10 inch) and varies by shell type. Terrain echoes return between 0.23 and 0.37 s, and the air removes highs with distance. Slow motion also slows the sound, making it lower and later.

The recordings are downloaded on demand by `tools/audio-analysis/` and are not stored in this repository. They keep their own licenses on Wikimedia Commons.

## Approximations

The sound was tuned and checked by measurement, not by ear at a real show. In particular:

- The sizzle of burning stars is calibrated on a single long recording, and the whistle, the salute and the ground pieces were not calibrated on real recordings at all.
- Spark drag, Roman candle drag and the heights of ground pieces are plausible, not measured.
- The shore is a painted silhouette, so ground pieces are placed on its crest.
- `ASCENT_SPEEDUP` in `src/physics.ts` accepts a factor above 1 to compress only the shell climb, if the wait feels long.

## Project layout

```
src/
├── physics.ts            Constants and formulas (drag, apex, radius)
├── index.ts              Wires the engine, the show and the interface
├── style.css, ground.css
└── modules/
    ├── Engine.ts         Camera, shells in flight, flashes, drawing and the main loop
    ├── Particles.ts      Stars and sparks in a typed-array pool
    ├── Shells.ts         Shell types and color palettes
    ├── Ground.ts         Cakes, Roman candles, fountains and gerbs
    ├── Audio.ts          Sound synthesis, distance delay and filtering
    ├── Show.ts           The automatic show and the finale
    ├── Sky.ts, Water.ts  Rotating stars, meteors and the lake reflection
    ├── Controls.ts       Bar, picker, shortcuts and state
    ├── Options.ts        Size, color and distance
    ├── GroundControls.ts Ground piece menu and shortcuts
    ├── Preview.ts        Live preview of a shell in the picker
    ├── Icons.ts          Procedural icons for each shell
    └── Sprites.ts        Pre-rendered dots and flashes
tools/audio-analysis/     Python scripts that fit the sound model
```

## License

MIT. See [LICENSE](LICENSE).
