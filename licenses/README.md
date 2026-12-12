# Supplemental frontend notices

Release assembly copies the licence notice of every shipped package from the
package itself. A package whose npm tarball has no licence file needs its
upstream licence text here instead, with a record in `index.json`: the locked
package version, the text's SHA-256, and the immutable upstream commit URL it
was retrieved from. Assembly requires a matching version and checksum, and
never downloads licence texts.

Every package the console ships today carries its own notice, so the index is
empty. `npm run check:licenses` fails when a dependency change adds a package
that needs a record.

## Vendored source

[`vendored/`](vendored/) holds the notice of source that is copied into this
repository and is not a package of the lock:

| Notice | What derives from it |
| --- | --- |
| [`vendored/shadcn-ui.txt`](vendored/shadcn-ui.txt) (MIT) | The primitives in [`src/ui`](../src/ui/README.md), which start from the component sources of [shadcn/ui](https://github.com/shadcn-ui/ui), and [`src/ui/variants.css`](../src/ui/variants.css), which is the first part of its `tailwind.css`. |

Release assembly does not copy this folder yet. It has to before a release
ships a console that uses these components; the placeholder console does not.
