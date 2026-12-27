# Piano Studio

Play music, visualize realistic 3D hand movements, and play directly on your table or in the air using your webcam.

**Current version: `v39`**

## Versions

| Version | Tag | Highlights |
| --- | --- | --- |
| **v39** *(Current)* | `v39` | **MacBook Front-Camera Overhaul & Full 88-Key Camera Piano**: rigid 4-knuckle anchoring (immune to clipped MacBook wrists), dual-filter steady aim + snappy fingertip up-down click detector, full 21-joint whole-hand skeleton overlay with fingertip-only press pointers, **Angle** perspective-trapezoid correction with exact inverse hit-testing, **All 88 keys** camera mode (synced with the `88 keys` checkbox), interactive top **88-key mini-map**, and hands-free `◀ / ▶ Oct` edge shift pads. |
| **v38** | `v38` | True Left→Right Spatial 2-Hand Piano (`Z–M` + `Y–\`) & standard layout switcher (**Spatial 2-Hand**, **61-Key VirtualPiano / AutoPiano**, and **GarageBand 1-Row**). |
| **v37** | `v37` | Fixed grand-staff numbers to show exact matching `1–7` simplified pitches (with `♯` and octave dots) instead of `1–5` finger numbers, added `Space` Sustain pedal, and color-coded keycap badges. |
| **v36** | `v36` | Added `1–7` number-key piano playing with sharp & octave controls (upgraded in `v37` to full two-hand independent 88-key MacBook manuals). |
| **v35** | `v35` | Simplified `1–7` piano key numbering: numbers white keys `1`–`7` and black keys `♯1`–`♯6` with Jianpu octave dots above/below (Middle C highlighted in teal) in Demo, Play, and Camera modes, plus a **1–7 keys** toggle to switch back to letter names (`C4`) anytime. |
| **v34** | `v34` | Off-main-thread Worker GPU + Hybrid 3D Metric Palm-Normal Tap Engine: upgraded Web Worker GPU pipeline with `0.5 / 0.5 / 0.5` confidences, cloned `modelAssetBuffer` mid-session CPU fallback, and off-thread 180° `OffscreenCanvas` rotation; fused MediaPipe's metric 3D `worldLandmarks` palm-normal depth (in cm) with physical 2D fingertip velocity plus black & white key strike-aim lock. |
| **v33** | `v33` | Distinct Left/Right glass hand colors & balanced brightness: left hand renders in deeper sapphire-blue translucent glass and right hand in deeper emerald-teal translucent glass (matching the Left/Right legend), with toned-down 3D lighting and softer key-press glow so the hands never look overly bright. |
| **v32** | `v32` | Clean original `v28` grand staff, matching blue/teal hand colors, and clean upright hand orientation with translucent glass hand texture, subtle 8° 3D depth angle, and expressive 3D finger lift/strike movement. |
| **v31** | `v31` | Fixed reversed/inside-out 3D hands by preserving the GLB forearm rest quaternion and switching to Z-buffered single-shell premultiplied Fresnel glass rendering. |
| **v30** | `v30` | Restored clean light studio background & UI, upgraded 3D hands to an oblique ~16° pianist-POV camera, sculpted Fresnel glass shading, fingertip contact shadows, and expressive 3D pianist movement. |
| **v29** | `v29` | Introduced translucent glass 3D hands, synchronized RH / LH numbered notation, glowing cyan pedals, and upgraded HD `1280×720` upright webcam tracking with magnetic key-border hysteresis. |
| **v28** | `v28` | Restored clean direct GPU tracking, recalibrated responsive downward velocity tap thresholds, and added **Desk surface** mode (`Set surface`). |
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
