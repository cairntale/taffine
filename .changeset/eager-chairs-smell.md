---
'taffine': patch
---

Pre-sample the current layer and start each morph with fixed blur values. Fall back to an estimate if sampling fails or takes more than 500 ms. `onMorphStart` now receives the final transition without a refinement promise.
