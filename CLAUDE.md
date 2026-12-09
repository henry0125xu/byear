# ByEar

A personal web app for transcribing songs by ear (guitar-oriented) while training the ear. It is for the owner's own use first, mostly at work with headphones and no instrument. The market and competitors are explicitly out of scope.

**Read [doc/Proposal.md](doc/Proposal.md) first.** It holds the product scope, tonal-mode design, the Decisions table and the roadmap (v0.1 → v0.4). Don't re-open decisions recorded there unless the user asks.

## Background

- The user plays guitar and often transcribes songs (扒譜) and trains their ear during idle time at work: headphones on, no instrument, a work screen others can see. Keep the UI low-key; this is why the note grid is the default and the piano is optional.
- The app grew out of the user's own transcription routine: hear → guess → verify against the recording → refine → write it down.
- Simple first versions are preferred. Open-ended theory interpretation (secondary dominants, figured bass, key detection) is left to the user's judgment, not the app.
- The folder was originally named `eardesk` (the old project name). Earlier session history may sit under that path.

## Working with the user

- The user writes in Traditional Chinese (Taiwan). Reply in Traditional Chinese.
- Code, comments, UI text and `doc/` are in English.
- The user plays guitar and transcribes regularly. Domain terms (movable do, voicing, slash chords) need no explanation.
- Commit only when asked. Commits go on `main`; remote `origin` is github.com/henry0125xu/byear (public, GPL-3.0-or-later because Rubber Band is GPL). Push only when asked.

## Commands

```sh
npm install
npm run dev        # Vite dev server, http://localhost:5173
dev.cmd            # same, for double-clicking on Windows: installs deps if missing, opens the browser
npx tsc -p .       # typecheck (run after every change)
npm test           # vitest: chords + playback engine, ~7 s (also runs in the Pages workflow before deploy)
npm run build      # tsc + vite build → dist/
```

## Stack

- TypeScript + Vite, plain DOM (no framework). Svelte remains an option if the UI grows.
- `rubberband-wasm`: Rubber Band (GPL) time-stretch and pitch shift, real-time mode, driven synchronously from the audio callback. Default engine is R3 "HQ"; R2 is the lighter option.
- `soundtouchjs`: the fallback engine. There are no upstream types; see [src/soundtouch.d.ts](src/soundtouch.d.ts).
- `smplr`: soundfont samples (MusyngKite / FluidR3, from gleitz.github.io; loop points for sustained sounds from goldst.dev), multi-sampled electric pianos and VCSL recordings via `Versilian` (from smpldsnds.github.io), loaded on first use, then cached via CacheStorage (the loop JSON is not cached; without it a held note fades after ~3 s).
- `tonal`: chord parsing and note math.
- `vite.config.ts` sets `base: "./"` so the build works under `/byear/` on GitHub Pages. [.github/workflows/pages.yml](.github/workflows/pages.yml) builds and deploys on every push to `main` (Settings → Pages → Source: GitHub Actions).

## Tests

Only pure logic is tested; sound quality and UI are judged by the user.

- [src/music/chords.test.ts](src/music/chords.test.ts): every symbol in Decision #4, slash and 6/9 handling, voicing shapes (piano, guitar, bass).
- [src/audio/tones.test.ts](src/audio/tones.test.ts): the tanh saturator; `INSTRUMENTS` (GM and electric piano samples exist, groups filled in order, VCSL ranges, unique labels); `fitRange`.
- [src/music/degrees.test.ts](src/music/degrees.test.ts): the Tonal Modes examples from the proposal, Roman numeral quality and suffix rules, solfege, note labels per display option; numeral input (`parseRoman`: the examples backwards, spelling, a round trip with `romanNumeral` for every root and quality; `resolveChordInput` errors).
- [src/music/keyboard.test.ts](src/music/keyboard.test.ts): the play-mode layout, octave shifts, `tonicBase`.
- [src/workspace/workspace.test.ts](src/workspace/workspace.test.ts) and [src/workspace/annotations.test.ts](src/workspace/annotations.test.ts): workspace repair (annotations included), pin time, insert / move / replace, spans, current chord, `,` `.` targets, chart sections.
- [src/audio/engine.test.ts](src/audio/engine.test.ts): drives `PlaybackEngine` in 128-frame quanta with a click track, for all three engines: playhead vs. audible clicks, first-pass loop resync, pre-roll, end of file, engine switch. Tolerances come from measured values; if a change makes one fail, find out why before loosening it.
- `tsconfig.json` has `"types": []` so Node types stay out of app code; test files that need Node add `/// <reference types="node" />`.

## Layout

| File | Role |
|------|------|
| [src/main.ts](src/main.ts) | Creates `AudioContext`, `Player`, `Tones`; audio unlock; calls the `setup*()` UI modules and wires them together |
| [src/ui/transport.ts](src/ui/transport.ts) | `setupTransport`: waveform, play/stop, A/B loop, nudge, pre-roll (localStorage `byear.preRoll`), playhead render loop |
| [src/ui/controls.ts](src/ui/controls.ts) | `setupControls`: speed, transpose, fine-tune, engine, volumes, tonic + drone, sound, strum, sustain |
| [src/ui/notePad.ts](src/ui/notePad.ts) | `setupNotePad`: note grid / piano view toggle, note playing, `flash` |
| [src/ui/chordPanel.ts](src/ui/chordPanel.ts) | `setupChordPanel`: chord entry form, chord buttons, voicing choice, Hold checkbox; `press(index)` is the single entry for mouse and keys |
| [src/ui/builderPanel.ts](src/ui/builderPanel.ts) | `setupBuilder` (Decision #15): structured row (root, quality, 6th/7th, tensions, inversion, octave) and manual "Pick notes" row; both add a chord with a fixed voicing. Open state in localStorage `byear.builderOpen` |
| [src/music/builder.ts](src/music/builder.ts) | `buildChord(spec)` → label + voicing, built from intervals (not symbols); `nameNotes` names picked notes via `Chord.detect`. Pure, tested |
| [src/ui/holdMode.ts](src/ui/holdMode.ts) | `HoldMode` (Decision #13): latch a chord, strike it again each time the audible position reaches A; `secondsToNextA` is pure and tested |
| [src/ui/shortcuts.ts](src/ui/shortcuts.ts) | `setupShortcuts`: all global keys (keydown/keyup), command / play mode (Tab), held chord keys `1`–`9`, held note keys |
| [src/music/keyboard.ts](src/music/keyboard.ts) | Play-mode layout as data (`PLAY_KEYS` by `KeyboardEvent.code`), octave shift (whole octaves only, so the base keeps its pitch class), key labels, `tonicBase` (Z on the tonic closest to C3, Decision #26). Pure, tested |
| [src/ui/fileInput.ts](src/ui/fileInput.ts) | `setupFileInput`: picker and drag-and-drop, decode |
| [src/ui/dom.ts](src/ui/dom.ts) | `$`, `fmt`, `releaseOnPointerUp`, `icon(name)` (markup for a line icon from the `<symbol id="i-…">` sprite at the top of index.html) |
| [src/ui/display.ts](src/ui/display.ts) | Display mode (v0.4): global Fixed / Movable + options, including "Z = Do" for play mode (v0.5, Decision #27) (localStorage `byear.display`), the song's tonic mirrored from controls (`setDisplayTonic`), `onDisplayChange` for redraws; Display controls in the Tonic card; `V` |
| [src/ui/theme.ts](src/ui/theme.ts) | `setupTheme`: Auto / Light / Dark button (localStorage `byear.theme`, absent = Auto); always resolves to `data-theme="light"\|"dark"` on `<html>`. index.html repeats the resolution inline before first paint |
| [src/ui/help.ts](src/ui/help.ts) | Shortcut list `<dialog>` (`?` key in command mode, `?` header button); global shortcuts pause while it is open |
| [src/style.css](src/style.css) | Design tokens (light, then one `[data-theme="dark"]` block), two-column layout (main + 272 px sidebar, one column under 900 px) |
| [src/workspace/workspace.ts](src/workspace/workspace.ts) | Per-song `Workspace` format (versioned), `parseWorkspace` (validate, repair, defaults), storage key, export name. Pure, tested |
| [src/workspace/annotations.ts](src/workspace/annotations.ts) | Pure annotation editing (v0.3): `pinTime` (A if loop on, else playhead), insert / move / remove keeping time order, `spans` (each lasts until the next of its type). Tested |
| [src/ui/notebook.ts](src/ui/notebook.ts) | `setupNotebook` (v0.3): owns the annotation list; the chart panel (sections by marker; chord and section at the playhead marked current; Shift+click loops to the next of its type; `,` `.` jump) and the lane above the waveform (rows: markers, chords, notes once there are any; click seeks and selects, drag moves, double press edits), `M` add marker, `N` add note, `P` / Shift+click a chord button pins a copy of the chord (same time replaces), Delete, Alt+←/→ nudge; passes marker times to the waveform |
| [src/ui/workspacePanel.ts](src/ui/workspacePanel.ts) | `setupWorkspace`: restore on file open, debounced auto-save to localStorage `byear.ws.<name>|<length>`, Export / Import buttons |
| [src/ui/changes.ts](src/ui/changes.ts) | `workspaceChanged()` / `onWorkspaceChange()`: modules call it after a user change to per-song state |
| [src/audio/player.ts](src/audio/player.ts) | `Player` (main thread): posts commands to the worklet, mirrors loop/speed/playing, extrapolates `currentTime` from the worklet's position reports. Fetches the Rubber Band .wasm and sends the bytes over |
| [src/audio/player-worklet.ts](src/audio/player-worklet.ts) | AudioWorklet processor: runs `PlaybackEngine`, renders 128-frame quanta, reports `{pos, time}` every ~23 ms |
| [src/audio/engine.ts](src/audio/engine.ts) | `PlaybackEngine` and `LoopSource` (own read head, wraps at A/B): transport, loop, pre-roll, stretcher. No DOM/worklet APIs, so Node can drive it |
| [src/audio/protocol.ts](src/audio/protocol.ts) | Message types between `Player` and the worklet |
| [src/audio/stretch.ts](src/audio/stretch.ts) | `Stretcher` interface; `RubberBandStretcher` (R2 / R3 HQ) and `SoundTouchStretcher`. Engine choice in localStorage `byear.engine` |
| [src/audio/focus.ts](src/audio/focus.ts) | `Focus` (v0.4, Decision #23): between `Player.output` and the destination (the recording only). Off / Bass / Mid / Treble / Band, two biquads in series plus make-up gain, dry/wet crossfade on switches. Values tuned by ear |
| [src/ui/focusPanel.ts](src/ui/focusPanel.ts) | `setupFocus`: Focus buttons and Band slider (log 80 Hz–8 kHz) in the Mix card, `F` cycles; reset to Off on every file open, never saved |
| [src/audio/drone.ts](src/audio/drone.ts) | `Drone`: synth tonic drone (triangle + sine an octave down, low-passed, tonic in octave 3, optional fifth), fades in/out, `detuneCents` follows the recording |
| [src/audio/tones.ts](src/audio/tones.ts) | `Tones`: smplr instruments → `volume` gain (0–2) → tanh saturator (`output`). `INSTRUMENTS` (v0.6, Decisions #28–32): about 80 sounds, each with `group` (`INSTRUMENT_GROUPS`, the select's `<optgroup>` order), `kit` (GM soundfont, `epiano`, `vcsl`), `voicing` (piano / guitar / bass), `strum` default, `loop` and `range`. `fitRange` moves notes into a VCSL range by octaves. Choice in localStorage `byear.instrument` |
| [src/music/degrees.ts](src/music/degrees.ts) | Tonal modes (v0.4, Decisions #20–22): `romanNumeral`, `solfege`, `chordLabel` / `noteLabel` from `DisplayOptions`. Numeral input (v0.5, Decisions #24–25): `looksRoman`, `parseRoman` (numeral → absolute symbol), `resolveChordInput` (what the chord box and chord annotations store, or the error). Pure, tested |
| [src/music/chords.ts](src/music/chords.ts) | `parseChord`, `pianoVoicing`, `guitarVoicing`, `bassVoicing`, `voiceChord(chord, style)` |
| [src/ui/waveform.ts](src/ui/waveform.ts) | Canvas waveform: click to seek, drag to make a loop, drag edges to adjust |
| [src/ui/noteGrid.ts](src/ui/noteGrid.ts) | Default low-key note picker (octave rows × 12 boxes, 4 octaves visible) |
| [src/ui/piano.ts](src/ui/piano.ts) | Optional 88-key piano view (toggle remembered in localStorage `byear.noteView`) |

## Things that are easy to get wrong

- **The read head runs ahead of the audio you hear.** The stretcher buffers source audio. `PlaybackEngine.heardTime` takes the frames handed out since the last seek (`LoopSource.fed`), subtracts `Stretcher.pending`, and maps the result back through `LoopSource.positionAt` (which records each loop wrap). The worklet reports that with the context time; `Player.currentTime` adds the elapsed time × speed minus `outputLatency`. Any logic about "where the user is" must use these, not `LoopSource.pos`.
- **Two copies of some state.** `Player` mirrors loop, speed, pre-roll and playing so the UI can read them synchronously; the worklet's `PlaybackEngine` is the source of truth for audio. Change both sides together. After a seek, `Player.setSnap` shows the target until the worklet reports.
- **Rubber Band alignment.** After every reset, `RubberBandStretcher.clear` feeds the preferred start pad of silence and discards the start delay, so output lines up with the seek point. `pending` is only right if that is kept.
- **CPU and the 2.9 ms quantum.** Rubber Band runs in the AudioWorklet, which must finish each 128-frame quantum in about 2.9 ms. Feeding it only what `samples_required` asks for, at most `FEED_CHUNK` (256) frames at a time, keeps the work even; feeding a 512-frame minimum caused 60–120 late quanta per 6 s with R3 at 50% (Node simulation), now 1–2. If the user hears crackles, suggest the lighter engine first.
- **Loop changes resync the buffer.** `PlaybackEngine.setLoop` and `setLoopOn` read `heardTime` *before* they change the loop (the estimate depends on the loop), then call `resyncToLoop`. Without that, the first pass plays past B. Keep this when touching loop code.
- **Test tones and the drone follow the recording's pitch offset.** `syncDetune` in controls.ts sets `tones.detuneCents` and `drone.detuneCents` from `player.pitchOffsetCents` (transpose and cents). Chord and note labels always stay in the original key (Decision #2).
- **Slash chords are split by hand** in `parseChord`, because tonal measures `G/B` intervals from the bass. `C6/9` is a chord type, not a slash chord.
- **Buttons are blurred after a click, checkboxes and selects after a change,** so that Space plays/pauses instead of toggling them. Shortcuts are ignored while a text input or select has focus.
- **Notes sound while held.** `Tones.start` returns `HeldNotes`; mouse-up (`releaseOnPointerUp`) or key-up (`1`–`9`) calls `release()`. Quick clicks still last `MIN_HOLD`; with Sustain on, released notes ring for up to `SUSTAIN_MAX`. Only the chord preview after "Add" uses a fixed duration.
- **Keyboard modes (Decisions #8, #12).** Tab toggles command / play mode; it always starts in command mode. Play mode matches physical keys (`e.code`), so IME and Caps Lock don't change notes; any other letter does nothing there, so a new letter shortcut is command-mode only. Space, `[` `]`, Enter, arrows, Esc and numpad `1`–`9` work in both; digit `1`–`9` chords are command mode only, `Shift+1`–`9` in play mode (digits are notes there). Held keys are tracked by `e.code`. Leaving play mode releases held notes.
- **Hold strikes are scheduled ahead, on the main thread.** A 25 ms tick predicts when A will next be heard (`secondsToNextA` from `player.currentTime`) and schedules the chord `LOOKAHEAD` (150 ms) early at `now + secs − player.latency`, since the recording and the tones are both heard `latency` after rendering. Strikes within `sameStrikeWindow` of the last one are the same strike. Waiting for a worklet "wrapped" message would be too late. Pausing releases the chord; it comes back at the next A. Removing a chord or restoring a workspace unlatches (indices move); adding one doesn't.
- **Chord buttons are `{ symbol, voicing? }`.** Without `voicing`, `symbol` must parse and the voicing follows the sound's `voicing` style (piano, guitar or bass; Decisions #3, #29). With `voicing` (builder chords) the notes are played exactly as built on every sound except bass, which takes only the lowest note, and `symbol` is only a label (it may be a note list that doesn't parse). Dashed buttons are builder chords. Builder names use parentheses for tensions (`Cm7(9)`, `C(add9)`) so every combination has an unambiguous name.
- **Stop's return point.** With the loop off, Stop and the end of the file go back to `Player.startPos`: set by `play()` (from a pause) and by every `seek()` (clicks, arrows, Home/End, annotation jumps). With the loop on, Stop goes to A with pre-roll, as before.
- **Pre-roll only applies to jumps to A** (Enter, Stop with the loop on, play past B, nudging A, `seekToLoopStart`), never to loop wraps, so the loop itself doesn't change.
- **Annotations (v0.3) live in `notebook.ts`.** One sorted list, rendered twice (lane and chart); both are rebuilt on every change, so they use a home-made double press (`DOUBLE_PRESS_MS`) instead of `dblclick`. During a lane drag the list may be out of order until pointer-up re-sorts it (`moveAnnotation`); `render` sorts a copy. Lane classes are prefixed (`ann-chord`), because a bare `.chord` picks up the chord button style. Shift+click means "pin" on a chord button but "loop to the next of its type" on an annotation.
- **Labels are derived, never stored (v0.4).** Anything that shows a chord or note name goes through `chordLabel` / `noteLabel` with `display()` and redraws on `onDisplayChange`; inputs, the builder and the workspace stay absolute. The tonic reaches `display()` only through `setDisplayTonic` (called from `applyTonic` in controls.ts).
- **Typed numerals are converted once (v0.5).** `resolveChordInput` turns `bVII` into the absolute symbol with the current tonic, and that symbol is what is stored; changing the tonic later doesn't change it. Numerals work in Fixed too, whenever there is a tonic. Text is a numeral if it starts with `I V i v b #`, a symbol if it starts with `A`–`G`.
- **Play mode's base in Movable (v0.5).** `shortcuts.ts` derives the base from `display()`: `tonicBase` when Movable, a tonic and "Z = Do" are all on, else C3. `onDisplayChange` re-bases it (keeping the octave shift) and releases held notes; the note grid labels follow from `keyLabels`.
- **The recording goes through `Focus`.** `Player.output` → `Focus.input`, `Focus.output` → destination (main.ts). Tones and the drone connect straight to the destination, so they are never filtered.
- **Per-song vs. global state.** Loop, speed, transpose, cents, chord buttons, tonic and annotations are per song (workspace). Sound, engine, volumes, strum, sustain, pre-roll, note view, display mode and theme are global (their own localStorage keys); frequency focus and the drone are not saved at all. A new per-song field needs: a field + default + repair in `parseWorkspace` (bump `WORKSPACE_VERSION` only for breaking changes), a test, `collect`/`apply` in `workspacePanel.ts`, and a `workspaceChanged()` call where the user changes it. `apply*` methods must not call `workspaceChanged()`.
- **The drone always starts off** (not saved), so opening the app or a song never makes sound on a work machine. `+5th` and drone volume are global (`byear.droneFifth`, `byear.droneVol`); the tonic is per song.
- **Opening a file with no saved workspace resets the per-song state to defaults** (chord buttons included, Decision #9). Import always applies to the currently open file (Decision #11). Reset (with a confirm) applies the defaults and saves.
- **Sliders paint their own fill.** The filled track comes from `--fill-from` / `--fill-to`, set by `paintRange` in controls.ts (`bindRange` and `setRange` both call it; ranges below 0 fill from the centre). A range set any other way must call it too. Double-click resets a range to its `value` attribute in index.html, so that attribute is the default.
- **Instrument ids are stored** (`byear.instrument`), so never rename one; add new ones. A new sound needs a `group` from `INSTRUMENT_GROUPS` (the test checks every group is used, in order).
- **Bass voicing is an octave above the bass guitar.** `bassVoicing` puts the bass note in E2–D#3: at E1–D#2 the user heard nothing on headphones (Decision #29).
- **Loops only on sustained sounds.** GM samples last ~3.1 s. `loop: true` makes smplr fetch goldst.dev loop points; only set it where that file exists (some return 404: clarinet, alto sax, trombone, horn, tuba, string ensemble, …) and never on decaying sounds (pizzicato, harp, music box), or they would ring forever.
- **VCSL instruments are silent outside their samples.** Each `vcsl` sound needs a `range` (read the SFZ's lokey/hikey and check for gaps); `Tones.start` applies `fitRange`, which moves notes by octaves (Decision #32). The display keeps the requested pitch. GM sounds cover all 88 keys and need no range.
- **Volume in practice.** The user found the tones too quiet at gain 1.0, so the range is 0–200% (default 120%) with velocity 110. The tones end in a tanh soft saturator (`tanhCurve`), not a limiter: a limiter (−6 dB, 12:1) made everything above ~120% sound the same. Unity gain for quiet signals, never above ±1.

## Status (as of 2026-12-09)

The first commit is a playable prototype that covers most of v0.1.

Done:
- Import (picker and drag-and-drop), waveform, play / pause / stop / seek
- A/B loop: `[` `]` `L` `Enter`, drag to create, drag edges; first-pass resync fix; Shift+←/→ moves A, Ctrl+←/→ moves B (50 ms); pre-roll 0 / 0.5 / 1 / 2 s (localStorage `byear.preRoll`)
- Playback in an AudioWorklet (ScriptProcessor removed); Rubber Band HQ / lighter / SoundTouch engines
- Notes and chords sound while held, Sustain toggle
- Speed slider 25–125% with 100/75/50 presets; transpose ±12; fine-tune ±50¢
- Piano and guitar tones, strum toggle (on by default for guitar), separate volumes
- Chord buttons from symbols, keys `1`–`9`, guitar-style voicing
- Note grid (default) and piano view toggle (the user didn't want an obvious piano on a work screen)

User feedback (2026-11-27): SoundTouch at 50% sounded worse than YouTube → Rubber Band (Decision #6) "sounds much better". Loop seam and playhead were fine before the AudioWorklet move; recheck by ear after it.

- GitHub Pages deploy via Actions (2026-11-27), live at https://henry0125xu.github.io/byear/ (confirmed 2026-11-30)

v0.1 is complete (2026-11-30).

v0.2 (Decisions #12–15) is done: main.ts split into modules, workspace save, tonic + drone, computer keyboard mode, hold mode, chord builder. The user accepted the builder as is (2026-11-27) and may want more builder features later.

UI polish (after v0.2): two-column layout (main + sidebar), Auto / Light / Dark theme toggle, shortcut help dialog (`?`); restyled controls (customizable select popup, segmented groups, primary Add), type scale tokens, line icons. README added.

v0.3 Notebook (Decisions #16–19) is done (2026-11-30): markers, pinned chords and text notes in a lane above the waveform and in the Chart panel; click to jump, Shift+click to loop, drag / Alt+arrows to move, `,` `.` to step through; saved in the workspace. The user tried each step.

Player UX (2026-11-30, after v0.3): Stop / end of file return to where play started (loop off), Home / End, `-` `=` `0` speed keys (command mode), double-click the waveform to play from there.

v0.4 Function (Decisions #20–23) is done (2026-11-30): Fixed / Movable display (Roman numerals, solfege, names alongside, fixed do, flats; `V`) and frequency focus (Bass / Mid / Treble / Band; `F`). The user tried each step.

v0.5 Movable Input (Decisions #24–27) is done (2026-12-01): Roman numerals in the chord box and chord annotations (converted to absolute symbols), play mode with `Z` on the tonic in Movable, and a "Z = Do" option to keep the keys absolute (added after trying step 3). The user tried each step.

v0.6 More Sounds (Decisions #28–32) is done (2026-12-09): about 80 sounds in 12 groups (bass, woodwinds, brass, strings and harp, organs and reeds, mallets, music box and crystal, world), bass voicing, strum defaults per sound, loop points for sustained sounds, VCSL recordings with octave folding. The user tried each step.

Next: nothing planned. Candidates are in Proposal "Later" (solfege roots, zoom, fretboard, per-section tonics, …) and "Future Ideas" (blind mode, quizzes from annotations). The user tries each step before it is committed.
