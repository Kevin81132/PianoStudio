# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v23`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v23** *(Current)* | `v23` | Direct zero-copy GPU MediaPipe tracking straight from `<video>` (eliminating worker/bitmap lag), fixed inverted vertical tap axis in `Front camera (180°)` view, smoothed palm-span normalization + winner-take-all finger isolation to stop neighboring fingers from false-firing, snappier One-Euro smoothing, instant 1-frame crisp strikes, and improved **Touch keys** mode with a hover guide line. |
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
