# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v22`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v22** *(Current)* | `v22` | Overhauled camera hand tracking stability: GPU-first MediaPipe delegate (with automatic CPU fallback), crisp bilinear 640 px input frames, removed noisy optical-flow block matching (`followPatch`) that caused jumping dots, added One-Euro adaptive smoothing across all 21 hand landmarks + stationary deadzone, added 3D metric MCP/PIP joint-bend detection (`worldLandmarks`), subtle finger-skeleton overlay, tap progress ring, and selectable **Tap / Curl** vs **Air touch** input modes. |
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
