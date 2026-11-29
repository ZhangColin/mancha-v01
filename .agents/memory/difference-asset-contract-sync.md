---
name: Difference asset contract sync
description: Controlled-difference rounds have both runtime definitions and a public contract that must reference the same derived B assets.
---

The A/B pair in the puzzle contract must point to the same derived B image used by the runtime difference definition, with its current checksum and derivation metadata.

**Why:** Keeping the contract on the original A asset makes review tools and downstream validation report identical images even when the React runtime has a separate variant.

**How to apply:** Whenever a controlled-difference image is regenerated or renamed, update the runtime definition, contract pair path/checksum, hotspot coordinates, and responsive manifest together.