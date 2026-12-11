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
