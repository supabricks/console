# platform-api

The platform's API specification, as it is at one commit of
`supabricks/platform`. The console's types for `/api/v1` are generated from
these files, so a build of the console never needs the platform's
repository or the network.

| | |
| --- | --- |
| `openapi.yaml`, `shared/`, `domains/` | The specification, copied and never edited here |
| `status.yaml` | The stage of each domain and operation: what the platform serves |
| `PIN.json` | The commit the copy was taken at, and a digest of each file |

`src/api/rest/schema.ts`, `src/api/rest/operations.ts` and
`src/api/rest/bounds.ts` are generated from this folder and checked in.

## Checks

`npm run check:api`, which is part of `npm run verify`, fails when:

- a file here was changed, added or removed since it was copied;
- the specification refers to a file that is not here;
- either generated file is not what this folder generates.

CI runs it with `--remote`, which also fetches each file from the platform's
repository at the pinned commit and compares it with the copy. That is the
one check that needs the network, and it is not part of `npm run verify`.

## Moving the pin

With a checkout of the platform that has the commit:

```sh
npm run api:sync -- ../platform <commit>
```

It replaces the copy with the specification at that commit, writes the pin,
and generates the types again. The commit is read out of the checkout's
history, whatever the checkout has checked out. Then `npm run typecheck`
says what in the console the platform's change touches: commit the copy,
the pin, the generated files and what was fixed, together.

The pin is the console's claim about which platform it was written
against. It moves forward only, and only to a commit on the platform's
`main`.
