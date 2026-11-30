// Creates the audio objects and wires the UI modules together.
import "./style.css";
import { Drone } from "./audio/drone";
import { Focus } from "./audio/focus";
import { Player } from "./audio/player";
import { Tones } from "./audio/tones";
import { setupBuilder } from "./ui/builderPanel";
import { setupChordPanel } from "./ui/chordPanel";
import { paintRange, setupControls } from "./ui/controls";
import { setupDisplay } from "./ui/display";
import { setupFileInput } from "./ui/fileInput";
import { setupFocus } from "./ui/focusPanel";
import { setupHelp } from "./ui/help";
import { setupNotebook } from "./ui/notebook";
import { setupNotePad } from "./ui/notePad";
import { setupShortcuts } from "./ui/shortcuts";
import { setupTheme } from "./ui/theme";
import { setupTransport } from "./ui/transport";
import { setupWorkspace } from "./ui/workspacePanel";

const ctx = new AudioContext();
const player = new Player(ctx);
const tones = new Tones(ctx);
const drone = new Drone(ctx);
const focus = new Focus(ctx); // the recording only (Decision #23)
player.output.connect(focus.input);
focus.output.connect(ctx.destination);
tones.output.connect(ctx.destination);
drone.output.connect(ctx.destination);

// Browsers start audio suspended; the first click or key resumes it and preloads samples.
let unlocked = false;
function unlock(): void {
  if (ctx.state !== "running") void ctx.resume();
  if (unlocked) return;
  unlocked = true;
  controls.loadInstrument();
}
window.addEventListener("pointerdown", unlock, { capture: true });
window.addEventListener("keydown", unlock, { capture: true });

setupTheme();
setupHelp();
setupDisplay();
const transport = setupTransport(player);
const controls = setupControls(ctx, player, tones, drone, () => unlocked);
const focusPanel = setupFocus(focus, paintRange);
const pad = setupNotePad(tones);
const chords = setupChordPanel(ctx, player, tones, pad, () => controls.strum);
setupBuilder(chords, pad);
const notebook = setupNotebook(player, { onMarks: transport.setMarks, onLoop: transport.loopRange });
chords.onPin = notebook.pinChord;
const workspace = setupWorkspace(transport, controls, chords, notebook);
setupShortcuts(transport, controls, chords, pad, notebook, focusPanel);
setupFileInput(ctx, (buffer, file) => {
  player.load(buffer);
  focusPanel.reset();
  transport.setBuffer(buffer);
  workspace.open(file.name, buffer.duration, () => player.loop);
});
