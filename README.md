<img src="public/favicon.svg" alt="" width="64" height="64" />

# ByEar

A small web app for transcribing songs by ear, aimed at guitar players. Load a recording, loop the bar you're working on, slow it down, and check your guesses against it with test notes and chords. It also works as ear training with headphones and no instrument.

**Try it:** https://henry0125xu.github.io/byear/

Everything runs in the browser. Audio files are never uploaded.

## Features

- **Playback:** open a file (or drop one on the page), see the waveform, set an A/B loop with shortcuts or by dragging, pre-roll before A
- **Speed and pitch:** 25–125% speed with the pitch kept (Rubber Band, or SoundTouch as a lighter fallback), transpose ±12 semitones, fine-tune ±50 cents
- **Test tones:** a note grid (or an optional piano view) and chord buttons, with about 80 sounds grouped by family (piano, electric piano, guitar, bass, woodwinds, brass, strings and harp, organs and accordion, mallets, music box and crystal, world instruments), strum and sustain. Bass sounds play only the chord's bass note
- **Chords:** type a symbol (`Am7`, `F#maj7`, `G/B`) or, once the song has a tonic, a Roman numeral (`vi7`, `bVII`, `V/Ti`), or build one from root, quality, tensions and inversion, or pick the notes by hand; keys `1`–`9` play them
- **Hold mode:** latch a chord and it's struck again each time the loop returns to A
- **Tonic drone:** set the song's tonic and play a soft drone under the recording
- **Fixed / Movable display:** show chords and notes as absolute names (`Am7`, `C#4`) or relative to the tonic (`vi7`, `Do`), with the absolute name alongside if you like; `V` switches
- **Frequency focus:** filter the recording to Bass, Mid, Treble or a band you sweep, to pick out one part; `F` cycles
- **Keyboard play mode:** `Tab` turns the computer keyboard into two octaves of notes; in Movable, `Z` starts on the tonic (Do) so the same fingers play the same degrees in any key (optional)
- **Notebook:** add section markers (`M`), pin the chord you just checked (`P`) and write notes (`N`) on the timeline; the Chart panel reads like a chord chart, highlights where you are, and Shift+click loops a section
- **Per-song workspace:** loop, speed, pitch, chords, tonic and annotations are saved automatically per file, with JSON export and import
- Light and dark themes; press `?` for the shortcut list

Test tones and the drone follow the recording's transpose and fine-tune, so they stay in tune with what you hear. Chord and note names always stay in the original key.

## Development

Requires Node.js.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (chords, tonal labels and numeral input, keyboard layout, workspace and annotations, playback engine)
npm run build    # output in dist/
```

On Windows, double-click `dev.cmd`. It installs dependencies if they're missing and opens the browser.

Each push to `main` builds the app and deploys it to GitHub Pages (see `.github/workflows/pages.yml`).

Built with TypeScript, Vite and plain DOM. Audio is processed in an AudioWorklet. Design notes and the roadmap are in [doc/Proposal.md](doc/Proposal.md).

## Credits

- [Rubber Band](https://breakfastquay.com/rubberband/) via `rubberband-wasm`: time-stretch and pitch shift
- [SoundTouch](https://www.surina.net/soundtouch/) via `soundtouchjs`: fallback engine
- [smplr](https://github.com/danigb/smplr): sampled instruments (soundfonts from gleitz/midi-js-soundfonts, loop points from goldst.dev)
- [Versilian Community Sample Library](https://github.com/sgossner/VCSL) (CC0): recorded mallets, kalimba, wine glasses, dan tranh, folk harp, mbira and balafon
- [tonal](https://github.com/tonaljs/tonal): chord parsing and note math

## License

GPL-3.0-or-later (Rubber Band is GPL). See [LICENSE](LICENSE).
