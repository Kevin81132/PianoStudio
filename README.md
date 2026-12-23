# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v28`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v28** *(Current)* | `v28` | **Restored clean direct GPU tracking (`v25`) + responsive velocity taps + new `Desk surface` mode**: removed distorted contrast/mask preprocessing that degraded MediaPipe; recalibrated downward tap thresholds to real 7–14 px desk taps (learned from `kunal0230/Virtual_Piano_With_Computer_Vision`) so taps reliably produce sound; added **Desk surface** mode (`Set surface`, learned from `MustafaLotfi/Paper-Piano` & `kunal0230/main.py`) for 100% predictable multi-finger presses; kept silent sideways hand movement & sideways thumb support. |
| **v27** | `v27` | Experimental upright contrast canvas and desk color scan (replaced in `v28` by clean direct GPU tracking + `Desk surface` calibration). |
| **v26** | `v26` | Silent lifting/sideways hand movement (instant palm-lift & sideways-glide guard + physical downward fingertip check) and palm-assisted 2–5 key chord detection. |
| **v25** | `v25` | Fixed `Front camera (180°)` tap-down vs lift gravity direction so sound plays strictly on physical **downward tap** (and releases on lift); tuned **sideways thumb** geometry (outer-side contact pad, 72% stroke scale, front-edge white-key reach, thumb chord independence). |
| **v24** | `v24` | Pure **fingertip impulse detector**: removed noisy 3D `worldLandmarks` and occluded PIP/DIP whole-finger curl ratios—tracks only each fingertip's downward travel + velocity relative to the rigid palm anchor with 4th-finger floor subtraction & winner-take-all neighbor isolation. |
| **v23** | `v23` | Direct zero-copy GPU MediaPipe tracking straight from `<video>`, fixed inverted vertical tap axis in `Front camera (180°)` view, smoothed palm-span normalization, winner-take-all finger isolation, and improved **Touch keys** mode. |
| **v22** | `v22` | Overhauled camera hand tracking stability: GPU-first MediaPipe delegate, removed noisy optical-flow block matching, added One-Euro landmark smoothing, 3D metric MCP/PIP joint-bend detection (`worldLandmarks`), subtle finger-skeleton overlay, and selectable **Tap / Curl** vs **Touch keys** modes. |
| **v21** | `v21` | Rebuilt camera tap detection combining 2D finger curl ratio, downward strike detection, and tabletop lift-and-tap; live hovered-key highlight, black-key aim preservation, saved Sensitivity readout, and in-app version badge & changelog modal. |
| **v20** | `v20` | Tabletop Piano camera mode with MediaPipe hand tracking, optional calibration, orientation presets, local SQLite library launcher (`Start.py`), backup/restore, Humanize, Simplify chords, and 3D hand setup. |
| **v19** | `v19` | Earlier local player, hand setup, and MIDI/MusicXML playback refinements (combined in initial repository import). |

> Every new feature or fix bumps the version (`v21` → `v22` → …), updates `PianoStudio-Source/VERSION`, this table, the in-app header badge/modal, and creates a matching Git tag & release.

## Build & Run

```bash
cd PianoStudio-Source
npm ci
node test-taps.cjs
python3 build.py
python3 dist/PianoStudio/Start.py
```
