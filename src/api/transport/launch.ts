// The launch link of the local profile: `<origin>/#launch=<64 hex>`.
//
// The token is single use and opens a session, so it must not stay in the
// address bar or get into the tab's history. It shares the fragment with
// the router, so it is taken out before the router exists.

const LAUNCH = /^#launch=([0-9a-f]{64})$/;

// Takes the token out of the address, if there is one, and returns it. The
// history entry that held it is replaced, so going back never shows it.
// `route` is the fragment to leave in its place.
//
// Call it as the entry module loads, before anything else reads the address.
export function takeLaunchToken(route = ""): string | null {
  const found = LAUNCH.exec(window.location.hash);
  if (!found) return null;
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname + window.location.search + route,
  );
  return found[1] ?? null;
}

// A launch link opened in a tab that already shows the console changes only
// the fragment, so nothing loads again. This takes such a token out, puts
// back the route the person was on, keeps the router from ever seeing the
// change, and hands the token over to be exchanged.
//
// Register it before the router's own listener. Returns how to stop.
export function watchLaunchLinks(onToken: (token: string) => void): () => void {
  let route = LAUNCH.test(window.location.hash) ? "" : window.location.hash;
  const changed = (event: HashChangeEvent) => {
    const token = takeLaunchToken(route);
    if (token === null) {
      route = window.location.hash;
      return;
    }
    event.stopImmediatePropagation();
    onToken(token);
  };
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}
