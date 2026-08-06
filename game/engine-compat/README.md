# Koz Engine 0.1.0 compatibility modules

PennyQuest imports its stable engine systems from the `koz-engine-lib` npm
package. These host-owned modules preserve behavior that version `0.1.0` does
not yet provide:

- `Card/*`: the package export map advertises these subpaths, but the files are
  absent from the published tarball. The game uses `collectionModel`; the
  editor validator also needs the related card models.
- `seededRng.js`: mixes seed-derived state so nearby seeds diverge immediately.
- `particleSystemCore.js`: provides the allocation-free `forEachActive` API
  used by the render loop.
- `typewriterDialogue.js`: supports authored choices and branching dialogue.
- `soundRegistry.js`: retains the sound metadata used by the synth player.
- `projectContentSchema.js`: preserves the content-pack normalization and
  validation API used by the editor server; `0.1.0` ships a different project
  schema API under that package subpath.

Re-check these modules when upgrading the package. Delete each compatibility
copy once the installed package supplies the behavior and PennyQuest's tests
pass against it directly.
