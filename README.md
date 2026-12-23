# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v27`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v27** *(Current)* | `v27` | **Upright contrast tracking + Scan hand color-difference lock + perspective X-stabilizer**: feeds MediaPipe an upright 180°-rotated, contrast-boosted frame (fixing upside-down finger collapse on wooden desks); adds a 2-step **Scan hand** button that learns desk color to dim the background and snap dots onto true color-difference fingertip edges; compensates off-center perspective sideways drift when lifting fingers; restores `v25` stability with silent sideways hand movement and 2–5 key chords. |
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
