# Story Clothing Adapter Audit

Target host: DoL `0.5.10.12`.

## Findings

`V.exposed` and `V.exposedRaw` are derived values. The host recomputes them in
`exposure()` from `V.worn.*`, wet-stage fields, and location/libertine state.
Writing either derived field is therefore both non-persistent and unsafe.

The native clothing paths are:

- `generalWear(slot, itemIndex, ...)`: equips a default clothing item and applies
  the host's undress, cursed-item, outfit, and trimming rules.
- `generalWearFromWardrobe(slot, wardrobeIndex)`: equips an existing wardrobe
  item and preserves the host's wardrobe/inventory semantics.
- `generalUndress(location, slot)`: removes a slot using the host's pairing and
  cursed-item rules.

The relevant host definitions are in the frozen game artifact:

- `generalWear`: line 190425
- `generalWearFromWardrobe`: line 192082
- `generalUndress`: line 191579
- `resetClothingState`: line 64480
- `exposure`: line 163170

## Adapter contract

A future clothing adapter must:

1. Snapshot every affected `V.worn` slot before invoking a native wear path.
2. Snapshot wardrobe/store ownership, outfit companion slots, and wet-stage
   fields that the native path can change.
3. Refuse cursed or host-rejected clothing instead of bypassing the rejection.
4. Invoke the native wear operation through a controlled host bridge, then run
   `exposure()` and require both `V.exposed < 1` and `V.exposedRaw < 1`.
5. Register a compensating restore callback with StoryRuntime. Direct writes to
   `V.exposed` or clothing `exposed` fields are forbidden.
6. Return a typed diagnostic when no reversible conservative outfit is already
   present in the player's inventory/wardrobe.

Until this contract is implemented and tested against a real save, B1 remains
blocked with `clothing-adapter-required`.
