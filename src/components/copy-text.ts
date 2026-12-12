import { notify } from "./notify";

// Puts text on the clipboard and says so in a toast: `done` when it worked,
// and that it did not when the browser refused, which it does on a page that
// is not served over a secure connection or is not in front.
export async function copyText(text: string, done = "Copied"): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    notify.success(done);
    return true;
  } catch {
    notify.error("Could not copy", {
      description: "The browser did not allow access to the clipboard.",
    });
    return false;
  }
}
