# taffine

## 0.2.1

### Patch Changes

- 1a34104: Work around an iOS Safari rendering issue that can cause magenta lines to flash along the edges of content during a morph.

## 0.2.0

### Minor Changes

- 0558a90: Calculate blur from rendered pixels so identical content gets the same blur whether it comes from text, SVG, or an image.

### Patch Changes

- f595fed: Reduce animation startup delays by reusing blur samples when images finish loading.
- 16b5136: Reduce animation startup delays by using HTML-in-Canvas for blur sampling in supported browsers.

## 0.1.4

### Patch Changes

- 220ff4d: Add an animated banner to the package README.

## 0.1.3

### Patch Changes

- fbd0895: Run idle samples one at a time and prioritize active switches to reduce animation stutter when many Taffine instances mount or change together.

## 0.1.2

### Patch Changes

- 2ec5009: Pre-sample the current layer and start each morph with fixed blur values. Fall back to an estimate if sampling fails or takes more than 500 ms. `onMorphStart` now receives the final transition without a refinement promise.

## 0.1.1

### Patch Changes

- d93873a: Keep the size spring running when nested content changes size during a morph.

## 0.1.0

### Minor Changes

- 0bfba6d: Introduce Taffine for React and the headless API for custom renderers.
