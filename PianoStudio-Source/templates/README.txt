PIANO STUDIO 39 (v39)

WHAT'S NEW IN v39
- MacBook Front-Camera Hand Tracking Overhaul:
  - Anchors whole-hand tracking on your 4 rigid knuckles (5, 9, 13, 17)
    instead of the wrist so clipped wrists at the bottom edge of a
    MacBook camera never jump, reset, or swallow taps.
  - Dual-filter fingertip tap engine: rock-steady key aiming paired with
    a snappy raw fingertip up-down click detector (fast 55 ms repeats,
    calibrated for angled laptop webcams).
  - Draws the full 21-joint hand skeleton subtly (blue LH / teal RH) so
    you can verify whole-hand accuracy while ONLY the 5 fingertips click
    keys.
  - Restores Direct GPU priority for lowest latency on MacBook Chrome
    with automatic background worker fallback.
- Perspective Angle Correction & Full 88-Key Camera Mode:
  - New Angle slider (-25 to +25) tilts the virtual keys in perspective
    to match your MacBook lid angle, with exact inverse fingertip mapping.
  - Added 4 octaves and All 88 keys directly to Camera mode (synced with
    the 88 keys checkbox) so you can play all 88 keys via camera.
  - In zoomed camera modes (1–4 octaves), use the clickable top 88-key
    mini-map or hold a fingertip over the left/right ◀ / ▶ Oct edge pads
    to slide across all 88 keys completely hands-free!

WHAT'S NEW IN v38
- True Left-to-Right Spatial 2-Hand MacBook Piano (default):
  - Piano position now matches your physical MacBook keyboard from left
    to right with zero hand collisions and zero Shift keys for black keys:
    - Left half = Left Hand (C3–B3, blue):  Z X C V B N M  (+ S D G H J)
    - Right half = Right Hand (C4–C5, teal): Y U I O P [ ] \ (+ 7 8 0 - =)
  - Shift across all 88 keys (A0–C8) with ←/→ (both), `/Tab (LH), ↓/↑ (RH),
    and hold Space in Play mode for Sustain Pedal.
- Keyboard Layout switcher in Play mode:
  - Spatial 2-Hand (default): Left-to-right physical 2-hand piano.
  - 61-Key (VirtualPiano / AutoPiano): Full 5-octave C2–C7 standard layout
    (1–0, Q–P, A–L, Z–M + Shift for black keys, ←/→ across all 88 keys).
  - GarageBand 1-Row: Classic continuous A–' (+ W E T Y U O P ]) layout.

WHAT'S NEW IN v37
- Two-Hand 88-Key MacBook Piano Split (zero modifier keys needed!):
  - Left Hand (Lower manual, default C3–E4, blue keycaps):
    White keys: Z X C V B N M , . /
    Black keys:  S D   G H J   L ;
  - Right Hand (Upper manual, default C4–G5, teal keycaps):
    White keys: Q W E R T Y U I O P [ ]
    Black keys:  2 3   5 6 7   9 0   =
  - Play BOTH hands (white keys, black keys, and chords) at the same
    time across all 88 piano keys (A0 through C8):
    - ← / → shifts BOTH hands together down / up 1 octave
    - ` / Tab (or Shift+← / →) shifts Left Hand down / up (reaches A0)
    - ↓ / ↑ shifts Right Hand down / up (reaches C8)
    - Hold Space in Play mode for a real Sustain Pedal
  - Color-coded keycap badges (toggleable via "Key caps") and blue/teal
    top range bars show your active keys right on the piano.
- Fixed Demo & Play sheet-music note numbers: when "1–7 notes" is on,
  the grand staff now shows the exact 1–7 simplified pitch (with ♯ and
  octave dots) matching the piano keys 1-to-1 instead of finger numbers.

WHAT'S NEW IN v36
- Play directly with keyboard number keys (1–7, plus 8–0 & Numpad) in
  both Demo and Play modes:
  - 1–7 play C–B (Do–Ti) in your active octave; 8–0 play upper 1–3.
  - Hold Shift (or Space in Play mode) + 1/2/4/5/6 to play black keys
    (♯1, ♯2, ♯4, ♯5, ♯6) — armed black keys glow softly on the keyboard.
  - Tap - / =, [ / ], or Z / X (or ← / → in Play mode) to shift your
    active octave range up or down (C2–C7), shown by a teal range bar.
  - Hold ↑ or ↓ (or Q for lower octave) to jump up/down one octave
    temporarily while playing 1–7.
  - Classic A W S E D F T G Y H U J K chromatic keys still work too.

WHAT'S NEW IN v35
- Simplified 1–7 piano key numbering (Jianpu): labels every white key
  1–7 (Do–Ti) and black keys ♯1, ♯2, ♯4, ♯5, ♯6 with octave dots above
  for higher octaves and below for lower octaves, with Middle C (1)
  highlighted in teal across Demo, Play, and Camera modes.
- Added a "1–7 keys" checkbox in the keyboard bar so you can switch
  between simplified 1–7 numbers and C3/C4 letter names anytime.

WHAT'S NEW IN v34
- Off-main-thread Worker GPU hand tracking: runs MediaPipe HandLandmarker
  inside a background Web Worker at 640 px with GPU-first acceleration,
  balanced 0.5 / 0.5 / 0.5 confidence thresholds, off-thread 180° upright
  rotation, and cloned-buffer automatic CPU fallback (keeping audio and
  3D hand animation stall-free).
- Hybrid 3D Metric + 2D Tap Engine: uses MediaPipe's metric 3D
  worldLandmarks to measure each fingertip's real downward travel and
  speed perpendicular to your palm plane (in cm), fused with physical 2D
  fingertip velocity—so straight-down presses under steep laptop webcams
  trigger reliably while lifts, sideways movement, and tremor stay silent.
- Strike-aim lock for both black and white keys keeps fast taps locked
  onto the key you aimed at.

WHAT'S NEW IN v33
- Distinct Left & Right hand glass colors: left hand renders in deep
  sapphire-blue translucent glass and right hand in deep emerald-teal
  translucent glass (matching the Left/Right legend).
- Toned down 3D lighting, rim intensity, and fingertip press bloom so
  the glass hands look crisp and never overly bright.

WHAT'S NEW IN v32
- Restored the clean original grand staff, matching blue/teal key colors,
  and natural upright hand posture from v28.
- Kept the translucent icy-blue holographic glass hand texture (with
  frosted rims and warm golden fingertip glow on key press) plus
  expressive 3D finger arches, pre-lift strike arcs, and a subtle 8°
  3D viewing angle.

WHAT'S NEW IN v31
- Fixed reversed/inside-out 3D hands: preserved each GLB hand's exported
  wrist rest quaternion before applying 3D wrist roll/dip/yaw, and
  switched to Z-buffered single-shell premultiplied Fresnel glass shading
  so both left and right hands render smoothly right-side up with zero
  hollow or inverted faces.

WHAT'S NEW IN v30
- Restored the clean light Piano Studio background, white sheet music,
  and classic light UI theme (keeping RH / LH numbered notation and the
  glowing cyan active pedal).
- True 3D sculpted translucent glass hands: oblique ~16° pianist-POV 3D
  camera (with exact key alignment), rich 3D cylindrical glass shading,
  height-responsive fingertip contact shadows, and warm golden press bloom.
- Natural 3D pianist hand movement: dynamic wrist roll toward active
  fingers, gentle chord-weight wrist dip, subtle forearm yaw, higher
  arched finger hover, and expressive vertical lift-and-strike arcs.

WHAT'S NEW IN v29
- Holographic X-ray glass 3D hands: custom Fresnel translucent glass
  shader with see-through palms, glowing frosted cyan-white rims, warm
  golden fingertip glow on key press, and clean floating finger numbers.
- Midnight Concert dark studio GUI: deep midnight grand staff with crisp
  white notation, synchronized RH / LH numbered notation (1–7), glowing
  violet/amber playhead, metallic pedals with electric cyan sustain glow,
  and dark concert piano keys.
- Upgraded webcam tracking: native 16:9 HD 1280×720 capture (wider view
  so wrists stay in frame), clean unmodified upright 180° flip for
  MediaPipe, smoother tracking lock (0.40), magnetic key-border hysteresis,
  and gentle 2D curl-shortening assist on downward taps.

WHAT'S NEW IN v28
- Restored clean direct GPU MediaPipe tracking (from v25) with higher
  detection confidence (0.65 / 0.60) and no artificial image distortion.
- Much more responsive tap detection: lowered travel & velocity
  thresholds so normal light-to-medium desk taps reliably make sound,
  with clean 2-5 key chords and silent sideways hand movement.
- New "Desk surface" mode (inspired by Paper-Piano & Virtual Piano CV):
  click Set surface while resting fingertips on your desk, then hover
  above the desk freely and press any 1-5 fingers down to play.

WHAT'S NEW IN v27
- Upright contrast-enhanced tracking: rotates Front camera (180°) frames
  right-side up before MediaPipe runs so fingers stop collapsing or
  jumping on wooden desks.
- New "Scan hand" button: 2-step scan learns your desk color (1.5 s) and
  fingertip contrast (2 s) to pop your hands off matching backgrounds and
  snap fingertip dots onto the real color-difference fingertip edges.
- Perspective X-stabilizer + anti-collapse guard keeps fingertip dots from
  drifting sideways when lifting fingers straight up off-center.
- Restores v25's clean single-note stability while keeping silent sideways
  hand movement and reliable 2-, 3-, 4-, and 5-key chords.

WHAT'S NEW IN v26
- Silent hand movement: lifting your hand and gliding sideways to another
  octave never triggers stray notes, and you can tap immediately once
  your hand stops.
- Much better multi-key chords: 2-, 3-, 4-, and 5-key chords play cleanly
  together even when the palm dips slightly with the chord or when
  adjacent fingers play side-by-side keys.

WHAT'S NEW IN v25
- Fixed Front camera (180°) tap direction: sound now plays strictly when
  your fingertip taps DOWN onto a key and releases cleanly when lifted
  (never playing on lift).
- Sideways thumb tuning: tracks the outer-side contact pad of the thumb,
  adapts stroke sensitivity (72%) for the thumb's shorter sideways tap,
  adds extra front-edge white-key reach, and keeps thumb chords
  independent from neighboring fingers.
- 300 ms rolling lift-to-tap window, mint lift-ready dot feedback, and
  cleaner desk-bounce rejection.

WHAT'S NEW IN v24
- Pure fingertip impulse tracking: tracks only each fingertip's own
  downward travel and speed relative to the rigid palm center (removed
  noisy 3D worldLandmarks and occluded whole-finger curl ratios).
- Unified 220 ms rolling Travel + Velocity detector catches direct taps,
  tabletop lift-and-taps (even after a pause), and rapid repeats without
  sliding or arm-weight lockouts swallowing your notes.
- 4th-finger floor subtraction + winner-take-all neighbor isolation keeps
  resting and adjacent fingers quiet while 1-, 2-, and 3-finger chords
  play cleanly.

WHAT'S NEW IN v23
- Direct zero-copy GPU MediaPipe tracking straight from the webcam video
  texture for low latency, with automatic 320 px CPU worker fallback.
- Fixed inverted vertical tap direction in Front camera (180°) view so
  pressing a finger down plays that finger instead of triggering others.
- Winner-take-all finger isolation + smoothed palm-span normalization
  eliminates cross-finger false triggers while keeping chords intact.
- Snappier One-Euro smoothing, instant 1-frame crisp strikes, and an
  improved Touch keys mode with a visual hover guide line.

WHAT'S NEW IN v22
- Overhauled camera hand tracking stability: GPU-first MediaPipe tracking
  (with automatic CPU fallback), sharp bilinear 640 px camera frames, and
  removed noisy optical-flow block matching that caused jumping dots.
- One-Euro adaptive landmark smoothing across all 21 joints plus a
  stationary micro-deadzone keeps fingertip dots rock-steady when still
  with zero lag when moving.
- 3D metric joint-bend detection (MCP + PIP flexion from worldLandmarks),
  subtle finger-skeleton overlay, tap charge ring, and selectable
  Tap / Curl vs Air touch input modes.

SAVE YOUR MUSIC ON THIS COMPUTER
Extract the ZIP. Run Start.py with Python 3 in VS Code. On macOS you can
also double-click Start Piano Studio.command if your Mac allows it.
Keep that terminal open. The app opens at http://127.0.0.1:8128/
Use this launcher each time, including after updating the app.

Open Songs and check for Saved on computer. Imports are copied into a
local database, separate from the downloaded app and the original files.
The launcher prints its location. On macOS it is stored at
~/Library/Application Support/Piano Studio/Songs.sqlite3
On Windows it is under %LOCALAPPDATA%\Piano Studio and on Linux under
$XDG_DATA_HOME/Piano Studio or ~/.local/share/Piano Studio.
Music stays on this device. No account or internet is needed.

BACKUP AND RECOVERY
Choose Songs > Back up library to download a JSON file with all imported
songs and names. Keep a copy somewhere safe. Songs > Restore backup merges
it into the current library and skips identical copies with the same name.
Backups contain music and song names only. Presets are already included.

Earlier Start.py users should open the launcher with their original browser
profile. Existing songs at the same local address are migrated automatically.
If you previously opened the HTML directly, open the new HTML directly in
that same browser and profile. If necessary, first back up the old HTML and
put the new HTML at its exact old filename and location. If your songs
appear, export a backup there and restore it in the launcher.
Direct HTML use stores songs in browser data only. Private browsing,
clearing site data, or switching profiles or file locations can hide or erase
that library. If it was erased, use an existing backup or original files.
If a save fails, keep the page open, back up your library and retry saving.

HUMANIZE
Click Humanize On or Off next to the sound modes. Your browser remembers the setting when local storage is available. It starts on by default. Switch off to hear the previous even
dynamics and original timing. Humanize softens attacks, varies the level of
each strike and gently shades inner chord notes. It pulls attacks 27% toward
the nearest sixteenth note (up to 7 ms), adds small timing and duration changes
and rolls chords by up to 4.5 ms. Dense chords and fast runs keep tighter timing.
The same song plays consistently each time. Imported music files are unchanged.

SOUND AND CHORDS
Real Piano is on by default. It uses recorded piano samples with register-dependent
release, natural high-string decay, and a quiet stereo room response.
MIDI uses the same recordings with a shorter release. Both follow pedal events.
Simplify chords reduces each hand to at most three simultaneous physical keys
within an octave. It prioritizes the bass and melody and can shorten held notes.
It affects the score, keyboard, hands, and sound. Turn it off to restore all notes.
Fast jumps may still be challenging. The original file stays intact.

PLAYBACK
Choose a demo and press Play or Space. Home restarts. Drag the timeline to seek.
Adjust speed from 0.50× to 2.00×. Click the multiplier to reset.
Blue keys are assigned to the left hand and teal to the right.
Finger 1 is the thumb and 5 is the little finger. The number lights on contact.
Choose Both hands, Left only or Right only to control playback and animation.
Use the arrows beside the measure count to jump between measures.
Finger numbers controls the fingertip labels and single-note score markings.
Choose 88 keys to view the entire keyboard.
The embedded 3D models use WebGL 2. If WebGL 2 is unavailable the player
shows a lightweight illustration. Enable hardware acceleration for 3D hands.
The player solves finger positions locally, using the key colors as targets.

IMPORT
Drop songs on the player or use Import. Open Songs to select, rename, remove
or back up songs. Wait for save confirmation before closing the app.

HOW TO READ THE DISPLAY
The top right shows soft, sostenuto and sustain pedals, from left to right.
A green dot means down. MIDI controllers 67, 66 and 64 drive the display.
Files without these messages leave the pedals up. Demos include suggested pedaling.

Hand motion and fingering are generated estimates. For very wide chords or
more notes than fingers, the keys can show more notes than the hands can reach.
The grand staff is an automatic transcription rounded to sixteenth notes.
It uses sharps and simplified voices. Tuplets, independent rhythms, spelling
and hand divisions can differ from a printed score. Playback follows MIDI timing.
Type 0 and 1 beat-based MIDI are supported. Non-percussion tracks are combined
as piano within A0–C8. Humanize uses recorded MIDI velocity.
Play mode checks pitch groups. It does not grade rhythm or physical fingering.


DEMO AND PLAY
Demo plays your selected song. Use Repeat beside the play button to loop it.
Switch to Play to pause the demo. Follow song waits for every pitch in each
step. Blue and teal are suggested notes, gold shows your own presses. Play
chords together or note by note. Select Free play to play without guide hands.
Click or touch the keyboard, or use A W S E D F T G Y H U J K for a chromatic
octave. Z and X shift octaves. Choose 88 keys for the entire range.
Connect MIDI in Chrome to play from a USB MIDI instrument. Allow access when
prompted. Browser MIDI support varies. MIDI output to the instrument is off.

TABLETOP PIANO
1. Open Play and select Free play or Follow song. Start camera and allow
   video. Use the camera menu for an external webcam. Chrome is recommended.
2. Place the camera high above the table, tilted slightly from behind your
   wrists so it can see fingertips lifting. Keep both hands fully in frame.
   Use even lighting and a plain table. The View menu defaults to Front
   camera (180 degrees) for the default camera facing you. Choose Original
   for an overhead camera, or flip only left-right or top-bottom as needed.
   Your wrists should be at the bottom and your left hand on the left.
   The browser remembers the view for each camera. Recalibrate if you
   physically reposition the camera.
3. Choose 1, 2 or 3 octaves. Set Position and Height so your resting fingers
   sit inside the keys. Use Z and X to shift the register.
4. Click Test sound to hear middle C. If silent, check the browser tab,
   audio output and volume. Enable Sound and choose Input:
   - Tap / Curl (default): Hover or rest your hands over the keys (hovered
     keys glow softly) and tap or curl a finger down cleanly (or lift until
     the dot turns mint, then tap down). A subtle orange arc shows tap
     progress; gold and a ring indicate a press.
   - Air touch: Dip any fingertip directly onto a key on screen to play it
     and lift off to release.
   Sliding or repositioning the whole hand pauses Tap / Curl briefly until
   it settles, and four or five fingers moving together are filtered out.
   For larger chords use MIDI or touch input.
5. Turn up Sensitivity (1–9, default 5) for lighter taps, or down if you
   get unwanted notes. Your setting is saved automatically. For tricky
   camera angles, use Calibrate. Rest fingertips on the table for two
   seconds. When prompted, raise fingertips about 2 cm with wrists
   stationary for two seconds. Include both hands if using both. Auto
   detection remains active for fingers without a calibration.
6. Turn off Table taps for video only. Use Hands to hide the guide while
   following a song.

The camera estimates motion, not physical pressure. Occlusion, fast repeats
and low frame rates can produce misses. The display reports tracking updates
and model processing time, not total sound latency. Use wired headphones or
speakers because Bluetooth can add delay. MIDI is best for physical pianos.
All processing is local. No recording or microphone is used. Stop camera,
switch to Demo or hide this tab to stop the camera. Use Start.py if the browser
blocks camera or MIDI permissions for a file opened directly.

HAND SETUP
Open Hand setup in the strip above the keyboard. Choose the correct side.
Use camera and allow access, or upload a clear photo of one outstretched hand.
Capture stops the camera. Compare the saved and new 3D fits, set size and
choose Apply hand. Repeat for the other side. The image is processed locally.
Only numeric proportions are saved in this browser when storage is available.
Use Save profile for a JSON backup. A single image cannot measure absolute size.
If the camera is blocked, run Start.py and allow camera access on localhost.
To change the mesh, download the corresponding left or right GLB template
from Hand setup. Edit the mesh with the existing armature in Blender. Retain
bone names, skin weights, metre scale and fingertip locations. Export as an
untextured GLB, then load it on the matching side. Meshes last for this session.
Arbitrary scans without this rig cannot animate. Reset side restores defaults.

SONG FORMATS
MIDI and MIDI-based KAR, plain TXT, CSV, partwise MusicXML (.xml or .musicxml)
and compressed MusicXML (.mxl). Lyrics are ignored. MusicXML plays written
measures once. Repeats, ornaments and detailed expression are not expanded.
For crossings, name MIDI tracks LH and RH or Left and Right. Two distinct
registers on separate MIDI tracks are also used to infer hands. With a single
unmarked part, fingering and hand assignments are estimates.

Try importing Crossing.txt from this folder. Alternatively save these lines in
a text file. One beat per note by default, + for a chord, : for duration, R for rest.

BPM 100
C4 E4 G4 C5:2 R:0.5
C4+E4+G4:2

For timed charts, use zero-based beats or change the first column heading to
seconds. The final hand column is optional. Note names or MIDI numbers work.

beat,note,duration,hand
0,C3,1,LH
0,G4,1,RH
1,C5,1,LH
1,C4,1,RH

FAST JUMPS
Hands now prepare for wide leaps and closely rolled chords automatically.
There is no need to change your files or increase the song speed. Key lights
follow the notes even when the inferred fingering cannot reach every key.

AUTOMATIC HAND SHARING
Import Helping-hands.txt to try two six-note chords, an extra note while five
keys are held and a ten-note chord. When a hand runs out of fingers or a chord
is too wide, the other hand can take reachable notes. The planner considers
held keys, previous positions and upcoming jumps. Notes ringing only because
of the pedal leave the fingers free. The display, staff split and left/right
practice modes follow the new assignments. The source file stays unchanged.
If neither hand can help, all notes still sound in Both hands mode with
Simplify chords off. Turn Simplify chords on to reduce difficult passages.
