# taffine

## 0.1.2

### Patch Changes

- 2ec5009: Pre-sample the current layer and start each morph with fixed blur values. Fall back to an estimate if sampling fails or takes more than 500 ms. `onMorphStart` now receives the final transition without a refinement promise.

## 0.1.1

### Patch Changes

- d93873a: Keep the size spring running when nested content changes size during a morph.

## 0.1.0

### Minor Changes

- 0bfba6d: Introduce Taffine for React and the headless API for custom renderers.
