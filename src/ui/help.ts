import { $ } from "./dom";

const dialog = () => $<HTMLDialogElement>("help");

/** True while the shortcut list is open (global shortcuts pause meanwhile). */
export function helpOpen(): boolean {
  return dialog().open;
}

export function toggleHelp(): void {
  const d = dialog();
  if (d.open) d.close();
  else d.showModal();
}

/** The "?" header button, and click outside the box to close. */
export function setupHelp(): void {
  $("help-btn").addEventListener("click", toggleHelp);
  dialog().addEventListener("click", (e) => {
    if (e.target === dialog()) dialog().close(); // the backdrop
  });
}
