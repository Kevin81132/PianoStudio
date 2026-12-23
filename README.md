# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v21`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v21** *(Current)* | `v21` | Rebuilt camera tap detection combining 2D finger curl ratio, downward strike detection, and tabletop lift-and-tap; frame-rate-independent 360 ms rolling press window + 2-frame debounce; safe 4-finger motion filtering; live hovered-key highlight, black-key aim preservation, per-finger scaling, saved Sensitivity readout, and in-app `v21` version badge & changelog modal. |
| **v20** | `v20` | Tabletop Piano camera mode with MediaPipe hand tracking, optional calibration, orientation presets, local SQLite library launcher (`Start.py`), backup/restore, Humanize, Simplify chords, and 3D hand setup. |
| **v19** | `v19` | Earlier local player, hand setup, and MIDI/MusicXML playback refinements (combined in initial repository import). |

> Every new feature or fix bumps the version (`v21` → `v22` → …), updates `PianoStudio-Source/VERSION`, this table, the in-app header badge/modal, and creates a matching Git tag.

## Build & Run

```bash
cd PianoStudio-Source
npm ci
node test-taps.cjs
python3 build.py
python3 dist/PianoStudio/Start.py
```
