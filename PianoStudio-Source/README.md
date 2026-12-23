# Piano Studio

Run `npm ci` with Node.js 22 or newer and then `python3 build.py` from the repository root.
The build creates `dist/PianoStudio.zip` and an unpacked copy in `dist/PianoStudio`.
Launch with `python3 dist/PianoStudio/Start.py` and keep the terminal open.

The app logic is in `app.js`, the interface in `page`, the hand renderer in `rig.mjs`,
the scanner in `scan.js`, and the tracker worker in `worker16.js`.
See [player instructions](templates/README.txt) and [third-party credits](templates/Credits.txt).
No camera recordings, imported song libraries, or user profiles are part of this source tree.

Run `node test-taps.cjs` to check simulated motion rejection and chords.
