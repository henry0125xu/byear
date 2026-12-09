# ByEar

## A Personal Transcription Workspace That Trains Your Ear

> Transcribe by ear, and get a better ear while you do it.

---

# Summary

ByEar is a personal tool for transcribing songs by ear, built around my own guitar transcription and ear-training habits.

It is not a DAW, and it is not an auto-transcription tool. It gives me what I normally reach for an instrument or a DAW to do:

- Loop and slow down a passage
- Play test notes and chords against the recording
- Write down what I hear at the right point in the song
- Think about what I hear both as pitch (C, Am) and as function (Do, vi)

Its main use is short sessions at work, with headphones and no instrument.

The market and competing products are out of scope for now. If other people find it useful later, that is a bonus.

---

# Core Workflow

```text
Hear
→ Guess
→ Verify
→ Refine
→ Write it down
```

ByEar supports each step. It never skips the "Guess" step for me.

| Step | What ByEar provides |
|------|-----------------------|
| Hear | Playback, A/B loop, speed control, frequency focus |
| Guess | Test notes and chords, a tonic drone for reference |
| Verify | Play my guess over the looping recording and compare |
| Refine | Fine-tune the loop, slow it down, try other voicings |
| Write it down | Markers and chord or note annotations on the timeline |

Ear training happens as part of transcribing: every guess I verify is a repetition. Dedicated training modes may come later (see [Future Ideas](#future-ideas)).

---

# Platform

**A local web app that runs in the browser.**

Reasons:

- Nothing to install, so it works on a locked-down work computer
- The Web Audio API covers playback, looping, EQ and synthesized or sampled tones
- It is easy to iterate on and easy to move to a PWA or desktop wrapper (e.g., Tauri) later

Audio source: local files only (MP3, WAV, and whatever else the browser can decode, such as M4A or FLAC). Streaming and YouTube are out of scope.

Key technical pieces:

| Need | Approach |
|------|----------|
| Waveform display | Decode with Web Audio and draw on canvas (or wavesurfer.js) |
| Speed change without pitch change | Time-stretch engine (SoundTouch or Rubber Band, compiled to WASM) |
| Pitch shift and fine-tune (cents) | The same time-stretch engine |
| Test tones | Sampled instruments (piano and guitar), e.g., via a soundfont |
| Frequency focus | Web Audio `BiquadFilterNode` |
| Persistence | IndexedDB / localStorage, plus JSON export and import |

---

# Design Principles

## Fast Access

Open the app, drop in a file, and start looping within seconds. There are no projects to create first.

## Keyboard-First

Every core action has a shortcut, so transcribing never means hunting for a button.

## Assist Hearing, Never Replace It

There is no automatic chord or note detection. ByEar verifies my guesses. It does not hand me answers.

## Data Independent of Display

Musical data (pitches, chords, tonic) is stored once. Display systems (note names, solfege, Roman numerals) are views of that data.

---

# Features

## 1. Audio Player

- Import a local audio file (drag and drop or file picker)
- Waveform display with a playhead
- Play, pause, stop and seek (click on the waveform)

## 2. A/B Loop

- Set A and B **while playing** with shortcuts (e.g., `[` and `]`)
- Drag the loop edges on the waveform
- Nudge the loop edges in small steps with shortcuts
- Toggle the loop on and off
- Optional pre-roll: start a little before A

## 3. Speed Control

- Continuous slider (e.g., 25% to 125%)
- Quick presets: 100 / 75 / 50%
- Pitch stays the same (time-stretch)

Note: quality drops noticeably below about 50%. This is expected.

## 4. Pitch Control

- **Transpose** in semitones (±12)
- **Fine-tune** in cents (±50), for detuned recordings, older tape recordings and songs in Eb tuning

## 5. Test Tones

### Note Keyboard

- On-screen piano, A0 to C8
- Click to play
- Highlights the key I am playing (this is not pitch detection from the recording)

### Computer Keyboard Mode

- Map computer keys to notes (a piano-style layout on two rows)
- Shift octaves with shortcuts
- The mapping can be configured

### Instrument Sounds

- Piano, electric pianos
- Acoustic and electric guitars
- (v0.6) Bass, woodwinds, brass, strings, harp, organs and accordion, mallets, music box and "crystal" sounds, and instruments common in film and animation scores (see [v0.6: More Sounds](#v06-more-sounds))

### Mix Balance

- Separate volume controls for the recording and for the test tones

## 6. Chord Buttons

- A grid of reusable chord buttons for the current song
- Click a button (or press a shortcut) to play the chord
- **Strum or block playback** (strum suits guitar sounds)
- **Sustain or hold mode**: the chord rings while the loop plays

### Chord Entry

- **Formula parsing** (v0.1): type `Cm7`, `F#maj7`, `Bbadd9`, `Bm7b5`, `AmMaj7`, `G/B`
- **Manual construction** (v0.2): pick individual notes
- **Structured builder** (v0.2): root, quality, extensions, inversion and octave, set with UI controls

## 7. Timeline Annotations

This is what makes ByEar a notebook rather than just a player.

- **Markers**: label sections (Intro, Verse, Chorus…)
- **Chord annotations**: pin a chord to a time position, chosen from the chord buttons or typed in
- **Text notes**: free-form comments at a time position
- Click an annotation to jump there, or loop that section

## 8. Tonic Drone

- A sustained tonic (optionally with its fifth) under the recording
- Gives a constant reference for hearing scale degrees and function
- Uses its own volume control

## 9. Frequency Focus

- Presets: Bass / Mid / Treble focus
- Optional: a band-pass filter with a variable center

## 10. Workspace Save

- Auto-save per audio file (the file is matched by name and length)
- Saves: loops, speed and pitch settings, chord buttons, annotations and tonic
- Export and import as JSON

The audio itself is not stored. You select the file again on load.

---

# Tonal Modes

Goal: switch between hearing in absolute pitch (C, Am) and hearing in function relative to a tonic (Do, vi), on the same song.

The first version keeps this deliberately simple: **two modes, and one input (the tonic)**.

## The Tonic

- Each song has one **tonic**, set by me (e.g., `A`)
- There is **no major/minor/mode setting**. Everything is measured in semitones from the tonic.
- The tonic drone uses the same tonic
- If a song modulates, I change the tonic by hand. Per-section tonics may come later, together with timeline annotations.

## Fixed Mode

Absolute pitch. The tonic is ignored for display.

- Notes: `C D E F G A B`, or fixed-do syllables `Do Re Mi…` (C = Do), as a display option
- Chords: shown as typed, e.g. `Am7`, `G/B`

## Movable Mode (Tonic-Relative)

Every note and chord root is labelled by its distance from the tonic, using one fixed chromatic table:

| Semitones from tonic | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Solfege | Do | Ra | Re | Me | Mi | Fa | Fi | Sol | Le | La | Te | Ti |
| Roman root | I | bII | II | bIII | III | IV | #IV | V | bVI | VI | bVII | VII |

Roman numeral rules:

- Case comes from the chord quality: major or augmented → upper case, minor or diminished → lower case
- Suffix: `°` for diminished, `ø` for m7b5, `+` for augmented, plus extensions as typed (`7`, `maj7`, `add9`…)
- Slash chords: the bass is shown as solfege, e.g. `G/B` with tonic C → `V/Ti` (no figured-bass or inversion numbers)
- Option: show the absolute name alongside, e.g. `vi7 (Am7)`

Examples:

```text
Tonic C:  C   Am   F    G     →  I    vi   IV    V
Tonic A:  Am  F    C    G     →  i    bVI  bIII  bVII
Tonic D:  D   C    G    D     →  I    bVII IV    I      (Mixolydian)
Tonic C:  Am  F    C    G     →  vi   IV   I     V      (same song, la-based reading)
```

## How the Open Questions Are Resolved

| Question | Simple answer for now |
|----------|-----------------------|
| Where the key comes from | One tonic per song, set by hand |
| Minor: la-based or do-based | Do-based (the tonic is always Do / I). For la-based, set the tonic to the relative major. |
| Borrowed chords, chromatic notes | Covered by the chromatic table (bVII, iv, Te, Le…) |
| Secondary dominants | Shown literally (`II7`, not `V/V`). Interpreting function is my job, not the app's. |
| Modes (Dorian, Mixolydian…) | Covered by the table, no mode setting needed |
| Enharmonic spelling | Movable mode: fixed table. Fixed mode: chords keep the spelling I typed; single notes follow a ♯/♭ toggle. |
| Fixed Do | A display option in Fixed mode (C = Do), not its own mode |

Known simplifications: no per-section keys, and `#IV` is always written as `#IV`, never as `bV`.

Intentionally not planned: secondary-dominant notation (`V/V`), figured bass and other functional interpretation. The app labels intervals from the tonic, and I decide what they mean.

---

# Data Model (Draft)

Principles:

- Pitches keep both **spelling** and **octave**
- Roman numerals and solfege are **derived** from the pitches and the tonic. They are never stored.

```json
{
  "id": "chord-1",
  "symbol": "Am7",
  "root": "A",
  "quality": "m7",
  "bass": null,
  "voicing": ["A3", "E4", "G4", "C5"]
}
```

```json
{
  "tonic": "C",
  "displayMode": "movable",
  "showAbsolute": true
}
```

```json
{
  "annotations": [
    { "id": "a1", "time": 0.0, "type": "marker", "label": "Intro" },
    { "id": "a2", "time": 12.35, "type": "chord", "symbol": "Am7" },
    { "id": "a3", "time": 14.8, "type": "chord", "symbol": "Cmaj7(9)", "voicing": [48, 55, 59, 62, 64] },
    { "id": "a4", "time": 30.1, "type": "note", "text": "bass walks down here" }
  ]
}
```

A chord annotation carries its own copy of the chord (Decision #16), so it does not depend on the chord buttons.

Display at 12.35s, with tonic C:

```text
Fixed:            Am7
Movable:          vi7
Movable + names:  vi7 (Am7)
```

Derivation: `(root pitch class − tonic pitch class) mod 12` → the table in [Tonal Modes](#tonal-modes), with the case and suffix taken from `quality`.

---

# Decisions

All of the questions below were decided on 2026-11-27. Items marked ★ affect v0.1.

| # | Question | Decision |
|---|----------|----------------|
| 1 ★ | **Hosting**: how does a "local web app" run on a locked-down work computer? `file://` breaks WASM and ES modules, and I may not be able to run a local server. | A static site on GitHub Pages. Audio files are only read in the browser and never uploaded. |
| 2 ★ | **Transpose semantics**: after transposing the audio, do test tones and labels follow? | Labels always use the **original key**. Test tones and the drone follow the transpose and the cents offset, so `D` still matches the recording after transposing −2. |
| 3 ★ | **Default chord voicing**: what does `Am7` actually play? | Close position, root around octave 3. With the guitar sound, use a guitar-like spread voicing. The voicing can be edited in the builder (v0.2). |
| 4 ★ | **Chord parser scope**: which symbols are supported? | Triads, `sus2/sus4`, `5`, `6`, `6/9`, `7`, `maj7`, `m7`, `m7b5`, `dim7`, `mMaj7`, `9/11/13`, `add9/add11`, altered tensions (`b9`, `#9`, `#11`, `b13`), slash chords. Anything else shows an error. |
| 5 ★ | **Tech stack** | TypeScript + Vite, plus a light UI layer (Svelte or plain DOM). |
| 6 ★ | **Time-stretch engine**: SoundTouch or Rubber Band? | Build a quick prototype with SoundTouch (simpler, LGPL). Switch to Rubber Band only if the quality at 50% is not good enough. |
| 7 | **Sample source** for piano and guitar | A free soundfont (e.g., from the FluidR3 / MusyngKite sets), loaded once and cached |
| 8 | **Shortcut conflicts**: computer keyboard mode uses letter keys, which clash with global shortcuts | A toggle key (e.g., `Tab`) switches between "play mode" and "command mode". Transport keys (Space, `[`, `]`) work in both. |
| 9 | **Chord buttons**: one set per song, or a global library? | Per song, with "copy from another song" later |
| 10 | **Chord annotation length**: does a chord need an end time? | No. It lasts until the next chord annotation. |
| 11 | **Workspace matching**: renaming the file loses its saved workspace | Acceptable. Importing the JSON restores it. |
| 12 | **Computer keyboard layout** (decided 2026-11-27, revised the same day after trying it) | Tracker style, two rows. `Z X C V B N M , . /` are white keys from C3 (black keys on `S D G H J L ;`); `Q W E R T Y U I O P` are white keys from C4 (black keys on `2 3 5 6 7 9 0`). About 2.5 octaves (C3–E5), C4–E4 on both rows. `-` / `=` shift the octave. In play mode, chord buttons move to `Shift+1`–`9` (the numpad works in both modes). The first try, one DAW-style octave (`A`–`;`, `Z`/`X` to shift), was too narrow and shifting broke the flow. |
| 13 | **Hold mode** (v0.2): samples decay, so how does a chord "ring while the loop plays"? | Click a chord to latch it. It is struck again every time the loop returns to A, in time with the recording. Click it again (or another chord) to change or release. Uses the current sound. |
| 14 | **Configurable key mapping** | Not in v0.2. The mapping lives in one data table so it can be opened up later. |
| 15 | **Chord builder scope** (v0.2) | Both: structured first (root, quality, extensions, inversion, octave), then manual (pick notes). Chord buttons store a symbol plus an optional custom voicing. |
| 16 | **Chord annotation storage** (v0.3, decided 2026-11-30) | A chord annotation stores its own copy of the chord (`symbol` plus optional `voicing`), not a reference to a chord button. Removing or reordering buttons never changes the chart, and builder voicings are kept. Markers likewise last until the next marker. |
| 17 | **Adding annotations** (v0.3) | Command mode only: `M` adds a marker (asks for a label), `N` a text note, `P` pins the last chord played; Shift+click on a chord button also pins it. The time is loop A when the loop is on (the loop is usually the chord being checked), otherwise the playhead (`player.currentTime`). |
| 18 | **Annotation display** (v0.3) | A narrow lane directly above the waveform, on the same full-song scale. **No zoom in v0.3**: crowded labels are hidden, precise placement is done with nudge keys and read in the chart. A **Chart** panel below the waveform (above Chords) lists everything in time order: markers as section headings, chords as chips, notes as small text; the current chord is highlighted while playing. Zoom moves to Later. |
| 19 | **Editing and navigating annotations** (v0.3) | Click (lane or chart) seeks there and selects it; Shift+click loops from it to the next annotation of the same kind (or the end). Drag in the lane moves it; double-click edits; Delete removes the selected one; Alt+←/→ nudges it by 50 ms. `,` / `.` jump to the previous / next annotation. No undo in v0.3. |
| 20 | **Display mode scope** (v0.4, decided 2026-11-30) | Global, not per song: Fixed / Movable and its options live in localStorage (`byear.display`). Options: in Movable, show the absolute name alongside (`vi7 (Am7)`); in Fixed, single notes as letters or fixed-do syllables (C = Do), with a ♯/♭ toggle. `V` toggles Fixed / Movable (command mode). A song with no tonic shows absolute names in Movable, with a hint to set the tonic. |
| 21 | **What follows the display mode** (v0.4) | Display only: chord buttons, chart chips, lane chord flags, note grid and piano labels. Everything typed or stored stays absolute (Data Independent of Display): the chord input, the builder, annotation editing and the workspace. Tooltips always include the absolute name. Typing Roman numerals or solfege is not in v0.4 (Later). |
| 22 | **Roman numeral derivation** (v0.4) | Root: semitones from the tonic → the table in [Tonal Modes](#tonal-modes). Quality from the parsed intervals: minor third + diminished fifth → lower case with `°` (`m7b5` → `ø7`, `dim7` → `°7`); minor third → lower case; major third + augmented fifth → upper case with `+`; anything else (major, sus, power chords) upper case. The rest of the typed suffix follows, without the quality marker (`Am7` → `vi7`, `Cmaj7` → `Imaj7`, `Asus4` → `VIsus4`). Slash bass as solfege (`G/B` → `V/Ti`). Builder names that don't parse (`Cm7(9)`) use the same rules on their text; note-list names are shown as they are. |
| 23 | **Frequency focus** (v0.4) | On the recording only (never the test tones or the drone). Off / Bass / Mid / Treble presets, plus Band: a band-pass about an octave wide whose centre is set with a slider (log scale, roughly 80 Hz–8 kHz). Filter values are tuned by ear. Not saved: every app start and file open begins at Off, like the drone. `F` cycles Off → Bass → Mid → Treble → Band (command mode). |
| 24 | **Roman numeral input** (v0.5, decided 2026-11-30) | Accepted whenever the song has a tonic, in Fixed and Movable alike (an absolute symbol starts with `A`–`G`, a numeral with `I` `V` `i` `v` `b` `#`, so they can't be confused). Same format as the display (Decision #22): optional `b` / `#`, numeral case for the quality (lower case = minor), `°` `°7` `ø7` `+` markers, the rest as in a chord symbol, optional `/` + solfege bass (`V/Ti`). Converted once to an absolute symbol and stored as that (Decision #21), in the chord input and when editing a chord annotation. Without a tonic: an error asking for one. Solfege roots, the builder and the note grid stay as they are. |
| 25 | **Spelling of a typed numeral** (v0.5) | By interval from the tonic: `bIII` is a minor third (E → `G`), `#IV` an augmented fourth (F → `B`); the solfege bass likewise (`Fi` = augmented fourth). Double sharps or flats are simplified (`Bbb` → `A`). |
| 26 | **Computer keyboard in Movable** (v0.5) | With Movable on and a tonic set, play mode starts at the tonic: `Z` is Do, so the `Z` row's white keys play the tonic's major scale and the same fingering means the same degrees in any key. `Z` sits on the tonic closest to C3 (A → A2, D → D3, G → G2; F#/Gb, six semitones either way, goes down). `-` / `=` still shift by octaves; changing the tonic or the mode re-bases it and releases held notes. The note grid, piano and builder are not shifted. |
| 27 | **Keyboard mapping choice in Movable** (v0.5, added 2026-12-01 after trying step 3) | A "Z = Do" checkbox in the Display options, shown in Movable only, on by default (Decision #26). Off: `Z` stays C3 as in Fixed, for players who think in absolute pitch on the keys while reading labels relative to the tonic. Global, saved with the display options (`byear.display`). |
| 28 | **Instrument list** (v0.6, decided 2026-12-09) | The full list (about 80 sounds once VCSL was added), grouped by family in the Sound select (`<optgroup>`): Piano, Electric piano, Guitar, Bass, Woodwinds, Brass, Strings & harp, Organ & reeds, Mallets, Music box & crystal, World. Sources: the General MIDI soundfonts already in use, plus recordings from the Versilian Community Sample Library (VCSL, CC0) through smplr's `Versilian`, which also covers what `Mallet` offers. Existing ids stay, so a saved choice keeps working. |
| 29 | **Bass voicing** (v0.6) | A bass sound plays only the chord's bass note: the slash bass if there is one, else the root, in E2–D#3 (the bass guitar's own lowest octave, E1–D#2, was inaudible on headphones when tried). Builder chords (fixed voicing, Decision #15) play only their lowest note, as built. Single notes are unchanged. Every other non-guitar sound, single-line instruments included (flute, trumpet), plays the piano voicing: hearing the chord is the point. |
| 30 | **Default strum** (v0.6) | Each sound has a strum default instead of "is a guitar": plucked sounds (guitars, harp, koto, shamisen, banjo, sitar, …) default to strum, the rest to block. Switching to a sound with a different default sets the Strum checkbox, as before. The voicing (piano / guitar / bass) is a separate field. |
| 31 | **Chinese instruments** (v0.6) | Neither GM nor smplr has erhu, pipa, dizi or yangqin. v0.6 offers the nearest sounds (the VCSL dan tranh for guzheng, shamisen for sanxian, shanai for suona, shakuhachi for xiao, dulcimer for yangqin), marked with "≈" in the label. Erhu and pipa have no stand-in. Real samples need a source whose licence fits GPL; that is Later. |
| 32 | **Out-of-range notes** (v0.6, step 3) | Recorded (VCSL) instruments only have samples over their real range (glockenspiel G4–C#7, wine glasses D5–D#6), and a note outside it would be silent. Such notes are moved by whole octaves, so the pitch class stays (like the glockenspiel sounding two octaves above the written note): a chord moves as a whole first, keeping its shape, then any note still above the top folds down. Only the sound changes; the note grid and piano show the pitch that was asked for. GM sounds cover every key and are not moved. |

---

# Roadmap

## v0.1: Core Loop (usable for real transcription)

- Import audio, waveform display, play / pause / seek
- A/B loop with shortcuts and drag handles
- Speed slider (pitch preserved)
- Transpose and cents fine-tune
- On-screen piano with piano and guitar sounds
- Chord buttons with formula parsing, strum or block playback
- Mix balance between the recording and the test tones

## v0.2: Practice Tools

- Computer keyboard mode
- Chord builder (manual and structured)
- Sustain or hold mode for chords
- Tonic setting and tonic drone
- Workspace save: loops, settings, chord buttons, tonic (auto-save plus JSON export)

## v0.3: Notebook

- Timeline markers, chord annotations and text notes
- Click an annotation to jump there, or loop that section
- Workspace save extended to annotations

Steps (Decisions #16–19; each one is tried before it is committed). All done 2026-11-30:

1. `annotations` in the workspace (optional field, default `[]`, no version bump) with repair and tests; the lane above the waveform; markers: `M`, click to jump, drag, rename, delete, nudge
2. Chord annotations: `P` and Shift+click on a chord button, pinned at A or the playhead
3. Text notes: `N`
4. Chart panel; Shift+click loops a section; `,` / `.` jump between annotations
5. Help dialog, README and CLAUDE.md

## v0.4: Function

- Fixed and Movable modes (see [Tonal Modes](#tonal-modes))
- Solfege and Roman numeral display, with optional absolute names alongside
- Frequency focus

Steps (Decisions #20–23; each one is tried before it is committed). All done 2026-11-30:

1. `src/music/degrees.ts`, pure and tested: solfege for a note, Roman numeral for a chord symbol (Decision #22), note labels for Fixed (letters / fixed do, ♯/♭); the examples in [Tonal Modes](#tonal-modes) as tests
2. Display settings (in the Tonic card) and `V`; chord buttons, chart, lane, note grid and piano follow the mode
3. Frequency focus: filter after the player output, presets and Band slider, `F`
4. Help dialog, README and CLAUDE.md

## v0.5: Movable Input

- Type chords as Roman numerals when the song has a tonic (Decisions #24–25)
- The computer keyboard follows the tonic in Movable mode (Decision #26), or stays absolute (Decision #27)

Steps (each one is tried before it is committed). All done 2026-12-01:

1. Pure and tested: `parseRoman(input, tonic)` → absolute symbol (round trip with `romanNumeral`, the Tonal Modes examples backwards), and the keyboard base for a tonic
2. The chord input and chord annotation editing accept numerals; error messages and hints
3. Play mode follows the tonic in Movable; the mode line shows the range
3a. "Z = Do" option (Decision #27): off keeps Z = C3 in Movable
4. Help dialog, README and CLAUDE.md

## v0.6: More Sounds

- Many more test-tone sounds, grouped by family (Decision #28)
- Bass sounds play the chord's bass note (Decision #29); strum defaults per sound (Decision #30)
- World sounds for film and animation, with stand-ins for Chinese instruments (Decision #31)
- Recorded instruments keep every note audible by moving it by octaves (Decision #32)

Steps (each one is tried before it is committed). All done 2026-12-09:

1. Structure: `INSTRUMENTS` gets `group`, `voicing` (`piano` / `guitar` / `bass`) and `strum`; the Sound select is grouped; bass sounds and `bassVoicing` (tested)
2. Orchestral: woodwinds, brass, strings, harp, organs, accordion, harmonica. Sustained sounds load the soundfont loop data (`loadLoopData`) so held notes don't run out (the samples last about 3 s); decaying sounds (pizzicato, harp) don't loop. MusyngKite has no loop file for clarinet, alto sax, muted trumpet, trombone, horn, tuba, the string ensemble and the tango accordion, so those fade after about 3 s; check by ear
3. Mallets and crystal: VCSL recordings (xylophone, marimba, vibraphone soft / hard / bowed, glockenspiel, tubular bells, kalimba, hand chimes, wine glasses) with out-of-range notes moved by octaves (Decision #32); GM music box, celesta, tinkle bell, `fx_3_crystal`, halo pad
4. World: from VCSL the dan tranh (a Vietnamese zither of the guzheng family, the closest to a guzheng), folk harp, mbira and balafon; from GM koto, shamisen, dulcimer, shakuhachi, pan flute, ocarina, whistle, shanai, sitar, fiddle, bagpipe, banjo, steel drums. Stand-ins are marked with "≈" in the label (`Shanai (≈ suona)`). Every VCSL range was checked for gaps (none). Not added: VCSL didgeridoo and Nepalese hand bells (under an octave), psaltery, the VCSL ocarina (GM covers more keys); nothing in either set stands in for the erhu or pipa
5. README and CLAUDE.md (no new shortcuts, so the help dialog is unchanged)

## Later

- Player UX conveniences (requested and done 2026-11-30): with the loop off, Stop and the end of the file return to where the last Play or jump started (with the loop on, Stop still goes to A); Home / End; `-` `=` `0` for speed in command mode; double-click the waveform to play from there. More may follow.
- Typing chord roots as solfege (Roman numerals are v0.5)
- Waveform and annotation lane zoom (e.g., zoom to the loop)
- Guitar fretboard view (click a fret to play, show chord shapes)
- Per-section tonics (tonic-change markers on the timeline)
- Scale library and progression library
- Real Chinese instrument samples (erhu, guzheng, pipa, dizi, yangqin), once a GPL-compatible source is found (Decision #31)
- PWA or desktop wrapper

---

# Future Ideas

Ways to train the ear more directly, using my own transcriptions:

- **Blind mode**: hide chord or note labels and guess before revealing them
- **Quiz from my annotations**: play a looped section I have already transcribed and ask which chord or scale degree it is
- **Interval or degree check**: play a note, I say which degree it is relative to the drone, then the answer is revealed

---

# Non-Goals

- Multitrack recording, audio editing, MIDI editing
- Mixers, VST hosting, mastering
- Automatic chord or note detection
- Automatic harmonic analysis (secondary dominants, figured bass, key detection)
- Streaming or YouTube integration
- Market positioning and competitive features (for now)

---

# Success Criteria (Personal)

- I open ByEar instead of a DAW or my guitar to verify a guess
- From opening the file to the first loop takes under 10 seconds
- I finish a song's chord chart entirely inside ByEar
- I notice I am hearing functions (vi, IV) and not only note names
