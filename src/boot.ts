// The only entry of the build. It starts the console that serves this page's
// profile.
//
// Until the second cutover the repository holds two consoles: the current one
// in src/legacy and the new one in src/app. The build setting CONSOLE_APPS
// (see vite.config.ts) says which of them serves which profile, and becomes
// the two constants below. They are replaced at build time, so a console that
// serves no profile is left out of the build altogether.
declare const __LOCAL_IS_CURRENT__: boolean;
declare const __GOVERNED_IS_CURRENT__: boolean;

function current() {
  return import("./legacy/main");
}

function next() {
  return import("./app/main");
}

// The governed console is served under /auth/v1/. Every other path is local.
if (location.pathname.startsWith("/auth/v1/")) {
  if (__GOVERNED_IS_CURRENT__) void current();
  else void next();
} else {
  if (__LOCAL_IS_CURRENT__) void current();
  else void next();
}
